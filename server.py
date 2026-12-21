#!/usr/bin/env python3
"""
Telegram Cloud Storage
======================

A self-hosted cloud storage that uses a Telegram account (via a Telegram Bot)
as the storage backend, exposed through a PWA web interface.

How it works
------------
1. The user creates a bot with @BotFather and pastes its token into the webapp.
2. Files are uploaded to a Telegram chat/channel the bot has access to using
   the Bot API `sendDocument` method. The actual file bytes live on Telegram's
   servers; this server only stores metadata (file_id, name, size, etc.) in a
   local SQLite database.
3. Downloads are proxied through this server so the bot token never reaches the
   browser.

Telegram Bot API limits (as of this writing):
  * Documents (sendDocument): up to 50 MB per file
  * Photos: up to 10 MB
  * Videos: up to 50 MB
This app enforces the 50 MB document limit. For files up to 2 GB you would
need the MTProto (Telegram Client) API instead of the Bot API.

Endpoints
---------
POST   /api/bot/validate   - validate a bot token (getMe)
POST   /api/bot/chats      - list chats the bot can see (getUpdates)
POST   /api/bot/select-chat- pick the storage chat/channel for a bot
GET    /api/bot/config     - get the selected storage chat for a token
GET    /api/files          - list stored files for a token
POST   /api/upload         - upload a file (multipart/form-data)
GET    /api/download/<id>  - proxy download from Telegram
DELETE /api/files/<id>     - delete a file from Telegram + local metadata

Run
---
    python3 -m venv venv
    ./venv/bin/pip install flask requests
    ./venv/bin/python server.py
    # then open http://localhost:5000
"""

import os
import re
import json
import math
import hashlib
import shutil
import sqlite3
import uuid
import tempfile
from datetime import datetime, timezone
from urllib.parse import quote

import requests
from flask import (
    Flask, request, jsonify, send_from_directory,
    Response
)

# ---------------------------------------------------------------------------
# Configuration
# ---------------------------------------------------------------------------
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(BASE_DIR, 'storage.db')
TELEGRAM_API_BASE = 'https://api.telegram.org/bot{token}/{method}'

# Telegram Bot API document upload limit: 50 MB
MAX_FILE_SIZE = 50 * 1024 * 1024
# Chunk size used by the chunked upload protocol (4 MiB). Each chunk is
# uploaded to Telegram as a separate document and reassembled on download.
CHUNK_SIZE = 4 * 1024 * 1024

app = Flask(__name__, static_folder='public', static_url_path='')
# Allow multipart overhead on top of the 50 MB file cap; the app enforces the
# exact 50 MB limit with a clear message. Upload temp files go to TMPDIR (disk).
app.config['MAX_CONTENT_LENGTH'] = 64 * 1024 * 1024

# Per-file chunk upload state (in-memory, dev server only)
# Structure: file_id -> {
#     'tmp_dir': Path,
#     'expected_next': int,
#     'total_size': int,
#     'expected_chunks': int,
#     'filename': str,
#     'mime_type': str,
#     'folder_path': str,
#     'finalized': bool,
# }
chunk_state = {}


# ---------------------------------------------------------------------------
# Database helpers
# ---------------------------------------------------------------------------
def get_conn():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    conn = get_conn()
    conn.execute('''
        CREATE TABLE IF NOT EXISTS bot_config (
            bot_token_hash TEXT PRIMARY KEY,
            bot_username TEXT,
            storage_chat_id TEXT,
            updated_at TEXT
        )
    ''')
    conn.execute('''
        CREATE TABLE IF NOT EXISTS files (
            id TEXT PRIMARY KEY,
            bot_token_hash TEXT NOT NULL,
            file_name TEXT NOT NULL,
            file_id TEXT NOT NULL,
            file_size INTEGER,
            mime_type TEXT,
            message_id INTEGER,
            chat_id TEXT,
            uploaded_at TEXT,
            folder_path TEXT NOT NULL DEFAULT '',
            chunk_count INTEGER DEFAULT 0,
            chunk_manifest TEXT
        )
    ''')
    conn.execute('''
        CREATE INDEX IF NOT EXISTS idx_files_bot
        ON files (bot_token_hash, uploaded_at DESC)
    ''')
    # Folders are virtual (Telegram chats are flat): explicit folders are
    # stored here so empty folders persist; files also carry a folder_path.
    conn.execute('''
        CREATE TABLE IF NOT EXISTS folders (
            bot_token_hash TEXT NOT NULL,
            path TEXT NOT NULL,
            created_at TEXT,
            PRIMARY KEY (bot_token_hash, path)
        )
    ''')
    # Normalised per-chunk manifest (files.chunk_manifest holds the same data
    # as JSON for fast reads/downloads; this table is kept in sync).
    conn.execute('''
        CREATE TABLE IF NOT EXISTS chunk_manifest (
            chunk_id INTEGER NOT NULL,
            file_id TEXT NOT NULL,
            file_name TEXT,
            chunk_size INTEGER,
            telegram_file_id TEXT,
            telegram_message_id INTEGER,
            sha256 TEXT,
            uploaded_at TEXT,
            PRIMARY KEY (chunk_id, file_id)
        )
    ''')
    # Migrations for databases created before these columns existed
    cols = [r[1] for r in conn.execute("PRAGMA table_info(bot_config)").fetchall()]
    if 'chat_title' not in cols:
        conn.execute('ALTER TABLE bot_config ADD COLUMN chat_title TEXT')
    fcols = [r[1] for r in conn.execute("PRAGMA table_info(files)").fetchall()]
    if 'folder_path' not in fcols:
        conn.execute("ALTER TABLE files ADD COLUMN folder_path TEXT NOT NULL DEFAULT ''")
    if 'chunk_count' not in fcols:
        conn.execute("ALTER TABLE files ADD COLUMN chunk_count INTEGER DEFAULT 0")
    if 'chunk_manifest' not in fcols:
        conn.execute("ALTER TABLE files ADD COLUMN chunk_manifest TEXT")
    conn.commit()
    conn.close()


