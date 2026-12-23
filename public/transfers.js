/* Telegram Cloud — High-Performance Transfer Engine
 *
 * Features:
 *  - 19 MiB binary chunks (safely under Telegram's 20 MB getFile limit)
 *  - Adaptive parallel chunk uploads (up to 3 concurrent, auto-throttles on 429)
 *  - Persistent resumable uploads via IndexedDB (survives reload / network drop)
 *  - Pause / Resume / Cancel on active transfers
 *  - 1-hop Worker streaming downloads with 4-chunk parallel sliding window
 *  - Constant-RAM streaming directly to disk via File System Access API
 *  - Live smoothed MB/s transfer speed and ETA
 */
(() => {
  const CHUNK_SIZE = 18 * 1024 * 1024; // 18 MiB: ~2x fewer Telegram msgs/GB (avoids 20 msg/min flood limit) while safely under 20 MB getFile cap
  const INITIAL_UPLOAD_CONCURRENCY = 2;
  const MAX_UPLOAD_CONCURRENCY = 3;
  const MAX_DOWNLOAD_CONCURRENCY = 4;
  const DOWNLOAD_WINDOW_BUFFER = 6; // max chunks held in RAM while awaiting sequential disk write
  const STREAM_TO_DISK_THRESHOLD = 32 * 1024 * 1024; // 32 MiB
  const PENDING_DB_NAME = 'telegram-cloud-uploads-v1';
  const PENDING_STORE = 'pending_uploads';
  const PENDING_TTL_MS = 7 * 24 * 60 * 60 * 1000;

  const sleepMs = (ms, signal = null) => new Promise((resolve, reject) => {
    if (signal?.aborted) { reject(new DOMException('Aborted', 'AbortError')); return; }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });

  function formatSize(bytes) {
    if (bytes == null || !Number.isFinite(bytes)) return '—';
    if (bytes === 0) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    let size = bytes; let i = 0;
    while (size >= 1024 && i < units.length - 1) { size /= 1024; i++; }
    return `${size >= 10 || i === 0 ? Math.round(size) : size.toFixed(1)} ${units[i]}`;
  }

  function formatSpeed(bytesPerSec) {
    if (!Number.isFinite(bytesPerSec) || bytesPerSec <= 0) return '';
    return `${formatSize(bytesPerSec)}/s`;
  }

  function formatEta(seconds) {
    if (!Number.isFinite(seconds) || seconds <= 0 || seconds > 86400 * 7) return '';
    const s = Math.ceil(seconds);
    if (s < 60) return `~${s}s left`;
    const m = Math.floor(s / 60);
    const remS = s % 60;
    if (m < 60) return `~${m}m ${remS}s left`;
    const h = Math.floor(m / 60);
    const remM = m % 60;
    return `~${h}h ${remM}m left`;
  }

  function createSpeedTracker() {
    let lastTime = performance.now();
    let lastBytes = 0;
    let emaRate = 0;
    return {
      reset(currentBytes = 0) {
        lastTime = performance.now();
        lastBytes = currentBytes;
        emaRate = 0;
      },
      sample(currentBytes, totalBytes) {
        const now = performance.now();
        const dt = (now - lastTime) / 1000;
        if (dt >= 0.35) {
          const delta = Math.max(0, currentBytes - lastBytes);
          const instant = delta / dt;
          emaRate = emaRate > 0 ? (emaRate * 0.65 + instant * 0.35) : instant;
          lastTime = now;
          lastBytes = currentBytes;
        }
        const remaining = Math.max(0, totalBytes - currentBytes);
        const eta = emaRate > 1024 ? remaining / emaRate : 0;
        return { rate: emaRate, eta };
      },
    };
  }

  /* ---------------- Resumable Upload IndexedDB Checkpoint Store ---------------- */
  let pendingDbPromise = null;
  function openPendingDb() {
    if (pendingDbPromise) return pendingDbPromise;
    if (!('indexedDB' in globalThis)) return Promise.resolve(null);
    pendingDbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(PENDING_DB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(PENDING_STORE)) {
            db.createObjectStore(PENDING_STORE, { keyPath: 'key' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch (e) { resolve(null); }
    });
    return pendingDbPromise;
  }

  function uploadFingerprint(tokenHash, chatId, folderPath, file) {
    return `${tokenHash}:${chatId}:${folderPath || ''}:${file.name}:${file.size}:${file.lastModified || 0}`;
  }

  async function readPendingUpload(key) {
    const db = await openPendingDb();
    if (!db) return null;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(PENDING_STORE, 'readonly');
        const req = tx.objectStore(PENDING_STORE).get(key);
        req.onsuccess = () => {
          const rec = req.result || null;
          if (rec && Date.now() - (rec.updatedAt || 0) > PENDING_TTL_MS) {
            deletePendingUpload(key).catch(() => {});
            resolve(null);
            return;
          }
          resolve(rec);
        };
        req.onerror = () => resolve(null);
      } catch (e) { resolve(null); }
    });
  }

  async function writePendingUpload(record) {
    const db = await openPendingDb();
    if (!db) return false;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(PENDING_STORE, 'readwrite');
        tx.objectStore(PENDING_STORE).put({ ...record, updatedAt: Date.now() });
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch (e) { resolve(false); }
    });
  }

  async function deletePendingUpload(key) {
    const db = await openPendingDb();
    if (!db) return false;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(PENDING_STORE, 'readwrite');
        tx.objectStore(PENDING_STORE).delete(key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch (e) { resolve(false); }
    });
  }

  function extractTelegramFile(result) {
    if (!result || typeof result !== 'object') return null;
    const candidate =
      result.document ||
      result.video ||
      result.audio ||
      result.animation ||
      result.voice ||
      result.sticker ||
      (Array.isArray(result.photo) && result.photo.length ? result.photo[result.photo.length - 1] : null);
    if (!candidate || !candidate.file_id) return null;
    return {
      file_id: String(candidate.file_id),
      file_size: Number(candidate.file_size) || 0,
      message_id: Number(result.message_id) || 0,
    };
  }

  function extractRateLimitSeconds(status, payload, rawText) {
    const desc = String(payload?.description || payload?.error || rawText || '');
    const paramRetry = Number(payload?.parameters?.retry_after);
    const match = desc.match(/retry[\s_]+after[\s:]+(\d+)/i) || desc.match(/flood_wait_(\d+)/i);
    const parsedFromText = match ? Number(match[1]) : 0;
    const isRateLimit =
      status === 429 ||
      payload?.error_code === 429 ||
      (Number.isFinite(paramRetry) && paramRetry > 0) ||
      /too\s+many\s+requests|flood_wait|retry[\s_]+after/i.test(desc);
    if (!isRateLimit) return 0;
    const secs = (Number.isFinite(paramRetry) && paramRetry > 0)
      ? paramRetry
      : (Number.isFinite(parsedFromText) && parsedFromText > 0 ? parsedFromText : 5);
    return Math.min(Math.max(Math.ceil(secs) + 1, 2), 65);
  }

  function formatUploadFailure(status, payload, rawText, fallback) {
    const desc = payload?.error || payload?.description;
    if (desc) return status ? `HTTP ${status}: ${desc}` : String(desc);
    if (status === 0) return 'Network error (connection reset, timed out, or blocked)';
    if (status === 413) return 'HTTP 413: Chunk too large for proxy';
    if (status === 524) return 'HTTP 524: Upload timed out';
    const snippet = String(rawText || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 90);
    return snippet ? `HTTP ${status}: ${snippet}` : (status ? `HTTP ${status} (${fallback})` : fallback);
  }

  /* ---------------- Streaming XHR Upload with Abort & 429 Handling ---------------- */
  function xhrPostDocument({ workerUrl, token, chatId, blob, fileName, caption, onProgress, signal }) {
    return new Promise((resolve, reject) => {
      if (signal?.aborted) { reject(new DOMException('Aborted', 'AbortError')); return; }
      const fd = new FormData();
      fd.append('chat_id', String(chatId));
      fd.append('disable_content_type_detection', 'true');
      if (caption) fd.append('caption', caption);
      fd.append('document', blob, fileName);

      const xhr = new XMLHttpRequest();
      xhr.timeout = 180000;
      const onAbort = () => xhr.abort();
      signal?.addEventListener('abort', onAbort, { once: true });

      xhr.open('POST', `${workerUrl}/bot/sendDocument`);
      xhr.setRequestHeader('X-Bot-Token', token);
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable && onProgress) onProgress(e.loaded, e.total);
      };
      xhr.onload = () => {
        signal?.removeEventListener('abort', onAbort);
        let payload = {};
        try { payload = JSON.parse(xhr.responseText); } catch (e) {}
        resolve({ status: xhr.status, payload, rawText: xhr.responseText || '' });
      };
      xhr.onabort = () => {
        signal?.removeEventListener('abort', onAbort);
        reject(new DOMException('Aborted', 'AbortError'));
      };
      xhr.onerror = () => {
        signal?.removeEventListener('abort', onAbort);
        resolve({ status: 0, payload: {}, rawText: '' });
      };
      xhr.ontimeout = () => {
        signal?.removeEventListener('abort', onAbort);
        resolve({ status: 524, payload: {}, rawText: 'Request timed out' });
      };
      xhr.send(fd);
    });
  }

  /* ---------------- Streaming Chunk Download with Continuous Progress ---------------- */
  async function fetchChunkStream(url, headers, { signal = null, onDelta = null, maxAttempts = 5 } = {}) {
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
      let receivedForAttempt = 0;
      try {
        const res = await fetch(url, { method: 'GET', headers, signal });
        if (!res.ok) {
          if (res.status === 429 && attempt < maxAttempts - 1) {
            const retryAfter = Math.min(Math.max(Number(res.headers.get('Retry-After')) || (attempt + 1) * 2, 1), 30);
            await sleepMs(retryAfter * 1000, signal);
            continue;
          }
          if (res.status >= 500 && attempt < maxAttempts - 1) {
            await sleepMs(1000 * Math.pow(2, attempt), signal);
            continue;
          }
          let msg = 'Could not download file chunk.';
          try { const j = await res.json(); if (j?.error) msg = j.error; } catch (e) {}
          throw new Error(msg);
        }

        if (!res.body || !res.body.getReader) {
          const buf = await res.arrayBuffer();
          receivedForAttempt = buf.byteLength;
          if (onDelta) onDelta(buf.byteLength);
          return new Uint8Array(buf);
        }

        const reader = res.body.getReader();
        const contentLen = Number(res.headers.get('Content-Length')) || 0;
        if (contentLen > 0) {
          const out = new Uint8Array(contentLen);
          let offset = 0;
          let overflow = null;
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (!value || !value.byteLength) continue;
            receivedForAttempt += value.byteLength;
            if (onDelta) onDelta(value.byteLength);
            if (!overflow && offset + value.byteLength <= contentLen) {
              out.set(value, offset);
              offset += value.byteLength;
            } else {
              if (!overflow) overflow = [out.subarray(0, offset)];
              overflow.push(value);
              offset += value.byteLength;
            }
          }
          if (!overflow) return offset === contentLen ? out : out.subarray(0, offset);
          const merged = new Uint8Array(offset);
          let pos = 0;
          for (const part of overflow) { merged.set(part, pos); pos += part.byteLength; }
          return merged;
        }

        const pieces = [];
        let total = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (!value || !value.byteLength) continue;
          pieces.push(value);
          total += value.byteLength;
          receivedForAttempt += value.byteLength;
          if (onDelta) onDelta(value.byteLength);
        }
        const merged = new Uint8Array(total);
        let pos = 0;
        for (const p of pieces) { merged.set(p, pos); pos += p.byteLength; }
        return merged;
      } catch (err) {
        if (err?.name === 'AbortError') throw err;
        // Roll back partial progress counted for this failed attempt before retrying
        if (receivedForAttempt > 0 && onDelta) onDelta(-receivedForAttempt);
        if (attempt < maxAttempts - 1) {
          await sleepMs(1000 * Math.pow(2, attempt), signal);
          continue;
        }
        throw err;
      }
    }
    throw new Error('Download failed after multiple retries.');
  }

  /* ---------------- File System Access API (Streaming to Disk) ---------------- */
  function supportsDiskStreaming() {
    return typeof window.showSaveFilePicker === 'function';
  }

  /**
   * Must be called directly inside a user click gesture (before awaits)
   * when downloading large files so the browser allows opening the Save dialog.
   */
  async function acquireSaveHandle(fileName, fileSize, chunkCount) {
    if (!supportsDiskStreaming()) return { mode: 'blob', handle: null };
    const shouldStream = (Number(fileSize) || 0) >= STREAM_TO_DISK_THRESHOLD || (Number(chunkCount) || 0) > 1;
    if (!shouldStream) return { mode: 'blob', handle: null };
    try {
      const handle = await window.showSaveFilePicker({ suggestedName: fileName || 'download' });
      return { mode: 'disk', handle };
    } catch (err) {
      if (err?.name === 'AbortError') return { mode: 'cancelled', handle: null };
      // SecurityError or unsupported environment: fall back cleanly to Blob download.
      return { mode: 'blob', handle: null };
    }
  }

  /* ---------------- Parallel Sliding-Window Download Engine ---------------- */
  async function runParallelDownload({
    urls,
    headers = {},
    totalBytes = 0,
    mimeType = 'application/octet-stream',
    fileName = 'download',
    saveHandle = null,
    signal = null,
    onProgress = null,
  }) {
    const count = urls.length;
    const tracker = createSpeedTracker();
    let downloadedBytes = 0;
    const estTotal = Math.max(totalBytes || 0, 1);

    const emit = (note = '') => {
      if (!onProgress) return;
      const { rate, eta } = tracker.sample(downloadedBytes, estTotal);
      const pct = totalBytes > 0
        ? Math.min(99, Math.round((downloadedBytes / totalBytes) * 100))
        : Math.min(99, Math.round((nextWriteIdx / Math.max(count, 1)) * 100));
      onProgress({ loaded: downloadedBytes, total: totalBytes, pct, rate, eta, note });
    };

    let writable = null;
    if (saveHandle) {
      writable = await saveHandle.createWritable();
    }

    const ready = new Map(); // idx -> Uint8Array (for disk mode, deleted right after write)
    const blobParts = writable ? null : new Array(count);
    let nextDispatchIdx = 0;
    let nextWriteIdx = 0;
    let activeWorkers = 0;
    let writeLoopRunning = false;
    let fatalError = null;
    let finishResolve;
    let finishReject;
    const donePromise = new Promise((res, rej) => { finishResolve = res; finishReject = rej; });

    const abortError = () => new DOMException('Aborted', 'AbortError');
    const onAbort = () => {
      if (!fatalError) {
        fatalError = abortError();
        finishReject(fatalError);
      }
    };
    signal?.addEventListener('abort', onAbort, { once: true });

    const flushWrites = async () => {
      if (writeLoopRunning) return;
      writeLoopRunning = true;
      try {
        while (!fatalError && ready.has(nextWriteIdx)) {
          const buf = ready.get(nextWriteIdx);
          ready.delete(nextWriteIdx);
          if (writable) {
            await writable.write(buf);
          } else {
            blobParts[nextWriteIdx] = buf;
          }
          nextWriteIdx++;
          emit();
          pump();
        }
        if (!fatalError && nextWriteIdx === count && activeWorkers === 0) {
          finishResolve();
        }
      } catch (err) {
        if (!fatalError) {
          fatalError = err;
          finishReject(err);
        }
      } finally {
        writeLoopRunning = false;
      }
    };

    const pump = () => {
      if (fatalError || signal?.aborted) return;
      while (
        activeWorkers < MAX_DOWNLOAD_CONCURRENCY &&
        nextDispatchIdx < count &&
        (nextDispatchIdx - nextWriteIdx) < DOWNLOAD_WINDOW_BUFFER
      ) {
        const idx = nextDispatchIdx++;
        activeWorkers++;
        fetchChunkStream(urls[idx], headers, {
          signal,
          onDelta: (delta) => {
            downloadedBytes = Math.max(0, downloadedBytes + delta);
            emit();
          },
        })
          .then((bytes) => {
            activeWorkers--;
            if (fatalError) return;
            ready.set(idx, bytes);
            flushWrites();
          })
          .catch((err) => {
            activeWorkers--;
            if (!fatalError) {
              fatalError = err;
              finishReject(err);
            }
          });
      }
    };

    try {
      if (count === 0) {
        finishResolve();
      } else {
        pump();
      }
      await donePromise;

      if (writable) {
        await writable.close();
        onProgress?.({ loaded: downloadedBytes, total: totalBytes || downloadedBytes, pct: 100, rate: 0, eta: 0, note: 'Saved to disk' });
        return { streamedToDisk: true, blob: null };
      }

      const blob = new Blob(blobParts, { type: mimeType });
      onProgress?.({ loaded: blob.size, total: totalBytes || blob.size, pct: 100, rate: 0, eta: 0, note: 'Done' });
      return { streamedToDisk: false, blob };
    } catch (err) {
      if (writable) {
        try { await writable.abort(); } catch (e) {}
      }
      throw err;
    } finally {
      signal?.removeEventListener('abort', onAbort);
    }
  }

  /* ---------------- Adaptive Parallel Resumable Upload Engine ---------------- */
  async function runResumableUpload({
    workerUrl,
    token,
    tokenHash,
    chatId,
    file,
    fileName,
    folderPath,
    controller, // { signal, isPaused(), waitIfPaused(), onProgress(...) }
    onDeleteMessage,
    onDeleteMessages,
  }) {
    const tracker = createSpeedTracker();
    const totalSize = file.size;

    // Fast path: single-document upload (<= 18 MiB)
    if (totalSize <= CHUNK_SIZE) {
      let lastLoaded = 0;
      let rateHits = 0;
      for (let attempt = 0; attempt < 6; attempt++) {
        if (controller.signal.aborted) throw new DOMException('Aborted', 'AbortError');
        const { status, payload, rawText } = await xhrPostDocument({
          workerUrl, token, chatId, blob: file, fileName, caption: fileName,
          signal: controller.signal,
          onProgress: (loaded, total) => {
            lastLoaded = Math.min(loaded, totalSize);
            const { rate, eta } = tracker.sample(lastLoaded, totalSize);
            const pct = total > 0 ? Math.min(99, Math.round((loaded / total) * 100)) : 0;
            controller.onProgress({ loaded: lastLoaded, total: totalSize, pct, rate, eta });
          },
        });
        const uploaded = (status >= 200 && status < 300 && payload?.ok) ? extractTelegramFile(payload.result) : null;
        if (uploaded) {
          controller.onProgress({ loaded: totalSize, total: totalSize, pct: 100, rate: 0, eta: 0 });
          return {
            file_id: uploaded.file_id,
            file_size: uploaded.file_size || totalSize,
            message_id: uploaded.message_id,
            chunk_count: 0,
            chunk_manifest: null,
          };
        }
        const waitSec = extractRateLimitSeconds(status, payload, rawText);
        if (waitSec > 0 && rateHits < 12) {
          rateHits++;
          attempt--; // rate-limit waits don't consume network retry budget
          controller.onProgress({ loaded: lastLoaded, total: totalSize, pct: Math.round((lastLoaded / totalSize) * 100), rate: 0, eta: 0, note: `Telegram rate limit · resuming in ${waitSec}s` });
          await sleepMs(waitSec * 1000, controller.signal);
          continue;
        }
        if ((status === 0 || status >= 500) && attempt < 5) {
          controller.onProgress({ loaded: lastLoaded, total: totalSize, pct: Math.round((lastLoaded / totalSize) * 100), rate: 0, eta: 0, note: `Retrying (${attempt + 2}/6)…` });
          await sleepMs(1000 * Math.pow(2, attempt), controller.signal);
          continue;
        }
        throw new Error(formatUploadFailure(status, payload, rawText, 'Upload failed'));
      }
      throw new Error('Upload failed after retries.');
    }

    // Multi-chunk adaptive parallel resumable upload (> 19 MiB)
    const fpKey = uploadFingerprint(tokenHash, chatId, folderPath, file);
    const existingCheckpoint = await readPendingUpload(fpKey);
    const useChunkSize = (existingCheckpoint && existingCheckpoint.chunkSize) ? existingCheckpoint.chunkSize : CHUNK_SIZE;
    const chunkCount = Math.ceil(totalSize / useChunkSize);

    const completedMap = new Map();
    if (existingCheckpoint && existingCheckpoint.chunkCount === chunkCount && existingCheckpoint.chunks) {
      for (const entry of Object.values(existingCheckpoint.chunks)) {
        if (entry && entry.telegram_file_id && Number.isInteger(entry.chunk_index) &&
            entry.chunk_index >= 0 && entry.chunk_index < chunkCount) {
          completedMap.set(entry.chunk_index, entry);
        }
      }
    }

    const pendingIndices = [];
    let completedBytes = 0;
    for (let i = 0; i < chunkCount; i++) {
      if (completedMap.has(i)) {
        const start = i * useChunkSize;
        completedBytes += Math.min(totalSize, start + useChunkSize) - start;
      } else {
        pendingIndices.push(i);
      }
    }

    tracker.reset(completedBytes);
    const inFlightBytes = new Map();

    const currentLoaded = () => {
      let extra = 0;
      for (const v of inFlightBytes.values()) extra += v;
      return Math.min(totalSize, completedBytes + extra);
    };

    const emitProgress = (note = '') => {
      const loaded = currentLoaded();
      const { rate, eta } = tracker.sample(loaded, totalSize);
      const pct = Math.min(99, Math.round((loaded / totalSize) * 100));
      controller.onProgress({ loaded, total: totalSize, pct, rate, eta, note });
    };

    if (completedMap.size > 0) {
      emitProgress(`Resuming (${completedMap.size}/${chunkCount} chunks)`);
    }

    const persistCheckpoint = async () => {
      const chunksObj = {};
      for (const [k, v] of completedMap.entries()) chunksObj[k] = v;
      await writePendingUpload({
        key: fpKey,
        tokenHash,
        chatId,
        fileName,
        fileSize: totalSize,
        chunkCount,
        chunkSize: useChunkSize,
        folderPath: folderPath || '',
        chunks: chunksObj,
      });
    };

    let concurrency = INITIAL_UPLOAD_CONCURRENCY;
    let maxAllowedConcurrency = MAX_UPLOAD_CONCURRENCY;
    let pacingDelayMs = 0;
    let cleanStreak = 0;
    let cooldownUntil = 0;
    let queuePos = 0;
    let fatalError = null;

    const uploadChunkWithRetry = async (idx) => {
      const start = idx * useChunkSize;
      const end = Math.min(totalSize, start + useChunkSize);
      const chunkLen = end - start;
      // Neutral binary MIME + .bin chunk name stops Telegram from trying to parse/transcode partial media chunks.
      const chunkBlob = new Blob([file.slice(start, end)], { type: 'application/octet-stream' });
      const chunkUploadName = `${fileName}.part${String(idx + 1).padStart(4, '0')}.bin`;
      const caption = `${fileName} part ${idx + 1}/${chunkCount}`;

      let rateHits = 0;
      for (let attempt = 0; attempt < 6; attempt++) {
        await controller.waitIfPaused(() => tracker.reset(currentLoaded()));
        if (controller.signal.aborted) throw new DOMException('Aborted', 'AbortError');

        const waitMs = cooldownUntil - Date.now();
        if (waitMs > 0) {
          emitProgress(`Telegram rate limit · resuming in ${Math.ceil(waitMs / 1000)}s…`);
          await sleepMs(waitMs, controller.signal);
          tracker.reset(currentLoaded());
        }

        const chunkStartedAt = performance.now();
        inFlightBytes.set(idx, 0);
        const { status, payload, rawText } = await xhrPostDocument({
          workerUrl, token, chatId, blob: chunkBlob, fileName: chunkUploadName, caption,
          signal: controller.signal,
          onProgress: (loaded, total) => {
            const scaled = total > 0 ? Math.min(chunkLen, Math.round((loaded / total) * chunkLen)) : 0;
            inFlightBytes.set(idx, scaled);
            emitProgress();
          },
        });

        const uploaded = (status >= 200 && status < 300 && payload?.ok) ? extractTelegramFile(payload.result) : null;
        if (uploaded) {
          inFlightBytes.delete(idx);
          const elapsedSec = (performance.now() - chunkStartedAt) / 1000;
          const entry = {
            chunk_index: idx,
            telegram_file_id: uploaded.file_id,
            telegram_message_id: uploaded.message_id,
            chunk_size: uploaded.file_size || chunkLen,
          };
          completedMap.set(idx, entry);
          completedBytes += chunkLen;
          if (elapsedSec > 25 && concurrency > 1) {
            // Slow connection: stay at lower concurrency so chunks finish reliably without timeouts.
            concurrency = Math.max(1, concurrency - 1);
            cleanStreak = 0;
          } else {
            cleanStreak++;
            if (cleanStreak >= 6 && elapsedSec < 6 && concurrency < maxAllowedConcurrency) {
              concurrency++;
              cleanStreak = 0;
            }
          }
          await persistCheckpoint();
          emitProgress();
          if (pacingDelayMs > 0 && queuePos < pendingIndices.length) {
            await sleepMs(pacingDelayMs, controller.signal);
          }
          return;
        }

        inFlightBytes.delete(idx);
        const waitSec = extractRateLimitSeconds(status, payload, rawText);
        if (waitSec > 0 && rateHits < 15) {
          rateHits++;
          attempt--; // rate-limit waits are normal for huge Telegram uploads; don't exhaust error retries
          cleanStreak = 0;
          concurrency = 1;
          maxAllowedConcurrency = Math.min(maxAllowedConcurrency, 2);
          pacingDelayMs = Math.min(pacingDelayMs ? pacingDelayMs + 500 : 1200, 3500);
          cooldownUntil = Math.max(cooldownUntil, Date.now() + waitSec * 1000);
          emitProgress(`Telegram rate limit · resuming in ${waitSec}s`);
          await sleepMs(waitSec * 1000, controller.signal);
          tracker.reset(currentLoaded());
          continue;
        }
        if ((status === 0 || status >= 500) && attempt < 5) {
          cleanStreak = 0;
          concurrency = Math.max(1, concurrency - 1);
          emitProgress(`Retrying chunk ${idx + 1}/${chunkCount} (${attempt + 2}/6)…`);
          await sleepMs(1000 * Math.pow(2, attempt), controller.signal);
          continue;
        }
        throw new Error(formatUploadFailure(status, payload, rawText, `Chunk ${idx + 1}/${chunkCount} failed`));
      }
      throw new Error(`Chunk ${idx + 1}/${chunkCount} failed after retries.`);
    };

    const workerRun = async (workerSlot) => {
      while (!fatalError) {
        await controller.waitIfPaused(() => tracker.reset(currentLoaded()));
        if (controller.signal.aborted) throw new DOMException('Aborted', 'AbortError');
        if (queuePos >= pendingIndices.length) return;
        if (workerSlot >= concurrency) {
          await sleepMs(250, controller.signal);
          continue;
        }
        const idx = pendingIndices[queuePos++];
        try {
          await uploadChunkWithRetry(idx);
        } catch (err) {
          if (!fatalError) fatalError = err;
          throw err;
        }
      }
    };

    try {
      const workers = Array.from({ length: Math.min(MAX_UPLOAD_CONCURRENCY, Math.max(1, pendingIndices.length)) }, (_, slot) => workerRun(slot));
      await Promise.all(workers);

      const manifest = [];
      for (let i = 0; i < chunkCount; i++) {
        const entry = completedMap.get(i);
        if (!entry) throw new Error(`Upload incomplete: missing chunk ${i + 1}/${chunkCount}.`);
        manifest.push(entry);
      }
      await deletePendingUpload(fpKey);
      controller.onProgress({ loaded: totalSize, total: totalSize, pct: 100, rate: 0, eta: 0 });
      return {
        file_id: '',
        file_size: totalSize,
        message_id: 0,
        chunk_count: manifest.length,
        chunk_manifest: manifest,
      };
    } catch (err) {
      if (err?.name === 'AbortError') {
        // Explicit Cancel: remove checkpoint and best-effort clean up partial Telegram chunks
        await deletePendingUpload(fpKey);
        const msgIds = [...completedMap.values()].map((e) => e.telegram_message_id).filter(Boolean);
        if (msgIds.length) {
          if (onDeleteMessages) {
            onDeleteMessages(msgIds);
          } else if (onDeleteMessage) {
            for (const id of msgIds) onDeleteMessage(id);
          }
        }
      }
      // On non-abort error (e.g. lost Wi-Fi), checkpoint stays in IndexedDB so re-selecting the file resumes!
      throw err;
    }
  }

  /* ---------------- Pipelined Shared-File Copy to My Drive ---------------- */
  async function runPipelinedShareCopy({
    workerUrl,
    token,
    chatId,
    share,
    fileName,
    controller,
    onDeleteMessage,
  }) {
    const meta = share.meta || {};
    const chunkCount = Math.max(1, Number(meta.chunk_count) || 0);
    const isChunked = Number(meta.chunk_count) > 0;
    const totalSize = Number(meta.file_size) || 0;
    const mimeType = meta.mime_type || 'application/octet-stream';
    const baseUrl = `${workerUrl}/share/${encodeURIComponent(share.id)}/file`;
    const itemQuery = share.item_id ? `item=${encodeURIComponent(share.item_id)}` : '';
    const authHeaders = token ? { 'X-Bot-Token': token } : {};

    const tracker = createSpeedTracker();
    let doneBytes = 0;
    const activeBytes = new Map();
    const manifest = new Array(chunkCount);

    const emit = (note = '') => {
      let extra = 0;
      for (const v of activeBytes.values()) extra += v;
      const loaded = Math.min(totalSize || (doneBytes + extra), doneBytes + extra);
      const { rate, eta } = tracker.sample(loaded, Math.max(totalSize, loaded, 1));
      const pct = totalSize > 0
        ? Math.min(99, Math.round((loaded / totalSize) * 100))
        : Math.min(99, Math.round((manifest.filter(Boolean).length / chunkCount) * 100));
      controller.onProgress({ loaded, total: totalSize, pct, rate, eta, note });
    };

    let nextIdx = 0;
    let fatalError = null;
    const copyOne = async (idx) => {
      await controller.waitIfPaused(() => tracker.reset(doneBytes));
      if (controller.signal.aborted) throw new DOMException('Aborted', 'AbortError');
      const qs = [itemQuery, isChunked ? `part=${idx}` : ''].filter(Boolean).join('&');
      const url = qs ? `${baseUrl}?${qs}` : baseUrl;
      let dlBytes = 0;
      const bytes = await fetchChunkStream(url, authHeaders, {
        signal: controller.signal,
        onDelta: (d) => {
          dlBytes = Math.max(0, dlBytes + d);
          activeBytes.set(idx, Math.round(dlBytes * 0.5));
          emit();
        },
      });
      const blob = new Blob([bytes], { type: isChunked ? 'application/octet-stream' : mimeType });
      const uploadName = isChunked ? `${fileName}.part${String(idx + 1).padStart(4, '0')}.bin` : fileName;
      const caption = isChunked && chunkCount > 1 ? `${fileName} part ${idx + 1}/${chunkCount}` : fileName;

      let rateHits = 0;
      for (let attempt = 0; attempt < 5; attempt++) {
        await controller.waitIfPaused(() => tracker.reset(doneBytes));
        const { status, payload, rawText } = await xhrPostDocument({
          workerUrl, token, chatId, blob, fileName: uploadName, caption,
          signal: controller.signal,
          onProgress: (loaded, total) => {
            const upPart = total > 0 ? Math.round((loaded / total) * bytes.byteLength * 0.5) : 0;
            activeBytes.set(idx, Math.round(bytes.byteLength * 0.5) + upPart);
            emit();
          },
        });
        const uploaded = (status >= 200 && status < 300 && payload?.ok) ? extractTelegramFile(payload.result) : null;
        if (uploaded) {
          activeBytes.delete(idx);
          const size = uploaded.file_size || bytes.byteLength;
          doneBytes += size;
          manifest[idx] = {
            chunk_index: idx,
            telegram_file_id: uploaded.file_id,
            telegram_message_id: uploaded.message_id,
            chunk_size: size,
          };
          emit();
          return;
        }
        const waitSec = extractRateLimitSeconds(status, payload, rawText);
        if (waitSec > 0 && rateHits < 15) {
          rateHits++;
          attempt--;
          emit(`Telegram rate limit · resuming in ${waitSec}s`);
          await sleepMs(waitSec * 1000, controller.signal);
          continue;
        }
        if ((status === 0 || status >= 500) && attempt < 4) {
          await sleepMs(1000 * Math.pow(2, attempt), controller.signal);
          continue;
        }
        throw new Error(formatUploadFailure(status, payload, rawText, 'Could not copy chunk to your Drive'));
      }
      throw new Error('Could not copy shared file after retries.');
    };

    const workerLoop = async () => {
      while (!fatalError) {
        if (nextIdx >= chunkCount) return;
        const idx = nextIdx++;
        try { await copyOne(idx); } catch (err) {
          if (!fatalError) fatalError = err;
          throw err;
        }
      }
    };

    try {
      const workers = Array.from({ length: Math.min(MAX_UPLOAD_CONCURRENCY, chunkCount) }, () => workerLoop());
      await Promise.all(workers);
      controller.onProgress({ loaded: totalSize || doneBytes, total: totalSize || doneBytes, pct: 100, rate: 0, eta: 0 });

      if (!isChunked) {
        const single = manifest[0];
        return {
          file_id: single.telegram_file_id,
          file_size: Number(meta.file_size) || single.chunk_size,
          message_id: single.telegram_message_id,
          chunk_count: 0,
          chunk_manifest: null,
        };
      }
      return {
        file_id: '',
        file_size: Number(meta.file_size) || doneBytes,
        message_id: 0,
        chunk_count: manifest.length,
        chunk_manifest: manifest,
      };
    } catch (err) {
      if (onDeleteMessage) {
        for (const m of manifest) {
          if (m?.telegram_message_id) onDeleteMessage(m.telegram_message_id);
        }
      }
      throw err;
    }
  }

  /* ---------------- Controller factory (Pause / Resume / Cancel) ---------------- */
  function createController(onProgress) {
    const ac = new AbortController();
    let paused = false;
    let resumeResolvers = [];

    return {
      signal: ac.signal,
      onProgress: onProgress || (() => {}),
      isPaused: () => paused,
      pause() { paused = true; },
      resume() {
        if (!paused) return;
        paused = false;
        const list = resumeResolvers;
        resumeResolvers = [];
        list.forEach((fn) => fn());
      },
      cancel() {
        paused = false;
        const list = resumeResolvers;
        resumeResolvers = [];
        list.forEach((fn) => fn());
        ac.abort();
      },
      async waitIfPaused(onResumed) {
        if (!paused) return;
        await new Promise((resolve) => {
          if (!paused || ac.signal.aborted) { resolve(); return; }
          const onAbort = () => resolve();
          ac.signal.addEventListener('abort', onAbort, { once: true });
          resumeResolvers.push(() => {
            ac.signal.removeEventListener('abort', onAbort);
            resolve();
          });
        });
        if (!ac.signal.aborted && onResumed) onResumed();
      },
    };
  }

  window.TGTransfers = {
    CHUNK_SIZE,
    MAX_UPLOAD_CONCURRENCY,
    MAX_DOWNLOAD_CONCURRENCY,
    STREAM_TO_DISK_THRESHOLD,
    formatSize,
    formatSpeed,
    formatEta,
    supportsDiskStreaming,
    acquireSaveHandle,
    createController,
    fetchChunkStream,
    runParallelDownload,
    runResumableUpload,
    runPipelinedShareCopy,
    uploadFingerprint,
    readPendingUpload,
    deletePendingUpload,
  };
})();
