import { AdifParser } from 'adif-parser-ts';
import type { NormalizedQSO, ParsedLog, ParseNotice } from '../types';
import { normalizeBand, freqMHzToBand } from './band';
import { normalizeContestId } from './contests';
import { resolveCountry } from './countries';
import { dxccEntity, dxccEntityByName, dxccZoneDefaults, inferDxccFromCall } from './dxcc';
import { normalizeGrid } from './geo';
import { normalizeDateString, normalizeTimeString, parseBoolean } from './format';

/** Locale key for a parser error code (`csvEmpty` → `errors.csvEmpty`). */
export function parseErrorKey(code: string): string {
  return code.startsWith('errors.') ? code : `errors.${code}`;
}

export class LogParseError extends Error {
  code: string;
  params?: Record<string, unknown>;
  constructor(code: string, params?: Record<string, unknown>, detail?: string) {
    super(detail || code);
    this.name = 'LogParseError';
    this.code = code;
    this.params = params;
  }
}

type RawRecord = Record<string, unknown>;

function pick(rec: RawRecord, key: string): unknown {
  const lower = key.toLowerCase();
  if (lower in rec) return rec[lower];
  const upper = key.toUpperCase();
  if (upper in rec) return rec[upper];
  return undefined;
}

function str(rec: RawRecord, key: string): string | undefined {
  const v = pick(rec, key);
  if (v == null) return undefined;
  const s = String(v).trim();
  return s || undefined;
}

function numberOrUndefined(v: unknown): number | undefined {
  if (v == null || v === '') return undefined;
  const n = Number(String(v).trim());
  return Number.isFinite(n) ? n : undefined;
}

/** Tri-state boolean: undefined when the field is absent from the source log. */
function boolOrUndefined(rec: RawRecord, key: string): boolean | undefined {
  const v = pick(rec, key);
  if (v == null || v === '') return undefined;
  return parseBoolean(v);
}

const IOTA_RE = /^[A-Z]{2}-[0-9]{3}$/;
const POTA_RE = /^[A-Z0-9]{1,4}-[0-9]{1,5}$/;

function cleanRef(raw: unknown, re: RegExp): string | undefined {
  if (raw == null) return undefined;
  const s = String(raw).trim().toUpperCase().replace(/\s+/g, '');
  if (!s) return undefined;
  return re.test(s) ? s : undefined;
}

function sigIsPota(raw: unknown): boolean {
  return typeof raw === 'string' && raw.toUpperCase().includes('POTA');
}

/** All valid refs from a field; some loggers comma/space-separate multi-park QSOs. */
function cleanRefs(raw: unknown, re: RegExp): string[] {
  if (raw == null) return [];
  const refs = String(raw)
    .toUpperCase()
    .split(/[,;\s]+/)
    .map((s) => s.trim())
    .filter((s) => re.test(s));
  return [...new Set(refs)];
}

/** Refs from explicit field, or from SIG / SIG_INFO when SIG names POTA. */
function potaRefsOf(rec: RawRecord, explicitKey: string, sigKey: string, infoKey: string): string[] {
  const direct = cleanRefs(pick(rec, explicitKey), POTA_RE);
  if (direct.length) return direct;
  if (sigIsPota(pick(rec, sigKey))) return cleanRefs(pick(rec, infoKey), POTA_RE);
  return [];
}

/** VUCC_GRIDS may contain several 4/6/8-character Maidenhead locators. */
function vuccGridsOf(rec: RawRecord): string[] {
  const direct = cleanRefs(pick(rec, 'VUCC_GRIDS'), /^[A-R]{2}(?:[0-9]{2}(?:[A-X]{2}(?:[0-9]{2})?)?)?$/);
  const primary = normalizeGrid(str(rec, 'GRIDSQUARE'));
  return [...new Set([...(primary ? [primary] : []), ...direct])];
}

