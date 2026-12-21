/**
 * Telegram Cloud Storage — Google Apps Script backend
 * ===================================================
 *
 * A drop-in replacement for server.py when the frontend is hosted
 * statically (e.g. GitHub Pages). It exposes the same behaviour over a
 * single JSON endpoint:
 *
 *   POST <web-app-url>
 *   Body (text/plain JSON): { "action": "<name>", "token": "...", ... }
 *
 * Supported actions:
 *   bot.validate, bot.chats, bot.select-chat, bot.config, bot.restore,
 *   files.list, files.upload, files.download, files.delete,
 *   files.rename, files.move,
 *   folders.list, folders.create, folders.delete, folders.rename
 *
 * Storage:
 *   - Telegram Bot API stores the actual file bytes.
 *   - A Google Spreadsheet (created automatically on first use, its id kept
 *     in Script Properties as SPREADSHEET_ID) stores metadata in the sheets
 *     `bot_config`, `files` and `folders`.
 *   - Chunked uploads are sent one 4 MiB chunk per request (as separate
 *     Telegram documents, so files up to 2 GB work around Telegram's 50 MB
 *     sendDocument / 20 MB getFile limits); an in-flight manifest lives in
 *     CacheService until the final chunk is committed to the `files` sheet.
 *   - After every metadata change a JSON index document
 *     (telegram-cloud-index.json) is sent to the storage chat and pinned.
 *     bot.restore rebuilds the Sheets metadata from that pinned document
 *     when the same bot token is used on a fresh backend/device.
 *
 * The bot token is never stored — only its SHA-256 hash namespaces metadata.
 */

var TELEGRAM_API_BASE = 'https://api.telegram.org/bot{token}/{method}';
var MAX_FILE_SIZE = 2 * 1024 * 1024 * 1024;  // 2 GB (files are split into 4 MiB chunks)
var CHUNK_SIZE = 4 * 1024 * 1024;             // 4 MiB per chunk request
var MAX_CHUNKS = Math.ceil(MAX_FILE_SIZE / CHUNK_SIZE);
var SPREADSHEET_PROP = 'SPREADSHEET_ID';
var UPLOAD_CACHE_TTL = 21600;           // 6 hours (CacheService maximum)
var DONE_CACHE_TTL = 600;               // remember completed uploads for retries
var INDEX_FILE_NAME = 'telegram-cloud-index.json';
var INDEX_CAPTION_MARKER = 'Telegram Cloud index';
var INDEX_FORMAT = 'telegram-cloud-index';
var INDEX_VERSION = 1;

var SHEETS = {
  bot_config: ['bot_token_hash', 'bot_username', 'storage_chat_id', 'chat_title', 'updated_at',
               'index_message_id', 'index_file_id', 'index_updated_at'],
  files: ['id', 'bot_token_hash', 'file_name', 'folder_path', 'file_id', 'file_size',
          'mime_type', 'message_id', 'chat_id', 'uploaded_at', 'chunk_count', 'chunk_manifest'],
  folders: ['bot_token_hash', 'path', 'created_at']
};

var TOKEN_RE = /^\d{5,16}:[A-Za-z0-9_-]{20,}$/;
var TOKEN_SEARCH_RE = /\d{5,16}:[A-Za-z0-9_-]{20,}/;

/* ------------------------------------------------------------------------- */
/* Web app entry points                                                      */
/* ------------------------------------------------------------------------- */

function doGet(e) {
  var action = (e && e.parameter && e.parameter.action) || '';
  if (!action || action === 'ping') {
    return jsonOut_({ ok: true, service: 'telegram-cloud', version: '1.1.0' });
  }
  return jsonOut_({ ok: false, error: 'Use POST with a JSON body: {"action": "..."}' });
}

function doPost(e) {
  var body = {};
  try {
    body = parseBody_(e);
    return jsonOut_(dispatch_(String(body.action || '').trim(), body));
  } catch (err) {
    return jsonOut_({ ok: false, error: safeErrorMessage_(err, body) });
  }
}

function dispatch_(action, body) {
  switch (action) {
    case 'ping':
      return { ok: true, service: 'telegram-cloud', version: '1.1.0' };
    case 'bot.validate':
      return handleBotValidate_(body);
    case 'bot.chats':
      return handleBotChats_(body);
    case 'bot.select-chat':
      return handleBotSelectChat_(body);
    case 'bot.config':
      return handleBotConfig_(body);
    case 'bot.restore':
      return handleBotRestore_(body);
    case 'files.list':
      return handleFilesList_(body);
    case 'files.upload':
    case 'files.upload.chunk':
      return handleFilesUpload_(body);
    case 'files.download':
      return handleFilesDownload_(body);
    case 'files.delete':
      return handleFilesDelete_(body);
    case 'files.rename':
      return handleFilesRename_(body);
    case 'files.move':
      return handleFilesMove_(body);
    case 'folders.list':
      return handleFoldersList_(body);
    case 'folders.create':
      return handleFoldersCreate_(body);
    case 'folders.delete':
      return handleFoldersDelete_(body);
    case 'folders.rename':
      return handleFoldersRename_(body);
    default:
      return { ok: false, error: 'Unknown action: ' + action };
  }
}

function parseBody_(e) {
  if (e && e.postData && e.postData.contents) {
    try {
      var parsed = JSON.parse(e.postData.contents);
      if (parsed && typeof parsed === 'object') return parsed;
    } catch (err) {
      // Fall through to parameter fallback below.
    }
  }
  if (e && e.parameter && e.parameter.payload) {
    try { return JSON.parse(e.parameter.payload); } catch (err) {}
  }
  return {};
}

function jsonOut_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function safeErrorMessage_(err, body) {
  var msg = err && err.message ? err.message : String(err);
  var token = body && body.token ? cleanToken_(body.token) : null;
  if (token) msg = msg.split(token).join('***');
  return msg;
}

/* ------------------------------------------------------------------------- */
/* Token & path helpers                                                      */
/* ------------------------------------------------------------------------- */

