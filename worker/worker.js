/**
 * Telegram Cloud Storage — Cloudflare Worker Proxy & Encrypted Share Gateway
 * ==========================================================================
 *
 * 1. Streaming CORS proxy between the static PWA frontend (GitHub Pages) and
 *    Telegram's Bot API (`api.telegram.org`).
 * 2. Encrypted file-sharing gateway backed by Cloudflare KV (`SHARES_KV`) and
 *    a Worker secret (`SHARE_SECRET`, AES-256-GCM).
 *    - Public links ("anyone"): anyone with the URL can preview/download, and
 *      logged-in app users can copy the file into their own Drive.
 *    - Restricted shares ("restricted"): only Telegram Cloud users whose
 *      Telegram-verified bot @username is in `allowed_users` can open,
 *      download, or save the file — and the share appears in their
 *      "Shared with me" inbox automatically.
 *    - Owner bot tokens are AES-256-GCM encrypted at rest in KV and are NEVER
 *      returned to any recipient.
 *
 * Routes:
 *   GET  / or /ping             Health check
 *   GET|POST /bot/:method       Proxy allowlisted Telegram Bot API methods
 *   GET  /file/:filePath        Stream Telegram file bytes back with CORS
 *   POST /share/create          Create a public or user-restricted share
 *   GET  /shares/mine           List active shares created by caller
 *   GET  /shares/inbox          List active restricted shares shared with caller
 *   GET  /share/:id             Fetch share metadata (enforces access control)
 *   GET  /share/:id/file        Stream shared file/chunk bytes (server-side unseal)
 *   DELETE /share/:id           Revoke a share (owner only)
 */

const ALLOWED_METHODS = new Set([
  'getMe',
  'getUpdates',
  'getChat',
  'sendMessage',
  'sendPhoto',
  'sendDocument',
  'getFile',
  'pinChatMessage',
  'deleteMessage',
  'deleteMessages',
  'editMessageCaption',
]);

const TOKEN_RE = /^\d{5,16}:[A-Za-z0-9_-]{20,}$/;
const USERNAME_RE = /^[a-z0-9_]{3,64}$/;
const SHARE_ID_RE = /^[A-Za-z0-9]{8,24}$/;
const STREAM_ID_RE = /^[A-Za-z0-9]{16,40}$/;
const NONCE_RE = /^(?:v_[A-Za-z0-9]{16,40}|s_[A-Za-z0-9_-]{62})$/;
const VERSION = '2.7.1';
const IDENTITY_CACHE_TTL_MS = 60 * 1000;
const FILE_PATH_CACHE_TTL_MS = 30 * 60 * 1000;
const STREAM_CACHE_TTL_MS = 10 * 60 * 1000;
const INDEX_CHECK_CACHE_TTL_MS = 5 * 1000;
const INDEX_BODY_CACHE_TTL_MS = 10 * 60 * 1000;
const WEBHOOK_SYNC_TTL_MS = 10 * 60 * 1000;
const STREAM_KV_TTL_SECONDS = 4 * 3600;
const STREAM_MAX_OPEN_RANGE = 4 * 1024 * 1024;   // 4 MiB cap for open-ended Range: bytes=start-
const STREAM_MAX_FINITE_RANGE = 8 * 1024 * 1024; // 8 MiB cap for explicit Range: bytes=start-end
const VERIFY_NONCE_TTL_SECONDS = 600;
const MAX_ALLOWED_USERS = 50;
const MAX_EXPIRY_HOURS = 24 * 365;

// Short-lived per-isolate caches.
const identityCache = new Map();
const filePathCache = new Map();
const streamCache = new Map();
const indexCheckCache = new Map(); // `${tokenHash}:${chatId}` -> { pinnedMsgId, fileId, expiresAt }
const indexBodyCache = new Map();  // `${tokenHash}:${chatId}:${pinnedMsgId}` -> { index, expiresAt }
let webhookSyncedAt = 0;

function parseAllowedOrigins(env) {
  const raw = env && typeof env.ALLOWED_ORIGINS === 'string' ? env.ALLOWED_ORIGINS.trim() : '';
  if (!raw || raw === '*') return null;
  const list = raw
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  return list.length ? new Set(list) : null;
}

function resolveCors(request, env) {
  const allowed = parseAllowedOrigins(env);
  const origin = (request.headers.get('Origin') || '').replace(/\/+$/, '');
  const baseHeaders = {
    'Access-Control-Allow-Methods': 'GET, HEAD, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Bot-Token, Range',
    'Access-Control-Expose-Headers': 'Content-Length, Content-Type, Content-Disposition, Content-Range, Accept-Ranges',
    'Access-Control-Max-Age': '86400',
  };

  if (!allowed) {
    return {
      allowed: true,
      headers: { 'Access-Control-Allow-Origin': '*', ...baseHeaders },
    };
  }

  if (origin && !allowed.has(origin)) {
    return { allowed: false, headers: {} };
  }

  const headers = { ...baseHeaders, Vary: 'Origin' };
  if (origin) headers['Access-Control-Allow-Origin'] = origin;
  return { allowed: true, headers };
}

function jsonResponse(obj, status, corsHeaders) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...corsHeaders,
    },
  });
}

function extractToken(request) {
  const raw = request.headers.get('X-Bot-Token');
  if (!raw) return null;
  const token = raw.trim();
  return TOKEN_RE.test(token) ? token : null;
}

function isSafeFilePath(filePath) {
  if (!filePath || filePath.length > 512) return false;
  if (filePath.startsWith('/') || filePath.includes('\\')) return false;
  for (let i = 0; i < filePath.length; i++) {
    const code = filePath.charCodeAt(i);
    if (code < 32 || code === 127) return false;
  }
  const segments = filePath.split('/');
  for (const seg of segments) {
    if (!seg || seg === '.' || seg === '..') return false;
  }
  return true;
}

/* ------------------------------------------------------------------------- */
/* Crypto & Identity helpers                                                 */
/* ------------------------------------------------------------------------- */

async function sha256Hex(str) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function bytesToBase64(bytes) {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

function base64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function bytesToBase64Url(bytes) {
  return bytesToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(str) {
  const b64 = String(str || '').replace(/-/g, '+').replace(/_/g, '/');
  const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
  return base64ToBytes(b64 + pad);
}

function hexToBytes(hex) {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function bytesToHex(bytes) {
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function signVerifyHmac(dataBytes, secret) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(String(secret)),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, dataBytes));
  return sig.subarray(0, 10);
}

// 46 raw bytes (32B owner_hash + 4B exp_sec + 10B HMAC) -> 62 base64url chars -> "s_" + 62 = 64 chars (Telegram deep-link max).
async function createSignedVerifyToken(ownerHashHex, ttlSeconds, secret) {
  const hashBytes = hexToBytes(ownerHashHex);
  const expSec = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload = new Uint8Array(36);
  payload.set(hashBytes, 0);
  new DataView(payload.buffer).setUint32(32, expSec, false);
  const mac = await signVerifyHmac(payload, secret);
  const full = new Uint8Array(46);
  full.set(payload, 0);
  full.set(mac, 36);
  return `s_${bytesToBase64Url(full)}`;
}

async function verifySignedVerifyToken(tokenStr, secret) {
  if (!tokenStr || !tokenStr.startsWith('s_')) return null;
  let full;
  try { full = base64UrlToBytes(tokenStr.slice(2)); } catch (err) { return null; }
  if (full.length !== 46) return null;
  const payload = full.subarray(0, 36);
  const providedMac = full.subarray(36, 46);
  const expectedMac = await signVerifyHmac(payload, secret);
  let diff = 0;
  for (let i = 0; i < 10; i++) diff |= (providedMac[i] ^ expectedMac[i]);
  if (diff !== 0) return null;
  const expSec = new DataView(payload.buffer, payload.byteOffset, payload.byteLength).getUint32(32, false);
  if (Math.floor(Date.now() / 1000) > expSec) return { expired: true };
  return { expired: false, owner_hash: bytesToHex(payload.subarray(0, 32)) };
}

async function importSealKey(secret) {
  const keyBytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(secret)));
  return crypto.subtle.importKey('raw', keyBytes, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

async function sealJson(obj, secret) {
  const key = await importSealKey(secret);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plain = new TextEncoder().encode(JSON.stringify(obj));
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain));
  const combined = new Uint8Array(iv.length + cipher.length);
  combined.set(iv, 0);
  combined.set(cipher, iv.length);
  return bytesToBase64(combined);
}

async function unsealJson(sealedB64, secret) {
  const key = await importSealKey(secret);
  const combined = base64ToBytes(sealedB64);
  if (combined.length < 13) throw new Error('Corrupted share secret payload');
  const iv = combined.subarray(0, 12);
  const cipher = combined.subarray(12);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipher);
  return JSON.parse(new TextDecoder().decode(plain));
}

function randomShareId(len = 12) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const rand = crypto.getRandomValues(new Uint8Array(len * 2));
  let out = '';
  for (let i = 0; i < rand.length && out.length < len; i++) {
    if (rand[i] < 248) out += alphabet[rand[i] % 62];
  }
  while (out.length < len) {
    out += alphabet[crypto.getRandomValues(new Uint8Array(1))[0] % 62];
  }
  return out;
}

function normalizeUsername(raw) {
  const cleaned = String(raw || '').trim().replace(/^@+/, '').toLowerCase();
  return USERNAME_RE.test(cleaned) ? cleaned : null;
}

async function verifyBotIdentity(token) {
  const hash = await sha256Hex(token);
  const cached = identityCache.get(hash);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.value;
  }

  let upstream;
  try {
    upstream = await fetch(`https://api.telegram.org/bot${token}/getMe`, { method: 'GET' });
  } catch (err) {
    return { ok: false, status: 502, error: 'Could not verify bot identity with Telegram.' };
  }
  let payload = {};
  try { payload = await upstream.json(); } catch (err) {}
  if (!upstream.ok || !payload.ok || !payload.result) {
    return { ok: false, status: 401, error: 'Invalid bot token.' };
  }

  const bot = payload.result;
  const value = {
    ok: true,
    hash,
    id: bot.id,
    username: String(bot.username || '').toLowerCase(),
    rawUsername: String(bot.username || ''),
    firstName: String(bot.first_name || ''),
  };
  if (identityCache.size > 200) identityCache.clear();
  identityCache.set(hash, { value, expiresAt: Date.now() + IDENTITY_CACHE_TTL_MS });
  return value;
}

function isExpired(record) {
  return Boolean(record?.expires_at && Date.now() > Date.parse(record.expires_at));
}

function publicShareView(record, isOwner = false) {
  const kind = record.kind === 'folder' || record.meta?.kind === 'folder' ? 'folder' : 'file';
  const view = {
    id: record.id,
    kind,
    file_internal_id: isOwner ? (record.file_internal_id || null) : undefined,
    folder_id: isOwner && kind === 'folder' ? (record.folder_id || null) : undefined,
    access: record.access,
    require_approval: record.access === 'invite' ? (record.require_approval !== false) : undefined,
    allowed_users: isOwner ? (record.allowed_users || []) : undefined,
    owner_username: record.owner_username || '',
    created_at: record.created_at,
    expires_at: record.expires_at || null,
    meta: { ...(record.meta || {}), kind },
    is_owner: isOwner,
  };
  if (isOwner && record.access === 'invite') {
    view.pending_requests = Array.isArray(record.pending_requests)
      ? record.pending_requests.map((r) => ({ hash: r.hash, username: r.username, requested_at: r.requested_at }))
      : [];
    view.approved_users = Array.isArray(record.approved_users)
      ? record.approved_users.map((a) => ({ hash: a.hash, username: a.username, approved_at: a.approved_at }))
      : [];
  }
  return view;
}

/* ------------------------------------------------------------------------- */
/* Live Pinned-Index Resolver (for live folder shares & renamed files)       */
/* ------------------------------------------------------------------------- */

function isPathUnder(child, ancestor) {
  if (!ancestor) return true;
  return child === ancestor || child.startsWith(`${ancestor}/`);
}

function basePathName(p) {
  const s = String(p || '').replace(/^\/+|\/+$/g, '');
  if (!s) return '';
  const idx = s.lastIndexOf('/');
  return idx >= 0 ? s.slice(idx + 1) : s;
}

async function fetchOwnerLiveIndex(ownerToken, storageChatId, { bypassCheckCache = false } = {}) {
  const chatId = String(storageChatId || '').trim();
  if (!ownerToken || !chatId) return { ok: false, status: 500, error: 'Missing storage chat reference.' };

  const tokenHash = await sha256Hex(ownerToken);
  const checkKey = `${tokenHash}:${chatId}`;
  let pinnedMsgId = null;
  let indexFileId = null;

  const cachedCheck = !bypassCheckCache ? indexCheckCache.get(checkKey) : null;
  if (cachedCheck && Date.now() < cachedCheck.expiresAt) {
    pinnedMsgId = cachedCheck.pinnedMsgId;
    indexFileId = cachedCheck.indexFileId;
  } else {
    let chatRes;
    try {
      chatRes = await fetch(`https://api.telegram.org/bot${ownerToken}/getChat?chat_id=${encodeURIComponent(chatId)}`, { method: 'GET' });
    } catch (err) {
      return { ok: false, status: 502, error: 'Could not reach Telegram to read shared folder.' };
    }
    let chatPayload = {};
    try { chatPayload = await chatRes.json(); } catch (err) {}
    if (!chatRes.ok || !chatPayload.ok || !chatPayload.result) {
      return { ok: false, status: 404, error: 'The shared folder is no longer accessible.' };
    }
    const pinned = chatPayload.result.pinned_message || null;
    const doc = pinned?.document || null;
    if (!doc?.file_id) {
      return { ok: false, status: 404, error: 'Owner Drive index is unavailable.' };
    }
    pinnedMsgId = String(pinned.message_id || doc.file_id);
    indexFileId = String(doc.file_id);
    if (indexCheckCache.size > 200) indexCheckCache.clear();
    indexCheckCache.set(checkKey, {
      pinnedMsgId,
      indexFileId,
      expiresAt: Date.now() + INDEX_CHECK_CACHE_TTL_MS,
    });
  }

  const bodyKey = `${tokenHash}:${chatId}:${pinnedMsgId}`;
  const cachedBody = indexBodyCache.get(bodyKey);
  if (cachedBody && Date.now() < cachedBody.expiresAt) {
    return { ok: true, index: cachedBody.index };
  }

  const resolved = await resolveTelegramFilePath(ownerToken, indexFileId);
  if (!resolved.ok) return resolved;

  const encodedPath = String(resolved.filePath).split('/').map(encodeURIComponent).join('/');
  let dl;
  try {
    dl = await fetch(`https://api.telegram.org/file/bot${ownerToken}/${encodedPath}`, { method: 'GET' });
  } catch (err) {
    return { ok: false, status: 502, error: 'Could not load shared Drive index from Telegram.' };
  }
  if (!dl.ok) {
    return { ok: false, status: 502, error: 'Could not download shared Drive index.' };
  }
  let index;
  try { index = await dl.json(); } catch (err) {
    return { ok: false, status: 500, error: 'Owner Drive index is malformed.' };
  }

  if (indexBodyCache.size > 50) indexBodyCache.clear();
  indexBodyCache.set(bodyKey, { index, expiresAt: Date.now() + INDEX_BODY_CACHE_TTL_MS });
  return { ok: true, index };
}