export function normalizeMode(raw?: string | null): string {
  const s = (raw || '').trim().toUpperCase();
  if (!s) return 'UNKNOWN';
  const map: Record<string, string> = {
    PH: 'SSB',
    PHONE: 'SSB',
    USB: 'SSB',
    LSB: 'SSB',
    RY: 'RTTY',
    RTTY: 'RTTY',
    DG: 'DIGITAL',
    DIG: 'DIGITAL',
    CW: 'CW',
    FM: 'FM',
    AM: 'AM',
    FT8: 'FT8',
    FT4: 'FT4',
    MFSK: 'MFSK',
  };
  return map[s] || s;
}

/**
 * Converts a generic field map (lowercase or UPPERCASE keys) into NormalizedQSO.
 * Returns undefined when CALL or QSO_DATE is missing/invalid.
 */
export function normalizeQsoRecord(
  rec: RawRecord,
  index: number,
  opts: { freqUnit?: 'MHz' | 'auto'; preserveCountry?: string; lotwReport?: boolean } = {},
): NormalizedQSO | undefined {
  const call = (str(rec, 'CALL') || str(rec, 'CALLSIGN') || '').toUpperCase().replace(/\s+/g, '');
  const qsoDate = normalizeDateString(str(rec, 'QSO_DATE') || str(rec, 'DATE'));
  if (!call || !qsoDate) return undefined;

  const timeOn = normalizeTimeString(str(rec, 'TIME_ON') || str(rec, 'TIME'));
  let freq = numberOrUndefined(pick(rec, 'FREQ'));
  if (freq !== undefined) {
    if (freq <= 0) freq = undefined;
    else if (opts.freqUnit === 'auto') {
      if (freq > 100_000) freq = freq / 1_000_000;
      else if (freq > 1000) freq = freq / 1000;
    }
  }
  const band = normalizeBand(str(rec, 'BAND')) || freqMHzToBand(freq);

  const dxccRaw = numberOrUndefined(pick(rec, 'DXCC'));
  let dxcc = dxccRaw && dxccRaw > 0 ? Math.round(dxccRaw) : undefined;
  let countryResolved = resolveCountry(opts.preserveCountry || str(rec, 'COUNTRY'));

  // Fill gaps from DXCC id or callsign prefix so logs that omit COUNTRY still
  // show the right region instead of a generic "faraway place".
  if (dxcc !== undefined && !countryResolved) {
    const byCode = dxccEntity(dxcc);
    if (byCode) countryResolved = resolveCountry(byCode.en);
  }
  if (!countryResolved) {
    const inferred = inferDxccFromCall(call);
    if (inferred) {
      countryResolved = resolveCountry(inferred.en);
      if (dxcc === undefined) dxcc = inferred.code;
    }
  }
  if (dxcc === undefined && countryResolved) {
    const named = dxccEntityByName(countryResolved.en);
    if (named) dxcc = named.code;
  }

  let distanceKm = numberOrUndefined(pick(rec, 'DISTANCE'));
  if (distanceKm !== undefined) {
    if (distanceKm <= 0) distanceKm = undefined;
    else {
      const unit = (str(rec, 'DISTANCE_UNIT') || '').toLowerCase();
      if (unit.startsWith('mi')) distanceKm *= 1.609344;
    }
  }

  const lat = numberOrUndefined(pick(rec, 'LAT'));
  const lon = numberOrUndefined(pick(rec, 'LON'));
  const myLat = numberOrUndefined(pick(rec, 'MY_LAT'));
  const myLon = numberOrUndefined(pick(rec, 'MY_LON'));
  const cqRaw = numberOrUndefined(pick(rec, 'CQZ'));
  const ituRaw = numberOrUndefined(pick(rec, 'ITUZ'));

  const propMode = str(rec, 'PROP_MODE')?.toUpperCase();
  const satName = str(rec, 'SAT_NAME');
  const potaRefs = potaRefsOf(rec, 'POTA_REF', 'SIG', 'SIG_INFO');
  const myPotaRefs = potaRefsOf(rec, 'MY_POTA_REF', 'MY_SIG', 'MY_SIG_INFO');
  const vuccGrids = vuccGridsOf(rec);

  // Logs frequently omit CQZ / ITUZ even when the DXCC entity sits inside a
  // single zone; only fill those unambiguous entities.
  let cqZone = cqRaw && cqRaw > 0 && cqRaw <= 40 ? Math.round(cqRaw) : undefined;
  let ituZone = ituRaw && ituRaw > 0 && ituRaw <= 90 ? Math.round(ituRaw) : undefined;
  if (dxcc !== undefined && (!cqZone || !ituZone)) {
    const defaults = dxccZoneDefaults(dxcc);
    if (!cqZone) cqZone = defaults?.cq;
    if (!ituZone) ituZone = defaults?.itu;
  }

  // LoTW's own report (lotwreport.adi) has no LOTW_QSL_RCVD field: it puts the
  // LoTW confirmation in QSL_RCVD and reports neither paper cards nor eQSL.
  // Treat that QSL_RCVD as LoTW, otherwise every LoTW-pulled log shows 0%.
  let lotwRcvd = boolOrUndefined(rec, 'LOTW_QSL_RCVD');
  let eqslRcvd = boolOrUndefined(rec, 'EQSL_QSL_RCVD');
  let qslRcvd = boolOrUndefined(rec, 'QSL_RCVD');
  if (opts.lotwReport && lotwRcvd === undefined && qslRcvd !== undefined) {
    lotwRcvd = qslRcvd;
    qslRcvd = undefined;
    eqslRcvd = undefined;
  }

  return {
    id: `${qsoDate}-${timeOn}-${call}-${index}`,
    call,
    qsoDate,
    timeOn,
    band,
    freq,
    mode: normalizeMode(str(rec, 'MODE')),
    submode: str(rec, 'SUBMODE')?.toUpperCase(),
    propMode,
    satName,
    contestId: normalizeContestId(str(rec, 'CONTEST_ID')),
    gridsquare: normalizeGrid(str(rec, 'GRIDSQUARE')),
    vuccGrids: vuccGrids.length ? vuccGrids : undefined,
    myGridsquare: normalizeGrid(str(rec, 'MY_GRIDSQUARE')),
    dxcc,
    country: countryResolved?.en,
    lat: lat !== undefined && lat >= -90 && lat <= 90 ? lat : undefined,
    lon: lon !== undefined && lon >= -180 && lon <= 180 ? lon : undefined,
    myLat: myLat !== undefined && myLat >= -90 && myLat <= 90 ? myLat : undefined,
    myLon: myLon !== undefined && myLon >= -180 && myLon <= 180 ? myLon : undefined,
    distanceKm,
    operator: str(rec, 'OPERATOR')?.toUpperCase().replace(/\s+/g, ''),
    stationCallsign:
      (str(rec, 'STATION_CALLSIGN') || str(rec, 'MY_CALL') || '').toUpperCase().replace(/\s+/g, '') || undefined,
    myCity: str(rec, 'MY_CITY'),
    myCountry: str(rec, 'MY_COUNTRY'),
    cqZone,
    ituZone,
    state: str(rec, 'STATE')?.toUpperCase(),
    iota: cleanRef(pick(rec, 'IOTA'), IOTA_RE),
    potaRef: potaRefs[0],
    potaRefs: potaRefs.length ? potaRefs : undefined,
    myPotaRef: myPotaRefs[0],
    myPotaRefs: myPotaRefs.length ? myPotaRefs : undefined,
    qsl: {
      lotwRcvd,
      eqslRcvd,
      qslRcvd,
    },
  };
}