function cleanToken_(raw) {
  if (raw === null || raw === undefined) return null;
  var text = String(raw).trim().replace(/^["']+|["']+$/g, '');
  var m = text.match(TOKEN_SEARCH_RE);
  return m ? m[0] : text;
}

function tokenFormatError_(token) {
  if (!token) {
    return 'Bot token is required. Paste the token from @BotFather — it looks like 123456789:AA…';
  }
  if (token.toLowerCase().indexOf('http://') === 0 || token.toLowerCase().indexOf('https://') === 0 ||
      token.indexOf('://') !== -1 || token.indexOf('/') !== -1) {
    return ('That looks like a link/URL, not a bot token. Paste the API token from ' +
            '@BotFather instead — it looks like 123456789:AAExxxxx (digits, a colon, then letters/digits).');
  }
  if (!TOKEN_RE.test(token)) {
    return ('That does not look like a bot token. The token from @BotFather looks like ' +
            '123456789:AAExxxxx — digits, a colon, then ~35 characters. ' +
            'Copy the whole token from BotFather (not the bot username, not a link).');
  }
  return null;
}

function tokenHash_(token) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, token, Utilities.Charset.UTF_8);
  var out = '';
  for (var i = 0; i < bytes.length; i++) {
    var b = bytes[i] < 0 ? bytes[i] + 256 : bytes[i];
    out += ('0' + b.toString(16)).slice(-2);
  }
  return out;
}

function cleanPath_(raw) {
  if (raw === null || raw === undefined) return '';
  var parts = String(raw).replace(/\\/g, '/').split('/');
  var out = [];
  for (var i = 0; i < parts.length; i++) {
    var seg = parts[i].trim();
    if (seg === '' || seg === '.') continue;
    if (seg === '..') return null;
    out.push(seg);
  }
  return out.join('/');
}

function pathIsUnder_(path, base) {
  if (!base) return true;
  return path === base || path.indexOf(base + '/') === 0;
}

function cleanFileName_(raw) {
  if (raw === null || raw === undefined) return null;
  var parts = String(raw).replace(/\\/g, '/').split('/');
  var name = parts[parts.length - 1];
  var out = '';
  for (var i = 0; i < name.length; i++) {
    var code = name.charCodeAt(i);
    if (code >= 32 && code !== 127) out += name.charAt(i);
  }
  out = out.trim();
  if (!out || out === '.' || out === '..' || out.length > 255) return null;
  return out;
}

/* ------------------------------------------------------------------------- */
/* Telegram Bot API                                                          */
/* ------------------------------------------------------------------------- */

function friendlyTelegramError_(statusCode, description, token) {
  var desc = String(description || '').toLowerCase();
  if (statusCode === 401 || statusCode === 404 ||
      desc.indexOf('unauthorized') !== -1 || desc.indexOf('not found') !== -1) {
    return ('Invalid bot token. Telegram rejected it — make sure you copied the ' +
            'full, current token from @BotFather (/mybots shows it; revoked tokens stop working).');
  }
  if (statusCode === 429 || desc.indexOf('too many') !== -1) {
    return 'Telegram rate limit reached. Wait a moment and try again.';
  }
  if (description) {
    var safe = token ? String(description).split(token).join('***') : String(description);
    return 'Telegram error: ' + safe;
  }
  return 'Could not reach Telegram. Check your connection and try again.';
}

function parseTgResponse_(resp, token) {
  var payload = {};
  try { payload = JSON.parse(resp.getContentText()); } catch (err) {}
  var code = resp.getResponseCode();
  if (code < 400 && payload && payload.ok) return payload;
  return {
    ok: false,
    error: friendlyTelegramError_(code, payload ? payload.description : null, token)
  };
}

function tgGet_(token, method, params) {
  var url = TELEGRAM_API_BASE.replace('{token}', token).replace('{method}', method);
  if (params) {
    var pairs = [];
    Object.keys(params).forEach(function (k) {
      if (params[k] !== undefined && params[k] !== null) {
        pairs.push(encodeURIComponent(k) + '=' + encodeURIComponent(String(params[k])));
      }
    });
    if (pairs.length) url += '?' + pairs.join('&');
  }
  var resp;
  try {
    resp = UrlFetchApp.fetch(url, { method: 'get', muteHttpExceptions: true });
  } catch (err) {
    return { ok: false, error: friendlyTelegramError_(0, null, token) };
  }
  return parseTgResponse_(resp, token);
}

function tgPost_(token, method, data) {
  var url = TELEGRAM_API_BASE.replace('{token}', token).replace('{method}', method);
  var resp;
  try {
    resp = UrlFetchApp.fetch(url, {
      method: 'post',
      payload: data || {},
      muteHttpExceptions: true
    });
  } catch (err) {
    return { ok: false, error: friendlyTelegramError_(0, null, token) };
  }
  return parseTgResponse_(resp, token);
}

function fetchTelegramFile_(token, tgFileId) {
  var info = tgGet_(token, 'getFile', { file_id: tgFileId });
  if (!info.ok) return { ok: false, error: 'could not resolve file on telegram' };
  var filePath = info.result && info.result.file_path;
  if (!filePath) return { ok: false, error: 'no file path from telegram' };
  var url = 'https://api.telegram.org/file/bot' + token + '/' + filePath;
  var resp;
  try {
    resp = UrlFetchApp.fetch(url, { method: 'get', muteHttpExceptions: true });
  } catch (err) {
    return { ok: false, error: friendlyTelegramError_(0, null, token) };
  }
  if (resp.getResponseCode() >= 400) {
    return { ok: false, error: 'could not download file from telegram' };
  }
  return { ok: true, blob: resp.getBlob() };
}

/* ------------------------------------------------------------------------- */
/* Google Sheets metadata store                                              */
/* ------------------------------------------------------------------------- */

function getSpreadsheet_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty(SPREADSHEET_PROP);
  if (id) {
    try {
      return SpreadsheetApp.openById(id);
    } catch (err) {
      throw new Error('Metadata spreadsheet is not accessible. Restore access or clear the ' +
                      SPREADSHEET_PROP + ' script property.');
    }
  }
  var ss = SpreadsheetApp.create('Telegram Cloud Metadata');
  props.setProperty(SPREADSHEET_PROP, ss.getId());
  ensureSheets_(ss);
  return ss;
}

function ensureSheets_(ss) {
  Object.keys(SHEETS).forEach(function (name) {
    ensureSheet_(ss, name, SHEETS[name]);
  });
}

function ensureSheet_(ss, name, headers) {
  var sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, headers.length).setValues([headers]);
    sh.setFrozenRows(1);
    return sh;
  }
  var lastCol = sh.getLastColumn();
  var existing = lastCol > 0 ? sh.getRange(1, 1, 1, lastCol).getValues()[0] : [];
  if (existing.join('').trim() === '') {
    sh.getRange(1, 1, 1, headers.length).setValues([headers]);
    sh.setFrozenRows(1);
    return sh;
  }
  // Append any newly-added columns (e.g. schema evolution) without touching data.
  var lower = existing.map(function (x) { return String(x).trim(); });
  var missing = headers.filter(function (h) { return lower.indexOf(h) === -1; });
  if (missing.length) {
    sh.getRange(1, existing.length + 1, 1, missing.length).setValues([missing]);
  }
  return sh;
}

