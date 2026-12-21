# Telegram Cloud Storage

A zero-database cloud storage that turns your **Telegram account** (via a Telegram Bot) into a storage backend, accessed through a **PWA web interface** hosted on GitHub Pages (or any static host) and connected to Telegram through a tiny **stateless Cloudflare Worker** CORS proxy.

## How it works

1. You create a bot with [@BotFather](https://t.me/BotFather) and paste its API token into the webapp. Your token stays only in the browser tab's `sessionStorage` and is sent per request in the `X-Bot-Token` header — it is never persisted on disk or on the Worker.
2. Files you upload are sent directly to your Telegram storage chat/channel via `sendDocument`, streamed through the stateless Cloudflare Worker.
3. **No backend database is needed.** All drive metadata (files, virtual folders, chunk manifests) is cached locally in browser `IndexedDB` (keyed by `sha256(token)`) and mirrored to a single pinned JSON index document (`telegram-cloud-index.json`) inside your Telegram storage chat.
4. When you log in on another device or reload the app, the frontend checks the pinned index message in your storage chat and syncs automatically.

## Telegram limits and how the app works around them

| Telegram Bot API operation | Limit |
|----------------------------|-------|
| `sendDocument` (upload) | **50 MB** per document |
| `getFile` (download) | **20 MB** per file |
| `getUpdates` | only recent chats (last ~24h) |

- Files **≤ 16 MiB** are uploaded as a single Telegram document.
- Files **> 16 MiB** are automatically split into **16 MiB binary chunks**, each stored as its own Telegram document (well below both Telegram's 20 MB download limit and 50 MB upload limit, with zero base64 overhead).
- **There is no application-level limit on logical file size.** Telegram rate limits (HTTP 429 with `retry_after`) and transient errors are retried automatically on both uploads and downloads.

## Cross-device sync & restore

- **Same or new device:** paste the same bot token and choose your storage chat. The app reads the pinned `telegram-cloud-index.json` via `getChat` + `getFile` and restores your entire folder tree, files, and chunk manifests automatically.
- **Staying in sync:** refreshing checks if `pinned_message.message_id` changed and pulls the latest index if another device updated the drive. You can also force a restore anytime from the account menu → **Restore from Telegram**.
- **Pinning:** Telegram allows bots to pin messages in private chats automatically. In a group or channel, grant the bot admin rights with permission to pin messages (`can_pin_messages` / `can_edit_messages`).
- **Finding your chat on a new device:** `getUpdates` only lists chats with recent activity. If your chat doesn't appear on a fresh device, send `/start` (or any message) to the bot in Telegram, then tap **Refresh**.
- **Index size ceiling:** `telegram-cloud-index.json` must fit under Telegram's 20 MB `getFile` limit. With 16 MiB chunks (~150 bytes of JSON per chunk), a single index can track tens of thousands of chunks (multiple terabytes of files).

## Quick start (GitHub Pages + Cloudflare Worker)

### 1. Deploy the Cloudflare Worker proxy

See [`worker/README.md`](worker/README.md) for full details (either copy-paste `worker/worker.js` in the Cloudflare Dashboard or run `npx wrangler deploy` inside `worker/`).

### 2. Configure the frontend

Put your deployed Worker URL into [`public/config.js`](public/config.js):

```js
window.TG_CONFIG = {
  workerUrl: 'https://telegram-cloud-proxy.<your-subdomain>.workers.dev',
};
```

### 3. Deploy the frontend

Push to `main`. The **Deploy frontend to GitHub Pages** workflow ([`.github/workflows/pages.yml`](.github/workflows/pages.yml)) automatically publishes `public/` (enable **Settings → Pages → Source: GitHub Actions** in your repo).

You can also run the frontend locally with any static server, e.g.:

```bash
npx serve public
# or: python3 -m http.server -d public 8080
```

Then open the app:
1. Tap **How do I get a token?** and create a bot in [@BotFather](https://t.me/BotFather).
2. Paste the token → **Continue**.
3. If no chats appear, open your bot in Telegram and send `/start`, then tap **Refresh**.
4. Choose where files are saved → **Open My Drive**.
5. Tap **New** (or drag & drop / paste files) to upload.

## Architecture

```
worker/
  worker.js          Stateless Cloudflare Worker streaming CORS proxy to api.telegram.org
  wrangler.toml      Wrangler configuration + optional ALLOWED_ORIGINS variable
  README.md          Cloudflare Dashboard & Wrangler deployment steps
public/
  index.html         PWA shell (setup + Drive-style views)
  config.js          Cloudflare Worker URL configuration
  app.js             Frontend UI, Telegram Bot API client, 16 MiB chunking, IndexedDB cache, index sync
  style.css          Shared styles (menus/dialogs); layout is Tailwind CSS
  tailwind.js        Vendored Tailwind CSS browser build (offline-friendly)
  manifest.json      Web app manifest (installable PWA)
  service-worker.js  Offline shell caching
  icon.svg           App icon
.github/workflows/pages.yml  Deploys public/ to GitHub Pages
```

## Worker routes

| Method | Route | Description |
|--------|-------|-------------|
| `GET` | `/` or `/ping` | Health check (`{ ok: true, service: "telegram-cloud-worker", version }`) |
| `GET` / `POST` | `/bot/:method` | Streams allowlisted Bot API calls (`getMe`, `getUpdates`, `getChat`, `sendDocument`, `getFile`, `pinChatMessage`, `deleteMessage`, `editMessageCaption`) using `X-Bot-Token` |
| `GET` | `/file/:filePath` | Streams Telegram file bytes with CORS headers using `X-Bot-Token` |

## Interface & Features

- Google Drive–style layout built with vendored Tailwind CSS (`public/tailwind.js`, no CDN required).
- **New** menu (upload files, upload a folder, or create a folder), drag & drop (including directly onto folders), paste-to-upload, and `Ctrl/Cmd+K` or `/` to search.
- **File Sharing** (backed by Cloudflare KV + AES-256-GCM encryption via `SHARE_SECRET`, never exposing your bot token):
  - **Anyone with the link:** guests can preview or download directly; logged-in app users also get **Save to My Drive** (copies the file into their own Telegram Drive).
  - **Only specific app users:** restrict access to specific Telegram Cloud bot `@usernames` (verified via Telegram `getMe`). Shared files automatically appear in each recipient's **Shared with me** tab, and owners can set expiration or **Revoke** links anytime.
- **In-Browser File Viewer** (`public/viewer.js` + lazy-loaded offline parsers in `public/vendor/`):
  - Images (with zoom), Video, Audio, PDF, Markdown (rendered/raw), CSV/TSV (filterable table), sandboxed HTML, Text/Code/JSON (pretty print & wrap), Fonts, ZIP archives (browse & extract individual files), and Office documents (`.docx`, `.xlsx`/`.xls`/`.ods`, `.pptx`, `.odt`).
- **Grid** and **List** views, light/dark mode toggle, mobile bottom navigation, and installable as a standalone **PWA**.

## Security notes

- Your bot token gives full control of the bot — treat it like a password.
- The token is kept only in `sessionStorage` in the active browser tab, sent exclusively in the `X-Bot-Token` header (never in URLs), and never stored by the Worker or written to `IndexedDB`.
- Restrict `ALLOWED_ORIGINS` on your Cloudflare Worker (e.g. `https://<user>.github.io`) once deployed so other websites cannot use your proxy.

## License

MIT
