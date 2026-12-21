/**
 * Telegram Cloud Storage — Stateless Cloudflare Worker Proxy
 * ==========================================================
 *
 * A zero-database, streaming CORS proxy between the static PWA frontend
 * (e.g. GitHub Pages) and Telegram's Bot API (`api.telegram.org`).
 *
 * Why a proxy is needed:
 *   Telegram's Bot API (`api.telegram.org/bot...` and `/file/bot...`) does not
 *   return `Access-Control-Allow-Origin` headers, so browsers cannot call it
 *   directly with `fetch()`.
 *
 * Privacy & security:
 *   - Completely stateless: no database, KV, R2, or token storage.
 *   - Bot tokens are passed in the `X-Bot-Token` header (never in URLs).
 *   - Strict allowlist of Bot API methods required by Telegram Cloud.
 *   - Optional `ALLOWED_ORIGINS` env var to restrict CORS to your domain(s).
 *
 * Routes:
 *   GET  / or /ping          Health check
 *   GET|POST /bot/:method    Proxy allowlisted Telegram Bot API methods
 *   GET  /file/:filePath     Stream Telegram file bytes back with CORS headers
 */

const ALLOWED_METHODS = new Set([
  'getMe',
  'getUpdates',
  'getChat',
  'sendDocument',
  'getFile',
  'pinChatMessage',
  'deleteMessage',
  'editMessageCaption',
]);

const TOKEN_RE = /^\d{5,16}:[A-Za-z0-9_-]{20,}$/;
const VERSION = '2.0.0';

function parseAllowedOrigins(env) {
  const raw = env && typeof env.ALLOWED_ORIGINS === 'string' ? env.ALLOWED_ORIGINS.trim() : '';
  if (!raw || raw === '*') return null; // allow all origins
  const list = raw
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  return list.length ? new Set(list) : null;
}

function resolveCors(request, env) {
  const allowed = parseAllowedOrigins(env);
  const origin = (request.headers.get('Origin') || '').replace(/\/+$/, '');

  if (!allowed) {
    return {
      allowed: true,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, X-Bot-Token',
        'Access-Control-Expose-Headers': 'Content-Length, Content-Type, Content-Disposition',
        'Access-Control-Max-Age': '86400',
      },
    };
  }

  if (origin && !allowed.has(origin)) {
    return { allowed: false, headers: {} };
  }

  const headers = {
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Bot-Token',
    'Access-Control-Expose-Headers': 'Content-Length, Content-Type, Content-Disposition',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
  if (origin) {
    headers['Access-Control-Allow-Origin'] = origin;
  }
  return { allowed: true, headers };
}

function jsonResponse(obj, status, corsHeaders) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...corsHeaders,
    },
  });
}

function extractToken(request) {
  const raw = request.headers.get('X-Bot-Token');
  if (!raw) return null;
  const token = raw.trim();
  return TOKEN_RE.test(token) ? token : null;
}

function isSafeFilePath(filePath) {
  if (!filePath || filePath.length > 512) return false;
  if (filePath.startsWith('/') || filePath.includes('\\')) return false;
  for (let i = 0; i < filePath.length; i++) {
    const code = filePath.charCodeAt(i);
    if (code < 32 || code === 127) return false;
  }
  const segments = filePath.split('/');
  for (const seg of segments) {
    if (!seg || seg === '.' || seg === '..') return false;
  }
  return true;
}