export interface ParseOptions {
  filename?: string;
}

/** ADI parser backed by adif-parser-ts. */
export function parseAdi(text: string): ParsedLog {
  const clean = text.replace(/^\uFEFF/, '');
  let records: RawRecord[];
  try {
    const parsed = AdifParser.parseAdi(clean) as { records?: RawRecord[] };
    records = parsed.records || [];
  } catch (err) {
    const detail = err instanceof Error ? err.message.slice(0, 180) : String(err).slice(0, 180);
    throw new LogParseError('adiParse', { detail }, detail);
  }
  if (!records.length) throw new LogParseError('adiEmpty');

  // LoTW's own download is identified by PROGRAMID=LoTW or its APP_LOTW_* fields.
  const lotwReport =
    /<PROGRAMID:\d+>LoTW\b/i.test(clean) || records.some((r) => pick(r, 'APP_LOTW_OWNCALL') !== undefined);

  const qsos: NormalizedQSO[] = [];
  records.forEach((rec, index) => {
    const qso = normalizeQsoRecord(rec, index, { lotwReport });
    if (qso) qsos.push(qso);
  });
  if (!qsos.length) throw new LogParseError('adiEmpty');
  return { qsos, format: 'adi', warnings: [] };
}

/** ADX (XML ADIF) parser. Keeps the XML path tolerant of `<CALL:6>`-style tags. */
export function parseAdx(text: string): ParsedLog {
  const clean = text.replace(/^\uFEFF/, '').trim();
  const records: RawRecord[] = [];

  // Make `<TAG:len>` XML-friendly. Namespace-looking colons make strict XML parsers unhappy.
  const xmlSafe = clean
    .replace(/<([A-Za-z_][\w.-]*):\d+(?::[A-Za-z])?(\s[^>]*)?>/g, '<$1$2>')
    .replace(/<\/([A-Za-z_][\w.-]*):\d+(?::[A-Za-z])?\s*>/g, '</$1>')
    .replace(/<\?xml[^>]*\?>/i, '');

  try {
    const doc = new DOMParser().parseFromString(xmlSafe, 'application/xml');
    if (!doc.getElementsByTagName('parsererror').length) {
      let nodes = Array.from(doc.getElementsByTagName('RECORD'));
      if (!nodes.length) nodes = Array.from(doc.getElementsByTagName('record'));
      if (!nodes.length) nodes = Array.from(doc.getElementsByTagName('QSO'));
      if (!nodes.length) {
        const recParent = Array.from(doc.getElementsByTagName('RECORDS'))[0];
        if (recParent) nodes = Array.from(recParent.children);
      }
      for (const node of nodes) {
        const rec: RawRecord = {};
        for (const child of Array.from(node.children)) {
          const tag = (child.tagName || child.localName || '').toUpperCase().split(':').pop() || '';
          if (!tag) continue;
          rec[tag] = (child.textContent || '').trim();
        }
        // ADX 1.0 occasionally uses FIELDID / FIELDNAME children.
        const fid = node.getElementsByTagName('FIELDID')[0]?.textContent;
        const fval = node.getElementsByTagName('FIELDNAME')[0]?.textContent;
        if (fid && fval) rec[fid.toUpperCase()] = fval;
        if (Object.keys(rec).length) records.push(rec);
      }
    }
  } catch {
    // regex fallback below
  }

  if (!records.length) {
    const blocks = clean.match(/<(?:\w+:)?RECORD\b[\s\S]*?<\/(?:\w+:)?RECORD\s*>/gi) || [];
    for (const block of blocks) {
      const rec: RawRecord = {};
      const fields = block.match(/<([A-Za-z_][\w.-]*)(?::\d+(?::[A-Za-z])?)?\s*>([\s\S]*?)<\/\1(?::\d+(?::[A-Za-z])?)?\s*>/g) || [];
      for (const f of fields) {
        const m = f.match(/^<([A-Za-z_][\w.-]*)(?::\d+(?::[A-Za-z])?)?\s*>([\s\S]*?)<\/\1/i);
        if (m) rec[m[1].toUpperCase()] = m[2].trim();
      }
      if (Object.keys(rec).length) records.push(rec);
    }
  }

  const qsos: NormalizedQSO[] = [];
  records.forEach((rec, i) => {
    const q = normalizeQsoRecord(rec, i);
    if (q) qsos.push(q);
  });
  if (!qsos.length) throw new LogParseError('adxParse');
  return { qsos, format: 'adx', warnings: [] };
}

