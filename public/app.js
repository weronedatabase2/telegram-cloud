/* Telegram Cloud — Drive-style PWA powered by a Cloudflare Worker proxy & encrypted sharing */
const $ = (id) => document.getElementById(id);
const els = {
  shareView: $('share-view'), shareViewShell: $('share-view-shell'), shareViewTitle: $('share-view-title'), btnShareHome: $('btn-share-home'),
  shareViewLoading: $('share-view-loading'), shareViewCard: $('share-view-card'),
  shareFileIcon: $('share-file-icon'), shareFileName: $('share-file-name'),
  shareFileMeta: $('share-file-meta'), shareFileBadges: $('share-file-badges'),
  shareFileActions: $('share-file-actions'),
  btnSharePreview: $('btn-share-preview'), btnShareDownload: $('btn-share-download'), btnShareSave: $('btn-share-save'),
  shareFolderWrap: $('share-folder-wrap'), shareFolderCrumb: $('share-folder-crumb'),
  btnShareFolderRefresh: $('btn-share-folder-refresh'), shareFolderList: $('share-folder-list'),
  shareViewError: $('share-view-error'), shareErrorMsg: $('share-error-msg'),
  btnShareRequest: $('btn-share-request'), btnShareCheckApproval: $('btn-share-check-approval'),
  btnShareSignin: $('btn-share-signin'), btnShareSwitch: $('btn-share-switch'), btnShareVerify: $('btn-share-verify'),
  setupView: $('setup-view'), setupShareBanner: $('setup-share-banner'), tutorialVideo: $('tutorial-video'),
  step1: $('setup-step-1'), step2: $('setup-step-2'),
  tokenInput: $('token-input'), btnToggleToken: $('btn-toggle-token'), btnValidate: $('btn-validate'),
  setupError: $('setup-error'), chatsSelect: $('chats-select'), btnSetup: $('btn-setup'),
  btnRefreshChats: $('btn-refresh-chats'), btnCancelSetup: $('btn-cancel-setup'),
  botName: $('bot-name'), botUsername: $('bot-username'), botAvatar: $('bot-avatar'),
  botTelegramLink: $('bot-telegram-link'), noChatsHelp: $('no-chats-help'),
  appView: $('app-view'), sidebar: $('sidebar'), sidebarScrim: $('sidebar-scrim'),
  btnOpenSidebar: $('btn-open-sidebar'), btnSidebarClose: $('btn-sidebar-close'),
  btnNew: $('btn-new'), navDrive: $('nav-drive'), navShared: $('nav-shared'), sharedBadge: $('shared-badge'),
  navRecent: $('nav-recent'), navChat: $('nav-chat'), chatBadge: $('chat-badge'),
  navApprovalsPending: $('nav-approvals-pending'), badgeApprovalsPending: $('badge-approvals-pending'),
  navApprovalsGiven: $('nav-approvals-given'),
  navApprovalsReceived: $('nav-approvals-received'), badgeApprovalsReceived: $('badge-approvals-received'),
  hamburgerBadge: $('hamburger-badge'), mMenuBadge: $('m-menu-badge'),
  approvalsSection: $('approvals-section'), tabApprovalsPending: $('tab-approvals-pending'),
  tabApprovalsGiven: $('tab-approvals-given'), tabApprovalsReceived: $('tab-approvals-received'),
  approvalsActions: $('approvals-actions'), approvalsList: $('approvals-list'),
  folderTree: $('folder-tree'), storageSummary: $('storage-summary'), sidebarChat: $('sidebar-chat'),
  btnLogout: $('btn-logout'), btnAccount: $('btn-account'),
  searchInput: $('search-input'), btnClearSearch: $('btn-clear-search'),
  btnTheme: $('btn-theme'),
  breadcrumb: $('breadcrumb'), btnBack: $('btn-back'), btnRefresh: $('btn-refresh'),
  layoutToggle: $('layout-toggle'), viewGridBtn: $('view-grid-btn'), viewListBtn: $('view-list-btn'),
  loading: $('loading'), content: $('content'),
  sharedSection: $('shared-section'), tabSharedInbox: $('tab-shared-inbox'), tabSharedMine: $('tab-shared-mine'),
  btnCopyHandle: $('btn-copy-handle'), btnVerifyHandle: $('btn-verify-handle'), sharedList: $('shared-list'),
  chatSection: $('chat-section'), chatHeaderAvatar: $('chat-header-avatar'), chatHeaderTitle: $('chat-header-title'),
  chatHeaderSub: $('chat-header-sub'), btnChatSync: $('btn-chat-sync'), btnChatOpenTg: $('btn-chat-open-tg'),
  chatMessages: $('chat-messages'), chatForm: $('chat-form'), chatFileInput: $('chat-file-input'),
  btnChatAttach: $('btn-chat-attach'), chatInput: $('chat-input'), btnChatSend: $('btn-chat-send'),
  foldersSection: $('folders-section'), foldersContainer: $('folders-container'),
  filesSection: $('files-section'), filesHeading: $('files-heading'), filesContainer: $('files-container'),
  emptyState: $('empty-state'), emptyTitle: $('empty-title'), emptyMsg: $('empty-msg'), btnEmptyUpload: $('btn-empty-upload'),
  uploadInput: $('upload-input'), folderInput: $('folder-input'), dragOverlay: $('drag-overlay'),
  menu: $('menu'), toast: $('toast'),
  uploadPanel: $('upload-panel'), uploadList: $('upload-list'), btnUploadClear: $('btn-upload-clear'), btnUploadClose: $('btn-upload-close'),
  promptModal: $('prompt-modal'), promptForm: $('prompt-form'), promptTitle: $('prompt-title'),
  promptLabel: $('prompt-label'), promptInput: $('prompt-input'), promptError: $('prompt-error'),
  btnPromptCancel: $('btn-prompt-cancel'), btnPromptConfirm: $('btn-prompt-confirm'),
  moveModal: $('move-modal'), moveForm: $('move-form'), moveTitle: $('move-title'), moveDesc: $('move-desc'), moveOptions: $('move-options'),
  btnMoveCancel: $('btn-move-cancel'), btnMoveConfirm: $('btn-move-confirm'),
  deleteModal: $('delete-modal'), deleteDesc: $('delete-desc'), btnDeleteCancel: $('btn-delete-cancel'), btnDeleteConfirm: $('btn-delete-confirm'),
  shareModal: $('share-modal'), shareForm: $('share-form'), shareModalTitle: $('share-modal-title'), shareModalFile: $('share-modal-file'),
  btnShareClose: $('btn-share-close'), shareUsersWrap: $('share-users-wrap'), shareUsersInput: $('share-users-input'),
  shareInviteWrap: $('share-invite-wrap'), shareNoApproval: $('share-no-approval'),
  shareExpiry: $('share-expiry'), shareModalError: $('share-modal-error'),
  shareResult: $('share-result'), shareResultUrl: $('share-result-url'), btnShareCopy: $('btn-share-copy'),
  btnShareCancel: $('btn-share-cancel'), btnShareCreate: $('btn-share-create'),
  shareExistingWrap: $('share-existing-wrap'), shareExistingList: $('share-existing-list'),
  verifyModal: $('verify-modal'), verifyLoading: $('verify-loading'), verifyReady: $('verify-ready'),
  verifyLink: $('verify-link'), verifyBotHandle: $('verify-bot-handle'), verifyCmdInput: $('verify-cmd-input'),
  verifyStatus: $('verify-status'), btnVerifyCopyCmd: $('btn-verify-copy-cmd'), btnVerifyCheck: $('btn-verify-check'), verifyError: $('verify-error'),
  btnVerifyClose: $('btn-verify-close'),
  previewModal: $('preview-modal'), previewTitle: $('preview-title'), previewToolbar: $('preview-toolbar'),
  previewDownload: $('preview-download'), btnPreviewClose: $('btn-preview-close'),
  btnPreviewPrev: $('btn-preview-prev'), btnPreviewNext: $('btn-preview-next'),
  previewLoading: $('preview-loading'), previewLoadingText: $('preview-loading-text'), previewBody: $('preview-body'),
  installBar: $('install-bar'), btnInstall: $('btn-install'), btnInstallClose: $('btn-install-close'),
  mNavDrive: $('m-nav-drive'), mNavShared: $('m-nav-shared'), mNavRecent: $('m-nav-recent'),
  mNavNew: $('m-nav-new'), mNavMenu: $('m-nav-menu'),
};

const SESSION_KEY = 'telegram-cloud-session-v1';
const VIEW_KEY = 'tg-view-mode-v2';
const THEME_KEY = 'tg-theme-pref';
const IDB_NAME = 'telegram-cloud-cache-v1';
const IDB_STORE = 'drives';

// 18 MiB chunks (defined in transfers.js): minimizes Telegram messages/GB while staying safely under 20 MB getFile limit.
const CHUNK_SIZE = window.TGTransfers?.CHUNK_SIZE || (18 * 1024 * 1024);
const PREVIEW_SOFT_MAX_BYTES = 300 * 1024 * 1024; // avoid buffering huge multi-GB files into preview RAM
const INDEX_FILE_NAME = 'telegram-cloud-index.json';
const INDEX_CAPTION_MARKER = 'Telegram Cloud index';
const INDEX_FORMAT = 'telegram-cloud-index';
const INDEX_VERSION = 1;
const TOKEN_RE = /^\d{5,16}:[A-Za-z0-9_-]{20,}$/;
const TOKEN_SEARCH_RE = /\d{5,16}:[A-Za-z0-9_-]{20,}/;

const WORKER_URL = (() => {
  try {
    const cfg = window.TG_CONFIG || {};
    const raw = typeof cfg.workerUrl === 'string' && cfg.workerUrl.trim()
      ? cfg.workerUrl.trim()
      : (typeof cfg.apiBase === 'string' ? cfg.apiBase.trim() : '');
    return raw.replace(/\/+$/, '');
  } catch (e) { return ''; }
})();
const WORKER_CONFIG_HINT = 'Worker URL is not configured. Deploy worker/worker.js on Cloudflare Workers and set workerUrl in public/config.js, then reload.';

const state = {
  token: '',
  tokenHash: '',
  bot: null,
  storageChatId: null,
  storageChatTitle: null,
  indexMessageId: null,
  indexFileId: null,
  indexUpdatedAt: null,
  files: [],
  folderRecords: [], // [{ path, created_at }]
  explicitFolders: [],
  chatMessages: [], // [{ message_id, chat_id, direction, sender, text, date, attachment }]
  chatUnread: 0,
  chatUpdateOffset: 0,
  sharedInbox: [],
  sharedMine: [],
  sharedSubTab: 'inbox',
  verifiedUsername: null,
  verificationEnabled: false,
  pendingShareId: null,
  activeShare: null,
  currentPath: '',
  mode: 'drive', // 'drive' | 'shared' | 'recent' | 'chat' | 'approvals-pending' | 'approvals-given' | 'approvals-received'
  query: '',
  view: 'grid',
  appActive: false,
};

let toastTimer = null;
let menuItems = [];
let promptAction = null;
let moveAction = null;
let moveTarget = null;
let deleteAction = null;
let shareModalFileObj = null;
let deferredInstallPrompt = null;

/* ---------------- General helpers ---------------- */
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const parentPath = (p) => { const i = p.lastIndexOf('/'); return i < 0 ? '' : p.slice(0, i); };
const baseName = (p) => { const i = p.lastIndexOf('/'); return i < 0 ? p : p.slice(i + 1); };
const joinPath = (a, b) => (a ? `${a}/${b}` : b);
const isUnder = (p, base) => !base || p === base || p.startsWith(base + '/');
const extOf = (name) => {
  const s = String(name || '').toLowerCase();
  const dot = s.lastIndexOf('.');
  return dot > 0 ? s.slice(dot + 1) : '';
};
const nowIso = () => new Date().toISOString();
const sleepMs = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function shareUrlFor(shareId) {
  const u = new URL(location.href);
  u.search = `?share=${encodeURIComponent(shareId)}`;
  u.hash = '';
  return u.toString();
}

function clearShareQueryParam() {
  try {
    const u = new URL(location.href);
    if (u.searchParams.has('share')) {
      u.searchParams.delete('share');
      history.replaceState(null, '', u.toString());
    }
  } catch (e) {}
}

function makeId() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  return `f-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

async function copyText(text, successMsg = 'Copied to clipboard') {
  try {
    await navigator.clipboard.writeText(text);
    toast(successMsg);
    return true;
  } catch (e) {
    toast('Could not copy automatically — select and copy manually.');
    return false;
  }
}

async function computeTokenHash(token) {
  if (globalThis.crypto?.subtle) {
    const data = new TextEncoder().encode(token);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  let h1 = 0xdeadbeef; let h2 = 0x41c6ce57;
  for (let i = 0; i < token.length; i++) {
    const ch = token.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

function cleanPath(raw) {
  if (raw === null || raw === undefined) return '';
  const parts = [];
  for (const rawSeg of String(raw).replace(/\\/g, '/').split('/')) {
    const seg = rawSeg.trim();
    if (seg === '' || seg === '.') continue;
    if (seg === '..') return null;
    parts.push(seg);
  }
  return parts.join('/');
}

function cleanFileName(raw) {
  if (raw === null || raw === undefined) return null;
  const base = String(raw).replace(/\\/g, '/').split('/').pop() || '';
  let out = '';
  for (let i = 0; i < base.length; i++) {
    const code = base.charCodeAt(i);
    if (code >= 32 && code !== 127) out += base[i];
  }
  out = out.trim();
  if (!out || out === '.' || out === '..' || out.length > 255) return null;
  return out;
}

function validName(name) {
  const n = String(name || '').trim();
  return Boolean(n && n.length <= 120 && !/[\\/"]/.test(n) && n !== '.' && n !== '..' && ![...n].some((c) => c.charCodeAt(0) < 32));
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
  const d = new Date(iso); if (Number.isNaN(d.getTime())) return '—';
  const now = new Date(); const start = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate());
  const days = Math.round((start(now) - start(d)) / 86400000);
  const time = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  if (days === 0) return `Today ${time}`;
  if (days === 1) return `Yesterday ${time}`;
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', ...(d.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}), hour: 'numeric', minute: '2-digit' });
}

function formatExpiry(iso) {
  if (!iso) return 'Never expires';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `Expires ${d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}`;
}

const folderSVG = (cls = 'size-9') => `<svg class="${cls} shrink-0" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5.5A1.5 1.5 0 0 1 4.5 4h4l2 2.2H19A1.5 1.5 0 0 1 20.5 7.7v9.8a1.5 1.5 0 0 1-1.5 1.5H4.5A1.5 1.5 0 0 1 3 17.5v-12Z" fill="#f9ab00"/><path d="M3 9.2h18v8.3a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5V9.2Z" fill="#fbbc04"/></svg>`;
const EXT = {
  image: ['jpg','jpeg','png','gif','webp','bmp','svg','avif','ico'],
  media: ['mp4','mov','mkv','webm','avi','mp3','wav','ogg','flac','m4a','aac','opus'],
  doc: ['pdf','doc','docx','xls','xlsx','ppt','pptx','txt','md','csv','tsv','rtf','odt','ods','odp','epub','json','html','xml','yml','yaml'],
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
  else if (['xls','xlsx','csv','tsv','ods'].includes(ext)) { color = '#188038'; label = ext === 'csv' ? 'CSV' : 'XLS'; }
  else if (['doc','docx','txt','md','rtf','odt'].includes(ext)) { color = '#1a73e8'; label = ext.length > 1 ? ext.toUpperCase().slice(0,4) : 'DOC'; }
  else if (['zip','rar','7z','tar','gz'].includes(ext)) { color = '#e37400'; label = 'ZIP'; }
  else if (['ppt','pptx','odp'].includes(ext)) { color = '#d45e00'; label = 'PPT'; }
  else if (['js','ts','py','html','css','json','sh','go','rs','java','c','cpp'].includes(ext)) { color = '#0f766e'; }
  return `<svg class="${cls} shrink-0" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 2.5h8L19 7.5v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-17a1 1 0 0 1 1-1Z" fill="${color}"/><path d="M14 2.5v5h5L14 2.5Z" fill="#ffffff" opacity=".55"/><text x="12" y="15.5" text-anchor="middle" font-size="4.4" font-weight="700" fill="#fff" font-family="Arial,sans-serif">${esc(label)}</text></svg>`;
}
function isPreviewable(file) {
  if (window.TGViewer?.isPreviewable) return window.TGViewer.isPreviewable(file);
  const mime = file.mime_type || '';
  return mime.startsWith('image/') || mime.startsWith('video/') || ['mp4','webm','mov'].includes(extOf(file.file_name || ''));
}
const ICONS = {
  upload: '<path d="M12 16V4m0 0 4 4m-4-4L8 8"/><path d="M4 20h16"/>',
  folder: '<path d="M3.5 7.5A1.5 1.5 0 0 1 5 6h4l2 2.5h8a1.5 1.5 0 0 1 1.5 1.5v7A1.5 1.5 0 0 1 19 18.5H5a1.5 1.5 0 0 1-1.5-1.5v-9.5Z"/>',
  download: '<path d="M12 4v11m0 0 4-4m-4 4-4-4"/><path d="M4 20h16"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  pencil: '<path d="m4 20 1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19l-4 1Z"/><path d="m13.5 7.5 3 3"/>',
  move: '<path d="M3.5 7.5A1.5 1.5 0 0 1 5 6h4l2 2.5h8a1.5 1.5 0 0 1 1.5 1.5v7A1.5 1.5 0 0 1 19 18.5H5a1.5 1.5 0 0 1-1.5-1.5v-9.5Z"/><path d="M12 11v5m0 0 2-2m-2 2-2-2"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  trash: '<path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2m3 0-1 13H7L6 7M10 11v6M14 11v6"/>',
  eye: '<path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6Z"/><circle cx="12" cy="12" r="3"/>',
  logout: '<path d="M15 4h3a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-3M10 8l-4 4 4 4M6 12h11"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 7.5h.01"/>',
  refresh: '<path d="M20 12a8 8 0 1 1-2.3-5.6M20 3v4h-4"/>',
  save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2Z"/><path d="M17 21v-8H7v8M7 3v5h8"/>',
};
const icon = (name, cls = 'size-5') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;

/* ---------------- Theme ---------------- */
function isDark() { return document.documentElement.classList.contains('dark'); }
function updateThemeUI() {
  const dark = isDark();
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

/* ---------------- Session & IndexedDB cache ---------------- */
function saveSession() {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({
      token: state.token,
      bot: state.bot,
      storageChatId: state.storageChatId,
      storageChatTitle: state.storageChatTitle,
    }));
  } catch (e) {}
}
function loadSession() {
  try { const r = sessionStorage.getItem(SESSION_KEY); return r ? JSON.parse(r) : null; }
  catch (e) { return null; }
}
function clearSession() {
  try { sessionStorage.removeItem(SESSION_KEY); } catch (e) {}
}

let idbPromise = null;
function openCacheDb() {
  if (idbPromise) return idbPromise;
  if (!('indexedDB' in globalThis)) return Promise.resolve(null);
  idbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE, { keyPath: 'tokenHash' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch (e) { resolve(null); }
  });
  return idbPromise;
}

async function readDriveCache(hash) {
  if (!hash) return null;
  const db = await openCacheDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(hash);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    } catch (e) { resolve(null); }
  });
}

async function writeDriveCache() {
  if (!state.tokenHash) return;
  const db = await openCacheDb();
  if (!db) return;
  const record = {
    tokenHash: state.tokenHash,
    botUsername: state.bot?.username || null,
    storageChatId: state.storageChatId ? String(state.storageChatId) : '',
    storageChatTitle: state.storageChatTitle || null,
    indexMessageId: state.indexMessageId ? String(state.indexMessageId) : null,
    indexFileId: state.indexFileId || null,
    indexUpdatedAt: state.indexUpdatedAt || null,
    files: state.files,
    folders: state.folderRecords,
    chatMessages: state.chatMessages,
  };
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(record);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch (e) { resolve(false); }
  });
}

function setFolderRecords(records) {
  const seen = new Set();
  const clean = [];
  for (const item of records || []) {
    const p = cleanPath(typeof item === 'string' ? item : item?.path);
    if (!p || seen.has(p)) continue;
    seen.add(p);
    const id = (typeof item === 'object' && item?.id) ? String(item.id) : makeId();
    clean.push({ id, path: p, created_at: (typeof item === 'object' && item?.created_at) || nowIso() });
  }
  clean.sort((a, b) => a.path.localeCompare(b.path));
  state.folderRecords = clean;
  state.explicitFolders = clean.map((f) => f.path);
}

function ensureFolderLocal(path) {
  const p = cleanPath(path);
  if (!p) return null;
  let rec = state.folderRecords.find((f) => f.path === p);
  if (!rec) {
    rec = { id: makeId(), path: p, created_at: nowIso() };
    state.folderRecords.push(rec);
    state.folderRecords.sort((a, b) => a.path.localeCompare(b.path));
    state.explicitFolders = state.folderRecords.map((f) => f.path);
  }
  return rec;
}

/* ---------------- Telegram & Share API over Cloudflare Worker ---------------- */
function friendlyTelegramError(status, description, token) {
  const desc = String(description || '').toLowerCase();
  if (status === 401 || status === 404 || desc.includes('unauthorized') || desc.includes('not found')) {
    return 'Invalid bot token. Telegram rejected it — make sure you copied the full, current token from @BotFather (/mybots shows it; revoked tokens stop working).';
  }
  if (status === 429 || desc.includes('too many')) {
    return 'Telegram rate limit reached. Wait a moment and try again.';
  }
  if (description) {
    const safe = token ? String(description).split(token).join('***') : String(description);
    return `Telegram error: ${safe}`;
  }
  return 'Could not reach Telegram via the Worker. Check your connection and workerUrl in public/config.js.';
}

async function workerJson(path, { method = 'GET', jsonBody = null, includeToken = true } = {}) {
  if (!WORKER_URL) return { ok: false, error: WORKER_CONFIG_HINT };
  const headers = {};
  if (includeToken && state.token) headers['X-Bot-Token'] = state.token;
  const init = { method, headers, cache: 'no-store' };
  if (jsonBody !== null) {
    headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(jsonBody);
  }
  let res;
  try {
    res = await fetch(`${WORKER_URL}${path}`, init);
  } catch (e) {
    return { ok: false, status: 0, error: 'Could not reach the Worker. Check your connection and try again.' };
  }
  let payload = {};
  try { payload = await res.json(); } catch (e) {}
  return { ...payload, ok: Boolean(res.ok && payload.ok), status: res.status };
}

async function tgCall(method, { params = null, jsonBody = null, tokenOverride = null, maxAttempts = 4 } = {}) {
  if (!WORKER_URL) return { ok: false, error: WORKER_CONFIG_HINT };
  const token = tokenOverride !== null ? tokenOverride : state.token;
  let url = `${WORKER_URL}/bot/${encodeURIComponent(method)}`;
  const usePost = jsonBody !== null;
  if (params && !usePost) {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null) qs.set(k, String(v));
    }
    const q = qs.toString();
    if (q) url += `?${q}`;
  }

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    let res;
    try {
      const headers = { 'X-Bot-Token': token };
      const init = { method: usePost ? 'POST' : 'GET', headers, cache: 'no-store' };
      if (usePost) {
        headers['Content-Type'] = 'application/json';
        init.body = JSON.stringify(jsonBody);
      }
      res = await fetch(url, init);
    } catch (e) {
      if (attempt < maxAttempts - 1) {
        await sleepMs(1000 * Math.pow(2, attempt));
        continue;
      }
      return { ok: false, error: friendlyTelegramError(0, null, token) };
    }

    let payload = {};
    try { payload = await res.json(); } catch (e) {}
    if (res.ok && payload && payload.ok) return payload;

    const retryAfter = extractTgRetryAfter(res.status, payload);
    if (retryAfter > 0 && attempt < maxAttempts - 1) {
      await sleepMs(retryAfter * 1000);
      continue;
    }
    if (res.status >= 500 && attempt < maxAttempts - 1) {
      await sleepMs(1000 * Math.pow(2, attempt));
      continue;
    }
    return {
      ok: false,
      status: res.status,
      error: payload?.error || friendlyTelegramError(res.status, payload?.description, token),
    };
  }
  return { ok: false, error: friendlyTelegramError(429, null, token) };
}

function extractTgRetryAfter(status, payload) {
  const desc = String(payload?.description || payload?.error || '');
  const paramRetry = Number(payload?.parameters?.retry_after);
  const match = desc.match(/retry[\s_]+after[\s:]+(\d+)/i) || desc.match(/flood_wait_(\d+)/i);
  const fromText = match ? Number(match[1]) : 0;
  const isRate =
    status === 429 ||
    payload?.error_code === 429 ||
    (Number.isFinite(paramRetry) && paramRetry > 0) ||
    /too\s+many\s+requests|flood_wait|retry[\s_]+after/i.test(desc);
  if (!isRate) return 0;
  const secs = (Number.isFinite(paramRetry) && paramRetry > 0)
    ? paramRetry
    : (Number.isFinite(fromText) && fromText > 0 ? fromText : 3);
  return Math.min(Math.max(Math.ceil(secs) + 1, 2), 65);
}

