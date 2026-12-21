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
  sheets `bot_config`, `files`, and `folders`. Its id is stored in the script's
  Properties as `SPREADSHEET_ID`. Deleting the spreadsheet loses the metadata
  (files remain in Telegram). To start fresh, create a new spreadsheet or
  remove the `SPREADSHEET_ID` script property.
- Metadata is namespaced by `sha256(bot token)`. **The bot token itself is
  never stored** by the script — only its hash.

## How uploads/downloads work

- Apps Script has request/response size limits, so uploads are sent in
  **4 MiB chunks** (`files.upload`). Each chunk is uploaded to Telegram as a
  separate document; the manifest is kept in Apps Script's cache until the
  final chunk commits a row to the `files` sheet.
- Downloads (`files.download`) return base64 data. Chunked files are fetched
  one chunk per request (`part=0..chunk_count-1`) and reassembled into a Blob
  in the browser, so the bot token never appears in a file URL.
- The same 50 MB Telegram Bot API document limit is enforced overall.

## Limits / notes

- Apps Script quotas apply (6-minute execution limit per request, daily URL
  Fetch quota). Because each request handles a single chunk, a 50 MB upload
  takes 13 requests.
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
# {"ok":true,"service":"telegram-cloud","version":"1.0.0"}
```