export interface CabrilloTemplate {
  key: string;
  label: string;
  /** Zero-based index of the worked call in the whitespace-tokenised QSO payload. */
  workedCall: number | 'beforeRst';
  pattern: RegExp;
}

/**
 * Cabrillo is not self-describing: the meaning of exchange columns depends on
 * the contest. This is the minimum template table required by the product:
 * CQ WW, CQ WPX, IARU HF and ARRL Field Day. Unrecognised contests fall back to
 * the four universally parseable fields and a visible data-loss notice.
 */
export const CABRILLO_TEMPLATES: CabrilloTemplate[] = [
  { key: 'CQWW', label: 'CQ WW', workedCall: 7, pattern: /(CQ[-_\s]?WW)/i },
  { key: 'CQWPX', label: 'CQ WPX', workedCall: 7, pattern: /(CQ[-_\s]?WPX)/i },
  { key: 'IARUHF', label: 'IARU HF', workedCall: 7, pattern: /(IARU[-_\s]?HF)/i },
  { key: 'ARRLFD', label: 'ARRL Field Day', workedCall: 'beforeRst', pattern: /(ARRL[-_\s]?(FD|FIELD)|FIELD[-_\s]?DAY)/i },
];

function cabrilloFrequencyToMHz(token: string): number | undefined {
  const t = token.trim().toUpperCase();
  if (!t) return undefined;
  if (/^\d+(\.\d+)?G$/.test(t)) return parseFloat(t) * 1000;
  if (/^\d+(\.\d+)?M$/.test(t)) return parseFloat(t);
  if (/^\d+(\.\d+)?K$/.test(t)) return parseFloat(t) / 1000;
  const n = parseFloat(t);
  if (!Number.isFinite(n) || n <= 0) return undefined;
  // Cabrillo frequencies are kHz (14000, 7005) or band-edge MHz (144, 432, 50, 1240).
  // Values >= 1800 are treated as kHz; below that they are already MHz.
  return n >= 1800 ? n / 1000 : n;
}