function readTable_(name) {
  var headers = SHEETS[name];
  var ss = getSpreadsheet_();
  var sheet = ensureSheet_(ss, name, headers);
  var values = sheet.getDataRange().getValues();
  var rows = [];
  for (var i = 1; i < values.length; i++) {
    var arr = values[i];
    var blank = true;
    for (var c = 0; c < arr.length; c++) {
      if (String(arr[c]).trim() !== '') { blank = false; break; }
    }
    if (blank) continue;
    var obj = { _row: i + 1 };
    for (var j = 0; j < headers.length; j++) {
      obj[headers[j]] = arr[j] === undefined ? '' : arr[j];
    }
    rows.push(obj);
  }
  return { sheet: sheet, headers: headers, rows: rows };
}

function appendRow_(name, obj) {
  var headers = SHEETS[name];
  var sheet = ensureSheet_(getSpreadsheet_(), name, headers);
  var values = headers.map(function (h) {
    var v = obj[h];
    return (v === undefined || v === null) ? '' : v;
  });
  sheet.appendRow(values);
}

function appendRows_(name, objs) {
  if (!objs || !objs.length) return;
  var headers = SHEETS[name];
  var sheet = ensureSheet_(getSpreadsheet_(), name, headers);
  var values = objs.map(function (obj) {
    return headers.map(function (h) {
      var v = obj[h];
      return (v === undefined || v === null) ? '' : v;
    });
  });
  sheet.getRange(sheet.getLastRow() + 1, 1, values.length, headers.length).setValues(values);
}

function updateRow_(sheet, headers, rowIndex, obj) {
  var values = headers.map(function (h) {
    var v = obj[h];
    return (v === undefined || v === null) ? '' : v;
  });
  sheet.getRange(rowIndex, 1, 1, headers.length).setValues([values]);
}

function deleteRows_(sheet, rowIndices) {
  var unique = {};
  rowIndices.forEach(function (r) { unique[r] = true; });
  var sorted = Object.keys(unique).map(Number).sort(function (a, b) { return b - a; });
  sorted.forEach(function (r) { if (r > 1) sheet.deleteRow(r); });
}

function deleteRowsWhere_(name, predicate) {
  var t = readTable_(name);
  var targets = t.rows.filter(predicate).map(function (r) { return r._row; });
  deleteRows_(t.sheet, targets);
  return targets.length;
}

function withLock_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    return fn();
  } finally {
    lock.releaseLock();
  }
}

function nowIso_() {
  return new Date().toISOString();
}

function manifestOfRow_(row) {
  var raw = row ? row.chunk_manifest : null;
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  try {
    var parsed = JSON.parse(String(raw));
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    return [];
  }
}

function findConfig_(h) {
  var t = readTable_('bot_config');
  for (var i = 0; i < t.rows.length; i++) {
    if (String(t.rows[i].bot_token_hash) === h) return t.rows[i];
  }
  return null;
}

function ensureFolder_(h, path) {
  if (!path) return;
  var t = readTable_('folders');
  for (var i = 0; i < t.rows.length; i++) {
    if (String(t.rows[i].bot_token_hash) === h && String(t.rows[i].path) === path) return;
  }
  appendRow_('folders', { bot_token_hash: h, path: path, created_at: nowIso_() });
}

/* ------------------------------------------------------------------------- */
/* Action: bot.*                                                             */
/* ------------------------------------------------------------------------- */

function handleBotValidate_(body) {
  var token = cleanToken_(body.token);
  var fmtErr = tokenFormatError_(token);
  if (fmtErr) return { ok: false, error: fmtErr };
  var result = tgGet_(token, 'getMe', {});
  if (!result.ok) return { ok: false, error: result.error || 'invalid token' };
  var bot = result.result || {};
  return {
    ok: true,
    bot: {
      id: bot.id,
      username: bot.username,
      first_name: bot.first_name,
      can_join_groups: bot.can_join_groups,
      can_read_all_group_messages: bot.can_read_all_group_messages
    }
  };
}

function handleBotChats_(body) {
  var token = cleanToken_(body.token);
  var fmtErr = tokenFormatError_(token);
  if (fmtErr) return { ok: false, error: fmtErr };
  var result = tgGet_(token, 'getUpdates', { limit: 100, timeout: 0 });
  if (!result.ok) return { ok: false, error: result.error || 'failed to fetch updates' };
  var chats = {};
  var list = [];
  (result.result || []).forEach(function (update) {
    var message = update.message || update.edited_message || update.channel_post;
    var chat = message ? message.chat : null;
    if (!chat) return;
    var cid = String(chat.id);
    if (chats[cid]) return;
    chats[cid] = true;
    list.push({
      id: cid,
      type: chat.type,
      title: chat.title || chat.first_name || 'Unknown',
      username: chat.username || null
    });
  });
  return { ok: true, chats: list };
}

function handleBotSelectChat_(body) {
  var token = cleanToken_(body.token);
  var chatId = body.chat_id;
  var chatTitle = body.chat_title ? String(body.chat_title).trim() : '';
  if (!token || !chatId) return { ok: false, error: 'token and chat_id required' };
  var fmtErr = tokenFormatError_(token);
  if (fmtErr) return { ok: false, error: fmtErr };
  var me = tgGet_(token, 'getMe', {});
  if (!me.ok) return { ok: false, error: me.error || 'invalid token' };
  var botUsername = (me.result && me.result.username) || '';
  var h = tokenHash_(token);

  var outcome = withLock_(function () {
    var t = readTable_('bot_config');
    var existing = null;
    for (var i = 0; i < t.rows.length; i++) {
      if (String(t.rows[i].bot_token_hash) === h) { existing = t.rows[i]; break; }
    }
    var title = chatTitle || (existing ? existing.chat_title : '');
    var sameChat = !!(existing && String(existing.storage_chat_id || '') === String(chatId));
    var rec = {
      bot_token_hash: h,
      bot_username: botUsername,
      storage_chat_id: String(chatId),
      chat_title: title,
      updated_at: nowIso_(),
      index_message_id: sameChat ? (existing.index_message_id || '') : '',
      index_file_id: sameChat ? (existing.index_file_id || '') : '',
      index_updated_at: sameChat ? (existing.index_updated_at || '') : ''
    };
    if (existing) updateRow_(t.sheet, t.headers, existing._row, rec);
    else appendRow_('bot_config', rec);
    var filesCount = readTable_('files').rows.filter(function (r) {
      return String(r.bot_token_hash) === h;
    }).length;
    var foldersCount = readTable_('folders').rows.filter(function (r) {
      return String(r.bot_token_hash) === h;
    }).length;
    return { title: title, localEmpty: filesCount === 0 && foldersCount === 0 };
  });

  var restored = null;
  var restoreError = null;
  var finalTitle = outcome.title;
  if (outcome.localEmpty) {
    var res = restoreFromTelegram_(token, h, String(chatId));
    if (res.ok) {
      restored = res.restored;
      finalTitle = res.chat_title || finalTitle;
    } else if (res.not_found) {
      syncIndexBestEffort_(token, h, String(chatId));
    } else {
      restoreError = res.error;
      syncIndexBestEffort_(token, h, String(chatId));
    }
  } else {
    syncIndexBestEffort_(token, h, String(chatId));
  }

  return {
    ok: true,
    bot_username: botUsername,
    storage_chat_id: String(chatId),
    chat_title: finalTitle || null,
    restored: restored,
    restore_error: restoreError
  };
}

