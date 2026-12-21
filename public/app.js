/* Telegram Cloud — simple Drive-style frontend */
const $ = (id) => document.getElementById(id);
const els = {
  setupView: $('setup-view'), step1: $('setup-step-1'), step2: $('setup-step-2'),
  tokenInput: $('token-input'), btnToggleToken: $('btn-toggle-token'), btnValidate: $('btn-validate'),
  setupError: $('setup-error'), chatsSelect: $('chats-select'), btnSetup: $('btn-setup'),
  btnRefreshChats: $('btn-refresh-chats'), btnCancelSetup: $('btn-cancel-setup'),
  botName: $('bot-name'), botUsername: $('bot-username'), botAvatar: $('bot-avatar'),
  botTelegramLink: $('bot-telegram-link'), noChatsHelp: $('no-chats-help'),
  appView: $('app-view'), sidebar: $('sidebar'), sidebarScrim: $('sidebar-scrim'),
  btnOpenSidebar: $('btn-open-sidebar'), btnSidebarClose: $('btn-sidebar-close'),
  btnNew: $('btn-new'), navDrive: $('nav-drive'), navRecent: $('nav-recent'),
  folderTree: $('folder-tree'), storageSummary: $('storage-summary'), sidebarChat: $('sidebar-chat'),
  btnLogout: $('btn-logout'), btnAccount: $('btn-account'),
  searchInput: $('search-input'), btnClearSearch: $('btn-clear-search'),
  btnTheme: $('btn-theme'), themeMoon: $('theme-moon'), themeSun: $('theme-sun'),
  breadcrumb: $('breadcrumb'), btnBack: $('btn-back'), btnRefresh: $('btn-refresh'),
  viewGridBtn: $('view-grid-btn'), viewListBtn: $('view-list-btn'),
  loading: $('loading'), content: $('content'),
  foldersSection: $('folders-section'), foldersContainer: $('folders-container'),
  filesSection: $('files-section'), filesHeading: $('files-heading'), filesContainer: $('files-container'),
  emptyState: $('empty-state'), emptyTitle: $('empty-title'), emptyMsg: $('empty-msg'), btnEmptyUpload: $('btn-empty-upload'),
  uploadInput: $('upload-input'), folderInput: $('folder-input'), dragOverlay: $('drag-overlay'),
  menu: $('menu'), toast: $('toast'),
  uploadPanel: $('upload-panel'), uploadList: $('upload-list'), btnUploadClose: $('btn-upload-close'),
  promptModal: $('prompt-modal'), promptForm: $('prompt-form'), promptTitle: $('prompt-title'),
  promptLabel: $('prompt-label'), promptInput: $('prompt-input'), promptError: $('prompt-error'),
  btnPromptCancel: $('btn-prompt-cancel'), btnPromptConfirm: $('btn-prompt-confirm'),
  moveModal: $('move-modal'), moveForm: $('move-form'), moveDesc: $('move-desc'), moveOptions: $('move-options'),
  btnMoveCancel: $('btn-move-cancel'),
  deleteModal: $('delete-modal'), deleteDesc: $('delete-desc'), btnDeleteCancel: $('btn-delete-cancel'), btnDeleteConfirm: $('btn-delete-confirm'),
  previewModal: $('preview-modal'), previewTitle: $('preview-title'), previewImg: $('preview-img'),
  previewVideo: $('preview-video'), previewDownload: $('preview-download'), btnPreviewClose: $('btn-preview-close'),
  installBar: $('install-bar'), btnInstall: $('btn-install'), btnInstallClose: $('btn-install-close'),
  mNavDrive: $('m-nav-drive'), mNavRecent: $('m-nav-recent'), mNavNew: $('m-nav-new'), mNavMenu: $('m-nav-menu'),
};

const SESSION_KEY = 'telegram-cloud-session-v1';
const VIEW_KEY = 'tg-view-mode-v2';
const THEME_KEY = 'tg-theme-pref';
// Telegram Bot API single-document limit; larger files use chunked uploads.
// The backend imposes no logical file-size limit (limit_mb is null).
const SINGLE_UPLOAD_LIMIT = 50 * 1024 * 1024;

const state = {
  token: '', bot: null, storageChatId: null, storageChatTitle: null,
  files: [], explicitFolders: [], currentPath: '', mode: 'drive', query: '',
  view: 'grid', limitMB: null, appActive: false,
};
let toastTimer = null;
let menuItems = [];
let promptAction = null;
let moveAction = null;
let moveTarget = '';
let deleteAction = null;
let deferredInstallPrompt = null;

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const parentPath = (p) => { const i = p.lastIndexOf('/'); return i < 0 ? '' : p.slice(0, i); };
const baseName = (p) => { const i = p.lastIndexOf('/'); return i < 0 ? p : p.slice(i + 1); };
const joinPath = (a, b) => (a ? `${a}/${b}` : b);
const isUnder = (p, base) => p === base || p.startsWith(base + '/');
const extOf = (name) => (name.toLowerCase().split('.').pop() || '');
function validName(name) {
  const n = String(name || '').trim();
  return n && n.length <= 120 && !/[\\/]/.test(n) && ![...n].some((c) => c.charCodeAt(0) < 32);
}
function formatSize(bytes) {
  if (bytes == null) return '—';
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  let size = bytes; let i = 0;
  while (size >= 1024 && i < units.length - 1) { size /= 1024; i++; }
  return `${size >= 10 || i === 0 ? Math.round(size) : size.toFixed(1)} ${units[i]}`;
}
function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso); if (Number.isNaN(d)) return '—';
  const now = new Date(); const start = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate());
  const days = Math.round((start(now) - start(d)) / 86400000);
  const time = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  if (days === 0) return `Today ${time}`;
  if (days === 1) return `Yesterday ${time}`;
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', ...(d.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}), hour: 'numeric', minute: '2-digit' });
}
const folderSVG = (cls = 'size-9') => `<svg class="${cls} shrink-0" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5.5A1.5 1.5 0 0 1 4.5 4h4l2 2.2H19A1.5 1.5 0 0 1 20.5 7.7v9.8a1.5 1.5 0 0 1-1.5 1.5H4.5A1.5 1.5 0 0 1 3 17.5v-12Z" fill="#f9ab00"/><path d="M3 9.2h18v8.3a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5V9.2Z" fill="#fbbc04"/></svg>`;
const EXT = {
  image: ['jpg','jpeg','png','gif','webp','bmp','svg','avif','ico'],
  media: ['mp4','mov','mkv','webm','avi','mp3','wav','ogg','flac','m4a'],
  doc: ['pdf','doc','docx','xls','xlsx','ppt','pptx','txt','md','csv','rtf','odt','ods','odp','epub'],
};
function categoryFor(file) {
  const mime = (file.mime_type || '').toLowerCase(); const ext = extOf(file.file_name || '');
  if (mime.startsWith('image/') || EXT.image.includes(ext)) return 'image';
  if (mime.startsWith('video/') || mime.startsWith('audio/') || EXT.media.includes(ext)) return 'media';
  if (EXT.doc.includes(ext)) return 'doc';
  return 'other';
}
function fileSVG(file, cls = 'size-9') {
  const ext = extOf(file.file_name || ''); const cat = categoryFor(file);
  let color = '#80868b'; let label = (ext || 'FILE').toUpperCase().slice(0, 4);
  if (ext === 'pdf') { color = '#d93025'; label = 'PDF'; }
  else if (cat === 'image') color = '#4285f4';
  else if (cat === 'media') color = '#9334e6';
  else if (['xls','xlsx','csv','ods'].includes(ext)) { color = '#188038'; label = 'XLS'; }
  else if (['doc','docx','txt','md','rtf','odt'].includes(ext)) { color = '#1a73e8'; label = cat === 'doc' && ext.length > 2 ? ext.toUpperCase().slice(0,3) : 'DOC'; }
  else if (['zip','rar','7z','tar','gz'].includes(ext)) { color = '#e37400'; label = 'ZIP'; }
  else if (['ppt','pptx','odp'].includes(ext)) { color = '#d45e00'; label = 'PPT'; }
  return `<svg class="${cls} shrink-0" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 2.5h8L19 7.5v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-17a1 1 0 0 1 1-1Z" fill="${color}"/><path d="M14 2.5v5h5L14 2.5Z" fill="#ffffff" opacity=".55"/><text x="12" y="15.5" text-anchor="middle" font-size="4.6" font-weight="700" fill="#fff" font-family="Arial,sans-serif">${esc(label)}</text></svg>`;
}
function isPreviewable(file) {
  const mime = file.mime_type || '';
  return mime.startsWith('image/') || mime.startsWith('video/') || ['mp4','webm','mov'].includes(extOf(file.file_name || ''));
}
const ICONS = {
  upload: '<path d="M12 16V4m0 0 4 4m-4-4L8 8"/><path d="M4 20h16"/>',
  folder: '<path d="M3.5 7.5A1.5 1.5 0 0 1 5 6h4l2 2.5h8a1.5 1.5 0 0 1 1.5 1.5v7A1.5 1.5 0 0 1 19 18.5H5a1.5 1.5 0 0 1-1.5-1.5v-9.5Z"/>',
  download: '<path d="M12 4v11m0 0 4-4m-4 4-4-4"/><path d="M4 20h16"/>',
  pencil: '<path d="m4 20 1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19l-4 1Z"/><path d="m13.5 7.5 3 3"/>',
  move: '<path d="M3.5 7.5A1.5 1.5 0 0 1 5 6h4l2 2.5h8a1.5 1.5 0 0 1 1.5 1.5v7A1.5 1.5 0 0 1 19 18.5H5a1.5 1.5 0 0 1-1.5-1.5v-9.5Z"/><path d="M12 11v5m0 0 2-2m-2 2-2-2"/>',
  trash: '<path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2m3 0-1 13H7L6 7M10 11v6M14 11v6"/>',
  eye: '<path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6Z"/><circle cx="12" cy="12" r="3"/>',
  logout: '<path d="M15 4h3a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-3M10 8l-4 4 4 4M6 12h11"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 7.5h.01"/>',
  refresh: '<path d="M20 12a8 8 0 1 1-2.3-5.6M20 3v4h-4"/>',
};
const icon = (name, cls = 'size-5') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;