function resolveLiveSharedFolder(index, folderId, fallbackPath) {
  const rawFolders = Array.isArray(index?.folders) ? index.folders : [];
  const rawFiles = Array.isArray(index?.files) ? index.files : [];

  let currentPath = null;
  if (folderId) {
    const byId = rawFolders.find((f) => f && typeof f === 'object' && String(f.id || '') === String(folderId));
    if (byId && byId.path) currentPath = String(byId.path).replace(/^\/+|\/+$/g, '');
  }
  if (!currentPath && fallbackPath) {
    const cleanFb = String(fallbackPath).replace(/^\/+|\/+$/g, '');
    const existsInFolders = rawFolders.some((f) => {
      const p = String(typeof f === 'object' ? f?.path : f || '').replace(/^\/+|\/+$/g, '');
      return p && isPathUnder(p, cleanFb);
    });
    const existsInFiles = rawFiles.some((f) => {
      const p = String(f?.folder_path || '').replace(/^\/+|\/+$/g, '');
      return p && isPathUnder(p, cleanFb);
    });
    if (existsInFolders || existsInFiles) currentPath = cleanFb;
  }

  if (!currentPath) {
    return { ok: false, status: 404, error: 'This shared folder has been deleted by the owner.' };
  }

  const folderName = basePathName(currentPath) || 'Shared folder';
  const relFolderSet = new Set();
  const addRelAncestors = (rel) => {
    let cur = rel;
    while (cur) {
      relFolderSet.add(cur);
      const slash = cur.lastIndexOf('/');
      cur = slash >= 0 ? cur.slice(0, slash) : '';
    }
  };

  for (const f of rawFolders) {
    const p = String(typeof f === 'object' ? f?.path : f || '').replace(/^\/+|\/+$/g, '');
    if (p && p !== currentPath && p.startsWith(`${currentPath}/`)) {
      addRelAncestors(p.slice(currentPath.length + 1));
    }
  }

  const files = [];
  const rawFileMap = new Map();
  for (const f of rawFiles) {
    if (!f || typeof f !== 'object' || !f.id) continue;
    const fp = String(f.folder_path || '').replace(/^\/+|\/+$/g, '');
    if (!isPathUnder(fp, currentPath)) continue;
    // Skip nested un-owned shortcuts that lack Telegram file references in owner's bot.
    const hasManifest = Array.isArray(f.chunk_manifest) && f.chunk_manifest.length > 0;
    if (!f.file_id && !hasManifest) continue;

    const relFolder = fp === currentPath ? '' : fp.slice(currentPath.length + 1);
    if (relFolder) addRelAncestors(relFolder);

    const id = String(f.id);
    rawFileMap.set(id, f);
    files.push({
      id,
      file_name: String(f.file_name || 'file'),
      rel_folder: relFolder,
      file_size: Number(f.file_size) || 0,
      mime_type: String(f.mime_type || 'application/octet-stream'),
      uploaded_at: String(f.uploaded_at || ''),
      chunk_count: hasManifest ? f.chunk_manifest.length : (Number(f.chunk_count) || 0),
    });
  }

  const folders = [...relFolderSet].sort((a, b) => a.localeCompare(b));
  return {
    ok: true,
    folder_name: folderName,
    folders,
    files,
    rawFileMap,
  };
}

function requireSharingConfigured(env, corsHeaders) {
  if (!env?.SHARES_KV || !env?.SHARE_SECRET) {
    return jsonResponse(
      { ok: false, error: 'Sharing is not configured on this Worker (missing SHARES_KV or SHARE_SECRET).' },
      503,
      corsHeaders
    );
  }
  return null;
}

/* ------------------------------------------------------------------------- */
/* KV list helpers (owner index & recipient inbox)                           */
/* ------------------------------------------------------------------------- */

async function kvReadJson(kv, key, fallback) {
  const raw = await kv.get(key);
  if (!raw) return fallback;
  try { return JSON.parse(raw); } catch (err) { return fallback; }
}

async function addOwnerShareId(kv, ownerHash, shareId) {
  const key = `owner:${ownerHash}`;
  const list = await kvReadJson(kv, key, []);
  const next = [shareId, ...list.filter((id) => id !== shareId)].slice(0, 500);
  await kv.put(key, JSON.stringify(next));
}

async function removeOwnerShareId(kv, ownerHash, shareId) {
  const key = `owner:${ownerHash}`;
  const list = await kvReadJson(kv, key, []);
  const next = list.filter((id) => id !== shareId);
  if (next.length) await kv.put(key, JSON.stringify(next));
  else await kv.delete(key);
}

async function addInboxEntry(kv, username, shareId) {
  const key = `inbox:${username}`;
  const list = await kvReadJson(kv, key, []);
  const next = [shareId, ...list.filter((id) => id !== shareId)].slice(0, 500);
  await kv.put(key, JSON.stringify(next));
}

async function removeInboxEntry(kv, username, shareId) {
  const key = `inbox:${username}`;
  const list = await kvReadJson(kv, key, []);
  const next = list.filter((id) => id !== shareId);
  if (next.length) await kv.put(key, JSON.stringify(next));
  else await kv.delete(key);
}

/* ------------------------------------------------------------------------- */
/* One-tap personal Telegram @username verification                          */
/* ------------------------------------------------------------------------- */

async function getVerifiedHandle(kv, ownerHash) {
  if (!kv || !ownerHash) return null;
  const rec = await kvReadJson(kv, `user_handle:${ownerHash}`, null);
  if (!rec || !rec.username) return null;
  return rec;
}

async function sendVerifyBotMessage(verifyToken, chatId, text) {
  const token = String(verifyToken || '').trim();
  if (!token) return;
  try {
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text }),
    });
  } catch (err) {}
}

async function ensureVerifyWebhook(env, origin) {
  const verifyToken = String(env?.VERIFY_BOT_TOKEN || '').trim();
  if (!verifyToken) return { ok: false, error: 'VERIFY_BOT_TOKEN is not configured.' };
  const webhookUrl = `${origin}/verify/webhook`;
  const webhookSecret = String(env?.VERIFY_WEBHOOK_SECRET || '').trim();

  if (webhookSyncedAt && Date.now() - webhookSyncedAt < WEBHOOK_SYNC_TTL_MS) {
    return { ok: true };
  }

  const body = {
    url: webhookUrl,
    allowed_updates: ['message'],
  };
  if (webhookSecret) body.secret_token = webhookSecret;

  let res;
  try {
    res = await fetch(`https://api.telegram.org/bot${verifyToken}/setWebhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch (err) {
    return { ok: false, error: 'Could not reach Telegram to register the verification webhook.' };
  }

  let payload = {};
  try { payload = await res.json(); } catch (err) {}
  if (!res.ok || !payload.ok) {
    return { ok: false, error: payload.description || 'Could not configure the Telegram verification webhook.' };
  }
  webhookSyncedAt = Date.now();
  return { ok: true };
}

async function handleVerifyStart(request, url, env, corsHeaders) {
  const cfgErr = requireSharingConfigured(env, corsHeaders);
  if (cfgErr) return cfgErr;
  if (request.method !== 'POST') {
    return jsonResponse({ ok: false, error: 'Method not allowed' }, 405, corsHeaders);
  }
  const verifyToken = String(env.VERIFY_BOT_TOKEN || '').trim();
  if (!verifyToken) {
    return jsonResponse(
      { ok: false, error: 'Personal @username verification is not configured on this Worker yet.' },
      503,
      corsHeaders
    );
  }

  const token = extractToken(request);
  if (!token) {
    return jsonResponse({ ok: false, error: 'Valid X-Bot-Token header is required' }, 401, corsHeaders);
  }
  const caller = await verifyBotIdentity(token);
  if (!caller.ok) {
    return jsonResponse({ ok: false, error: caller.error }, caller.status || 401, corsHeaders);
  }

  const [verifyBot, hook] = await Promise.all([
    verifyBotIdentity(verifyToken),
    ensureVerifyWebhook(env, url.origin),
  ]);
  if (!verifyBot.ok || !verifyBot.rawUsername) {
    return jsonResponse({ ok: false, error: 'Could not reach the verification bot on Telegram.' }, 502, corsHeaders);
  }
  if (!hook.ok) {
    return jsonResponse({ ok: false, error: hook.error }, 502, corsHeaders);
  }

  // Stateless HMAC-signed token (64 chars exact) eliminates cross-region KV propagation lag when user taps START right away!
  const nonce = await createSignedVerifyToken(caller.hash, VERIFY_NONCE_TTL_SECONDS, env.SHARE_SECRET);

  return jsonResponse(
    {
      ok: true,
      nonce,
      verify_bot_username: verifyBot.rawUsername,
      deep_link: `https://t.me/${verifyBot.rawUsername}?start=${nonce}`,
      expires_in_seconds: VERIFY_NONCE_TTL_SECONDS,
    },
    200,
    corsHeaders
  );
}

async function handleVerifyWebhook(request, env) {
  if (request.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 });
  }
  const verifyToken = String(env?.VERIFY_BOT_TOKEN || '').trim();
  if (!env?.SHARES_KV || !verifyToken) {
    return new Response('Not configured', { status: 503 });
  }
  const expectedSecret = String(env.VERIFY_WEBHOOK_SECRET || '').trim();
  if (expectedSecret) {
    const incomingSecret = (request.headers.get('X-Telegram-Bot-Api-Secret-Token') || '').trim();
    if (incomingSecret !== expectedSecret) {
      return new Response('Forbidden', { status: 403 });
    }
  }

  let update;
  try { update = await request.json(); } catch (err) {
    return new Response('Bad Request', { status: 400 });
  }

  const msg = update?.message;
  const chatId = msg?.chat?.id;
  const from = msg?.from;
  const text = String(msg?.text || '').trim();
  if (!chatId || !from) return new Response('ok', { status: 200 });

  if (!text.startsWith('/start')) {
    await sendVerifyBotMessage(
      verifyToken,
      chatId,
      'Open Telegram Cloud and tap "Verify your @username" to get a verification link.'
    );
    return new Response('ok', { status: 200 });
  }

  const parts = text.split(/\s+/);
  const nonce = parts[1] || '';
  if (!NONCE_RE.test(nonce)) {
    await sendVerifyBotMessage(
      verifyToken,
      chatId,
      'Open Telegram Cloud and tap "Verify your @username" to link your Telegram handle.'
    );
    return new Response('ok', { status: 200 });
  }

  // Resolve owner_hash instantly via HMAC for s_ tokens (zero KV read / zero eventual-consistency lag),
  // falling back to KV lookup for legacy v_ nonces.
  let ownerHash = null;
  let legacyNonceRec = null;
  if (nonce.startsWith('s_')) {
    const verified = await verifySignedVerifyToken(nonce, env.SHARE_SECRET);
    if (!verified || verified.expired) {
      await sendVerifyBotMessage(
        verifyToken,
        chatId,
        'That verification link has expired. Return to Telegram Cloud and tap Verify again.'
      );
      return new Response('ok', { status: 200 });
    }
    ownerHash = verified.owner_hash;
  } else {
    legacyNonceRec = await kvReadJson(env.SHARES_KV, `verify_nonce:${nonce}`, null);
    if (!legacyNonceRec || !legacyNonceRec.owner_hash) {
      await sendVerifyBotMessage(
        verifyToken,
        chatId,
        'That verification link has expired. Return to Telegram Cloud and tap Verify again.'
      );
      return new Response('ok', { status: 200 });
    }
    ownerHash = legacyNonceRec.owner_hash;
  }

  const doneKeySuffix = nonce.startsWith('s_') ? (await sha256Hex(nonce)).slice(0, 24) : nonce;
  const rawUsername = String(from.username || '').trim();
  const normUsername = normalizeUsername(rawUsername);
  if (!normUsername) {
    const errMsg = 'Your Telegram account does not have a @username yet. Set one in Telegram Settings → Username, then try again.';
    if (legacyNonceRec) {
      await env.SHARES_KV.put(
        `verify_nonce:${nonce}`,
        JSON.stringify({ ...legacyNonceRec, status: 'error', error: errMsg }),
        { expirationTtl: 180 }
      );
    }
    await env.SHARES_KV.put(
      `verify_done:${doneKeySuffix}`,
      '1',
      {
        expirationTtl: 180,
        metadata: {
          owner_hash: ownerHash,
          status: 'error',
          error: errMsg,
        },
      }
    );
    await sendVerifyBotMessage(
      verifyToken,
      chatId,
      'Your Telegram account does not have a @username yet. Set one in Telegram Settings → Username, then tap Verify again in Telegram Cloud.'
    );
    return new Response('ok', { status: 200 });
  }

  const verifiedAt = new Date().toISOString();

  // Clean up any prior binding for this storage bot or this Telegram handle.
  const prevForOwner = await getVerifiedHandle(env.SHARES_KV, ownerHash);
  if (prevForOwner && prevForOwner.username && prevForOwner.username !== normUsername) {
    await env.SHARES_KV.delete(`handle_owner:${prevForOwner.username}`);
  }
  const prevForHandle = await kvReadJson(env.SHARES_KV, `handle_owner:${normUsername}`, null);
  if (prevForHandle && prevForHandle.owner_hash && prevForHandle.owner_hash !== ownerHash) {
    await env.SHARES_KV.delete(`user_handle:${prevForHandle.owner_hash}`);
  }

  const writes = [
    env.SHARES_KV.put(
      `user_handle:${ownerHash}`,
      JSON.stringify({
        username: normUsername,
        raw_username: rawUsername,
        telegram_id: String(from.id || ''),
        method: 'webhook',
        verified_at: verifiedAt,
      })
    ),
    env.SHARES_KV.put(
      `handle_owner:${normUsername}`,
      JSON.stringify({
        owner_hash: ownerHash,
        telegram_id: String(from.id || ''),
        method: 'webhook',
        verified_at: verifiedAt,
      })
    ),
    // Separate completion key with metadata so kv.list() reads it immediately without Cloudflare KV's 60s get() edge cache.
    env.SHARES_KV.put(
      `verify_done:${doneKeySuffix}`,
      '1',
      {
        expirationTtl: 300,
        metadata: {
          owner_hash: ownerHash,
          status: 'verified',
          username: rawUsername,
          verified_at: verifiedAt,
        },
      }
    ),
  ];
  if (legacyNonceRec) {
    writes.push(
      env.SHARES_KV.put(
        `verify_nonce:${nonce}`,
        JSON.stringify({
          ...legacyNonceRec,
          status: 'verified',
          username: normUsername,
          raw_username: rawUsername,
          verified_at: verifiedAt,
        }),
        { expirationTtl: 180 }
      )
    );
  }
  await Promise.all(writes);

  await sendVerifyBotMessage(
    verifyToken,
    chatId,
    `✅ Verified! Your Telegram handle @${rawUsername} is now linked to Telegram Cloud. You can return to the app.`
  );
  return new Response('ok', { status: 200 });
}