function handleBotConfig_(body) {
  var token = cleanToken_(body.token);
  if (!token) return { ok: false, error: 'token required' };
  var h = tokenHash_(token);
  var row = findConfig_(h);
  if (!row) return { ok: false, error: 'no storage chat selected' };
  // Existing drives created before the index feature get indexed on first login.
  if (!row.index_message_id) {
    syncIndexBestEffort_(token, h, String(row.storage_chat_id || ''));
  }
  return {
    ok: true,
    bot_username: row.bot_username || null,
    storage_chat_id: String(row.storage_chat_id || ''),
    chat_title: row.chat_title || null
  };
}

function handleBotRestore_(body) {
  var auth = requireToken_(body);
  if (auth.error) return { ok: false, error: auth.error };
  var token = auth.token;
  var h = tokenHash_(token);
  var chatId = body.chat_id ? String(body.chat_id) : '';
  if (!chatId) {
    var cfg = findConfig_(h);
    chatId = cfg && cfg.storage_chat_id ? String(cfg.storage_chat_id) : '';
  }
  if (!chatId) {
    return { ok: false, error: 'no storage chat selected. Open setup and choose a chat first' };
  }
  var res = restoreFromTelegram_(token, h, chatId);
  if (!res.ok) return res;
  return { ok: true, restored: res.restored, chat_title: res.chat_title };
}

/* ------------------------------------------------------------------------- */
/* Telegram-backed metadata index (restore on a new device / fresh backend)  */
/* ------------------------------------------------------------------------- */

function buildIndexPayload_(h) {
  var cfg = findConfig_(h);
  var filesTable = readTable_('files');
  var foldersTable = readTable_('folders');
  var files = filesTable.rows
    .filter(function (r) { return String(r.bot_token_hash) === h; })
    .map(function (r) {
      var manifest = manifestOfRow_(r);
      return {
        id: String(r.id || ''),
        file_name: String(r.file_name || ''),
        folder_path: String(r.folder_path || ''),
        file_id: String(r.file_id || ''),
        file_size: Number(r.file_size) || 0,
        mime_type: String(r.mime_type || 'application/octet-stream'),
        message_id: Number(r.message_id) || 0,
        chat_id: String(r.chat_id || ''),
        uploaded_at: String(r.uploaded_at || ''),
        chunk_count: Number(r.chunk_count) || 0,
        chunk_manifest: manifest.length ? manifest : null
      };
    })
    .sort(function (a, b) { return String(a.uploaded_at).localeCompare(String(b.uploaded_at)); });
  var folders = foldersTable.rows
    .filter(function (r) { return String(r.bot_token_hash) === h; })
    .map(function (r) { return { path: String(r.path || ''), created_at: String(r.created_at || '') }; })
    .sort(function (a, b) { return String(a.path).localeCompare(String(b.path)); });
  return {
    format: INDEX_FORMAT,
    version: INDEX_VERSION,
    bot_username: (cfg && cfg.bot_username) || null,
    chat_title: (cfg && cfg.chat_title) || null,
    storage_chat_id: (cfg && cfg.storage_chat_id) ? String(cfg.storage_chat_id) : '',
    updated_at: nowIso_(),
    files: files,
    folders: folders
  };
}

function syncIndex_(token, h, chatId) {
  h = h || tokenHash_(token);
  var cfg = findConfig_(h);
  if (!cfg) return { ok: false, error: 'no storage chat selected' };
  var targetChat = String(chatId || cfg.storage_chat_id || '').trim();
  if (!targetChat) return { ok: false, error: 'no storage chat selected' };

  return withLock_(function () {
    var before = findConfig_(h) || cfg;
    var payload = buildIndexPayload_(h);
    payload.storage_chat_id = targetChat;
    var blob = Utilities.newBlob(JSON.stringify(payload), 'application/json', INDEX_FILE_NAME);
    var res = tgPost_(token, 'sendDocument', {
      chat_id: targetChat,
      caption: INDEX_CAPTION_MARKER,
      document: blob
    });
    if (!res.ok) return { ok: false, error: res.error || 'could not publish index' };
    var sent = res.result || {};
    var messageId = sent.message_id;
    var fileId = sent.document && sent.document.file_id;
    if (!messageId || !fileId) {
      return { ok: false, error: 'telegram returned an incomplete index message' };
    }
    var pin = tgPost_(token, 'pinChatMessage', {
      chat_id: targetChat,
      message_id: messageId,
      disable_notification: 'true'
    });
    if (!pin.ok) {
      tgPost_(token, 'deleteMessage', { chat_id: targetChat, message_id: messageId });
      return { ok: false, error: pin.error || 'could not pin index' };
    }

    var t = readTable_('bot_config');
    var existing = null;
    for (var i = 0; i < t.rows.length; i++) {
      if (String(t.rows[i].bot_token_hash) === h) { existing = t.rows[i]; break; }
    }
    var updatedAt = nowIso_();
    var rec = existing ? existing : { bot_token_hash: h, bot_username: before.bot_username || '' };
    rec.bot_token_hash = h;
    rec.storage_chat_id = targetChat;
    rec.index_message_id = String(messageId);
    rec.index_file_id = String(fileId);
    rec.index_updated_at = updatedAt;
    if (existing) updateRow_(t.sheet, t.headers, existing._row, rec);
    else appendRow_('bot_config', rec);

    if (before.index_message_id && String(before.index_message_id) !== String(messageId) &&
        String(before.storage_chat_id) === targetChat) {
      tgPost_(token, 'deleteMessage', { chat_id: targetChat, message_id: before.index_message_id });
    }
    return { ok: true, message_id: messageId, file_id: fileId, updated_at: updatedAt };
  });
}

function syncIndexBestEffort_(token, h, chatId) {
  try {
    return syncIndex_(token, h, chatId);
  } catch (err) {
    return { ok: false, error: 'index sync failed' };
  }
}