function findWorkedCall(tokens: string[], template: CabrilloTemplate, myCall?: string): string | undefined {
  const callOk = (s: string) => /^[A-Z0-9]{1,3}[0-9][A-Z0-9/]{1,8}$/i.test(s) && s.toUpperCase() !== myCall;
  if (typeof template.workedCall === 'number' && callOk(tokens[template.workedCall] || '')) {
    return tokens[template.workedCall].toUpperCase();
  }
  // Heuristic for multi-token exchanges (ARRL Field Day: "2A EMA"): the worked
  // call sits immediately before the worked RST token after the first exchange.
  for (let j = 6; j < tokens.length - 1; j++) {
    if (/^[1-5][1-9][1-9]?$/.test(tokens[j + 1] || '') && callOk(tokens[j] || '')) {
      return tokens[j].toUpperCase();
    }
  }
  if (callOk(tokens[7] || '')) return tokens[7].toUpperCase();
  return undefined;
}

/** Cabrillo parser with contest templates + graceful degradation. */
export function parseCabrillo(text: string, opts: ParseOptions = {}): ParsedLog {
  const clean = text.replace(/^\uFEFF/, '');
  const lines = clean.split(/\r?\n/);
  const notices: ParseNotice[] = [];
  let stationCall: string | undefined;
  let contestName = '';
  let badLines = 0;

  for (const line of lines) {
    const m = line.match(/^([A-Z-]+):\s*(.*)$/i);
    if (!m) continue;
    const tag = m[1].toUpperCase();
    if (tag === 'CALLSIGN' && !stationCall) stationCall = m[2].trim().split(/\s+/)[0]?.toUpperCase();
    if (tag === 'CONTEST' && !contestName) contestName = m[2].trim();
  }
  if (!stationCall) {
    const fn = (opts.filename || '').replace(/^.*[\\/]/, '');
    const guess = fn.match(/([A-Z0-9]{1,3}[0-9][A-Z0-9]{1,5})/i);
    if (guess) stationCall = guess[1].toUpperCase();
  }

  const template = CABRILLO_TEMPLATES.find((tpl) => tpl.pattern.test(contestName));
  const recognised = Boolean(template);
  const fallbackTemplate: CabrilloTemplate = {
    key: 'GENERIC',
    label: contestName || 'Cabrillo',
    workedCall: 'beforeRst',
    pattern: /$^/,
  };
  const activeTemplate = template || fallbackTemplate;

  notices.push({
    key: recognised ? 'errors.cabrilloKnown' : 'errors.cabrilloUnknown',
    params: { contest: contestName || '—' },
  });

  const qsos: NormalizedQSO[] = [];
  lines.forEach((line, lineIndex) => {
    if (!/^QSO:\s*/i.test(line)) return;
    try {
      const tokens = line.replace(/^QSO:\s*/i, '').trim().split(/\s+/);
      if (tokens.length < 8) {
        badLines++;
        return;
      }
      const freqMHz = cabrilloFrequencyToMHz(tokens[0]);
      const rawMode = tokens[1];
      const date = normalizeDateString(tokens[2]);
      const time = normalizeTimeString(tokens[3]);
      const myCall = tokens[4]?.toUpperCase();
      if (!date || !rawMode || !tokens.length) {
        badLines++;
        return;
      }
      const workedCall = findWorkedCall(tokens, activeTemplate, myCall || stationCall);
      if (!workedCall) {
        badLines++;
        return;
      }
      const mode = normalizeMode(rawMode);
      const band = freqMHzToBand(freqMHz);
      const q: NormalizedQSO = {
        id: `cbr-${lineIndex}-${date}-${time}-${workedCall}`,
        call: workedCall,
        qsoDate: date,
        timeOn: time,
        band,
        freq: freqMHz,
        mode,
        contestId: normalizeContestId(contestName),
        operator: myCall || stationCall,
        stationCallsign: myCall || stationCall,
      };
      qsos.push(q);
    } catch {
      badLines++;
    }
  });

  if (!qsos.length) throw new LogParseError('cabrilloEmpty');
  if (badLines > 0) notices.push({ key: 'errors.cabrilloBadLine', params: { line: badLines } });

  return {
    qsos,
    format: 'cabrillo',
    warnings: badLines ? [`${badLines} Cabrillo line(s) skipped`] : [],
    notices,
    meta: { callsign: stationCall, contest: contestName, contestRecognised: recognised },
  };
}

