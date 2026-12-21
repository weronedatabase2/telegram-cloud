# Telegram Cloud Storage

A self-hosted cloud storage that turns your **Telegram account** (via a Telegram Bot) into a storage backend, accessed through a **PWA web interface** you can install as a webapp on your phone or desktop.

## How it works

1. You create a bot with [@BotFather](https://t.me/BotFather) and paste its API token into the webapp. Anyone can use the hosted app with their own bot token — metadata is namespaced by `sha256(token)` and the token itself is never stored.
2. Files you upload are sent to a Telegram chat/channel your bot has access to using the Bot API `sendDocument` method. The actual file bytes live on **Telegram's servers**; the app only stores metadata (name, size, file_id, folders, chunk manifests) — in SQLite for Flask, or a Google Spreadsheet for Apps Script.
3. Downloads are proxied through your backend; the Telegram file URL (which contains the token) is only used server-side (or inside Apps Script) to fetch the bytes.
4. After every metadata change the app also publishes a small JSON index document (`telegram-cloud-index.json`) to the storage chat and pins it. This is the backup copy of your drive metadata: if you log in with the **same bot token** on another device or a fresh deployment, the app restores your files, folders and chunk manifests from that pinned index.

## Telegram limits and how the app works around them

| Telegram Bot API operation | Limit |
|----------------------------|-------|
| `sendDocument` (upload) | **50 MB** per document |
| `getFile` (download) | **20 MB** per file |
| `getUpdates` | only recent chats (last ~24h) |

Files are uploaded in **4 MiB chunks**, each stored as its own Telegram document. That keeps every Telegram request well below both the 50 MB upload and 20 MB download limits. **There is no application-level limit on the logical file size** — the API reports `limit_mb: null` (unlimited), and a file is split into as many chunks as needed. The legacy single-request Flask route still accepts up to 50 MB per request; larger files use the chunked route automatically. Telegram rate limits (HTTP 429 with `retry_after`) are retried automatically with backoff.

## Restore on another device / deployment

- **Same backend (another browser/device):** the shared backend metadata already has your drive — just log in with the same bot token.
- **Fresh backend (new server with an empty SQLite DB, or a new Apps Script project):** paste the same bot token, choose the storage chat, and the backend automatically reads the pinned `telegram-cloud-index.json` from that chat and rebuilds the drive metadata (files, folders, chunk manifests). You can also trigger this anytime from the account menu → **Restore from Telegram**.
- **Pinning:** Telegram allows bots to pin messages in private chats. In a group/channel the bot must be an admin with pin rights (`can_pin_messages` / `can_edit_messages`). If pinning fails, uploads still work and metadata stays in the backend, but there is no pinned index to restore from a fresh backend.
- **Choosing the chat on a fresh backend:** `getUpdates` only lists chats with recent activity, so on a brand-new backend if your chat doesn't appear, open your bot in Telegram, send `/start` (or any message), then tap **Refresh**.
- The index tracks the latest metadata snapshot; one pinned JSON document must fit within Telegram's 20 MB `getFile` download limit. Because each chunk adds a small manifest entry (~150 bytes), one index can cover very large drives/files (hundreds of GB), but a drive whose combined chunk metadata exceeds ~20 MB of JSON is the one remaining restore-size ceiling.
- Practical limits are backend/browser resources rather than a fixed file-size cap: Apps Script quotas/time (each 4 MiB chunk is one request), Telegram flood control, browser memory for downloads (GAS reassembles chunks in the browser), and Flask server bandwidth/streaming.

## Quick start

```bash
# 1. Clone / create the project folder
mkdir telegram-cloud && cd telegram-cloud

# 2. Make runnable
chmod +x run.sh

# 3. Start (creates venv, installs Flask + requests, launches server)
./run.sh

# 4. Open http://localhost:5000
```

Then, in the webapp:
1. Tap **How do I get a token?** and follow the short steps in @BotFather.
2. Paste the token → **Continue**.
3. If no chats appear, open your bot in Telegram and send `/start`, then tap **Refresh**.
4. Choose where files are saved → **Open My Drive**.
5. Tap **New** (or drop files onto the page) to upload.

## Interface

The interface is a deliberately simple Google Drive–style layout for non-technical users, built with Tailwind CSS (vendored locally as `public/tailwind.js`, so no CDN is needed at runtime):

- One obvious primary action: **New** (upload files, upload a folder, or create a folder).
- Search-first header, a short sidebar on desktop, and a bottom bar on mobile with just **Home / Recent / New / Menu**.
- Only two layouts — **Grid** and **List** — remembered between visits; tapping a file opens a preview or downloads it.
- Everyday actions live behind each item’s ⋮ menu: Open, Download, Rename, Move, Delete.
- Virtual folders are stored as server metadata, so empty folders persist.
- A single sun/moon button switches between light and dark instantly.
- Drag & drop (including onto a folder), paste-to-upload on desktop, and `Ctrl/Cmd+K` or `/` to search.

## Install as a webapp (PWA)

The app is a Progressive Web App:
- **Android / Chrome:** "Install as webapp" banner appears, or Chrome menu → "Add to Home screen".
- **iOS Safari:** Share → "Add to Home Screen".
- **Desktop Chrome/Edge:** Install icon in the address bar.

Once installed it launches standalone (no address bar) and works offline for the shell (API calls still need network to reach Telegram).

## Architecture

```
server.py          Flask backend + SQLite metadata store
apps-script/
  Code.gs          Google Apps Script backend (Sheets metadata, Telegram proxy)
  appsscript.json  Apps Script manifest (scopes/web app settings)
  README.md        Apps Script deployment steps
public/
  index.html       PWA shell (setup + Drive-style views)
  config.js        Backend selector (empty = Flask, or Apps Script /exec URL)
  app.js           Frontend logic + Flask/Apps Script API adapters + restore menu
  style.css        Small shared layer (menus/dialogs); layout is Tailwind
  tailwind.js      Vendored Tailwind CSS browser build (offline-friendly)
  manifest.json    Web app manifest (installable)
  service-worker.js Offline caching
  icon.svg         App icon
.github/workflows/pages.yml  Deploys public/ to GitHub Pages
storage.db         SQLite metadata (created on first run)
```

## Deployment options

### Local / self-hosted (Flask)

Run `./run.sh` and open `http://localhost:5000` as described above. Keep
`apiBase: ''` in `public/config.js`.

### GitHub Pages frontend + Google Apps Script backend

GitHub Pages only serves static files, so the backend is provided as a Google
Apps Script Web App in `apps-script/`.

1. Deploy `apps-script/Code.gs` (see `apps-script/README.md`) with access set
   to **Anyone** and copy the `/exec` Web App URL.
2. Set it in `public/config.js`:
   ```js
   window.TG_CONFIG = { apiBase: 'https://script.google.com/macros/s/.../exec' };
   ```
3. Push to your GitHub repo. The **Deploy frontend to GitHub Pages** workflow
   publishes `public/` whenever it changes. In the repo: **Settings → Pages →
   Source: GitHub Actions**.
4. Open `https://<user>.github.io/<repo>/` and connect your bot as usual.

In Apps Script mode the frontend talks to one JSON endpoint (`action` +
`token` in a `text/plain` POST body to avoid CORS preflight), uploads files in
4 MiB chunks (each sent to Telegram as a document, with no file-size cap),
and downloads chunked files as base64 parts reassembled in the browser.
Metadata lives in an auto-created Google Spreadsheet keyed by
`sha256(bot token)` (`bot_config`, `files`, `chunks`, `uploads`, `folders`
sheets), and is mirrored to a pinned `telegram-cloud-index.json` document in
each storage chat for restore. The bot token is never stored (only its SHA-256 hash).
Because `service-worker.js` uses relative paths and the frontend uses relative
asset URLs, it works both at a domain root and under a project path such as
`/<repo>/`.

## Endpoints (Flask)

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/bot/validate` | Validate a bot token (`getMe`) |
| POST | `/api/bot/chats` | List visible chats (`getUpdates`) |
| POST | `/api/bot/select-chat` | Pick the storage chat for a token |
| GET | `/api/bot/config` | Get selected storage chat |
| GET | `/api/files` | List stored files for a token |
| POST | `/api/upload` | Upload a file (multipart/form-data) into a folder |
| POST | `/api/upload?split=1` | Chunked upload (4 MiB chunks, each stored as a Telegram document; unlimited file size) |
| GET | `/api/download/:id` | Proxy download from Telegram (`?inline=1` for preview) |
| DELETE | `/api/files/:id` | Delete file from Telegram + metadata |
| GET | `/api/folders` | List explicit folders for a token |
| POST | `/api/folders` | Create a folder |
| DELETE | `/api/folders?path=…&recursive=true` | Delete a folder (and, recursively, its contents) |
| POST | `/api/folders/rename` | Rename/move a folder (updates paths beneath it) |
| POST | `/api/files/move` | Move a file to another folder |
| POST | `/api/files/rename` | Rename a file |
| POST | `/api/restore` | Rebuild metadata from the pinned Telegram index document |

The Apps Script backend exposes the same operations as `action` names:
`bot.validate`, `bot.chats`, `bot.select-chat`, `bot.config`, `bot.restore`,
`files.list`, `files.upload`, `files.download`, `files.delete`,
`files.rename`, `files.move`, `folders.list`, `folders.create`,
`folders.delete`, `folders.rename`.

The bot token is sent per-request (via the `X-Bot-Token` header for Flask, or
the JSON body for Apps Script) and is **not stored** persistently by either
backend; only a SHA-256 hash is used to namespace metadata. In the browser it
is kept only in this tab's `sessionStorage`.

## Security notes

- This is a **personal / self-hosted** tool. The bot token gives full control of the bot, so treat it like a password.
- Tokens are held only in the browser tab's `sessionStorage` (never written to disk by this server) and are cleared on logout.
- Downloads are proxied through this server, so the token-bearing Telegram file URL is only used server-side.
- Anyone can share one Apps Script deployment by entering their own bot token: metadata rows are isolated by `sha256(token)` and each token gets its own pinned index document in its own storage chat. (The shared Google Spreadsheet is operated by the deployer, so self-host if you don't want a shared metadata operator.) For production use, add rate limiting and access controls.

## Requirements

- Python 3.8+
- Flask, requests (installed automatically into `./venv`)

## License

MIT