async function handleVerifyAuto(request, env, corsHeaders) {
  const cfgErr = requireSharingConfigured(env, corsHeaders);
  if (cfgErr) return cfgErr;
  if (request.method !== 'POST') {
    return jsonResponse({ ok: false, error: 'Method not allowed' }, 405, corsHeaders);
  }
  const token = extractToken(request);
  if (!token) {
    return jsonResponse({ ok: false, error: 'Valid X-Bot-Token header is required' }, 401, corsHeaders);
  }

  let body;
  try { body = await request.json(); } catch (err) {
    return jsonResponse({ ok: false, error: 'Invalid JSON body' }, 400, corsHeaders);
  }
  const chatId = String(body?.chat_id || '').trim();
  if (!chatId) {
    return jsonResponse({ ok: false, error: 'chat_id is required' }, 400, corsHeaders);
  }

  const caller = await verifyBotIdentity(token);
  if (!caller.ok) {
    return jsonResponse({ ok: false, error: caller.error }, caller.status || 401, corsHeaders);
  }

  // Already verified? Return immediately.
  const existing = await getVerifiedHandle(env.SHARES_KV, caller.hash);
  if (existing?.username) {
    return jsonResponse(
      {
        ok: true,
        verified: true,
        username: existing.raw_username || existing.username,
        method: existing.method || 'webhook',
        verified_at: existing.verified_at || null,
      },
      200,
      corsHeaders
    );
  }

  // Ask Telegram server-side for the chosen storage chat. Only private chats with a user who /started this bot succeed.
  let chatRes;
  try {
    chatRes = await fetch(`https://api.telegram.org/bot${token}/getChat?chat_id=${encodeURIComponent(chatId)}`, {
      method: 'GET',
    });
  } catch (err) {
    return jsonResponse({ ok: false, error: 'Could not reach Telegram to inspect storage chat.' }, 502, corsHeaders);
  }
  let chatPayload = {};
  try { chatPayload = await chatRes.json(); } catch (err) {}
  if (!chatRes.ok || !chatPayload.ok || !chatPayload.result) {
    return jsonResponse({ ok: true, verified: false, reason: 'chat_unavailable' }, 200, corsHeaders);
  }

  const chat = chatPayload.result;
  if (chat.type !== 'private') {
    return jsonResponse({ ok: true, verified: false, reason: 'not_private_chat' }, 200, corsHeaders);
  }

  const rawUsername = String(chat.username || '').trim();
  const normUsername = normalizeUsername(rawUsername);
  if (!normUsername) {
    return jsonResponse({ ok: true, verified: false, reason: 'no_username' }, 200, corsHeaders);
  }

  // Do not silently hijack a handle already strongly verified via the central verifier bot by another storage bot.
  const existingOwner = await kvReadJson(env.SHARES_KV, `handle_owner:${normUsername}`, null);
  if (existingOwner && existingOwner.owner_hash && existingOwner.owner_hash !== caller.hash) {
    if (existingOwner.method === 'webhook') {
      return jsonResponse({ ok: true, verified: false, reason: 'needs_manual_verify' }, 200, corsHeaders);
    }
    await env.SHARES_KV.delete(`user_handle:${existingOwner.owner_hash}`);
  }

  const verifiedAt = new Date().toISOString();
  await env.SHARES_KV.put(
    `user_handle:${caller.hash}`,
    JSON.stringify({
      username: normUsername,
      raw_username: rawUsername,
      telegram_id: String(chat.id || ''),
      method: 'auto',
      verified_at: verifiedAt,
    })
  );
  await env.SHARES_KV.put(
    `handle_owner:${normUsername}`,
    JSON.stringify({
      owner_hash: caller.hash,
      telegram_id: String(chat.id || ''),
      method: 'auto',
      verified_at: verifiedAt,
    })
  );

  return jsonResponse(
    {
      ok: true,
      verified: true,
      username: rawUsername,
      method: 'auto',
      verified_at: verifiedAt,
    },
    200,
    corsHeaders
  );
}

async function handleVerifyStatus(request, url, env, corsHeaders) {
  const cfgErr = requireSharingConfigured(env, corsHeaders);
  if (cfgErr) return cfgErr;
  if (request.method !== 'GET') {
    return jsonResponse({ ok: false, error: 'Method not allowed' }, 405, corsHeaders);
  }
  const token = extractToken(request);
  if (!token) {
    return jsonResponse({ ok: false, error: 'Valid X-Bot-Token header is required' }, 401, corsHeaders);
  }
  const nonce = String(url.searchParams.get('nonce') || '').trim();
  if (!NONCE_RE.test(nonce)) {
    return jsonResponse({ ok: false, error: 'Invalid verification nonce' }, 400, corsHeaders);
  }

  const callerHash = await sha256Hex(token);
  const doneKeySuffix = nonce.startsWith('s_') ? (await sha256Hex(nonce)).slice(0, 24) : nonce;

  // Check uncached kv.list() on verify_done:<suffix> first to avoid Cloudflare KV's 60s get() edge cache.
  if (typeof env.SHARES_KV.list === 'function') {
    try {
      const doneList = await env.SHARES_KV.list({ prefix: `verify_done:${doneKeySuffix}`, limit: 1 });
      const hit = doneList?.keys?.find((k) => k.name === `verify_done:${doneKeySuffix}`);
      const meta = hit?.metadata;
      if (meta) {
        if (meta.owner_hash && meta.owner_hash !== callerHash) {
          return jsonResponse({ ok: false, error: 'Forbidden' }, 403, corsHeaders);
        }
        if (meta.status === 'verified' && meta.username) {
          return jsonResponse(
            { ok: true, status: 'verified', username: meta.username, verified_at: meta.verified_at || null },
            200,
            corsHeaders
          );
        }
        if (meta.status === 'error') {
          return jsonResponse(
            { ok: true, status: 'error', error: meta.error || 'Verification failed.' },
            200,
            corsHeaders
          );
        }
      }
    } catch (err) {}
  }

  if (nonce.startsWith('s_')) {
    const verified = await verifySignedVerifyToken(nonce, env.SHARE_SECRET);
    if (!verified || verified.expired) {
      return jsonResponse({ ok: true, status: 'expired' }, 200, corsHeaders);
    }
    if (verified.owner_hash !== callerHash) {
      return jsonResponse({ ok: false, error: 'Forbidden' }, 403, corsHeaders);
    }
    return jsonResponse({ ok: true, status: 'pending' }, 200, corsHeaders);
  }

  const rec = await kvReadJson(env.SHARES_KV, `verify_nonce:${nonce}`, null);
  if (!rec) {
    return jsonResponse({ ok: true, status: 'expired' }, 200, corsHeaders);
  }
  if (rec.owner_hash !== callerHash) {
    return jsonResponse({ ok: false, error: 'Forbidden' }, 403, corsHeaders);
  }

  if (rec.status === 'verified') {
    return jsonResponse(
      { ok: true, status: 'verified', username: rec.raw_username || rec.username, verified_at: rec.verified_at },
      200,
      corsHeaders
    );
  }
  if (rec.status === 'error') {
    return jsonResponse({ ok: true, status: 'error', error: rec.error || 'Verification failed.' }, 200, corsHeaders);
  }
  return jsonResponse({ ok: true, status: 'pending' }, 200, corsHeaders);
}

async function handleVerifyMe(request, env, corsHeaders) {
  const cfgErr = requireSharingConfigured(env, corsHeaders);
  if (cfgErr) return cfgErr;
  const token = extractToken(request);
  if (!token) {
    return jsonResponse({ ok: false, error: 'Valid X-Bot-Token header is required' }, 401, corsHeaders);
  }
  const ownerHash = await sha256Hex(token);

  if (request.method === 'DELETE') {
    const existing = await getVerifiedHandle(env.SHARES_KV, ownerHash);
    if (existing?.username) {
      await env.SHARES_KV.delete(`handle_owner:${existing.username}`);
    }
    await env.SHARES_KV.delete(`user_handle:${ownerHash}`);
    return jsonResponse({ ok: true, unlinked: true }, 200, corsHeaders);
  }

  if (request.method !== 'GET') {
    return jsonResponse({ ok: false, error: 'Method not allowed' }, 405, corsHeaders);
  }

  const existing = await getVerifiedHandle(env.SHARES_KV, ownerHash);
  return jsonResponse(
    {
      ok: true,
      verification_enabled: Boolean(env.VERIFY_BOT_TOKEN),
      verified: Boolean(existing?.username),
      username: existing?.raw_username || existing?.username || null,
      verified_at: existing?.verified_at || null,
    },
    200,
    corsHeaders
  );
}

/* ------------------------------------------------------------------------- */
/* Share endpoint handlers                                                   */
/* ------------------------------------------------------------------------- */

async function handleShareCreate(request, env, corsHeaders) {
  const cfgErr = requireSharingConfigured(env, corsHeaders);
  if (cfgErr) return cfgErr;
  if (request.method !== 'POST') {
    return jsonResponse({ ok: false, error: 'Method not allowed' }, 405, corsHeaders);
  }

  const token = extractToken(request);
  if (!token) {
    return jsonResponse({ ok: false, error: 'Valid X-Bot-Token header is required' }, 401, corsHeaders);
  }
  const owner = await verifyBotIdentity(token);
  if (!owner.ok) {
    return jsonResponse({ ok: false, error: owner.error }, owner.status || 401, corsHeaders);
  }

  let body;
  try { body = await request.json(); } catch (err) {
    return jsonResponse({ ok: false, error: 'Invalid JSON body' }, 400, corsHeaders);
  }

  const kind = body.kind === 'folder' ? 'folder' : 'file';
  const fileName = String(body.file_name || body.folder_name || '').trim().slice(0, 255);
  const fileSize = kind === 'folder' ? 0 : Number(body.file_size);
  const mimeType = kind === 'folder' ? 'inode/directory' : String(body.mime_type || 'application/octet-stream').slice(0, 255);
  const chunkCount = kind === 'folder' ? 0 : Math.max(0, Math.floor(Number(body.chunk_count) || 0));
  const fileInternalId = String(body.file_internal_id || '').trim().slice(0, 100);
  const folderId = String(body.folder_id || '').trim().slice(0, 100);
  const folderPath = String(body.folder_path || '').trim().replace(/^\/+|\/+$/g, '').slice(0, 512);
  const storageChatId = String(body.storage_chat_id || '').trim().slice(0, 64);

  if (!fileName || !Number.isFinite(fileSize) || fileSize < 0) {
    return jsonResponse({ ok: false, error: 'Valid name and size are required' }, 400, corsHeaders);
  }

  let sealedPayload;
  if (kind === 'folder') {
    if (!storageChatId || (!folderId && !folderPath)) {
      return jsonResponse({ ok: false, error: 'storage_chat_id and folder_id are required to share a folder' }, 400, corsHeaders);
    }
    sealedPayload = {
      token,
      kind: 'folder',
      storage_chat_id: storageChatId,
      folder_id: folderId,
      folder_path: folderPath,
    };
  } else if (chunkCount > 0) {
    if (!Array.isArray(body.chunk_manifest) || body.chunk_manifest.length !== chunkCount) {
      return jsonResponse({ ok: false, error: 'Valid chunk_manifest is required for chunked files' }, 400, corsHeaders);
    }
    const cleanManifest = body.chunk_manifest
      .map((m, idx) => ({
        chunk_index: Number.isFinite(Number(m?.chunk_index)) ? Number(m.chunk_index) : idx,
        telegram_file_id: String(m?.telegram_file_id || '').trim(),
        chunk_size: Number(m?.chunk_size) || 0,
      }))
      .sort((a, b) => a.chunk_index - b.chunk_index);
    if (cleanManifest.some((m) => !m.telegram_file_id)) {
      return jsonResponse({ ok: false, error: 'Every chunk must include telegram_file_id' }, 400, corsHeaders);
    }
    sealedPayload = {
      token,
      kind: 'file',
      storage_chat_id: storageChatId,
      file_internal_id: fileInternalId,
      file_id: '',
      chunk_manifest: cleanManifest,
    };
  } else {
    const fileId = String(body.file_id || '').trim();
    if (!fileId) {
      return jsonResponse({ ok: false, error: 'file_id is required' }, 400, corsHeaders);
    }
    sealedPayload = {
      token,
      kind: 'file',
      storage_chat_id: storageChatId,
      file_internal_id: fileInternalId,
      file_id: fileId,
      chunk_manifest: null,
    };
  }

  const access = body.access === 'restricted'
    ? 'restricted'
    : (body.access === 'invite' ? 'invite' : 'anyone');
  const requireApproval = access === 'invite' ? (body.require_approval !== false) : false;
  let allowedUsers = [];
  if (access === 'restricted') {
    const rawUsers = Array.isArray(body.allowed_users)
      ? body.allowed_users
      : String(body.allowed_users || '').split(/[\s,;]+/);
    const seen = new Set();
    for (const raw of rawUsers) {
      if (!String(raw || '').trim()) continue;
      const u = normalizeUsername(raw);
      if (!u) {
        return jsonResponse(
          { ok: false, error: `Invalid Telegram bot username: "${String(raw).trim()}". Use usernames like @friend_cloud_bot.` },
          400,
          corsHeaders
        );
      }
      if (!seen.has(u)) {
        seen.add(u);
        allowedUsers.push(u);
      }
    }
    if (!allowedUsers.length) {
      return jsonResponse(
        { ok: false, error: 'Add at least one recipient bot @username for restricted sharing.' },
        400,
        corsHeaders
      );
    }
    if (allowedUsers.length > MAX_ALLOWED_USERS) {
      return jsonResponse(
        { ok: false, error: `At most ${MAX_ALLOWED_USERS} recipients can be added per share.` },
        400,
        corsHeaders
      );
    }
  }

  const expiryHours = Number(body.expires_in_hours) || 0;
  let expiresAt = null;
  let kvOptions = undefined;
  if (expiryHours > 0) {
    const clampedHours = Math.min(expiryHours, MAX_EXPIRY_HOURS);
    const ttlSeconds = Math.max(60, Math.round(clampedHours * 3600));
    expiresAt = new Date(Date.now() + ttlSeconds * 1000).toISOString();
    kvOptions = { expirationTtl: ttlSeconds };
  }

  const shareId = randomShareId(12);
  const sealed = await sealJson(sealedPayload, env.SHARE_SECRET);
  const verifiedOwner = await getVerifiedHandle(env.SHARES_KV, owner.hash);
  const ownerDisplayUsername = verifiedOwner?.raw_username || owner.rawUsername || owner.username;
  const record = {
    v: 1,
    id: shareId,
    kind,
    file_internal_id: kind === 'file' ? fileInternalId : '',
    folder_id: kind === 'folder' ? folderId : '',
    access,
    require_approval: access === 'invite' ? requireApproval : undefined,
    allowed_users: allowedUsers,
    approved_users: access === 'invite' ? [] : undefined,
    pending_requests: access === 'invite' ? [] : undefined,
    denied_users: access === 'invite' ? [] : undefined,
    owner_hash: owner.hash,
    owner_username: ownerDisplayUsername,
    created_at: new Date().toISOString(),
    expires_at: expiresAt,
    meta: {
      kind,
      file_name: fileName,
      file_size: fileSize,
      mime_type: mimeType,
      chunk_count: chunkCount,
    },
    sealed,
  };

  await env.SHARES_KV.put(`share:${shareId}`, JSON.stringify(record), kvOptions);
  await addOwnerShareId(env.SHARES_KV, owner.hash, shareId);
  if (access === 'restricted') {
    await Promise.all(allowedUsers.map((u) => addInboxEntry(env.SHARES_KV, u, shareId)));
  }

  return jsonResponse({ ok: true, share: publicShareView(record, true) }, 201, corsHeaders);
}