/** Format sniffer: extension first, content second. */
export function detectFormat(filename: string, text: string): 'adi' | 'adx' | 'cabrillo' | 'csv' | 'unknown' {
  const ext = (filename.split('.').pop() || '').toLowerCase();
  const head = text.replace(/^\uFEFF/, '').trimStart().slice(0, 1200);
  const lower = head.toLowerCase();

  if (ext === 'adx') return 'adx';
  if (ext === 'adi' || ext === 'adif') return 'adi';
  if (ext === 'cbr' || ext === 'log' || ext === 'cab') return 'cabrillo';
  if (ext === 'csv' || ext === 'tsv' || ext === 'txt') {
    if (lower.startsWith('<adx') || lower.startsWith('<?xml')) return 'adx';
    if (/<eoh>|<eor>/i.test(lower) && /<call:/i.test(lower)) return 'adi';
    if (/^\s*(start-of-log|qso:)/im.test(head)) return 'cabrillo';
    // Tab/semicolon/comma delimited data is CSV unless it is clearly ADI.
    return 'csv';
  }

  // Content sniffing fallback
  if (lower.startsWith('<adx') || (lower.startsWith('<?xml') && /<adx|<record/i.test(lower))) return 'adx';
  if (/<eoh>|<eor>/i.test(head) || /<call:\d+>/i.test(head)) return 'adi';
  if (/^\s*(start-of-log|qso:)/im.test(head)) return 'cabrillo';
  if (/^[^\n]+[,\t;][^\n]*\n/.test(head)) return 'csv';
  return 'unknown';
}