/* ---------------- Theme ---------------- */
function isDark() { return document.documentElement.classList.contains('dark'); }
function updateThemeUI() {
  const dark = isDark();
  els.themeMoon.hidden = dark; els.themeSun.hidden = !dark;
  els.btnTheme.title = dark ? 'Light mode' : 'Dark mode';
  els.btnTheme.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
}
function setTheme(dark, save = true) {
  document.documentElement.classList.toggle('dark', dark);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  if (save) { try { localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light'); } catch (e) {} }
  updateThemeUI();
}
els.btnTheme.addEventListener('click', () => setTheme(!isDark()));
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', (e) => {
  let pref = 'system'; try { pref = localStorage.getItem(THEME_KEY) || 'system'; } catch (err) {}
  if (pref === 'system') setTheme(e.matches, false);
});
updateThemeUI();

/* ---------------- Toast & setup errors ---------------- */
function toast(msg, ms = 4200) {
  clearTimeout(toastTimer);
  els.toast.textContent = msg; els.toast.hidden = false;
  toastTimer = setTimeout(() => { els.toast.hidden = true; }, ms);
}
function setupError(msg) {
  els.setupError.textContent = msg || ''; els.setupError.hidden = !msg;
  if (msg) els.tokenInput.focus({ preventScroll: true });
}
function setBusy(btn, busy, busyText = 'Working…') {
  if (!btn) return;
  if (busy) { btn.dataset.label = btn.textContent; btn.textContent = busyText; btn.disabled = true; }
  else { if (btn.dataset.label) btn.textContent = btn.dataset.label; btn.disabled = false; }
}

/* ---------------- Session & API ---------------- */
// Backend selection:
//   - apiBase empty  -> same-origin Flask backend (server.py)
//   - apiBase set    -> Google Apps Script Web App (apps-script/Code.gs)
const API_BASE = (() => {
  try {
    const cfg = window.TG_CONFIG || {};
    const raw = typeof cfg.apiBase === 'string' ? cfg.apiBase.trim() : '';
    return raw.replace(/\/+$/, '');
  } catch (e) { return ''; }
})();
const IS_GAS = !!API_BASE;
const IS_STATIC_HOST = !IS_GAS && (location.protocol === 'file:' || /\.github\.io$/i.test(location.hostname));
const STATIC_CONFIG_HINT = 'This frontend is hosted statically. Set apiBase in public/config.js to your Google Apps Script Web App URL (ending in /exec), then reload.';
const CHUNK_SIZE = 1024 * 1024; // 1 MiB per chunk; smaller requests reduce backend POST size errors

function saveSession() {
  try { sessionStorage.setItem(SESSION_KEY, JSON.stringify({ token: state.token, bot: state.bot, storageChatId: state.storageChatId, storageChatTitle: state.storageChatTitle })); } catch (e) {}
}
function loadSession() { try { const r = sessionStorage.getItem(SESSION_KEY); return r ? JSON.parse(r) : null; } catch (e) { return null; } }
function clearSession() { try { sessionStorage.removeItem(SESSION_KEY); } catch (e) {} }
async function apiJson(res) { try { return await res.json(); } catch (e) { return { ok: false, error: 'Something went wrong. Please try again.' }; } }
function authBody(extra = {}) { return { token: state.token, ...extra }; }
function jsonBody(method, payload) {
  return { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) };
}
async function flaskJson(path, options = {}) {
  const headers = { 'X-Bot-Token': state.token, ...(options.headers || {}) };
  let res;
  try { res = await fetch(path, { ...options, headers }); }
  catch (e) { return { ok: false, error: 'Network problem. Please try again.' }; }
  return apiJson(res);
}
async function gasCall(action, params = {}, tokenOverride = null) {
  const token = tokenOverride !== null ? tokenOverride : state.token;
  let res;
  try {
    // Body is a plain string with no custom headers on purpose: this avoids a
    // CORS preflight, which Apps Script web apps cannot answer.
    res = await fetch(API_BASE, {
      method: 'POST',
      body: JSON.stringify({ action, token, ...params }),
      redirect: 'follow',
    });
  } catch (e) {
    return { ok: false, error: 'Could not reach the backend. Check your connection and the Apps Script URL.' };
  }
  const text = await res.text();
  try {
    const json = JSON.parse(text);
    if (json && typeof json === 'object') return json;
  } catch (e) {}
  // Apps Script occasionally returns an HTML error page (transient Google-side
  // issues, quota hiccups, or script timeouts). Surface it as a retryable
  // failure so upload loops can retry instead of aborting the whole upload.
  return {
    ok: false,
    retryable: true,
    error: 'Unexpected response from the backend (non-JSON response). Please try again.',
  };
}

