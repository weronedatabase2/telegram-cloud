# Google Apps Script backend

GitHub Pages can only serve static files, so when the frontend is hosted
there, the backend runs as a Google Apps Script Web App. `Code.gs` mirrors the
Flask API and stores metadata in a Google Spreadsheet (created automatically
the first time it runs), while file bytes stay on Telegram.

## Deploy (2 minutes)

1. Go to <https://script.google.com/> → **New project**. Name it e.g.
   `Telegram Cloud Backend`.
2. Replace the contents of `Code.gs` with this folder's `Code.gs`.
3. Open **Project Settings** → enable **Show "appsscript.json" manifest file in
   editor**, then replace the manifest with this folder's `appsscript.json`.
4. **Deploy → New deployment → Web app**:
   - **Execute as:** `Me`
   - **Who has access:** `Anyone`
   - Click **Deploy** and authorize the requested permissions
     (Sheets/Drive to store metadata, external requests to call Telegram).
5. Copy the Web App URL (it ends in `/exec`).
6. Put that URL into `public/config.js`:

   ```js
   window.TG_CONFIG = {
     apiBase: 'https://script.google.com/macros/s/AKfycb.../exec',
   };
   ```

7. Commit/push so GitHub Pages redeploys (`public/**` changes trigger the
   workflow). Open the Pages site, paste your bot token, pick a chat, and use
   the app.

Whenever you change `Code.gs`, create a **new deployment version**
(**Deploy → Manage deployments → edit → New version**) or the `/exec` URL will
keep serving the old code.

## What it creates

- A Google Spreadsheet named **Telegram Cloud Metadata** in your Drive with
  sheets `bot_config`, `files`, `chunks`, `uploads`, and `folders` (existing
  spreadsheets are upgraded automatically with the new sheets/columns). Its id
  is stored in the script's Properties as `SPREADSHEET_ID`. Each bot token's
  metadata is isolated by `sha256(bot token)`, so anyone can use the same
  deployment with their own token. **The bot token itself is never stored** —
  only its hash.
- A pinned JSON index document (`telegram-cloud-index.json`) in each storage
  chat, updated after every metadata change. If the spreadsheet is lost (or
  you log in with the same bot token against a fresh deployment), the backend
  can rebuild metadata from this pinned document. Deleting the spreadsheet no
  longer loses your drive as long as the pinned index message remains in the
  chat: just log in again and choose the chat. To start completely fresh,
  remove the `SPREADSHEET_ID` script property (and unpin/delete the old index
  message if you don't want a restore).

## How uploads/downloads/restore work

- Apps Script has request/response size limits and Telegram's Bot API allows
  at most 50 MB per uploaded document / 20 MB per `getFile` download, so
  uploads are sent in **4 MiB chunks** (`files.upload`). Each chunk is uploaded
  to Telegram as a separate document and its Telegram `file_id` is written as a
  row in the `chunks` sheet immediately; in-flight upload metadata lives in the
  `uploads` sheet. **There is no application-level file-size cap** (the API
  reports `limit_mb: null`), and manifests are not limited by Sheets' 50,000
  character cell limit or CacheService's 100 KB value limit. On the final chunk
  the row is committed to `files`, the upload row is removed, and every chunk
  in the `chunks` sheet maps back to the file.
- Downloads (`files.download`) return base64 data. Chunked files are fetched
  one chunk per request (`part=0..chunk_count-1`) and reassembled into a Blob
  in the browser, so the bot token never appears in a file URL.
- After each metadata change the backend sends `telegram-cloud-index.json` to
  the storage chat, pins it (`pinChatMessage`), and deletes the previous index
  message. `bot.restore` reads the pinned message via `getChat` + `getFile`
  and replaces that token's `files`/`folders` metadata.
- Selecting a chat on a backend with no local metadata automatically attempts
  a restore. You can also trigger it from the app's account menu →
  **Restore from Telegram**.
- Pinning works automatically in private chats; in groups/channels the bot
  must be an admin with pin rights. If pinning fails, uploads/other actions
  still succeed and metadata stays in the spreadsheet, but restore from a
  fresh backend is unavailable until the bot can pin.
- When logging in against a fresh backend, `getUpdates` only lists chats with
  recent activity (~24h). If your chat isn't listed, send `/start` to the bot
  (or a message in the group) and tap **Refresh**.

## Limits / notes

- Apps Script quotas apply (6-minute execution limit per request, daily URL
  Fetch quota). Because each request handles a single chunk, a 2 GB upload
  takes 512 requests; 50 MB is 13 requests; there is no upper cap beyond time,
  quotas, and Telegram's flood control (HTTP 429 responses are retried
  automatically with `retry_after` backoff).
- The pinned index is a single JSON document, so it must fit within Telegram's
  20 MB `getFile` limit; each chunk adds a ~150-byte manifest entry, leaving
  room for roughly 100k+ chunks across a drive.
- Downloading a huge file in Apps Script mode loads all reassembled parts in
  browser memory; desktop browsers are recommended for multi-GB downloads.
- Keep the deployment access set to **Anyone**; otherwise the browser cannot
  reach it from GitHub Pages.
- Unused/quota errors are returned as `{ "ok": false, "error": "..." }` with
  HTTP 200 (Apps Script Web Apps cannot set custom status codes); the
  frontend only checks the JSON `ok` field.

## Optional: deploy with clasp

```bash
npm install -g @google/clasp
clasp login
cd apps-script
clasp create --title "Telegram Cloud Backend" --type webapp
clasp push
clasp deploy --description "v1"
```

Then copy the printed deployment URL ending in `/exec` into `public/config.js`.

## Test with curl

```bash
curl -L -X POST "$WEB_APP_URL" \
  -H 'Content-Type: text/plain;charset=utf-8' \
  --data '{"action":"ping"}'
# {"ok":true,"service":"telegram-cloud","version":"1.2.0"}
```
