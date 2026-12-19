/**
 * Ham Radio Wrapped — LoTW relay (Cloudflare Worker).
 *
 * Copyright (C) 2026 BG6QED. Licensed under AGPL-3.0-or-later.
 *
 * ARRL's LoTW report endpoint does not send CORS headers, so the browser
 * cannot query it directly. This Worker accepts one JSON request, converts
 * it into a single upstream ADIF request, and streams the reply back.
 * Nothing is stored, logged, or exposed through observability.
 */

const DEFAULT_ENDPOINT = 'https://lotw.arrl.org/lotwuser/lotwreport.adi';
const LOCAL_ORIGIN = /^http:\/\/(?:localhost|127\.0\.0\.1)(?::[0-9]{1,5})?$/;
const FILTER_KEY = /^[A-Za-z0-9_]+$/;

function readList(raw) {
  return String(raw ?? '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);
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
  if (LOCAL_ORIGIN.test(origin)) return true;
  const { exact, prefixes } = originRules(env);
  if (exact.has(origin)) return true;
  return prefixes.some((prefix) => origin === prefix || origin.startsWith(`${prefix}/`));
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

function jsonReply(status, payload, cors) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8' },
  });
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
      if (FILTER_KEY.test(name) && typeof value === 'string') {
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

    let payload;
    try {
      payload = await request.json();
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