function xhrSendDocument(formData, token, onProgress) {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${WORKER_URL}/bot/sendDocument`);
    xhr.setRequestHeader('X-Bot-Token', token);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) onProgress(e.loaded, e.total);
    };
    xhr.onload = () => {
      let payload = {};
      try { payload = JSON.parse(xhr.responseText); } catch (e) {}
      resolve({ status: xhr.status, payload });
    };
    xhr.onerror = () => resolve({ status: 0, payload: {} });
    xhr.ontimeout = () => resolve({ status: 0, payload: {} });
    xhr.send(formData);
  });
}

async function tgUploadDocument({ chatId, blob, fileName, caption, onProgress = null, tokenOverride = null, maxAttempts = 4 }) {
  if (!WORKER_URL) return { ok: false, error: WORKER_CONFIG_HINT };
  const token = tokenOverride !== null ? tokenOverride : state.token;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const fd = new FormData();
    fd.append('chat_id', String(chatId));
    fd.append('disable_content_type_detection', 'true');
    if (caption) fd.append('caption', caption);
    fd.append('document', blob, fileName);

    const { status, payload } = await xhrSendDocument(fd, token, onProgress);
    if (status >= 200 && status < 300 && payload && payload.ok) return payload;
    const retryAfter = extractTgRetryAfter(status, payload);
    if (retryAfter > 0 && attempt < maxAttempts - 1) {
      await sleepMs(retryAfter * 1000);
      continue;
    }
    if ((status === 0 || status >= 500) && attempt < maxAttempts - 1) {
      await sleepMs(1000 * Math.pow(2, attempt));
      continue;
    }
    return {
      ok: false,
      status,
      error: payload?.error || friendlyTelegramError(status, payload?.description, token),
    };
  }
  return { ok: false, error: friendlyTelegramError(429, null, token) };
}

async function fetchBinaryWithRetry(url, headers = {}, maxAttempts = 4) {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    let res;
    try {
      res = await fetch(url, { method: 'GET', headers });
    } catch (e) {
      if (attempt < maxAttempts - 1) {
        await sleepMs(1000 * Math.pow(2, attempt));
        continue;
      }
      return { ok: false, error: 'Network problem while downloading.' };
    }
    if (res.ok) {
      try {
        return { ok: true, buffer: await res.arrayBuffer() };
      } catch (e) {
        if (attempt < maxAttempts - 1) {
          await sleepMs(1000 * Math.pow(2, attempt));
          continue;
        }
        return { ok: false, error: 'Download stream interrupted. Please try again.' };
      }
    }
    if ((res.status === 429 || res.status >= 500) && attempt < maxAttempts - 1) {
      await sleepMs(1000 * Math.pow(2, attempt));
      continue;
    }
    let errMsg = 'Could not download file.';
    try { const j = await res.json(); if (j?.error) errMsg = j.error; } catch (e) {}
    return { ok: false, status: res.status, error: errMsg };
  }
  return { ok: false, error: 'Could not download file.' };
}

async function tgDownloadBytes(tgFileId) {
  return fetchBinaryWithRetry(
    `${WORKER_URL}/tg/download?file_id=${encodeURIComponent(tgFileId)}`,
    { 'X-Bot-Token': state.token }
  );
}

/* ---------------- Pinned Telegram Index (metadata sync & restore) ---------------- */
function normalizeIndexPayload(payload, fallbackChatId) {
  const rawFiles = Array.isArray(payload.files) ? payload.files : [];
  const rawFolders = Array.isArray(payload.folders) ? payload.folders : [];

  const files = [];
  const seenIds = new Set();
  for (const item of rawFiles) {
    if (!item || typeof item !== 'object') continue;
    const id = String(item.id || '').trim();
    const fileName = cleanFileName(item.file_name);
    const folderPath = cleanPath(item.folder_path || '');
    if (!id || !fileName || folderPath === null || seenIds.has(id)) continue;
    seenIds.add(id);

    let manifest = Array.isArray(item.chunk_manifest)
      ? item.chunk_manifest
          .filter((m) => m && typeof m === 'object' && m.telegram_file_id)
          .map((m) => ({
            chunk_index: Number(m.chunk_index) || 0,
            telegram_file_id: String(m.telegram_file_id),
            telegram_message_id: Number(m.telegram_message_id) || 0,
            chunk_size: Number(m.chunk_size) || 0,
          }))
          .sort((a, b) => a.chunk_index - b.chunk_index)
      : null;
    if (manifest && !manifest.length) manifest = null;

    const rawRef = item.shared_ref;
    const sharedRef = rawRef && typeof rawRef === 'object' && rawRef.share_id
      ? {
          share_id: String(rawRef.share_id).trim(),
          item_id: rawRef.item_id ? String(rawRef.item_id).trim() : '',
          owner_username: String(rawRef.owner_username || ''),
          access: String(rawRef.access || 'anyone'),
        }
      : null;

    files.push({
      id,
      file_name: fileName,
      folder_path: folderPath,
      file_id: String(item.file_id || ''),
      file_size: Number(item.file_size) || 0,
      mime_type: String(item.mime_type || 'application/octet-stream'),
      message_id: Number(item.message_id) || 0,
      chat_id: String(item.chat_id || payload.storage_chat_id || fallbackChatId || ''),
      uploaded_at: String(item.uploaded_at || nowIso()),
      chunk_count: manifest ? manifest.length : (Number(item.chunk_count) || 0),
      chunk_manifest: manifest,
      shared_ref: sharedRef,
    });
  }

  const folders = [];
  const seenPaths = new Set();
  for (const item of rawFolders) {
    const p = cleanPath(typeof item === 'object' && item !== null ? item.path : item);
    if (!p || seenPaths.has(p)) continue;
    seenPaths.add(p);
    folders.push({
      id: (typeof item === 'object' && item?.id) ? String(item.id) : makeId(),
      path: p,
      created_at: String((typeof item === 'object' && item?.created_at) || nowIso()),
    });
  }
  folders.sort((a, b) => a.path.localeCompare(b.path));
  const rawChat = Array.isArray(payload.chat_messages) ? payload.chat_messages : [];
  const chatMessages = normalizeChatMessages(rawChat, payload.storage_chat_id || fallbackChatId || '');
  return { files, folders, chatMessages };
}

const CHAT_MAX_MESSAGES = 500;
function normalizeChatMessages(rawList, fallbackChatId = '') {
  const byId = new Map();
  for (const item of rawList || []) {
    if (!item || typeof item !== 'object') continue;
    const mid = Number(item.message_id);
    if (!Number.isInteger(mid) || mid <= 0) continue;
    const att = item.attachment && typeof item.attachment === 'object' && item.attachment.file_id
      ? {
          kind: String(item.attachment.kind || 'document'),
          file_id: String(item.attachment.file_id),
          file_name: String(item.attachment.file_name || 'attachment'),
          file_size: Number(item.attachment.file_size) || 0,
          mime_type: String(item.attachment.mime_type || 'application/octet-stream'),
        }
      : null;
    byId.set(mid, {
      message_id: mid,
      chat_id: String(item.chat_id || fallbackChatId || ''),
      direction: item.direction === 'out' ? 'out' : 'in',
      sender: String(item.sender || (item.direction === 'out' ? 'Bot' : 'You')),
      text: String(item.text || ''),
      date: Number(item.date) || Date.now(),
      attachment: att,
    });
  }
  return [...byId.values()]
    .sort((a, b) => (a.date - b.date) || (a.message_id - b.message_id))
    .slice(-CHAT_MAX_MESSAGES);
}

function buildIndexPayload() {
  const files = [...state.files]
    .sort((a, b) => String(a.uploaded_at || '').localeCompare(String(b.uploaded_at || '')))
    .map((f) => ({
      id: f.id,
      file_name: f.file_name,
      folder_path: f.folder_path || '',
      file_id: f.file_id || '',
      file_size: Number(f.file_size) || 0,
      mime_type: f.mime_type || 'application/octet-stream',
      message_id: Number(f.message_id) || 0,
      chat_id: String(f.chat_id || state.storageChatId || ''),
      uploaded_at: f.uploaded_at || '',
      chunk_count: Number(f.chunk_count) || 0,
      chunk_manifest: Array.isArray(f.chunk_manifest) && f.chunk_manifest.length ? f.chunk_manifest : null,
      shared_ref: f.shared_ref?.share_id ? {
        share_id: String(f.shared_ref.share_id),
        item_id: f.shared_ref.item_id ? String(f.shared_ref.item_id) : '',
        owner_username: String(f.shared_ref.owner_username || ''),
        access: String(f.shared_ref.access || 'anyone'),
      } : null,
    }));

  return {
    format: INDEX_FORMAT,
    version: INDEX_VERSION,
    bot_username: state.bot?.username || null,
    chat_title: state.storageChatTitle || null,
    storage_chat_id: String(state.storageChatId || ''),
    updated_at: nowIso(),
    files,
    folders: state.folderRecords.map((f) => ({ id: f.id || makeId(), path: f.path, created_at: f.created_at || '' })),
    chat_messages: state.chatMessages.slice(-CHAT_MAX_MESSAGES),
  };
}

let syncInFlight = null;
let syncPending = false;

async function syncIndexNow() {
  const targetChat = String(state.storageChatId || '').trim();
  if (!targetChat || !state.token) return { ok: false, error: 'No storage chat selected.' };

  const payload = buildIndexPayload();
  const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
  const sent = await tgUploadDocument({
    chatId: targetChat,
    blob,
    fileName: INDEX_FILE_NAME,
    caption: INDEX_CAPTION_MARKER,
  });
  if (!sent.ok) return { ok: false, error: sent.error || 'Could not publish index to Telegram.' };

  const messageId = sent.result?.message_id;
  const fileId = sent.result?.document?.file_id;
  if (!messageId || !fileId) return { ok: false, error: 'Telegram returned an incomplete index message.' };

  const pin = await tgCall('pinChatMessage', {
    jsonBody: { chat_id: targetChat, message_id: messageId, disable_notification: true },
  });
  if (!pin.ok) {
    tgCall('deleteMessage', { jsonBody: { chat_id: targetChat, message_id: messageId }, maxAttempts: 1 }).catch(() => {});
    return { ok: false, error: pin.error || 'Could not pin the index message in this chat.' };
  }

  const oldMessageId = state.indexMessageId;
  state.indexMessageId = String(messageId);
  state.indexFileId = String(fileId);
  state.indexUpdatedAt = payload.updated_at;
  await writeDriveCache();

  if (oldMessageId && String(oldMessageId) !== String(messageId)) {
    tgCall('deleteMessage', {
      jsonBody: { chat_id: targetChat, message_id: Number(oldMessageId) || oldMessageId },
      maxAttempts: 1,
    }).catch(() => {});
  }
  return { ok: true, message_id: messageId, file_id: fileId, updated_at: payload.updated_at };
}

function syncIndex() {
  if (syncInFlight) { syncPending = true; return syncInFlight; }
  syncInFlight = (async () => {
    let lastRes = { ok: true };
    do { syncPending = false; lastRes = await syncIndexNow(); } while (syncPending);
    return lastRes;
  })().finally(() => { syncInFlight = null; });
  return syncInFlight;
}

async function syncIndexBestEffort() {
  await writeDriveCache();
  try {
    const res = await syncIndex();
    if (!res.ok) toast(`Saved locally, but Telegram index pin failed: ${res.error}`, 6000);
    return res;
  } catch (e) {
    return { ok: false, error: 'Index sync failed.' };
  }
}

function extractPinnedIndexDoc(chatInfo) {
  const pinned = chatInfo?.pinned_message || null;
  const doc = pinned?.document || null;
  const caption = pinned?.caption || '';
  if (!doc?.file_id || (doc.file_name !== INDEX_FILE_NAME && caption !== INDEX_CAPTION_MARKER)) return null;
  return { messageId: pinned.message_id ? String(pinned.message_id) : null, fileId: String(doc.file_id) };
}

async function fetchPinnedIndex(chatId) {
  const chat = await tgCall('getChat', { params: { chat_id: String(chatId) } });
  if (!chat.ok) return { ok: false, error: chat.error || 'Could not access chat.' };
  const chatInfo = chat.result || {};
  const pinned = extractPinnedIndexDoc(chatInfo);
  if (!pinned) {
    return {
      ok: false, not_found: true, chatInfo,
      error: 'No Telegram Cloud index is pinned in this chat yet. Upload a file first, or make sure the bot can pin messages in this chat.',
    };
  }
  const dl = await tgDownloadBytes(pinned.fileId);
  if (!dl.ok) return { ok: false, error: dl.error || 'Could not download the pinned index from Telegram.' };
  let payload;
  try { payload = JSON.parse(new TextDecoder().decode(dl.buffer)); }
  catch (e) { return { ok: false, error: 'The pinned index on Telegram is not valid JSON.' }; }
  if (!payload || typeof payload !== 'object' || payload.format !== INDEX_FORMAT) {
    return { ok: false, error: 'The pinned message is not a Telegram Cloud index.' };
  }
  const version = parseInt(payload.version, 10) || 0;
  if (version < 1 || version > INDEX_VERSION) return { ok: false, error: 'The pinned index has an unsupported version.' };
  const idxChat = String(payload.storage_chat_id || '').trim();
  if (idxChat && idxChat !== String(chatId)) return { ok: false, error: 'The pinned index belongs to a different chat.' };
  return { ok: true, index: payload, chatInfo, pinnedMessageId: pinned.messageId, tgFileId: pinned.fileId };
}

async function restoreFromTelegram(chatId) {
  const found = await fetchPinnedIndex(chatId);
  if (!found.ok) return found;

  const { files, folders, chatMessages } = normalizeIndexPayload(found.index, chatId);
  const chatTitle = found.index.chat_title || found.chatInfo?.title || found.chatInfo?.first_name || state.storageChatTitle;

  state.files = files;
  setFolderRecords(folders);
  if (chatMessages.length) {
    state.chatMessages = normalizeChatMessages([...state.chatMessages, ...chatMessages], chatId);
  }
  state.storageChatId = String(chatId);
  state.storageChatTitle = chatTitle || state.storageChatTitle;
  state.indexMessageId = found.pinnedMessageId;
  state.indexFileId = found.tgFileId;
  state.indexUpdatedAt = found.index.updated_at || nowIso();

  saveSession();
  await writeDriveCache();
  return {
    ok: true,
    restored: { files: files.length, folders: folders.length, updated_at: state.indexUpdatedAt },
    chat_title: state.storageChatTitle,
  };
}

let autoVerifyAttempted = false;

async function tryAutoVerifyUsername() {
  if (!state.token || !state.storageChatId || !WORKER_URL) return false;
  if (state.verifiedUsername) return true;
  autoVerifyAttempted = true;
  try {
    const res = await workerJson('/verify/auto', {
      method: 'POST',
      jsonBody: { chat_id: state.storageChatId },
    });
    if (res.ok && res.verified && res.username) {
      state.verifiedUsername = res.username;
      updateHandleUI();
      return true;
    }
  } catch (e) {}
  return false;
}

/* ---------------- Sharing & Handle Verification API helpers ---------------- */
async function fetchSharedLists() {
  if (!state.token || !WORKER_URL) return;
  const [inboxRes, mineRes, meRes] = await Promise.all([
    workerJson('/shares/inbox'),
    workerJson('/shares/mine'),
    workerJson('/verify/me'),
  ]);
  if (inboxRes.ok && Array.isArray(inboxRes.shares)) state.sharedInbox = inboxRes.shares;
  if (mineRes.ok && Array.isArray(mineRes.shares)) state.sharedMine = mineRes.shares;
  if (meRes.ok) {
    state.verificationEnabled = Boolean(meRes.verification_enabled);
    state.verifiedUsername = meRes.verified ? (meRes.username || null) : null;
  }
  // Automatically verify personal @username from the user's private storage chat if not yet linked.
  if (!state.verifiedUsername && state.storageChatId && !autoVerifyAttempted) {
    const linked = await tryAutoVerifyUsername();
    if (linked) {
      const refreshedInbox = await workerJson('/shares/inbox');
      if (refreshedInbox.ok && Array.isArray(refreshedInbox.shares)) state.sharedInbox = refreshedInbox.shares;
    }
  }
  updateSharedBadge();
  updateHandleUI();
}

function updateHandleUI() {
  if (state.verifiedUsername) {
    els.btnCopyHandle.textContent = `Your handle: @${state.verifiedUsername} ✓`;
    els.btnCopyHandle.hidden = false;
    els.btnVerifyHandle.hidden = true;
  } else if (state.bot?.username) {
    els.btnCopyHandle.textContent = `Bot handle: @${state.bot.username}`;
    els.btnCopyHandle.hidden = false;
    els.btnVerifyHandle.hidden = !state.verificationEnabled;
  } else {
    els.btnCopyHandle.hidden = true;
    els.btnVerifyHandle.hidden = !state.verificationEnabled;
  }
}

let verifyPollTimer = null;
let verifyFocusCleanup = null;
let activeVerifyCommand = '';
let activeVerifyChecker = null;
function stopVerifyPolling() {
  if (verifyPollTimer) { clearInterval(verifyPollTimer); verifyPollTimer = null; }
  if (verifyFocusCleanup) { verifyFocusCleanup(); verifyFocusCleanup = null; }
  activeVerifyChecker = null;
}
function closeVerifyModal() {
  stopVerifyPolling();
  activeVerifyCommand = '';
  hideModal(els.verifyModal);
}
els.btnVerifyClose.addEventListener('click', closeVerifyModal);
els.verifyModal.addEventListener('click', (e) => { if (e.target === els.verifyModal) closeVerifyModal(); });
els.btnVerifyCopyCmd?.addEventListener('click', () => {
  if (activeVerifyCommand) copyText(activeVerifyCommand, 'Copied! Paste & send it in the verifier bot chat.');
});
els.btnVerifyCheck?.addEventListener('click', () => {
  if (activeVerifyChecker) activeVerifyChecker(true);
});

async function openVerifyModal({ onVerified = null } = {}) {
  stopVerifyPolling();
  activeVerifyCommand = '';
  els.verifyLoading.hidden = false;
  els.verifyReady.hidden = true;
  els.verifyError.hidden = true;
  els.verifyStatus.textContent = 'Waiting for confirmation from Telegram…';
  showModal(els.verifyModal);

  const res = await workerJson('/verify/start', { method: 'POST' });
  els.verifyLoading.hidden = true;
  if (!res.ok || !res.deep_link || !res.nonce) {
    els.verifyError.textContent = res.error || 'Could not start verification.';
    els.verifyError.hidden = false;
    return;
  }

  els.verifyLink.href = res.deep_link;
  activeVerifyCommand = `/start ${res.nonce}`;
  if (els.verifyBotHandle) els.verifyBotHandle.textContent = res.verify_bot_username ? `@${res.verify_bot_username}` : 'the verifier bot';
  if (els.verifyCmdInput) els.verifyCmdInput.value = activeVerifyCommand;
  els.verifyReady.hidden = false;

  const nonce = res.nonce;
  const startedAt = Date.now();
  let checking = false;

  const checkStatus = async (manual = false) => {
    if (checking) return;
    if (els.verifyModal.hidden || Date.now() - startedAt > 10 * 60 * 1000) {
      stopVerifyPolling();
      return;
    }
    checking = true;
    if (manual) els.verifyStatus.textContent = 'Checking…';
    try {
      const st = await workerJson(`/verify/status?nonce=${encodeURIComponent(nonce)}`);
      if (!st.ok) return;
      if (st.status === 'verified' && st.username) {
        stopVerifyPolling();
        state.verifiedUsername = st.username;
        updateHandleUI();
        closeVerifyModal();
        toast(`Verified as @${st.username}!`);
        await fetchSharedLists();
        if (state.mode === 'shared') renderSharedView();
        if (onVerified) onVerified(st.username);
      } else if (st.status === 'error') {
        stopVerifyPolling();
        els.verifyError.textContent = st.error || 'Verification failed.';
        els.verifyError.hidden = false;
      } else if (st.status === 'expired') {
        stopVerifyPolling();
        els.verifyError.textContent = 'Verification link expired. Close and try again.';
        els.verifyError.hidden = false;
      } else if (manual) {
        els.verifyStatus.textContent = 'Still waiting — make sure you sent the command to the bot.';
      }
    } finally {
      checking = false;
    }
  };

  activeVerifyChecker = checkStatus;
  verifyPollTimer = setInterval(() => checkStatus(false), 2000);
  const onReturn = () => {
    if (document.visibilityState === 'visible') checkStatus(false);
  };
  const onFocus = () => checkStatus(false);
  document.addEventListener('visibilitychange', onReturn);
  window.addEventListener('focus', onFocus);
  verifyFocusCleanup = () => {
    document.removeEventListener('visibilitychange', onReturn);
    window.removeEventListener('focus', onFocus);
  };
}

async function unlinkVerifiedHandle() {
  autoVerifyAttempted = true;
  const res = await workerJson('/verify/me', { method: 'DELETE' });
  if (res.ok) {
    state.verifiedUsername = null;
    updateHandleUI();
    await fetchSharedLists();
    if (state.mode === 'shared') renderSharedView();
    toast('Personal @username unlinked');
  } else {
    toast(res.error || 'Could not unlink handle.');
  }
}

els.btnVerifyHandle.addEventListener('click', () => openVerifyModal());

let newApprovalKeysOnVisit = new Set();

function approvalSeenStorageKey() {
  return `tg-seen-approvals-${state.tokenHash || 'default'}`;
}
function approvalSeenId(share) {
  return `${share.id}:${share.approved_at || share.created_at || ''}`;
}
function readSeenApprovals() {
  try {
    const raw = localStorage.getItem(approvalSeenStorageKey());
    const arr = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(arr) ? arr : []);
  } catch (e) {
    return new Set();
  }
}
function writeSeenApprovals(set) {
  try {
    localStorage.setItem(approvalSeenStorageKey(), JSON.stringify([...set].slice(-500)));
  } catch (e) {}
}
function getReceivedApprovals() {
  return state.sharedInbox
    .filter((s) => s.access === 'invite')
    .sort((a, b) => String(b.approved_at || b.created_at || '').localeCompare(String(a.approved_at || a.created_at || '')));
}
function countNewReceivedApprovals() {
  const seen = readSeenApprovals();
  return getReceivedApprovals().filter((s) => !seen.has(approvalSeenId(s))).length;
}
function markReceivedApprovalsSeen() {
  const received = getReceivedApprovals();
  const seen = readSeenApprovals();
  const newlySeen = new Set();
  for (const s of received) {
    const key = approvalSeenId(s);
    if (!seen.has(key)) {
      newlySeen.add(key);
      seen.add(key);
    }
  }
  if (newlySeen.size) {
    newApprovalKeysOnVisit = newlySeen;
    writeSeenApprovals(seen);
  }
  updateSharedBadge();
}

function countPendingShareApprovals() {
  return state.sharedMine.reduce((sum, s) => sum + (Array.isArray(s.pending_requests) ? s.pending_requests.length : 0), 0);
}

function setBadge(el, count) {
  if (!el) return;
  el.textContent = count > 99 ? '99+' : String(count);
  el.hidden = count <= 0;
}

function updateSharedBadge() {
  const pending = countPendingShareApprovals();
  const newReceived = countNewReceivedApprovals();
  const totalMenuAlerts = pending + newReceived;
  const sharedTotal = state.sharedInbox.length + pending;

  setBadge(els.sharedBadge, sharedTotal);
  setBadge(els.badgeApprovalsPending, pending);
  setBadge(els.badgeApprovalsReceived, newReceived);
  setBadge(els.hamburgerBadge, totalMenuAlerts);
  setBadge(els.mMenuBadge, totalMenuAlerts);

  if (els.tabSharedMine) {
    els.tabSharedMine.textContent = pending > 0 ? `Shared by me (${pending})` : 'Shared by me';
  }
  if (els.tabApprovalsPending) {
    els.tabApprovalsPending.textContent = pending > 0 ? `Pending (${pending})` : 'Pending';
  }
  if (els.tabApprovalsReceived) {
    els.tabApprovalsReceived.textContent = newReceived > 0 ? `Received (${newReceived} new)` : 'Received';
  }
}

function shareFileChunkUrls(share, itemId = '') {
  const meta = share.meta || {};
  const chunkCount = Number(meta.chunk_count) || 0;
  const baseUrl = `${WORKER_URL}/share/${encodeURIComponent(share.id)}/file`;
  const itemPart = itemId ? `item=${encodeURIComponent(itemId)}` : '';
  if (chunkCount > 0) {
    return Array.from({ length: chunkCount }, (_, i) => {
      const qs = [itemPart, `part=${i}`].filter(Boolean).join('&');
      return `${baseUrl}?${qs}`;
    });
  }
  return [itemPart ? `${baseUrl}?${itemPart}` : baseUrl];
}

async function fetchSharedFileBlob(share, { itemId = '', onProgress = null, signal = null } = {}) {
  const meta = share.meta || {};
  const headers = state.token ? { 'X-Bot-Token': state.token } : {};
  const urls = shareFileChunkUrls(share, itemId || share.item_id || '');

  const { blob } = await window.TGTransfers.runParallelDownload({
    urls,
    headers,
    totalBytes: Number(meta.file_size) || 0,
    mimeType: meta.mime_type || 'application/octet-stream',
    fileName: meta.file_name || 'shared-file',
    signal,
    onProgress,
  });
  return blob;
}

async function downloadSharedFile(share, itemId = '') {
  const meta = share.meta || {};
  const fileName = meta.file_name || 'shared-file';
  const fileSize = Number(meta.file_size) || 0;
  const chunkCount = Number(meta.chunk_count) || 0;

  // Acquire disk save handle synchronously within the click gesture for large files.
  const save = await window.TGTransfers.acquireSaveHandle(fileName, fileSize, chunkCount);
  if (save.mode === 'cancelled') return;

  const headers = state.token ? { 'X-Bot-Token': state.token } : {};
  const urls = shareFileChunkUrls(share, itemId || share.item_id || '');

  const row = createTransferRow({
    kind: 'download',
    name: fileName,
    totalBytes: fileSize,
    pausable: false,
  });

  try {
    const res = await window.TGTransfers.runParallelDownload({
      urls,
      headers,
      totalBytes: fileSize,
      mimeType: meta.mime_type || 'application/octet-stream',
      fileName,
      saveHandle: save.handle,
      signal: row.controller.signal,
      onProgress: (p) => row.update(p),
    });
    if (!res.streamedToDisk && res.blob) {
      triggerBlobDownload(res.blob, fileName);
    }
    row.finish(true, res.streamedToDisk ? 'Saved to disk' : 'Done');
  } catch (e) {
    if (e?.name === 'AbortError') {
      row.finish(false, 'Cancelled');
    } else {
      row.finish(false, e.message || 'Download failed');
      toast(e.message || 'Could not download shared file.', 6000);
    }
  }
}

function isLinkedShareFile(file) {
  return Boolean(file?.shared_ref?.share_id);
}

// Instant Save to My Drive: links the shared file directly into your Drive index with zero re-uploading.
async function saveSharedToMyDrive(share, triggerBtn = null, itemId = '') {
  if (!state.token || !state.storageChatId) {
    toast('Sign in and select a storage chat first to save to My Drive.');
    return false;
  }
  const meta = share.meta || {};
  const resolvedItemId = String(itemId || share.item_id || '').trim();
  const fileName = cleanFileName(meta.file_name) || 'shared-file';
  const mimeType = meta.mime_type || 'application/octet-stream';
  const fileSize = Number(meta.file_size) || 0;
  const chunkCount = Number(meta.chunk_count) || 0;

  const existing = state.files.find((f) =>
    f.shared_ref?.share_id === share.id && String(f.shared_ref?.item_id || '') === resolvedItemId
  );
  if (existing) {
    toast(`“${existing.file_name}” is already in My Drive`);
    return true;
  }

  setBusy(triggerBtn, true, 'Saving…');
  try {
    state.files.unshift({
      id: makeId(),
      file_name: fileName,
      folder_path: '',
      file_id: '',
      file_size: fileSize,
      mime_type: mimeType,
      message_id: 0,
      chat_id: String(state.storageChatId),
      uploaded_at: nowIso(),
      chunk_count: chunkCount,
      chunk_manifest: null,
      shared_ref: {
        share_id: String(share.id),
        item_id: resolvedItemId,
        owner_username: String(share.owner_username || ''),
        access: String(share.access || 'anyone'),
      },
    });
    await syncIndexBestEffort();
    renderAll();
    toast(`Saved “${fileName}” to My Drive (instant link)`);
    return true;
  } catch (e) {
    toast(e.message || 'Could not save to My Drive.', 6000);
    return false;
  } finally {
    setBusy(triggerBtn, false);
  }
}

// Optional full copy into the user's own Telegram bot chat so the file survives even if the owner deletes/revokes it.
async function materializeLinkedFile(file) {
  if (!isLinkedShareFile(file)) return false;
  if (!state.token || !state.storageChatId) {
    toast('Sign in and select a storage chat first.');
    return false;
  }
  const fileName = cleanFileName(file.file_name) || 'shared-file';
  const fileSize = Number(file.file_size) || 0;
  const chunkCount = Number(file.chunk_count) || 0;
  const share = {
    id: file.shared_ref.share_id,
    item_id: file.shared_ref.item_id || '',
    access: file.shared_ref.access || 'anyone',
    meta: {
      file_name: fileName,
      file_size: fileSize,
      mime_type: file.mime_type || 'application/octet-stream',
      chunk_count: chunkCount,
    },
  };

  const row = createTransferRow({
    kind: 'copy',
    name: fileName,
    totalBytes: fileSize,
    pausable: chunkCount > 1,
  });

  try {
    const result = await window.TGTransfers.runPipelinedShareCopy({
      workerUrl: WORKER_URL,
      token: state.token,
      chatId: state.storageChatId,
      share,
      fileName,
      controller: row.controller,
      onDeleteMessage: (msgId) => {
        tgCall('deleteMessage', { jsonBody: { chat_id: state.storageChatId, message_id: msgId }, maxAttempts: 1 }).catch(() => {});
      },
    });
    const target = state.files.find((f) => f.id === file.id);
    if (target) {
      target.file_id = result.file_id;
      target.file_size = result.file_size || fileSize;
      target.message_id = result.message_id;
      target.chat_id = String(state.storageChatId);
      target.chunk_count = result.chunk_count;
      target.chunk_manifest = result.chunk_manifest;
      target.shared_ref = null;
    }
    await syncIndexBestEffort();
    renderAll();
    row.finish(true, 'Own copy saved');
    toast(`Saved independent copy of “${fileName}” to your Telegram`);
    return true;
  } catch (e) {
    if (e?.name === 'AbortError') {
      row.finish(false, 'Cancelled');
    } else {
      row.finish(false, e.message || 'Copy failed');
      toast(e.message || 'Could not copy file (original share may have been revoked).', 6000);
    }
    return false;
  }
}

/* ---------------- High-level Drive operations ---------------- */
async function backendValidate(token) {
  const res = await tgCall('getMe', { tokenOverride: token });
  if (!res.ok) return { ok: false, error: res.error || 'Invalid token.' };
  const bot = res.result || {};
  return {
    ok: true,
    bot: {
      id: bot.id,
      username: bot.username,
      first_name: bot.first_name,
      can_join_groups: bot.can_join_groups,
      can_read_all_group_messages: bot.can_read_all_group_messages,
    },
  };
}

async function backendChats() {
  const allowedUpdates = JSON.stringify(['message', 'edited_message', 'channel_post', 'my_chat_member']);
  const res = await tgCall('getUpdates', {
    params: { limit: 100, timeout: 0, allowed_updates: allowedUpdates },
  });
  if (!res.ok) return { ok: false, error: res.error || 'Failed to fetch chats.' };

  let updates = Array.isArray(res.result) ? res.result : [];
  // If queue is full (100 oldest updates), also fetch the newest 30 via negative offset so a fresh /start is never hidden!
  if (updates.length >= 100) {
    const tail = await tgCall('getUpdates', {
      params: { offset: -30, limit: 30, timeout: 0, allowed_updates: allowedUpdates },
      maxAttempts: 2,
    }).catch(() => null);
    if (tail?.ok && Array.isArray(tail.result)) {
      updates = [...updates, ...tail.result];
    }
  }

  const seen = new Set();
  const chats = [];
  // Walk newest-first so the most recently messaged /start chat appears first.
  for (let i = updates.length - 1; i >= 0; i--) {
    const update = updates[i];
    const chat =
      update.message?.chat ||
      update.edited_message?.chat ||
      update.channel_post?.chat ||
      update.my_chat_member?.chat;
    if (!chat) continue;
    const cid = String(chat.id);
    if (seen.has(cid)) continue;
    seen.add(cid);
    chats.push({
      id: cid, type: chat.type,
      title: chat.title || [chat.first_name, chat.last_name].filter(Boolean).join(' ') || (chat.username ? `@${chat.username}` : 'Unknown'),
      username: chat.username || null,
    });
  }
  return { ok: true, chats };
}

async function backendSelectChat(chatId, chatTitle) {
  const cid = String(chatId);
  const cached = await readDriveCache(state.tokenHash);
  const sameChat = cached && String(cached.storageChatId) === cid;

  state.storageChatId = cid;
  state.storageChatTitle = chatTitle || (sameChat ? cached.storageChatTitle : '') || '';
  if (sameChat) {
    state.files = Array.isArray(cached.files) ? cached.files : [];
    setFolderRecords(cached.folders || []);
    state.indexMessageId = cached.indexMessageId || null;
    state.indexFileId = cached.indexFileId || null;
    state.indexUpdatedAt = cached.indexUpdatedAt || null;
  } else {
    state.files = [];
    setFolderRecords([]);
    state.indexMessageId = null;
    state.indexFileId = null;
    state.indexUpdatedAt = null;
  }

  const res = await restoreFromTelegram(cid);
  if (res.ok) {
    return { ok: true, chat_title: res.chat_title || state.storageChatTitle, restored: res.restored, restore_error: null };
  }
  if (res.not_found) {
    await writeDriveCache();
    syncIndex().catch(() => {});
    return { ok: true, chat_title: state.storageChatTitle, restored: null, restore_error: null };
  }
  await writeDriveCache();
  return { ok: true, chat_title: state.storageChatTitle, restored: null, restore_error: res.error || null };
}

async function loadData({ forceRemote = false } = {}) {
  els.loading.hidden = false;
  els.content.hidden = true;
  els.sharedSection.hidden = true;
  if (els.approvalsSection) els.approvalsSection.hidden = true;
  if (els.chatSection) els.chatSection.hidden = true;
  try {
    const tasks = [fetchSharedLists(), pollBotChat({ silent: true })];
    if (state.storageChatId) {
      tasks.push((async () => {
        const chat = await tgCall('getChat', { params: { chat_id: String(state.storageChatId) } });
        if (chat.ok) {
          const pinned = extractPinnedIndexDoc(chat.result || {});
          if (pinned && (forceRemote || pinned.messageId !== state.indexMessageId)) {
            const res = await restoreFromTelegram(state.storageChatId);
            if (!res.ok) toast(res.error || 'Could not refresh from Telegram.');
          } else if (!pinned && (state.files.length || state.folderRecords.length)) {
            syncIndex().catch(() => {});
          }
        } else if (forceRemote) {
          toast(chat.error || 'Could not reach Telegram.');
        }
      })());
    }
    await Promise.all(tasks);
  } catch (e) {
    toast(e.message || 'Could not load your files.');
  }
  els.loading.hidden = true;
  renderAll();
}

const DELETE_BATCH_SIZE = 100; // Telegram Bot API deleteMessages max per call
const DELETE_BATCH_CONCURRENCY = 3;

async function deleteTelegramMessageIds(chatId, rawIds) {
  if (!chatId) return;
  const uniqueIds = [...new Set(
    (rawIds || [])
      .map((id) => Number(id))
      .filter((id) => Number.isInteger(id) && id > 0)
  )];
  if (!uniqueIds.length) return;

  const batches = [];
  for (let i = 0; i < uniqueIds.length; i += DELETE_BATCH_SIZE) {
    batches.push(uniqueIds.slice(i, i + DELETE_BATCH_SIZE));
  }

  const deleteBatch = async (ids) => {
    if (ids.length === 1) {
      await tgCall('deleteMessage', {
        jsonBody: { chat_id: chatId, message_id: ids[0] },
        maxAttempts: 2,
      }).catch(() => {});
      return;
    }
    const res = await tgCall('deleteMessages', {
      jsonBody: { chat_id: chatId, message_ids: ids },
      maxAttempts: 2,
    }).catch(() => ({ ok: false }));
    if (res && res.ok) return;

    // Fallback if deleteMessages fails on an older client/chat: parallel single deletes (concurrency 6).
    let pos = 0;
    const worker = async () => {
      while (pos < ids.length) {
        const msgId = ids[pos++];
        await tgCall('deleteMessage', {
          jsonBody: { chat_id: chatId, message_id: msgId },
          maxAttempts: 1,
        }).catch(() => {});
      }
    };
    await Promise.all(Array.from({ length: Math.min(6, ids.length) }, () => worker()));
  };

  let batchPos = 0;
  const runBatchWorker = async () => {
    while (batchPos < batches.length) {
      const batch = batches[batchPos++];
      await deleteBatch(batch);
    }
  };
  await Promise.all(Array.from({ length: Math.min(DELETE_BATCH_CONCURRENCY, batches.length) }, () => runBatchWorker()));
}

function collectFileMessageRefs(file) {
  const refs = [];
  if (!file) return refs;
  const chatId = String(file.chat_id || state.storageChatId || '').trim();
  if (!chatId) return refs;
  if (Array.isArray(file.chunk_manifest) && file.chunk_manifest.length) {
    for (const m of file.chunk_manifest) {
      if (m?.telegram_message_id) refs.push(`${chatId}:${Number(m.telegram_message_id)}`);
    }
  } else if (file.message_id) {
    refs.push(`${chatId}:${Number(file.message_id)}`);
  }
  return refs;
}

async function deleteTelegramMessages(fileOrFiles) {
  const files = Array.isArray(fileOrFiles) ? fileOrFiles : [fileOrFiles];
  // Protect Telegram messages still referenced by any remaining copied file in state.files.
  const stillReferenced = new Set();
  for (const remaining of state.files) {
    for (const ref of collectFileMessageRefs(remaining)) stillReferenced.add(ref);
  }
  const byChat = new Map();
  for (const file of files) {
    if (!file) continue;
    const chatId = String(file.chat_id || state.storageChatId || '').trim();
    if (!chatId) continue;
    if (!byChat.has(chatId)) byChat.set(chatId, []);
    const bucket = byChat.get(chatId);
    if (Array.isArray(file.chunk_manifest) && file.chunk_manifest.length) {
      for (const m of file.chunk_manifest) {
        if (m?.telegram_message_id && !stillReferenced.has(`${chatId}:${Number(m.telegram_message_id)}`)) {
          bucket.push(m.telegram_message_id);
        }
      }
    } else if (file.message_id && !stillReferenced.has(`${chatId}:${Number(file.message_id)}`)) {
      bucket.push(file.message_id);
    }
  }
  await Promise.all([...byChat.entries()].map(([chatId, ids]) => deleteTelegramMessageIds(chatId, ids)));
}

async function backendCreateFolder(path) {
  const cleaned = cleanPath(path);
  if (!cleaned) return { ok: false, error: 'Folder path is required.' };
  ensureFolderLocal(cleaned);
  await syncIndexBestEffort();
  return { ok: true, folder: { path: cleaned } };
}

async function syncShareNamesAfterRename({ fileId = '', folderId = '', newName = '' }) {
  if (!state.token || !newName) return;
  const matching = state.sharedMine.filter((s) =>
    (fileId && s.file_internal_id === fileId) || (folderId && s.folder_id === folderId)
  );
  if (!matching.length) return;
  await Promise.all(matching.map(async (s) => {
    s.meta = { ...(s.meta || {}), file_name: newName };
    await workerJson(`/share/${encodeURIComponent(s.id)}/meta`, {
      method: 'POST',
      jsonBody: { file_name: newName },
    }).catch(() => {});
  }));
}

async function backendRenameFolder(oldPath, newPath) {
  const oldP = cleanPath(oldPath);
  const newP = cleanPath(newPath);
  if (!oldP || !newP) return { ok: false, error: 'Invalid folder path.' };
  if (oldP === newP) return { ok: false, error: 'New name is the same as the old name.' };
  if (isUnder(newP, oldP)) return { ok: false, error: 'A folder cannot be moved into itself.' };

  const destConflict = state.folderRecords.some((f) => isUnder(f.path, newP)) ||
    state.files.some((f) => f.folder_path && isUnder(f.folder_path, newP));
  if (destConflict) return { ok: false, error: 'A folder with that name already exists there.' };

  const existingFolder = state.folderRecords.find((f) => f.path === oldP);
  const rootFolderId = existingFolder?.id || makeId();

  const rewrite = (p) => newP + p.slice(oldP.length);
  for (const f of state.files) {
    if (f.folder_path && isUnder(f.folder_path, oldP)) f.folder_path = rewrite(f.folder_path);
  }
  const updatedFolders = state.folderRecords.map((f) => (isUnder(f.path, oldP) ? { ...f, path: rewrite(f.path) } : f));
  if (!updatedFolders.some((f) => f.path === newP)) updatedFolders.push({ id: rootFolderId, path: newP, created_at: nowIso() });
  setFolderRecords(updatedFolders);
  await Promise.all([
    syncIndexBestEffort(),
    syncShareNamesAfterRename({ folderId: rootFolderId, newName: baseName(newP) }),
  ]);
  return { ok: true, old_path: oldP, new_path: newP };
}

async function backendMoveFile(id, folderPath) {
  const target = cleanPath(folderPath || '');
  if (target === null) return { ok: false, error: 'Invalid folder path.' };
  const file = state.files.find((f) => f.id === id);
  if (!file) return { ok: false, error: 'File not found.' };
  if (target) ensureFolderLocal(target);
  file.folder_path = target;
  await syncIndexBestEffort();
  return { ok: true, id, folder_path: target };
}

function appendCopySuffix(name, n) {
  const suffix = n === 1 ? ' (Copy)' : ` (Copy ${n})`;
  const dot = name.lastIndexOf('.');
  if (dot > 0 && dot < name.length - 1) {
    return `${name.slice(0, dot)}${suffix}${name.slice(dot)}`;
  }
  return `${name}${suffix}`;
}

function nextCopyFileName(fileName, targetFolder) {
  const existing = new Set(
    state.files
      .filter((f) => (f.folder_path || '') === targetFolder)
      .map((f) => String(f.file_name || '').toLowerCase())
  );
  let n = 1;
  let candidate = appendCopySuffix(fileName, n);
  while (existing.has(candidate.toLowerCase())) {
    n++;
    candidate = appendCopySuffix(fileName, n);
  }
  return candidate;
}

function nextCopyFolderPath(folderPath, targetParent) {
  const name = baseName(folderPath);
  const sameParent = parentPath(folderPath) === targetParent;
  const known = knownFolderPaths();
  const knownLower = new Set([...known].map((p) => p.toLowerCase()));
  if (!sameParent) {
    const direct = joinPath(targetParent, name);
    if (!knownLower.has(direct.toLowerCase())) return direct;
  }
  let n = 1;
  while (true) {
    const suffix = n === 1 ? ' (Copy)' : ` (Copy ${n})`;
    const candidate = joinPath(targetParent, `${name}${suffix}`);
    if (!knownLower.has(candidate.toLowerCase())) return candidate;
    n++;
  }
}

function cloneFileRecord(file, { fileName, folderPath }) {
  return {
    id: makeId(),
    file_name: fileName,
    folder_path: folderPath,
    file_id: file.file_id || '',
    file_size: Number(file.file_size) || 0,
    mime_type: file.mime_type || 'application/octet-stream',
    message_id: file.message_id || 0,
    chat_id: file.chat_id || String(state.storageChatId || ''),
    uploaded_at: nowIso(),
    chunk_count: Number(file.chunk_count) || 0,
    chunk_manifest: Array.isArray(file.chunk_manifest)
      ? file.chunk_manifest.map((m) => ({ ...m }))
      : null,
    shared_ref: file.shared_ref?.share_id ? { ...file.shared_ref } : null,
  };
}

async function backendCopyFile(id, folderPath) {
  const target = cleanPath(folderPath || '');
  if (target === null) return { ok: false, error: 'Invalid folder path.' };
  const file = state.files.find((f) => f.id === id);
  if (!file) return { ok: false, error: 'File not found.' };
  const sameDir = (file.folder_path || '') === target;
  const newName = sameDir ? nextCopyFileName(file.file_name, target) : file.file_name;
  if (target) ensureFolderLocal(target);
  const copy = cloneFileRecord(file, { fileName: newName, folderPath: target });
  state.files.unshift(copy);
  await syncIndexBestEffort();
  return { ok: true, file: copy };
}

async function backendCopyFolder(sourcePath, targetParent) {
  const src = cleanPath(sourcePath);
  const destParent = cleanPath(targetParent || '');
  if (!src || destParent === null) return { ok: false, error: 'Invalid folder path.' };
  if (isUnder(destParent, src)) return { ok: false, error: 'A folder cannot be copied into itself.' };

  const newRoot = nextCopyFolderPath(src, destParent);
  const rewrite = (p) => newRoot + p.slice(src.length);
  const now = nowIso();

  const updatedFolders = [...state.folderRecords];
  const existingSet = new Set(updatedFolders.map((f) => f.path));
  const addFolder = (p) => {
    if (p && !existingSet.has(p)) {
      existingSet.add(p);
      updatedFolders.push({ path: p, created_at: now });
    }
  };

  addFolder(newRoot);
  for (const p of knownFolderPaths()) {
    if (isUnder(p, src)) addFolder(rewrite(p));
  }
  setFolderRecords(updatedFolders);

  const filesUnder = state.files.filter((f) => f.folder_path && isUnder(f.folder_path, src));
  const newFiles = filesUnder.map((f) => cloneFileRecord(f, {
    fileName: f.file_name,
    folderPath: rewrite(f.folder_path),
  }));
  if (newFiles.length) state.files.unshift(...newFiles);
  await syncIndexBestEffort();
  return { ok: true, new_path: newRoot, copied_files: newFiles.length };
}

async function backendRenameFile(id, newName) {
  const cleaned = cleanFileName(newName);
  if (!cleaned) return { ok: false, error: 'Invalid file name.' };
  const file = state.files.find((f) => f.id === id);
  if (!file) return { ok: false, error: 'File not found.' };
  file.file_name = cleaned;

  const myRefs = new Set(collectFileMessageRefs(file));
  const sharesTelegramMessage = state.files.some((other) => other.id !== file.id && collectFileMessageRefs(other).some((r) => myRefs.has(r)));

  const chatId = file.chat_id || state.storageChatId;
  if (chatId && !sharesTelegramMessage) {
    if (Array.isArray(file.chunk_manifest) && file.chunk_manifest.length) {
      if (file.chunk_manifest.length <= 5) {
        const total = file.chunk_manifest.length;
        for (const m of file.chunk_manifest) {
          if (m.telegram_message_id) {
            await tgCall('editMessageCaption', {
              jsonBody: {
                chat_id: chatId,
                message_id: m.telegram_message_id,
                caption: total > 1 ? `${cleaned} part ${(m.chunk_index || 0) + 1}/${total}` : cleaned,
              },
              maxAttempts: 1,
            }).catch(() => {});
          }
        }
      }
    } else if (file.message_id) {
      await tgCall('editMessageCaption', {
        jsonBody: { chat_id: chatId, message_id: file.message_id, caption: cleaned },
        maxAttempts: 1,
      }).catch(() => {});
    }
  }
  await Promise.all([
    syncIndexBestEffort(),
    syncShareNamesAfterRename({ fileId: file.id, newName: cleaned }),
  ]);
  return { ok: true, id, file_name: cleaned };
}

async function backendDeleteFile(id) {
  const idx = state.files.findIndex((f) => f.id === id);
  if (idx < 0) return { ok: false, error: 'File not found.' };
  const [file] = state.files.splice(idx, 1);
  // Batch-delete up to 100 Telegram chunk messages per call in parallel with syncing the Drive index.
  await Promise.all([
    deleteTelegramMessages(file),
    syncIndexBestEffort(),
  ]);
  return { ok: true };
}

async function backendDeleteFolder(path) {
  const p = cleanPath(path);
  if (!p) return { ok: false, error: 'Invalid folder path.' };
  const filesUnder = state.files.filter((f) => f.folder_path && isUnder(f.folder_path, p));
  const removedIds = new Set(filesUnder.map((f) => f.id));
  state.files = state.files.filter((f) => !removedIds.has(f.id));
  setFolderRecords(state.folderRecords.filter((f) => !isUnder(f.path, p)));
  await Promise.all([
    deleteTelegramMessages(filesUnder),
    syncIndexBestEffort(),
  ]);
  return { ok: true };
}

async function createDriveStreamUrl(file) {
  if (isLinkedShareFile(file)) {
    return createShareStreamUrl({
      id: file.shared_ref.share_id,
      item_id: file.shared_ref.item_id || '',
      access: file.shared_ref.access || 'anyone',
      meta: { file_name: file.file_name },
    });
  }
  const res = await workerJson('/stream/create', {
    method: 'POST',
    jsonBody: {
      file_name: file.file_name,
      file_size: Number(file.file_size) || 0,
      mime_type: file.mime_type || 'application/octet-stream',
      file_id: file.file_id || '',
      chunk_count: Array.isArray(file.chunk_manifest) ? file.chunk_manifest.length : (Number(file.chunk_count) || 0),
      chunk_manifest: Array.isArray(file.chunk_manifest) && file.chunk_manifest.length ? file.chunk_manifest : null,
    },
  });
  if (!res.ok || !res.stream_url) {
    throw new Error(res.error || 'Could not start media stream.');
  }
  const safeName = encodeURIComponent(file.file_name || 'media');
  return `${res.stream_url}/${safeName}`;
}

async function createShareStreamUrl(share, itemId = '') {
  const resolvedItem = String(itemId || share.item_id || '').trim();
  if (share.access === 'anyone') {
    const base = `${WORKER_URL}/share/${encodeURIComponent(share.id)}/stream`;
    return resolvedItem ? `${base}?item=${encodeURIComponent(resolvedItem)}` : base;
  }
  const body = { share_id: share.id };
  if (resolvedItem) body.item_id = resolvedItem;
  const res = await workerJson('/stream/create', {
    method: 'POST',
    jsonBody: body,
  });
  if (!res.ok || !res.stream_url) {
    throw new Error(res.error || 'Could not start shared media stream.');
  }
  const safeName = encodeURIComponent(share.meta?.file_name || 'media');
  return `${res.stream_url}/${safeName}`;
}

function driveChunkUrls(file) {
  if (isLinkedShareFile(file)) {
    const baseUrl = `${WORKER_URL}/share/${encodeURIComponent(file.shared_ref.share_id)}/file`;
    const itemPart = file.shared_ref.item_id ? `item=${encodeURIComponent(file.shared_ref.item_id)}` : '';
    const count = Number(file.chunk_count) || 0;
    if (count > 0) {
      return Array.from({ length: count }, (_, i) => {
        const qs = [itemPart, `part=${i}`].filter(Boolean).join('&');
        return `${baseUrl}?${qs}`;
      });
    }
    return [itemPart ? `${baseUrl}?${itemPart}` : baseUrl];
  }
  const manifest = Array.isArray(file.chunk_manifest) && file.chunk_manifest.length
    ? [...file.chunk_manifest].sort((a, b) => (a.chunk_index || 0) - (b.chunk_index || 0))
    : null;
  if (manifest) {
    return manifest.map((m) => `${WORKER_URL}/tg/download?file_id=${encodeURIComponent(m.telegram_file_id)}`);
  }
  if (!file.file_id) throw new Error('File metadata is missing its Telegram file ID.');
  return [`${WORKER_URL}/tg/download?file_id=${encodeURIComponent(file.file_id)}`];
}

function triggerBlobDownload(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = fileName || 'download';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

async function backendFileBlob(file, { onProgress = null, signal = null } = {}) {
  const urls = driveChunkUrls(file);
  const { blob } = await window.TGTransfers.runParallelDownload({
    urls,
    headers: { 'X-Bot-Token': state.token },
    totalBytes: Number(file.file_size) || 0,
    mimeType: file.mime_type || 'application/octet-stream',
    fileName: file.file_name,
    signal,
    onProgress,
  });
  return blob;
}

async function downloadFile(file) {
  const fileName = file.file_name || 'download';
  const fileSize = Number(file.file_size) || 0;
  const chunkCount = Array.isArray(file.chunk_manifest) ? file.chunk_manifest.length : Number(file.chunk_count) || 0;

  let urls;
  try { urls = driveChunkUrls(file); }
  catch (e) { toast(e.message || 'Could not download the file.', 6000); return; }

  // Acquire streaming-to-disk file handle synchronously within user gesture for large files.
  const save = await window.TGTransfers.acquireSaveHandle(fileName, fileSize, chunkCount);
  if (save.mode === 'cancelled') return;

  const row = createTransferRow({
    kind: 'download',
    name: fileName,
    totalBytes: fileSize,
    pausable: false,
  });

  try {
    const res = await window.TGTransfers.runParallelDownload({
      urls,
      headers: { 'X-Bot-Token': state.token },
      totalBytes: fileSize,
      mimeType: file.mime_type || 'application/octet-stream',
      fileName,
      saveHandle: save.handle,
      signal: row.controller.signal,
      onProgress: (p) => row.update(p),
    });
    if (!res.streamedToDisk && res.blob) {
      triggerBlobDownload(res.blob, fileName);
    }
    row.finish(true, res.streamedToDisk ? 'Saved to disk' : 'Done');
  } catch (e) {
    if (e?.name === 'AbortError') {
      row.finish(false, 'Cancelled');
    } else {
      row.finish(false, e.message || 'Download failed');
      toast(e.message || 'Could not download the file.', 6000);
    }
  }
}

/* ---------------- Share Link Landing View (?share=<id>) ---------------- */
let shareApprovalPollTimer = null;
let activeShareFolderPath = '';
function stopShareApprovalPolling() {
  if (shareApprovalPollTimer) { clearInterval(shareApprovalPollTimer); shareApprovalPollTimer = null; }
}

function renderSharedFolderExplorer() {
  const share = state.activeShare;
  const contents = share?.folder_contents;
  if (!share || !contents || !els.shareFolderList) return;

  const cur = activeShareFolderPath || '';
  const allFolders = Array.isArray(contents.folders) ? contents.folders : [];
  const allFiles = Array.isArray(contents.files) ? contents.files : [];

  const rootName = contents.folder_name || share.meta?.file_name || 'Shared folder';
  const parts = cur ? cur.split('/') : [];
  let crumbHtml = `<button type="button" data-sf-crumb="" class="rounded-lg px-1.5 py-0.5 hover:bg-black/5 dark:hover:bg-white/10 ${parts.length ? 'opacity-70' : ''}">${esc(rootName)}</button>`;
  parts.forEach((p, idx) => {
    const sub = parts.slice(0, idx + 1).join('/');
    crumbHtml += `<span class="opacity-40" aria-hidden="true">›</span><button type="button" data-sf-crumb="${esc(sub)}" class="rounded-lg px-1.5 py-0.5 hover:bg-black/5 dark:hover:bg-white/10 ${idx < parts.length - 1 ? 'opacity-70' : ''}">${esc(p)}</button>`;
  });
  if (els.shareFolderCrumb) els.shareFolderCrumb.innerHTML = crumbHtml;

  const childFolders = allFolders
    .filter((p) => parentPath(p) === cur)
    .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
  const childFiles = allFiles
    .filter((f) => (f.rel_folder || '') === cur)
    .sort((a, b) => String(a.file_name || '').localeCompare(String(b.file_name || ''), undefined, { sensitivity: 'base' }));

  if (!childFolders.length && !childFiles.length) {
    els.shareFolderList.innerHTML = '<p class="px-4 py-12 text-center text-sm text-[#80868b]">This folder is empty.</p>';
    return;
  }

  const rows = [];
  for (const fp of childFolders) {
    const count = allFiles.filter((f) => f.rel_folder && isUnder(f.rel_folder, fp)).length;
    rows.push(`
      <button type="button" data-sf-open-dir="${esc(fp)}" class="file-row flex w-full items-center gap-3 px-4 py-3 text-left">
        ${folderSVG('size-8')}
        <span class="min-w-0 flex-1">
          <span class="block truncate text-sm font-medium">${esc(baseName(fp))}</span>
          <span class="block text-xs text-[#5f6368] dark:text-[#9aa0a6]">${count ? `${count} file${count === 1 ? '' : 's'}` : 'Empty folder'}</span>
        </span>
        <span class="text-xs text-[#80868b]">›</span>
      </button>
    `);
  }
  for (const f of childFiles) {
    const canSave = Boolean(state.token && state.storageChatId);
    rows.push(`
      <div class="file-row flex flex-wrap items-center gap-2.5 px-4 py-3 sm:flex-nowrap">
        <button type="button" data-sf-open-file="${esc(f.id)}" class="flex min-w-0 flex-1 items-center gap-3 text-left">
          ${fileSVG(f, 'size-8')}
          <span class="min-w-0 flex-1">
            <span class="block truncate text-sm font-medium">${esc(f.file_name)}</span>
            <span class="block truncate text-xs text-[#5f6368] dark:text-[#9aa0a6]">${esc(formatSize(f.file_size))}${f.uploaded_at ? ` · ${esc(formatDate(f.uploaded_at))}` : ''}</span>
          </span>
        </button>
        <div class="flex shrink-0 items-center gap-1.5">
          ${canSave ? `<button type="button" data-sf-save-file="${esc(f.id)}" class="viewer-chip !border-[#0b57d0] !text-[#0b57d0] dark:!text-[#a8c7fa]">Save</button>` : ''}
          <button type="button" data-sf-dl-file="${esc(f.id)}" class="viewer-chip">Download</button>
        </div>
      </div>
    `);
  }
  els.shareFolderList.innerHTML = rows.join('');
}

async function openShareLanding(shareId, { silent = false, refresh = false } = {}) {
  stopShareApprovalPolling();
  state.pendingShareId = shareId;
  state.activeShare = null;
  if (!refresh) activeShareFolderPath = '';
  els.setupView.hidden = true;
  els.tutorialVideo?.pause?.();
  els.appView.hidden = true;
  els.shareView.hidden = false;
  if (!silent) {
    els.shareViewLoading.hidden = false;
    els.shareViewCard.hidden = true;
    els.shareViewError.hidden = true;
  }
  els.btnShareHome.textContent = state.token && state.storageChatId ? 'My Drive' : 'Sign in';

  const res = await workerJson(`/share/${encodeURIComponent(shareId)}${refresh ? '?refresh=1' : ''}`);
  els.shareViewLoading.hidden = true;

  if (!res.ok) {
    els.shareViewShell?.classList.remove('max-w-3xl');
    els.shareViewShell?.classList.add('max-w-lg');
    els.shareViewCard.hidden = true;
    els.shareViewError.hidden = false;
    const titleBit = res.file_name ? `“${res.file_name}” — ` : '';
    els.shareErrorMsg.textContent = `${titleBit}${res.error || 'This share link is unavailable.'}`;
    els.btnShareRequest.hidden = !(res.invite && res.invite_status === 'can_request');
    els.btnShareCheckApproval.hidden = !(res.invite && res.invite_status === 'pending');
    els.btnShareVerify.hidden = !res.needs_verification;
    els.btnShareSignin.hidden = !res.auth_required;
    els.btnShareSwitch.hidden = !((res.restricted || res.invite) && state.token && res.invite_status !== 'pending');
    if (res.invite && res.invite_status === 'pending') {
      shareApprovalPollTimer = setInterval(() => {
        if (els.shareView.hidden || state.pendingShareId !== shareId) {
          stopShareApprovalPolling();
          return;
        }
        openShareLanding(shareId, { silent: true });
      }, 3000);
    }
    return;
  }

  const share = res.share;
  state.activeShare = share;
  const isFolderShare = share.kind === 'folder' || share.meta?.kind === 'folder';
  const meta = share.meta || {};
  document.title = `${meta.file_name || (isFolderShare ? 'Shared folder' : 'Shared file')} — Telegram Cloud`;

  if (els.shareViewTitle) els.shareViewTitle.textContent = isFolderShare ? 'Shared folder' : 'Shared file';
  if (els.shareViewShell) {
    els.shareViewShell.classList.toggle('max-w-3xl', isFolderShare);
    els.shareViewShell.classList.toggle('max-w-lg', !isFolderShare);
  }

  els.shareFileIcon.innerHTML = isFolderShare ? folderSVG('size-12') : fileSVG(meta, 'size-12');
  els.shareFileName.textContent = meta.file_name || (isFolderShare ? 'Shared folder' : 'Shared file');
  const bits = [];
  if (isFolderShare) {
    const cnt = share.folder_contents?.files?.length ?? meta.file_count ?? 0;
    bits.push(`${cnt} file${cnt === 1 ? '' : 's'} · Live folder`);
  } else {
    bits.push(formatSize(meta.file_size));
  }
  if (share.owner_username) bits.push(`Shared by @${share.owner_username}`);
  els.shareFileMeta.textContent = bits.join(' · ');

  const badges = [];
  if (share.access === 'invite') {
    const label = share.require_approval === false ? 'Invite link · Auto-approved' : 'Invite link · Approved';
    badges.push(`<span class="rounded-full bg-[#e8f0fe] px-2.5 py-1 font-medium text-[#0b57d0] dark:bg-[#004a77]/60 dark:text-[#a8c7fa]">${label}</span>`);
  } else if (share.access === 'restricted') {
    badges.push('<span class="rounded-full bg-[#e8f0fe] px-2.5 py-1 font-medium text-[#0b57d0] dark:bg-[#004a77]/60 dark:text-[#a8c7fa]">Private share</span>');
  } else {
    badges.push('<span class="rounded-full bg-[#e6f4ea] px-2.5 py-1 font-medium text-[#137333] dark:bg-[#1e3a29] dark:text-[#81c995]">Anyone with link</span>');
  }
  if (share.expires_at) {
    badges.push(`<span class="rounded-full bg-black/5 px-2.5 py-1 text-[#5f6368] dark:bg-white/10 dark:text-[#9aa0a6]">${esc(formatExpiry(share.expires_at))}</span>`);
  }
  els.shareFileBadges.innerHTML = badges.join('');

  if (isFolderShare) {
    if (els.shareFileActions) els.shareFileActions.hidden = true;
    if (els.shareFolderWrap) els.shareFolderWrap.hidden = false;
    const liveFolders = share.folder_contents?.folders || [];
    if (activeShareFolderPath && !liveFolders.includes(activeShareFolderPath)) activeShareFolderPath = '';
    renderSharedFolderExplorer();
  } else {
    if (els.shareFileActions) els.shareFileActions.hidden = false;
    if (els.shareFolderWrap) els.shareFolderWrap.hidden = true;
    const canPreview = isPreviewable(meta);
    els.btnSharePreview.hidden = !canPreview;
    els.btnShareSave.textContent = (state.token && state.storageChatId) ? 'Save to My Drive' : 'Sign in to Save to My Drive';
  }
  els.shareViewError.hidden = true;
  els.shareViewCard.hidden = false;
}

els.shareFolderCrumb?.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-sf-crumb]');
  if (!btn) return;
  activeShareFolderPath = btn.dataset.sfCrumb || '';
  renderSharedFolderExplorer();
});
els.btnShareFolderRefresh?.addEventListener('click', async () => {
  if (!state.activeShare) return;
  setBusy(els.btnShareFolderRefresh, true, 'Refreshing…');
  try { await openShareLanding(state.activeShare.id, { silent: true, refresh: true }); toast('Folder updated'); }
  finally { setBusy(els.btnShareFolderRefresh, false); }
});
els.shareFolderList?.addEventListener('click', async (e) => {
  const share = state.activeShare;
  if (!share?.folder_contents) return;
  const dirBtn = e.target.closest('[data-sf-open-dir]');
  if (dirBtn) {
    activeShareFolderPath = dirBtn.dataset.sfOpenDir || '';
    renderSharedFolderExplorer();
    return;
  }
  const allFiles = share.folder_contents.files || [];
  const makeItemShare = (f) => ({
    id: share.id,
    item_id: f.id,
    access: share.access,
    owner_username: share.owner_username,
    meta: f,
  });

  const openBtn = e.target.closest('[data-sf-open-file]');
  if (openBtn) {
    const f = allFiles.find((x) => x.id === openBtn.dataset.sfOpenFile);
    if (!f) return;
    const itemShare = makeItemShare(f);
    if (isPreviewable(f)) {
      let gallery = null;
      if (window.TGViewer?.detectKind?.(f) === 'image') {
        const curFiles = allFiles
          .filter((x) => (x.rel_folder || '') === (activeShareFolderPath || '') && window.TGViewer.detectKind(x) === 'image')
          .sort((a, b) => String(a.file_name || '').localeCompare(String(b.file_name || ''), undefined, { sensitivity: 'base' }));
        const idx = curFiles.findIndex((x) => x.id === f.id);
        if (curFiles.length > 1 && idx >= 0) {
          gallery = {
            index: idx,
            items: curFiles.map((imgF) => {
              const sObj = makeItemShare(imgF);
              return {
                file: imgF,
                cacheKey: `share:${share.id}:${imgF.id}`,
                blobFetcher: (onProgress, signal) => fetchSharedFileBlob(sObj, { itemId: imgF.id, onProgress, signal }),
                onDownload: () => downloadSharedFile(sObj, imgF.id),
              };
            }),
          };
        }
      }
      openPreview(f, {
        cacheKey: `share:${share.id}:${f.id}`,
        blobFetcher: (onProgress, signal) => fetchSharedFileBlob(itemShare, { itemId: f.id, onProgress, signal }),
        streamUrlFetcher: () => createShareStreamUrl(itemShare, f.id),
        onDownload: () => downloadSharedFile(itemShare, f.id),
        gallery,
      });
    } else {
      downloadSharedFile(itemShare, f.id);
    }
    return;
  }
  const saveBtn = e.target.closest('[data-sf-save-file]');
  if (saveBtn) {
    const f = allFiles.find((x) => x.id === saveBtn.dataset.sfSaveFile);
    if (f) await saveSharedToMyDrive(makeItemShare(f), saveBtn, f.id);
    return;
  }
  const dlBtn = e.target.closest('[data-sf-dl-file]');
  if (dlBtn) {
    const f = allFiles.find((x) => x.id === dlBtn.dataset.sfDlFile);
    if (f) downloadSharedFile(makeItemShare(f), f.id);
  }
});

els.btnShareHome.addEventListener('click', () => {
  stopShareApprovalPolling();
  state.pendingShareId = null;
  state.activeShare = null;
  clearShareQueryParam();
  els.shareView.hidden = true;
  if (state.token && state.storageChatId) {
    enterApp();
    loadData();
  } else {
    els.setupShareBanner.hidden = true;
    els.setupView.hidden = false;
    els.step1.hidden = false;
    els.step2.hidden = true;
    els.tokenInput.focus({ preventScroll: true });
  }
});

function promptSignInForShare() {
  stopShareApprovalPolling();
  els.shareView.hidden = true;
  els.setupShareBanner.hidden = false;
  els.setupView.hidden = false;
  els.step1.hidden = false;
  els.step2.hidden = true;
  els.tokenInput.value = '';
  els.tokenInput.focus({ preventScroll: true });
  if (els.tutorialVideo) { els.tutorialVideo.muted = true; els.tutorialVideo.play().catch(() => {}); }
}

els.btnShareSignin.addEventListener('click', promptSignInForShare);
els.btnShareRequest?.addEventListener('click', async () => {
  const shareId = state.pendingShareId;
  if (!shareId) return;
  setBusy(els.btnShareRequest, true, 'Requesting…');
  try {
    const res = await workerJson(`/share/${encodeURIComponent(shareId)}/request`, { method: 'POST' });
    if (!res.ok) {
      toast(res.error || 'Could not request access.', 6000);
      return;
    }
    if (res.status === 'approved') {
      toast('Access granted!');
    } else {
      toast('Access requested! Waiting for owner approval.');
    }
    await openShareLanding(shareId);
  } finally {
    setBusy(els.btnShareRequest, false);
  }
});
els.btnShareCheckApproval?.addEventListener('click', async () => {
  if (!state.pendingShareId) return;
  setBusy(els.btnShareCheckApproval, true, 'Checking…');
  try { await openShareLanding(state.pendingShareId); }
  finally { setBusy(els.btnShareCheckApproval, false); }
});
els.btnShareVerify.addEventListener('click', () => {
  openVerifyModal({
    onVerified: () => {
      if (state.pendingShareId) openShareLanding(state.pendingShareId);
    },
  });
});
els.btnShareSwitch.addEventListener('click', () => {
  clearSession();
  state.token = ''; state.tokenHash = ''; state.bot = null; state.storageChatId = null;
  promptSignInForShare();
});

els.btnSharePreview.addEventListener('click', () => {
  if (!state.activeShare) return;
  const share = state.activeShare;
  openPreview(share.meta, {
    blobFetcher: (onProgress, signal) => fetchSharedFileBlob(share, { onProgress, signal }),
    streamUrlFetcher: () => createShareStreamUrl(share),
    onDownload: () => downloadSharedFile(share),
  });
});

els.btnShareDownload.addEventListener('click', () => {
  if (state.activeShare) downloadSharedFile(state.activeShare);
});

els.btnShareSave.addEventListener('click', async () => {
  if (!state.activeShare) return;
  if (!state.token || !state.storageChatId) {
    promptSignInForShare();
    return;
  }
  await saveSharedToMyDrive(state.activeShare, els.btnShareSave);
});

/* ---------------- Share Modal (create & manage links) ---------------- */
function updateShareAccessUI() {
  const access = els.shareForm.querySelector('input[name="share-access"]:checked')?.value || 'anyone';
  els.shareUsersWrap.hidden = access !== 'restricted';
  if (els.shareInviteWrap) els.shareInviteWrap.hidden = access !== 'invite';
}
els.shareForm.addEventListener('change', (e) => {
  if (e.target.name === 'share-access') updateShareAccessUI();
});

function describeShareAccess(s) {
  if (s.access === 'invite') {
    const approvedCount = Array.isArray(s.approved_users) ? s.approved_users.length : 0;
    const pendingCount = Array.isArray(s.pending_requests) ? s.pending_requests.length : 0;
    const modeLabel = s.require_approval === false ? 'Invite · Approval not needed' : 'Invite · Approval required';
    const extras = [];
    if (approvedCount) extras.push(`${approvedCount} approved`);
    if (pendingCount) extras.push(`${pendingCount} pending`);
    return extras.length ? `${modeLabel} (${extras.join(', ')})` : modeLabel;
  }
  if (s.access === 'restricted') {
    return `Private: ${(s.allowed_users || []).map((u) => `@${u}`).join(', ')}`;
  }
  return 'Anyone with link';
}

function renderInviteApprovalBlock(s) {
  if (s.access !== 'invite') return '';
  const pending = Array.isArray(s.pending_requests) ? s.pending_requests : [];
  const approved = Array.isArray(s.approved_users) ? s.approved_users : [];
  const nextRequire = s.require_approval === false;
  const toggleLabel = nextRequire ? 'Require approval' : 'Approval not needed';
  const parts = [];

  parts.push(`
    <div class="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-black/5 pt-2 text-[11px] dark:border-white/10">
      <span class="text-[#5f6368] dark:text-[#9aa0a6]">${s.require_approval === false ? 'Auto-approving anyone with link' : 'Manual approval required per person'}</span>
      <button type="button" data-toggle-invite-approval="${esc(s.id)}" data-next-require="${nextRequire ? '1' : '0'}" class="viewer-chip !py-0.5 !text-[11px]">Switch to: ${toggleLabel}</button>
    </div>
  `);

  if (pending.length) {
    parts.push(`<div class="mt-2 space-y-1.5">
      <p class="text-[11px] font-medium text-[#b06000] dark:text-[#fdd663]">Pending approval (${pending.length})</p>
      ${pending.map((p) => `
        <div class="flex items-center justify-between gap-2 rounded-lg bg-[#fef7e0] px-2.5 py-1.5 text-xs dark:bg-[#3a2f13]/60">
          <span class="min-w-0 flex-1 truncate font-medium">@${esc(p.username || 'user')}</span>
          <button type="button" data-invite-act="approve" data-share-id="${esc(s.id)}" data-req-hash="${esc(p.hash)}" data-req-user="${esc(p.username || '')}" class="rounded-full bg-[#188038] px-2.5 py-0.5 text-[11px] font-medium text-white hover:bg-[#137333]">Approve</button>
          <button type="button" data-invite-act="deny" data-share-id="${esc(s.id)}" data-req-hash="${esc(p.hash)}" data-req-user="${esc(p.username || '')}" class="rounded-full bg-black/10 px-2.5 py-0.5 text-[11px] font-medium text-[#b3261e] hover:bg-black/15 dark:bg-white/10 dark:text-[#f2b8b5]">Deny</button>
        </div>
      `).join('')}
    </div>`);
  }

  if (approved.length) {
    parts.push(`<div class="mt-2 flex flex-wrap items-center gap-1.5">
      <span class="text-[11px] text-[#5f6368] dark:text-[#9aa0a6]">Approved:</span>
      ${approved.map((a) => `
        <span class="inline-flex items-center gap-1 rounded-full bg-[#e6f4ea] px-2 py-0.5 text-[11px] text-[#137333] dark:bg-[#1e3a29] dark:text-[#81c995]">
          @${esc(a.username || 'user')}
          <button type="button" data-invite-act="deny" data-share-id="${esc(s.id)}" data-req-hash="${esc(a.hash)}" data-req-user="${esc(a.username || '')}" class="ml-0.5 opacity-70 hover:opacity-100" title="Remove access" aria-label="Remove @${esc(a.username || 'user')}">✕</button>
        </span>
      `).join('')}
    </div>`);
  }

  return parts.join('');
}

async function handleInviteAdminClick(e) {
  const actBtn = e.target.closest('[data-invite-act]');
  if (actBtn) {
    const shareId = actBtn.dataset.shareId;
    const action = actBtn.dataset.inviteAct;
    const requesterHash = actBtn.dataset.reqHash;
    const username = actBtn.dataset.reqUser;
    actBtn.disabled = true;
    const res = await workerJson(`/share/${encodeURIComponent(shareId)}/approve`, {
      method: 'POST',
      jsonBody: { requester_hash: requesterHash, action, username },
    });
    if (res.ok && res.share) {
      state.sharedMine = state.sharedMine.map((s) => (s.id === shareId ? res.share : s));
      updateSharedBadge();
      if (shareModalFileObj) renderExistingSharesForFile(shareModalFileObj.id);
      if (state.mode === 'shared') renderSharedView();
      if (state.mode.startsWith('approvals-')) renderApprovalsView();
      toast(action === 'approve' ? `Approved @${username || 'user'}` : `Removed @${username || 'user'}`);
    } else {
      actBtn.disabled = false;
      toast(res.error || 'Could not update approval.');
    }
    return true;
  }

  const toggleBtn = e.target.closest('[data-toggle-invite-approval]');
  if (toggleBtn) {
    const shareId = toggleBtn.dataset.toggleInviteApproval;
    const requireApproval = toggleBtn.dataset.nextRequire === '1';
    toggleBtn.disabled = true;
    const res = await workerJson(`/share/${encodeURIComponent(shareId)}/settings`, {
      method: 'POST',
      jsonBody: { require_approval: requireApproval },
    });
    if (res.ok && res.share) {
      state.sharedMine = state.sharedMine.map((s) => (s.id === shareId ? res.share : s));
      updateSharedBadge();
      if (shareModalFileObj) renderExistingSharesForFile(shareModalFileObj.id);
      if (state.mode === 'shared') renderSharedView();
      if (state.mode.startsWith('approvals-')) renderApprovalsView();
      toast(requireApproval ? 'Approval now required for new invitees' : 'Approval not needed — anyone with link auto-approved');
    } else {
      toggleBtn.disabled = false;
      toast(res.error || 'Could not update invite settings.');
    }
    return true;
  }
  return false;
}

function renderExistingSharesForTarget(target) {
  if (!target) return;
  const isFolder = target.kind === 'folder';
  const existing = state.sharedMine.filter((s) =>
    isFolder ? (s.folder_id && s.folder_id === target.folder_id) : (s.file_internal_id === target.id)
  );
  els.shareExistingWrap.hidden = existing.length === 0;
  if (!existing.length) return;
  els.shareExistingList.innerHTML = existing.map((s) => {
    const label = describeShareAccess(s);
    return `
      <div class="rounded-xl bg-[#f0f4f9] px-3 py-2.5 text-xs dark:bg-white/5">
        <div class="flex items-center justify-between gap-2">
          <div class="min-w-0 flex-1">
            <p class="truncate font-medium">${esc(label)}</p>
            <p class="text-[#5f6368] dark:text-[#9aa0a6]">${esc(formatExpiry(s.expires_at))}</p>
          </div>
          <button type="button" data-copy-share="${esc(s.id)}" class="viewer-chip shrink-0">Copy</button>
          <button type="button" data-revoke-share="${esc(s.id)}" class="viewer-chip shrink-0 !text-[#b3261e] dark:!text-[#f2b8b5]">Revoke</button>
        </div>
        ${renderInviteApprovalBlock(s)}
      </div>
    `;
  }).join('');
}

function renderExistingSharesForFile(fileIdOrTarget) {
  if (fileIdOrTarget && typeof fileIdOrTarget === 'object') {
    return renderExistingSharesForTarget(fileIdOrTarget);
  }
  if (shareModalFileObj) return renderExistingSharesForTarget(shareModalFileObj);
  return renderExistingSharesForTarget({ kind: 'file', id: fileIdOrTarget });
}

async function openShareModal(item) {
  const isFolder = item?.kind === 'folder';
  let target;
  if (isFolder) {
    const rec = ensureFolderLocal(item.path);
    target = { kind: 'folder', path: item.path, name: item.name || baseName(item.path), folder_id: rec?.id || makeId() };
  } else {
    target = item;
  }
  shareModalFileObj = target;
  if (els.shareModalTitle) els.shareModalTitle.textContent = isFolder ? 'Share folder' : 'Share file';
  if (isFolder) {
    const cnt = folderFileCount(target.path);
    els.shareModalFile.textContent = `${target.name} · ${cnt} file${cnt === 1 ? '' : 's'} (live link)`;
  } else {
    els.shareModalFile.textContent = `${target.file_name} · ${formatSize(target.file_size)}`;
  }
  els.shareModalError.hidden = true;
  els.shareResult.hidden = true;
  els.shareUsersInput.value = '';
  if (els.shareNoApproval) els.shareNoApproval.checked = false;
  els.shareExpiry.value = '168';
  const anyoneRadio = els.shareForm.querySelector('input[name="share-access"][value="anyone"]');
  if (anyoneRadio) anyoneRadio.checked = true;
  updateShareAccessUI();
  renderExistingSharesForTarget(target);
  showModal(els.shareModal);
  await fetchSharedLists();
  if (shareModalFileObj === target) renderExistingSharesForTarget(target);
}

function closeShareModal() {
  hideModal(els.shareModal);
  shareModalFileObj = null;
}

els.btnShareClose.addEventListener('click', closeShareModal);
els.btnShareCancel.addEventListener('click', closeShareModal);
els.shareModal.addEventListener('click', (e) => { if (e.target === els.shareModal) closeShareModal(); });
els.btnShareCopy.addEventListener('click', () => copyText(els.shareResultUrl.value, 'Share link copied'));

els.shareExistingList.addEventListener('click', async (e) => {
  if (await handleInviteAdminClick(e)) return;
  const copyBtn = e.target.closest('[data-copy-share]');
  if (copyBtn) {
    copyText(shareUrlFor(copyBtn.dataset.copyShare), 'Share link copied');
    return;
  }
  const revBtn = e.target.closest('[data-revoke-share]');
  if (revBtn) {
    const id = revBtn.dataset.revokeShare;
    revBtn.disabled = true;
    const res = await workerJson(`/share/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (res.ok) {
      state.sharedMine = state.sharedMine.filter((s) => s.id !== id);
      updateSharedBadge();
      if (shareModalFileObj) renderExistingSharesForTarget(shareModalFileObj);
      if (state.mode === 'shared') renderSharedView();
      toast('Share link revoked');
    } else {
      revBtn.disabled = false;
      toast(res.error || 'Could not revoke link.');
    }
  }
});

