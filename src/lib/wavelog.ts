import type { NormalizedQSO, WavelogConfig, WavelogStation } from '../types';
import { parseAdi, normalizeMode, normalizeQsoRecord, LogParseError } from './parsers';
import { freqMHzToBand, normalizeBand } from './band';
import { normalizeDateString, normalizeTimeString } from './format';
import { resolveCountry } from './countries';

export class WavelogError extends Error {
  code: 'auth' | 'network' | 'http' | 'empty' | 'badResponse' | 'validation';
  status?: number;
  detail?: string;
  constructor(code: WavelogError['code'], status?: number, detail?: string) {
    super(code);
    this.name = 'WavelogError';
    this.code = code;
    this.status = status;
    this.detail = detail;
  }
}

const SESSION_KEY = 'hw:wavelog:session';

/** Credentials live only in sessionStorage (destroyed when the tab closes). */
export function saveWavelogSession(config: WavelogConfig): void {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(config));
  } catch {
    // sessionStorage may be unavailable; the in-memory form values still work.
  }
}

export function loadWavelogSession(): WavelogConfig | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WavelogConfig;
    if (!parsed || typeof parsed.baseUrl !== 'string' || typeof parsed.apiKey !== 'string') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearWavelogSession(): void {
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore
  }
}

/** Validates and normalises an instance URL; strips /index.php and trailing slashes. */
export function normalizeBaseUrl(input: string): string {
  let s = input.trim();
  if (!s) throw new WavelogError('validation');
  if (!/^https?:\/\//i.test(s)) s = `https://${s}`;
  let url: URL;
  try {
    url = new URL(s);
  } catch {
    throw new WavelogError('validation');
  }
  if (!/^https?:$/.test(url.protocol)) throw new WavelogError('validation');
  let pathname = url.pathname.replace(/\/+$/, '');
  pathname = pathname.replace(/\/index\.php$/i, '');
  return `${url.origin}${pathname === '/' ? '' : pathname}`;
}

interface RawJson {
  [key: string]: unknown;
}

async function requestJson(url: string, init: RequestInit): Promise<{ status: number; body: RawJson | unknown[] | null; text: string }> {
  let res: Response;
  try {
    res = await fetch(url, { ...init, cache: 'no-store', credentials: 'omit' });
  } catch {
    throw new WavelogError('network');
  }
  let text = '';
  try {
    text = await res.text();
  } catch {
    text = '';
  }
  let body: RawJson | unknown[] | null = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = null;
  }
  if (!res.ok) {
    const msg = extractMessage(body) || text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100);
    if (res.status === 401 || res.status === 403) throw new WavelogError('auth', res.status, msg);
    throw new WavelogError('http', res.status, msg);
  }
  if (body === null) throw new WavelogError('badResponse', res.status);
  return { status: res.status, body, text };
}

function extractMessage(body: unknown): string | undefined {
  if (!body || typeof body !== 'object') return undefined;
  const b = body as Record<string, unknown>;
  for (const key of ['message', 'reason', 'error', 'detail', 'msg']) {
    const v = b[key];
    if (typeof v === 'string' && v.trim()) return v.replace(/<[^>]+>/g, ' ').slice(0, 120);
  }
  if (b.error && typeof b.error === 'object') return extractMessage(b.error);
  return undefined;
}

/** Tries the canonical /index.php prefix first, then the clean-URL variant. */
async function requestWithFallback(
  base: string,
  pathAfterIndex: string,
  init: RequestInit,
  useIndexFirst = true,
): Promise<{ status: number; body: RawJson | unknown[] | null; text: string }> {
  const paths = useIndexFirst
    ? [`${base}/index.php${pathAfterIndex}`, `${base}${pathAfterIndex}`]
    : [`${base}${pathAfterIndex}`, `${base}/index.php${pathAfterIndex}`];
  let lastErr: unknown;
  for (let i = 0; i < paths.length; i++) {
    try {
      return await requestJson(paths[i], init);
    } catch (err) {
      lastErr = err;
      if (err instanceof WavelogError && (err.code === 'http' || err.code === 'badResponse') && (err.status === 404 || err.status === 405) && i === 0) {
        continue;
      }
      throw err;
    }
  }
  throw lastErr instanceof Error ? lastErr : new WavelogError('network');
}