async function backendValidate(token) {
  if (IS_GAS) return gasCall('bot.validate', {}, token);
  try {
    const res = await fetch('/api/bot/validate', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Bot-Token': token },
      body: JSON.stringify({ token }),
    });
    return apiJson(res);
  } catch (e) { return { ok: false, error: 'Network problem. Please try again.' }; }
}
async function backendChats() {
  if (IS_GAS) return gasCall('bot.chats');
  return flaskJson('/api/bot/chats', jsonBody('POST', authBody()));
}
async function backendSelectChat(chatId, chatTitle) {
  if (IS_GAS) return gasCall('bot.select-chat', { chat_id: String(chatId), chat_title: chatTitle });
  return flaskJson('/api/bot/select-chat', jsonBody('POST', authBody({ chat_id: chatId, chat_title: chatTitle })));
}
async function backendConfig() {
  if (IS_GAS) return gasCall('bot.config');
  return flaskJson('/api/bot/config');
}
async function backendFiles() {
  if (IS_GAS) return gasCall('files.list');
  return flaskJson('/api/files');
}
async function backendFolders() {
  if (IS_GAS) return gasCall('folders.list');
  return flaskJson('/api/folders');
}
async function backendCreateFolder(path) {
  if (IS_GAS) return gasCall('folders.create', { path });
  return flaskJson('/api/folders', jsonBody('POST', authBody({ path })));
}
async function backendRenameFolder(oldPath, newPath) {
  if (IS_GAS) return gasCall('folders.rename', { old_path: oldPath, new_path: newPath });
  return flaskJson('/api/folders/rename', jsonBody('POST', authBody({ old_path: oldPath, new_path: newPath })));
}
async function backendMoveFile(id, folderPath) {
  if (IS_GAS) return gasCall('files.move', { id, folder_path: folderPath });
  return flaskJson('/api/files/move', jsonBody('POST', authBody({ id, folder_path: folderPath })));
}
async function backendRenameFile(id, newName) {
  if (IS_GAS) return gasCall('files.rename', { id, file_name: newName });
  return flaskJson('/api/files/rename', jsonBody('POST', authBody({ id, file_name: newName })));
}
async function backendDeleteFolder(path) {
  if (IS_GAS) return gasCall('folders.delete', { path, recursive: true });
  const qs = new URLSearchParams({ path, recursive: 'true' });
  return flaskJson(`/api/folders?${qs}`, { method: 'DELETE' });
}
async function backendDeleteFile(id) {
  if (IS_GAS) return gasCall('files.delete', { id });
  return flaskJson(`/api/files/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
async function backendRestore(chatId = null) {
  const extra = chatId ? { chat_id: String(chatId) } : {};
  if (IS_GAS) return gasCall('bot.restore', extra);
  return flaskJson('/api/restore', jsonBody('POST', authBody(extra)));
}

function b64ToBytes(b64) {
  const bin = atob(String(b64 || '').replace(/\s+/g, ''));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}
async function backendFileBlob(file, inline = false) {
  if (!IS_GAS) {
    let res;
    try {
      res = await fetch(`/api/download/${encodeURIComponent(file.id)}${inline ? '?inline=1' : ''}`, {
        headers: { 'X-Bot-Token': state.token },
      });
    } catch (e) { throw new Error('Network problem. Please try again.'); }
    if (!res.ok) {
      let msg = 'Could not download the file.';
      try { const j = await res.json(); if (j && j.error) msg = j.error; } catch (e) {}
      throw new Error(msg);
    }
    return res.blob();
  }
  const parts = [];
  const chunkCount = Number(file.chunk_count || 0);
  if (chunkCount > 0) {
    for (let i = 0; i < chunkCount; i++) {
      const json = await gasCall('files.download', { id: file.id, part: i });
      if (!json.ok) throw new Error(json.error || 'Could not download the file.');
      parts.push(b64ToBytes(json.data));
    }
  } else {
    const json = await gasCall('files.download', { id: file.id });
    if (!json.ok) throw new Error(json.error || 'Could not download the file.');
    parts.push(b64ToBytes(json.data));
  }
  return new Blob(parts, { type: file.mime_type || 'application/octet-stream' });
}

async function fetchFiles() {
  const json = await backendFiles();
  if (!json.ok) throw new Error(json.error || 'Could not load your files.');
  state.files = (json.files || []).map((f) => ({ ...f, folder_path: f.folder_path || '' }));
  state.limitMB = (typeof json.limit_mb === 'number' && json.limit_mb > 0) ? json.limit_mb : null;
}
async function fetchFolders() {
  const json = await backendFolders();
  if (!json.ok) throw new Error(json.error || 'Could not load folders.');
  state.explicitFolders = (json.folders || []).map((f) => f.path);
}
async function loadData() {
  els.loading.hidden = false; els.content.hidden = true;
  try { await Promise.all([fetchFiles(), fetchFolders()]); }
  catch (e) { toast(e.message); }
  els.loading.hidden = true; els.content.hidden = false;
  renderAll();
}
async function downloadFile(file) {
  try {
    const blob = await backendFileBlob(file);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = file.file_name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  } catch (e) { toast(e.message || 'Could not download the file.'); }
}

/* ---------------- Setup ---------------- */
function extractToken(raw) {
  const text = String(raw || '').trim();
  const m = text.match(/\d{5,}:[A-Za-z0-9_-]{20,}/);
  return m ? m[0] : text;
}
els.tokenInput.addEventListener('paste', () => setTimeout(() => { els.tokenInput.value = extractToken(els.tokenInput.value); }, 0));
els.tokenInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') els.btnValidate.click(); });
els.tokenInput.addEventListener('input', () => { if (!els.setupError.hidden) setupError(''); });
els.btnToggleToken.addEventListener('click', () => {
  const show = els.tokenInput.type === 'password';
  els.tokenInput.type = show ? 'text' : 'password';
  els.btnToggleToken.setAttribute('aria-pressed', String(show));
  els.btnToggleToken.setAttribute('aria-label', show ? 'Hide token' : 'Show token');
  els.tokenInput.focus();
});
function applyBotIdentity(bot) {
  state.bot = bot;
  const name = bot.first_name || bot.username || 'Bot';
  const initial = (name.trim()[0] || 'B').toUpperCase();
  els.botName.textContent = name;
  els.botUsername.textContent = bot.username ? `@${bot.username}` : '';
  els.botAvatar.textContent = initial;
  els.btnAccount.textContent = initial;
  if (bot.username) els.botTelegramLink.href = `https://t.me/${bot.username}`;
}
async function refreshChatsUI() {
  setBusy(els.btnRefreshChats, true, 'Refreshing…');
  try {
    const json = await backendChats();
    els.chatsSelect.innerHTML = '';
    if (json.ok && json.chats?.length) {
      const ph = document.createElement('option'); ph.value = ''; ph.textContent = 'Choose a chat'; els.chatsSelect.appendChild(ph);
      json.chats.forEach((c) => {
        const opt = document.createElement('option');
        opt.value = c.id; opt.dataset.title = c.title || '';
        opt.textContent = c.title || 'Chat'; els.chatsSelect.appendChild(opt);
      });
      if (state.storageChatId && json.chats.some((c) => String(c.id) === String(state.storageChatId))) els.chatsSelect.value = String(state.storageChatId);
      els.noChatsHelp.hidden = true; els.chatsSelect.disabled = false; els.btnSetup.disabled = false;
    } else {
      const opt = document.createElement('option'); opt.value = ''; opt.textContent = 'No chats found'; opt.disabled = true; els.chatsSelect.appendChild(opt);
      els.noChatsHelp.hidden = false; els.chatsSelect.disabled = true; els.btnSetup.disabled = true;
      if (!json.ok && json.error) setupError(json.error);
    }
  } catch (e) { setupError('Network problem. Please try again.'); }
  finally { setBusy(els.btnRefreshChats, false); }
}
els.btnValidate.addEventListener('click', async () => {
  if (IS_STATIC_HOST) return setupError(STATIC_CONFIG_HINT);
  const raw = els.tokenInput.value.trim();
  if (!raw) return setupError('Paste your bot token first.');
  const token = extractToken(raw); els.tokenInput.value = token;
  if (!/^\d{5,}:[A-Za-z0-9_-]{20,}$/.test(token)) return setupError("That isn’t a token. Paste the one from @BotFather — it starts with numbers and a colon.");
  setupError(''); setBusy(els.btnValidate, true, 'Connecting…');
  try {
    const json = await backendValidate(token);
    if (!json.ok) return setupError(json.error || 'Couldn’t connect. Check the token and try again.');
    state.token = token; applyBotIdentity(json.bot); saveSession();
    els.step1.hidden = true; els.step2.hidden = false;
    await refreshChatsUI(); els.chatsSelect.focus({ preventScroll: true });
  } catch (e) { setupError('Network problem. Please try again.'); }
  finally { setBusy(els.btnValidate, false); }
});
els.btnRefreshChats.addEventListener('click', refreshChatsUI);
els.btnCancelSetup.addEventListener('click', () => { els.step2.hidden = true; els.step1.hidden = false; els.tokenInput.focus({ preventScroll: true }); });
els.btnSetup.addEventListener('click', async () => {
  const chatId = els.chatsSelect.value;
  if (!chatId) return setupError('Choose a chat first.');
  const opt = els.chatsSelect.options[els.chatsSelect.selectedIndex];
  const chatTitle = opt?.dataset.title || opt?.textContent || '';
  setBusy(els.btnSetup, true, 'Opening…');
  try {
    const json = await backendSelectChat(chatId, chatTitle);
    if (!json.ok) return setupError(json.error || 'Could not open Drive.');
    state.storageChatId = chatId;
    state.storageChatTitle = json.chat_title || chatTitle; saveSession();
    enterApp(); await loadData();
    if (json.restored && (json.restored.files || json.restored.folders)) {
      const r = json.restored;
      toast(`Restored ${r.files} file${r.files === 1 ? '' : 's'} and ${r.folders} folder${r.folders === 1 ? '' : 's'} from Telegram`);
    } else if (json.restore_error) {
      toast(json.restore_error, 7000);
    }
  } catch (e) { setupError('Network problem. Please try again.'); }
  finally { setBusy(els.btnSetup, false); }
});
els.btnLogout.addEventListener('click', () => {
  state.token = ''; state.bot = null; state.storageChatId = null; state.storageChatTitle = null;
  state.files = []; state.explicitFolders = []; state.currentPath = ''; state.mode = 'drive'; state.query = '';
  clearSession(); closeSidebar(); closeMenu();
  els.appView.hidden = true; els.setupView.hidden = false;
  els.step1.hidden = false; els.step2.hidden = true; els.tokenInput.value = '';
});

/* ---------------- Folders & rendering ---------------- */
function knownFolderPaths() {
  const known = new Set();
  const add = (p) => { let cur = p || ''; while (cur) { known.add(cur); cur = parentPath(cur); } };
  state.explicitFolders.forEach(add); state.files.forEach((f) => add(f.folder_path));
  return known;
}
const byName = (a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' });
function childFolders(path) {
  return [...knownFolderPaths()].filter((p) => parentPath(p) === path).sort(byName).map((p) => ({ kind: 'folder', path: p, name: baseName(p) }));
}
function folderFileCount(path) { return state.files.filter((f) => isUnder(f.folder_path || '', path)).length; }
function currentItems() {
  const q = state.query.trim().toLowerCase();
  if (q) {
    const folders = [...knownFolderPaths()]
      .filter((p) => p.toLowerCase().includes(q))
      .sort(byName).map((p) => ({ kind: 'folder', path: p, name: baseName(p) }));
    const files = state.files.filter((f) => f.file_name.toLowerCase().includes(q) || (f.folder_path || '').toLowerCase().includes(q))
      .sort((a, b) => byName(a.file_name, b.file_name));
    return { folders, files };
  }
  if (state.mode === 'recent') {
    return { folders: [], files: [...state.files].sort((a, b) => String(b.uploaded_at).localeCompare(String(a.uploaded_at || ''))) };
  }
  return {
    folders: childFolders(state.currentPath),
    files: state.files.filter((f) => (f.folder_path || '') === state.currentPath).sort((a, b) => byName(a.file_name, b.file_name)),
  };
}
function openSidebar() {
  els.sidebar.classList.add('open');
  els.sidebarScrim.hidden = false;
  requestAnimationFrame(() => els.sidebarScrim.classList.remove('opacity-0'));
}
function closeSidebar() {
  els.sidebar.classList.remove('open');
  els.sidebarScrim.classList.add('opacity-0');
  setTimeout(() => { els.sidebarScrim.hidden = true; }, 180);
}
els.btnOpenSidebar.addEventListener('click', openSidebar);
els.mNavMenu.addEventListener('click', openSidebar);
els.btnSidebarClose.addEventListener('click', closeSidebar);
els.sidebarScrim.addEventListener('click', closeSidebar);

function renderNav() {
  const recent = state.mode === 'recent' && !state.query;
  els.navDrive.classList.toggle('is-active', !recent);
  els.navRecent.classList.toggle('is-active', recent);
  els.mNavDrive.classList.toggle('is-active', !recent);
  els.mNavRecent.classList.toggle('is-active', recent);
  const total = state.files.reduce((sum, f) => sum + (f.file_size || 0), 0);
  els.storageSummary.textContent = state.files.length ? `${state.files.length} file${state.files.length === 1 ? '' : 's'} · ${formatSize(total)}` : 'No files yet';
  els.sidebarChat.textContent = state.storageChatTitle || state.bot?.username || '';
}
function renderTree() {
  const known = [...knownFolderPaths()].sort(byName);
  const childrenOf = (parent) => known.filter((p) => parentPath(p) === parent).sort(byName);
  const rows = [];
  const walk = (parent, depth) => {
    childrenOf(parent).forEach((p) => {
      const active = state.mode === 'drive' && isUnder(state.currentPath, p);
      rows.push(`<button type="button" class="nav-item !py-2 ${active ? 'is-active' : ''}" style="padding-left:${1 + depth * 0.9}rem" data-tree-folder="${esc(p)}">${folderSVG('size-6')}<span class="truncate">${esc(baseName(p))}</span></button>`);
      walk(p, depth + 1);
    });
  };
  walk('', 0);
  els.folderTree.innerHTML = rows.length ? rows.join('') : '<p class="px-4 py-2 text-sm text-[#80868b]">No folders yet</p>';
}
function renderBreadcrumb() {
  els.btnBack.classList.toggle('hidden', !(state.mode === 'drive' && !state.query && state.currentPath));
  if (state.query) { els.breadcrumb.innerHTML = `<span class="truncate">Results for “${esc(state.query.trim())}”</span>`; return; }
  if (state.mode === 'recent') { els.breadcrumb.innerHTML = '<span>Recent</span>'; return; }
  const parts = state.currentPath ? state.currentPath.split('/') : [];
  let html = `<button type="button" class="max-w-[8rem] truncate rounded-lg px-1 hover:bg-black/5 dark:hover:bg-white/10 ${parts.length ? 'opacity-70 max-sm:hidden' : ''}" data-crumb="">My Drive</button>`;
  parts.forEach((part, i) => {
    const path = parts.slice(0, i + 1).join('/');
    const last = i === parts.length - 1;
    html += `<span class="crumb-sep max-sm:hidden" aria-hidden="true">›</span><button type="button" class="${last ? 'max-w-[16rem]' : 'max-w-[8rem] sm:max-w-[10rem] max-sm:hidden'} truncate rounded-lg px-1 hover:bg-black/5 dark:hover:bg-white/10" data-crumb="${esc(path)}">${esc(part)}</button>`;
  });
  els.breadcrumb.innerHTML = html;
}
function metaFor(item) {
  if (item.kind === 'folder') {
    const n = folderFileCount(item.path);
    return n ? `${n} file${n === 1 ? '' : 's'}` : 'Empty';
  }
  const bits = [formatDate(item.uploaded_at), formatSize(item.file_size)];
  if ((state.mode === 'recent' || state.query) && item.folder_path) bits.push(item.folder_path);
  return bits.join(' · ');
}
function moreButton(item) {
  const key = item.kind === 'folder' ? `folder:${item.path}` : `file:${item.id}`;
  return `<button type="button" class="icon-btn more-btn absolute right-1 top-1 !size-10" data-more="${esc(key)}" aria-label="More actions for ${esc(item.kind === 'folder' ? item.name : item.file_name)}" aria-haspopup="menu"><svg class="size-6" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19" r="1.8"/></svg></button>`;
}
function renderItemList(items, container) {
  container.innerHTML = `<div class="overflow-hidden rounded-2xl bg-white ring-1 ring-black/5 dark:bg-[#1f1f1f] dark:ring-white/10">
    <div class="hidden grid-cols-[minmax(0,1fr)_10rem_7rem_3rem] gap-3 border-b border-[#e0e3e7] px-4 py-2.5 text-xs font-medium text-[#80868b] md:grid dark:border-white/10" aria-hidden="true"><span>Name</span><span>Modified</span><span>Size</span><span></span></div>
    ${items.map((item) => {
      const isFolder = item.kind === 'folder';
      const name = isFolder ? item.name : item.file_name;
      const date = isFolder ? '' : (item.uploaded_at || '');
      const size = isFolder ? '' : formatSize(item.file_size);
      return `<div class="file-row drop-target relative flex min-h-16 cursor-pointer items-center gap-3 px-3 py-2 sm:px-4 ${isFolder ? 'drop-folder' : ''}" role="button" tabindex="0" data-open-kind="${item.kind}" data-open-path="${esc(isFolder ? item.path : '')}" data-open-id="${esc(isFolder ? '' : item.id)}" aria-label="${esc(name)}">
        ${isFolder ? folderSVG('size-9') : fileSVG(item, 'size-9')}
        <span class="min-w-0 flex-1"><span class="block truncate text-[15px]">${esc(name)}</span><span class="block truncate text-xs text-[#80868b] md:hidden">${esc(metaFor(item))}</span></span>
        <span class="hidden w-40 truncate text-sm text-[#5f6368] md:block dark:text-[#9aa0a6]">${esc(isFolder ? metaFor(item) : formatDate(date))}</span>
        <span class="hidden w-20 text-sm text-[#5f6368] md:block dark:text-[#9aa0a6]">${esc(size)}</span>
        <span class="hidden w-10 md:block"></span>${moreButton(item)}
      </div>`;
    }).join('')}</div>`;
}
function renderItemGrid(items, container) {
  container.innerHTML = `<div class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">${items.map((item) => {
    const isFolder = item.kind === 'folder'; const name = isFolder ? item.name : item.file_name;
    return `<div class="file-card drop-target relative flex min-h-36 cursor-pointer flex-col rounded-2xl bg-white p-4 ring-1 ring-black/5 ${isFolder ? 'drop-folder' : ''} dark:bg-[#1f1f1f] dark:ring-white/10" role="button" tabindex="0" data-open-kind="${item.kind}" data-open-path="${esc(isFolder ? item.path : '')}" data-open-id="${esc(isFolder ? '' : item.id)}" aria-label="${esc(name)}">
      <span class="pr-8">${isFolder ? folderSVG('size-12') : fileSVG(item, 'size-12')}</span>
      <span class="mt-3 line-clamp-2 min-h-10 text-[15px] leading-snug">${esc(name)}</span>
      <span class="mt-auto truncate pt-3 text-xs text-[#80868b]">${esc(metaFor(item))}</span>${moreButton(item)}
    </div>`;
  }).join('')}</div>`;
}
function renderContent() {
  const { folders, files } = currentItems();
  const hasFolders = folders.length > 0; const hasFiles = files.length > 0;
  els.foldersSection.hidden = !hasFolders; els.filesSection.hidden = !hasFiles;
  els.filesHeading.textContent = hasFolders ? 'Files' : (state.query ? 'Files' : '');
  els.filesHeading.hidden = !hasFolders && !state.query;
  const render = state.view === 'grid' ? renderItemGrid : renderItemList;
  if (hasFolders) render(folders, els.foldersContainer);
  if (hasFiles) render(files, els.filesContainer);
  const empty = !hasFolders && !hasFiles;
  els.emptyState.hidden = !empty;
  if (empty) {
    if (state.query) { els.emptyTitle.textContent = 'No results'; els.emptyMsg.textContent = 'Try a different search.'; }
    else if (state.mode === 'recent') { els.emptyTitle.textContent = 'Nothing recent'; els.emptyMsg.textContent = 'Files you add will show up here.'; }
    else { els.emptyTitle.textContent = state.currentPath ? 'This folder is empty' : 'No files yet'; els.emptyMsg.textContent = 'Tap New to add files or a folder.'; }
    els.btnEmptyUpload.hidden = !!state.query;
  }
  els.btnClearSearch.hidden = !state.query;
}
function renderAll() { renderNav(); renderTree(); renderBreadcrumb(); renderContent(); }
function goDrive(path = '') { state.mode = 'drive'; state.currentPath = path; state.query = ''; els.searchInput.value = ''; closeSidebar(); renderAll(); window.scrollTo({ top: 0 }); }
function goRecent() { state.mode = 'recent'; state.query = ''; els.searchInput.value = ''; closeSidebar(); renderAll(); window.scrollTo({ top: 0 }); }
els.navDrive.addEventListener('click', () => goDrive(''));
els.mNavDrive.addEventListener('click', () => goDrive(''));
els.navRecent.addEventListener('click', goRecent);
els.mNavRecent.addEventListener('click', goRecent);
els.btnBack.addEventListener('click', () => goDrive(parentPath(state.currentPath)));
els.breadcrumb.addEventListener('click', (e) => { const b = e.target.closest('[data-crumb]'); if (b) goDrive(b.dataset.crumb || ''); });
els.folderTree.addEventListener('click', (e) => { const b = e.target.closest('[data-tree-folder]'); if (b) goDrive(b.dataset.treeFolder); });
let searchTimer = null;
els.searchInput.addEventListener('input', () => {
  clearTimeout(searchTimer);
  els.btnClearSearch.hidden = !els.searchInput.value;
  searchTimer = setTimeout(() => { state.query = els.searchInput.value; renderNav(); renderBreadcrumb(); renderContent(); }, 160);
});
els.btnClearSearch.addEventListener('click', () => { els.searchInput.value = ''; state.query = ''; renderAll(); els.searchInput.focus(); });
els.btnRefresh.addEventListener('click', async () => { await loadData(); toast('Updated'); });

/* View toggle */
function setView(view, save = true) {
  state.view = view;
  const grid = view === 'grid';
  els.viewGridBtn.classList.toggle('is-active', grid); els.viewGridBtn.setAttribute('aria-pressed', String(grid));
  els.viewListBtn.classList.toggle('is-active', !grid); els.viewListBtn.setAttribute('aria-pressed', String(!grid));
  if (save) { try { localStorage.setItem(VIEW_KEY, view); } catch (e) {} }
  renderContent();
}
els.viewGridBtn.addEventListener('click', () => setView('grid'));
els.viewListBtn.addEventListener('click', () => setView('list'));
try {
  const saved = localStorage.getItem(VIEW_KEY);
  state.view = saved === 'list' ? 'list' : saved === 'grid' ? 'grid' : (innerWidth < 640 ? 'list' : 'grid');
} catch (e) { state.view = innerWidth < 640 ? 'list' : 'grid'; }
setView(state.view, false);

/* Open items */
function itemFromKey(key) {
  if (key.startsWith('folder:')) { const path = key.slice(7); return { kind: 'folder', path, name: baseName(path) }; }
  const id = key.slice(5); const file = state.files.find((f) => f.id === id);
  return file ? { kind: 'file', ...file } : null;
}
function openItem(item) {
  if (!item) return;
  if (item.kind === 'folder') return goDrive(item.path);
  if (isPreviewable(item)) return openPreview(item);
  downloadFile(item.file || item);
}
let previewObjectUrl = null;
let previewFile = null;
async function openPreview(file) {
  previewFile = file;
  els.previewTitle.textContent = file.file_name;
  els.previewDownload.href = '#';
  const isImage = (file.mime_type || '').startsWith('image/') || EXT.image.includes(extOf(file.file_name));
  els.previewImg.hidden = !isImage; els.previewVideo.hidden = isImage;
  els.previewImg.removeAttribute('src'); els.previewVideo.removeAttribute('src');
  if (previewObjectUrl) { URL.revokeObjectURL(previewObjectUrl); previewObjectUrl = null; }
  els.previewModal.hidden = false; document.body.style.overflow = 'hidden';
  els.btnPreviewClose.focus({ preventScroll: true });
  try {
    const blob = await backendFileBlob(file, true);
    if (previewFile !== file || els.previewModal.hidden) return;
    previewObjectUrl = URL.createObjectURL(blob);
    if (isImage) els.previewImg.src = previewObjectUrl;
    else { els.previewVideo.src = previewObjectUrl; els.previewVideo.play().catch(() => {}); }
  } catch (e) {
    if (previewFile === file) { closePreview(); toast(e.message || 'Could not load preview.'); }
  }
}
function closePreview() {
  previewFile = null;
  els.previewImg.removeAttribute('src'); els.previewVideo.pause?.(); els.previewVideo.removeAttribute('src');
  if (previewObjectUrl) { URL.revokeObjectURL(previewObjectUrl); previewObjectUrl = null; }
  els.previewModal.hidden = true; document.body.style.overflow = '';
}
els.btnPreviewClose.addEventListener('click', closePreview);
els.previewModal.addEventListener('click', (e) => { if (e.target === els.previewModal) closePreview(); });
els.previewDownload.addEventListener('click', (e) => { e.preventDefault(); if (previewFile) downloadFile(previewFile); });
document.addEventListener('click', (e) => {
  const more = e.target.closest('[data-more]');
  if (more) { e.stopPropagation(); const item = itemFromKey(more.dataset.more); if (item) showItemMenu(more, item); return; }
  const opener = e.target.closest('[data-open-kind]');
  if (opener && !e.target.closest('[data-more]')) {
    const item = opener.dataset.openKind === 'folder'
      ? { kind: 'folder', path: opener.dataset.openPath, name: baseName(opener.dataset.openPath) }
      : state.files.find((f) => f.id === opener.dataset.openId);
    if (item) openItem(item);
  }
});
document.addEventListener('keydown', (e) => {
  const opener = e.target.closest?.('[data-open-kind]');
  if (opener && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); opener.click(); }
});

/* ---------------- Menus ---------------- */
function closeMenu() { els.menu.hidden = true; menuItems = []; }
function openMenu(anchor, items) {
  menuItems = items;
  els.menu.innerHTML = items.map((item, i) => item.header
    ? `<div class="px-5 py-3 text-sm text-[#80868b]">${item.header}</div>`
    : `<button type="button" role="menuitem" data-menu-index="${i}" class="${item.danger ? 'menu-danger' : ''}">${icon(item.iconName, 'size-5 shrink-0')}<span>${esc(item.label)}</span></button>`).join('');
  els.menu.hidden = false;
  const r = anchor.getBoundingClientRect();
  const w = Math.min(260, innerWidth - 24);
  const left = Math.max(12, Math.min(r.right - w, innerWidth - w - 12));
  const estimatedH = items.filter((x) => !x.header).length * 44 + 20;
  let top = r.bottom + 6;
  if (top + estimatedH > innerHeight - 10) top = Math.max(10, r.top - estimatedH - 6);
  els.menu.style.left = `${left}px`; els.menu.style.top = `${top}px`; els.menu.style.width = `${w}px`;
  els.menu.querySelector('button')?.focus({ preventScroll: true });
}
els.menu.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-menu-index]'); if (!btn) return;
  const item = menuItems[Number(btn.dataset.menuIndex)];
  closeMenu(); item?.action?.();
});
document.addEventListener('click', (e) => { if (!els.menu.hidden && !e.target.closest('#menu') && !e.target.closest('[data-more]') && !e.target.closest('#btn-new') && !e.target.closest('#btn-account') && !e.target.closest('#m-nav-new')) closeMenu(); }, true);
addEventListener('resize', closeMenu);