els.shareForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!shareModalFileObj) return;
  const target = shareModalFileObj;
  const isFolder = target.kind === 'folder';
  const access = els.shareForm.querySelector('input[name="share-access"]:checked')?.value || 'anyone';
  const allowedUsers = els.shareUsersInput.value.trim();
  const requireApproval = access === 'invite' ? !Boolean(els.shareNoApproval?.checked) : false;
  const expiresInHours = Number(els.shareExpiry.value) || 0;

  if (access === 'restricted' && !allowedUsers) {
    els.shareModalError.textContent = 'Enter at least one recipient @username (e.g. @alice or @alice_drive_bot).';
    els.shareModalError.hidden = false;
    els.shareUsersInput.focus();
    return;
  }
  els.shareModalError.hidden = true;
  setBusy(els.btnShareCreate, true, 'Creating…');

  try {
    if (isFolder) {
      const synced = await syncIndexBestEffort();
      if (!synced.ok) {
        els.shareModalError.textContent = synced.error || 'Could not sync folder index to Telegram.';
        els.shareModalError.hidden = false;
        return;
      }
    }

    const body = isFolder
      ? {
          kind: 'folder',
          folder_id: target.folder_id,
          folder_path: target.path,
          folder_name: target.name,
          file_name: target.name,
          storage_chat_id: String(state.storageChatId || ''),
          access,
          require_approval: requireApproval,
          allowed_users: access === 'restricted' ? allowedUsers : [],
          expires_in_hours: expiresInHours,
        }
      : {
          kind: 'file',
          file_internal_id: target.id,
          file_name: target.file_name,
          file_size: target.file_size,
          mime_type: target.mime_type || 'application/octet-stream',
          file_id: target.file_id || '',
          storage_chat_id: String(state.storageChatId || ''),
          chunk_count: Number(target.chunk_count) || 0,
          chunk_manifest: target.chunk_manifest || null,
          access,
          require_approval: requireApproval,
          allowed_users: access === 'restricted' ? allowedUsers : [],
          expires_in_hours: expiresInHours,
        };

    const res = await workerJson('/share/create', {
      method: 'POST',
      jsonBody: body,
    });
    if (!res.ok) {
      els.shareModalError.textContent = res.error || 'Could not create share link.';
      els.shareModalError.hidden = false;
      return;
    }
    const url = shareUrlFor(res.share.id);
    els.shareResultUrl.value = url;
    els.shareResult.hidden = false;
    state.sharedMine.unshift(res.share);
    renderExistingSharesForTarget(target);
    copyText(url, 'Share link created and copied!');
  } finally {
    setBusy(els.btnShareCreate, false);
  }
});