function remainingShareKvOptions(record) {
  if (!record?.expires_at) return undefined;
  const remaining = Math.ceil((Date.parse(record.expires_at) - Date.now()) / 1000);
  return { expirationTtl: Math.max(60, remaining) };
}

async function kvHasUncachedPrefix(kv, exactKey) {
  if (typeof kv?.list !== 'function') return null;
  try {
    const listed = await kv.list({ prefix: exactKey, limit: 1 });
    return listed?.keys?.find((k) => k.name === exactKey) || null;
  } catch (err) {
    return null;
  }
}

async function resolveCallerDisplay(callerIdentity, env) {
  const verifiedPersonal = await getVerifiedHandle(env?.SHARES_KV, callerIdentity.hash);
  const displayUsername = verifiedPersonal?.raw_username || callerIdentity.rawUsername || callerIdentity.username || 'user';
  const handles = [];
  if (verifiedPersonal?.username) handles.push(verifiedPersonal.username);
  if (callerIdentity.username && !handles.includes(callerIdentity.username)) handles.push(callerIdentity.username);
  return { verifiedPersonal, displayUsername, handles };
}

async function authorizeShareAccess(request, record, env) {
  const token = extractToken(request);
  let callerHash = null;
  let callerIdentity = null;
  if (token) {
    callerHash = await sha256Hex(token);
  }
  const isOwner = Boolean(callerHash && callerHash === record.owner_hash);

  if (record.access === 'anyone' || isOwner) {
    return { allowed: true, isOwner };
  }

  // Restricted & Invite shares: caller MUST authenticate with a Telegram-verified bot token.
  if (!token) {
    const isInvite = record.access === 'invite';
    return {
      allowed: false,
      status: 401,
      body: {
        ok: false,
        auth_required: true,
        restricted: !isInvite,
        invite: isInvite,
        require_approval: isInvite ? (record.require_approval !== false) : undefined,
        shared_by: record.owner_username || '',
        file_name: record.meta?.file_name || '',
        error: isInvite
          ? 'Sign in with your Telegram Cloud bot to open this invite link.'
          : 'Sign in with your Telegram Cloud bot to open this shared file.',
      },
    };
  }

  callerIdentity = await verifyBotIdentity(token);
  if (!callerIdentity.ok) {
    return {
      allowed: false,
      status: callerIdentity.status || 401,
      body: { ok: false, auth_required: true, restricted: record.access === 'restricted', invite: record.access === 'invite', error: callerIdentity.error },
    };
  }

  const { verifiedPersonal, displayUsername, handles } = await resolveCallerDisplay(callerIdentity, env);

  // Invite link mode (either approval-required or auto-approve "Approval not needed")
  if (record.access === 'invite') {
    const approvedList = Array.isArray(record.approved_users) ? record.approved_users : [];
    const deniedList = Array.isArray(record.denied_users) ? record.denied_users : [];
    const pendingList = Array.isArray(record.pending_requests) ? record.pending_requests : [];

    // Check uncached kv.list() approval/denial/request markers first (avoids 60s KV get() staleness).
    const [approvedMarker, deniedMarker, reqMarker] = await Promise.all([
      kvHasUncachedPrefix(env?.SHARES_KV, `share_approved:${record.id}:${callerIdentity.hash}`),
      kvHasUncachedPrefix(env?.SHARES_KV, `share_denied:${record.id}:${callerIdentity.hash}`),
      kvHasUncachedPrefix(env?.SHARES_KV, `share_req:${record.id}:${callerIdentity.hash}`),
    ]);

    if (approvedMarker || approvedList.some((a) => a.hash === callerIdentity.hash)) {
      return { allowed: true, isOwner: false };
    }

    // Check if owner toggled to "Approval not needed" (also via uncached marker).
    const autoMarker = await kvHasUncachedPrefix(env?.SHARES_KV, `share_auto:${record.id}`);
    const requireApproval = autoMarker ? false : (record.require_approval !== false);

    if (!requireApproval) {
      if (deniedMarker || deniedList.some((d) => d.hash === callerIdentity.hash)) {
        return {
          allowed: false,
          status: 403,
          body: {
            ok: false,
            invite: true,
            invite_status: 'denied',
            shared_by: record.owner_username || '',
            file_name: record.meta?.file_name || '',
            error: `Access to this invite link was revoked by @${record.owner_username || 'the owner'}.`,
          },
        };
      }
      // Auto-approve this user and add to their Shared with me inbox!
      const now = new Date().toISOString();
      const nextApproved = [
        ...approvedList.filter((a) => a.hash !== callerIdentity.hash),
        { hash: callerIdentity.hash, username: displayUsername, handles, approved_at: now },
      ].slice(-200);
      const updated = {
        ...record,
        approved_users: nextApproved,
        pending_requests: pendingList.filter((p) => p.hash !== callerIdentity.hash),
      };
      const kvOpts = remainingShareKvOptions(record);
      await Promise.all([
        env.SHARES_KV.put(`share:${record.id}`, JSON.stringify(updated), kvOpts),
        env.SHARES_KV.put(`share_approved:${record.id}:${callerIdentity.hash}`, '1', {
          ...(kvOpts || {}),
          metadata: { username: displayUsername, approved_at: now },
        }),
        ...handles.map((h) => addInboxEntry(env.SHARES_KV, h, record.id)),
      ]);
      return { allowed: true, isOwner: false };
    }

    if (deniedMarker || deniedList.some((d) => d.hash === callerIdentity.hash)) {
      return {
        allowed: false,
        status: 403,
        body: {
          ok: false,
          invite: true,
          invite_status: 'denied',
          shared_by: record.owner_username || '',
          file_name: record.meta?.file_name || '',
          error: `Your access request was declined by @${record.owner_username || 'the owner'}.`,
        },
      };
    }

    if (reqMarker || pendingList.some((p) => p.hash === callerIdentity.hash)) {
      return {
        allowed: false,
        status: 403,
        body: {
          ok: false,
          invite: true,
          invite_status: 'pending',
          shared_by: record.owner_username || '',
          file_name: record.meta?.file_name || '',
          error: `Access requested. Waiting for @${record.owner_username || 'the owner'} to approve…`,
        },
      };
    }

    return {
      allowed: false,
      status: 403,
      body: {
        ok: false,
        invite: true,
        invite_status: 'can_request',
        shared_by: record.owner_username || '',
        file_name: record.meta?.file_name || '',
        error: `This invite link from @${record.owner_username || 'the owner'} requires approval before you can open the file.`,
      },
    };
  }

  const allowedList = Array.isArray(record.allowed_users) ? record.allowed_users : [];
  if (handles.some((h) => allowedList.includes(h))) {
    return { allowed: true, isOwner: false };
  }

  const shownHandle = verifiedPersonal?.raw_username
    ? `@${verifiedPersonal.raw_username}`
    : `@${callerIdentity.rawUsername || callerIdentity.username || 'your bot'}`;
  const verifyHint = (!verifiedPersonal && env?.VERIFY_BOT_TOKEN)
    ? ' If it was shared with your personal Telegram @username, verify your handle in Telegram Cloud first.'
    : '';

  return {
    allowed: false,
    status: 403,
    body: {
      ok: false,
      restricted: true,
      needs_verification: Boolean(!verifiedPersonal && env?.VERIFY_BOT_TOKEN),
      shared_by: record.owner_username || '',
      error: `This file was not shared with ${shownHandle}.${verifyHint}`,
    },
  };
}

async function handleShareRequest(request, shareId, env, corsHeaders) {
  const cfgErr = requireSharingConfigured(env, corsHeaders);
  if (cfgErr) return cfgErr;
  if (request.method !== 'POST') {
    return jsonResponse({ ok: false, error: 'Method not allowed' }, 405, corsHeaders);
  }
  if (!SHARE_ID_RE.test(shareId)) {
    return jsonResponse({ ok: false, error: 'Invalid share link' }, 400, corsHeaders);
  }
  const token = extractToken(request);
  if (!token) {
    return jsonResponse({ ok: false, error: 'Sign in with your bot first.' }, 401, corsHeaders);
  }
  const caller = await verifyBotIdentity(token);
  if (!caller.ok) {
    return jsonResponse({ ok: false, error: caller.error }, caller.status || 401, corsHeaders);
  }

  const record = await kvReadJson(env.SHARES_KV, `share:${shareId}`, null);
  if (!record || isExpired(record)) {
    return jsonResponse({ ok: false, error: 'This invite link has expired or been revoked.' }, 404, corsHeaders);
  }
  if (record.access !== 'invite') {
    return jsonResponse({ ok: false, error: 'This link is not an invite share.' }, 400, corsHeaders);
  }
  if (record.owner_hash === caller.hash) {
    return jsonResponse({ ok: true, status: 'approved' }, 200, corsHeaders);
  }

  const { displayUsername, handles } = await resolveCallerDisplay(caller, env);
  const approvedList = Array.isArray(record.approved_users) ? record.approved_users : [];
  const deniedList = Array.isArray(record.denied_users) ? record.denied_users : [];
  const pendingList = Array.isArray(record.pending_requests) ? record.pending_requests : [];

  const [approvedMarker, deniedMarker] = await Promise.all([
    kvHasUncachedPrefix(env.SHARES_KV, `share_approved:${shareId}:${caller.hash}`),
    kvHasUncachedPrefix(env.SHARES_KV, `share_denied:${shareId}:${caller.hash}`),
  ]);
  if (approvedMarker || approvedList.some((a) => a.hash === caller.hash)) {
    return jsonResponse({ ok: true, status: 'approved' }, 200, corsHeaders);
  }
  if (deniedMarker || deniedList.some((d) => d.hash === caller.hash)) {
    return jsonResponse({ ok: false, invite_status: 'denied', error: 'Your access request was declined by the owner.' }, 403, corsHeaders);
  }

  const kvOpts = remainingShareKvOptions(record);
  const now = new Date().toISOString();

  // If owner switched to "Approval not needed", auto-approve immediately!
  const autoMarker = await kvHasUncachedPrefix(env.SHARES_KV, `share_auto:${shareId}`);
  if (autoMarker || record.require_approval === false) {
    const updated = {
      ...record,
      approved_users: [
        ...approvedList.filter((a) => a.hash !== caller.hash),
        { hash: caller.hash, username: displayUsername, handles, approved_at: now },
      ].slice(-200),
      pending_requests: pendingList.filter((p) => p.hash !== caller.hash),
    };
    await Promise.all([
      env.SHARES_KV.put(`share:${shareId}`, JSON.stringify(updated), kvOpts),
      env.SHARES_KV.put(`share_approved:${shareId}:${caller.hash}`, '1', {
        ...(kvOpts || {}),
        metadata: { username: displayUsername, approved_at: now },
      }),
      ...handles.map((h) => addInboxEntry(env.SHARES_KV, h, shareId)),
    ]);
    return jsonResponse({ ok: true, status: 'approved' }, 200, corsHeaders);
  }

  const entry = { hash: caller.hash, username: displayUsername, handles, requested_at: now };
  const nextPending = [...pendingList.filter((p) => p.hash !== caller.hash), entry].slice(-100);
  const updated = { ...record, pending_requests: nextPending };

  await Promise.all([
    env.SHARES_KV.put(`share:${shareId}`, JSON.stringify(updated), kvOpts),
    env.SHARES_KV.put(`share_req:${shareId}:${caller.hash}`, '1', {
      ...(kvOpts || {}),
      metadata: { hash: caller.hash, username: displayUsername, handles, requested_at: now },
    }),
  ]);
  return jsonResponse({ ok: true, status: 'pending', username: displayUsername }, 200, corsHeaders);
}