function fetchPinnedIndex_(token, chatId) {
  var chat = tgGet_(token, 'getChat', { chat_id: chatId });
  if (!chat.ok) return { ok: false, error: chat.error || 'could not access chat' };
  var info = chat.result || {};
  var pinned = info.pinned_message || {};
  var doc = pinned.document || {};
  if (!doc.file_id ||
      (doc.file_name !== INDEX_FILE_NAME && pinned.caption !== INDEX_CAPTION_MARKER)) {
    return {
      ok: false,
      not_found: true,
      error: 'No Telegram Cloud index is pinned in this chat yet. Upload a file first, ' +
             'or make sure the bot can pin messages in this chat.'
    };
  }
  var fetched = fetchTelegramFile_(token, doc.file_id);
  if (!fetched.ok) {
    return { ok: false, error: fetched.error || 'could not download the pinned index from Telegram' };
  }
  var payload;
  try {
    payload = JSON.parse(fetched.blob.getDataAsString());
  } catch (err) {
    return { ok: false, error: 'The pinned index on Telegram is not valid JSON.' };
  }
  if (!payload || payload.format !== INDEX_FORMAT) {
    return { ok: false, error: 'The pinned message is not a Telegram Cloud index.' };
  }
  var version = parseInt(payload.version, 10) || 0;
  if (version < 1 || version > INDEX_VERSION) {
    return { ok: false, error: 'The pinned index has an unsupported version.' };
  }
  return {
    ok: true,
    index: payload,
    chat_info: info,
    pinned_message_id: pinned.message_id,
    tg_file_id: doc.file_id
  };
}

function restoreFromTelegram_(token, h, chatId) {
  chatId = String(chatId);
  var found = fetchPinnedIndex_(token, chatId);
  if (!found.ok) return found;
  var payload = found.index || {};
  var idxChat = String(payload.storage_chat_id || '').trim();
  if (idxChat && idxChat !== chatId) {
    return { ok: false, error: 'The pinned index belongs to a different chat.' };
  }
  if (!Array.isArray(payload.files) || !Array.isArray(payload.folders)) {
    return { ok: false, error: 'The pinned index is corrupted (missing file list).' };
  }

  var files = [];
  var seenIds = {};
  payload.files.forEach(function (item) {
    if (!item || typeof item !== 'object') return;
    var fid = String(item.id || '').trim();
    var name = cleanFileName_(item.file_name);
    var folderPath = cleanPath_(item.folder_path || '');
    if (!fid || !name || folderPath === null || seenIds[fid]) return;
    var manifest = Array.isArray(item.chunk_manifest) ? item.chunk_manifest.filter(function (m) {
      return m && typeof m === 'object' && m.telegram_file_id;
    }) : [];
    manifest.sort(function (a, b) {
      return (Number(a.chunk_index) || 0) - (Number(b.chunk_index) || 0);
    });
    files.push({
      id: fid,
      file_name: name,
      folder_path: folderPath,
      file_id: String(item.file_id || ''),
      file_size: Number(item.file_size) || 0,
      mime_type: String(item.mime_type || 'application/octet-stream'),
      message_id: Number(item.message_id) || 0,
      chat_id: String(item.chat_id || idxChat || chatId),
      uploaded_at: String(item.uploaded_at || ''),
      chunk_count: manifest.length || (Number(item.chunk_count) || 0),
      chunk_manifest: manifest.length ? manifest : null
    });
    seenIds[fid] = true;
  });

  var seenPaths = {};
  var folders = [];
  payload.folders.forEach(function (item) {
    var p = cleanPath_(item && typeof item === 'object' ? item.path : item);
    if (!p || seenPaths[p]) return;
    seenPaths[p] = true;
    folders.push({
      path: p,
      created_at: String((item && typeof item === 'object' && item.created_at) || '')
    });
  });

  var chatInfo = found.chat_info || {};
  var chatTitle = payload.chat_title || chatInfo.title || chatInfo.first_name || '';
  var botUsername = payload.bot_username || '';
  var now = nowIso_();
  var pinnedId = found.pinned_message_id;
  var tgFileId = found.tg_file_id;
  var updatedAt = String(payload.updated_at || now);

  withLock_(function () {
    deleteRowsWhere_('files', function (r) { return String(r.bot_token_hash) === h; });
    deleteRowsWhere_('folders', function (r) { return String(r.bot_token_hash) === h; });
    appendRows_('files', files.map(function (f) {
      return {
        id: f.id,
        bot_token_hash: h,
        file_name: f.file_name,
        folder_path: f.folder_path,
        file_id: f.file_id,
        file_size: f.file_size,
        mime_type: f.mime_type,
        message_id: f.message_id,
        chat_id: f.chat_id,
        uploaded_at: f.uploaded_at || now,
        chunk_count: f.chunk_count,
        chunk_manifest: f.chunk_manifest ? JSON.stringify(f.chunk_manifest) : ''
      };
    }));
    appendRows_('folders', folders.map(function (f) {
      return { bot_token_hash: h, path: f.path, created_at: f.created_at || now };
    }));

    var t = readTable_('bot_config');
    var existing = null;
    for (var i = 0; i < t.rows.length; i++) {
      if (String(t.rows[i].bot_token_hash) === h) { existing = t.rows[i]; break; }
    }
    var rec = existing ? existing : {};
    rec.bot_token_hash = h;
    rec.bot_username = botUsername || rec.bot_username || '';
    rec.storage_chat_id = chatId;
    rec.chat_title = chatTitle || rec.chat_title || '';
    rec.updated_at = now;
    rec.index_message_id = String(pinnedId || rec.index_message_id || '');
    rec.index_file_id = String(tgFileId || rec.index_file_id || '');
    rec.index_updated_at = updatedAt;
    if (existing) updateRow_(t.sheet, t.headers, existing._row, rec);
    else appendRow_('bot_config', rec);
  });

  return {
    ok: true,
    restored: { files: files.length, folders: folders.length, updated_at: updatedAt },
    chat_title: chatTitle || null
  };
}

/* ------------------------------------------------------------------------- */
/* Action: files.* / folders.*                                               */
/* ------------------------------------------------------------------------- */

function requireToken_(body) {
  var token = cleanToken_(body.token);
  var fmtErr = tokenFormatError_(token);
  if (fmtErr) return { token: null, error: fmtErr };
  return { token: token, error: null };
}

