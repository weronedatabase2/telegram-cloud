# Telegram Cloud Storage

A self-hosted cloud storage that turns your **Telegram account** (via a Telegram Bot) into a storage backend, accessed through a **PWA web interface** you can install as a webapp on your phone or desktop.

## How it works

1. You create a bot with [@BotFather](https://t.me/BotFather) and paste its API token into the webapp.
2. Files you upload are sent to a Telegram chat/channel your bot has access to using the Bot API `sendDocument` method. The actual file bytes live on **Telegram's servers**; this server only stores metadata (name, size, file_id, date) in a local SQLite database.
3. Downloads are proxied through your server; the Telegram file URL (which contains the token) is only used server-side to fetch the bytes.

## Telegram limits (enforced by this app)

| File type | Telegram Bot API limit |
|-----------|------------------------|
| Document  | **50 MB** per file |
| Photo     | 10 MB |
| Video     | 50 MB |

This app enforces the **50 MB document limit** and shows it in the UI. For files up to **2 GB**, you would need the MTProto (Telegram Client) API instead of the Bot API.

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
  app.js           Frontend logic + Flask/Apps Script API adapters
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
4 MiB chunks (each sent to Telegram as a document), and downloads chunked
files as base64 parts reassembled in the browser. Metadata lives in an
auto-created Google Spreadsheet; the bot token is never stored (only its
SHA-256 hash). Because `service-worker.js` uses relative paths and the frontend
uses relative asset URLs, it works both at a domain root and under a project
path such as `/<repo>/`.

## Endpoints (Flask)

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/bot/validate` | Validate a bot token (`getMe`) |
| POST | `/api/bot/chats` | List visible chats (`getUpdates`) |
| POST | `/api/bot/select-chat` | Pick the storage chat for a token |
| GET | `/api/bot/config` | Get selected storage chat |
| GET | `/api/files` | List stored files for a token |
| POST | `/api/upload` | Upload a file (multipart/form-data) into a folder |
| POST | `/api/upload?split=1` | Chunked upload (4 MiB chunks, returns a manifest-backed file) |
| GET | `/api/download/:id` | Proxy download from Telegram (`?inline=1` for preview) |
| DELETE | `/api/files/:id` | Delete file from Telegram + metadata |
| GET | `/api/folders` | List explicit folders for a token |
| POST | `/api/folders` | Create a folder |
| DELETE | `/api/folders?path=…&recursive=true` | Delete a folder (and, recursively, its contents) |
| POST | `/api/folders/rename` | Rename/move a folder (updates paths beneath it) |
| POST | `/api/files/move` | Move a file to another folder |
| POST | `/api/files/rename` | Rename a file |

The Apps Script backend exposes the same operations as `action` names:
`bot.validate`, `bot.chats`, `bot.select-chat`, `bot.config`, `files.list`,
`files.upload`, `files.download`, `files.delete`, `files.rename`, `files.move`,
`folders.list`, `folders.create`, `folders.delete`, `folders.rename`.

The bot token is sent per-request (via the `X-Bot-Token` header for Flask, or
the JSON body for Apps Script) and is **not stored** persistently by either
backend; only a SHA-256 hash is used to namespace metadata. In the browser it
is kept only in this tab's `sessionStorage`.

## Security notes

- This is a **personal / self-hosted** tool. The bot token gives full control of the bot, so treat it like a password.
- Tokens are held only in the browser tab's `sessionStorage` (never written to disk by this server) and are cleared on logout.
- Downloads are proxied through this server, so the token-bearing Telegram file URL is only used server-side.
- For multi-user or production use, add authentication, rate limiting, and encrypt at-rest tokens.

## Requirements

- Python 3.8+
- Flask, requests (installed automatically into `./venv`)

## License

MIT
