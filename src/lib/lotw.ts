import type { LotwConfig, NormalizedQSO } from '../types';
import { LogParseError, parseAdi } from './parsers';
import { LOTW_PROXY_URL } from './site';
import { defaultYearTarget } from './stats';

/**
 * Start date prefilled into the LoTW form. LoTW's default `qso_qsorxsince`
 * window is overridden to 1900 so a first fetch is complete; this date is a
 * QSO-date filter for the year the yearbook targets (Jan/Feb → last year).
 */
export function defaultLotwSince(now = new Date()): string {
  return `${defaultYearTarget(now).year}-01-01`;
}

/**
 * LoTW has no CORS-enabled browser API. Credentials are POSTed to a small
 * stateless proxy (see worker/src/index.js), which relays them to ARRL and
 * streams the ADIF response back. Nothing is persisted except non-secret
 * form values in sessionStorage.
 */

export type LotwErrorCode =
  | 'validation'
  | 'credentials'
  | 'origin'
  | 'rateLimited'
  | 'network'
  | 'http'
  | 'empty'
  | 'notAdif'
  | 'incomplete'
  | 'badResponse';

export class LotwError extends Error {
  code: LotwErrorCode;
  status?: number;
  detail?: string;

  constructor(code: LotwErrorCode, status?: number, detail?: string) {
    super(code);
    this.name = 'LotwError';
    this.code = code;
    this.status = status;
    this.detail = detail;
  }
}

export type LotwSession = Omit<LotwConfig, 'password'>;

const SESSION_KEY = 'hw:lotw:session';

/** Password is deliberately excluded: it only ever lives in React state. */
export function saveLotwSession(config: LotwConfig): void {
  try {
    const safe: LotwSession = {
      login: config.login,
      since: config.since,
      confirmedOnly: config.confirmedOnly,
      proxyUrl: config.proxyUrl,
    };
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(safe));
  } catch {
    // sessionStorage may be unavailable; the form still works in memory.
  }
}

export function loadLotwSession(): LotwSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LotwSession>;
    if (!parsed || typeof parsed.login !== 'string') return null;
    return {
      login: parsed.login,
      since: typeof parsed.since === 'string' ? parsed.since : undefined,
      confirmedOnly: Boolean(parsed.confirmedOnly),
      proxyUrl: typeof parsed.proxyUrl === 'string' ? parsed.proxyUrl : undefined,
    };
  } catch {
    return null;
  }
}

export function clearLotwSession(): void {
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore
  }
}

/** Env var first, then the production relay (or the Vite dev proxy locally). */
export function defaultLotwProxy(): string {
  const env = import.meta.env as Record<string, string | boolean | undefined>;
  const configured = env.VITE_LOTW_PROXY;
  if (typeof configured === 'string' && configured.trim()) {
    return configured.trim().replace(/\/+$/, '');
  }
  if (env.DEV === true) return '/lotw';
  return LOTW_PROXY_URL;
}

function resolveProxyUrl(input?: string): string {
  const value = input?.trim();
  if (!value) return defaultLotwProxy();
  if (value.startsWith('/')) return value;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new LotwError('validation');
  }
  if (!/^https?:$/.test(url.protocol)) throw new LotwError('validation');
  return `${url.origin}${url.pathname.replace(/\/+$/, '')}`;
}

/**
 * LoTW defaults `qso_qsorxsince` / `qso_qslsince` to the last sync marker
 * (often only a few months back). Pin both to the earliest date so a first
 * download really returns the whole log; `since` remains a QSO-date filter.
 */
export function lotwReportOptions(since?: string, confirmedOnly = false): Record<string, string> {
  const extra: Record<string, string> = {
    qso_qsldetail: 'yes',
    qso_mydetail: 'yes',
    [confirmedOnly ? 'qso_qslsince' : 'qso_qsorxsince']: '1900-01-01',
  };
  if (!since) return extra;
  const ms = Date.parse(`${since}T00:00:00Z`);
  if (!Number.isFinite(ms)) return extra;
  const iso = new Date(ms).toISOString();
  return {
    ...extra,
    qso_startdate: iso.slice(0, 10),
    qso_starttime: iso.slice(11, 19),
  };
}

interface LotwMarkers {
  eoh: boolean;
  eof: boolean;
  declared: number | null;
  records: number;
}

function inspectAdif(text: string): LotwMarkers {
  const declaredMatch = text.match(/<APP_LOTW_NUMREC:(\d+)>([^<]*)/i);
  const declared = declaredMatch ? Number.parseInt(declaredMatch[2].trim(), 10) : null;
  return {
    eoh: /<EOH\b/i.test(text),
    eof: /<APP_LOTW_EOF\b/i.test(text),
    declared: declared !== null && Number.isFinite(declared) ? declared : null,
    // LoTW writes one <EOR> per QSO; records do NOT carry a <QSO:nn> prefix.
    records: (text.match(/<EOR\b/gi) || []).length,
  };
}