function handleFilesList_(body) {
  var auth = requireToken_(body);
  if (auth.error) return { ok: false, error: auth.error };
  var h = tokenHash_(auth.token);
  var t = readTable_('files');
  var files = t.rows
    .filter(function (r) { return String(r.bot_token_hash) === h; })
    .map(function (r) {
      return {
        id: r.id,
        file_name: r.file_name,
        folder_path: r.folder_path || '',
        file_size: Number(r.file_size) || 0,
        mime_type: r.mime_type || '',
        uploaded_at: r.uploaded_at || '',
        chunk_count: Number(r.chunk_count) || 0
      };
    })
    .sort(function (a, b) { return String(b.uploaded_at).localeCompare(String(a.uploaded_at)); });
  return { ok: true, files: files, limit_mb: Math.floor(MAX_FILE_SIZE / (1024 * 1024)) };
}

function handleFoldersList_(body) {
  var auth = requireToken_(body);
  if (auth.error) return { ok: false, error: auth.error };
  var h = tokenHash_(auth.token);
  var t = readTable_('folders');
  var folders = t.rows
    .filter(function (r) { return String(r.bot_token_hash) === h; })
    .map(function (r) { return { path: r.path, created_at: r.created_at || '' }; })
    .sort(function (a, b) { return String(a.path).localeCompare(String(b.path)); });
  return { ok: true, folders: folders };
}

function handleFoldersCreate_(body) {
  var auth = requireToken_(body);
  if (auth.error) return { ok: false, error: auth.error };
  var path = cleanPath_(body.path);
  if (!path) return { ok: false, error: 'folder path is required' };
  if (path === null) return { ok: false, error: 'invalid folder path' };
  var token = auth.token;
  var h = tokenHash_(token);
  withLock_(function () { ensureFolder_(h, path); });
  syncIndexBestEffort_(token, h);
  return { ok: true, folder: { path: path } };
}

function deleteFileTelegram_(token, fileRow) {
  var chatId = fileRow.chat_id;
  if (!chatId) return;
  var manifest = manifestOfRow_(fileRow);
  if (manifest.length) {
    manifest
      .slice()
      .sort(function (a, b) { return (a.chunk_index || 0) - (b.chunk_index || 0); })
      .forEach(function (m) {
        if (m.telegram_message_id) {
          tgPost_(token, 'deleteMessage', { chat_id: chatId, message_id: m.telegram_message_id });
        }
      });
  } else if (fileRow.message_id) {
    tgPost_(token, 'deleteMessage', { chat_id: chatId, message_id: fileRow.message_id });
  }
}

function handleFoldersDelete_(body) {
  var auth = requireToken_(body);
  if (auth.error) return { ok: false, error: auth.error };
  var token = auth.token;
  var path = cleanPath_(body.path);
  if (path === null || !path) return { ok: false, error: 'invalid folder path' };
  var recursive = ['1', 'true', 'yes'].indexOf(String(body.recursive || '').toLowerCase()) !== -1;
  var h = tokenHash_(token);

  var filesTable = readTable_('files');
  var foldersTable = readTable_('folders');
  var filesUnder = filesTable.rows.filter(function (f) {
    return String(f.bot_token_hash) === h && pathIsUnder_(String(f.folder_path || ''), path);
  });
  var foldersUnder = foldersTable.rows.filter(function (f) {
    return String(f.bot_token_hash) === h && pathIsUnder_(String(f.path || ''), path);
  });

  if ((filesUnder.length || foldersUnder.length > 1) && !recursive) {
    return {
      ok: false,
      error: 'folder is not empty',
      file_count: filesUnder.length,
      folder_count: Math.max(0, foldersUnder.length - 1)
    };
  }

  // Remove Telegram messages first (network), then delete rows atomically.
  filesUnder.forEach(function (f) { deleteFileTelegram_(token, f); });
  var fileIds = {};
  filesUnder.forEach(function (f) { fileIds[String(f.id)] = true; });
  withLock_(function () {
    deleteRowsWhere_('files', function (r) {
      return String(r.bot_token_hash) === h && fileIds[String(r.id)] === true;
    });
    deleteRowsWhere_('folders', function (r) {
      return String(r.bot_token_hash) === h && pathIsUnder_(String(r.path || ''), path);
    });
  });
  syncIndexBestEffort_(token, h);
  return {
    ok: true,
    deleted_files: filesUnder.length,
    deleted_folders: foldersUnder.length
  };
}

function handleFoldersRename_(body) {
  var auth = requireToken_(body);
  if (auth.error) return { ok: false, error: auth.error };
  var token = auth.token;
  var h = tokenHash_(token);
  var oldPath = cleanPath_(body.old_path);
  var newPath = cleanPath_(body.new_path);
  if (!oldPath || newPath === null || !newPath) return { ok: false, error: 'invalid folder path' };
  if (newPath === oldPath) return { ok: false, error: 'new name is the same as the old name' };
  if (pathIsUnder_(newPath, oldPath)) return { ok: false, error: 'a folder cannot be moved into itself' };

  var result = withLock_(function () {
    var filesTable = readTable_('files');
    var foldersTable = readTable_('folders');
    var destExplicit = foldersTable.rows.some(function (f) {
      return String(f.bot_token_hash) === h && pathIsUnder_(String(f.path || ''), newPath);
    });
    var destImplied = filesTable.rows.some(function (f) {
      if (String(f.bot_token_hash) !== h) return false;
      var fp = String(f.folder_path || '');
      return fp === newPath || fp.indexOf(newPath + '/') === 0;
    });
    if (destExplicit || destImplied) {
      return { ok: false, error: 'a folder with that name already exists there' };
    }

    var rewrite = function (old) { return newPath + old.slice(oldPath.length); };

    filesTable.rows.forEach(function (f) {
      if (String(f.bot_token_hash) !== h) return;
      var fp = String(f.folder_path || '');
      if (pathIsUnder_(fp, oldPath)) {
        f.folder_path = rewrite(fp);
        updateRow_(filesTable.sheet, filesTable.headers, f._row, f);
      }
    });
    var newPathExists = false;
    foldersTable.rows.forEach(function (f) {
      if (String(f.bot_token_hash) !== h) return;
      var p = String(f.path || '');
      if (pathIsUnder_(p, oldPath)) {
        var np = rewrite(p);
        if (np === newPath) newPathExists = true;
        updateRow_(foldersTable.sheet, foldersTable.headers, f._row, {
          bot_token_hash: h,
          path: np,
          created_at: f.created_at
        });
      } else if (p === newPath) {
        newPathExists = true;
      }
    });
    if (!newPathExists) {
      appendRow_('folders', { bot_token_hash: h, path: newPath, created_at: nowIso_() });
    }
    return { ok: true, old_path: oldPath, new_path: newPath };
  });
  if (result.ok) syncIndexBestEffort_(token, h);
  return result;
}