function showNewMenu(anchor) {
  if (state.mode !== 'drive') { state.mode = 'drive'; state.query = ''; els.searchInput.value = ''; renderNav(); }
  openMenu(anchor, [
    { iconName: 'upload', label: 'Upload files', action: () => els.uploadInput.click() },
    { iconName: 'folder', label: 'Upload folder', action: () => els.folderInput.click() },
    { iconName: 'folder', label: 'New folder', action: createFolderPrompt },
  ]);
}
els.btnNew.addEventListener('click', (e) => { closeSidebar(); showNewMenu(els.btnNew); });
els.mNavNew.addEventListener('click', (e) => showNewMenu(e.currentTarget));
async function syncFromTelegram() {
  if (!state.token) return;
  toast('Restoring from Telegram…', 2500);
  try {
    const json = await backendRestore(state.storageChatId);
    if (!json.ok) { toast(json.error || 'Could not restore from Telegram.', 7000); return; }
    if (json.chat_title) { state.storageChatTitle = json.chat_title; saveSession(); }
    await loadData();
    const r = json.restored || { files: 0, folders: 0 };
    toast(`Restored ${r.files} file${r.files === 1 ? '' : 's'} and ${r.folders} folder${r.folders === 1 ? '' : 's'}`);
  } catch (e) { toast(e.message || 'Could not restore from Telegram.', 7000); }
}
els.btnAccount.addEventListener('click', (e) => {
  const botLine = state.bot ? `${state.bot.first_name || state.bot.username || 'Bot'}${state.storageChatTitle ? ` · ${state.storageChatTitle}` : ''}` : 'Telegram bot';
  openMenu(e.currentTarget, [
    { header: esc(botLine) },
    { iconName: 'refresh', label: 'Restore from Telegram', action: () => syncFromTelegram() },
    { iconName: 'logout', label: 'Log out', action: () => els.btnLogout.click() },
  ]);
});
function showItemMenu(anchor, item) {
  const isFolder = item.kind === 'folder';
  const items = [
    { iconName: isFolder ? 'folder' : 'eye', label: 'Open', action: () => openItem(item) },
  ];
  if (!isFolder) items.push({ iconName: 'download', label: 'Download', action: () => downloadFile(item.file || item) });
  items.push(
    { iconName: 'pencil', label: 'Rename', action: () => renamePrompt(item) },
    { iconName: 'move', label: 'Move to…', action: () => movePrompt(item) },
    { iconName: 'trash', label: 'Delete', danger: true, action: () => deletePrompt(item) },
  );
  openMenu(anchor, items);
}