/* ---------------- Setup ---------------- */
function extractToken(raw) {
  const text = String(raw || '').trim();
  const m = text.match(TOKEN_SEARCH_RE);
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
  if (bot.username) {
    els.botTelegramLink.href = `https://t.me/${bot.username}`;
  }
  updateHandleUI();
}
els.btnCopyHandle.addEventListener('click', () => {
  const handle = state.verifiedUsername || state.bot?.username;
  if (handle) copyText(`@${handle}`, `Copied @${handle}`);
});
let setupChatPollTimer = null;
let setupChatFocusCleanup = null;
let setupChatPollInFlight = false;

function stopSetupChatPolling() {
  if (setupChatPollTimer) { clearInterval(setupChatPollTimer); setupChatPollTimer = null; }
  if (setupChatFocusCleanup) { setupChatFocusCleanup(); setupChatFocusCleanup = null; }
}

function startSetupChatPolling() {
  stopSetupChatPolling();
  const pollOnce = () => {
    if (els.setupView.hidden || els.step2.hidden || !state.token) {
      stopSetupChatPolling();
      return;
    }
    if (document.visibilityState === 'visible') {
      refreshChatsUI({ silent: true });
    }
  };
  setupChatPollTimer = setInterval(pollOnce, 2500);
  const onReturn = () => {
    if (document.visibilityState === 'visible') pollOnce();
  };
  document.addEventListener('visibilitychange', onReturn);
  window.addEventListener('focus', pollOnce);
  setupChatFocusCleanup = () => {
    document.removeEventListener('visibilitychange', onReturn);
    window.removeEventListener('focus', pollOnce);
  };
}