function handleFilesMove_(body) {
  var auth = requireToken_(body);
  if (auth.error) return { ok: false, error: auth.error };
  var fileId = body.id;
  var folderPath = cleanPath_(body.folder_path === undefined ? '' : body.folder_path);
  if (!fileId || folderPath === null) {
    return { ok: false, error: 'file id and a valid folder_path are required' };
  }
  var token = auth.token;
  var h = tokenHash_(token);
  var result = withLock_(function () {
    var t = readTable_('files');
    var row = null;
    for (var i = 0; i < t.rows.length; i++) {
      if (String(t.rows[i].id) === String(fileId) && String(t.rows[i].bot_token_hash) === h) {
        row = t.rows[i];
        break;
      }
    }
    if (!row) return { ok: false, error: 'file not found' };
    if (folderPath) ensureFolder_(h, folderPath);
    row.folder_path = folderPath;
    updateRow_(t.sheet, t.headers, row._row, row);
    return { ok: true, id: String(fileId), folder_path: folderPath };
  });
  if (result.ok) syncIndexBestEffort_(token, h);
  return result;
}

function handleFilesRename_(body) {
  var auth = requireToken_(body);
  if (auth.error) return { ok: false, error: auth.error };
  var fileId = body.id;
  var newName = String(body.file_name || '').trim();
  var badControl = false;
  for (var i = 0; i < newName.length; i++) {
    if (newName.charCodeAt(i) < 32) { badControl = true; break; }
  }
  if (!fileId || !newName || newName.indexOf('/') !== -1 || newName.indexOf('\\') !== -1 ||
      newName.indexOf('"') !== -1 || badControl || newName === '.' || newName === '..' ||
      newName.length > 255) {
    return { ok: false, error: 'invalid file name' };
  }
  var token = auth.token;
  var h = tokenHash_(token);
  var updated = null;
  withLock_(function () {
    var t = readTable_('files');
    for (var j = 0; j < t.rows.length; j++) {
      if (String(t.rows[j].id) === String(fileId) && String(t.rows[j].bot_token_hash) === h) {
        var row = t.rows[j];
        row.file_name = newName;
        updateRow_(t.sheet, t.headers, row._row, row);
        updated = row;
        break;
      }
    }
  });
  if (!updated) return { ok: false, error: 'file not found' };

  // Best effort: keep Telegram captions in sync.
  if (updated.chat_id) {
    var manifest = manifestOfRow_(updated);
    if (manifest.length) {
      manifest.forEach(function (m) {
        if (m.telegram_message_id) {
          tgPost_(token, 'editMessageCaption', {
            chat_id: updated.chat_id,
            message_id: m.telegram_message_id,
            caption: newName
          });
        }
      });
    } else if (updated.message_id) {
      tgPost_(token, 'editMessageCaption', {
        chat_id: updated.chat_id,
        message_id: updated.message_id,
        caption: newName
      });
    }
  }
  syncIndexBestEffort_(token, h);
  return { ok: true, id: String(fileId), file_name: newName };
}

function handleFilesDelete_(body) {
  var auth = requireToken_(body);
  if (auth.error) return { ok: false, error: auth.error };
  var fileId = body.id;
  if (!fileId) return { ok: false, error: 'file id required' };
  var token = auth.token;
  var h = tokenHash_(token);
  var t = readTable_('files');
  var row = null;
  for (var i = 0; i < t.rows.length; i++) {
    if (String(t.rows[i].id) === String(fileId) && String(t.rows[i].bot_token_hash) === h) {
      row = t.rows[i];
      break;
    }
  }
  if (!row) return { ok: false, error: 'file not found' };
  deleteFileTelegram_(token, row);
  withLock_(function () {
    deleteRowsWhere_('files', function (r) {
      return String(r.id) === String(fileId) && String(r.bot_token_hash) === h;
    });
  });
  syncIndexBestEffort_(token, h);
  return { ok: true };
}

/* ------------------------------------------------------------------------- */
/* Action: files.upload (chunked; one Telegram document per chunk)           */
/* ------------------------------------------------------------------------- */

