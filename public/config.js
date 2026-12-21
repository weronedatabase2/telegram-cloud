/**
 * Telegram Cloud — Cloudflare Worker proxy configuration
 *
 * Deploy worker/worker.js on Cloudflare Workers (see worker/README.md),
 * then paste your Worker URL below (no trailing slash), e.g.:
 *   workerUrl: 'https://telegram-cloud-proxy.your-subdomain.workers.dev'
 */
window.TG_CONFIG = {
  workerUrl: 'https://telegram-cloud-proxy.werone-database2.workers.dev',
};