function parseStationList(body: unknown): WavelogStation[] {
  let list: unknown = body;
  if (body && typeof body === 'object' && !Array.isArray(body)) {
    const b = body as Record<string, unknown>;
    list = b.data ?? b.stations ?? b.station_info ?? [];
  }
  if (!Array.isArray(list)) return [];
  const stations: WavelogStation[] = [];
  for (const row of list) {
    if (!row || typeof row !== 'object') continue;
    const r = row as Record<string, unknown>;
    const id = String(r.station_id ?? r.id ?? '').trim();
    if (!id) continue;
    stations.push({
      id,
      name: String(r.station_profile_name ?? r.name ?? r.station_name ?? `Station ${id}`),
      callsign: String(r.station_callsign ?? r.callsign ?? '').trim(),
      grid: String(r.station_gridsquare ?? r.gridsquare ?? r.grid ?? '').trim() || undefined,
    });
  }
  return stations;
}

function authHeaders(apiKey: string): Record<string, string> {
  return {
    Authorization: `Bearer ${apiKey}`,
    'X-API-Key': apiKey,
    Accept: 'application/json',
  };
}

/** Tests the connection and lists stations for v1; for v2 it validates the token. */
export async function testWavelogConnection(config: WavelogConfig): Promise<WavelogStation[]> {
  const base = normalizeBaseUrl(config.baseUrl);
  const key = config.apiKey.trim();
  if (!key) throw new WavelogError('validation');

  if (config.version === 'v1') {
    const res = await requestWithFallback(base, `/api/station_info/${encodeURIComponent(key)}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    const stations = parseStationList(res.body);
    if (!stations.length) throw new WavelogError('badResponse', res.status);
    return stations;
  }

  const res = await requestWithFallback(base, '/api/v2/qso?limit=1', {
    method: 'GET',
    headers: { ...authHeaders(key) },
  });
  // v2: token is already scoped to its stations; `list=1` is just a connectivity probe.
  parseStationList(res.body);
  return [];
}

function collectQsoArray(data: unknown): RawJson[] | null {
  if (Array.isArray(data)) return data as RawJson[];
  if (data && typeof data === 'object') {
    const d = data as Record<string, unknown>;
    for (const key of ['data', 'qsos', 'records', 'results']) {
      if (Array.isArray(d[key])) return d[key] as RawJson[];
    }
  }
  return null;
}

function qsoFromApiObject(row: RawJson, index: number): NormalizedQSO | undefined {
  // Wavelog JSON: qso_date "YYYY-MM-DD HH:MM:SS", freq in Hz.
  let date = normalizeDateString(row.qso_date ?? row.date);
  let time = normalizeTimeString(row.time_on ?? row.time);
  if (typeof row.qso_date === 'string') {
    const m = row.qso_date.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}(?::\d{2})?)/);
    if (m) {
      date = m[1];
      time = normalizeTimeString(m[2]);
    }
  }
  let freqMHz: number | undefined;
  if (row.freq != null) {
    const f = Number(row.freq);
    if (Number.isFinite(f) && f > 0) freqMHz = f > 100000 ? f / 1_000_000 : f > 1000 ? f / 1000 : f;
  }
  const band = normalizeBand(row.band as string) || freqMHzToBand(freqMHz);
  const rec: Record<string, unknown> = {
    call: row.call ?? row.callsign,
    qso_date: date,
    time_on: time,
    band,
    freq: freqMHz,
    mode: normalizeMode((row.mode as string) || (row.submode as string)),
    submode: row.submode ?? undefined,
    gridsquare: row.gridsquare ?? row.locator ?? row.gridaward,
    my_gridsquare: row.my_gridsquare ?? row.my_locator,
    country: row.country ?? row.country_name,
    dxcc: row.dxcc_id ?? row.dxcc,
    cqz: row.cqz ?? row.cq_zone ?? row.cq_zone_id ?? row.cq,
    ituz: row.ituz ?? row.itu_zone ?? row.itu_zone_id ?? row.itu,
    state: row.state ?? row.us_state,
    iota: row.iota ?? row.iota_ref,
    pota_ref: row.pota_ref ?? row.pota ?? (String(row.sig ?? '').toUpperCase().includes('POTA') ? row.sig_info : undefined),
    my_pota_ref:
      row.my_pota_ref ??
      row.my_pota ??
      (String(row.my_sig ?? '').toUpperCase().includes('POTA') ? row.my_sig_info : undefined),
    lotw_qsl_rcvd: row.lotw_qsl_rcvd ?? row.lotw_rcvd ?? row.lotw,
    eqsl_qsl_rcvd: row.eqsl_qsl_rcvd ?? row.eqsl_rcvd ?? row.eqsl,
    qsl_rcvd: row.qsl_rcvd ?? row.qsl_received ?? row.card_rcvd,
    prop_mode: row.prop_mode,
    sat_name: row.sat_name,
    operator: row.operator,
    station_callsign: row.station_callsign,
    my_lat: row.my_lat,
    my_lon: row.my_lon,
    lat: row.lat,
    lon: row.lon,
  };
  Object.keys(rec).forEach((k) => {
    if (rec[k] === undefined || rec[k] === null || rec[k] === '') delete rec[k];
  });
  const qso = normalizeQsoRecord(rec, index);
  if (qso) {
    if (qso.country) {
      // resolveCountry already ran in normalizeQsoRecord; ensure canonical value is kept.
      const resolved = resolveCountry(qso.country);
      if (resolved) qso.country = resolved.en;
    }
  }
  return qso;
}

async function fetchV1AdifPage(
  base: string,
  key: string,
  stationId: string,
  fetchFromId: number,
): Promise<{ adif: string; exported: number; lastId: number }> {
  // NB: Wavelog reads this endpoint's JSON from the raw PHP input stream, and
  // `application/json` would trigger a CORS preflight that Wavelog's router
  // answers with HTML. A `text/plain` body is still valid JSON to PHP while
  // staying a CORS-simple request, so cross-origin v1 fetch works in browsers.
  const res = await requestWithFallback(base, '/api/get_contacts_adif', {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=UTF-8', Accept: 'application/json' },
    body: JSON.stringify({ key, station_id: stationId, fetchfromid: fetchFromId }),
  });
  const body = res.body;
  if (!body || Array.isArray(body)) throw new WavelogError('badResponse', res.status);
  const b = body as Record<string, unknown>;
  const msg = String(b.message || '');
  if (b.status === 'failed' || /error|invalid|denied/i.test(msg) && !b.adif) {
    throw new WavelogError(/key|auth|denied|invalid/i.test(msg) ? 'auth' : 'badResponse', res.status, msg.slice(0, 100));
  }
  return {
    adif: typeof b.adif === 'string' ? b.adif : '',
    exported: Number(b.exported_qsos ?? b.exported ?? 0) || 0,
    lastId: Number(b.lastfetchedid ?? fetchFromId) || fetchFromId,
  };
}

interface V2Batch {
  /** 'adif' when the server honoured format=adif; 'objects' for the JSON fallback. */
  kind: 'adif' | 'objects';
  adif: string;
  exported: number;
  lastId: number;
  hasMore: boolean;
  objects: RawJson[] | null;
}

/**
 * Fetches one batch from the v2 QSO list.
 *
 * The two response formats need different pagination and must never be mixed:
 *  - ADIF is ordered ascending by id and reports `lastfetchedid`; walk it with
 *    the `since_id` cursor (no `page`). This is the documented full-sync path.
 *  - The JSON fallback is ordered newest-first, so a since_id cursor cannot be
 *    derived from it; walk it with `page` + `meta.has_more` (no `since_id`).
 *
 * Combining `since_id` with `page` filters the set first and then pages the
 * already-filtered set, which silently skips contacts — the cause of logs being
 * truncated to a single 1000-row page.
 */
async function fetchV2AdifPage(
  base: string,
  key: string,
  sinceId: number,
  objectPage: number,
  objectsMode: boolean,
): Promise<V2Batch> {
  const query = objectsMode
    ? `per_page=1000&page=${objectPage}`
    : `format=adif&since_id=${sinceId}&per_page=1000`;
  const url = `${base}/api/v2/qso?${query}`;
  const res = await requestWithFallback(base, url.slice(base.length), {
    method: 'GET',
    headers: { ...authHeaders(key) },
  });
  const body = res.body;
  if (!body) throw new WavelogError('badResponse', res.status);
  const b = body as Record<string, unknown>;
  const data = b.data;
  const meta = b.meta && typeof b.meta === 'object' ? (b.meta as Record<string, unknown>) : {};
  const hasMore = Boolean(meta.has_more);
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    const d = data as Record<string, unknown>;
    return {
      kind: 'adif',
      adif: typeof d.adif === 'string' ? d.adif : typeof d.ADIF === 'string' ? (d.ADIF as string) : '',
      exported: Number(d.exported ?? d.exported_qsos ?? 0) || 0,
      lastId: Number(d.lastfetchedid ?? sinceId) || sinceId,
      hasMore,
      objects: null,
    };
  }
  const arr = collectQsoArray(data ?? body);
  return { kind: 'objects', adif: '', exported: arr?.length || 0, lastId: sinceId, hasMore, objects: arr };
}

/**
 * Pulls the full log read-only. v1 streams ADIF via get_contacts_adif; v2 pages
 * through /api/v2/qso?format=adif. Uses in-memory caching only for this call.
 */
export async function fetchWavelogLog(
  config: WavelogConfig,
  onProgress?: (count: number) => void,
): Promise<NormalizedQSO[]> {
  const base = normalizeBaseUrl(config.baseUrl);
  const key = config.apiKey.trim();
  if (!key) throw new WavelogError('validation');

  const all: NormalizedQSO[] = [];
  let offset = 0;

  if (config.version === 'v1') {
    const stationIds = (config.stationIds?.length ? config.stationIds : config.stationId ? [config.stationId] : [])
      .map((id) => id.trim())
      .filter(Boolean);
    if (!stationIds.length) throw new WavelogError('validation');
    const seen = new Set<string>();
    const dedupeKey = (q: NormalizedQSO) =>
      [
        q.call.trim().toUpperCase(),
        q.qsoDate,
        q.timeOn || '',
        q.band || '',
        q.mode || '',
        (q.stationCallsign || q.operator || '').toUpperCase(),
        (q.myGridsquare || '').toUpperCase(),
      ].join('|');
    const pushQso = (q: NormalizedQSO, prefix: string) => {
      const key = dedupeKey(q);
      if (seen.has(key)) return;
      seen.add(key);
      all.push({ ...q, id: `${prefix}-${offset++}-${q.id}` });
      onProgress?.(all.length);
    };

    for (let si = 0; si < stationIds.length; si++) {
      const stationId = stationIds[si];
      let cursor = 0;
      for (let page = 0; page < 40; page++) {
        const res = await fetchV1AdifPage(base, key, stationId, cursor);
        if (res.adif) {
          try {
            const parsed = parseAdi(res.adif);
            for (const q of parsed.qsos) pushQso(q, `wl1-${si}-${page}`);
          } catch (err) {
            if (err instanceof LogParseError) {
              if (err.code === 'adiEmpty') break;
              throw new WavelogError('badResponse', undefined, err.message.slice(0, 100));
            }
            throw err;
          }
        }
        if (res.exported === 0 || res.lastId <= cursor) break;
        cursor = res.lastId;
      }
    }
    if (!all.length) throw new WavelogError('empty');
    return all;
  }

  // v2: use exactly one pagination mechanism per response format.
  // ADIF (documented path): ascending by id, walk the since_id cursor via
  // lastfetchedid. JSON fallback: newest-first, walk page + meta.has_more.
  // Never combine since_id with page — that skips rows and truncates the log.
  let cursor = 0;
  let objectPage = 1;
  let objectsMode = false;
  for (let batch = 0; batch < 100; batch++) {
    const res = await fetchV2AdifPage(base, key, cursor, objectPage, objectsMode);
    if (res.kind === 'adif' && res.adif) {
      try {
        const parsed = parseAdi(res.adif);
        for (const q of parsed.qsos) {
          all.push({ ...q, id: `wl2-${batch}-${offset++}-${q.id}` });
        }
      } catch (err) {
        if (!(err instanceof LogParseError)) throw err;
        if (err.code !== 'adiEmpty') throw new WavelogError('badResponse', undefined, err.message.slice(0, 100));
      }
    } else if (res.kind === 'objects' && res.objects?.length) {
      objectsMode = true;
      res.objects.forEach((row, i) => {
        const q = qsoFromApiObject(row, objectPage * 10000 + i);
        if (q) all.push({ ...q, id: `wl2obj-${batch}-${offset++}` });
      });
    }
    onProgress?.(all.length);

    if (res.kind === 'objects') {
      // JSON fallback: advance by page; stop when the server says no more pages.
      if (!res.hasMore || res.exported === 0) break;
      objectPage++;
    } else {
      // ADIF: advance by cursor; stop on an empty page or lack of forward progress.
      if (res.exported === 0 || res.lastId <= cursor) break;
      cursor = res.lastId;
    }
  }
  if (!all.length) throw new WavelogError('empty');
  return all;
}