async function refreshChatsUI({ silent = false } = {}) {
  if (setupChatPollInFlight) return;
  setupChatPollInFlight = true;
  if (!silent) setBusy(els.btnRefreshChats, true, 'Refreshing…');
  try {
    const prevValue = els.chatsSelect.value;
    const json = await backendChats();
    const chats = json.ok ? [...(json.chats || [])] : [];
    const cached = await readDriveCache(state.tokenHash);
    if (cached?.storageChatId && !chats.some((c) => String(c.id) === String(cached.storageChatId))) {
      chats.unshift({
        id: String(cached.storageChatId),
        title: cached.storageChatTitle || `Saved chat (${cached.storageChatId})`,
      });
    }

    els.chatsSelect.innerHTML = '';
    if (chats.length) {
      const ph = document.createElement('option'); ph.value = ''; ph.textContent = 'Choose a chat'; els.chatsSelect.appendChild(ph);
      chats.forEach((c) => {
        const opt = document.createElement('option');
        opt.value = c.id; opt.dataset.title = c.title || '';
        opt.textContent = c.title || 'Chat'; els.chatsSelect.appendChild(opt);
      });
      const preferred = prevValue || state.storageChatId || cached?.storageChatId || (chats.length === 1 ? chats[0].id : '');
      if (preferred && chats.some((c) => String(c.id) === String(preferred))) els.chatsSelect.value = String(preferred);
      els.noChatsHelp.hidden = true; els.chatsSelect.disabled = false; els.btnSetup.disabled = false;
      stopSetupChatPolling();
      if (silent) toast(`Found chat “${chats[0].title}” — ready to open!`);
    } else {
      const opt = document.createElement('option'); opt.value = ''; opt.textContent = 'Waiting for /start in Telegram…'; opt.disabled = true; els.chatsSelect.appendChild(opt);
      els.noChatsHelp.hidden = false; els.chatsSelect.disabled = true; els.btnSetup.disabled = true;
      if (!json.ok && json.error && !silent) setupError(json.error);
      if (!els.setupView.hidden && !els.step2.hidden && !setupChatPollTimer) {
        startSetupChatPolling();
      }
    }
  } catch (e) {
    if (!silent) setupError('Network problem. Please try again.');
  } finally {
    setupChatPollInFlight = false;
    if (!silent) setBusy(els.btnRefreshChats, false);
  }
}
els.btnValidate.addEventListener('click', async () => {
  if (!WORKER_URL) return setupError(WORKER_CONFIG_HINT);
  const raw = els.tokenInput.value.trim();
  if (!raw) return setupError('Paste your bot token first.');
  const token = extractToken(raw); els.tokenInput.value = token;
  if (!TOKEN_RE.test(token)) return setupError("That isn't a token. Paste the one from @BotFather — it starts with numbers and a colon.");
  setupError(''); setBusy(els.btnValidate, true, 'Connecting…');
  try {
    const json = await backendValidate(token);
    if (!json.ok) return setupError(json.error || "Couldn't connect. Check the token and try again.");
    state.token = token;
    state.tokenHash = await computeTokenHash(token);
    applyBotIdentity(json.bot);
    saveSession();
    els.step1.hidden = true; els.step2.hidden = false;
    await refreshChatsUI(); els.chatsSelect.focus({ preventScroll: true });
  } catch (e) { setupError('Network problem. Please try again.'); }
  finally { setBusy(els.btnValidate, false); }
});
els.btnRefreshChats.addEventListener('click', () => refreshChatsUI());
els.btnCancelSetup.addEventListener('click', () => { stopSetupChatPolling(); els.step2.hidden = true; els.step1.hidden = false; els.tokenInput.focus({ preventScroll: true }); });
els.btnSetup.addEventListener('click', async () => {
  const chatId = els.chatsSelect.value;
  if (!chatId) return setupError('Choose a chat first.');
  stopSetupChatPolling();
  const opt = els.chatsSelect.options[els.chatsSelect.selectedIndex];
  const chatTitle = opt?.dataset.title || opt?.textContent || '';
  setBusy(els.btnSetup, true, 'Opening…');
  try {
    const json = await backendSelectChat(chatId, chatTitle);
    if (!json.ok) return setupError(json.error || 'Could not open Drive.');
    state.storageChatId = String(chatId);
    state.storageChatTitle = json.chat_title || chatTitle;
    autoVerifyAttempted = false;
    saveSession();
    els.setupShareBanner.hidden = true;

    // Automatically link personal Telegram @username from this private storage chat on first login.
    await tryAutoVerifyUsername();

    if (state.pendingShareId) {
      await openShareLanding(state.pendingShareId);
      return;
    }

    enterApp();
    fetchSharedLists();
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
  state.token = ''; state.tokenHash = ''; state.bot = null;
  state.storageChatId = null; state.storageChatTitle = null;
  state.indexMessageId = null; state.indexFileId = null; state.indexUpdatedAt = null;
  state.files = []; state.folderRecords = []; state.explicitFolders = [];
  state.chatMessages = []; state.chatUnread = 0; state.chatUpdateOffset = 0; stopChatPolling();
  state.sharedInbox = []; state.sharedMine = [];
  state.verifiedUsername = null; state.verificationEnabled = false; autoVerifyAttempted = false;
  imageBlobCache.clear(); imageCacheBytes = 0;
  state.currentPath = ''; state.mode = 'drive'; state.query = ''; state.appActive = false;
  clearSession(); closeSidebar(); closeMenu(); updateSharedBadge(); updateChatBadge();
  els.appView.hidden = true; els.shareView.hidden = true; els.setupView.hidden = false;
  els.setupShareBanner.hidden = true;
  els.step1.hidden = false; els.step2.hidden = true; els.tokenInput.value = '';
  if (els.tutorialVideo) { els.tutorialVideo.muted = true; els.tutorialVideo.play().catch(() => {}); }
});

/* ---------------- Folders, Shared view & rendering ---------------- */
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
function folderFileCount(path) { return state.files.filter((f) => f.folder_path && isUnder(f.folder_path, path)).length; }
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
    return { folders: [], files: [...state.files].sort((a, b) => String(b.uploaded_at || '').localeCompare(String(a.uploaded_at || ''))) };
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
  const isDrive = state.mode === 'drive' || Boolean(state.query);
  const isShared = state.mode === 'shared' && !state.query;
  const isRecent = state.mode === 'recent' && !state.query;
  const isChat = state.mode === 'chat' && !state.query;
  const isAppPending = state.mode === 'approvals-pending' && !state.query;
  const isAppGiven = state.mode === 'approvals-given' && !state.query;
  const isAppReceived = state.mode === 'approvals-received' && !state.query;
  els.navDrive.classList.toggle('is-active', isDrive);
  els.navShared.classList.toggle('is-active', isShared);
  els.navRecent.classList.toggle('is-active', isRecent);
  els.navChat?.classList.toggle('is-active', isChat);
  els.navApprovalsPending?.classList.toggle('is-active', isAppPending);
  els.navApprovalsGiven?.classList.toggle('is-active', isAppGiven);
  els.navApprovalsReceived?.classList.toggle('is-active', isAppReceived);
  els.mNavDrive.classList.toggle('is-active', isDrive);
  els.mNavShared.classList.toggle('is-active', isShared);
  els.mNavRecent.classList.toggle('is-active', isRecent);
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
      const active = state.mode === 'drive' && !state.query && state.currentPath && isUnder(state.currentPath, p);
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
  if (state.mode === 'shared') { els.breadcrumb.innerHTML = '<span>Shared</span>'; return; }
  if (state.mode === 'recent') { els.breadcrumb.innerHTML = '<span>Recent</span>'; return; }
  if (state.mode === 'chat') { els.breadcrumb.innerHTML = '<span>Bot Chat</span>'; return; }
  if (state.mode === 'approvals-pending') { els.breadcrumb.innerHTML = '<span>Pending approvals</span>'; return; }
  if (state.mode === 'approvals-given') { els.breadcrumb.innerHTML = '<span>Approvals given</span>'; return; }
  if (state.mode === 'approvals-received') { els.breadcrumb.innerHTML = '<span>Approvals received</span>'; return; }
  const parts = state.currentPath ? state.currentPath.split('/') : [];
  let html = `<button type="button" class="max-w-[8rem] truncate rounded-lg px-1 hover:bg-black/5 dark:hover:bg-white/10 ${parts.length ? 'opacity-70 max-sm:hidden' : ''}" data-crumb="">My Drive</button>`;
  parts.forEach((part, i) => {
    const path = parts.slice(0, i + 1).join('/');
    const last = i === parts.length - 1;
    html += `<span class="crumb-sep max-sm:hidden" aria-hidden="true">›</span><button type="button" class="${last ? 'max-w-[16rem]' : 'max-w-[8rem] sm:max-w-[10rem] max-sm:hidden'} truncate rounded-lg px-1 hover:bg-black/5 dark:hover:bg-white/10" data-crumb="${esc(path)}">${esc(part)}</button>`;
  });
  els.breadcrumb.innerHTML = html;
}
function renderSharedView() {
  const isInbox = state.sharedSubTab === 'inbox';
  els.tabSharedInbox.classList.toggle('is-active', isInbox);
  els.tabSharedInbox.setAttribute('aria-selected', String(isInbox));
  els.tabSharedMine.classList.toggle('is-active', !isInbox);
  els.tabSharedMine.setAttribute('aria-selected', String(!isInbox));

  const list = isInbox ? state.sharedInbox : state.sharedMine;
  if (!list.length) {
    els.sharedList.innerHTML = `
      <div class="grid place-items-center rounded-2xl bg-white px-6 py-16 text-center ring-1 ring-black/5 dark:bg-[#1f1f1f] dark:ring-white/10">
        <p class="text-lg font-medium">${isInbox ? 'Nothing shared with you yet' : 'No active shared links'}</p>
        <p class="mt-1 max-w-sm text-sm text-[#5f6368] dark:text-[#9aa0a6]">
          ${isInbox
            ? (state.verifiedUsername
                ? `Ask another user to share a file with @${esc(state.verifiedUsername)} and it will appear here.`
                : (state.verificationEnabled
                    ? `Tap “Verify your @username” above so friends can share files to your personal Telegram handle (or share your bot handle @${esc(state.bot?.username || '')}).`
                    : (state.bot?.username ? `Ask another user to share a file with @${esc(state.bot.username)} and it will appear here.` : 'Private files shared with you will appear here.')))
            : 'Open any file’s ⋮ menu and tap Share to create a link.'}
        </p>
      </div>
    `;
    return;
  }

  els.sharedList.innerHTML = `<div class="overflow-hidden rounded-2xl bg-white ring-1 ring-black/5 dark:bg-[#1f1f1f] dark:ring-white/10 divide-y divide-black/5 dark:divide-white/10">
    ${list.map((s) => {
      const meta = s.meta || {};
      const isFolderShare = s.kind === 'folder' || meta.kind === 'folder';
      const sizeBit = isFolderShare ? 'Live folder' : formatSize(meta.file_size);
      const sub = isInbox
        ? `From @${s.owner_username || 'user'} · ${sizeBit} · ${formatDate(s.created_at)}`
        : `${describeShareAccess(s)} · ${sizeBit} · ${formatExpiry(s.expires_at)}`;
      return `
        <div class="px-4 py-3">
          <div class="file-row flex flex-wrap items-center gap-3 sm:flex-nowrap">
            <button type="button" class="flex min-w-0 flex-1 items-center gap-3 text-left" data-open-share="${esc(s.id)}" data-share-list="${isInbox ? 'inbox' : 'mine'}">
              ${isFolderShare ? folderSVG('size-9') : fileSVG(meta, 'size-9')}
              <span class="min-w-0 flex-1">
                <span class="block truncate text-[15px] font-medium">${esc(meta.file_name || (isFolderShare ? 'Shared folder' : 'Shared file'))}</span>
                <span class="block truncate text-xs text-[#5f6368] dark:text-[#9aa0a6]">${esc(sub)}</span>
              </span>
            </button>
            <div class="flex shrink-0 items-center gap-1.5">
              ${isInbox
                ? (isFolderShare
                    ? `<button type="button" data-open-share="${esc(s.id)}" data-share-list="inbox" class="viewer-chip !border-[#0b57d0] !text-[#0b57d0] dark:!text-[#a8c7fa]">Open folder</button>`
                    : `<button type="button" data-save-share="${esc(s.id)}" class="viewer-chip !border-[#0b57d0] !text-[#0b57d0] dark:!text-[#a8c7fa]">Save to Drive</button>
                       <button type="button" data-dl-share="${esc(s.id)}" class="viewer-chip">Download</button>`)
                : `<button type="button" data-copy-share-row="${esc(s.id)}" class="viewer-chip">Copy link</button>
                   <button type="button" data-revoke-share-row="${esc(s.id)}" class="viewer-chip !text-[#b3261e] dark:!text-[#f2b8b5]">Revoke</button>`}
            </div>
          </div>
          ${!isInbox ? renderInviteApprovalBlock(s) : ''}
        </div>
      `;
    }).join('')}
  </div>`;
}
els.tabSharedInbox.addEventListener('click', () => { state.sharedSubTab = 'inbox'; renderSharedView(); });
els.tabSharedMine.addEventListener('click', () => { state.sharedSubTab = 'mine'; renderSharedView(); });
els.sharedList.addEventListener('click', async (e) => {
  if (await handleInviteAdminClick(e)) return;
  const openBtn = e.target.closest('[data-open-share]');
  if (openBtn) {
    const src = openBtn.dataset.shareList === 'mine' ? state.sharedMine : state.sharedInbox;
    const share = src.find((s) => s.id === openBtn.dataset.openShare);
    if (!share) return;
    if (share.kind === 'folder' || share.meta?.kind === 'folder') {
      openShareLanding(share.id);
      return;
    }
    if (share.kind === 'folder' || share.meta?.kind === 'folder') {
      openShareLanding(share.id);
      return;
    }
    if (isPreviewable(share.meta || {})) {
      let gallery = null;
      if (window.TGViewer?.detectKind?.(share.meta || {}) === 'image') {
        const shareImages = src.filter((s) => window.TGViewer.detectKind(s.meta || {}) === 'image');
        const idx = shareImages.findIndex((s) => s.id === share.id);
        if (shareImages.length > 1 && idx >= 0) {
          gallery = {
            index: idx,
            items: shareImages.map((s) => ({
              file: s.meta,
              cacheKey: `share:${s.id}`,
              blobFetcher: (onProgress, signal) => fetchSharedFileBlob(s, { onProgress, signal }),
              onDownload: () => downloadSharedFile(s),
            })),
          };
        }
      }
      openPreview(share.meta, {
        cacheKey: `share:${share.id}`,
        blobFetcher: (onProgress, signal) => fetchSharedFileBlob(share, { onProgress, signal }),
        streamUrlFetcher: () => createShareStreamUrl(share),
        onDownload: () => downloadSharedFile(share),
        gallery,
      });
    } else {
      downloadSharedFile(share);
    }
    return;
  }
  const saveBtn = e.target.closest('[data-save-share]');
  if (saveBtn) {
    const share = state.sharedInbox.find((s) => s.id === saveBtn.dataset.saveShare);
    if (share) await saveSharedToMyDrive(share, saveBtn);
    return;
  }
  const dlBtn = e.target.closest('[data-dl-share]');
  if (dlBtn) {
    const share = state.sharedInbox.find((s) => s.id === dlBtn.dataset.dlShare);
    if (share) downloadSharedFile(share);
    return;
  }
  const copyBtn = e.target.closest('[data-copy-share-row]');
  if (copyBtn) {
    copyText(shareUrlFor(copyBtn.dataset.copyShareRow), 'Share link copied');
    return;
  }
  const revBtn = e.target.closest('[data-revoke-share-row]');
  if (revBtn) {
    const id = revBtn.dataset.revokeShareRow;
    revBtn.disabled = true;
    const res = await workerJson(`/share/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (res.ok) {
      state.sharedMine = state.sharedMine.filter((s) => s.id !== id);
      updateSharedBadge();
      renderSharedView();
      toast('Share link revoked');
    } else {
      revBtn.disabled = false;
      toast(res.error || 'Could not revoke link.');
    }
  }
});

function metaFor(item) {
  if (item.kind === 'folder') {
    const n = folderFileCount(item.path);
    return n ? `${n} file${n === 1 ? '' : 's'}` : 'Empty';
  }
  const bits = [];
  if (isLinkedShareFile(item)) {
    bits.push(item.shared_ref.owner_username ? `Linked · @${item.shared_ref.owner_username}` : 'Linked');
  }
  bits.push(formatDate(item.uploaded_at), formatSize(item.file_size));
  if ((state.mode === 'recent' || state.query) && item.folder_path) bits.push(item.folder_path);
  return bits.join(' · ');
}
function moreButton(item, inline = false) {
  const key = item.kind === 'folder' ? `folder:${item.path}` : `file:${item.id}`;
  const pos = inline ? 'shrink-0 !size-10 -mr-1.5' : 'absolute right-1 top-1 !size-10';
  return `<button type="button" class="icon-btn more-btn ${pos}" data-more="${esc(key)}" aria-label="More actions for ${esc(item.kind === 'folder' ? item.name : item.file_name)}" aria-haspopup="menu"><svg class="size-6" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19" r="1.8"/></svg></button>`;
}
function renderItemList(items, container) {
  container.innerHTML = `<div class="overflow-hidden rounded-2xl bg-white ring-1 ring-black/5 dark:bg-[#1f1f1f] dark:ring-white/10">
    <div class="hidden grid-cols-[minmax(0,1fr)_10rem_7rem_3rem] gap-3 border-b border-[#e0e3e7] px-4 py-2.5 text-xs font-medium text-[#80868b] md:grid dark:border-white/10" aria-hidden="true"><span>Name</span><span>Modified</span><span>Size</span><span></span></div>
    ${items.map((item) => {
      const isFolder = item.kind === 'folder';
      const isLinked = !isFolder && isLinkedShareFile(item);
      const name = isFolder ? item.name : item.file_name;
      const date = isFolder ? '' : (item.uploaded_at || '');
      const size = isFolder ? '' : formatSize(item.file_size);
      const linkedPill = isLinked
        ? `<span class="hidden shrink-0 rounded-full bg-[#edf2fc] px-2 py-0.5 text-[10px] font-medium text-[#0b57d0] md:inline-block dark:bg-[#004a77]/60 dark:text-[#a8c7fa]" title="Instant linked file — use ⋮ → Make own copy to store permanently in your Telegram">Linked</span>`
        : '';
      return `<div class="file-row drop-target relative flex min-h-16 cursor-pointer items-center gap-3 px-3 py-2 sm:px-4 ${isFolder ? 'drop-folder' : ''}" role="button" tabindex="0" data-open-kind="${item.kind}" data-open-path="${esc(isFolder ? item.path : '')}" data-open-id="${esc(isFolder ? '' : item.id)}" aria-label="${esc(name)}">
        ${isFolder ? folderSVG('size-9') : fileSVG(item, 'size-9')}
        <span class="min-w-0 flex-1"><span class="flex items-center gap-1.5"><span class="truncate text-[15px]">${esc(name)}</span>${linkedPill}</span><span class="block truncate text-xs text-[#80868b] md:hidden">${esc(metaFor(item))}</span></span>
        <span class="hidden w-40 truncate text-sm text-[#5f6368] md:block dark:text-[#9aa0a6]">${esc(isFolder ? metaFor(item) : formatDate(date))}</span>
        <span class="hidden w-20 text-sm text-[#5f6368] md:block dark:text-[#9aa0a6]">${esc(size)}</span>
        ${moreButton(item, true)}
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
  const showShared = state.mode === 'shared' && !state.query;
  const showChat = state.mode === 'chat' && !state.query;
  const showApprovals = state.mode.startsWith('approvals-') && !state.query;
  els.sharedSection.hidden = !showShared;
  if (els.chatSection) els.chatSection.hidden = !showChat;
  if (els.approvalsSection) els.approvalsSection.hidden = !showApprovals;
  els.content.hidden = showShared || showChat || showApprovals;
  els.layoutToggle.hidden = showShared || showChat || showApprovals;
  if (showShared) {
    renderSharedView();
    els.btnClearSearch.hidden = true;
    return;
  }
  if (showChat) {
    renderChatView();
    els.btnClearSearch.hidden = true;
    return;
  }
  if (showApprovals) {
    renderApprovalsView();
    els.btnClearSearch.hidden = true;
    return;
  }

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
function goDrive(path = '') { stopChatPolling(); state.mode = 'drive'; state.currentPath = path; state.query = ''; els.searchInput.value = ''; closeSidebar(); renderAll(); window.scrollTo({ top: 0 }); }
async function goShared() {
  stopChatPolling();
  state.mode = 'shared'; state.query = ''; els.searchInput.value = ''; closeSidebar(); renderAll(); window.scrollTo({ top: 0 });
  await fetchSharedLists();
  if (state.mode === 'shared') renderSharedView();
}
function goRecent() { stopChatPolling(); state.mode = 'recent'; state.query = ''; els.searchInput.value = ''; closeSidebar(); renderAll(); window.scrollTo({ top: 0 }); }
async function goChat() {
  state.mode = 'chat'; state.query = ''; els.searchInput.value = ''; state.chatUnread = 0;
  updateChatBadge(); closeSidebar(); renderAll(); window.scrollTo({ top: 0 });
  startChatPolling();
  await pollBotChat({ forceScroll: true });
}
async function goApprovals(tab = 'pending') {
  stopChatPolling();
  state.mode = `approvals-${tab}`;
  state.query = '';
  els.searchInput.value = '';
  if (tab !== 'received') newApprovalKeysOnVisit = new Set();
  closeSidebar();
  renderAll();
  window.scrollTo({ top: 0 });
  await fetchSharedLists();
  if (tab === 'received' && state.mode === 'approvals-received') {
    markReceivedApprovalsSeen();
  }
  if (state.mode === `approvals-${tab}`) renderApprovalsView();
}
els.navDrive.addEventListener('click', () => goDrive(''));
els.mNavDrive.addEventListener('click', () => goDrive(''));
els.navShared.addEventListener('click', goShared);
els.mNavShared.addEventListener('click', goShared);
els.navRecent.addEventListener('click', goRecent);
els.mNavRecent.addEventListener('click', goRecent);
els.navChat?.addEventListener('click', goChat);
els.navApprovalsPending?.addEventListener('click', () => goApprovals('pending'));
els.navApprovalsGiven?.addEventListener('click', () => goApprovals('given'));
els.navApprovalsReceived?.addEventListener('click', () => goApprovals('received'));
els.tabApprovalsPending?.addEventListener('click', () => goApprovals('pending'));
els.tabApprovalsGiven?.addEventListener('click', () => goApprovals('given'));
els.tabApprovalsReceived?.addEventListener('click', () => goApprovals('received'));

/* ---------------- Dedicated Approvals Pages ---------------- */
function renderApprovalsView() {
  if (!els.approvalsList) return;
  const isPending = state.mode === 'approvals-pending';
  const isGiven = state.mode === 'approvals-given';
  const isReceived = state.mode === 'approvals-received';

  els.tabApprovalsPending?.classList.toggle('is-active', isPending);
  els.tabApprovalsPending?.setAttribute('aria-selected', String(isPending));
  els.tabApprovalsGiven?.classList.toggle('is-active', isGiven);
  els.tabApprovalsGiven?.setAttribute('aria-selected', String(isGiven));
  els.tabApprovalsReceived?.classList.toggle('is-active', isReceived);
  els.tabApprovalsReceived?.setAttribute('aria-selected', String(isReceived));
  if (els.approvalsActions) els.approvalsActions.innerHTML = '';

  if (isPending) {
    const rows = [];
    for (const share of state.sharedMine) {
      if (share.access !== 'invite' || !Array.isArray(share.pending_requests)) continue;
      for (const req of share.pending_requests) {
        rows.push({ share, req });
      }
    }
    rows.sort((a, b) => String(b.req.requested_at || '').localeCompare(String(a.req.requested_at || '')));

    if (rows.length >= 2 && els.approvalsActions) {
      els.approvalsActions.innerHTML = '<button type="button" id="btn-approve-all" class="rounded-full bg-[#188038] px-4 py-1.5 text-xs font-medium text-white hover:bg-[#137333]">Approve all</button>';
    }

    if (!rows.length) {
      els.approvalsList.innerHTML = `
        <div class="grid place-items-center rounded-2xl bg-white px-6 py-16 text-center ring-1 ring-black/5 dark:bg-[#1f1f1f] dark:ring-white/10">
          <p class="text-lg font-medium">No pending approvals</p>
          <p class="mt-1 max-w-sm text-sm text-[#5f6368] dark:text-[#9aa0a6]">When someone requests access to one of your invite links, you can approve or deny them right here.</p>
        </div>`;
      return;
    }

    els.approvalsList.innerHTML = `<div class="overflow-hidden rounded-2xl bg-white ring-1 ring-black/5 divide-y divide-black/5 dark:bg-[#1f1f1f] dark:ring-white/10 dark:divide-white/10">
      ${rows.map(({ share, req }) => {
        const meta = share.meta || {};
        return `
          <div class="flex flex-wrap items-center gap-3 px-4 py-3.5 sm:flex-nowrap">
            <button type="button" class="flex min-w-0 flex-1 items-center gap-3 text-left" data-open-share="${esc(share.id)}" data-share-list="mine">
              ${fileSVG(meta, 'size-9')}
              <span class="min-w-0 flex-1">
                <span class="block truncate text-[15px] font-medium">${esc(meta.file_name || 'Shared file')}</span>
                <span class="block truncate text-xs text-[#5f6368] dark:text-[#9aa0a6]">
                  <strong class="text-[#b06000] dark:text-[#fdd663]">@${esc(req.username || 'user')}</strong> requested access${req.requested_at ? ` · ${esc(formatDate(req.requested_at))}` : ''} · ${esc(formatSize(meta.file_size))}
                </span>
              </span>
            </button>
            <div class="flex shrink-0 items-center gap-2">
              <button type="button" data-invite-act="approve" data-share-id="${esc(share.id)}" data-req-hash="${esc(req.hash)}" data-req-user="${esc(req.username || '')}" class="h-9 rounded-full bg-[#188038] px-4 text-xs font-medium text-white hover:bg-[#137333]">Approve</button>
              <button type="button" data-invite-act="deny" data-share-id="${esc(share.id)}" data-req-hash="${esc(req.hash)}" data-req-user="${esc(req.username || '')}" class="h-9 rounded-full bg-black/5 px-3.5 text-xs font-medium text-[#b3261e] hover:bg-black/10 dark:bg-white/10 dark:text-[#f2b8b5]">Deny</button>
            </div>
          </div>`;
      }).join('')}
    </div>`;
    return;
  }

  if (isGiven) {
    const inviteShares = state.sharedMine.filter((s) => s.access === 'invite');
    const approvedRows = [];
    for (const share of inviteShares) {
      for (const u of (share.approved_users || [])) {
        approvedRows.push({ share, user: u });
      }
    }
    approvedRows.sort((a, b) => String(b.user.approved_at || '').localeCompare(String(a.user.approved_at || '')));

    if (!approvedRows.length && !inviteShares.length) {
      els.approvalsList.innerHTML = `
        <div class="grid place-items-center rounded-2xl bg-white px-6 py-16 text-center ring-1 ring-black/5 dark:bg-[#1f1f1f] dark:ring-white/10">
          <p class="text-lg font-medium">No approvals given yet</p>
          <p class="mt-1 max-w-sm text-sm text-[#5f6368] dark:text-[#9aa0a6]">Create an Invite link from any file’s ⋮ Share menu. People you approve (or auto-approve) will appear here so you can manage or revoke access anytime.</p>
        </div>`;
      return;
    }

    const sections = [];
    if (approvedRows.length) {
      sections.push(`
        <div class="overflow-hidden rounded-2xl bg-white ring-1 ring-black/5 divide-y divide-black/5 dark:bg-[#1f1f1f] dark:ring-white/10 dark:divide-white/10">
          ${approvedRows.map(({ share, user }) => {
            const meta = share.meta || {};
            const isF = share.kind === 'folder' || meta.kind === 'folder';
            const modeText = share.require_approval === false ? 'Auto-approved' : 'Approved';
            return `
              <div class="flex flex-wrap items-center gap-3 px-4 py-3.5 sm:flex-nowrap">
                <button type="button" class="flex min-w-0 flex-1 items-center gap-3 text-left" data-open-share="${esc(share.id)}" data-share-list="mine">
                  ${isF ? folderSVG('size-9') : fileSVG(meta, 'size-9')}
                  <span class="min-w-0 flex-1">
                    <span class="block truncate text-[15px] font-medium">${esc(meta.file_name || (isF ? 'Shared folder' : 'Shared file'))}</span>
                    <span class="block truncate text-xs text-[#5f6368] dark:text-[#9aa0a6]">
                      <strong class="text-[#137333] dark:text-[#81c995]">@${esc(user.username || 'user')}</strong> · ${modeText}${user.approved_at ? ` · ${esc(formatDate(user.approved_at))}` : ''} · ${esc(formatExpiry(share.expires_at))}
                    </span>
                  </span>
                </button>
                <div class="flex shrink-0 items-center gap-1.5">
                  <button type="button" data-copy-share-row="${esc(share.id)}" class="viewer-chip">Copy link</button>
                  <button type="button" data-invite-act="deny" data-share-id="${esc(share.id)}" data-req-hash="${esc(user.hash)}" data-req-user="${esc(user.username || '')}" class="viewer-chip !text-[#b3261e] dark:!text-[#f2b8b5]">Revoke access</button>
                </div>
              </div>`;
          }).join('')}
        </div>`);
    } else {
      sections.push(`
        <div class="rounded-2xl bg-white px-6 py-8 text-center text-sm text-[#5f6368] ring-1 ring-black/5 dark:bg-[#1f1f1f] dark:text-[#9aa0a6] dark:ring-white/10">
          No one has been approved on your active invite links yet.
        </div>`);
    }

    if (inviteShares.length) {
      sections.push(`
        <div class="mt-5">
          <h3 class="mb-2 px-1 text-xs font-medium uppercase tracking-wider text-[#80868b]">Active invite links (${inviteShares.length})</h3>
          <div class="overflow-hidden rounded-2xl bg-white ring-1 ring-black/5 divide-y divide-black/5 dark:bg-[#1f1f1f] dark:ring-white/10 dark:divide-white/10">
            ${inviteShares.map((s) => {
              const meta = s.meta || {};
              const isF = s.kind === 'folder' || meta.kind === 'folder';
              return `
                <div class="px-4 py-3">
                  <div class="flex flex-wrap items-center gap-3 sm:flex-nowrap">
                    <button type="button" class="flex min-w-0 flex-1 items-center gap-3 text-left" data-open-share="${esc(s.id)}" data-share-list="mine">
                      ${isF ? folderSVG('size-8') : fileSVG(meta, 'size-8')}
                      <span class="min-w-0 flex-1">
                        <span class="block truncate text-sm font-medium">${esc(meta.file_name || (isF ? 'Shared folder' : 'Shared file'))}</span>
                        <span class="block truncate text-xs text-[#5f6368] dark:text-[#9aa0a6]">${esc(describeShareAccess(s))} · ${esc(formatExpiry(s.expires_at))}</span>
                      </span>
                    </button>
                    <div class="flex shrink-0 items-center gap-1.5">
                      <button type="button" data-copy-share-row="${esc(s.id)}" class="viewer-chip">Copy link</button>
                      <button type="button" data-revoke-share-row="${esc(s.id)}" class="viewer-chip !text-[#b3261e] dark:!text-[#f2b8b5]">Revoke</button>
                    </div>
                  </div>
                  ${renderInviteApprovalBlock(s)}
                </div>`;
            }).join('')}
          </div>
        </div>`);
    }
    els.approvalsList.innerHTML = sections.join('');
    return;
  }

  // Approvals received
  const received = getReceivedApprovals();
  if (!received.length) {
    els.approvalsList.innerHTML = `
      <div class="grid place-items-center rounded-2xl bg-white px-6 py-16 text-center ring-1 ring-black/5 dark:bg-[#1f1f1f] dark:ring-white/10">
        <p class="text-lg font-medium">No approvals received yet</p>
        <p class="mt-1 max-w-sm text-sm text-[#5f6368] dark:text-[#9aa0a6]">Invite links that owners approve for you (or auto-approved invites you opened) will appear here.</p>
      </div>`;
    return;
  }

  els.approvalsList.innerHTML = `<div class="overflow-hidden rounded-2xl bg-white ring-1 ring-black/5 divide-y divide-black/5 dark:bg-[#1f1f1f] dark:ring-white/10 dark:divide-white/10">
    ${received.map((s) => {
      const meta = s.meta || {};
      const isF = s.kind === 'folder' || meta.kind === 'folder';
      const isNew = newApprovalKeysOnVisit.has(approvalSeenId(s));
      const when = s.approved_at || s.created_at;
      const modeLabel = s.require_approval === false ? 'Auto-approved' : 'Approved';
      return `
        <div class="file-row flex flex-wrap items-center gap-3 px-4 py-3.5 sm:flex-nowrap">
          <button type="button" class="flex min-w-0 flex-1 items-center gap-3 text-left" data-open-share="${esc(s.id)}" data-share-list="inbox">
            ${isF ? folderSVG('size-9') : fileSVG(meta, 'size-9')}
            <span class="min-w-0 flex-1">
              <span class="flex items-center gap-2">
                <span class="truncate text-[15px] font-medium">${esc(meta.file_name || (isF ? 'Shared folder' : 'Shared file'))}</span>
                ${isNew ? '<span class="shrink-0 rounded-full bg-[#188038] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">New</span>' : ''}
              </span>
              <span class="block truncate text-xs text-[#5f6368] dark:text-[#9aa0a6]">
                ${modeLabel} by <strong>@${esc(s.owner_username || 'owner')}</strong> · ${isF ? 'Live folder' : esc(formatSize(meta.file_size))}${when ? ` · ${esc(formatDate(when))}` : ''}
              </span>
            </span>
          </button>
          <div class="flex shrink-0 items-center gap-1.5">
            ${isF
              ? `<button type="button" data-open-share="${esc(s.id)}" data-share-list="inbox" class="viewer-chip !border-[#0b57d0] !text-[#0b57d0] dark:!text-[#a8c7fa]">Open folder</button>`
              : `<button type="button" data-save-share="${esc(s.id)}" class="viewer-chip !border-[#0b57d0] !text-[#0b57d0] dark:!text-[#a8c7fa]">Save to Drive</button>
                 <button type="button" data-dl-share="${esc(s.id)}" class="viewer-chip">Download</button>`}
          </div>
        </div>`;
    }).join('')}
  </div>`;
}

els.approvalsActions?.addEventListener('click', async (e) => {
  const btn = e.target.closest('#btn-approve-all');
  if (!btn) return;
  setBusy(btn, true, 'Approving…');
  try {
    const pendingItems = [];
    for (const s of state.sharedMine) {
      if (s.access === 'invite' && Array.isArray(s.pending_requests)) {
        for (const r of s.pending_requests) pendingItems.push({ shareId: s.id, req: r });
      }
    }
    await Promise.all(pendingItems.map(({ shareId, req }) =>
      workerJson(`/share/${encodeURIComponent(shareId)}/approve`, {
        method: 'POST',
        jsonBody: { requester_hash: req.hash, action: 'approve', username: req.username || '' },
      })
    ));
    await fetchSharedLists();
    renderApprovalsView();
    toast(`Approved ${pendingItems.length} request${pendingItems.length === 1 ? '' : 's'}`);
  } finally {
    setBusy(btn, false);
  }
});

els.approvalsList?.addEventListener('click', async (e) => {
  if (await handleInviteAdminClick(e)) return;
  const openBtn = e.target.closest('[data-open-share]');
  if (openBtn) {
    const src = openBtn.dataset.shareList === 'mine' ? state.sharedMine : state.sharedInbox;
    const share = src.find((s) => s.id === openBtn.dataset.openShare);
    if (!share) return;
    if (share.kind === 'folder' || share.meta?.kind === 'folder') {
      openShareLanding(share.id);
      return;
    }
    if (isPreviewable(share.meta || {})) {
      openPreview(share.meta, {
        cacheKey: `share:${share.id}`,
        blobFetcher: (onProgress, signal) => fetchSharedFileBlob(share, { onProgress, signal }),
        streamUrlFetcher: () => createShareStreamUrl(share),
        onDownload: () => downloadSharedFile(share),
      });
    } else {
      downloadSharedFile(share);
    }
    return;
  }
  const saveBtn = e.target.closest('[data-save-share]');
  if (saveBtn) {
    const share = state.sharedInbox.find((s) => s.id === saveBtn.dataset.saveShare);
    if (share) await saveSharedToMyDrive(share, saveBtn);
    return;
  }
  const dlBtn = e.target.closest('[data-dl-share]');
  if (dlBtn) {
    const share = state.sharedInbox.find((s) => s.id === dlBtn.dataset.dlShare);
    if (share) downloadSharedFile(share);
    return;
  }
  const copyBtn = e.target.closest('[data-copy-share-row]');
  if (copyBtn) {
    copyText(shareUrlFor(copyBtn.dataset.copyShareRow), 'Invite link copied');
    return;
  }
  const revBtn = e.target.closest('[data-revoke-share-row]');
  if (revBtn) {
    const id = revBtn.dataset.revokeShareRow;
    revBtn.disabled = true;
    const res = await workerJson(`/share/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (res.ok) {
      state.sharedMine = state.sharedMine.filter((s) => s.id !== id);
      updateSharedBadge();
      renderApprovalsView();
      toast('Invite link revoked');
    } else {
      revBtn.disabled = false;
      toast(res.error || 'Could not revoke link.');
    }
  }
});

// Background polling for live pending approvals & newly received approval badges
setInterval(async () => {
  if (!state.appActive || !state.token || document.visibilityState !== 'visible') return;
  await fetchSharedLists();
  if (state.mode === 'shared') renderSharedView();
  else if (state.mode.startsWith('approvals-')) {
    if (state.mode === 'approvals-received') markReceivedApprovalsSeen();
    renderApprovalsView();
  }
}, 30000);
document.addEventListener('visibilitychange', async () => {
  if (!state.appActive || !state.token || document.visibilityState !== 'visible') return;
  await fetchSharedLists();
  if (state.mode === 'shared') renderSharedView();
  else if (state.mode.startsWith('approvals-')) {
    if (state.mode === 'approvals-received') markReceivedApprovalsSeen();
    renderApprovalsView();
  }
});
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
els.btnRefresh.addEventListener('click', async () => {
  if (state.mode === 'chat') {
    await pollBotChat({ forceScroll: false });
    toast('Chat synced');
    return;
  }
  if (state.mode.startsWith('approvals-')) {
    await fetchSharedLists();
    if (state.mode === 'approvals-received') markReceivedApprovalsSeen();
    renderApprovalsView();
    toast('Approvals updated');
    return;
  }
  await loadData({ forceRemote: true });
  toast('Updated');
});

/* ---------------- Bot Chat (Live Two-Way Telegram Chat) ---------------- */
let chatPollTimer = null;
let chatPollInFlight = false;
let chatIndexSyncTimer = null;

function updateChatBadge() {
  if (!els.chatBadge) return;
  const n = state.chatUnread || 0;
  els.chatBadge.textContent = n > 99 ? '99+' : String(n);
  els.chatBadge.hidden = n <= 0;
}

function scheduleChatIndexSync() {
  clearTimeout(chatIndexSyncTimer);
  chatIndexSyncTimer = setTimeout(() => {
    if (state.token && state.storageChatId) syncIndexBestEffort().catch(() => {});
  }, 2500);
}

function parseTelegramMessageToChatEntry(msg, fallbackChatId = '') {
  if (!msg || typeof msg !== 'object') return null;
  const mid = Number(msg.message_id);
  const cid = String(msg.chat?.id ?? fallbackChatId ?? '');
  if (!Number.isInteger(mid) || mid <= 0 || !cid) return null;

  // Ignore internal Drive index & multi-chunk binary part uploads in the chat feed.
  const docName = String(msg.document?.file_name || '');
  const caption = String(msg.caption || '');
  if (docName === INDEX_FILE_NAME || caption === INDEX_CAPTION_MARKER) return null;
  if (/\.part\d{4}\.bin$/i.test(docName)) return null;

  let attachment = null;
  if (msg.document?.file_id) {
    attachment = {
      kind: 'document',
      file_id: String(msg.document.file_id),
      file_name: docName || 'document',
      file_size: Number(msg.document.file_size) || 0,
      mime_type: String(msg.document.mime_type || 'application/octet-stream'),
    };
  } else if (Array.isArray(msg.photo) && msg.photo.length) {
    const largest = msg.photo[msg.photo.length - 1];
    attachment = {
      kind: 'photo',
      file_id: String(largest.file_id),
      file_name: `photo_${mid}.jpg`,
      file_size: Number(largest.file_size) || 0,
      mime_type: 'image/jpeg',
    };
  } else if (msg.video?.file_id) {
    attachment = {
      kind: 'video',
      file_id: String(msg.video.file_id),
      file_name: String(msg.video.file_name || `video_${mid}.mp4`),
      file_size: Number(msg.video.file_size) || 0,
      mime_type: String(msg.video.mime_type || 'video/mp4'),
    };
  } else if (msg.audio?.file_id) {
    attachment = {
      kind: 'audio',
      file_id: String(msg.audio.file_id),
      file_name: String(msg.audio.file_name || msg.audio.title || `audio_${mid}.mp3`),
      file_size: Number(msg.audio.file_size) || 0,
      mime_type: String(msg.audio.mime_type || 'audio/mpeg'),
    };
  } else if (msg.voice?.file_id) {
    attachment = {
      kind: 'voice',
      file_id: String(msg.voice.file_id),
      file_name: `voice_${mid}.ogg`,
      file_size: Number(msg.voice.file_size) || 0,
      mime_type: String(msg.voice.mime_type || 'audio/ogg'),
    };
  } else if (msg.animation?.file_id) {
    attachment = {
      kind: 'video',
      file_id: String(msg.animation.file_id),
      file_name: String(msg.animation.file_name || `animation_${mid}.mp4`),
      file_size: Number(msg.animation.file_size) || 0,
      mime_type: String(msg.animation.mime_type || 'video/mp4'),
    };
  }

  const text = String(msg.text || caption || (msg.sticker ? `${msg.sticker.emoji || '🏷️'} Sticker` : '')).trim();
  if (!text && !attachment) return null;

  const isFromBot = Boolean(msg.from?.is_bot && state.bot?.id && Number(msg.from.id) === Number(state.bot.id));
  const senderName = isFromBot
    ? (state.bot?.first_name || state.bot?.username || 'Bot')
    : ([msg.from?.first_name, msg.from?.last_name].filter(Boolean).join(' ') || (msg.from?.username ? `@${msg.from.username}` : 'Telegram'));

  return {
    message_id: mid,
    chat_id: cid,
    direction: isFromBot ? 'out' : 'in',
    sender: senderName,
    text,
    date: Number(msg.date) ? Number(msg.date) * 1000 : Date.now(),
    attachment,
  };
}

function formatChatDay(ms) {
  const d = new Date(ms);
  const now = new Date();
  const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  if (sameDay(d, now)) return 'Today';
  const yest = new Date(now); yest.setDate(now.getDate() - 1);
  if (sameDay(d, yest)) return 'Yesterday';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: d.getFullYear() !== now.getFullYear() ? 'numeric' : undefined });
}

function formatChatTime(ms) {
  try { return new Date(ms).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }); }
  catch (e) { return ''; }
}

function renderChatView({ forceScroll = false } = {}) {
  if (!els.chatMessages) return;
  const chatName = state.storageChatTitle || (state.bot?.username ? `@${state.bot.username}` : 'Bot Chat');
  if (els.chatHeaderTitle) els.chatHeaderTitle.textContent = chatName;
  if (els.chatHeaderAvatar) els.chatHeaderAvatar.textContent = (chatName.trim()[0] || 'B').toUpperCase();
  if (els.chatHeaderSub) {
    els.chatHeaderSub.textContent = state.bot?.username ? `@${state.bot.username} · Live sync` : 'Live sync with Telegram';
  }
  if (els.btnChatOpenTg && state.bot?.username) {
    els.btnChatOpenTg.href = `https://t.me/${state.bot.username}`;
  }

  const box = els.chatMessages;
  const wasNearBottom = forceScroll || (box.scrollHeight - box.scrollTop - box.clientHeight < 90);

  const msgs = state.chatMessages.filter((m) => !state.storageChatId || String(m.chat_id) === String(state.storageChatId));
  if (!msgs.length) {
    box.innerHTML = `
      <div class="mx-auto my-8 max-w-md rounded-2xl bg-white p-6 text-center shadow-sm ring-1 ring-black/5 dark:bg-[#1f1f1f] dark:ring-white/10">
        <p class="text-base font-medium">Start chatting with ${esc(chatName)}</p>
        <p class="mt-1.5 text-xs leading-relaxed text-[#5f6368] dark:text-[#9aa0a6]">
          Send a message or attachment below — it appears straight in your Telegram chat, and new replies you send from Telegram show up here live.
        </p>
        <p class="mt-2.5 text-[11px] text-[#80868b]">
          Note: Telegram’s Bot API only delivers recent incoming messages (last 24h) and new messages going forward; messages sent here are saved in your Drive index.
        </p>
      </div>
    `;
    return;
  }

  let lastDay = '';
  const html = [];
  for (const m of msgs) {
    const dayLabel = formatChatDay(m.date);
    if (dayLabel !== lastDay) {
      lastDay = dayLabel;
      html.push(`<div class="py-2 text-center"><span class="rounded-full bg-black/5 px-3 py-1 text-[11px] font-medium text-[#5f6368] dark:bg-white/10 dark:text-[#9aa0a6]">${esc(dayLabel)}</span></div>`);
    }
    const isOut = m.direction === 'out';
    const att = m.attachment;
    const savedInDrive = att && state.files.some((f) => f.file_id === att.file_id);
    const attHtml = att
      ? `<div class="mt-1.5 flex items-center gap-2 rounded-xl ${isOut ? 'bg-white/15' : 'bg-black/[.04] dark:bg-white/[.06]'} p-2">
          <button type="button" data-chat-open-att="${m.message_id}" class="flex min-w-0 flex-1 items-center gap-2 text-left">
            ${fileSVG({ file_name: att.file_name, mime_type: att.mime_type }, 'size-8')}
            <span class="min-w-0 flex-1">
              <span class="block truncate text-xs font-medium">${esc(att.file_name)}</span>
              <span class="block text-[10px] opacity-75">${esc(formatSize(att.file_size))} · Tap to open</span>
            </span>
          </button>
          ${!isOut && !savedInDrive ? `<button type="button" data-chat-save-att="${m.message_id}" class="shrink-0 rounded-full bg-[#0b57d0] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#0842a0]">Save</button>` : ''}
          ${!isOut && savedInDrive ? '<span class="shrink-0 px-1.5 text-[10px] font-medium text-[#188038] dark:text-[#81c995]">Saved ✓</span>' : ''}
        </div>`
      : '';

    const bubbleClass = isOut
      ? 'bg-[#0b57d0] text-white rounded-2xl rounded-br-md dark:bg-[#004a77]'
      : 'bg-white text-[#1f1f1f] ring-1 ring-black/5 rounded-2xl rounded-bl-md dark:bg-[#252629] dark:text-[#e3e3e3] dark:ring-white/10';

    html.push(`
      <div class="group flex ${isOut ? 'justify-end' : 'justify-start'}">
        <div class="relative max-w-[85%] px-3.5 py-2.5 shadow-xs sm:max-w-[72%] ${bubbleClass}">
          <div class="mb-0.5 flex items-center justify-between gap-3 text-[11px] ${isOut ? 'text-white/75' : 'text-[#5f6368] dark:text-[#9aa0a6]'}">
            <span class="truncate font-medium">${esc(isOut ? 'Sent from app' : m.sender)}</span>
            <button type="button" data-chat-del="${m.message_id}" class="opacity-60 transition hover:opacity-100" title="Delete message" aria-label="Delete message">✕</button>
          </div>
          ${m.text ? `<p class="whitespace-pre-wrap break-words text-sm leading-relaxed">${esc(m.text)}</p>` : ''}
          ${attHtml}
          <p class="mt-1 text-right text-[10px] ${isOut ? 'text-white/70' : 'text-[#80868b]'}">${esc(formatChatTime(m.date))}</p>
        </div>
      </div>
    `);
  }
  box.innerHTML = html.join('');
  if (wasNearBottom) {
    requestAnimationFrame(() => { box.scrollTop = box.scrollHeight; });
  }
}

async function pollBotChat({ silent = true, forceScroll = false } = {}) {
  if (!state.token || !state.storageChatId || chatPollInFlight) return;
  chatPollInFlight = true;
  try {
    const params = {
      limit: 100,
      allowed_updates: JSON.stringify(['message', 'edited_message']),
    };
    if (state.chatUpdateOffset > 0) params.offset = state.chatUpdateOffset;

    const json = await tgCall('getUpdates', { params, maxAttempts: 1 });
    if (!json.ok || !Array.isArray(json.result)) return;

    const updates = json.result;
    // Advance offset only when queue is large so multi-device Step 2 chat discovery stays intact.
    if (updates.length >= 80) {
      const maxId = updates.reduce((m, u) => Math.max(m, Number(u.update_id) || 0), 0);
      if (maxId > 0) state.chatUpdateOffset = maxId + 1;
    }

    const existingIds = new Set(state.chatMessages.map((m) => m.message_id));
    const existingById = new Map(state.chatMessages.map((m) => [m.message_id, m]));
    let changed = false;
    let newIncoming = 0;

    for (const u of updates) {
      const rawMsg = u.message || u.edited_message;
      if (!rawMsg || String(rawMsg.chat?.id) !== String(state.storageChatId)) continue;
      const entry = parseTelegramMessageToChatEntry(rawMsg, state.storageChatId);
      if (!entry) continue;
      const prev = existingById.get(entry.message_id);
      if (!prev) {
        existingById.set(entry.message_id, entry);
        changed = true;
        if (entry.direction === 'in') newIncoming++;
      } else if (prev.text !== entry.text) {
        existingById.set(entry.message_id, { ...prev, text: entry.text });
        changed = true;
      }
    }

    if (changed) {
      state.chatMessages = [...existingById.values()]
        .sort((a, b) => (a.date - b.date) || (a.message_id - b.message_id))
        .slice(-CHAT_MAX_MESSAGES);
      await writeDriveCache();
      scheduleChatIndexSync();
      if (state.mode === 'chat') {
        state.chatUnread = 0;
        renderChatView({ forceScroll });
      } else if (newIncoming > 0 && existingIds.size > 0) {
        state.chatUnread = (state.chatUnread || 0) + newIncoming;
        updateChatBadge();
      }
    } else if (state.mode === 'chat' && forceScroll) {
      renderChatView({ forceScroll: true });
    }
  } finally {
    chatPollInFlight = false;
  }
}

function startChatPolling() {
  stopChatPolling();
  chatPollTimer = setInterval(() => {
    if (state.mode === 'chat' && document.visibilityState === 'visible') {
      pollBotChat({ silent: true });
    }
  }, 3500);
}

function stopChatPolling() {
  if (chatPollTimer) { clearInterval(chatPollTimer); chatPollTimer = null; }
}

async function sendChatTextMessage(rawText) {
  const text = String(rawText || '').trim();
  if (!text || !state.storageChatId) return;
  els.btnChatSend.disabled = true;
  try {
    const res = await tgCall('sendMessage', {
      jsonBody: { chat_id: state.storageChatId, text },
      maxAttempts: 3,
    });
    if (!res.ok || !res.result) {
      toast(res.error || 'Could not send message.', 6000);
      return;
    }
    const r = res.result;
    const entry = {
      message_id: Number(r.message_id),
      chat_id: String(state.storageChatId),
      direction: 'out',
      sender: state.bot?.first_name || state.bot?.username || 'Bot',
      text,
      date: Number(r.date) ? Number(r.date) * 1000 : Date.now(),
      attachment: null,
    };
    state.chatMessages = normalizeChatMessages([...state.chatMessages, entry], state.storageChatId);
    els.chatInput.value = '';
    els.chatInput.style.height = 'auto';
    renderChatView({ forceScroll: true });
    await writeDriveCache();
    scheduleChatIndexSync();
  } finally {
    els.btnChatSend.disabled = false;
    els.chatInput.focus();
  }
}

async function sendChatAttachmentFile(file) {
  if (!file || !state.storageChatId) return;
  if (file.size === 0) { toast("Empty files aren't supported."); return; }
  if (file.size > CHUNK_SIZE) {
    toast('Files over 18 MiB should be uploaded via My Drive (New → Upload files).', 6000);
    return;
  }
  const caption = els.chatInput.value.trim();
  els.btnChatAttach.disabled = true;
  els.btnChatSend.disabled = true;
  toast(`Sending ${file.name}…`, 2500);
  try {
    const res = await tgUploadDocument({
      chatId: state.storageChatId,
      blob: file,
      fileName: cleanFileName(file.name) || 'file',
      caption: caption || '',
      maxAttempts: 3,
    });
    if (!res.ok || !res.result) {
      toast(res.error || 'Could not send attachment.', 6000);
      return;
    }
    const r = res.result;
    const extracted =
      r.document || r.video || r.audio || r.animation || r.voice ||
      (Array.isArray(r.photo) && r.photo.length ? r.photo[r.photo.length - 1] : null);
    const entry = {
      message_id: Number(r.message_id),
      chat_id: String(state.storageChatId),
      direction: 'out',
      sender: state.bot?.first_name || state.bot?.username || 'Bot',
      text: caption,
      date: Number(r.date) ? Number(r.date) * 1000 : Date.now(),
      attachment: extracted?.file_id
        ? {
            kind: (file.type || '').startsWith('image/') ? 'photo' : 'document',
            file_id: String(extracted.file_id),
            file_name: cleanFileName(file.name) || 'attachment',
            file_size: Number(extracted.file_size) || file.size,
            mime_type: file.type || 'application/octet-stream',
          }
        : null,
    };
    state.chatMessages = normalizeChatMessages([...state.chatMessages, entry], state.storageChatId);
    if (caption) {
      els.chatInput.value = '';
      els.chatInput.style.height = 'auto';
    }
    renderChatView({ forceScroll: true });
    await writeDriveCache();
    scheduleChatIndexSync();
  } finally {
    els.btnChatAttach.disabled = false;
    els.btnChatSend.disabled = false;
  }
}

els.chatForm?.addEventListener('submit', (e) => {
  e.preventDefault();
  sendChatTextMessage(els.chatInput.value);
});
els.chatInput?.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendChatTextMessage(els.chatInput.value);
  }
});
els.chatInput?.addEventListener('input', () => {
  els.chatInput.style.height = 'auto';
  els.chatInput.style.height = `${Math.min(els.chatInput.scrollHeight, 128)}px`;
});
els.btnChatAttach?.addEventListener('click', () => els.chatFileInput?.click());
els.chatFileInput?.addEventListener('change', () => {
  const f = els.chatFileInput.files?.[0];
  els.chatFileInput.value = '';
  if (f) sendChatAttachmentFile(f);
});
els.btnChatSync?.addEventListener('click', async () => {
  setBusy(els.btnChatSync, true, 'Syncing…');
  try { await pollBotChat({ forceScroll: false }); toast('Chat synced'); }
  finally { setBusy(els.btnChatSync, false); }
});
els.chatMessages?.addEventListener('click', async (e) => {
  const openBtn = e.target.closest('[data-chat-open-att]');
  if (openBtn) {
    const mid = Number(openBtn.dataset.chatOpenAtt);
    const msg = state.chatMessages.find((m) => m.message_id === mid);
    if (!msg?.attachment?.file_id) return;
    const pseudoFile = {
      id: `chat-${mid}`,
      file_name: msg.attachment.file_name,
      file_size: msg.attachment.file_size,
      mime_type: msg.attachment.mime_type,
      file_id: msg.attachment.file_id,
      message_id: mid,
      chat_id: msg.chat_id,
      chunk_count: 0,
      chunk_manifest: null,
    };
    if (isPreviewable(pseudoFile)) openPreview(pseudoFile, { cacheKey: `chat:${mid}` });
    else downloadFile(pseudoFile);
    return;
  }
  const saveBtn = e.target.closest('[data-chat-save-att]');
  if (saveBtn) {
    const mid = Number(saveBtn.dataset.chatSaveAtt);
    const msg = state.chatMessages.find((m) => m.message_id === mid);
    if (!msg?.attachment?.file_id) return;
    state.files.unshift({
      id: makeId(),
      file_name: cleanFileName(msg.attachment.file_name) || `telegram_${mid}`,
      folder_path: '',
      file_id: msg.attachment.file_id,
      file_size: Number(msg.attachment.file_size) || 0,
      mime_type: msg.attachment.mime_type || 'application/octet-stream',
      message_id: mid,
      chat_id: String(msg.chat_id || state.storageChatId || ''),
      uploaded_at: new Date(msg.date || Date.now()).toISOString(),
      chunk_count: 0,
      chunk_manifest: null,
    });
    renderChatView();
    renderNav();
    await syncIndexBestEffort();
    toast(`Saved “${msg.attachment.file_name}” to My Drive`);
    return;
  }
  const delBtn = e.target.closest('[data-chat-del]');
  if (delBtn) {
    const mid = Number(delBtn.dataset.chatDel);
    const msg = state.chatMessages.find((m) => m.message_id === mid);
    if (!msg) return;
    state.chatMessages = state.chatMessages.filter((m) => m.message_id !== mid);
    renderChatView();
    const stillUsedByDrive = state.files.some((f) => Number(f.message_id) === mid);
    await Promise.all([
      stillUsedByDrive ? Promise.resolve() : deleteTelegramMessageIds(msg.chat_id || state.storageChatId, [mid]),
      writeDriveCache(),
    ]);
    scheduleChatIndexSync();
    toast('Message deleted');
  }
});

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

/* ---------------- Open items & Multi-format Viewer ---------------- */
function itemFromKey(key) {
  if (key.startsWith('folder:')) { const path = key.slice(7); return { kind: 'folder', path, name: baseName(path) }; }
  const id = key.slice(5); const file = state.files.find((f) => f.id === id);
  return file ? { kind: 'file', ...file } : null;
}
function openItem(item) {
  if (!item) return;
  if (item.kind === 'folder') return goDrive(item.path);
  const fileObj = item.file || item;
  if (isPreviewable(fileObj)) {
    let gallery = null;
    if (window.TGViewer?.detectKind?.(fileObj) === 'image') {
      const visibleImages = currentItems().files.filter((f) => window.TGViewer.detectKind(f) === 'image');
      const idx = visibleImages.findIndex((f) => f.id === fileObj.id);
      if (visibleImages.length > 1 && idx >= 0) {
        gallery = {
          index: idx,
          items: visibleImages.map((f) => ({
            file: f,
            cacheKey: `drive:${f.id}`,
            blobFetcher: null,
            onDownload: () => downloadFile(f),
          })),
        };
      }
    }
    return openPreview(fileObj, { cacheKey: `drive:${fileObj.id}`, gallery });
  }
  downloadFile(fileObj);
}

/* Bounded LRU cache for instant swiping across recently viewed & prefetched images */
const IMAGE_CACHE_MAX_ITEMS = 12;
const IMAGE_CACHE_MAX_BYTES = 64 * 1024 * 1024;
const IMAGE_PREFETCH_MAX_BYTES = 25 * 1024 * 1024;
const imageBlobCache = new Map(); // key -> { blob, bytes }
let imageCacheBytes = 0;

function getCachedImageBlob(key) {
  if (!key || !imageBlobCache.has(key)) return null;
  const entry = imageBlobCache.get(key);
  imageBlobCache.delete(key);
  imageBlobCache.set(key, entry);
  return entry.blob;
}

function setCachedImageBlob(key, blob) {
  if (!key || !blob || blob.size > IMAGE_CACHE_MAX_BYTES) return;
  if (imageBlobCache.has(key)) {
    imageCacheBytes -= imageBlobCache.get(key).bytes;
    imageBlobCache.delete(key);
  }
  imageBlobCache.set(key, { blob, bytes: blob.size });
  imageCacheBytes += blob.size;
  while (imageBlobCache.size > IMAGE_CACHE_MAX_ITEMS || imageCacheBytes > IMAGE_CACHE_MAX_BYTES) {
    const oldestKey = imageBlobCache.keys().next().value;
    if (!oldestKey) break;
    imageCacheBytes -= imageBlobCache.get(oldestKey).bytes;
    imageBlobCache.delete(oldestKey);
  }
}

let previewSessionId = 0;
let previewCleanup = null;
let previewAbort = null;
let prefetchAbort = null;
let previewDownloadAction = null;
let previewGallery = null;

function updatePreviewNavButtons() {
  const hasGallery = Boolean(previewGallery && previewGallery.items.length > 1);
  if (!hasGallery) {
    els.btnPreviewPrev.hidden = true;
    els.btnPreviewNext.hidden = true;
    return;
  }
  els.btnPreviewPrev.hidden = previewGallery.index <= 0;
  els.btnPreviewNext.hidden = previewGallery.index >= previewGallery.items.length - 1;
}

function prefetchGalleryNeighbors(gallery) {
  if (prefetchAbort) { try { prefetchAbort.abort(); } catch (e) {} prefetchAbort = null; }
  if (!gallery || gallery.items.length <= 1) return;
  const ac = new AbortController();
  prefetchAbort = ac;
  const neighbors = [gallery.index + 1, gallery.index - 1]
    .filter((i) => i >= 0 && i < gallery.items.length);

  (async () => {
    for (const idx of neighbors) {
      if (ac.signal.aborted) return;
      const entry = gallery.items[idx];
      if (!entry || !entry.cacheKey || getCachedImageBlob(entry.cacheKey)) continue;
      if ((Number(entry.file?.file_size) || 0) > IMAGE_PREFETCH_MAX_BYTES) continue;
      try {
        const blob = entry.blobFetcher
          ? await entry.blobFetcher(null, ac.signal)
          : await backendFileBlob(entry.file, { signal: ac.signal });
        if (!ac.signal.aborted && blob) setCachedImageBlob(entry.cacheKey, blob);
      } catch (e) {}
    }
  })();
}

function navigateGallery(delta) {
  if (!previewGallery || previewGallery.items.length <= 1) return;
  const nextIndex = previewGallery.index + delta;
  if (nextIndex < 0 || nextIndex >= previewGallery.items.length) return;
  previewGallery.index = nextIndex;
  const entry = previewGallery.items[nextIndex];
  openPreview(entry.file, {
    cacheKey: entry.cacheKey,
    blobFetcher: entry.blobFetcher,
    onDownload: entry.onDownload,
    gallery: previewGallery,
    slideFrom: delta > 0 ? 'right' : 'left',
  });
}

async function openPreview(file, { cacheKey = null, blobFetcher = null, streamUrlFetcher = null, onDownload = null, gallery = null, slideFrom = null } = {}) {
  const dlAction = onDownload || (() => downloadFile(file));
  const kind = window.TGViewer?.detectKind?.(file);
  const canStreamMedia = (kind === 'video' || kind === 'audio') && Boolean(window.TGViewer?.renderStream);

  // Non-streaming huge files (>300 MB) still download directly to disk to protect browser RAM.
  if (!canStreamMedia && (Number(file?.file_size) || 0) > PREVIEW_SOFT_MAX_BYTES) {
    toast(`“${file.file_name}” (${formatSize(file.file_size)}) is very large for in-browser preview — starting direct download instead.`, 6000);
    dlAction();
    return;
  }

  const mySession = ++previewSessionId;
  if (previewAbort) { try { previewAbort.abort(); } catch (e) {} previewAbort = null; }
  if (prefetchAbort) { try { prefetchAbort.abort(); } catch (e) {} prefetchAbort = null; }
  if (previewCleanup) { try { previewCleanup(); } catch (e) {} previewCleanup = null; }
  const ac = new AbortController();
  previewAbort = ac;
  previewDownloadAction = dlAction;
  previewGallery = (kind === 'image' && gallery && gallery.items.length > 1) ? gallery : null;
  updatePreviewNavButtons();

  const resolvedCacheKey = cacheKey || (file?.id ? `drive:${file.id}` : null);
  const cachedBlob = kind === 'image' ? getCachedImageBlob(resolvedCacheKey) : null;

  els.previewTitle.textContent = file.file_name || 'Preview';
  els.previewToolbar.innerHTML = '';
  if (!cachedBlob) {
    els.previewBody.innerHTML = '';
    els.previewBody.hidden = true;
    els.previewLoading.hidden = false;
    els.previewLoadingText.textContent = canStreamMedia ? 'Starting stream…' : 'Loading preview…';
  }
  const wasHidden = els.previewModal.hidden;
  els.previewModal.hidden = false;
  document.body.style.overflow = 'hidden';
  if (wasHidden) els.btnPreviewClose.focus({ preventScroll: true });

  const viewerOpts = previewGallery
    ? {
        slideFrom,
        gallery: {
          index: previewGallery.index,
          total: previewGallery.items.length,
          onNavigate: (delta) => navigateGallery(delta),
        },
      }
    : {};

  try {
    // Stream video & audio of any size directly via Worker HTTP 206 byte-range endpoint (instant start, seekable, low RAM).
    if (canStreamMedia) {
      try {
        const streamUrl = streamUrlFetcher
          ? await streamUrlFetcher()
          : await createDriveStreamUrl(file);
        if (mySession !== previewSessionId || els.previewModal.hidden) return;
        const handle = window.TGViewer.renderStream(file, streamUrl, els.previewBody, els.previewToolbar, {
          onDownload: dlAction,
        });
        if (mySession !== previewSessionId || els.previewModal.hidden) {
          handle?.cleanup?.();
          return;
        }
        previewCleanup = handle?.cleanup || null;
        els.previewLoading.hidden = true;
        els.previewBody.hidden = false;
        return;
      } catch (streamErr) {
        if (mySession !== previewSessionId || els.previewModal.hidden) return;
        // If streaming fails on a huge video, don't crash RAM — report error clearly.
        if ((Number(file?.file_size) || 0) > PREVIEW_SOFT_MAX_BYTES) {
          throw streamErr;
        }
        // Smaller video/audio: fall back seamlessly to buffered blob preview.
      }
    }

    let blob = cachedBlob;
    if (!blob) {
      const onProgress = (p) => {
        if (mySession !== previewSessionId || !p) return;
        const parts = [`${p.pct ?? 0}%`];
        if (p.total > 0) parts.push(`${formatSize(p.loaded)} / ${formatSize(p.total)}`);
        const spd = window.TGTransfers.formatSpeed(p.rate);
        if (spd) parts.push(spd);
        const eta = window.TGTransfers.formatEta(p.eta);
        if (eta) parts.push(eta);
        els.previewLoadingText.textContent = `Loading preview · ${parts.join(' · ')}`;
      };
      blob = blobFetcher
        ? await blobFetcher(onProgress, ac.signal)
        : await backendFileBlob(file, { onProgress, signal: ac.signal });
      if (mySession !== previewSessionId || els.previewModal.hidden) return;
      if (kind === 'image' && resolvedCacheKey) setCachedImageBlob(resolvedCacheKey, blob);
    }

    if (!cachedBlob) els.previewLoadingText.textContent = 'Rendering…';
    const handle = await window.TGViewer.render(file, blob, els.previewBody, els.previewToolbar, viewerOpts);
    if (mySession !== previewSessionId || els.previewModal.hidden) {
      handle?.cleanup?.();
      return;
    }
    previewCleanup = handle?.cleanup || null;
    els.previewLoading.hidden = true;
    els.previewBody.hidden = false;
    if (previewGallery) prefetchGalleryNeighbors(previewGallery);
  } catch (e) {
    if (e?.name === 'AbortError') return;
    if (mySession === previewSessionId) {
      closePreview();
      toast(e.message || 'Could not load preview.', 6000);
    }
  }
}

function closePreview() {
  previewSessionId++;
  if (previewAbort) { try { previewAbort.abort(); } catch (e) {} previewAbort = null; }
  if (prefetchAbort) { try { prefetchAbort.abort(); } catch (e) {} prefetchAbort = null; }
  if (previewCleanup) { try { previewCleanup(); } catch (e) {} previewCleanup = null; }
  previewDownloadAction = null;
  previewGallery = null;
  updatePreviewNavButtons();
  els.previewBody.innerHTML = '';
  els.previewToolbar.innerHTML = '';
  els.previewModal.hidden = true;
  document.body.style.overflow = '';
}
els.btnPreviewClose.addEventListener('click', closePreview);
els.btnPreviewPrev.addEventListener('click', (e) => { e.stopPropagation(); navigateGallery(-1); });
els.btnPreviewNext.addEventListener('click', (e) => { e.stopPropagation(); navigateGallery(1); });
els.previewModal.addEventListener('click', (e) => { if (e.target === els.previewModal) closePreview(); });
els.previewDownload.addEventListener('click', (e) => { e.preventDefault(); previewDownloadAction?.(); });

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
  const w = Math.min(270, innerWidth - 24);
  const left = Math.max(12, Math.min(r.right - w, innerWidth - w - 12));
  const estimatedH = items.filter((x) => !x.header).length * 44 + 28;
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
  if (state.mode !== 'drive') { state.mode = 'drive'; state.query = ''; els.searchInput.value = ''; renderAll(); }
  openMenu(anchor, [
    { iconName: 'upload', label: 'Upload files', action: () => els.uploadInput.click() },
    { iconName: 'folder', label: 'Upload folder', action: () => els.folderInput.click() },
    { iconName: 'folder', label: 'New folder', action: createFolderPrompt },
  ]);
}
els.btnNew.addEventListener('click', () => { closeSidebar(); showNewMenu(els.btnNew); });
els.mNavNew.addEventListener('click', (e) => showNewMenu(e.currentTarget));

async function syncFromTelegram() {
  if (!state.token || !state.storageChatId) return;
  toast('Restoring from Telegram…', 2500);
  try {
    const json = await restoreFromTelegram(state.storageChatId);
    if (!json.ok) { toast(json.error || 'Could not restore from Telegram.', 7000); return; }
    renderAll();
    const r = json.restored || { files: 0, folders: 0 };
    toast(`Restored ${r.files} file${r.files === 1 ? '' : 's'} and ${r.folders} folder${r.folders === 1 ? '' : 's'}`);
  } catch (e) { toast(e.message || 'Could not restore from Telegram.', 7000); }
}

els.btnAccount.addEventListener('click', (e) => {
  const botLine = state.bot ? `${state.bot.first_name || state.bot.username || 'Bot'}${state.storageChatTitle ? ` · ${state.storageChatTitle}` : ''}` : 'Telegram bot';
  const items = [{ header: esc(botLine) }];
  if (state.verifiedUsername) {
    items.push(
      { iconName: 'share', label: `Copy handle (@${state.verifiedUsername}) ✓`, action: () => copyText(`@${state.verifiedUsername}`, `Copied @${state.verifiedUsername}`) },
      { iconName: 'info', label: `Unlink @${state.verifiedUsername}`, action: () => unlinkVerifiedHandle() },
    );
  } else {
    if (state.verificationEnabled) {
      items.push({ iconName: 'share', label: 'Verify my Telegram @username', action: () => openVerifyModal() });
    }
    if (state.bot?.username) {
      items.push({ iconName: 'link', label: `Copy bot handle (@${state.bot.username})`, action: () => copyText(`@${state.bot.username}`, `Copied @${state.bot.username}`) });
    }
  }
  items.push(
    { iconName: 'refresh', label: 'Restore from Telegram', action: () => syncFromTelegram() },
    { iconName: 'logout', label: 'Log out', action: () => els.btnLogout.click() },
  );
  openMenu(e.currentTarget, items);
});

function showItemMenu(anchor, item) {
  const isFolder = item.kind === 'folder';
  const fileObj = item.file || item;
  const isLinked = !isFolder && isLinkedShareFile(fileObj);
  const items = [
    { iconName: isFolder ? 'folder' : 'eye', label: 'Open', action: () => openItem(item) },
  ];
  if (isFolder) {
    items.push({ iconName: 'share', label: 'Share', action: () => openShareModal(item) });
  } else {
    items.push({ iconName: 'download', label: 'Download', action: () => downloadFile(fileObj) });
    if (isLinked) {
      items.push({ iconName: 'save', label: 'Make own copy', action: () => materializeLinkedFile(fileObj) });
    } else {
      items.push({ iconName: 'share', label: 'Share', action: () => openShareModal(fileObj) });
    }
  }
  items.push(
    { iconName: 'pencil', label: 'Rename', action: () => renamePrompt(item) },
    { iconName: 'move', label: 'Move to…', action: () => movePrompt(item) },
    { iconName: 'copy', label: 'Copy to…', action: () => copyPrompt(item) },
    { iconName: 'trash', label: isLinked ? 'Remove from Drive' : 'Delete', danger: true, action: () => deletePrompt(item) },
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
    els.promptError.textContent = 'Use a simple name — no /, \\, or quotes.'; els.promptError.hidden = false; els.promptInput.focus(); return;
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
      renderAll(); toast(`Folder “${name}” created`);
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
        if (state.currentPath && isUnder(state.currentPath, item.path)) {
          state.currentPath = newPath + state.currentPath.slice(item.path.length);
        }
      } else {
        const json = await backendRenameFile(item.id, name);
        if (!json.ok) throw new Error(json.error || 'Could not rename.');
      }
      renderAll(); toast('Renamed');
    },
  });
}
let moveMode = 'move'; // 'move' | 'copy'