async function handleShareApprove(request, shareId, env, corsHeaders) {
  const cfgErr = requireSharingConfigured(env, corsHeaders);
  if (cfgErr) return cfgErr;
  if (request.method !== 'POST') {
    return jsonResponse({ ok: false, error: 'Method not allowed' }, 405, corsHeaders);
  }
  if (!SHARE_ID_RE.test(shareId)) {
    return jsonResponse({ ok: false, error: 'Invalid share link' }, 400, corsHeaders);
  }
  const token = extractToken(request);
  if (!token) {
    return jsonResponse({ ok: false, error: 'Valid X-Bot-Token header is required' }, 401, corsHeaders);
  }
  const callerHash = await sha256Hex(token);
  const record = await kvReadJson(env.SHARES_KV, `share:${shareId}`, null);
  if (!record || isExpired(record)) {
    return jsonResponse({ ok: false, error: 'Share not found or expired' }, 404, corsHeaders);
  }
  if (record.owner_hash !== callerHash) {
    return jsonResponse({ ok: false, error: 'Only the owner can manage invite approvals.' }, 403, corsHeaders);
  }
  if (record.access !== 'invite') {
    return jsonResponse({ ok: false, error: 'This share is not an invite link.' }, 400, corsHeaders);
  }

  let body;
  try { body = await request.json(); } catch (err) {
    return jsonResponse({ ok: false, error: 'Invalid JSON body' }, 400, corsHeaders);
  }
  const requesterHash = String(body?.requester_hash || '').trim();
  const action = body?.action === 'deny' ? 'deny' : 'approve';
  if (!requesterHash || requesterHash.length > 128) {
    return jsonResponse({ ok: false, error: 'requester_hash is required' }, 400, corsHeaders);
  }

  // Merge any uncached pending request metadata if record.pending_requests lagged behind KV get() cache.
  const pendingList = Array.isArray(record.pending_requests) ? [...record.pending_requests] : [];
  const approvedList = Array.isArray(record.approved_users) ? [...record.approved_users] : [];
  const deniedList = Array.isArray(record.denied_users) ? [...record.denied_users] : [];

  const reqMarker = await kvHasUncachedPrefix(env.SHARES_KV, `share_req:${shareId}:${requesterHash}`);
  const existingEntry =
    pendingList.find((p) => p.hash === requesterHash) ||
    approvedList.find((a) => a.hash === requesterHash) ||
    deniedList.find((d) => d.hash === requesterHash) ||
    (reqMarker?.metadata ? {
      hash: requesterHash,
      username: reqMarker.metadata.username || 'user',
      handles: Array.isArray(reqMarker.metadata.handles) ? reqMarker.metadata.handles : [],
    } : { hash: requesterHash, username: String(body?.username || 'user'), handles: [] });

  const handles = Array.isArray(existingEntry.handles) && existingEntry.handles.length
    ? existingEntry.handles
    : (normalizeUsername(existingEntry.username) ? [normalizeUsername(existingEntry.username)] : []);
  const now = new Date().toISOString();
  const kvOpts = remainingShareKvOptions(record);

  const nextPending = pendingList.filter((p) => p.hash !== requesterHash);
  let nextApproved = approvedList.filter((a) => a.hash !== requesterHash);
  let nextDenied = deniedList.filter((d) => d.hash !== requesterHash);

  const ops = [env.SHARES_KV.delete(`share_req:${shareId}:${requesterHash}`)];
  if (action === 'approve') {
    nextApproved.push({ hash: requesterHash, username: existingEntry.username || 'user', handles, approved_at: now });
    ops.push(
      env.SHARES_KV.put(`share_approved:${shareId}:${requesterHash}`, '1', {
        ...(kvOpts || {}),
        metadata: { username: existingEntry.username || 'user', approved_at: now },
      }),
      env.SHARES_KV.delete(`share_denied:${shareId}:${requesterHash}`),
      ...handles.map((h) => addInboxEntry(env.SHARES_KV, h, shareId))
    );
  } else {
    nextDenied.push({ hash: requesterHash, username: existingEntry.username || 'user', handles, denied_at: now });
    ops.push(
      env.SHARES_KV.put(`share_denied:${shareId}:${requesterHash}`, '1', {
        ...(kvOpts || {}),
        metadata: { username: existingEntry.username || 'user', denied_at: now },
      }),
      env.SHARES_KV.delete(`share_approved:${shareId}:${requesterHash}`),
      ...handles.map((h) => removeInboxEntry(env.SHARES_KV, h, shareId))
    );
  }

  const updated = {
    ...record,
    pending_requests: nextPending,
    approved_users: nextApproved.slice(-200),
    denied_users: nextDenied.slice(-200),
  };
  ops.push(env.SHARES_KV.put(`share:${shareId}`, JSON.stringify(updated), kvOpts));
  await Promise.all(ops);

  return jsonResponse({ ok: true, share: publicShareView(updated, true) }, 200, corsHeaders);
}

async function handleShareSettings(request, shareId, env, corsHeaders) {
  const cfgErr = requireSharingConfigured(env, corsHeaders);
  if (cfgErr) return cfgErr;
  if (request.method !== 'POST') {
    return jsonResponse({ ok: false, error: 'Method not allowed' }, 405, corsHeaders);
  }
  if (!SHARE_ID_RE.test(shareId)) {
    return jsonResponse({ ok: false, error: 'Invalid share link' }, 400, corsHeaders);
  }
  const token = extractToken(request);
  if (!token) {
    return jsonResponse({ ok: false, error: 'Valid X-Bot-Token header is required' }, 401, corsHeaders);
  }
  const callerHash = await sha256Hex(token);
  const record = await kvReadJson(env.SHARES_KV, `share:${shareId}`, null);
  if (!record || isExpired(record)) {
    return jsonResponse({ ok: false, error: 'Share not found or expired' }, 404, corsHeaders);
  }
  if (record.owner_hash !== callerHash) {
    return jsonResponse({ ok: false, error: 'Only the owner can update share settings.' }, 403, corsHeaders);
  }
  if (record.access !== 'invite') {
    return jsonResponse({ ok: false, error: 'Approval settings apply only to invite links.' }, 400, corsHeaders);
  }

  let body;
  try { body = await request.json(); } catch (err) {
    return jsonResponse({ ok: false, error: 'Invalid JSON body' }, 400, corsHeaders);
  }
  const requireApproval = body?.require_approval !== false;
  const kvOpts = remainingShareKvOptions(record);
  const now = new Date().toISOString();

  let nextPending = Array.isArray(record.pending_requests) ? [...record.pending_requests] : [];
  const nextApproved = Array.isArray(record.approved_users) ? [...record.approved_users] : [];
  const ops = [];

  if (!requireApproval) {
    ops.push(env.SHARES_KV.put(`share_auto:${shareId}`, '1', kvOpts));
    // Auto-approve any currently pending requests when switching to "Approval not needed".
    for (const p of nextPending) {
      if (!nextApproved.some((a) => a.hash === p.hash)) {
        nextApproved.push({ hash: p.hash, username: p.username || 'user', handles: p.handles || [], approved_at: now });
      }
      const handles = Array.isArray(p.handles) && p.handles.length
        ? p.handles
        : (normalizeUsername(p.username) ? [normalizeUsername(p.username)] : []);
      ops.push(
        env.SHARES_KV.delete(`share_req:${shareId}:${p.hash}`),
        env.SHARES_KV.put(`share_approved:${shareId}:${p.hash}`, '1', {
          ...(kvOpts || {}),
          metadata: { username: p.username || 'user', approved_at: now },
        }),
        ...handles.map((h) => addInboxEntry(env.SHARES_KV, h, shareId))
      );
    }
    nextPending = [];
  } else {
    ops.push(env.SHARES_KV.delete(`share_auto:${shareId}`));
  }

  const updated = {
    ...record,
    require_approval: requireApproval,
    pending_requests: nextPending,
    approved_users: nextApproved.slice(-200),
  };
  ops.push(env.SHARES_KV.put(`share:${shareId}`, JSON.stringify(updated), kvOpts));
  await Promise.all(ops);

  return jsonResponse({ ok: true, share: publicShareView(updated, true) }, 200, corsHeaders);
}

async function resolveShareTargetFile(record, unsealed, itemId = '') {
  const isFolder = record.kind === 'folder' || record.meta?.kind === 'folder' || unsealed?.kind === 'folder';
  if (!isFolder) {
    return {
      ok: true,
      descriptor: {
        token: unsealed.token,
        file_name: record.meta?.file_name || 'file',
        file_size: Number(record.meta?.file_size) || 0,
        mime_type: record.meta?.mime_type || 'application/octet-stream',
        file_id: unsealed.file_id || '',
        chunk_manifest: Array.isArray(unsealed.chunk_manifest) && unsealed.chunk_manifest.length ? unsealed.chunk_manifest : null,
      },
    };
  }
  const cleanItem = String(itemId || '').trim();
  if (!cleanItem) {
    return { ok: false, status: 400, error: 'item query parameter is required to access a file inside a shared folder.' };
  }
  const liveIdx = await fetchOwnerLiveIndex(unsealed.token, unsealed.storage_chat_id);
  if (!liveIdx.ok) return liveIdx;
  const folder = resolveLiveSharedFolder(liveIdx.index, unsealed.folder_id || record.folder_id, unsealed.folder_path);
  if (!folder.ok) return folder;
  const fileRec = folder.rawFileMap.get(cleanItem);
  if (!fileRec) {
    return { ok: false, status: 404, error: 'That file is no longer in this shared folder.' };
  }
  const manifest = Array.isArray(fileRec.chunk_manifest) && fileRec.chunk_manifest.length
    ? fileRec.chunk_manifest
        .map((m, idx) => ({
          chunk_index: Number.isFinite(Number(m?.chunk_index)) ? Number(m.chunk_index) : idx,
          telegram_file_id: String(m?.telegram_file_id || '').trim(),
          chunk_size: Number(m?.chunk_size) || 0,
        }))
        .filter((m) => m.telegram_file_id)
        .sort((a, b) => a.chunk_index - b.chunk_index)
    : null;
  return {
    ok: true,
    descriptor: {
      token: unsealed.token,
      file_name: String(fileRec.file_name || 'file'),
      file_size: Number(fileRec.file_size) || 0,
      mime_type: String(fileRec.mime_type || 'application/octet-stream'),
      file_id: manifest ? '' : String(fileRec.file_id || ''),
      chunk_manifest: manifest && manifest.length ? manifest : null,
    },
  };
}

async function handleShareMetaUpdate(request, shareId, env, corsHeaders) {
  const cfgErr = requireSharingConfigured(env, corsHeaders);
  if (cfgErr) return cfgErr;
  if (request.method !== 'POST') {
    return jsonResponse({ ok: false, error: 'Method not allowed' }, 405, corsHeaders);
  }
  if (!SHARE_ID_RE.test(shareId)) {
    return jsonResponse({ ok: false, error: 'Invalid share link' }, 400, corsHeaders);
  }
  const token = extractToken(request);
  if (!token) {
    return jsonResponse({ ok: false, error: 'Valid X-Bot-Token header is required' }, 401, corsHeaders);
  }
  const callerHash = await sha256Hex(token);
  const record = await kvReadJson(env.SHARES_KV, `share:${shareId}`, null);
  if (!record || isExpired(record)) {
    return jsonResponse({ ok: false, error: 'Share not found or expired' }, 404, corsHeaders);
  }
  if (record.owner_hash !== callerHash) {
    return jsonResponse({ ok: false, error: 'Only the owner can update share metadata.' }, 403, corsHeaders);
  }

  let body;
  try { body = await request.json(); } catch (err) {
    return jsonResponse({ ok: false, error: 'Invalid JSON body' }, 400, corsHeaders);
  }
  const newName = String(body?.file_name || body?.folder_name || '').trim().slice(0, 255);
  if (!newName) {
    return jsonResponse({ ok: false, error: 'file_name is required' }, 400, corsHeaders);
  }
  const updated = {
    ...record,
    meta: { ...(record.meta || {}), file_name: newName },
  };
  await env.SHARES_KV.put(`share:${shareId}`, JSON.stringify(updated), remainingShareKvOptions(record));
  return jsonResponse({ ok: true, share: publicShareView(updated, true) }, 200, corsHeaders);
}

async function handleShareGet(request, shareId, url, env, corsHeaders) {
  const cfgErr = requireSharingConfigured(env, corsHeaders);
  if (cfgErr) return cfgErr;
  if (request.method !== 'GET') {
    return jsonResponse({ ok: false, error: 'Method not allowed' }, 405, corsHeaders);
  }
  if (!SHARE_ID_RE.test(shareId)) {
    return jsonResponse({ ok: false, error: 'Invalid share link' }, 400, corsHeaders);
  }

  const record = await kvReadJson(env.SHARES_KV, `share:${shareId}`, null);
  if (!record || isExpired(record)) {
    return jsonResponse({ ok: false, error: 'This share link has expired or been revoked.' }, 404, corsHeaders);
  }

  const auth = await authorizeShareAccess(request, record, env);
  if (!auth.allowed) {
    return jsonResponse(auth.body, auth.status, corsHeaders);
  }

  const view = publicShareView(record, auth.isOwner);
  const bypassCheckCache = url?.searchParams?.get('refresh') === '1';

  let unsealed = null;
  try { unsealed = await unsealJson(record.sealed, env.SHARE_SECRET); } catch (err) {}

  if (view.kind === 'folder') {
    if (!unsealed?.token || !unsealed?.storage_chat_id) {
      return jsonResponse({ ok: false, error: 'Shared folder metadata is incomplete.' }, 500, corsHeaders);
    }
    const liveIdx = await fetchOwnerLiveIndex(unsealed.token, unsealed.storage_chat_id, { bypassCheckCache });
    if (!liveIdx.ok) {
      return jsonResponse({ ok: false, error: liveIdx.error }, liveIdx.status || 502, corsHeaders);
    }
    const resolved = resolveLiveSharedFolder(liveIdx.index, unsealed.folder_id || record.folder_id, unsealed.folder_path);
    if (!resolved.ok) {
      return jsonResponse({ ok: false, error: resolved.error }, resolved.status || 404, corsHeaders);
    }
    view.meta = {
      ...view.meta,
      kind: 'folder',
      file_name: resolved.folder_name,
      file_count: resolved.files.length,
    };
    view.folder_contents = {
      folder_name: resolved.folder_name,
      folders: resolved.folders,
      files: resolved.files,
    };
    return jsonResponse({ ok: true, share: view }, 200, corsHeaders);
  }

  // Single-file share: best-effort sync live filename from owner's pinned index so renames reflect immediately.
  if (unsealed?.token && unsealed?.storage_chat_id && (unsealed.file_internal_id || record.file_internal_id)) {
    const targetId = String(unsealed.file_internal_id || record.file_internal_id);
    const liveIdx = await fetchOwnerLiveIndex(unsealed.token, unsealed.storage_chat_id, { bypassCheckCache }).catch(() => null);
    if (liveIdx?.ok && Array.isArray(liveIdx.index?.files)) {
      const liveFile = liveIdx.index.files.find((f) => f && String(f.id) === targetId);
      if (liveFile?.file_name) {
        view.meta = { ...view.meta, file_name: String(liveFile.file_name) };
      }
    }
  }

  return jsonResponse({ ok: true, share: view }, 200, corsHeaders);
}