/* ---------------- Prompts, move, delete ---------------- */
function showModal(el) { el.hidden = false; }
function hideModal(el) { el.hidden = true; }
function openPrompt({ title, value = '', confirmLabel = 'Save', onSubmit }) {
  promptAction = onSubmit;
  els.promptTitle.textContent = title;
  els.promptLabel.textContent = title;
  els.promptInput.value = value;
  els.promptError.hidden = true; els.promptError.textContent = '';
  els.btnPromptConfirm.textContent = confirmLabel;
  showModal(els.promptModal);
  requestAnimationFrame(() => { els.promptInput.focus(); els.promptInput.select(); });
}
function closePrompt() { hideModal(els.promptModal); promptAction = null; }
els.btnPromptCancel.addEventListener('click', closePrompt);
els.promptModal.addEventListener('click', (e) => { if (e.target === els.promptModal) closePrompt(); });
els.promptForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const value = els.promptInput.value.trim();
  if (!validName(value)) {
    els.promptError.textContent = 'Use a simple name — no / or \\.'; els.promptError.hidden = false; els.promptInput.focus(); return;
  }
  setBusy(els.btnPromptConfirm, true);
  try {
    const result = await promptAction?.(value);
    if (result !== false) closePrompt();
  } catch (err) { els.promptError.textContent = err.message || 'Please try again.'; els.promptError.hidden = false; }
  finally { setBusy(els.btnPromptConfirm, false); }
});
async function createFolderPrompt() {
  if (state.mode !== 'drive') state.currentPath = '';
  openPrompt({
    title: 'New folder', confirmLabel: 'Create',
    onSubmit: async (name) => {
      const path = joinPath(state.currentPath, name);
      if (knownFolderPaths().has(path)) throw new Error('That folder already exists here.');
      const json = await backendCreateFolder(path);
      if (!json.ok) throw new Error(json.error || 'Could not create the folder.');
      await loadData(); toast(`Folder “${name}” created`);
    },
  });
}
async function renamePrompt(item) {
  const isFolder = item.kind === 'folder';
  const current = isFolder ? item.name : item.file_name;
  openPrompt({
    title: `Rename ${isFolder ? 'folder' : 'file'}`, value: current, confirmLabel: 'Save',
    onSubmit: async (name) => {
      if (name === current) return false;
      if (isFolder) {
        const newPath = joinPath(parentPath(item.path), name);
        if (knownFolderPaths().has(newPath)) throw new Error('That name is already used here.');
        const json = await backendRenameFolder(item.path, newPath);
        if (!json.ok) throw new Error(json.error || 'Could not rename.');
        if (isUnder(state.currentPath, item.path)) state.currentPath = newPath + state.currentPath.slice(item.path.length);
      } else {
        const json = await backendRenameFile(item.id, name);
        if (!json.ok) throw new Error(json.error || 'Could not rename.');
      }
      await loadData(); toast('Renamed');
    },
  });
}
function movePrompt(item) {
  const isFolder = item.kind === 'folder';
  moveAction = item;
  const currentParent = isFolder ? parentPath(item.path) : (item.folder_path || '');
  const options = ['', ...[...knownFolderPaths()].sort(byName)]
    .filter((p) => p !== currentParent)
    .filter((p) => !isFolder || !isUnder(p, item.path));
  moveTarget = '';
  els.moveDesc.textContent = isFolder ? item.name : item.file_name;
  els.moveOptions.innerHTML = options.map((p) => `<button type="button" role="radio" aria-checked="${p === moveTarget}" class="move-option ${p === moveTarget ? 'is-selected' : ''}" data-move-path="${esc(p)}">${folderSVG('size-6')}<span class="truncate">${esc(p ? p.replaceAll('/', ' / ') : 'My Drive')}</span></button>`).join('');
  showModal(els.moveModal);
}
els.moveOptions.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-move-path]'); if (!btn) return;
  moveTarget = btn.dataset.movePath;
  els.moveOptions.querySelectorAll('[data-move-path]').forEach((b) => {
    const selected = b.dataset.movePath === moveTarget;
    b.classList.toggle('is-selected', selected); b.setAttribute('aria-checked', String(selected));
  });
});
function closeMove() { hideModal(els.moveModal); moveAction = null; }
els.btnMoveCancel.addEventListener('click', closeMove);
els.moveModal.addEventListener('click', (e) => { if (e.target === els.moveModal) closeMove(); });
els.moveForm.addEventListener('submit', async (e) => {
  e.preventDefault(); if (!moveAction) return;
  setBusy(els.moveForm.querySelector('[type=submit]'), true, 'Moving…');
  try {
    const item = moveAction;
    if (item.kind === 'folder') {
      const newPath = joinPath(moveTarget, baseName(item.path));
      if (knownFolderPaths().has(newPath)) { toast('That folder already exists there.'); return; }
      const json = await backendRenameFolder(item.path, newPath);
      if (!json.ok) { toast(json.error || 'Could not move.'); return; }
      if (isUnder(state.currentPath, item.path)) state.currentPath = newPath + state.currentPath.slice(item.path.length);
    } else {
      const json = await backendMoveFile(item.id, moveTarget);
      if (!json.ok) { toast(json.error || 'Could not move.'); return; }
    }
    closeMove(); await loadData(); toast('Moved');
  } finally { setBusy(els.moveForm.querySelector('[type=submit]'), false); }
});
function deletePrompt(item) {
  deleteAction = item;
  const isFolder = item.kind === 'folder';
  const name = isFolder ? item.name : item.file_name;
  els.deleteDesc.textContent = !isFolder
    ? `Delete “${name}”? It will also be removed from Telegram.`
    : folderFileCount(item.path) > 0
      ? `Delete “${name}” and everything inside it? This also removes those files from Telegram.`
      : `Delete the empty folder “${name}”?`;
  showModal(els.deleteModal);
}
function closeDelete() { hideModal(els.deleteModal); deleteAction = null; }
els.btnDeleteCancel.addEventListener('click', closeDelete);
els.deleteModal.addEventListener('click', (e) => { if (e.target === els.deleteModal) closeDelete(); });
els.btnDeleteConfirm.addEventListener('click', async () => {
  if (!deleteAction) return;
  const item = deleteAction;
  setBusy(els.btnDeleteConfirm, true, 'Deleting…');
  try {
    if (item.kind === 'folder') {
      const json = await backendDeleteFolder(item.path);
      if (!json.ok) { toast(json.error || 'Could not delete.'); return; }
      if (isUnder(state.currentPath, item.path)) state.currentPath = parentPath(item.path);
    } else {
      const json = await backendDeleteFile(item.id);
      if (!json.ok) { toast(json.error || 'Could not delete.'); return; }
    }
    closeDelete(); await loadData(); toast('Deleted');
  } finally { setBusy(els.btnDeleteConfirm, false); }
});