function openDestinationModal(item, mode) {
  const isFolder = item.kind === 'folder';
  const isCopy = mode === 'copy';
  moveMode = isCopy ? 'copy' : 'move';
  moveAction = item;
  const currentParent = isFolder ? parentPath(item.path) : (item.folder_path || '');
  const options = ['', ...[...knownFolderPaths()].sort(byName)]
    .filter((p) => (isCopy ? true : p !== currentParent))
    .filter((p) => !isFolder || !isUnder(p, item.path));
  moveTarget = options.length ? (isCopy && options.includes(currentParent) ? currentParent : options[0]) : null;

  if (els.moveTitle) els.moveTitle.textContent = isCopy ? 'Copy to…' : 'Move to…';
  els.btnMoveConfirm.textContent = isCopy ? 'Copy' : 'Move';
  els.moveDesc.textContent = isFolder ? item.name : item.file_name;

  if (options.length) {
    els.moveOptions.innerHTML = options.map((p) => {
      const baseLabel = p ? p.replaceAll('/', ' / ') : 'My Drive';
      const label = (isCopy && p === currentParent) ? `${baseLabel} (current folder)` : baseLabel;
      return `<button type="button" role="radio" aria-checked="${p === moveTarget}" class="move-option ${p === moveTarget ? 'is-selected' : ''}" data-move-path="${esc(p)}">${folderSVG('size-6')}<span class="truncate">${esc(label)}</span></button>`;
    }).join('');
    els.btnMoveConfirm.disabled = false;
  } else {
    els.moveOptions.innerHTML = `<p class="px-2 py-4 text-sm text-[#80868b]">No other folders to ${isCopy ? 'copy' : 'move'} into yet. Create a folder first.</p>`;
    els.btnMoveConfirm.disabled = true;
  }
  showModal(els.moveModal);
}
function movePrompt(item) { openDestinationModal(item, 'move'); }
function copyPrompt(item) { openDestinationModal(item, 'copy'); }
els.moveOptions.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-move-path]'); if (!btn) return;
  moveTarget = btn.dataset.movePath;
  els.moveOptions.querySelectorAll('[data-move-path]').forEach((b) => {
    const selected = b.dataset.movePath === moveTarget;
    b.classList.toggle('is-selected', selected); b.setAttribute('aria-checked', String(selected));
  });
});
function closeMove() { hideModal(els.moveModal); moveAction = null; moveTarget = null; }
els.btnMoveCancel.addEventListener('click', closeMove);
els.moveModal.addEventListener('click', (e) => { if (e.target === els.moveModal) closeMove(); });
els.moveForm.addEventListener('submit', async (e) => {
  e.preventDefault(); if (!moveAction || moveTarget === null) return;
  const isCopy = moveMode === 'copy';
  setBusy(els.btnMoveConfirm, true, isCopy ? 'Copying…' : 'Moving…');
  try {
    const item = moveAction;
    if (isCopy) {
      if (item.kind === 'folder') {
        const json = await backendCopyFolder(item.path, moveTarget);
        if (!json.ok) { toast(json.error || 'Could not copy.'); return; }
        closeMove(); renderAll(); toast(`Copied folder as “${baseName(json.new_path)}”`);
      } else {
        const json = await backendCopyFile(item.id, moveTarget);
        if (!json.ok) { toast(json.error || 'Could not copy.'); return; }
        closeMove(); renderAll(); toast(`Copied “${json.file.file_name}”`);
      }
      return;
    }
    if (item.kind === 'folder') {
      const newPath = joinPath(moveTarget, baseName(item.path));
      if (knownFolderPaths().has(newPath)) { toast('That folder already exists there.'); return; }
      const json = await backendRenameFolder(item.path, newPath);
      if (!json.ok) { toast(json.error || 'Could not move.'); return; }
      if (state.currentPath && isUnder(state.currentPath, item.path)) {
        state.currentPath = newPath + state.currentPath.slice(item.path.length);
      }
    } else {
      const json = await backendMoveFile(item.id, moveTarget);
      if (!json.ok) { toast(json.error || 'Could not move.'); return; }
    }
    closeMove(); renderAll(); toast('Moved');
  } finally { setBusy(els.btnMoveConfirm, false); }
});
function deletePrompt(item) {
  deleteAction = item;
  const isFolder = item.kind === 'folder';
  const name = isFolder ? item.name : item.file_name;
  const isLinked = !isFolder && isLinkedShareFile(item.file || item);
  els.deleteDesc.textContent = !isFolder
    ? (isLinked
        ? `Remove linked file “${name}” from your Drive? The original shared file won't be affected.`
        : `Delete “${name}”? It will also be removed from Telegram.`)
    : folderFileCount(item.path) > 0
      ? `Delete “${name}” and everything inside it? This also removes your uploaded files from Telegram.`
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
      if (state.currentPath && isUnder(state.currentPath, item.path)) state.currentPath = parentPath(item.path);
    } else {
      const json = await backendDeleteFile(item.id);
      if (!json.ok) { toast(json.error || 'Could not delete.'); return; }
    }
    closeDelete(); renderAll(); toast('Deleted');
  } finally { setBusy(els.btnDeleteConfirm, false); }
});