async function resolveTelegramFilePath(ownerToken, tgFileId) {
  const tokenHash = await sha256Hex(ownerToken);
  const cacheKey = `${tokenHash}:${tgFileId}`;
  const cached = filePathCache.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) {
    return { ok: true, filePath: cached.filePath, fileSize: cached.fileSize };
  }

  const url = `https://api.telegram.org/bot${ownerToken}/getFile?file_id=${encodeURIComponent(tgFileId)}`;
  for (let attempt = 0; attempt < 3; attempt++) {
    let res;
    try { res = await fetch(url, { method: 'GET' }); } catch (err) {
      return { ok: false, status: 502, error: 'Could not reach Telegram.' };
    }
    let payload = {};
    try { payload = await res.json(); } catch (err) {}
    if (res.ok && payload.ok && payload.result?.file_path) {
      const filePath = payload.result.file_path;
      const fileSize = Number(payload.result.file_size) || 0;
      if (filePathCache.size > 500) filePathCache.clear();
      filePathCache.set(cacheKey, {
        filePath,
        fileSize,
        expiresAt: Date.now() + FILE_PATH_CACHE_TTL_MS,
      });
      return { ok: true, filePath, fileSize };
    }
    const desc = String(payload?.description || '');
    const match = desc.match(/retry[\s_]+after[\s:]+(\d+)/i);
    const isRate = res.status === 429 || payload?.error_code === 429 || /too\s+many\s+requests|retry[\s_]+after/i.test(desc);
    if (isRate && attempt < 2) {
      const parsed = Number(payload?.parameters?.retry_after) || (match ? Number(match[1]) : 1);
      const wait = Math.min(Math.max(parsed + 1, 1), 15);
      await new Promise((r) => setTimeout(r, wait * 1000));
      continue;
    }
    return {
      ok: false,
      status: res.status === 404 ? 404 : 502,
      error: 'Could not fetch this file from Telegram (it may have been deleted).',
    };
  }
  return { ok: false, status: 429, error: 'Telegram rate limit reached. Try again in a moment.' };
}

function inferStreamMimeType(fileName, declaredMime) {
  const mime = String(declaredMime || '').trim().toLowerCase();
  const base = String(fileName || '').toLowerCase().trim();
  const dot = base.lastIndexOf('.');
  const ext = dot > 0 ? base.slice(dot + 1) : '';
  const byExt = {
    mp4: 'video/mp4',
    m4v: 'video/mp4',
    mov: 'video/mp4',
    webm: 'video/webm',
    ogv: 'video/ogg',
    mkv: 'video/x-matroska',
    mp3: 'audio/mpeg',
    m4a: 'audio/mp4',
    wav: 'audio/wav',
    ogg: 'audio/ogg',
    opus: 'audio/ogg',
    flac: 'audio/flac',
    aac: 'audio/aac',
    weba: 'audio/webm',
  };
  // Prefer browser-compatible MP4 container MIME for .mov (H.264/HEVC) when declared as quicktime or generic.
  if (ext === 'mov' && (!mime || mime === 'application/octet-stream' || mime === 'video/quicktime')) {
    return 'video/mp4';
  }
  if (mime && mime !== 'application/octet-stream' && mime !== 'binary/octet-stream') {
    return mime;
  }
  return byExt[ext] || 'application/octet-stream';
}

function parseHttpRange(rangeHeader, totalSize) {
  if (!rangeHeader) return { kind: 'none' };
  const m = String(rangeHeader).trim().match(/^bytes=(\d*)-(\d*)$/i);
  if (!m) return { kind: 'invalid' };
  const [, rawStart, rawEnd] = m;
  if (rawStart === '' && rawEnd === '') return { kind: 'invalid' };
  if (totalSize <= 0) return { kind: 'invalid' };

  if (rawStart === '') {
    // Suffix range: bytes=-N (last N bytes)
    const suffix = parseInt(rawEnd, 10);
    if (!Number.isFinite(suffix) || suffix <= 0) return { kind: 'invalid' };
    const start = Math.max(0, totalSize - suffix);
    return { kind: 'finite', start, end: totalSize - 1 };
  }

  const start = parseInt(rawStart, 10);
  if (!Number.isFinite(start) || start < 0 || start >= totalSize) {
    return { kind: 'unsatisfiable' };
  }

  if (rawEnd === '') {
    return { kind: 'open', start, end: totalSize - 1 };
  }

  const end = Math.min(parseInt(rawEnd, 10), totalSize - 1);
  if (!Number.isFinite(end) || end < start) return { kind: 'invalid' };
  return { kind: 'finite', start, end };
}

async function normalizeStreamChunks(token, fileId, chunkManifest, declaredTotalSize) {
  const rawChunks = Array.isArray(chunkManifest) && chunkManifest.length
    ? [...chunkManifest]
        .sort((a, b) => (Number(a?.chunk_index) || 0) - (Number(b?.chunk_index) || 0))
        .map((m) => ({
          file_id: String(m?.telegram_file_id || '').trim(),
          size: Number(m?.chunk_size) || 0,
        }))
        .filter((c) => c.file_id)
    : (fileId ? [{ file_id: String(fileId).trim(), size: Number(declaredTotalSize) || 0 }] : []);

  if (!rawChunks.length) return { ok: false, status: 400, error: 'Missing Telegram file references for streaming.' };

  // Resolve any missing chunk sizes via cached getFile (rare; only for legacy manifests without chunk_size).
  for (const chunk of rawChunks) {
    if (chunk.size <= 0) {
      const info = await resolveTelegramFilePath(token, chunk.file_id);
      if (!info.ok) return info;
      if (info.fileSize > 0) chunk.size = info.fileSize;
    }
  }

  let offset = 0;
  const segments = [];
  for (const chunk of rawChunks) {
    if (chunk.size <= 0) {
      return { ok: false, status: 502, error: 'Could not determine chunk byte size for streaming.' };
    }
    segments.push({
      file_id: chunk.file_id,
      size: chunk.size,
      start: offset,
      end: offset + chunk.size - 1,
    });
    offset += chunk.size;
  }

  return { ok: true, segments, totalSize: offset };
}

function findSegmentIndex(segments, byteOffset) {
  let lo = 0;
  let hi = segments.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const seg = segments[mid];
    if (byteOffset < seg.start) hi = mid - 1;
    else if (byteOffset > seg.end) lo = mid + 1;
    else return mid;
  }
  return -1;
}

async function fetchTelegramSlice(token, tgFileId, localStart, localEnd) {
  const resolved = await resolveTelegramFilePath(token, tgFileId);
  if (!resolved.ok) return resolved;

  const encodedPath = String(resolved.filePath).split('/').map(encodeURIComponent).join('/');
  const upstreamUrl = `https://api.telegram.org/file/bot${token}/${encodedPath}`;
  const reqHeaders = new Headers();
  if (localStart != null && localEnd != null) {
    reqHeaders.set('Range', `bytes=${localStart}-${localEnd}`);
  }

  let upstream;
  try {
    upstream = await fetch(upstreamUrl, { method: 'GET', headers: reqHeaders });
  } catch (err) {
    return { ok: false, status: 502, error: 'Could not reach Telegram file server.' };
  }

  if (!upstream.ok && upstream.status !== 206) {
    // Cached file_path may have expired (>1h); invalidate and retry once.
    const tokenHash = await sha256Hex(token);
    filePathCache.delete(`${tokenHash}:${tgFileId}`);
    if (upstream.status === 404) {
      const fresh = await resolveTelegramFilePath(token, tgFileId);
      if (fresh.ok && fresh.filePath !== resolved.filePath) {
        const freshEncoded = String(fresh.filePath).split('/').map(encodeURIComponent).join('/');
        try {
          upstream = await fetch(`https://api.telegram.org/file/bot${token}/${freshEncoded}`, {
            method: 'GET',
            headers: reqHeaders,
          });
        } catch (err) {}
      }
    }
  }

  if (!upstream || (!upstream.ok && upstream.status !== 206)) {
    return {
      ok: false,
      status: upstream?.status === 404 ? 404 : 502,
      error: 'Telegram could not serve that media segment.',
    };
  }

  // If upstream honored Range (206) or no sub-slice was requested, pass stream straight through!
  if (upstream.status === 206 || localStart == null || localEnd == null) {
    return { ok: true, body: upstream.body };
  }

  // Fallback when upstream returns 200 OK instead of 206: stream-slice [localStart, localEnd] with constant RAM.
  const wantStart = localStart;
  const wantEndExclusive = localEnd + 1;
  const reader = upstream.body.getReader();
  let pos = 0;

  const sliced = new ReadableStream({
    async pull(controller) {
      try {
        while (pos < wantEndExclusive) {
          const { done, value } = await reader.read();
          if (done) {
            controller.close();
            return;
          }
          if (!value || !value.byteLength) continue;
          const chunkStart = pos;
          const chunkEnd = pos + value.byteLength;
          pos = chunkEnd;
          if (chunkEnd <= wantStart) continue;
          const sliceFrom = Math.max(0, wantStart - chunkStart);
          const sliceTo = Math.min(value.byteLength, wantEndExclusive - chunkStart);
          if (sliceTo > sliceFrom) {
            controller.enqueue(value.subarray(sliceFrom, sliceTo));
            if (pos >= wantEndExclusive) {
              try { await reader.cancel(); } catch (e) {}
              controller.close();
            }
            return;
          }
        }
        try { await reader.cancel(); } catch (e) {}
        controller.close();
      } catch (err) {
        try { await reader.cancel(); } catch (e) {}
        controller.error(err);
      }
    },
    async cancel() {
      try { await reader.cancel(); } catch (e) {}
    },
  });

  return { ok: true, body: sliced };
}

async function serveMultiChunkMediaStream(request, descriptor, corsHeaders) {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return jsonResponse({ ok: false, error: 'Method not allowed' }, 405, corsHeaders);
  }

  const normalized = await normalizeStreamChunks(
    descriptor.token,
    descriptor.file_id,
    descriptor.chunk_manifest,
    descriptor.file_size
  );
  if (!normalized.ok) {
    return jsonResponse({ ok: false, error: normalized.error }, normalized.status || 502, corsHeaders);
  }

  const { segments, totalSize } = normalized;
  const contentType = inferStreamMimeType(descriptor.file_name, descriptor.mime_type);
  const baseRespHeaders = new Headers(corsHeaders);
  baseRespHeaders.set('Content-Type', contentType);
  baseRespHeaders.set('Accept-Ranges', 'bytes');
  baseRespHeaders.set('Cache-Control', 'private, no-store');

  if (request.method === 'HEAD') {
    baseRespHeaders.set('Content-Length', String(totalSize));
    return new Response(null, { status: 200, headers: baseRespHeaders });
  }

  const rangeHeader = request.headers.get('Range');
  const parsed = parseHttpRange(rangeHeader, totalSize);

  if (parsed.kind === 'invalid' || parsed.kind === 'unsatisfiable') {
    baseRespHeaders.set('Content-Range', `bytes */${totalSize}`);
    return new Response(null, { status: 416, headers: baseRespHeaders });
  }

  // Non-range GET: stream sequentially across all chunks with 200 OK.
  if (parsed.kind === 'none') {
    if (segments.length === 1) {
      const slice = await fetchTelegramSlice(descriptor.token, segments[0].file_id, null, null);
      if (!slice.ok) return jsonResponse({ ok: false, error: slice.error }, slice.status || 502, corsHeaders);
      baseRespHeaders.set('Content-Length', String(totalSize));
      return new Response(slice.body, { status: 200, headers: baseRespHeaders });
    }
    let segIdx = 0;
    let activeReader = null;
    const fullStream = new ReadableStream({
      async pull(controller) {
        try {
          while (true) {
            if (!activeReader) {
              if (segIdx >= segments.length) {
                controller.close();
                return;
              }
              const seg = segments[segIdx++];
              const slice = await fetchTelegramSlice(descriptor.token, seg.file_id, null, null);
              if (!slice.ok) throw new Error(slice.error || 'Stream interrupted');
              activeReader = slice.body.getReader();
            }
            const { done, value } = await activeReader.read();
            if (done) {
              activeReader = null;
              continue;
            }
            if (value && value.byteLength) {
              controller.enqueue(value);
              return;
            }
          }
        } catch (err) {
          try { await activeReader?.cancel(); } catch (e) {}
          controller.error(err);
        }
      },
      async cancel() {
        try { await activeReader?.cancel(); } catch (e) {}
      },
    });
    baseRespHeaders.set('Content-Length', String(totalSize));
    return new Response(fullStream, { status: 200, headers: baseRespHeaders });
  }

  // Range GET (206 Partial Content)
  const start = parsed.start;
  const firstIdx = findSegmentIndex(segments, start);
  if (firstIdx < 0) {
    baseRespHeaders.set('Content-Range', `bytes */${totalSize}`);
    return new Response(null, { status: 416, headers: baseRespHeaders });
  }

  let end;
  if (parsed.kind === 'open') {
    // Keep open-ended requests inside a single chunk and <= 4 MiB so seeking & buffering stay instant.
    end = Math.min(segments[firstIdx].end, start + STREAM_MAX_OPEN_RANGE - 1);
  } else {
    end = Math.min(parsed.end, start + STREAM_MAX_FINITE_RANGE - 1, totalSize - 1);
  }

  const lastIdx = findSegmentIndex(segments, end);
  if (lastIdx < 0) {
    baseRespHeaders.set('Content-Range', `bytes */${totalSize}`);
    return new Response(null, { status: 416, headers: baseRespHeaders });
  }

  const contentLength = end - start + 1;
  baseRespHeaders.set('Content-Range', `bytes ${start}-${end}/${totalSize}`);
  baseRespHeaders.set('Content-Length', String(contentLength));

  // Fast path: entire requested range lies inside a single Telegram chunk.
  if (firstIdx === lastIdx) {
    const seg = segments[firstIdx];
    const localStart = start - seg.start;
    const localEnd = end - seg.start;
    const isWholeChunk = localStart === 0 && localEnd === seg.size - 1;
    const slice = await fetchTelegramSlice(
      descriptor.token,
      seg.file_id,
      isWholeChunk ? null : localStart,
      isWholeChunk ? null : localEnd
    );
    if (!slice.ok) {
      return jsonResponse({ ok: false, error: slice.error }, slice.status || 502, corsHeaders);
    }
    return new Response(slice.body, { status: 206, headers: baseRespHeaders });
  }

  // Cross-chunk finite range (e.g., MP4 atom straddling a chunk boundary): stitch slices seamlessly.
  const plan = [];
  for (let i = firstIdx; i <= lastIdx; i++) {
    const seg = segments[i];
    const s = Math.max(start, seg.start) - seg.start;
    const e = Math.min(end, seg.end) - seg.start;
    const isWhole = s === 0 && e === seg.size - 1;
    plan.push({ file_id: seg.file_id, localStart: isWhole ? null : s, localEnd: isWhole ? null : e });
  }

  let planIdx = 0;
  let activeReader = null;
  const stitched = new ReadableStream({
    async pull(controller) {
      try {
        while (true) {
          if (!activeReader) {
            if (planIdx >= plan.length) {
              controller.close();
              return;
            }
            const step = plan[planIdx++];
            const slice = await fetchTelegramSlice(descriptor.token, step.file_id, step.localStart, step.localEnd);
            if (!slice.ok) throw new Error(slice.error || 'Stream segment failed');
            activeReader = slice.body.getReader();
          }
          const { done, value } = await activeReader.read();
          if (done) {
            activeReader = null;
            continue;
          }
          if (value && value.byteLength) {
            controller.enqueue(value);
            return;
          }
        }
      } catch (err) {
        try { await activeReader?.cancel(); } catch (e) {}
        controller.error(err);
      }
    },
    async cancel() {
      try { await activeReader?.cancel(); } catch (e) {}
    },
  });

  return new Response(stitched, { status: 206, headers: baseRespHeaders });
}

