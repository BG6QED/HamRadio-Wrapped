/**
 * Stateless LoTW CORS relay for Ham Radio Wrapped.
 *
 * The browser POSTs credentials here; this worker forwards them to ARRL as
 * query parameters (the only form LoTW accepts) and pipes the ADIF response
 * straight back. No storage, no logging: credentials exist only for the
 * lifetime of a single request.
 */

const UPSTREAM = 'https://lotw.arrl.org/lotwuser/lotwreport.adi';

function parseOrigins(env) {
  const list = (value) =>
    String(value || '')
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
  return { exact: list(env.ALLOWED_ORIGINS), suffixes: list(env.ALLOWED_ORIGIN_SUFFIXES) };
}

export function isAllowedOrigin(origin, env) {
  if (!origin) return false;
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return true;
  const { exact, suffixes } = parseOrigins(env);
  if (exact.includes(origin)) return true;
  return suffixes.some((suffix) => origin === suffix || origin.startsWith(`${suffix.replace(/\/$/, '')}/`));
}

function corsHeaders(origin, allowed) {
  return {
    'Access-Control-Allow-Origin': allowed ? origin : 'null',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin',
  };
}

function json(body, status, headers) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...headers },
  });
}

function buildUpstreamUrl(payload, base) {
  const url = new URL(base);
  url.searchParams.set('login', payload.login || '');
  url.searchParams.set('password', payload.password || '');
  url.searchParams.set('qso_query', '1');
  url.searchParams.set('qso_qsl', payload.confirmedOnly ? 'yes' : 'no');
  url.searchParams.set('qso_withown', 'yes');
  url.searchParams.set('qso_qsldetail', 'yes');
  url.searchParams.set('qso_mydetail', 'yes');
  for (const [key, value] of Object.entries(payload.extra || {})) {
    if (/^[a-z0-9_]+$/i.test(key) && typeof value === 'string') url.searchParams.set(key, value);
  }
  return url;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin');
    const allowed = isAllowedOrigin(origin, env);
    const cors = corsHeaders(origin || 'null', allowed);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: allowed ? 204 : 403, headers: cors });
    }
    if (!allowed) return json({ error: 'origin_not_allowed' }, 403, cors);
    if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405, cors);

    let payload;
    try {
      payload = await request.json();
    } catch {
      return json({ error: 'invalid_json' }, 400, cors);
    }
    if (!payload || typeof payload !== 'object' || !payload.login || !payload.password) {
      return json({ error: 'missing_credentials' }, 400, cors);
    }
    if (payload.login.length > 32 || payload.password.length > 128) {
      return json({ error: 'invalid_credentials' }, 400, cors);
    }

    const upstreamUrl = buildUpstreamUrl(payload, env.LOTW_UPSTREAM || UPSTREAM);
    let upstream;
    try {
      upstream = await fetch(upstreamUrl.toString(), {
        method: 'GET',
        headers: {
          Accept: 'application/x-www-form-urlencoded, text/plain, */*',
          'User-Agent': 'HamRadio-Wrapped/1.0 stateless-proxy',
        },
        redirect: 'follow',
      });
    } catch {
      return json({ error: 'upstream_unreachable' }, 502, cors);
    }
    if (!upstream.ok) {
      return json({ error: 'upstream_error', status: upstream.status }, 502, cors);
    }

    // ARRL can answer 200 + an HTML login page on bad credentials; the client
    // detects the missing <EOH> marker and shows a credential error.
    const headers = new Headers(cors);
    headers.set('Content-Type', upstream.headers.get('Content-Type') || 'text/plain; charset=utf-8');
    headers.set('Cache-Control', 'no-store');
    headers.set('X-Content-Type-Options', 'nosniff');
    const length = upstream.headers.get('Content-Length');
    if (length) headers.set('Content-Length', length);
    return new Response(upstream.body, { status: 200, headers });
  },
};