/* ---------------- Unified Transfer Panel & Parallel Resumable Uploads ---------------- */
const activeTransfers = new Set();

function createTransferRow({ kind, name, totalBytes = 0, pausable = false }) {
  els.uploadPanel.hidden = false;
  const badge = kind === 'download' ? '↓' : (kind === 'copy' ? '⇄' : '↑');
  const li = document.createElement('li');
  li.dataset.done = '0';
  li.className = 'rounded-xl bg-[#f8fafd] p-2.5 dark:bg-white/[.04]';
  li.innerHTML = `
    <div class="flex items-center justify-between gap-2 text-xs">
      <span class="flex min-w-0 flex-1 items-center gap-1.5 font-medium">
        <span class="grid size-5 shrink-0 place-items-center rounded-full bg-[#d3e3fd] text-[11px] font-bold text-[#041e49] dark:bg-[#004a77] dark:text-[#d3e3fd]" aria-hidden="true">${badge}</span>
        <span class="truncate">${esc(name)}</span>
      </span>
      <div class="flex shrink-0 items-center gap-1">
        ${pausable ? '<button type="button" data-t-pause class="rounded-full px-2 py-0.5 text-[11px] font-medium text-[#0b57d0] hover:bg-black/5 dark:text-[#a8c7fa] dark:hover:bg-white/10">Pause</button>' : ''}
        <button type="button" data-t-cancel class="grid size-6 place-items-center rounded-full text-[#5f6368] hover:bg-black/10 dark:text-[#9aa0a6] dark:hover:bg-white/10" aria-label="Cancel transfer">✕</button>
      </div>
    </div>
    <div class="mt-1.5 h-1.5 overflow-hidden rounded-full bg-black/10 dark:bg-white/15">
      <div class="h-full w-0 rounded-full bg-[#0b57d0] transition-[width] duration-150" data-bar></div>
    </div>
    <div class="mt-1 flex items-center justify-between gap-2 text-[11px] text-[#5f6368] dark:text-[#9aa0a6]">
      <span class="truncate" data-meta>${totalBytes ? `0 B / ${esc(formatSize(totalBytes))}` : 'Starting…'}</span>
      <span class="shrink-0 font-medium" data-status>0%</span>
    </div>
  `;
  els.uploadList.prepend(li);

  const bar = li.querySelector('[data-bar]');
  const statusEl = li.querySelector('[data-status]');
  const metaEl = li.querySelector('[data-meta]');
  const pauseBtn = li.querySelector('[data-t-pause]');
  const cancelBtn = li.querySelector('[data-t-cancel]');

  let finished = false;
  const controller = window.TGTransfers.createController();

  const row = {
    li,
    controller,
    update({ loaded = 0, total = totalBytes, pct = 0, rate = 0, eta = 0, note = '' } = {}) {
      if (finished) return;
      const clamped = Math.max(0, Math.min(100, Math.round(pct)));
      bar.style.width = `${clamped}%`;
      statusEl.textContent = controller.isPaused() ? 'Paused' : `${clamped}%`;
      if (note) {
        metaEl.textContent = note;
      } else {
        const bits = [];
        if (total > 0) bits.push(`${formatSize(loaded)} / ${formatSize(total)}`);
        else if (loaded > 0) bits.push(formatSize(loaded));
        const spd = window.TGTransfers.formatSpeed(rate);
        if (spd) bits.push(spd);
        const etaStr = window.TGTransfers.formatEta(eta);
        if (etaStr) bits.push(etaStr);
        if (bits.length) metaEl.textContent = bits.join(' · ');
      }
    },
    finish(ok, text) {
      if (finished) return;
      finished = true;
      li.dataset.done = '1';
      activeTransfers.delete(row);
      bar.style.width = '100%';
      bar.style.background = ok ? '#188038' : '#b3261e';
      statusEl.textContent = ok ? '100%' : '';
      metaEl.textContent = text;
      metaEl.className = ok ? 'truncate text-[#188038] dark:text-[#81c995]' : 'truncate text-[#b3261e] dark:text-[#f2b8b5]';
      pauseBtn?.remove();
      cancelBtn?.remove();
    },
  };

  activeTransfers.add(row);
  if (pauseBtn) {
    pauseBtn.addEventListener('click', () => {
      if (finished) return;
      if (controller.isPaused()) {
        controller.resume();
        pauseBtn.textContent = 'Pause';
        metaEl.textContent = 'Resuming…';
      } else {
        controller.pause();
        pauseBtn.textContent = 'Resume';
        statusEl.textContent = 'Paused';
        metaEl.textContent = 'Paused · progress saved';
      }
    });
  }
  cancelBtn.addEventListener('click', () => {
    if (finished) return;
    controller.cancel();
  });

  return row;
}