/* ---------------- Uploads ---------------- */
function cleanSegment(s) { return String(s || '').replace(/[\\/]+/g, ' ').replace(/\s+/g, ' ').trim(); }
function targetFor(file, folderUpload, overridePath = null) {
  const base = overridePath !== null ? overridePath : (state.mode === 'drive' ? state.currentPath : '');
  if (!folderUpload) return base;
  const rel = (file.webkitRelativePath || '').split('/');
  if (rel.length < 2) return base;
  const folder = rel.slice(0, -1).map(cleanSegment).filter(Boolean).join('/');
  return folder ? joinPath(base, folder) : base;
}
function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const s = String(reader.result || '');
      const i = s.indexOf(',');
      resolve(i >= 0 ? s.slice(i + 1) : s);
    };
    reader.onerror = () => reject(new Error('Could not read the file.'));
    reader.readAsDataURL(blob);
  });
}
function makeUploadId() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID().replace(/-/g, '');
  return `u${Date.now().toString(36)}${Math.random().toString(36).slice(2, 14)}`;
}
const sleepMs = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
function retryableUploadError(msg) {
  return /network|rate limit|too many|try again|timeout|timed out|temporarily/i.test(String(msg || ''));
}
async function gasUploadChunkWithRetry(params) {
  let last = { ok: false, error: 'Network problem' };
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      last = await gasCall('files.upload', params);
    } catch (err) { last = { ok: false, error: 'Network problem' }; }
    if (last.ok || !retryableUploadError(last.error)) return last;
    await sleepMs(1000 * Math.pow(2, attempt));
  }
  return last;
}
async function uploadOneGas(file, folderPath) {
  const chunkCount = Math.max(1, Math.ceil(file.size / CHUNK_SIZE));
  const uploadId = makeUploadId();
  const mimeType = file.type || 'application/octet-stream';
  for (let i = 0; i < chunkCount; i++) {
    const chunk = file.slice(i * CHUNK_SIZE, Math.min(file.size, (i + 1) * CHUNK_SIZE));
    let b64;
    try { b64 = await blobToBase64(chunk); }
    catch (err) { finishUploadRow(file, false, err.message || 'Could not read the file.'); return false; }
    const json = await gasUploadChunkWithRetry({
      upload_id: uploadId,
      chunk_index: i,
      chunk_count: chunkCount,
      file_name: file.name,
      file_size: file.size,
      folder_path: folderPath || '',
      mime_type: mimeType,
      data: b64,
    });
    if (!json.ok) { finishUploadRow(file, false, json.error || 'Upload failed'); return false; }
    updateUploadRow(file, Math.round(((i + 1) / chunkCount) * 100));
  }
  finishUploadRow(file, true, 'Done');
  return true;
}
function uploadChunkFlask(chunk, meta) {
  return new Promise((resolve) => {
    const fd = new FormData();
    fd.append('token', state.token);
    fd.append('file', chunk, meta.fileName || 'chunk');
    fd.append('upload_id', meta.uploadId);
    fd.append('file_name', meta.fileName);
    fd.append('file_size', String(meta.fileSize));
    fd.append('chunk_index', String(meta.index));
    fd.append('chunk_count', String(meta.chunkCount));
    fd.append('folder_path', meta.folderPath || '');
    fd.append('mime_type', meta.mimeType);
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/upload?split=1');
    xhr.setRequestHeader('X-Bot-Token', state.token);
    xhr.upload.onprogress = (e) => {
      if (!e.lengthComputable) return;
      const done = meta.index + (e.loaded / e.total);
      updateUploadRow(meta.file, Math.round((done / meta.chunkCount) * 100));
    };
    xhr.onload = () => {
      let json = {}; try { json = JSON.parse(xhr.responseText); } catch (err) {}
      resolve(json);
    };
    xhr.onerror = () => resolve({ ok: false, error: 'Network problem' });
    xhr.send(fd);
  });
}
async function uploadOneFlaskChunked(file, folderPath) {
  const chunkCount = Math.max(1, Math.ceil(file.size / CHUNK_SIZE));
  const uploadId = makeUploadId();
  const mimeType = file.type || 'application/octet-stream';
  for (let i = 0; i < chunkCount; i++) {
    const chunk = file.slice(i * CHUNK_SIZE, Math.min(file.size, (i + 1) * CHUNK_SIZE));
    let json = { ok: false, error: 'Network problem' };
    for (let attempt = 0; attempt < 4; attempt++) {
      json = await uploadChunkFlask(chunk, {
        file, fileName: file.name, uploadId, fileSize: file.size,
        index: i, chunkCount, folderPath, mimeType,
      });
      if (json.ok || !retryableUploadError(json.error)) break;
      await sleepMs(1000 * Math.pow(2, attempt));
    }
    if (!json.ok) { finishUploadRow(file, false, json.error || 'Upload failed'); return false; }
    updateUploadRow(file, Math.round(((i + 1) / chunkCount) * 100));
  }
  finishUploadRow(file, true, 'Done');
  return true;
}
function uploadOne(file, folderPath) {
  if (IS_GAS) return uploadOneGas(file, folderPath);
  if (file.size > SINGLE_UPLOAD_LIMIT) return uploadOneFlaskChunked(file, folderPath);
  return new Promise((resolve) => {
    const fd = new FormData();
    fd.append('token', state.token); fd.append('file', file); fd.append('folder_path', folderPath || '');
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/upload'); xhr.setRequestHeader('X-Bot-Token', state.token);
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) updateUploadRow(file, Math.round((e.loaded / e.total) * 100)); };
    xhr.onload = () => {
      let json = {}; try { json = JSON.parse(xhr.responseText); } catch (err) {}
      finishUploadRow(file, json.ok, json.ok ? 'Done' : (json.error || 'Upload failed'));
      resolve(!!json.ok);
    };
    xhr.onerror = () => { finishUploadRow(file, false, 'Network problem'); resolve(false); };
    xhr.send(fd);
  });
}
const uploadRows = new Map();
function ensureUploadRow(file) {
  if (uploadRows.has(file)) return uploadRows.get(file);
  const li = document.createElement('li');
  li.innerHTML = `<div class="flex items-center justify-between gap-3 text-sm"><span class="min-w-0 truncate font-medium">${esc(file.name)}</span><span class="shrink-0 text-[#80868b]" data-status>0%</span></div><div class="mt-1.5 h-1.5 overflow-hidden rounded-full bg-black/10 dark:bg-white/15"><div class="h-full w-0 rounded-full bg-[#0b57d0] transition-[width]" data-bar></div></div>`;
  els.uploadList.appendChild(li);
  const row = { li, bar: li.querySelector('[data-bar]'), status: li.querySelector('[data-status]') };
  uploadRows.set(file, row); return row;
}
function updateUploadRow(file, pct) {
  const row = ensureUploadRow(file);
  row.bar.style.width = `${pct}%`; row.status.textContent = `${pct}%`;
}
function finishUploadRow(file, ok, text) {
  const row = ensureUploadRow(file);
  row.bar.style.width = ok ? '100%' : '100%';
  row.bar.style.background = ok ? '#188038' : '#b3261e';
  row.status.textContent = text; row.status.className = ok ? '' : 'shrink-0 text-[#b3261e] dark:text-[#f2b8b5]';
}
async function queueUploads(fileList, folderUpload = false, targetOverride = null) {
  const files = [...fileList];
  if (!files.length || !state.appActive) return;
  els.uploadPanel.hidden = false; uploadRows.clear(); els.uploadList.innerHTML = '';
  let successes = 0; let failures = 0;
  for (const file of files) {
    ensureUploadRow(file);
    if (state.limitMB && file.size > state.limitMB * 1024 * 1024) {
      finishUploadRow(file, false, `Too big · max ${state.limitMB} MB`); failures++; continue;
    }
    if (file.size === 0) {
      finishUploadRow(file, false, 'Empty files aren’t supported'); failures++; continue;
    }
    const ok = await uploadOne(file, targetFor(file, folderUpload, targetOverride));
    if (ok) successes++; else failures++;
  }
  if (successes) await loadData();
  if (!failures) setTimeout(() => { els.uploadPanel.hidden = true; toast(successes === 1 ? 'File uploaded' : `${successes} files uploaded`); }, 900);
  else toast(failures === 1 ? 'One upload didn’t work' : `${failures} uploads didn’t work`, 6000);
}
els.btnUploadClose.addEventListener('click', () => { els.uploadPanel.hidden = true; });
els.uploadInput.addEventListener('change', () => { queueUploads(els.uploadInput.files); els.uploadInput.value = ''; });
els.folderInput.addEventListener('change', () => { queueUploads(els.folderInput.files, true); els.folderInput.value = ''; });
els.btnEmptyUpload.addEventListener('click', () => els.uploadInput.click());