async function handleStreamCreate(request, url, env, corsHeaders) {
  const cfgErr = requireSharingConfigured(env, corsHeaders);
  if (cfgErr) return cfgErr;
  if (request.method !== 'POST') {
    return jsonResponse({ ok: false, error: 'Method not allowed' }, 405, corsHeaders);
  }

  let body;
  try { body = await request.json(); } catch (err) {
    return jsonResponse({ ok: false, error: 'Invalid JSON body' }, 400, corsHeaders);
  }

  let descriptor;

  if (body.share_id) {
    const shareId = String(body.share_id).trim();
    if (!SHARE_ID_RE.test(shareId)) {
      return jsonResponse({ ok: false, error: 'Invalid share link' }, 400, corsHeaders);
    }
    const record = await kvReadJson(env.SHARES_KV, `share:${shareId}`, null);
    if (!record || isExpired(record)) {
      return jsonResponse({ ok: false, error: 'This share link has expired or been revoked.' }, 404, corsHeaders);
    }
    const auth = await authorizeShareAccess(request, record, env);
    if (!auth.allowed) {
      return jsonResponse(auth.body, auth.status, corsHeaders);
    }
    let unsealed;
    try {
      unsealed = await unsealJson(record.sealed, env.SHARE_SECRET);
    } catch (err) {
      return jsonResponse({ ok: false, error: 'Could not unlock this shared file.' }, 500, corsHeaders);
    }
    const target = await resolveShareTargetFile(record, unsealed, body.item_id || '');
    if (!target.ok) {
      return jsonResponse({ ok: false, error: target.error }, target.status || 400, corsHeaders);
    }
    descriptor = target.descriptor;
  } else {
    const token = extractToken(request);
    if (!token) {
      return jsonResponse({ ok: false, error: 'Valid X-Bot-Token header is required' }, 401, corsHeaders);
    }
    const fileName = String(body.file_name || 'media').trim().slice(0, 255);
    const fileSize = Number(body.file_size) || 0;
    const mimeType = String(body.mime_type || 'application/octet-stream').slice(0, 255);
    const chunkCount = Math.max(0, Math.floor(Number(body.chunk_count) || 0));

    if (chunkCount > 0) {
      if (!Array.isArray(body.chunk_manifest) || body.chunk_manifest.length !== chunkCount) {
        return jsonResponse({ ok: false, error: 'Valid chunk_manifest is required for chunked streaming' }, 400, corsHeaders);
      }
      const cleanManifest = body.chunk_manifest
        .map((m, idx) => ({
          chunk_index: Number.isFinite(Number(m?.chunk_index)) ? Number(m.chunk_index) : idx,
          telegram_file_id: String(m?.telegram_file_id || '').trim(),
          chunk_size: Number(m?.chunk_size) || 0,
        }))
        .sort((a, b) => a.chunk_index - b.chunk_index);
      if (cleanManifest.some((m) => !m.telegram_file_id)) {
        return jsonResponse({ ok: false, error: 'Every chunk must include telegram_file_id' }, 400, corsHeaders);
      }
      descriptor = {
        token,
        file_name: fileName,
        file_size: fileSize,
        mime_type: mimeType,
        file_id: '',
        chunk_manifest: cleanManifest,
      };
    } else {
      const fileId = String(body.file_id || '').trim();
      if (!fileId) {
        return jsonResponse({ ok: false, error: 'file_id is required' }, 400, corsHeaders);
      }
      descriptor = {
        token,
        file_name: fileName,
        file_size: fileSize,
        mime_type: mimeType,
        file_id: fileId,
        chunk_manifest: null,
      };
    }
  }

  const streamId = randomShareId(28);
  const sealed = await sealJson(descriptor, env.SHARE_SECRET);
  await env.SHARES_KV.put(
    `stream:${streamId}`,
    JSON.stringify({ v: 1, sealed, created_at: new Date().toISOString() }),
    { expirationTtl: STREAM_KV_TTL_SECONDS }
  );
  if (streamCache.size > 100) streamCache.clear();
  streamCache.set(streamId, { value: descriptor, expiresAt: Date.now() + STREAM_CACHE_TTL_MS });

  return jsonResponse(
    {
      ok: true,
      stream_id: streamId,
      stream_url: `${url.origin}/stream/${streamId}`,
      expires_in_seconds: STREAM_KV_TTL_SECONDS,
    },
    201,
    corsHeaders
  );
}

async function handleStreamServe(request, streamId, env, corsHeaders) {
  const cfgErr = requireSharingConfigured(env, corsHeaders);
  if (cfgErr) return cfgErr;
  if (!STREAM_ID_RE.test(streamId)) {
    return jsonResponse({ ok: false, error: 'Invalid stream ID' }, 400, corsHeaders);
  }

  let descriptor = null;
  const cached = streamCache.get(streamId);
  if (cached && Date.now() < cached.expiresAt) {
    descriptor = cached.value;
  } else {
    const rec = await kvReadJson(env.SHARES_KV, `stream:${streamId}`, null);
    if (!rec || !rec.sealed) {
      return jsonResponse({ ok: false, error: 'Stream session expired. Close and reopen the video.' }, 404, corsHeaders);
    }
    try {
      descriptor = await unsealJson(rec.sealed, env.SHARE_SECRET);
    } catch (err) {
      return jsonResponse({ ok: false, error: 'Could not unlock stream session.' }, 500, corsHeaders);
    }
    if (streamCache.size > 100) streamCache.clear();
    streamCache.set(streamId, { value: descriptor, expiresAt: Date.now() + STREAM_CACHE_TTL_MS });
  }

  return serveMultiChunkMediaStream(request, descriptor, corsHeaders);
}

async function handleShareStream(request, shareId, url, env, corsHeaders) {
  const cfgErr = requireSharingConfigured(env, corsHeaders);
  if (cfgErr) return cfgErr;
  if (!SHARE_ID_RE.test(shareId)) {
    return jsonResponse({ ok: false, error: 'Invalid share link' }, 400, corsHeaders);
  }

  const record = await kvReadJson(env.SHARES_KV, `share:${shareId}`, null);
  if (!record || isExpired(record)) {
    return jsonResponse({ ok: false, error: 'This share link has expired or been revoked.' }, 404, corsHeaders);
  }

  const auth = await authorizeShareAccess(request, record, env);
  if (!auth.allowed) {
    return jsonResponse(auth.body, auth.status, corsHeaders);
  }

  let unsealed;
  try {
    unsealed = await unsealJson(record.sealed, env.SHARE_SECRET);
  } catch (err) {
    return jsonResponse({ ok: false, error: 'Could not unlock this shared file.' }, 500, corsHeaders);
  }

  const itemId = url?.searchParams?.get('item') || '';
  const target = await resolveShareTargetFile(record, unsealed, itemId);
  if (!target.ok) {
    return jsonResponse({ ok: false, error: target.error }, target.status || 400, corsHeaders);
  }
  return serveMultiChunkMediaStream(request, target.descriptor, corsHeaders);
}

async function handleShareFile(request, shareId, url, env, corsHeaders) {
  const cfgErr = requireSharingConfigured(env, corsHeaders);
  if (cfgErr) return cfgErr;
  if (request.method !== 'GET') {
    return jsonResponse({ ok: false, error: 'Method not allowed' }, 405, corsHeaders);
  }
  if (!SHARE_ID_RE.test(shareId)) {
    return jsonResponse({ ok: false, error: 'Invalid share link' }, 400, corsHeaders);
  }

  const record = await kvReadJson(env.SHARES_KV, `share:${shareId}`, null);
  if (!record || isExpired(record)) {
    return jsonResponse({ ok: false, error: 'This share link has expired or been revoked.' }, 404, corsHeaders);
  }

  const auth = await authorizeShareAccess(request, record, env);
  if (!auth.allowed) {
    return jsonResponse(auth.body, auth.status, corsHeaders);
  }

  let unsealed;
  try {
    unsealed = await unsealJson(record.sealed, env.SHARE_SECRET);
  } catch (err) {
    return jsonResponse({ ok: false, error: 'Could not unlock this shared file.' }, 500, corsHeaders);
  }

  const itemId = url.searchParams.get('item') || '';
  const target = await resolveShareTargetFile(record, unsealed, itemId);
  if (!target.ok) {
    return jsonResponse({ ok: false, error: target.error }, target.status || 400, corsHeaders);
  }
  const desc = target.descriptor;

  const manifest = Array.isArray(desc.chunk_manifest) && desc.chunk_manifest.length ? desc.chunk_manifest : null;
  let tgFileId;
  if (manifest) {
    const partParam = url.searchParams.get('part');
    const part = partParam === null ? 0 : parseInt(partParam, 10);
    if (!Number.isFinite(part) || part < 0 || part >= manifest.length) {
      return jsonResponse({ ok: false, error: `Invalid chunk part (expected 0..${Math.max(0, manifest.length - 1)})` }, 400, corsHeaders);
    }
    tgFileId = manifest[part].telegram_file_id;
  } else {
    tgFileId = desc.file_id;
  }

  if (!tgFileId || !desc.token) {
    return jsonResponse({ ok: false, error: 'Shared file metadata is incomplete.' }, 500, corsHeaders);
  }

  const resolved = await resolveTelegramFilePath(desc.token, tgFileId);
  if (!resolved.ok) {
    return jsonResponse({ ok: false, error: resolved.error }, resolved.status, corsHeaders);
  }

  const encodedPath = String(resolved.filePath).split('/').map(encodeURIComponent).join('/');
  const upstreamHeaders = new Headers();
  const range = request.headers.get('Range');
  if (range) upstreamHeaders.set('Range', range);

  let upstream;
  try {
    upstream = await fetch(`https://api.telegram.org/file/bot${desc.token}/${encodedPath}`, {
      method: 'GET',
      headers: upstreamHeaders,
    });
  } catch (err) {
    return jsonResponse({ ok: false, error: 'Could not download shared file from Telegram.' }, 502, corsHeaders);
  }
  if (!upstream.ok && upstream.status !== 206) {
    return jsonResponse(
      { ok: false, error: 'Telegram could not serve this shared file.' },
      upstream.status === 404 ? 404 : 502,
      corsHeaders
    );
  }

  const respHeaders = new Headers(corsHeaders);
  respHeaders.set('Content-Type', desc.mime_type || upstream.headers.get('Content-Type') || 'application/octet-stream');
  for (const h of ['Content-Length', 'Content-Range', 'Accept-Ranges']) {
    const v = upstream.headers.get(h);
    if (v) respHeaders.set(h, v);
  }
  respHeaders.set('Cache-Control', 'no-store');

  return new Response(upstream.body, {
    status: upstream.status,
    headers: respHeaders,
  });
}

async function handleShareDelete(request, shareId, env, corsHeaders) {
  const cfgErr = requireSharingConfigured(env, corsHeaders);
  if (cfgErr) return cfgErr;
  if (request.method !== 'DELETE') {
    return jsonResponse({ ok: false, error: 'Method not allowed' }, 405, corsHeaders);
  }
  if (!SHARE_ID_RE.test(shareId)) {
    return jsonResponse({ ok: false, error: 'Invalid share link' }, 400, corsHeaders);
  }

  const token = extractToken(request);
  if (!token) {
    return jsonResponse({ ok: false, error: 'Valid X-Bot-Token header is required' }, 401, corsHeaders);
  }
  const callerHash = await sha256Hex(token);
  const record = await kvReadJson(env.SHARES_KV, `share:${shareId}`, null);
  if (!record) {
    await removeOwnerShareId(env.SHARES_KV, callerHash, shareId);
    return jsonResponse({ ok: false, error: 'Share not found' }, 404, corsHeaders);
  }
  if (record.owner_hash !== callerHash) {
    return jsonResponse({ ok: false, error: 'Only the owner can revoke this share.' }, 403, corsHeaders);
  }

  await env.SHARES_KV.delete(`share:${shareId}`);
  await removeOwnerShareId(env.SHARES_KV, callerHash, shareId);
  const cleanupHandles = new Set(Array.isArray(record.allowed_users) ? record.allowed_users : []);
  if (Array.isArray(record.approved_users)) {
    for (const a of record.approved_users) {
      if (Array.isArray(a.handles)) a.handles.forEach((h) => cleanupHandles.add(h));
      else if (normalizeUsername(a.username)) cleanupHandles.add(normalizeUsername(a.username));
    }
  }
  if (cleanupHandles.size) {
    await Promise.all([...cleanupHandles].map((u) => removeInboxEntry(env.SHARES_KV, u, shareId)));
  }

  return jsonResponse({ ok: true, revoked: shareId }, 200, corsHeaders);
}