function assertComplete(text: string, loaded: number, total: number): void {
  const m = inspectAdif(text);
  // ARRL answers bad credentials with a 200 HTML login page, never an ADIF header.
  if (!m.eoh) throw new LotwError('notAdif');
  if (total > 0 && loaded < total) throw new LotwError('incomplete', undefined, 'length');
  // Genuine LoTW exports declare a record count; require their EOF marker too.
  if (m.declared !== null) {
    if (!m.eof) throw new LotwError('incomplete', undefined, 'eof');
    if (m.declared !== m.records) {
      throw new LotwError('incomplete', undefined, `${m.records}/${m.declared}`);
    }
  }
}

async function readProxyError(res: Response): Promise<LotwError> {
  let payload: { error?: string; status?: number } | null = null;
  try {
    payload = (await res.json()) as { error?: string; status?: number };
  } catch {
    // non-JSON error page
  }
  const code = payload?.error;
  if (code === 'rate_limited' || res.status === 429) return new LotwError('rateLimited', res.status);
  if (code === 'origin_not_allowed') return new LotwError('origin', res.status);
  if (code === 'upstream_unreachable' || code === 'upstream_error') {
    return new LotwError('network', payload?.status ?? res.status, code);
  }
  if (code === 'missing_credentials' || code === 'invalid_credentials') {
    return new LotwError('credentials', res.status, code);
  }
  if (res.status === 401 || res.status === 403) return new LotwError('credentials', res.status);
  return new LotwError('http', res.status, code);
}

/** Pulls the LoTW report as ADIF and normalises it into this app's QSO model. */
export async function fetchLotwLog(
  config: LotwConfig,
  onProgress?: (loaded: number, total: number, records: number) => void,
): Promise<NormalizedQSO[]> {
  const endpoint = resolveProxyUrl(config.proxyUrl);
  const login = config.login.trim().toUpperCase();
  const password = config.password;
  if (!login || !password) throw new LotwError('validation');

  let res: Response;
  try {
    res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'text/plain, application/json' },
      body: JSON.stringify({
        login,
        password,
        extra: lotwReportOptions(config.since, Boolean(config.confirmedOnly)),
        confirmedOnly: Boolean(config.confirmedOnly),
      }),
      cache: 'no-store',
      credentials: 'omit',
    });
  } catch {
    throw new LotwError('network');
  }

  if (!res.ok) throw await readProxyError(res);

  const total = Number(res.headers.get('Content-Length') || 0) || 0;
  let text = '';
  let loaded = 0;
  let records = 0;
  let scanFrom = 0;
  // Count <EOR> markers incrementally: only scan text appended since the last
  // pass, and advance past the last *complete* marker so a tag split across
  // two chunks is counted exactly once on the next pass.
  const countNew = () => {
    const slice = text.slice(scanFrom);
    const re = /<EOR\b/gi;
    let match: RegExpExecArray | null;
    let advance = 0;
    while ((match = re.exec(slice)) !== null) {
      // Leave an incomplete trailing "<EO" for the next chunk.
      if (match.index + match[0].length >= slice.length - 1 && !/>/.test(slice.slice(match.index))) break;
      records += 1;
      advance = match.index + match[0].length;
    }
    scanFrom += advance;
  };
  if (res.body) {
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          loaded += value.byteLength;
          text += decoder.decode(value, { stream: true });
          countNew();
          onProgress?.(loaded, total, records);
        }
      }
    } finally {
      reader.releaseLock();
    }
    text += decoder.decode();
    countNew();
    onProgress?.(loaded, total || loaded, records);
  } else {
    text = await res.text();
    loaded = text.length;
    records = (text.match(/<EOR\b/gi) || []).length;
    onProgress?.(loaded, total || loaded, records);
  }

  assertComplete(text, loaded, total);

  // LoTW's trailing EOF marker has no ADIF length field; adif-parser-ts treats
  // it as a malformed tag and throws. The integrity check already inspected it.
  const parseable = text.replace(/<APP_LOTW_EOF\s*>/gi, '');
  let parsed;
  try {
    parsed = parseAdi(parseable);
  } catch (err) {
    if (err instanceof LogParseError && err.code === 'adiEmpty') throw new LotwError('empty');
    throw new LotwError('badResponse', undefined, err instanceof Error ? err.message.slice(0, 100) : undefined);
  }
  return parsed.qsos.map((q, i) => ({ ...q, id: `lotw-${i}-${q.id}` }));
}
