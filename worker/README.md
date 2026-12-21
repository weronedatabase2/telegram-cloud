# Cloudflare Worker Proxy

`worker.js` is a tiny, **stateless** CORS proxy between the static Telegram Cloud frontend (GitHub Pages) and Telegram's Bot API (`api.telegram.org`).

- **No database** — all drive metadata lives in the pinned `telegram-cloud-index.json` inside your Telegram storage chat and is cached locally in the browser (`IndexedDB`).
- **No token storage** — your bot token is sent per request in the `X-Bot-Token` header (never in URLs) and is never persisted by the Worker.
- **Streaming** — uploads (16 MiB binary chunks) and downloads stream directly through the Worker with zero base64 overhead.
- **Method allowlist** — only proxies the 8 Telegram Bot API methods needed by the app (`getMe`, `getUpdates`, `getChat`, `sendDocument`, `getFile`, `pinChatMessage`, `deleteMessage`, `editMessageCaption`) plus `/file/*` downloads.

## Option A: Deploy via Cloudflare Dashboard (2 minutes, no CLI)

1. Sign in at <https://dash.cloudflare.com/> → **Workers & Pages** → **Create** → **Create Worker**.
2. Give it a name (e.g. `telegram-cloud-proxy`) and click **Deploy**.
3. Click **Edit code**, replace the contents with [`worker.js`](./worker.js), and click **Deploy**.
4. Copy the Worker URL (e.g. `https://telegram-cloud-proxy.<your-subdomain>.workers.dev`).
5. Paste it into [`public/config.js`](../public/config.js):

   ```js
   window.TG_CONFIG = {
     workerUrl: 'https://telegram-cloud-proxy.<your-subdomain>.workers.dev',
   };
   ```

6. Commit & push so GitHub Pages redeploys.

## Option B: Deploy via Wrangler CLI

```bash
cd worker
npx wrangler login
npx wrangler deploy
```

Wrangler prints your `https://telegram-cloud-proxy.<subdomain>.workers.dev` URL — paste it into `public/config.js`.

## Lock Down CORS (Recommended)

Once your GitHub Pages site is live, restrict `ALLOWED_ORIGINS` so only your site can use your Worker:

- **Dashboard:** Worker → **Settings** → **Variables and Secrets** → set `ALLOWED_ORIGINS` to `https://<your-username>.github.io` (comma-separated for multiple origins, e.g. `https://<user>.github.io,http://localhost:8080`).
- **Wrangler:** edit `ALLOWED_ORIGINS` in `worker/wrangler.toml` and run `npx wrangler deploy`.

## Health Check

```bash
curl https://telegram-cloud-proxy.<your-subdomain>.workers.dev/ping
# {"ok":true,"service":"telegram-cloud-worker","version":"2.0.0"}
```