def token_hash(token):
    return hashlib.sha256(token.encode('utf-8')).hexdigest()


def now_iso():
    return datetime.now(timezone.utc).isoformat()


# ---------------------------------------------------------------------------
# Token handling
# ---------------------------------------------------------------------------
# Real BotFather tokens look like: 123456789:AAExxxxx...(digits ':' ~35 chars)
TOKEN_RE = re.compile(r'^\d{5,16}:[A-Za-z0-9_-]{20,}$')
TOKEN_SEARCH_RE = re.compile(r'\d{5,16}:[A-Za-z0-9_-]{20,}')


def clean_token(raw):
    """Trim whitespace/quotes; extract a token if pasted inside other text
    (e.g. the whole BotFather message). Never returns surrounding prose."""
    if raw is None:
        return None
    text = str(raw).strip().strip('"\'')
    m = TOKEN_SEARCH_RE.search(text)
    return m.group(0) if m else text


def token_format_error(token):
    """Return a friendly error string if the token shape is wrong, else None."""
    if not token:
        return 'Bot token is required. Paste the token from @BotFather — it looks like 123456789:AA…'
    if token.lower().startswith(('http://', 'https://')) or '://' in token or '/' in token:
        return ('That looks like a link/URL, not a bot token. Paste the API token from '
                '@BotFather instead — it looks like 123456789:AAExxxxx (digits, a colon, then letters/digits).')
    if not TOKEN_RE.match(token):
        return ('That does not look like a bot token. The token from @BotFather looks like '
                '123456789:AAExxxxx — digits, a colon, then ~35 characters. '
                'Copy the whole token from BotFather (not the bot username, not a link).')
    return None


def clean_file_name(raw):
    """Return a safe display/file name (preserves unicode and spaces) or None.

    Strips any directory components and control characters; rejects empty,
    '.'/'..' and overly long names.
    """
    if raw is None:
        return None
    name = str(raw).replace('\\', '/').split('/')[-1]
    name = ''.join(ch for ch in name if ord(ch) >= 32 and ord(ch) != 127).strip()
    if not name or name in ('.', '..') or len(name) > 255:
        return None
    return name


def parse_manifest(row):
    """Parse a files row's chunk_manifest JSON into a list (or [])."""
    try:
        keys = row.keys()
    except AttributeError:
        keys = []
    raw = row['chunk_manifest'] if 'chunk_manifest' in keys else None
    if isinstance(raw, str) and raw.strip():
        try:
            data = json.loads(raw)
        except (ValueError, TypeError):
            return []
        return data if isinstance(data, list) else []
    if isinstance(raw, list):
        return raw
    return []


def content_disposition(disposition, filename):
    """Build a Content-Disposition header safe for unicode names."""
    fallback = (filename.encode('ascii', 'replace').decode('ascii')
                .replace('"', "'").replace('\\', '_'))
    return f"{disposition}; filename=\"{fallback}\"; filename*=UTF-8''{quote(filename, safe='')}"


def clean_path(raw):
    """Normalise a virtual folder path: '' (root) or 'a/b/c'.
    Returns None if the path is invalid (contains '..' etc.)."""
    if raw is None:
        return ''
    parts = []
    for seg in str(raw).replace('\\', '/').split('/'):
        seg = seg.strip()
        if seg in ('', '.'):
            continue
        if seg == '..':
            return None
        parts.append(seg)
    return '/'.join(parts)


def path_is_under(path, base):
    """True if `path` equals `base` or lives somewhere beneath it."""
    if not base:
        return True
    return path == base or path.startswith(base + '/')


def parent_path(path):
    return path.rsplit('/', 1)[0] if '/' in path else ''


def friendly_telegram_error(status_code, description, token):
    """Map Telegram/HTTP errors to a user-safe message. NEVER echoes the token/URL."""
    desc = (description or '').lower()
    if status_code in (401, 404) or 'unauthorized' in desc or 'not found' in desc:
        return ('Invalid bot token. Telegram rejected it — make sure you copied the '
                'full, current token from @BotFather (/mybots shows it; revoked tokens stop working).')
    if status_code == 429 or 'too many' in desc:
        return 'Telegram rate limit reached. Wait a moment and try again.'
    if description:
        # Strip the token if Telegram/requests ever embeds it, then surface desc.
        safe = description.replace(token, '***') if token else description
        return f'Telegram error: {safe}'
    return 'Could not reach Telegram. Check your connection and try again.'