let dragDepth = 0;
addEventListener('dragenter', (e) => { if (!state.appActive || !e.dataTransfer?.types?.includes('Files')) return; e.preventDefault(); dragDepth++; els.dragOverlay.classList.add('on'); });
addEventListener('dragover', (e) => { if (e.dataTransfer?.types?.includes('Files')) e.preventDefault(); });
addEventListener('dragleave', (e) => { dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) els.dragOverlay.classList.remove('on'); });
addEventListener('drop', (e) => {
  e.preventDefault(); dragDepth = 0; els.dragOverlay.classList.remove('on');
  if (!state.appActive || !e.dataTransfer?.files?.length) return;
  const folderEl = e.target.closest?.('.drop-folder');
  if (folderEl?.dataset.openPath != null) queueUploads(e.dataTransfer.files, false, folderEl.dataset.openPath);
  else queueUploads(e.dataTransfer.files);
});
document.addEventListener('paste', (e) => {
  if (!state.appActive) return;
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  const files = [...(e.clipboardData?.files || [])];
  if (files.length) { e.preventDefault(); queueUploads(files); }
});

/* ---------------- Enter, keyboard, install, init ---------------- */
function enterApp() {
  state.appActive = true;
  els.setupView.hidden = true; els.appView.hidden = false;
  document.title = 'My Drive — Telegram Cloud';
  if (deferredInstallPrompt) els.installBar.hidden = false;
  renderAll();
}
document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (state.appActive) { els.searchInput.focus(); els.searchInput.select(); } }
  if (e.key === 'Escape') {
    if (!els.previewModal.hidden) closePreview();
    else if (!els.deleteModal.hidden) closeDelete();
    else if (!els.moveModal.hidden) closeMove();
    else if (!els.promptModal.hidden) closePrompt();
    else if (!els.menu.hidden) closeMenu();
    else if (state.query) { els.searchInput.value = ''; state.query = ''; renderAll(); }
    else if (!els.sidebar.classList.contains('open')) closeSidebar();
  }
  if (e.key === '/' && state.appActive && !['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName)) { e.preventDefault(); els.searchInput.focus(); }
});
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstallPrompt = e; if (state.appActive) els.installBar.hidden = false; });
addEventListener('appinstalled', () => { deferredInstallPrompt = null; els.installBar.hidden = true; });
els.btnInstallClose.addEventListener('click', () => { els.installBar.hidden = true; });
els.btnInstall.addEventListener('click', async () => {
  if (!deferredInstallPrompt) { els.installBar.hidden = true; return; }
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice.catch(() => null);
  deferredInstallPrompt = null; els.installBar.hidden = true;
});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./service-worker.js').catch(() => {});
(async function init() {
  if (IS_STATIC_HOST) {
    els.tokenInput.focus({ preventScroll: true });
    setupError(STATIC_CONFIG_HINT);
    return;
  }
  const saved = loadSession();
  if (!saved?.token) { els.tokenInput.focus({ preventScroll: true }); return; }
  state.token = saved.token; state.storageChatId = saved.storageChatId || null; state.storageChatTitle = saved.storageChatTitle || null;
  if (saved.bot) applyBotIdentity(saved.bot);
  try {
    const json = await backendConfig();
    if (json.ok && json.storage_chat_id) {
      state.storageChatId = json.storage_chat_id; state.storageChatTitle = json.chat_title || state.storageChatTitle;
      if (!state.bot && json.bot_username) applyBotIdentity({ username: json.bot_username, first_name: json.bot_username });
      saveSession(); enterApp(); await loadData(); return;
    }
  } catch (e) {}
  els.tokenInput.value = state.token;
  if (state.bot) { els.step1.hidden = true; els.step2.hidden = false; refreshChatsUI(); }
})();