async function handleSharesMine(request, env, corsHeaders) {
  const cfgErr = requireSharingConfigured(env, corsHeaders);
  if (cfgErr) return cfgErr;
  if (request.method !== 'GET') {
    return jsonResponse({ ok: false, error: 'Method not allowed' }, 405, corsHeaders);
  }
  const token = extractToken(request);
  if (!token) {
    return jsonResponse({ ok: false, error: 'Valid X-Bot-Token header is required' }, 401, corsHeaders);
  }
  const ownerHash = await sha256Hex(token);
  const ids = await kvReadJson(env.SHARES_KV, `owner:${ownerHash}`, []);
  const records = await Promise.all(ids.map((id) => kvReadJson(env.SHARES_KV, `share:${id}`, null)));

  const live = [];
  const liveIds = [];
  for (let i = 0; i < ids.length; i++) {
    const rec = records[i];
    if (rec && !isExpired(rec) && rec.owner_hash === ownerHash) {
      const view = publicShareView(rec, true);
      // Merge uncached pending request markers so newly requested invite approvals appear immediately.
      if (rec.access === 'invite' && typeof env.SHARES_KV.list === 'function') {
        try {
          const reqs = await env.SHARES_KV.list({ prefix: `share_req:${rec.id}:`, limit: 100 });
          const byHash = new Map((view.pending_requests || []).map((p) => [p.hash, p]));
          const approvedHashes = new Set((view.approved_users || []).map((a) => a.hash));
          for (const k of reqs?.keys || []) {
            const m = k.metadata;
            if (m?.hash && !approvedHashes.has(m.hash) && !byHash.has(m.hash)) {
              byHash.set(m.hash, { hash: m.hash, username: m.username || 'user', requested_at: m.requested_at || '' });
            }
          }
          view.pending_requests = [...byHash.values()];
        } catch (err) {}
      }
      live.push(view);
      liveIds.push(ids[i]);
    }
  }
  if (liveIds.length !== ids.length) {
    if (liveIds.length) await env.SHARES_KV.put(`owner:${ownerHash}`, JSON.stringify(liveIds));
    else await env.SHARES_KV.delete(`owner:${ownerHash}`);
  }
  live.sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
  return jsonResponse({ ok: true, shares: live }, 200, corsHeaders);
}

async function handleSharesInbox(request, env, corsHeaders) {
  const cfgErr = requireSharingConfigured(env, corsHeaders);
  if (cfgErr) return cfgErr;
  if (request.method !== 'GET') {
    return jsonResponse({ ok: false, error: 'Method not allowed' }, 405, corsHeaders);
  }
  const token = extractToken(request);
  if (!token) {
    return jsonResponse({ ok: false, error: 'Valid X-Bot-Token header is required' }, 401, corsHeaders);
  }
  const caller = await verifyBotIdentity(token);
  if (!caller.ok) {
    return jsonResponse({ ok: false, error: caller.error }, caller.status || 401, corsHeaders);
  }
  const verifiedPersonal = await getVerifiedHandle(env.SHARES_KV, caller.hash);
  const handles = [];
  if (verifiedPersonal?.username) handles.push(verifiedPersonal.username);
  if (caller.username && !handles.includes(caller.username)) handles.push(caller.username);

  if (!handles.length) {
    return jsonResponse({ ok: true, username: '', verified_username: null, shares: [] }, 200, corsHeaders);
  }

  const liveMap = new Map();
  for (const handle of handles) {
    const key = `inbox:${handle}`;
    const ids = await kvReadJson(env.SHARES_KV, key, []);
    const records = await Promise.all(ids.map((id) => kvReadJson(env.SHARES_KV, `share:${id}`, null)));
    const liveIds = [];
    for (let i = 0; i < ids.length; i++) {
      const rec = records[i];
      if (!rec || isExpired(rec)) continue;
      const isRestrictedMatch = rec.access === 'restricted' &&
        Array.isArray(rec.allowed_users) && rec.allowed_users.includes(handle);
      let isInviteMatch = false;
      let myApprovedAt = null;
      if (rec.access === 'invite') {
        const matched = Array.isArray(rec.approved_users) ? rec.approved_users.find((a) => a.hash === caller.hash) : null;
        if (matched) {
          isInviteMatch = true;
          myApprovedAt = matched.approved_at || null;
        } else {
          const marker = await kvHasUncachedPrefix(env.SHARES_KV, `share_approved:${rec.id}:${caller.hash}`);
          if (marker) {
            isInviteMatch = true;
            myApprovedAt = marker.metadata?.approved_at || null;
          }
        }
      }
      if (isRestrictedMatch || isInviteMatch) {
        liveIds.push(ids[i]);
        if (!liveMap.has(rec.id)) {
          const view = publicShareView(rec, rec.owner_hash === caller.hash);
          if (myApprovedAt) view.approved_at = myApprovedAt;
          liveMap.set(rec.id, view);
        }
      }
    }
    if (liveIds.length !== ids.length) {
      if (liveIds.length) await env.SHARES_KV.put(key, JSON.stringify(liveIds));
      else await env.SHARES_KV.delete(key);
    }
  }

  const live = [...liveMap.values()].sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
  return jsonResponse(
    {
      ok: true,
      username: verifiedPersonal?.raw_username || caller.rawUsername || caller.username,
      verified_username: verifiedPersonal?.raw_username || null,
      shares: live,
    },
    200,
    corsHeaders
  );
}

/* ------------------------------------------------------------------------- */
/* Telegram Bot API & File Proxy                                             */
/* ------------------------------------------------------------------------- */

async function handleBotProxy(request, method, search, corsHeaders) {
  if (request.method !== 'GET' && request.method !== 'POST') {
    return jsonResponse({ ok: false, error: 'Method not allowed' }, 405, corsHeaders);
  }
  if (!ALLOWED_METHODS.has(method)) {
    return jsonResponse({ ok: false, error: `Telegram method not allowed: ${method}` }, 403, corsHeaders);
  }

  const token = extractToken(request);
  if (!token) {
    return jsonResponse({ ok: false, error: 'Valid X-Bot-Token header is required' }, 400, corsHeaders);
  }

  const upstreamUrl = `https://api.telegram.org/bot${token}/${method}${search || ''}`;
  const upstreamHeaders = new Headers();
  const contentType = request.headers.get('Content-Type');
  if (contentType) upstreamHeaders.set('Content-Type', contentType);
  const contentLength = request.headers.get('Content-Length');
  if (contentLength) upstreamHeaders.set('Content-Length', contentLength);

  const init = { method: request.method, headers: upstreamHeaders };
  if (request.method === 'POST' && request.body) {
    init.body = request.body;
    init.duplex = 'half';
  }

  let upstream;
  try {
    upstream = await fetch(upstreamUrl, init);
  } catch (err) {
    return jsonResponse({ ok: false, error: 'Could not reach Telegram API.' }, 502, corsHeaders);
  }

  const respHeaders = new Headers(corsHeaders);
  respHeaders.set('Content-Type', upstream.headers.get('Content-Type') || 'application/json; charset=utf-8');
  respHeaders.set('Cache-Control', 'no-store');

  return new Response(upstream.body, {
    status: upstream.status,
    headers: respHeaders,
  });
}

async function handleFileProxy(request, rawFilePath, corsHeaders) {
  if (request.method !== 'GET') {
    return jsonResponse({ ok: false, error: 'Method not allowed' }, 405, corsHeaders);
  }

  const token = extractToken(request);
  if (!token) {
    return jsonResponse({ ok: false, error: 'Valid X-Bot-Token header is required' }, 400, corsHeaders);
  }

  let filePath;
  try {
    filePath = decodeURIComponent(rawFilePath);
  } catch (err) {
    return jsonResponse({ ok: false, error: 'Invalid file path encoding' }, 400, corsHeaders);
  }

  if (!isSafeFilePath(filePath)) {
    return jsonResponse({ ok: false, error: 'Invalid Telegram file path' }, 400, corsHeaders);
  }

  const encodedPath = filePath.split('/').map(encodeURIComponent).join('/');
  const upstreamUrl = `https://api.telegram.org/file/bot${token}/${encodedPath}`;

  let upstream;
  try {
    upstream = await fetch(upstreamUrl, { method: 'GET' });
  } catch (err) {
    return jsonResponse({ ok: false, error: 'Could not download file from Telegram.' }, 502, corsHeaders);
  }

  if (!upstream.ok) {
    return jsonResponse(
      { ok: false, error: 'Telegram could not serve that file (it may have expired or been deleted).' },
      upstream.status === 404 ? 404 : 502,
      corsHeaders
    );
  }

  const respHeaders = new Headers(corsHeaders);
  respHeaders.set('Content-Type', upstream.headers.get('Content-Type') || 'application/octet-stream');
  const contentLength = upstream.headers.get('Content-Length');
  if (contentLength) respHeaders.set('Content-Length', contentLength);
  respHeaders.set('Cache-Control', 'no-store');

  return new Response(upstream.body, {
    status: upstream.status,
    headers: respHeaders,
  });
}

async function handleDirectDownload(request, url, corsHeaders) {
  if (request.method !== 'GET') {
    return jsonResponse({ ok: false, error: 'Method not allowed' }, 405, corsHeaders);
  }
  const token = extractToken(request);
  if (!token) {
    return jsonResponse({ ok: false, error: 'Valid X-Bot-Token header is required' }, 400, corsHeaders);
  }
  const tgFileId = String(url.searchParams.get('file_id') || '').trim();
  if (!tgFileId || tgFileId.length > 256) {
    return jsonResponse({ ok: false, error: 'Valid file_id query parameter is required' }, 400, corsHeaders);
  }

  const resolved = await resolveTelegramFilePath(token, tgFileId);
  if (!resolved.ok) {
    return jsonResponse({ ok: false, error: resolved.error }, resolved.status, corsHeaders);
  }

  const encodedPath = String(resolved.filePath).split('/').map(encodeURIComponent).join('/');
  const upstreamHeaders = new Headers();
  const range = request.headers.get('Range');
  if (range) upstreamHeaders.set('Range', range);

  let upstream;
  try {
    upstream = await fetch(`https://api.telegram.org/file/bot${token}/${encodedPath}`, {
      method: 'GET',
      headers: upstreamHeaders,
    });
  } catch (err) {
    return jsonResponse({ ok: false, error: 'Could not download file from Telegram.' }, 502, corsHeaders);
  }

  if (!upstream.ok && upstream.status !== 206) {
    return jsonResponse(
      { ok: false, error: 'Telegram could not serve that file (it may have expired or been deleted).' },
      upstream.status === 404 ? 404 : 502,
      corsHeaders
    );
  }

  const respHeaders = new Headers(corsHeaders);
  respHeaders.set('Content-Type', upstream.headers.get('Content-Type') || 'application/octet-stream');
  for (const h of ['Content-Length', 'Content-Range', 'Accept-Ranges']) {
    const v = upstream.headers.get(h);
    if (v) respHeaders.set(h, v);
  }
  respHeaders.set('Cache-Control', 'no-store');

  return new Response(upstream.body, {
    status: upstream.status,
    headers: respHeaders,
  });
}

/* ------------------------------------------------------------------------- */
/* Entry point                                                               */
/* ------------------------------------------------------------------------- */

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';

    // Telegram webhook endpoint does not send browser Origin headers.
    if (path === '/verify/webhook') {
      return handleVerifyWebhook(request, env);
    }

    const cors = resolveCors(request, env);
    if (!cors.allowed) {
      return jsonResponse({ ok: false, error: 'Origin not allowed' }, 403, {});
    }

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors.headers });
    }

    if ((path === '/' || path === '/ping') && request.method === 'GET') {
      return jsonResponse(
        {
          ok: true,
          service: 'telegram-cloud-worker',
          version: VERSION,
          sharing: Boolean(env?.SHARES_KV && env?.SHARE_SECRET),
          handle_verification: Boolean(env?.SHARES_KV && env?.VERIFY_BOT_TOKEN),
        },
        200,
        cors.headers
      );
    }

    if (path === '/verify/start') {
      return handleVerifyStart(request, url, env, cors.headers);
    }
    if (path === '/verify/auto') {
      return handleVerifyAuto(request, env, cors.headers);
    }
    if (path === '/verify/status') {
      return handleVerifyStatus(request, url, env, cors.headers);
    }
    if (path === '/verify/me') {
      return handleVerifyMe(request, env, cors.headers);
    }

    if (path === '/stream/create') {
      return handleStreamCreate(request, url, env, cors.headers);
    }
    if (path.startsWith('/stream/')) {
      const rest = path.slice('/stream/'.length).split('/');
      const streamId = rest[0];
      if (!streamId || rest.length > 2) {
        return jsonResponse({ ok: false, error: 'Invalid stream path' }, 400, cors.headers);
      }
      return handleStreamServe(request, streamId, env, cors.headers);
    }

    if (path === '/share/create') {
      return handleShareCreate(request, env, cors.headers);
    }
    if (path === '/shares/mine') {
      return handleSharesMine(request, env, cors.headers);
    }
    if (path === '/shares/inbox') {
      return handleSharesInbox(request, env, cors.headers);
    }
    if (path.startsWith('/share/')) {
      const rest = path.slice('/share/'.length).split('/');
      const shareId = rest[0];
      if (rest.length === 1) {
        if (request.method === 'DELETE') return handleShareDelete(request, shareId, env, cors.headers);
        return handleShareGet(request, shareId, url, env, cors.headers);
      }
      if (rest.length === 2 && rest[1] === 'file') {
        return handleShareFile(request, shareId, url, env, cors.headers);
      }
      if (rest.length === 2 && rest[1] === 'stream') {
        return handleShareStream(request, shareId, url, env, cors.headers);
      }
      if (rest.length === 2 && rest[1] === 'request') {
        return handleShareRequest(request, shareId, env, cors.headers);
      }
      if (rest.length === 2 && rest[1] === 'approve') {
        return handleShareApprove(request, shareId, env, cors.headers);
      }
      if (rest.length === 2 && rest[1] === 'settings') {
        return handleShareSettings(request, shareId, env, cors.headers);
      }
      if (rest.length === 2 && rest[1] === 'meta') {
        return handleShareMetaUpdate(request, shareId, env, cors.headers);
      }
      return jsonResponse({ ok: false, error: 'Not found' }, 404, cors.headers);
    }

    if (path.startsWith('/bot/')) {
      const method = path.slice('/bot/'.length);
      if (!method || method.includes('/')) {
        return jsonResponse({ ok: false, error: 'Invalid Telegram method path' }, 400, cors.headers);
      }
      return handleBotProxy(request, method, url.search, cors.headers);
    }

    if (path === '/tg/download') {
      return handleDirectDownload(request, url, cors.headers);
    }

    if (path.startsWith('/file/')) {
      const filePath = path.slice('/file/'.length);
      return handleFileProxy(request, filePath, cors.headers);
    }

    return jsonResponse({ ok: false, error: 'Not found' }, 404, cors.headers);
  },
};