# ---------------------------------------------------------------------------
# Telegram Bot API wrapper
# ---------------------------------------------------------------------------
def _tg_request(token, method, http_method, data=None, files=None, params=None):
    url = TELEGRAM_API_BASE.format(token=token, method=method)
    try:
        r = requests.request(http_method, url, data=data, files=files,
                             params=params, timeout=180)
    except requests.RequestException:
        return {'ok': False, 'error': friendly_telegram_error(0, None, token)}
    try:
        payload = r.json()
    except ValueError:
        payload = {}
    if r.status_code < 400 and payload.get('ok'):
        return payload
    # Telegram returns {"ok":false,"description":...} even on 401/404 — parse it
    # instead of raising, so we never leak the token-bearing URL in str(exc).
    return {
        'ok': False,
        'error': friendly_telegram_error(r.status_code, payload.get('description'), token),
    }


def tg_get(token, method, params=None):
    return _tg_request(token, method, 'GET', params=params)


def tg_post(token, method, data=None, files=None, params=None):
    return _tg_request(token, method, 'POST', data=data, files=files, params=params)


def get_token_from_request():
    """Read bot token from header, query string, or form body (cleaned)."""
    if request.headers.get('X-Bot-Token'):
        return clean_token(request.headers.get('X-Bot-Token'))
    if request.args.get('token'):
        return clean_token(request.args.get('token'))
    if request.form and request.form.get('token'):
        return clean_token(request.form.get('token'))
    return None


# ---------------------------------------------------------------------------
# Initialise DB
# ---------------------------------------------------------------------------
init_db()


# ---------------------------------------------------------------------------
# Frontend routes
# ---------------------------------------------------------------------------
@app.route('/')
def index():
    return send_from_directory(app.static_folder, 'index.html')


@app.route('/public/<path:filename>')
def static_files(filename):
    # Kept for backward compatibility with older service workers/caches.
    return send_from_directory(app.static_folder, filename)


@app.route('/service-worker.js')
def service_worker():
    # Served from the root so its scope covers the whole app (a worker under
    # /public/ could not control the page at /). no-cache so browsers always
    # check for SW updates.
    resp = send_from_directory(app.static_folder, 'service-worker.js')
    resp.headers['Cache-Control'] = 'no-cache'
    return resp


# ---------------------------------------------------------------------------
# API routes
# ---------------------------------------------------------------------------
@app.route('/api/bot/validate', methods=['POST'])
def bot_validate():
    data = request.get_json(silent=True) or {}
    token = clean_token(data.get('token')) or get_token_from_request()
    fmt_err = token_format_error(token)
    if fmt_err:
        return jsonify({'ok': False, 'error': fmt_err}), 400

    result = tg_get(token, 'getMe')
    if not result.get('ok'):
        return jsonify({'ok': False, 'error': result.get('error', 'invalid token')}), 401

    bot = result.get('result', {})
    return jsonify({
        'ok': True,
        'bot': {
            'id': bot.get('id'),
            'username': bot.get('username'),
            'first_name': bot.get('first_name'),
            'can_join_groups': bot.get('can_join_groups'),
            'can_read_all_group_messages': bot.get('can_read_all_group_messages'),
        }
    })


@app.route('/api/bot/chats', methods=['POST'])
def bot_chats():
    data = request.get_json(silent=True) or {}
    token = clean_token(data.get('token')) or get_token_from_request()
    fmt_err = token_format_error(token)
    if fmt_err:
        return jsonify({'ok': False, 'error': fmt_err}), 400

    result = tg_get(token, 'getUpdates', params={'limit': 100, 'timeout': 0})
    if not result.get('ok'):
        return jsonify({'ok': False, 'error': result.get('error', 'failed to fetch updates')}), 400

    chats = {}
    for update in result.get('result', []):
        message = update.get('message') or update.get('edited_message') or update.get('channel_post')
        chat = message.get('chat') if message else None
        if not chat:
            continue
        cid = str(chat.get('id'))
        if cid not in chats:
            chats[cid] = {
                'id': cid,
                'type': chat.get('type'),
                'title': chat.get('title') or chat.get('first_name') or 'Unknown',
                'username': chat.get('username'),
            }

    return jsonify({'ok': True, 'chats': list(chats.values())})


@app.route('/api/bot/select-chat', methods=['POST'])
def bot_select_chat():
    data = request.get_json(silent=True) or {}
    token = clean_token(data.get('token')) or get_token_from_request()
    chat_id = data.get('chat_id')
    chat_title = (data.get('chat_title') or '').strip() or None
    if not token or not chat_id:
        return jsonify({'ok': False, 'error': 'token and chat_id required'}), 400
    fmt_err = token_format_error(token)
    if fmt_err:
        return jsonify({'ok': False, 'error': fmt_err}), 400

    me = tg_get(token, 'getMe')
    if not me.get('ok'):
        return jsonify({'ok': False, 'error': me.get('error', 'invalid token')}), 401

    bot_username = me.get('result', {}).get('username')
    h = token_hash(token)

    conn = get_conn()
    conn.execute('''
        INSERT INTO bot_config (bot_token_hash, bot_username, storage_chat_id, chat_title, updated_at)
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(bot_token_hash) DO UPDATE SET
            bot_username=excluded.bot_username,
            storage_chat_id=excluded.storage_chat_id,
            chat_title=COALESCE(excluded.chat_title, bot_config.chat_title),
            updated_at=excluded.updated_at
    ''', (h, bot_username, str(chat_id), chat_title, now_iso()))
    conn.commit()
    conn.close()

    return jsonify({'ok': True, 'bot_username': bot_username, 'storage_chat_id': chat_id, 'chat_title': chat_title})


