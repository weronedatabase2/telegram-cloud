/* Telegram Cloud — Multi-format in-browser file viewer (offline-first, lazy-loaded Office/ZIP parsers) */
(() => {
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));

  const extOf = (name) => {
    const base = String(name || '').toLowerCase().trim();
    const dot = base.lastIndexOf('.');
    return dot > 0 ? base.slice(dot + 1) : '';
  };

  const formatSize = (bytes) => {
    if (bytes == null) return '—';
    if (bytes === 0) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    let size = bytes; let i = 0;
    while (size >= 1024 && i < units.length - 1) { size /= 1024; i++; }
    return `${size >= 10 || i === 0 ? Math.round(size) : size.toFixed(1)} ${units[i]}`;
  };

  const IMAGE_EXTS = new Set(['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'svg', 'avif', 'ico', 'jfif']);
  const VIDEO_EXTS = new Set(['mp4', 'webm', 'mov', 'm4v', 'ogv', 'mkv']);
  const AUDIO_EXTS = new Set(['mp3', 'wav', 'ogg', 'flac', 'm4a', 'aac', 'opus', 'weba']);
  const MD_EXTS = new Set(['md', 'markdown', 'mdx']);
  const CSV_EXTS = new Set(['csv', 'tsv']);
  const HTML_EXTS = new Set(['html', 'htm']);
  const SHEET_EXTS = new Set(['xlsx', 'xls', 'ods', 'xlsm', 'xlsb']);
  const FONT_EXTS = new Set(['ttf', 'otf', 'woff', 'woff2']);
  const TEXT_EXTS = new Set([
    'txt', 'log', 'json', 'jsonc', 'geojson', 'xml', 'yaml', 'yml', 'toml',
    'ini', 'cfg', 'conf', 'env', 'rtf', 'js', 'mjs', 'cjs', 'ts', 'tsx', 'jsx',
    'py', 'css', 'scss', 'sass', 'less', 'sql', 'sh', 'bash', 'zsh', 'bat', 'ps1',
    'c', 'cpp', 'cc', 'h', 'hpp', 'cs', 'java', 'go', 'rs', 'php', 'rb', 'swift',
    'kt', 'kts', 'dart', 'lua', 'r', 'vue', 'svelte', 'graphql', 'gql', 'proto',
    'dockerfile', 'makefile', 'gitignore', 'gitattributes', 'editorconfig', 'properties',
    'gradle', 'lock', 'tex', 'bib', 'diff', 'patch',
  ]);
  const TEXT_NAMES = new Set(['readme', 'license', 'makefile', 'dockerfile', 'procfile', '.gitignore', '.env']);

  function detectKind(file) {
    const name = String(file?.file_name || '');
    const lower = name.toLowerCase();
    const ext = extOf(name);
    const mime = String(file?.mime_type || '').toLowerCase();

    if (mime.startsWith('image/') || IMAGE_EXTS.has(ext)) return 'image';
    if (mime.startsWith('video/') || VIDEO_EXTS.has(ext)) return 'video';
    if (mime.startsWith('audio/') || AUDIO_EXTS.has(ext)) return 'audio';
    if (mime === 'application/pdf' || ext === 'pdf') return 'pdf';
    if (ext === 'docx' || mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') return 'docx';
    if (SHEET_EXTS.has(ext) || mime.includes('spreadsheet') || mime === 'application/vnd.ms-excel') return 'spreadsheet';
    if (ext === 'pptx' || mime === 'application/vnd.openxmlformats-officedocument.presentationml.presentation') return 'pptx';
    if (ext === 'odt' || mime === 'application/vnd.oasis.opendocument.text') return 'odt';
    if (ext === 'zip' || mime === 'application/zip' || mime === 'application/x-zip-compressed') return 'zip';
    if (FONT_EXTS.has(ext) || mime.startsWith('font/')) return 'font';
    if (MD_EXTS.has(ext) || mime === 'text/markdown') return 'markdown';
    if (CSV_EXTS.has(ext) || mime === 'text/csv' || mime === 'text/tab-separated-values') return 'csv';
    if (HTML_EXTS.has(ext) || mime === 'text/html') return 'html';
    if (TEXT_EXTS.has(ext) || TEXT_NAMES.has(lower) || mime.startsWith('text/') ||
        mime === 'application/json' || mime === 'application/xml' || mime === 'application/javascript') {
      return 'text';
    }
    return null;
  }

  function isPreviewable(file) {
    return detectKind(file) !== null;
  }

  /* ---------------- Lazy vendor script loader ---------------- */
  const vendorPromises = new Map();
  function loadVendor(src, globalName) {
    if (globalName && window[globalName]) return Promise.resolve(window[globalName]);
    if (vendorPromises.has(src)) return vendorPromises.get(src);
    const p = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = () => {
        if (!globalName || window[globalName]) resolve(globalName ? window[globalName] : true);
        else reject(new Error(`Parser ${globalName} failed to initialize.`));
      };
      s.onerror = () => reject(new Error(`Could not load viewer module (${src}).`));
      document.head.appendChild(s);
    });
    vendorPromises.set(src, p);
    return p;
  }

  /* ---------------- HTML Sanitizer (for DOCX & Markdown) ---------------- */
  const BLOCKED_TAGS = new Set(['script', 'style', 'iframe', 'object', 'embed', 'form', 'input', 'button', 'textarea', 'select', 'meta', 'link', 'base']);
  function sanitizeHtml(dirtyHtml) {
    const doc = new DOMParser().parseFromString(String(dirtyHtml || ''), 'text/html');
    const walk = (node) => {
      const children = [...node.children];
      for (const el of children) {
        const tag = el.tagName.toLowerCase();
        if (BLOCKED_TAGS.has(tag)) {
          el.remove();
          continue;
        }
        for (const attr of [...el.attributes]) {
          const name = attr.name.toLowerCase();
          const val = attr.value.trim().toLowerCase();
          if (name.startsWith('on') || name === 'srcdoc') {
            el.removeAttribute(attr.name);
            continue;
          }
          if ((name === 'href' || name === 'src' || name === 'xlink:href') &&
              (val.startsWith('javascript:') || val.startsWith('vbscript:') ||
               (name === 'href' && val.startsWith('data:')))) {
            el.removeAttribute(attr.name);
            continue;
          }
        }
        if (tag === 'a' && el.hasAttribute('href')) {
          el.setAttribute('target', '_blank');
          el.setAttribute('rel', 'noopener noreferrer');
        }
        walk(el);
      }
    };
    walk(doc.body);
    return doc.body.innerHTML;
  }

  /* ---------------- Lightweight Markdown renderer ---------------- */
  function inlineMd(text) {
    let s = esc(text);
    // Inline code first (placeholder so emphasis doesn't touch code)
    const codes = [];
    s = s.replace(/`([^`\n]+)`/g, (_, code) => {
      codes.push(`<code>${code}</code>`);
      return `\u0000CODE${codes.length - 1}\u0000`;
    });
    // Links [text](https://...)
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/__([^_]+)__/g, '<strong>$1</strong>');
    s = s.replace(/~~([^~]+)~~/g, '<del>$1</del>');
    s = s.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
    s = s.replace(/\u0000CODE(\d+)\u0000/g, (_, idx) => codes[Number(idx)]);
    return s;
  }

  function renderMarkdown(md) {
    const lines = String(md || '').replace(/\r\n?/g, '\n').split('\n');
    const out = [];
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];
      // Fenced code block
      const fence = line.match(/^```(\w*)\s*$/);
      if (fence) {
        const buf = [];
        i++;
        while (i < lines.length && !lines[i].startsWith('```')) {
          buf.push(lines[i]);
          i++;
        }
        i++;
        out.push(`<pre><code>${esc(buf.join('\n'))}</code></pre>`);
        continue;
      }
      // Blank line
      if (!line.trim()) { i++; continue; }
      // Horizontal rule
      if (/^(\s*[-*_]\s*){3,}$/.test(line)) { out.push('<hr />'); i++; continue; }
      // Heading
      const h = line.match(/^(#{1,6})\s+(.+)$/);
      if (h) {
        const lvl = h[1].length;
        out.push(`<h${lvl}>${inlineMd(h[2].replace(/\s+#+\s*$/, ''))}</h${lvl}>`);
        i++;
        continue;
      }
      // Blockquote
      if (/^>\s?/.test(line)) {
        const buf = [];
        while (i < lines.length && /^>\s?/.test(lines[i])) {
          buf.push(lines[i].replace(/^>\s?/, ''));
          i++;
        }
        out.push(`<blockquote>${buf.map((l) => inlineMd(l)).join('<br />')}</blockquote>`);
        continue;
      }
      // Table (header | separator)
      if (line.includes('|') && i + 1 < lines.length && /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1])) {
        const splitRow = (r) => r.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
        const head = splitRow(line);
        i += 2;
        const rows = [];
        while (i < lines.length && lines[i].includes('|') && lines[i].trim()) {
          rows.push(splitRow(lines[i]));
          i++;
        }
        out.push(`<div class="viewer-table-wrap"><table><thead><tr>${head.map((c) => `<th>${inlineMd(c)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${head.map((_, ci) => `<td>${inlineMd(r[ci] || '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
        continue;
      }
      // Unordered list
      if (/^\s*[-*+]\s+/.test(line)) {
        const items = [];
        while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
          items.push(`<li>${inlineMd(lines[i].replace(/^\s*[-*+]\s+/, ''))}</li>`);
          i++;
        }
        out.push(`<ul>${items.join('')}</ul>`);
        continue;
      }
      // Ordered list
      if (/^\s*\d+\.\s+/.test(line)) {
        const items = [];
        while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
          items.push(`<li>${inlineMd(lines[i].replace(/^\s*\d+\.\s+/, ''))}</li>`);
          i++;
        }
        out.push(`<ol>${items.join('')}</ol>`);
        continue;
      }
      // Paragraph
      const p = [];
      while (i < lines.length && lines[i].trim() && !/^(#{1,6}\s|```|>\s?|\s*[-*+]\s+|\s*\d+\.\s+|(\s*[-*_]\s*){3,}$)/.test(lines[i])) {
        p.push(lines[i]);
        i++;
      }
      out.push(`<p>${inlineMd(p.join('\n')).replace(/\n/g, '<br />')}</p>`);
    }
    return sanitizeHtml(out.join('\n'));
  }

  /* ---------------- RFC-4180 CSV / TSV parser ---------------- */
  function parseDelimited(text, delimiter) {
    const rows = [];
    let row = [];
    let cell = '';
    let inQuotes = false;
    const str = String(text || '');
    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      if (inQuotes) {
        if (ch === '"' && str[i + 1] === '"') { cell += '"'; i++; }
        else if (ch === '"') inQuotes = false;
        else cell += ch;
      } else {
        if (ch === '"' && cell === '') inQuotes = true;
        else if (ch === delimiter) { row.push(cell); cell = ''; }
        else if (ch === '\r' && str[i + 1] === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; i++; }
        else if (ch === '\n' || ch === '\r') { row.push(cell); rows.push(row); row = []; cell = ''; }
        else cell += ch;
      }
      if (rows.length >= 2000) break; // keep huge CSVs responsive
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows;
  }

  /* ---------------- Reusable Table Widget ---------------- */
  function buildTableElement(rows, { truncated = false } = {}) {
    const wrap = document.createElement('div');
    wrap.className = 'flex h-full w-full flex-col bg-white text-[#1f1f1f] dark:bg-[#1f1f1f] dark:text-[#e3e3e3]';

    if (!rows.length) {
      wrap.innerHTML = '<p class="p-8 text-center text-sm text-[#80868b]">Empty table</p>';
      return wrap;
    }

    const colCount = rows.reduce((max, r) => Math.max(max, r.length), 0);
    const header = rows[0] || [];
    const dataRows = rows.slice(1);

    const bar = document.createElement('div');
    bar.className = 'flex flex-wrap items-center justify-between gap-2 border-b border-black/10 px-4 py-2.5 text-xs dark:border-white/10';
    bar.innerHTML = `
      <span class="text-[#5f6368] dark:text-[#9aa0a6]">${dataRows.length} rows · ${colCount} columns${truncated ? ' (showing first 2,000 rows)' : ''}</span>
      <input type="search" placeholder="Filter rows…" class="h-8 w-52 max-w-full rounded-full border border-black/15 bg-transparent px-3 text-xs outline-none focus:border-[#0b57d0] dark:border-white/20" />
    `;
    const filterInput = bar.querySelector('input');

    const scroller = document.createElement('div');
    scroller.className = 'min-h-0 flex-1 overflow-auto';

    const renderRows = (q) => {
      const needle = q.trim().toLowerCase();
      const filtered = needle
        ? dataRows.filter((r) => r.some((c) => String(c ?? '').toLowerCase().includes(needle)))
        : dataRows;
      const shown = filtered.slice(0, 1000);
      scroller.innerHTML = `
        <table class="viewer-sheet-table">
          <thead><tr><th class="viewer-row-num">#</th>${Array.from({ length: colCount }, (_, c) => `<th>${esc(header[c] ?? `Col ${c + 1}`)}</th>`).join('')}</tr></thead>
          <tbody>${shown.map((r, ri) => `<tr><td class="viewer-row-num">${ri + 1}</td>${Array.from({ length: colCount }, (_, c) => `<td>${esc(r[c] ?? '')}</td>`).join('')}</tr>`).join('')}</tbody>
        </table>
        ${filtered.length > 1000 ? `<p class="p-3 text-center text-xs text-[#80868b]">Showing 1,000 of ${filtered.length} matching rows. Download file to view all.</p>` : ''}
      `;
    };

    filterInput.addEventListener('input', () => renderRows(filterInput.value));
    renderRows('');
    wrap.append(bar, scroller);
    return wrap;
  }

  /* ---------------- Text / Code Renderer ---------------- */
  function buildCodeView(text, { truncated = false, prettyJson = false } = {}) {
    const wrap = document.createElement('div');
    wrap.className = 'flex h-full w-full flex-col bg-[#fbfcfe] text-[#1f1f1f] dark:bg-[#18191b] dark:text-[#e3e3e3]';

    let currentText = text;
    let wrapped = false;
    let isPretty = false;

    const bar = document.createElement('div');
    bar.className = 'flex flex-wrap items-center justify-between gap-2 border-b border-black/10 px-4 py-2 text-xs dark:border-white/10';
    const lineCount = currentText.split('\n').length;
    bar.innerHTML = `
      <span class="text-[#5f6368] dark:text-[#9aa0a6]">${lineCount.toLocaleString()} lines${truncated ? ' · truncated preview (download for full file)' : ''}</span>
      <div class="flex items-center gap-1.5">
        ${prettyJson ? '<button type="button" data-act="pretty" class="viewer-chip">Format JSON</button>' : ''}
        <button type="button" data-act="wrap" class="viewer-chip">Wrap</button>
        <button type="button" data-act="copy" class="viewer-chip">Copy</button>
      </div>
    `;

    const pre = document.createElement('pre');
    pre.className = 'viewer-code min-h-0 flex-1 overflow-auto p-4 text-[13px] leading-relaxed';

    const paint = () => {
      pre.classList.toggle('whitespace-pre-wrap', wrapped);
      pre.classList.toggle('break-words', wrapped);
      pre.textContent = currentText;
    };
    paint();

    bar.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-act]');
      if (!btn) return;
      const act = btn.dataset.act;
      if (act === 'wrap') {
        wrapped = !wrapped;
        btn.classList.toggle('is-active', wrapped);
        paint();
      } else if (act === 'pretty') {
        try {
          isPretty = !isPretty;
          currentText = isPretty ? JSON.stringify(JSON.parse(text), null, 2) : text;
          btn.classList.toggle('is-active', isPretty);
          paint();
        } catch (err) {
          btn.textContent = 'Invalid JSON';
        }
      } else if (act === 'copy') {
        try {
          await navigator.clipboard.writeText(currentText);
          btn.textContent = 'Copied!';
          setTimeout(() => { btn.textContent = 'Copy'; }, 1500);
        } catch (err) {}
      }
    });

    wrap.append(bar, pre);
    return wrap;
  }

  /* ---------------- Main Viewer Renderer ---------------- */
  async function render(file, blob, container, toolbarEl, opts = {}) {
    const cleanups = [];
    const kind = detectKind(file);
    const ext = extOf(file?.file_name || '');
    container.innerHTML = '';
    if (toolbarEl) toolbarEl.innerHTML = '';

    const makeObjectUrl = (b) => {
      const u = URL.createObjectURL(b);
      cleanups.push(() => URL.revokeObjectURL(u));
      return u;
    };

    const MAX_TEXT_BYTES = 512 * 1024;
    const readTextSlice = async (b) => {
      const truncated = b.size > MAX_TEXT_BYTES;
      const slice = truncated ? b.slice(0, MAX_TEXT_BYTES) : b;
      return { text: await slice.text(), truncated };
    };

    if (kind === 'image') {
      const url = makeObjectUrl(blob);
      const gallery = opts?.gallery && opts.gallery.total > 1 ? opts.gallery : null;
      const slideFrom = opts?.slideFrom || null;
      let zoom = 1;

      const stage = document.createElement('div');
      stage.className = 'grid h-full w-full select-none place-items-center overflow-auto bg-black p-2';
      stage.style.touchAction = gallery ? 'pan-y' : 'auto';

      const img = document.createElement('img');
      img.src = url;
      img.alt = file.file_name || '';
      img.draggable = false;
      img.className = 'max-h-[75dvh] max-w-full object-contain will-change-transform';
      stage.appendChild(img);
      container.appendChild(stage);

      const applyZoom = (nextZoom) => {
        zoom = nextZoom;
        stage.style.touchAction = zoom > 1 ? 'auto' : (gallery ? 'pan-y' : 'auto');
        img.style.transition = 'transform 160ms ease-out';
        img.style.transform = zoom === 1 ? '' : `scale(${zoom})`;
      };

      // Subtle directional entrance transition when swiping/navigating between photos.
      if (slideFrom === 'right' || slideFrom === 'left') {
        const offset = slideFrom === 'right' ? 36 : -36;
        img.style.transition = 'none';
        img.style.opacity = '0.35';
        img.style.transform = `translateX(${offset}px)`;
        requestAnimationFrame(() => {
          img.style.transition = 'transform 190ms cubic-bezier(.2,.8,.2,1), opacity 190ms ease-out';
          img.style.opacity = '1';
          img.style.transform = '';
        });
      }

      // Double-tap / double-click toggles 1x <-> 2x zoom.
      let lastTapAt = 0;
      img.addEventListener('dblclick', (e) => {
        e.preventDefault();
        applyZoom(zoom > 1 ? 1 : 2);
      });

      // Interactive horizontal touch swipe for gallery navigation (disabled while zoomed in or pinching).
      if (gallery) {
        let startX = 0;
        let startY = 0;
        let lastDx = 0;
        let startTime = 0;
        let axis = null; // 'x' | 'y' | null
        let active = false;

        const onTouchStart = (e) => {
          if (zoom > 1 || e.touches.length !== 1) {
            active = false;
            return;
          }
          const t = e.touches[0];
          startX = t.clientX;
          startY = t.clientY;
          lastDx = 0;
          startTime = performance.now();
          axis = null;
          active = true;
        };

        const onTouchMove = (e) => {
          if (!active || zoom > 1 || e.touches.length !== 1) return;
          const t = e.touches[0];
          const dx = t.clientX - startX;
          const dy = t.clientY - startY;
          if (!axis) {
            if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
            axis = Math.abs(dx) > Math.abs(dy) * 1.15 ? 'x' : 'y';
          }
          if (axis !== 'x') return;

          e.preventDefault();
          const hasPrev = gallery.index > 0;
          const hasNext = gallery.index < gallery.total - 1;
          const resisting = (dx > 0 && !hasPrev) || (dx < 0 && !hasNext);
          lastDx = dx;
          const visualDx = resisting ? dx * 0.28 : dx;
          img.style.transition = 'none';
          img.style.transform = `translateX(${visualDx}px)`;
        };

        const finishTouch = () => {
          if (!active) return;
          active = false;
          const elapsed = Math.max(1, performance.now() - startTime);
          const absDx = Math.abs(lastDx);
          const velocity = absDx / elapsed;

          // Handle double-tap on touchscreens (quick tap with minimal movement).
          if (!axis && absDx < 10 && elapsed < 260) {
            const now = performance.now();
            if (now - lastTapAt < 300) {
              lastTapAt = 0;
              applyZoom(zoom > 1 ? 1 : 2);
              return;
            }
            lastTapAt = now;
            return;
          }

          if (axis !== 'x') return;
          const hasPrev = gallery.index > 0;
          const hasNext = gallery.index < gallery.total - 1;
          const triggered = absDx > 55 || (absDx > 24 && velocity > 0.35);

          if (triggered && lastDx < 0 && hasNext) {
            img.style.transition = 'transform 130ms ease-in, opacity 130ms ease-in';
            img.style.transform = 'translateX(-72px)';
            img.style.opacity = '0.25';
            setTimeout(() => gallery.onNavigate(1), 100);
          } else if (triggered && lastDx > 0 && hasPrev) {
            img.style.transition = 'transform 130ms ease-in, opacity 130ms ease-in';
            img.style.transform = 'translateX(72px)';
            img.style.opacity = '0.25';
            setTimeout(() => gallery.onNavigate(-1), 100);
          } else {
            img.style.transition = 'transform 180ms cubic-bezier(.2,.8,.2,1)';
            img.style.transform = '';
          }
        };

        stage.addEventListener('touchstart', onTouchStart, { passive: true });
        stage.addEventListener('touchmove', onTouchMove, { passive: false });
        stage.addEventListener('touchend', finishTouch, { passive: true });
        stage.addEventListener('touchcancel', finishTouch, { passive: true });
        cleanups.push(() => {
          stage.removeEventListener('touchstart', onTouchStart);
          stage.removeEventListener('touchmove', onTouchMove);
          stage.removeEventListener('touchend', finishTouch);
          stage.removeEventListener('touchcancel', finishTouch);
        });
      }

      if (toolbarEl) {
        const counterHtml = gallery
          ? `<span class="rounded-full bg-white/15 px-2.5 py-1 text-xs font-medium tabular-nums text-white/90">${gallery.index + 1} / ${gallery.total}</span>`
          : '';
        toolbarEl.innerHTML = `
          ${counterHtml}
          <button type="button" data-z="-" class="viewer-top-btn" aria-label="Zoom out">−</button>
          <button type="button" data-z="0" class="viewer-top-btn">Fit</button>
          <button type="button" data-z="+" class="viewer-top-btn" aria-label="Zoom in">+</button>
        `;
        const onToolbarClick = (e) => {
          const b = e.target.closest('[data-z]'); if (!b) return;
          if (b.dataset.z === '+') applyZoom(Math.min(4, zoom + 0.35));
          else if (b.dataset.z === '-') applyZoom(Math.max(0.5, zoom - 0.35));
          else applyZoom(1);
        };
        toolbarEl.addEventListener('click', onToolbarClick);
        cleanups.push(() => toolbarEl.removeEventListener('click', onToolbarClick));
      }
      return { cleanup: () => cleanups.forEach((fn) => fn()) };
    }

    if (kind === 'video') {
      const url = makeObjectUrl(blob);
      const vid = document.createElement('video');
      vid.controls = true;
      vid.playsInline = true;
      vid.className = 'max-h-[76dvh] w-full bg-black';
      vid.src = url;
      container.appendChild(vid);
      vid.play().catch(() => {});
      cleanups.push(() => { vid.pause(); vid.removeAttribute('src'); vid.load(); });
      return { cleanup: () => cleanups.forEach((fn) => fn()) };
    }

    if (kind === 'audio') {
      const url = makeObjectUrl(blob);
      const card = document.createElement('div');
      card.className = 'flex h-full w-full flex-col items-center justify-center gap-5 bg-[#18191b] p-8 text-center text-white';
      card.innerHTML = `
        <span class="grid size-20 place-items-center rounded-3xl bg-[#9334e6]/25 text-[#d7aefb]">
          <svg class="size-10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
        </span>
        <div class="max-w-md">
          <p class="truncate text-lg font-medium">${esc(file.file_name)}</p>
          <p class="mt-1 text-xs text-white/65">${esc(formatSize(file.file_size))}</p>
        </div>
      `;
      const audio = document.createElement('audio');
      audio.controls = true;
      audio.className = 'w-full max-w-md';
      audio.src = url;
      card.appendChild(audio);
      container.appendChild(card);
      audio.play().catch(() => {});
      cleanups.push(() => { audio.pause(); audio.removeAttribute('src'); });
      return { cleanup: () => cleanups.forEach((fn) => fn()) };
    }

    if (kind === 'pdf') {
      const pdfBlob = blob.type === 'application/pdf' ? blob : new Blob([blob], { type: 'application/pdf' });
      const url = makeObjectUrl(pdfBlob);
      if (toolbarEl) {
        const a = document.createElement('a');
        a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer';
        a.className = 'viewer-top-btn';
        a.textContent = 'Open tab';
        toolbarEl.appendChild(a);
      }
      const frame = document.createElement('iframe');
      frame.src = url;
      frame.title = file.file_name || 'PDF Preview';
      frame.className = 'h-[76dvh] w-full bg-white';
      container.appendChild(frame);
      return { cleanup: () => cleanups.forEach((fn) => fn()) };
    }

    if (kind === 'markdown') {
      const { text, truncated } = await readTextSlice(blob);
      const wrap = document.createElement('div');
      wrap.className = 'flex h-[76dvh] w-full flex-col bg-white text-[#1f1f1f] dark:bg-[#1f1f1f] dark:text-[#e3e3e3]';
      const bar = document.createElement('div');
      bar.className = 'flex items-center justify-between gap-2 border-b border-black/10 px-4 py-2 text-xs dark:border-white/10';
      bar.innerHTML = `
        <span class="text-[#5f6368] dark:text-[#9aa0a6]">Markdown${truncated ? ' · truncated preview' : ''}</span>
        <div class="flex gap-1.5">
          <button type="button" data-mode="rendered" class="viewer-chip is-active">Rendered</button>
          <button type="button" data-mode="raw" class="viewer-chip">Raw</button>
          <button type="button" data-mode="copy" class="viewer-chip">Copy</button>
        </div>
      `;
      const body = document.createElement('div');
      body.className = 'min-h-0 flex-1 overflow-auto';
      const renderMode = (mode) => {
        if (mode === 'raw') {
          body.innerHTML = `<pre class="viewer-code p-5 text-[13px] whitespace-pre-wrap">${esc(text)}</pre>`;
        } else {
          body.innerHTML = `<article class="viewer-prose p-6 sm:p-8">${renderMarkdown(text)}</article>`;
        }
      };
      renderMode('rendered');
      bar.addEventListener('click', async (e) => {
        const btn = e.target.closest('[data-mode]'); if (!btn) return;
        const m = btn.dataset.mode;
        if (m === 'copy') {
          try { await navigator.clipboard.writeText(text); btn.textContent = 'Copied!'; setTimeout(() => { btn.textContent = 'Copy'; }, 1500); } catch (err) {}
          return;
        }
        bar.querySelectorAll('[data-mode="rendered"],[data-mode="raw"]').forEach((b) => b.classList.toggle('is-active', b === btn));
        renderMode(m);
      });
      wrap.append(bar, body);
      container.appendChild(wrap);
      return { cleanup: () => cleanups.forEach((fn) => fn()) };
    }

    if (kind === 'csv') {
      const { text, truncated } = await readTextSlice(blob);
      const delimiter = ext === 'tsv' ? '\t' : ',';
      const rows = parseDelimited(text, delimiter);
      const host = document.createElement('div');
      host.className = 'h-[76dvh] w-full';
      host.appendChild(buildTableElement(rows, { truncated: truncated || rows.length >= 2000 }));
      container.appendChild(host);
      return { cleanup: () => cleanups.forEach((fn) => fn()) };
    }

    if (kind === 'html') {
      const { text, truncated } = await readTextSlice(blob);
      const wrap = document.createElement('div');
      wrap.className = 'flex h-[76dvh] w-full flex-col bg-white text-[#1f1f1f] dark:bg-[#1f1f1f] dark:text-[#e3e3e3]';
      const bar = document.createElement('div');
      bar.className = 'flex items-center justify-between gap-2 border-b border-black/10 px-4 py-2 text-xs dark:border-white/10';
      bar.innerHTML = `
        <span class="text-[#5f6368] dark:text-[#9aa0a6]">HTML (sandboxed, scripts disabled)${truncated ? ' · truncated' : ''}</span>
        <div class="flex gap-1.5">
          <button type="button" data-m="preview" class="viewer-chip is-active">Preview</button>
          <button type="button" data-m="source" class="viewer-chip">Source</button>
        </div>
      `;
      const body = document.createElement('div');
      body.className = 'min-h-0 flex-1 overflow-auto';
      const show = (m) => {
        if (m === 'source') {
          body.innerHTML = `<pre class="viewer-code p-4 text-[13px] whitespace-pre-wrap">${esc(text)}</pre>`;
        } else {
          body.innerHTML = '';
          const iframe = document.createElement('iframe');
          iframe.setAttribute('sandbox', '');
          iframe.className = 'h-full w-full bg-white';
          iframe.srcdoc = text;
          body.appendChild(iframe);
        }
      };
      show('preview');
      bar.addEventListener('click', (e) => {
        const b = e.target.closest('[data-m]'); if (!b) return;
        bar.querySelectorAll('[data-m]').forEach((x) => x.classList.toggle('is-active', x === b));
        show(b.dataset.m);
      });
      wrap.append(bar, body);
      container.appendChild(wrap);
      return { cleanup: () => cleanups.forEach((fn) => fn()) };
    }

    if (kind === 'text') {
      const { text, truncated } = await readTextSlice(blob);
      const host = document.createElement('div');
      host.className = 'h-[76dvh] w-full';
      host.appendChild(buildCodeView(text, {
        truncated,
        prettyJson: ext === 'json' || ext === 'geojson' || (file.mime_type || '').includes('json'),
      }));
      container.appendChild(host);
      return { cleanup: () => cleanups.forEach((fn) => fn()) };
    }

    if (kind === 'docx') {
      const mammoth = await loadVendor('./vendor/mammoth.browser.min.js', 'mammoth');
      const arrayBuffer = await blob.arrayBuffer();
      const result = await mammoth.convertToHtml({ arrayBuffer });
      const safeHtml = sanitizeHtml(result.value || '<p>(Empty document)</p>');
      const wrap = document.createElement('div');
      wrap.className = 'h-[76dvh] w-full overflow-auto bg-[#f1f3f4] p-3 sm:p-6 dark:bg-[#131314]';
      wrap.innerHTML = `<article class="viewer-prose mx-auto max-w-3xl rounded-xl bg-white p-6 shadow-sm sm:p-10 text-[#1f1f1f] dark:bg-[#1f1f1f] dark:text-[#e3e3e3]">${safeHtml}</article>`;
      container.appendChild(wrap);
      return { cleanup: () => cleanups.forEach((fn) => fn()) };
    }

    if (kind === 'spreadsheet') {
      const XLSX = await loadVendor('./vendor/xlsx.full.min.js', 'XLSX');
      const data = new Uint8Array(await blob.arrayBuffer());
      const wb = XLSX.read(data, { type: 'array' });
      const names = wb.SheetNames || [];
      const wrap = document.createElement('div');
      wrap.className = 'flex h-[76dvh] w-full flex-col bg-white text-[#1f1f1f] dark:bg-[#1f1f1f] dark:text-[#e3e3e3]';

      const tabs = document.createElement('div');
      tabs.className = 'flex gap-1 overflow-x-auto border-b border-black/10 px-3 py-2 dark:border-white/10';
      const sheetHost = document.createElement('div');
      sheetHost.className = 'min-h-0 flex-1';

      const renderSheet = (name) => {
        const ws = wb.Sheets[name];
        const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' }).slice(0, 2000);
        sheetHost.innerHTML = '';
        sheetHost.appendChild(buildTableElement(rows, { truncated: rows.length >= 2000 }));
        tabs.querySelectorAll('button').forEach((b) => b.classList.toggle('is-active', b.dataset.sheet === name));
      };

      tabs.innerHTML = names.map((n) => `<button type="button" data-sheet="${esc(n)}" class="viewer-chip shrink-0">${esc(n)}</button>`).join('');
      tabs.addEventListener('click', (e) => {
        const b = e.target.closest('[data-sheet]'); if (b) renderSheet(b.dataset.sheet);
      });

      if (names.length > 1) wrap.appendChild(tabs);
      wrap.appendChild(sheetHost);
      if (names.length) renderSheet(names[0]);
      else sheetHost.innerHTML = '<p class="p-8 text-center text-sm text-[#80868b]">Workbook has no sheets.</p>';
      container.appendChild(wrap);
      return { cleanup: () => cleanups.forEach((fn) => fn()) };
    }

    if (kind === 'pptx') {
      const fflate = await loadVendor('./vendor/fflate.umd.js', 'fflate');
      const unzipped = fflate.unzipSync(new Uint8Array(await blob.arrayBuffer()));
      const decoder = new TextDecoder();
      const slideKeys = Object.keys(unzipped)
        .filter((k) => /^ppt\/slides\/slide\d+\.xml$/i.test(k))
        .sort((a, b) => Number(a.match(/(\d+)\.xml$/i)[1]) - Number(b.match(/(\d+)\.xml$/i)[1]));

      const wrap = document.createElement('div');
      wrap.className = 'h-[76dvh] w-full space-y-4 overflow-auto bg-[#f1f3f4] p-4 sm:p-6 dark:bg-[#131314]';

      if (!slideKeys.length) {
        wrap.innerHTML = '<p class="py-12 text-center text-sm text-[#80868b]">No slides found in this presentation.</p>';
      } else {
        const parser = new DOMParser();
        for (let idx = 0; idx < slideKeys.length; idx++) {
          const key = slideKeys[idx];
          const xmlDoc = parser.parseFromString(decoder.decode(unzipped[key]), 'application/xml');
          const paragraphs = [];
          for (const pEl of xmlDoc.getElementsByTagName('*')) {
            if (pEl.localName !== 'p') continue;
            const texts = [];
            for (const tEl of pEl.getElementsByTagName('*')) {
              if (tEl.localName === 't' && tEl.textContent) texts.push(tEl.textContent);
            }
            const joined = texts.join('').trim();
            if (joined) paragraphs.push(joined);
          }

          // Extract embedded slide images via rels
          const relsKey = key.replace('ppt/slides/', 'ppt/slides/_rels/') + '.rels';
          const imgUrls = [];
          if (unzipped[relsKey]) {
            const relsDoc = parser.parseFromString(decoder.decode(unzipped[relsKey]), 'application/xml');
            for (const rel of relsDoc.getElementsByTagName('*')) {
              if (rel.localName !== 'Relationship') continue;
              const target = rel.getAttribute('Target') || '';
              if (!/\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(target)) continue;
              const resolved = target.startsWith('../') ? `ppt/${target.slice(3)}` : `ppt/slides/${target}`;
              const imgBytes = unzipped[resolved];
              if (imgBytes) {
                const imgExt = extOf(resolved);
                const mime = imgExt === 'svg' ? 'image/svg+xml' : `image/${imgExt === 'jpg' ? 'jpeg' : imgExt}`;
                imgUrls.push(makeObjectUrl(new Blob([imgBytes], { type: mime })));
              }
            }
          }

          const card = document.createElement('section');
          card.className = 'mx-auto max-w-3xl rounded-2xl bg-white p-6 shadow-sm ring-1 ring-black/5 dark:bg-[#1f1f1f] dark:text-[#e3e3e3] dark:ring-white/10';
          card.innerHTML = `
            <p class="mb-3 text-xs font-medium uppercase tracking-wider text-[#80868b]">Slide ${idx + 1} of ${slideKeys.length}</p>
            ${paragraphs.length ? `<div class="space-y-2">${paragraphs.map((t, pi) => pi === 0 ? `<h3 class="text-lg font-semibold">${esc(t)}</h3>` : `<p class="text-sm leading-relaxed">${esc(t)}</p>`).join('')}</div>` : ''}
            ${imgUrls.length ? `<div class="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">${imgUrls.map((u) => `<img src="${u}" alt="" class="max-h-64 w-full rounded-lg bg-black/5 object-contain" />`).join('')}</div>` : ''}
            ${!paragraphs.length && !imgUrls.length ? '<p class="text-sm italic text-[#80868b]">(Visual/empty slide)</p>' : ''}
          `;
          wrap.appendChild(card);
        }
      }
      container.appendChild(wrap);
      return { cleanup: () => cleanups.forEach((fn) => fn()) };
    }

    if (kind === 'odt') {
      const fflate = await loadVendor('./vendor/fflate.umd.js', 'fflate');
      const unzipped = fflate.unzipSync(new Uint8Array(await blob.arrayBuffer()));
      const contentBytes = unzipped['content.xml'];
      const wrap = document.createElement('div');
      wrap.className = 'h-[76dvh] w-full overflow-auto bg-[#f1f3f4] p-4 sm:p-6 dark:bg-[#131314]';
      if (!contentBytes) {
        wrap.innerHTML = '<p class="py-12 text-center text-sm text-[#80868b]">Could not read OpenDocument content.</p>';
      } else {
        const xmlDoc = new DOMParser().parseFromString(new TextDecoder().decode(contentBytes), 'application/xml');
        const blocks = [];
        for (const el of xmlDoc.getElementsByTagName('*')) {
          if (el.localName === 'h') {
            const t = (el.textContent || '').trim();
            if (t) blocks.push(`<h2>${esc(t)}</h2>`);
          } else if (el.localName === 'p') {
            const t = (el.textContent || '').trim();
            if (t) blocks.push(`<p>${esc(t)}</p>`);
          }
        }
        wrap.innerHTML = `<article class="viewer-prose mx-auto max-w-3xl rounded-xl bg-white p-6 shadow-sm sm:p-10 text-[#1f1f1f] dark:bg-[#1f1f1f] dark:text-[#e3e3e3]">${blocks.join('') || '<p>(Empty document)</p>'}</article>`;
      }
      container.appendChild(wrap);
      return { cleanup: () => cleanups.forEach((fn) => fn()) };
    }

    if (kind === 'zip') {
      const fflate = await loadVendor('./vendor/fflate.umd.js', 'fflate');
      const unzipped = fflate.unzipSync(new Uint8Array(await blob.arrayBuffer()));
      const entries = Object.entries(unzipped)
        .filter(([p]) => !p.endsWith('/'))
        .map(([path, bytes]) => ({ path, bytes, size: bytes.length }))
        .sort((a, b) => a.path.localeCompare(b.path));

      const wrap = document.createElement('div');
      wrap.className = 'flex h-[76dvh] w-full flex-col bg-white text-[#1f1f1f] dark:bg-[#1f1f1f] dark:text-[#e3e3e3]';
      const totalUncompressed = entries.reduce((s, e) => s + e.size, 0);
      const bar = document.createElement('div');
      bar.className = 'flex flex-wrap items-center justify-between gap-2 border-b border-black/10 px-4 py-2.5 text-xs dark:border-white/10';
      bar.innerHTML = `
        <span class="text-[#5f6368] dark:text-[#9aa0a6]">${entries.length} file${entries.length === 1 ? '' : 's'} · ${esc(formatSize(totalUncompressed))} uncompressed</span>
        <input type="search" placeholder="Filter archive…" class="h-8 w-52 max-w-full rounded-full border border-black/15 bg-transparent px-3 text-xs outline-none focus:border-[#0b57d0] dark:border-white/20" />
      `;
      const list = document.createElement('div');
      list.className = 'min-h-0 flex-1 divide-y divide-black/5 overflow-auto dark:divide-white/10';

      const paint = (q) => {
        const needle = q.trim().toLowerCase();
        const filtered = needle ? entries.filter((e) => e.path.toLowerCase().includes(needle)) : entries;
        if (!filtered.length) {
          list.innerHTML = '<p class="p-8 text-center text-sm text-[#80868b]">No matching files in archive.</p>';
          return;
        }
        list.innerHTML = filtered.slice(0, 1000).map((e, i) => `
          <div class="flex items-center justify-between gap-3 px-4 py-2.5 text-sm hover:bg-black/[.03] dark:hover:bg-white/[.04]">
            <span class="min-w-0 flex-1 truncate font-mono text-xs">${esc(e.path)}</span>
            <span class="shrink-0 text-xs text-[#80868b]">${esc(formatSize(e.size))}</span>
            <button type="button" data-zip-idx="${entries.indexOf(e)}" class="viewer-chip shrink-0">Extract</button>
          </div>
        `).join('');
      };

      list.addEventListener('click', (e) => {
        const b = e.target.closest('[data-zip-idx]'); if (!b) return;
        const entry = entries[Number(b.dataset.zipIdx)];
        if (!entry) return;
        const url = URL.createObjectURL(new Blob([entry.bytes]));
        const a = document.createElement('a');
        a.href = url; a.download = entry.path.split('/').pop() || 'file';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 15000);
      });

      bar.querySelector('input').addEventListener('input', (e) => paint(e.target.value));
      paint('');
      wrap.append(bar, list);
      container.appendChild(wrap);
      return { cleanup: () => cleanups.forEach((fn) => fn()) };
    }

    if (kind === 'font') {
      const family = `tg-preview-font-${Date.now()}`;
      const face = new FontFace(family, await blob.arrayBuffer());
      await face.load();
      document.fonts.add(face);
      cleanups.push(() => { try { document.fonts.delete(face); } catch (e) {} });

      const wrap = document.createElement('div');
      wrap.className = 'h-[76dvh] w-full overflow-auto bg-white p-6 sm:p-8 text-[#1f1f1f] dark:bg-[#1f1f1f] dark:text-[#e3e3e3]';
      wrap.innerHTML = `
        <input type="text" value="The quick brown fox jumps over the lazy dog 0123456789" class="mb-6 h-11 w-full rounded-xl border border-black/15 bg-transparent px-4 text-sm outline-none focus:border-[#0b57d0] dark:border-white/20" />
        <div class="space-y-5" style="font-family:'${family}',sans-serif">
          <p data-sample class="text-4xl leading-tight">The quick brown fox jumps over the lazy dog 0123456789</p>
          <p data-sample class="text-2xl leading-snug">The quick brown fox jumps over the lazy dog 0123456789</p>
          <p data-sample class="text-base leading-relaxed">The quick brown fox jumps over the lazy dog 0123456789</p>
          <p class="text-sm opacity-75">ABCDEFGHIJKLMNOPQRSTUVWXYZ · abcdefghijklmnopqrstuvwxyz · 0123456789 !@#$%^&amp;*()</p>
        </div>
      `;
      wrap.querySelector('input').addEventListener('input', (e) => {
        const val = e.target.value || ' ';
        wrap.querySelectorAll('[data-sample]').forEach((el) => { el.textContent = val; });
      });
      container.appendChild(wrap);
      return { cleanup: () => cleanups.forEach((fn) => fn()) };
    }

    container.innerHTML = '<p class="p-10 text-center text-sm text-white/80">Preview is not supported for this file type. Use Download to open it locally.</p>';
    return { cleanup: () => cleanups.forEach((fn) => fn()) };
  }

  /* ---------------- Streaming Media Renderer (HTTP 206 Byte-Range) ---------------- */
  function renderStream(file, streamUrl, container, toolbarEl, { onDownload = null } = {}) {
    const cleanups = [];
    const kind = detectKind(file);
    container.innerHTML = '';
    if (toolbarEl) {
      toolbarEl.innerHTML = `<span class="hidden items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-medium text-white/90 sm:inline-flex"><span class="size-1.5 rounded-full bg-[#81c995]"></span>Streaming · ${esc(formatSize(file?.file_size))}</span>`;
    }

    if (kind === 'video') {
      const stage = document.createElement('div');
      stage.className = 'relative flex min-h-[16rem] w-full items-center justify-center bg-black';

      const vid = document.createElement('video');
      vid.controls = true;
      vid.playsInline = true;
      vid.preload = 'metadata';
      vid.className = 'max-h-[76dvh] w-full bg-black';
      vid.src = streamUrl;

      const spinner = document.createElement('div');
      spinner.className = 'pointer-events-none absolute inset-0 grid place-items-center bg-black/35 transition-opacity';
      spinner.innerHTML = '<div class="flex items-center gap-2.5 rounded-full bg-black/75 px-4 py-2 text-xs text-white/90 backdrop-blur"><span class="size-4 animate-spin rounded-full border-2 border-white/25 border-t-white"></span><span>Buffering…</span></div>';

      const showSpinner = () => { spinner.hidden = false; };
      const hideSpinner = () => { spinner.hidden = true; };

      vid.addEventListener('loadstart', showSpinner);
      vid.addEventListener('waiting', showSpinner);
      vid.addEventListener('seeking', showSpinner);
      vid.addEventListener('canplay', hideSpinner);
      vid.addEventListener('playing', hideSpinner);
      vid.addEventListener('seeked', hideSpinner);
      vid.addEventListener('loadeddata', hideSpinner);

      vid.addEventListener('error', () => {
        hideSpinner();
        const code = vid.error?.code;
        const msg = code === 4 || code === 3
          ? 'Your browser cannot decode this video format or codec (e.g. HEVC/AC3/MKV).'
          : 'Could not stream this video right now.';
        stage.innerHTML = `
          <div class="flex max-w-md flex-col items-center gap-3 p-8 text-center text-white">
            <p class="text-sm font-medium">${esc(msg)}</p>
            <p class="text-xs text-white/65">Download it directly to disk to play in VLC or your system media player.</p>
            ${onDownload ? '<button type="button" data-stream-dl class="mt-2 h-10 rounded-full bg-[#a8c7fa] px-5 text-sm font-medium text-[#041e49]">Download video</button>' : ''}
          </div>
        `;
        stage.querySelector('[data-stream-dl]')?.addEventListener('click', () => onDownload?.());
      });

      stage.append(vid, spinner);
      container.appendChild(stage);
      vid.play().catch(() => {});

      cleanups.push(() => {
        try {
          vid.pause();
          vid.removeAttribute('src');
          vid.load();
        } catch (e) {}
      });
      return { cleanup: () => cleanups.forEach((fn) => fn()) };
    }

    if (kind === 'audio') {
      const card = document.createElement('div');
      card.className = 'flex h-full w-full flex-col items-center justify-center gap-5 bg-[#18191b] p-8 text-center text-white';
      card.innerHTML = `
        <span class="grid size-20 place-items-center rounded-3xl bg-[#9334e6]/25 text-[#d7aefb]">
          <svg class="size-10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
        </span>
        <div class="max-w-md">
          <p class="truncate text-lg font-medium">${esc(file.file_name)}</p>
          <p class="mt-1 text-xs text-white/65">${esc(formatSize(file.file_size))}</p>
        </div>
      `;
      const audio = document.createElement('audio');
      audio.controls = true;
      audio.preload = 'metadata';
      audio.className = 'w-full max-w-md';
      audio.src = streamUrl;
      card.appendChild(audio);
      container.appendChild(card);
      audio.play().catch(() => {});
      cleanups.push(() => {
        try {
          audio.pause();
          audio.removeAttribute('src');
          audio.load();
        } catch (e) {}
      });
      return { cleanup: () => cleanups.forEach((fn) => fn()) };
    }

    return { cleanup: () => {} };
  }

  window.TGViewer = {
    detectKind,
    isPreviewable,
    render,
    renderStream,
    renderMarkdown,
    parseDelimited,
  };
})();