els.btnUploadClear.addEventListener('click', () => {
  els.uploadList.querySelectorAll('li[data-done="1"]').forEach((li) => li.remove());
  if (!els.uploadList.children.length) els.uploadPanel.hidden = true;
});
els.btnUploadClose.addEventListener('click', () => { els.uploadPanel.hidden = true; });

function cleanSegment(s) { return String(s || '').replace(/[\\/]+/g, ' ').replace(/\s+/g, ' ').trim(); }
function targetFor(file, folderUpload, overridePath = null) {
  const base = overridePath !== null ? overridePath : (state.mode === 'drive' ? state.currentPath : '');
  if (!folderUpload) return base;
  const rel = (file.webkitRelativePath || '').split('/');
  if (rel.length < 2) return base;
  const folder = rel.slice(0, -1).map(cleanSegment).filter(Boolean).join('/');
  return folder ? joinPath(base, folder) : base;
}

async function uploadOne(file, folderPath) {
  const chatId = String(state.storageChatId || '');
  const row = createTransferRow({
    kind: 'upload',
    name: file.name,
    totalBytes: file.size,
    pausable: file.size > CHUNK_SIZE,
  });

  if (!chatId) { row.finish(false, 'No storage chat selected'); return false; }
  const fileName = cleanFileName(file.name);
  if (!fileName) { row.finish(false, 'Invalid file name'); return false; }
  const cleanFolder = cleanPath(folderPath || '');
  if (cleanFolder === null) { row.finish(false, 'Invalid folder path'); return false; }
  const mimeType = file.type || 'application/octet-stream';

  row.controller.onProgress = (p) => row.update(p);

  try {
    const result = await window.TGTransfers.runResumableUpload({
      workerUrl: WORKER_URL,
      token: state.token,
      tokenHash: state.tokenHash,
      chatId,
      file,
      fileName,
      folderPath: cleanFolder,
      controller: row.controller,
      onDeleteMessages: (msgIds) => {
        deleteTelegramMessageIds(chatId, msgIds).catch(() => {});
      },
    });
    if (cleanFolder) ensureFolderLocal(cleanFolder);
    state.files.unshift({
      id: makeId(),
      file_name: fileName,
      folder_path: cleanFolder,
      file_id: result.file_id,
      file_size: result.file_size,
      mime_type: mimeType,
      message_id: result.message_id,
      chat_id: chatId,
      uploaded_at: nowIso(),
      chunk_count: result.chunk_count,
      chunk_manifest: result.chunk_manifest,
    });
    await writeDriveCache();
    row.finish(true, 'Uploaded');
    return true;
  } catch (e) {
    if (e?.name === 'AbortError') {
      row.finish(false, 'Cancelled');
    } else {
      const hint = file.size > CHUNK_SIZE ? ' · re-select file to resume' : '';
      row.finish(false, `${e.message || 'Upload failed'}${hint}`);
    }
    return false;
  }
}

async function queueUploads(fileList, folderUpload = false, targetOverride = null) {
  const files = [...fileList];
  if (!files.length || !state.appActive) return;
  let successes = 0; let failures = 0;

  const smallFiles = [];
  const largeFiles = [];
  for (const file of files) {
    if (file.size === 0) {
      const row = createTransferRow({ kind: 'upload', name: file.name, totalBytes: 0, pausable: false });
      row.finish(false, "Empty files aren't supported");
      failures++;
    } else if (file.size <= CHUNK_SIZE) {
      smallFiles.push(file);
    } else {
      largeFiles.push(file);
    }
  }

  // Upload small files with up to 3 concurrent workers (huge speedup for folder uploads).
  if (smallFiles.length) {
    let idx = 0;
    const smallWorker = async () => {
      while (idx < smallFiles.length) {
        const f = smallFiles[idx++];
        const ok = await uploadOne(f, targetFor(f, folderUpload, targetOverride));
        if (ok) { successes++; renderAll(); } else failures++;
      }
    };
    const concurrency = Math.min(window.TGTransfers.MAX_UPLOAD_CONCURRENCY || 3, smallFiles.length);
    await Promise.all(Array.from({ length: concurrency }, () => smallWorker()));
  }

  // Upload large files one at a time (each already runs its own 3-way parallel chunk pool).
  for (const file of largeFiles) {
    const ok = await uploadOne(file, targetFor(file, folderUpload, targetOverride));
    if (ok) { successes++; renderAll(); } else failures++;
  }

  if (successes) await syncIndexBestEffort();
  if (!failures) {
    toast(successes === 1 ? 'File uploaded' : `${successes} files uploaded`);
    if (activeTransfers.size === 0) {
      setTimeout(() => {
        if (activeTransfers.size === 0 && !els.uploadList.querySelector('li[data-done="0"]')) {
          els.uploadPanel.hidden = true;
          els.uploadList.innerHTML = '';
        }
      }, 2200);
    }
  } else {
    toast(failures === 1 ? "One upload didn't finish" : `${failures} uploads didn't finish`, 6000);
  }
}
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
  els.shareView.hidden = true;
  els.setupView.hidden = true;
  els.tutorialVideo?.pause?.();
  els.appView.hidden = false;
  document.title = 'My Drive — Telegram Cloud';
  if (deferredInstallPrompt) els.installBar.hidden = false;
  renderAll();
}
document.addEventListener('keydown', (e) => {
  if (!els.previewModal.hidden && previewGallery) {
    if (e.key === 'ArrowRight') { e.preventDefault(); navigateGallery(1); return; }
    if (e.key === 'ArrowLeft') { e.preventDefault(); navigateGallery(-1); return; }
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (state.appActive) { els.searchInput.focus(); els.searchInput.select(); } }
  if (e.key === 'Escape') {
    if (!els.previewModal.hidden) closePreview();
    else if (!els.verifyModal.hidden) closeVerifyModal();
    else if (!els.shareModal.hidden) closeShareModal();
    else if (!els.deleteModal.hidden) closeDelete();
    else if (!els.moveModal.hidden) closeMove();
    else if (!els.promptModal.hidden) closePrompt();
    else if (!els.menu.hidden) closeMenu();
    else if (state.query) { els.searchInput.value = ''; state.query = ''; renderAll(); }
    else if (els.sidebar.classList.contains('open')) closeSidebar();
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
  if (!WORKER_URL) {
    els.tokenInput.focus({ preventScroll: true });
    setupError(WORKER_CONFIG_HINT);
    return;
  }

  const shareParam = new URLSearchParams(location.search).get('share')?.trim() || '';
  const saved = loadSession();
  if (saved?.token) {
    state.token = saved.token;
    state.tokenHash = await computeTokenHash(saved.token);
    state.storageChatId = saved.storageChatId ? String(saved.storageChatId) : null;
    state.storageChatTitle = saved.storageChatTitle || null;
    if (saved.bot) applyBotIdentity(saved.bot);

    const cached = await readDriveCache(state.tokenHash);
    if (cached && (!state.storageChatId || String(cached.storageChatId) === state.storageChatId)) {
      state.storageChatId = state.storageChatId || (cached.storageChatId ? String(cached.storageChatId) : null);
      state.storageChatTitle = state.storageChatTitle || cached.storageChatTitle || null;
      state.files = Array.isArray(cached.files) ? cached.files : [];
      setFolderRecords(cached.folders || []);
      state.chatMessages = Array.isArray(cached.chatMessages) ? normalizeChatMessages(cached.chatMessages, state.storageChatId || '') : [];
      state.indexMessageId = cached.indexMessageId || null;
      state.indexFileId = cached.indexFileId || null;
      state.indexUpdatedAt = cached.indexUpdatedAt || null;
      if (!state.bot && cached.botUsername) applyBotIdentity({ username: cached.botUsername, first_name: cached.botUsername });
    }
  }

  if (shareParam) {
    await openShareLanding(shareParam);
    return;
  }

  if (!saved?.token) {
    els.tokenInput.focus({ preventScroll: true });
    if (els.tutorialVideo) { els.tutorialVideo.muted = true; els.tutorialVideo.play().catch(() => {}); }
    return;
  }

  if (state.storageChatId) {
    saveSession();
    enterApp();
    await loadData();
    return;
  }

  els.tokenInput.value = state.token;
  if (state.bot) {
    els.step1.hidden = true; els.step2.hidden = false;
    refreshChatsUI();
  }
})();