@app.route('/api/bot/config', methods=['GET'])
def bot_config():
    token = get_token_from_request()
    if not token:
        return jsonify({'ok': False, 'error': 'token required'}), 400
    h = token_hash(token)
    conn = get_conn()
    row = conn.execute('SELECT * FROM bot_config WHERE bot_token_hash=?', (h,)).fetchone()
    conn.close()
    if not row:
        return jsonify({'ok': False, 'error': 'no storage chat selected'}), 404
    return jsonify({
        'ok': True,
        'bot_username': row['bot_username'],
        'storage_chat_id': row['storage_chat_id'],
        'chat_title': row['chat_title'] if 'chat_title' in row.keys() else None,
    })


@app.route('/api/files', methods=['GET'])
def list_files():
    token = get_token_from_request()
    if not token:
        return jsonify({'ok': False, 'error': 'token required'}), 400
    h = token_hash(token)

    conn = get_conn()
    rows = conn.execute('''
        SELECT id, file_name, folder_path, file_size, mime_type, uploaded_at, chunk_count
        FROM files WHERE bot_token_hash=? ORDER BY uploaded_at DESC
    ''', (h,)).fetchall()
    conn.close()

    files = [dict(r) for r in rows]
    return jsonify({'ok': True, 'files': files, 'limit_mb': MAX_FILE_SIZE // (1024 * 1024)})


def _cleanup_chunk_upload(key):
    """Remove temporary files and in-memory state for a chunked upload."""
    state = chunk_state.pop(key, None)
    if state and state.get('tmp_dir'):
        shutil.rmtree(state['tmp_dir'], ignore_errors=True)


def _handle_chunked_upload(token):
    """Handle one chunk of a chunked upload (`POST /api/upload?split=1`).

    Chunks are stored on disk and, when the last chunk arrives, each chunk is
    uploaded to Telegram as a separate document (Bot API's 50 MB limit applies
    to the whole file). The resulting manifest is stored as JSON in
    files.chunk_manifest so downloads can reassemble the file in order.
    """
    h = token_hash(token)
    file_obj = request.files.get('file')
    if not file_obj:
        return jsonify({'ok': False, 'error': 'no file provided'}), 400

    raw_name = request.form.get('file_name') or file_obj.filename
    file_name = clean_file_name(raw_name)
    if not file_name:
        return jsonify({'ok': False, 'error': 'valid file_name required'}), 400

    try:
        total_size = int(request.form.get('file_size', ''))
    except (TypeError, ValueError):
        return jsonify({'ok': False, 'error': 'valid file_size required'}), 400
    if total_size < 0:
        return jsonify({'ok': False, 'error': 'invalid file_size'}), 400
    if total_size > MAX_FILE_SIZE:
        return jsonify({
            'ok': False,
            'error': f'file too large. Telegram Bot API document limit is {MAX_FILE_SIZE // (1024 * 1024)} MB'
        }), 413

    expected_chunks = max(1, math.ceil(total_size / CHUNK_SIZE)) if total_size else 1
    try:
        chunk_count = int(request.form.get('chunk_count', expected_chunks))
        idx = int(request.form.get('chunk_index', ''))
    except (TypeError, ValueError):
        return jsonify({'ok': False, 'error': 'missing or invalid chunk_index/chunk_count'}), 400
    if chunk_count != expected_chunks:
        return jsonify({
            'ok': False,
            'error': f'chunk_count mismatch (expected {expected_chunks})'
        }), 400
    if idx < 0 or idx >= chunk_count:
        return jsonify({'ok': False, 'error': 'chunk_index out of range'}), 400

    upload_id = str(request.form.get('file_id') or request.form.get('upload_id') or '').strip()
    if not re.match(r'^[A-Za-z0-9_-]{8,80}$', upload_id):
        return jsonify({'ok': False, 'error': 'valid upload/file id required'}), 400
    key = f'{h}:{upload_id}'

    folder_path = clean_path(request.form.get('folder_path', ''))
    if folder_path is None:
        return jsonify({'ok': False, 'error': 'invalid folder path'}), 400

    state = chunk_state.get(key)
    if state is None:
        if idx != 0:
            return jsonify({
                'ok': False,
                'error': 'upload session not found; send chunk_index 0 first'
            }), 400
        tmp_dir = os.path.join(tempfile.gettempdir(), 'telegram_chunks_' + uuid.uuid4().hex)
        os.makedirs(tmp_dir, exist_ok=True)
        state = {
            'tmp_dir': tmp_dir,
            'expected_next': 0,
            'file_name': file_name,
            'total_size': total_size,
            'expected_chunks': chunk_count,
            'mime_type': file_obj.mimetype or request.form.get('mime_type') or 'application/octet-stream',
            'folder_path': folder_path,
        }
        chunk_state[key] = state

    # The upload metadata must stay consistent across chunks.
    if state['expected_chunks'] != chunk_count or state['total_size'] != total_size:
        return jsonify({'ok': False, 'error': 'upload metadata changed mid-upload'}), 400
    if idx != state['expected_next']:
        return jsonify({
            'ok': False,
            'error': f"chunk index out of order (expected {state['expected_next']}, got {idx})"
        }), 400

    chunk_data = file_obj.read()
    if len(chunk_data) > CHUNK_SIZE:
        _cleanup_chunk_upload(key)
        return jsonify({'ok': False, 'error': 'chunk too large'}), 413
    chunk_path = os.path.join(state['tmp_dir'], f'chunk_{idx}.bin')
    with open(chunk_path, 'wb') as f:
        f.write(chunk_data)
    state['expected_next'] = idx + 1

    if state['expected_next'] < chunk_count:
        return jsonify({'ok': True, 'done': False, 'chunk_index': idx})

    # ---- Final chunk received: upload all chunks to Telegram ----
    try:
        conn = get_conn()
        cfg = conn.execute(
            'SELECT storage_chat_id FROM bot_config WHERE bot_token_hash=?', (h,)
        ).fetchone()
        conn.close()
        if not cfg:
            _cleanup_chunk_upload(key)
            return jsonify({
                'ok': False,
                'error': 'no storage chat selected. Open setup and choose a chat first'
            }), 400
        chat_id = cfg['storage_chat_id']

        chunk_paths = [os.path.join(state['tmp_dir'], f'chunk_{i}.bin') for i in range(chunk_count)]
        if any(not os.path.exists(cp) for cp in chunk_paths):
            _cleanup_chunk_upload(key)
            return jsonify({'ok': False, 'error': 'missing chunk data'}), 400
        actual_size = sum(os.path.getsize(cp) for cp in chunk_paths)
        if actual_size != total_size:
            _cleanup_chunk_upload(key)
            return jsonify({
                'ok': False,
                'error': f'upload size mismatch (expected {total_size}, received {actual_size})'
            }), 400

        mime_type = state['mime_type']
        manifest = []
        for i, cp in enumerate(chunk_paths):
            with open(cp, 'rb') as f:
                data = f.read()
            caption = (f'{file_name} part {i + 1}/{chunk_count}'
                       if chunk_count > 1 else file_name)
            result = tg_post(
                token,
                'sendDocument',
                data={'chat_id': chat_id, 'caption': caption},
                files={'document': (file_name, data, mime_type)},
            )
            if not result.get('ok'):
                # Best-effort cleanup of chunks already sent to Telegram.
                for sent in manifest:
                    tg_post(token, 'deleteMessage', data={
                        'chat_id': chat_id,
                        'message_id': sent['telegram_message_id'],
                    })
                _cleanup_chunk_upload(key)
                return jsonify({
                    'ok': False,
                    'error': f"telegram upload failed: {result.get('error', 'unknown telegram error')}"
                }), 502
            doc = result.get('result', {}).get('document', {})
            message = result.get('result', {})
            if not doc.get('file_id'):
                for sent in manifest:
                    tg_post(token, 'deleteMessage', data={
                        'chat_id': chat_id,
                        'message_id': sent['telegram_message_id'],
                    })
                _cleanup_chunk_upload(key)
                return jsonify({'ok': False, 'error': 'telegram did not return a document file_id'}), 502
            manifest.append({
                'chunk_index': i,
                'telegram_file_id': doc.get('file_id'),
                'telegram_message_id': message.get('message_id'),
                'chunk_size': doc.get('file_size', len(data)),
            })

        file_internal_id = str(uuid.uuid4())
        uploaded_at = now_iso()
        conn = get_conn()
        if folder_path:
            conn.execute(
                'INSERT OR IGNORE INTO folders (bot_token_hash, path, created_at) VALUES (?, ?, ?)',
                (h, folder_path, uploaded_at),
            )
        conn.execute('''
            INSERT INTO files
            (id, bot_token_hash, file_name, folder_path, file_id, file_size, mime_type,
             message_id, chat_id, uploaded_at, chunk_count, chunk_manifest)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ''', (
            file_internal_id, h, file_name, folder_path, '', total_size, mime_type,
            0, chat_id, uploaded_at, len(manifest), json.dumps(manifest),
        ))
        for m in manifest:
            conn.execute('''
                INSERT OR REPLACE INTO chunk_manifest
                (chunk_id, file_id, file_name, chunk_size, telegram_file_id,
                 telegram_message_id, sha256, uploaded_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ''', (
                m['chunk_index'], file_internal_id, file_name,
                m['chunk_size'], m['telegram_file_id'],
                m['telegram_message_id'], '', uploaded_at,
            ))
        conn.commit()
        conn.close()
        _cleanup_chunk_upload(key)

        return jsonify({
            'ok': True,
            'done': True,
            'file': {
                'id': file_internal_id,
                'file_name': file_name,
                'folder_path': folder_path,
                'file_size': total_size,
                'mime_type': mime_type,
                'telegram_file_id': '',
                'uploaded_at': uploaded_at,
                'chunked': True,
                'chunk_count': len(manifest),
            }
        })
    except Exception:
        _cleanup_chunk_upload(key)
        raise


@app.route('/api/upload', methods=['POST'])
def upload():
    token = get_token_from_request()
    if not token:
        return jsonify({'ok': False, 'error': 'token required'}), 400
    fmt_err = token_format_error(token)
    if fmt_err:
        return jsonify({'ok': False, 'error': fmt_err}), 400

    if request.args.get('split', '0') == '1':
        return _handle_chunked_upload(token)

    if 'file' not in request.files:
        return jsonify({'ok': False, 'error': 'no file provided'}), 400
    file_obj = request.files['file']
    if not file_obj.filename:
        return jsonify({'ok': False, 'error': 'no file selected'}), 400

    h = token_hash(token)
    conn = get_conn()
    cfg = conn.execute('SELECT storage_chat_id FROM bot_config WHERE bot_token_hash=?', (h,)).fetchone()
    conn.close()
    if not cfg:
        return jsonify({'ok': False, 'error': 'no storage chat selected. Open setup and choose a chat first'}), 400
    chat_id = cfg['storage_chat_id']

    file_obj.seek(0, os.SEEK_END)
    size = file_obj.tell()
    file_obj.seek(0)
    if size > MAX_FILE_SIZE:
        return jsonify({
            'ok': False,
            'error': f'file too large. Telegram Bot API document limit is {MAX_FILE_SIZE // (1024 * 1024)} MB'
        }), 413

    filename = clean_file_name(file_obj.filename)
    if not filename:
        return jsonify({'ok': False, 'error': 'invalid file name'}), 400
    mime_type = file_obj.mimetype or 'application/octet-stream'
    folder_path = clean_path(request.form.get('folder_path', ''))
    if folder_path is None:
        return jsonify({'ok': False, 'error': 'invalid folder path'}), 400

    result = tg_post(
        token,
        'sendDocument',
        data={'chat_id': chat_id, 'caption': filename},
        files={'document': (filename, file_obj.read(), mime_type)},
    )
    if not result.get('ok'):
        return jsonify({
            'ok': False,
            'error': f"telegram upload failed: {result.get('error', 'unknown telegram error')}"
        }), 502

    doc = result.get('result', {}).get('document', {})
    message = result.get('result', {})
    if not doc.get('file_id'):
        return jsonify({'ok': False, 'error': 'telegram did not return a document file_id'}), 502

    file_internal_id = str(uuid.uuid4())
    uploaded_at = now_iso()
    conn = get_conn()
    if folder_path:
        conn.execute('INSERT OR IGNORE INTO folders (bot_token_hash, path, created_at) VALUES (?, ?, ?)',
                     (h, folder_path, uploaded_at))
    conn.execute('''
        INSERT INTO files
        (id, bot_token_hash, file_name, folder_path, file_id, file_size, mime_type,
         message_id, chat_id, uploaded_at, chunk_count, chunk_manifest)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ''', (
        file_internal_id, h, filename, folder_path,
        doc.get('file_id'), doc.get('file_size', size), mime_type,
        message.get('message_id'), chat_id, uploaded_at, 0, None,
    ))
    conn.commit()
    conn.close()

    return jsonify({
        'ok': True,
        'file': {
            'id': file_internal_id,
            'file_name': filename,
            'folder_path': folder_path,
            'file_size': doc.get('file_size', size),
            'mime_type': mime_type,
            'telegram_file_id': doc.get('file_id'),
            'uploaded_at': uploaded_at,
        }
    })


# Folders & file operations (virtual folders in metadata)
# ---------------------------------------------------------------------------
def _delete_telegram_messages(token, chat_id, row):
    """Best-effort removal of a stored file's Telegram message(s)."""
    if not chat_id:
        return
    manifest = parse_manifest(row)
    if manifest:
        for m in sorted(manifest, key=lambda x: x.get('chunk_index', 0)):
            message_id = m.get('telegram_message_id')
            if message_id:
                tg_post(token, 'deleteMessage',
                        data={'chat_id': chat_id, 'message_id': message_id})
    elif row['message_id'] if 'message_id' in row.keys() else False:
        tg_post(token, 'deleteMessage',
                data={'chat_id': chat_id, 'message_id': row['message_id']})


def _authed_folder_path(raw_path, allow_root=False):
    """Resolve + validate token and folder path. Returns (token, hash, path, error_response)."""
    token = clean_token(raw_path.get('token')) if isinstance(raw_path, dict) else None
    token = token or get_token_from_request()
    fmt_err = token_format_error(token)
    if fmt_err:
        return None, None, None, (jsonify({'ok': False, 'error': fmt_err}), 400)
    path = clean_path(raw_path.get('path', '') if isinstance(raw_path, dict) else '')
    if path is None:
        return None, None, None, (jsonify({'ok': False, 'error': 'invalid folder path'}), 400)
    if not path and not allow_root:
        return None, None, None, (jsonify({'ok': False, 'error': 'folder path is required'}), 400)
    return token, token_hash(token), path, None


@app.route('/api/folders', methods=['GET'])
def list_folders():
    token = get_token_from_request()
    fmt_err = token_format_error(token)
    if fmt_err:
        return jsonify({'ok': False, 'error': fmt_err}), 400
    conn = get_conn()
    rows = conn.execute('SELECT path, created_at FROM folders WHERE bot_token_hash=? ORDER BY path',
                        (token_hash(token),)).fetchall()
    conn.close()
    return jsonify({'ok': True, 'folders': [{'path': r['path'], 'created_at': r['created_at']} for r in rows]})


@app.route('/api/folders', methods=['POST'])
def create_folder():
    data = request.get_json(silent=True) or {}
    token, h, path, err = _authed_folder_path(data)
    if err:
        return err
    conn = get_conn()
    conn.execute('INSERT OR IGNORE INTO folders (bot_token_hash, path, created_at) VALUES (?, ?, ?)',
                 (h, path, now_iso()))
    conn.commit()
    conn.close()
    return jsonify({'ok': True, 'folder': {'path': path}})


@app.route('/api/folders', methods=['DELETE'])
def delete_folder():
    data = request.get_json(silent=True) or {}
    merged = dict(request.args.to_dict())
    merged.update(data)
    token, h, path, err = _authed_folder_path(merged)
    if err:
        return err
    recursive = str(merged.get('recursive', '')).lower() in ('1', 'true', 'yes')

    conn = get_conn()
    all_files = conn.execute('SELECT * FROM files WHERE bot_token_hash=?', (h,)).fetchall()
    all_folders = [r['path'] for r in conn.execute(
        'SELECT path FROM folders WHERE bot_token_hash=?', (h,)).fetchall()]
    files_under = [f for f in all_files if path_is_under(f['folder_path'] or '', path)]
    folders_under = [p for p in all_folders if path_is_under(p, path)]

    if (files_under or len(folders_under) > 1) and not recursive:
        conn.close()
        return jsonify({
            'ok': False,
            'error': 'folder is not empty',
            'file_count': len(files_under),
            'folder_count': max(0, len(folders_under) - 1),
        }), 409

    for f in files_under:
        _delete_telegram_messages(token, f['chat_id'], f)
        conn.execute('DELETE FROM chunk_manifest WHERE file_id=?', (f['id'],))
        conn.execute('DELETE FROM files WHERE id=?', (f['id'],))
    for p in folders_under:
        conn.execute('DELETE FROM folders WHERE bot_token_hash=? AND path=?', (h, p))
    conn.commit()
    conn.close()
    return jsonify({'ok': True, 'deleted_files': len(files_under), 'deleted_folders': len(folders_under)})


@app.route('/api/folders/rename', methods=['POST'])
def rename_folder():
    data = request.get_json(silent=True) or {}
    token = clean_token(data.get('token')) or get_token_from_request()
    fmt_err = token_format_error(token)
    if fmt_err:
        return jsonify({'ok': False, 'error': fmt_err}), 400
    old_path = clean_path(data.get('old_path', ''))
    new_path = clean_path(data.get('new_path', ''))
    if not old_path or new_path is None or not new_path:
        return jsonify({'ok': False, 'error': 'invalid folder path'}), 400
    if new_path == old_path:
        return jsonify({'ok': False, 'error': 'new name is the same as the old name'}), 400
    if path_is_under(new_path, old_path):
        return jsonify({'ok': False, 'error': 'a folder cannot be moved into itself'}), 400

    h = token_hash(token)
    conn = get_conn()
    # Destination must not be an existing folder (explicit or implied by files)
    dest_explicit = conn.execute('SELECT 1 FROM folders WHERE bot_token_hash=? AND path=?',
                                 (h, new_path)).fetchone()
    dest_implied = conn.execute(
        "SELECT 1 FROM files WHERE bot_token_hash=? AND (folder_path=? OR folder_path LIKE ?) LIMIT 1",
        (h, new_path, new_path + '/%')).fetchone()
    if dest_explicit or dest_implied:
        conn.close()
        return jsonify({'ok': False, 'error': 'a folder with that name already exists there'}), 409

    def rewrite(old):
        return new_path + old[len(old_path):]

    for f in conn.execute('SELECT id, folder_path FROM files WHERE bot_token_hash=?', (h,)).fetchall():
        fp = f['folder_path'] or ''
        if path_is_under(fp, old_path):
            conn.execute('UPDATE files SET folder_path=? WHERE id=?', (rewrite(fp), f['id']))
    for row in conn.execute('SELECT path FROM folders WHERE bot_token_hash=?', (h,)).fetchall():
        if path_is_under(row['path'], old_path):
            conn.execute('UPDATE folders SET path=? WHERE bot_token_hash=? AND path=?',
                         (rewrite(row['path']), h, row['path']))
    conn.execute('INSERT OR IGNORE INTO folders (bot_token_hash, path, created_at) VALUES (?, ?, ?)',
                 (h, new_path, now_iso()))
    conn.commit()
    conn.close()
    return jsonify({'ok': True, 'old_path': old_path, 'new_path': new_path})


@app.route('/api/files/move', methods=['POST'])
def move_file():
    data = request.get_json(silent=True) or {}
    token = clean_token(data.get('token')) or get_token_from_request()
    fmt_err = token_format_error(token)
    if fmt_err:
        return jsonify({'ok': False, 'error': fmt_err}), 400
    file_id = data.get('id')
    folder_path = clean_path(data.get('folder_path', ''))
    if not file_id or folder_path is None:
        return jsonify({'ok': False, 'error': 'file id and a valid folder_path are required'}), 400
    h = token_hash(token)
    conn = get_conn()
    row = conn.execute('SELECT id FROM files WHERE id=? AND bot_token_hash=?', (file_id, h)).fetchone()
    if not row:
        conn.close()
        return jsonify({'ok': False, 'error': 'file not found'}), 404
    if folder_path:
        conn.execute('INSERT OR IGNORE INTO folders (bot_token_hash, path, created_at) VALUES (?, ?, ?)',
                     (h, folder_path, now_iso()))
    conn.execute('UPDATE files SET folder_path=? WHERE id=?', (folder_path, file_id))
    conn.commit()
    conn.close()
    return jsonify({'ok': True, 'id': file_id, 'folder_path': folder_path})


@app.route('/api/files/rename', methods=['POST'])
def rename_file():
    data = request.get_json(silent=True) or {}
    token = clean_token(data.get('token')) or get_token_from_request()
    fmt_err = token_format_error(token)
    if fmt_err:
        return jsonify({'ok': False, 'error': fmt_err}), 400
    file_id = data.get('id')
    new_name = (data.get('file_name') or '').strip()
    if (not file_id or not new_name or '/' in new_name or '\\' in new_name
            or '"' in new_name or any(ord(c) < 32 for c in new_name)
            or new_name in ('.', '..') or len(new_name) > 255):
        return jsonify({'ok': False, 'error': 'invalid file name'}), 400
    h = token_hash(token)
    conn = get_conn()
    row = conn.execute('SELECT * FROM files WHERE id=? AND bot_token_hash=?', (file_id, h)).fetchone()
    if not row:
        conn.close()
        return jsonify({'ok': False, 'error': 'file not found'}), 404
    conn.execute('UPDATE files SET file_name=? WHERE id=?', (new_name, file_id))
    conn.commit()
    chat_id, message_id = row['chat_id'], row['message_id']
    manifest = parse_manifest(row)
    conn.close()
    # Best effort: keep the caption in Telegram in sync too
    if chat_id:
        if manifest:
            for m in manifest:
                if m.get('telegram_message_id'):
                    tg_post(token, 'editMessageCaption', data={
                        'chat_id': chat_id,
                        'message_id': m['telegram_message_id'],
                        'caption': new_name,
                    })
        elif message_id:
            tg_post(token, 'editMessageCaption',
                    data={'chat_id': chat_id, 'message_id': message_id, 'caption': new_name})
    return jsonify({'ok': True, 'id': file_id, 'file_name': new_name})


@app.route('/api/download/<file_internal_id>', methods=['GET'])
def download(file_internal_id):
    token = get_token_from_request()
    if not token:
        return jsonify({'ok': False, 'error': 'token required'}), 400

    h = token_hash(token)
    conn = get_conn()
    row = conn.execute('SELECT * FROM files WHERE id=? AND bot_token_hash=?',
                       (file_internal_id, h)).fetchone()
    conn.close()
    if not row:
        return jsonify({'ok': False, 'error': 'file not found'}), 404

    disposition = 'inline' if request.args.get('inline') == '1' else 'attachment'
    file_name = row['file_name']
    mime_type = row['mime_type'] or 'application/octet-stream'
    chunk_count = int(row['chunk_count'] or 0)
    manifest = parse_manifest(row) if chunk_count > 0 else []

    # Resolve all Telegram file paths before starting the response so errors
    # can still be returned as JSON with a proper status code.
    chunk_urls = []
    if chunk_count > 0:
        if not manifest:
            return jsonify({'ok': False, 'error': 'corrupted chunk manifest'}), 502
        for m in sorted(manifest, key=lambda x: x.get('chunk_index', 0)):
            tg_file_id = m.get('telegram_file_id')
            if not tg_file_id:
                return jsonify({'ok': False, 'error': 'missing telegram_file_id in manifest'}), 502
            file_info = tg_get(token, 'getFile', params={'file_id': tg_file_id})
            if not file_info.get('ok'):
                return jsonify({'ok': False, 'error': 'could not resolve chunk on telegram'}), 502
            file_path = file_info.get('result', {}).get('file_path')
            if not file_path:
                return jsonify({'ok': False, 'error': 'no file path from telegram'}), 502
            chunk_urls.append(f'https://api.telegram.org/file/bot{token}/{file_path}')
    else:
        file_info = tg_get(token, 'getFile', params={'file_id': row['file_id']})
        if not file_info.get('ok'):
            return jsonify({'ok': False, 'error': 'could not resolve file on telegram'}), 502
        file_path = file_info.get('result', {}).get('file_path')
        if not file_path:
            return jsonify({'ok': False, 'error': 'no file path from telegram'}), 502
        chunk_urls.append(f'https://api.telegram.org/file/bot{token}/{file_path}')

    headers = {
        'Content-Disposition': content_disposition(disposition, file_name),
        'Content-Type': mime_type,
        'Cache-Control': 'no-store',
    }
    if row['file_size']:
        headers['Content-Length'] = str(row['file_size'])

    def stream():
        for url in chunk_urls:
            with requests.get(url, stream=True, timeout=180) as r:
                r.raise_for_status()
                for chunk in r.iter_content(chunk_size=64 * 1024):
                    if chunk:
                        yield chunk

    return Response(stream(), headers=headers)


@app.route('/api/files/<file_internal_id>', methods=['DELETE'])
def delete_file(file_internal_id):
    token = get_token_from_request()
    if not token:
        return jsonify({'ok': False, 'error': 'token required'}), 400

    h = token_hash(token)
    conn = get_conn()
    row = conn.execute('SELECT * FROM files WHERE id=? AND bot_token_hash=?',
                       (file_internal_id, h)).fetchone()
    if not row:
        conn.close()
        return jsonify({'ok': False, 'error': 'file not found'}), 404

    _delete_telegram_messages(token, row['chat_id'], row)
    conn.execute('DELETE FROM chunk_manifest WHERE file_id=?', (file_internal_id,))
    conn.execute('DELETE FROM files WHERE id=?', (file_internal_id,))
    conn.commit()
    conn.close()

    return jsonify({'ok': True})


# Error handlers
# ---------------------------------------------------------------------------
@app.errorhandler(413)
def too_large(e):
    return jsonify({'ok': False, 'error': 'request entity too large'}), 413


if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5000))
    debug = os.environ.get('FLASK_DEBUG', 'true').lower() == 'true'
    app.run(host='0.0.0.0', port=port, debug=debug)