function handleFilesUpload_(body) {
  var auth = requireToken_(body);
  if (auth.error) return { ok: false, error: auth.error };
  var token = auth.token;
  var h = tokenHash_(token);

  var fileName = cleanFileName_(body.file_name);
  if (!fileName) return { ok: false, error: 'valid file_name required' };

  var fileSize = parseInt(body.file_size, 10);
  if (!isFinite(fileSize) || fileSize <= 0) {
    return { ok: false, error: 'valid non-empty file_size required' };
  }
  if (fileSize > MAX_FILE_SIZE) {
    return {
      ok: false,
      error: 'file too large. Maximum file size is ' +
             Math.floor(MAX_FILE_SIZE / (1024 * 1024)) + ' MB'
    };
  }
  var chunkCount = parseInt(body.chunk_count, 10);
  if (!isFinite(chunkCount) || chunkCount < 1 || chunkCount > MAX_CHUNKS) {
    return { ok: false, error: 'invalid chunk_count' };
  }
  var expectedChunks = Math.max(1, Math.ceil(fileSize / CHUNK_SIZE));
  if (chunkCount !== expectedChunks) {
    return { ok: false, error: 'chunk_count mismatch (expected ' + expectedChunks + ')' };
  }
  var idx = parseInt(body.chunk_index, 10);
  if (!isFinite(idx) || idx < 0 || idx >= chunkCount) {
    return { ok: false, error: 'invalid chunk_index' };
  }
  var uploadId = String(body.upload_id || body.file_id || '').trim();
  if (!/^[A-Za-z0-9_-]{8,80}$/.test(uploadId)) {
    return { ok: false, error: 'valid upload_id required' };
  }
  var folderPath = cleanPath_(body.folder_path === undefined ? '' : body.folder_path);
  if (folderPath === null) return { ok: false, error: 'invalid folder path' };
  var mimeType = String(body.mime_type || 'application/octet-stream').slice(0, 255);
  if (typeof body.data !== 'string' || !body.data) {
    return { ok: false, error: 'no chunk data provided' };
  }

  var config = findConfig_(h);
  if (!config || !config.storage_chat_id) {
    return { ok: false, error: 'no storage chat selected. Open setup and choose a chat first' };
  }
  var chatId = String(config.storage_chat_id);

  var cache = CacheService.getScriptCache();
  var stateKey = 'tc_up_' + h.slice(0, 20) + '_' + uploadId;
  var doneKey = 'tc_done_' + h.slice(0, 20) + '_' + uploadId;

  var state = null;
  try {
    var cached = cache.get(stateKey);
    if (cached) state = JSON.parse(cached);
  } catch (err) {
    state = null;
  }

  if (!state) {
    var doneCached = cache.get(doneKey);
    if (doneCached) {
      try { return JSON.parse(doneCached); } catch (err2) {}
    }
    if (idx !== 0) {
      return { ok: false, error: 'upload session expired; send chunk_index 0 first' };
    }
    state = {
      file_name: fileName,
      file_size: fileSize,
      chunk_count: chunkCount,
      folder_path: folderPath,
      mime_type: mimeType,
      manifest: []
    };
  }

  if (Number(state.chunk_count) !== chunkCount || Number(state.file_size) !== fileSize) {
    return { ok: false, error: 'upload metadata changed mid-upload' };
  }

  // Idempotent retry: if this chunk was already stored, don't resend it.
  var existingEntry = null;
  for (var e = 0; e < state.manifest.length; e++) {
    if (Number(state.manifest[e].chunk_index) === idx) {
      existingEntry = state.manifest[e];
      break;
    }
  }

  if (!existingEntry) {
    if (idx !== state.manifest.length) {
      return {
        ok: false,
        error: 'chunk index out of order (expected ' + state.manifest.length + ', got ' + idx + ')'
      };
    }
    var bytes;
    try {
      bytes = Utilities.base64Decode(body.data);
    } catch (err) {
      return { ok: false, error: 'invalid base64 chunk data' };
    }
    var blob = Utilities.newBlob(bytes, state.mime_type, state.file_name);
    var caption = chunkCount > 1
      ? state.file_name + ' part ' + (idx + 1) + '/' + chunkCount
      : state.file_name;
    var result = tgPost_(token, 'sendDocument', {
      chat_id: chatId,
      caption: caption,
      document: blob
    });
    if (!result.ok) {
      return { ok: false, error: 'telegram upload failed: ' + (result.error || 'unknown telegram error') };
    }
    var doc = (result.result && result.result.document) || {};
    var message = result.result || {};
    if (!doc.file_id) {
      return { ok: false, error: 'telegram did not return a document file_id' };
    }
    existingEntry = {
      chunk_index: idx,
      telegram_file_id: doc.file_id,
      telegram_message_id: message.message_id,
      chunk_size: doc.file_size || bytes.length
    };
    state.manifest.push(existingEntry);
  }

  if (idx < chunkCount - 1) {
    cache.put(stateKey, JSON.stringify(state), UPLOAD_CACHE_TTL);
    return { ok: true, done: false, chunk_index: idx };
  }

  // ---- Final chunk: verify manifest and commit metadata ----
  if (state.manifest.length !== chunkCount) {
    return { ok: false, error: 'upload incomplete: missing chunks' };
  }
  var manifest = state.manifest.slice().sort(function (a, b) {
    return Number(a.chunk_index) - Number(b.chunk_index);
  });
  for (var m = 0; m < manifest.length; m++) {
    if (Number(manifest[m].chunk_index) !== m) {
      return { ok: false, error: 'upload incomplete: missing chunk ' + m };
    }
  }

  var fileId = Utilities.getUuid();
  var uploadedAt = nowIso_();
  var fileRow = {
    id: fileId,
    bot_token_hash: h,
    file_name: state.file_name,
    folder_path: state.folder_path || '',
    file_id: '',
    file_size: fileSize,
    mime_type: state.mime_type,
    message_id: 0,
    chat_id: chatId,
    uploaded_at: uploadedAt,
    chunk_count: chunkCount,
    chunk_manifest: JSON.stringify(manifest)
  };
  withLock_(function () {
    if (fileRow.folder_path) ensureFolder_(h, fileRow.folder_path);
    appendRow_('files', fileRow);
  });
  syncIndexBestEffort_(token, h, chatId);

  var response = {
    ok: true,
    done: true,
    file: {
      id: fileId,
      file_name: state.file_name,
      folder_path: state.folder_path || '',
      file_size: fileSize,
      mime_type: state.mime_type,
      telegram_file_id: '',
      uploaded_at: uploadedAt,
      chunked: true,
      chunk_count: chunkCount
    }
  };
  try { cache.put(doneKey, JSON.stringify(response), DONE_CACHE_TTL); } catch (err3) {}
  try { cache.remove(stateKey); } catch (err4) {}
  return response;
}

/* ------------------------------------------------------------------------- */
/* Action: files.download (base64; chunk-by-chunk for chunked files)         */
/* ------------------------------------------------------------------------- */

function handleFilesDownload_(body) {
  var auth = requireToken_(body);
  if (auth.error) return { ok: false, error: auth.error };
  var token = auth.token;
  var fileId = body.id;
  if (!fileId) return { ok: false, error: 'file id required' };
  var h = tokenHash_(token);
  var t = readTable_('files');
  var row = null;
  for (var i = 0; i < t.rows.length; i++) {
    if (String(t.rows[i].id) === String(fileId) && String(t.rows[i].bot_token_hash) === h) {
      row = t.rows[i];
      break;
    }
  }
  if (!row) return { ok: false, error: 'file not found' };

  var chunkCount = Number(row.chunk_count) || 0;
  var manifest = manifestOfRow_(row);
  var fileMeta = {
    file_name: row.file_name,
    mime_type: row.mime_type || 'application/octet-stream',
    file_size: Number(row.file_size) || 0
  };

  if (chunkCount > 0) {
    if (!manifest.length) return { ok: false, error: 'corrupted chunk manifest' };
    var sorted = manifest.slice().sort(function (a, b) {
      return Number(a.chunk_index || 0) - Number(b.chunk_index || 0);
    });
    var part = parseInt(body.part, 10);
    if (!isFinite(part) || part < 0 || part >= sorted.length) {
      return { ok: false, error: 'valid part (0..' + (sorted.length - 1) + ') required for chunked files' };
    }
    var entry = sorted[part];
    if (!entry.telegram_file_id) return { ok: false, error: 'missing telegram_file_id in manifest' };
    var chunkRes = fetchTelegramFile_(token, entry.telegram_file_id);
    if (!chunkRes.ok) return chunkRes;
    var chunkBytes = chunkRes.blob.getBytes();
    return {
      ok: true,
      part: part,
      total_parts: sorted.length,
      chunk_size: Number(entry.chunk_size) || chunkBytes.length,
      file_name: fileMeta.file_name,
      mime_type: fileMeta.mime_type,
      file_size: fileMeta.file_size,
      data: Utilities.base64Encode(chunkBytes)
    };
  }

  var singleRes = fetchTelegramFile_(token, row.file_id);
  if (!singleRes.ok) return singleRes;
  var bytes = singleRes.blob.getBytes();
  return {
    ok: true,
    file_name: fileMeta.file_name,
    mime_type: fileMeta.mime_type,
    file_size: fileMeta.file_size || bytes.length,
    data: Utilities.base64Encode(bytes)
  };
}
