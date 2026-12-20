/**
 * Ham Radio Wrapped — LoTW relay (Cloudflare Worker).
 *
 * Copyright (C) 2026 BG6QED. Licensed under AGPL-3.0-or-later.
 *
 * ARRL's LoTW report endpoint does not send CORS headers, so the browser
 * cannot query it directly. This Worker accepts one JSON request from an
 * allowlisted origin, converts it into a single upstream ADIF request, and
 * streams the reply back. Requests are capped in size and rate-limited per
 * client IP; nothing is stored or logged.
 */

const DEFAULT_ENDPOINT = 'https://lotw.arrl.org/lotwuser/lotwreport.adi';
const FILTER_KEY = /^[A-Za-z0-9_]+$/;
const MAX_BODY_BYTES = 8192;
const MAX_FILTER_LENGTH = 64;
const DEFAULT_RATE_LIMIT_MAX = 30;
const DEFAULT_RATE_LIMIT_WINDOW_SEC = 600;
const RATE_BUCKET_PRUNE_THRESHOLD = 5000;

/** Best-effort per-isolate counters: reset when Cloudflare recycles the isolate. */
const rateBuckets = new Map();

function readList(raw) {
  return String(raw ?? '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);
}

function positiveInt(raw, fallback) {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

function originRules(env) {
  return {
    exact: new Set(readList(env.ALLOWED_ORIGINS)),
    prefixes: readList(env.ALLOWED_ORIGIN_SUFFIXES)
      .map((suffix) => suffix.replace(/\/+$/, ''))
      .filter(Boolean),
  };
}

export function isAllowedOrigin(origin, env) {
  if (typeof origin !== 'string' || origin.length === 0) return false;
  const { exact, prefixes } = originRules(env);
  if (exact.has(origin)) return true;
  return prefixes.some((prefix) => origin === prefix || origin.startsWith(`${prefix}/`));
}

export function checkRateLimit(key, env, now = Date.now()) {
  const max = positiveInt(env.RATE_LIMIT_MAX, DEFAULT_RATE_LIMIT_MAX);
  const windowMs = positiveInt(env.RATE_LIMIT_WINDOW_SEC, DEFAULT_RATE_LIMIT_WINDOW_SEC) * 1000;
  if (rateBuckets.size > RATE_BUCKET_PRUNE_THRESHOLD) {
    for (const [name, bucket] of rateBuckets) {
      if (now >= bucket.resetAt) rateBuckets.delete(name);
    }
  }
  let bucket = rateBuckets.get(key);
  if (!bucket || now >= bucket.resetAt) {
    bucket = { count: 0, resetAt: now + windowMs };
    rateBuckets.set(key, bucket);
  }
  bucket.count += 1;
  return {
    allowed: bucket.count <= max,
    retryAfter: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
  };
}

function corsFor(origin, allowed) {
  return {
    'Access-Control-Allow-Origin': allowed ? origin : 'null',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin',
  };
}

function jsonReply(status, payload, cors, extraHeaders = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...cors, ...extraHeaders, 'Content-Type': 'application/json; charset=utf-8' },
  });
}

async function readBodyCapped(request, limit) {
  const declared = Number(request.headers.get('Content-Length') || '');
  if (Number.isFinite(declared) && declared > limit) return { tooLarge: true };
  if (!request.body) return { text: '' };
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > limit) {
      try {
        await reader.cancel();
      } catch {
        // Body already closed; the 413 response still stands.
      }
      return { tooLarge: true };
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { text: new TextDecoder().decode(bytes) };
}

function queryFor(payload, endpoint) {
  const params = new URLSearchParams({
    login: payload.login,
    password: payload.password,
    qso_query: '1',
    qso_qsl: payload.confirmedOnly ? 'yes' : 'no',
    qso_withown: 'yes',
    qso_qsldetail: 'yes',
    qso_mydetail: 'yes',
  });
  const extra = payload.extra;
  if (extra && typeof extra === 'object' && !Array.isArray(extra)) {
    for (const [name, value] of Object.entries(extra)) {
      if (FILTER_KEY.test(name) && typeof value === 'string' && value.length <= MAX_FILTER_LENGTH) {
        params.set(name, value);
      }
    }
  }
  const target = new URL(endpoint);
  for (const [name, value] of params) target.searchParams.set(name, value);
  return target;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin');
    const permitted = isAllowedOrigin(origin, env);
    const cors = corsFor(origin || 'null', permitted);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: permitted ? 204 : 403, headers: cors });
    }
    if (!permitted) return jsonReply(403, { error: 'origin_not_allowed' }, cors);
    if (request.method !== 'POST') return jsonReply(405, { error: 'method_not_allowed' }, cors);

    const clientKey = request.headers.get('CF-Connecting-IP') || 'unknown';
    const limit = checkRateLimit(clientKey, env);
    if (!limit.allowed) {
      return jsonReply(
        429,
        { error: 'rate_limited', retryAfter: limit.retryAfter },
        cors,
        { 'Retry-After': String(limit.retryAfter) },
      );
    }

    let body;
    try {
      body = await readBodyCapped(request, MAX_BODY_BYTES);
    } catch {
      return jsonReply(400, { error: 'invalid_body' }, cors);
    }
    if (body.tooLarge) return jsonReply(413, { error: 'payload_too_large' }, cors);

    let payload;
    try {
      payload = JSON.parse(body.text);
    } catch {
      return jsonReply(400, { error: 'invalid_json' }, cors);
    }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return jsonReply(400, { error: 'missing_credentials' }, cors);
    }
    if (typeof payload.login !== 'string' || typeof payload.password !== 'string' || !payload.login || !payload.password) {
      return jsonReply(400, { error: 'missing_credentials' }, cors);
    }
    if (payload.login.length > 32 || payload.password.length > 128) {
      return jsonReply(400, { error: 'invalid_credentials' }, cors);
    }

    const endpoint = env.LOTW_UPSTREAM || DEFAULT_ENDPOINT;
    let upstream;
    try {
      upstream = await fetch(queryFor(payload, endpoint), {
        method: 'GET',
        headers: {
          Accept: '*/*',
          'User-Agent': 'HamRadio-Wrapped/1.0',
        },
        redirect: 'follow',
      });
    } catch {
      return jsonReply(502, { error: 'upstream_unreachable' }, cors);
    }
    if (!upstream.ok) {
      return jsonReply(502, { error: 'upstream_error', status: upstream.status }, cors);
    }

    const headers = new Headers(cors);
    headers.set('Content-Type', upstream.headers.get('Content-Type') || 'text/plain; charset=utf-8');
    headers.set('Cache-Control', 'no-store');
    headers.set('X-Content-Type-Options', 'nosniff');
    const contentLength = upstream.headers.get('Content-Length');
    if (contentLength !== null) headers.set('Content-Length', contentLength);
    return new Response(upstream.body, { status: 200, headers });
  },
};