async function handleBotProxy(request, method, search, corsHeaders) {
  if (request.method !== 'GET' && request.method !== 'POST') {
    return jsonResponse({ ok: false, error: 'Method not allowed' }, 405, corsHeaders);
  }
  if (!ALLOWED_METHODS.has(method)) {
    return jsonResponse({ ok: false, error: `Telegram method not allowed: ${method}` }, 403, corsHeaders);
  }

  const token = extractToken(request);
  if (!token) {
    return jsonResponse({ ok: false, error: 'Valid X-Bot-Token header is required' }, 400, corsHeaders);
  }

  const upstreamUrl = `https://api.telegram.org/bot${token}/${method}${search || ''}`;
  const upstreamHeaders = new Headers();
  const contentType = request.headers.get('Content-Type');
  if (contentType) upstreamHeaders.set('Content-Type', contentType);

  const init = {
    method: request.method,
    headers: upstreamHeaders,
  };
  if (request.method === 'POST' && request.body) {
    init.body = request.body;
    init.duplex = 'half';
  }

  let upstream;
  try {
    upstream = await fetch(upstreamUrl, init);
  } catch (err) {
    return jsonResponse({ ok: false, error: 'Could not reach Telegram API.' }, 502, corsHeaders);
  }

  const respHeaders = new Headers(corsHeaders);
  respHeaders.set('Content-Type', upstream.headers.get('Content-Type') || 'application/json; charset=utf-8');
  respHeaders.set('Cache-Control', 'no-store');

  return new Response(upstream.body, {
    status: upstream.status,
    headers: respHeaders,
  });
}

async function handleFileProxy(request, rawFilePath, corsHeaders) {
  if (request.method !== 'GET') {
    return jsonResponse({ ok: false, error: 'Method not allowed' }, 405, corsHeaders);
  }

  const token = extractToken(request);
  if (!token) {
    return jsonResponse({ ok: false, error: 'Valid X-Bot-Token header is required' }, 400, corsHeaders);
  }

  let filePath;
  try {
    filePath = decodeURIComponent(rawFilePath);
  } catch (err) {
    return jsonResponse({ ok: false, error: 'Invalid file path encoding' }, 400, corsHeaders);
  }

  if (!isSafeFilePath(filePath)) {
    return jsonResponse({ ok: false, error: 'Invalid Telegram file path' }, 400, corsHeaders);
  }

  const encodedPath = filePath.split('/').map(encodeURIComponent).join('/');
  const upstreamUrl = `https://api.telegram.org/file/bot${token}/${encodedPath}`;

  let upstream;
  try {
    upstream = await fetch(upstreamUrl, { method: 'GET' });
  } catch (err) {
    return jsonResponse({ ok: false, error: 'Could not download file from Telegram.' }, 502, corsHeaders);
  }

  if (!upstream.ok) {
    return jsonResponse(
      { ok: false, error: 'Telegram could not serve that file (it may have expired or been deleted).' },
      upstream.status === 404 ? 404 : 502,
      corsHeaders
    );
  }

  const respHeaders = new Headers(corsHeaders);
  respHeaders.set('Content-Type', upstream.headers.get('Content-Type') || 'application/octet-stream');
  const contentLength = upstream.headers.get('Content-Length');
  if (contentLength) respHeaders.set('Content-Length', contentLength);
  respHeaders.set('Cache-Control', 'no-store');

  return new Response(upstream.body, {
    status: upstream.status,
    headers: respHeaders,
  });
}

export default {
  async fetch(request, env) {
    const cors = resolveCors(request, env);
    if (!cors.allowed) {
      return jsonResponse({ ok: false, error: 'Origin not allowed' }, 403, {});
    }

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors.headers });
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';

    if ((path === '/' || path === '/ping') && request.method === 'GET') {
      return jsonResponse(
        { ok: true, service: 'telegram-cloud-worker', version: VERSION },
        200,
        cors.headers
      );
    }

    if (path.startsWith('/bot/')) {
      const method = path.slice('/bot/'.length);
      if (!method || method.includes('/')) {
        return jsonResponse({ ok: false, error: 'Invalid Telegram method path' }, 400, cors.headers);
      }
      return handleBotProxy(request, method, url.search, cors.headers);
    }

    if (path.startsWith('/file/')) {
      const filePath = path.slice('/file/'.length);
      return handleFileProxy(request, filePath, cors.headers);
    }

    return jsonResponse({ ok: false, error: 'Not found' }, 404, cors.headers);
  },
};
