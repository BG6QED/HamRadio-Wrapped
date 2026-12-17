import raw from '../data/dxcc.json';

/**
 * DXCC entity + callsign-prefix reference used as a fallback when a log has no
 * COUNTRY / DXCC fields. Entity names and entity codes come from the ARRL DXCC
 * list (k0swe/dxcc-json), plus a small Chinese display-name table.
 *
 * Prefixes are grouped by first character and sorted longest-first so that
 * specific allocations (VK9X, KH6, VP2E …) win over their parent (VK, K, VP).
 */
interface DxccData {
  entities: Record<string, [string, string]>;
  prefixes: Record<string, number>;
  /** [CQ zone, ITU zone] when the entity has exactly one of each; 0 means several. */
  zoneDefaults?: Record<string, [number, number]>;
}

const DATA = raw as unknown as DxccData;

const PREFIX_GROUPS = new Map<string, Array<{ prefix: string; code: number }>>();
for (const [prefix, code] of Object.entries(DATA.prefixes)) {
  const first = prefix[0];
  const list = PREFIX_GROUPS.get(first) ?? [];
  list.push({ prefix, code });
  PREFIX_GROUPS.set(first, list);
}
for (const list of PREFIX_GROUPS.values()) list.sort((a, b) => b.prefix.length - a.prefix.length);

function normName(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const BY_NAME = new Map<string, { code: number; en: string; zh: string }>();
for (const [id, [en, zh]] of Object.entries(DATA.entities)) {
  const key = normName(en);
  if (!key) continue;
  const entry = { code: Number(id), en, zh };
  BY_NAME.set(key, entry);
  // Convenience aliases for names that appear in ADIF exporters.
  if (en === 'Germany') {
    BY_NAME.set('fed rep of germany', entry);
    BY_NAME.set('federal republic of germany', entry);
  }
  if (en === 'United States of America') BY_NAME.set('united states', entry);
  if (en === 'Taiwan') BY_NAME.set('taiwan china', entry);
  if (en === 'Hong Kong') BY_NAME.set('hong kong china', entry);
  if (en === 'Macao') BY_NAME.set('macao china', entry);
  if (en === 'Viet Nam') BY_NAME.set('vietnam', entry);
}

export interface DxccEntity {
  code: number;
  en: string;
  zh: string;
}

/** Single-zone fallback for entities that sit wholly inside one CQ / ITU zone. */
export function dxccZoneDefaults(code: number | undefined): { cq?: number; itu?: number } | undefined {
  if (code === undefined) return undefined;
  const pair = DATA.zoneDefaults?.[String(code)];
  if (!pair) return undefined;
  return { cq: pair[0] || undefined, itu: pair[1] || undefined };
}

export function dxccEntity(code: number | undefined): DxccEntity | undefined {
  if (code === undefined) return undefined;
  const raw = DATA.entities[String(code)];
  return raw ? { code, en: raw[0], zh: raw[1] } : undefined;
}

/** Finds a DXCC entity by its English display name (tolerant of punctuation). */
export function dxccEntityByName(name: string | undefined | null): DxccEntity | undefined {
  if (!name) return undefined;
  const key = normName(name);
  if (!key) return undefined;
  return BY_NAME.get(key);
}


// Slash suffixes that do not identify the station's location.
const PORTABLE_SUFFIX = new Set([
  'P', 'M', 'MM', 'AM', 'QRP', 'A', 'T', 'R', 'J', 'LH', 'AG', 'AE',
  '0', '1', '2', '3', '4', '5', '6', '7', '8', '9',
]);

function russiaCode(seg: string): number | undefined {
  if (/^R[A-Z]/.test(seg)) {
    if (seg.startsWith('RA2')) return 126; // Kaliningrad
    const digit = seg[2];
    if (digit === '0' || digit === '8' || digit === '9') return 15; // Asiatic Russia
    if ('1234567'.includes(digit)) return 54; // European Russia
    return undefined;
  }
  if (/^U[A-I]/.test(seg)) {
    if (seg.startsWith('UA2')) return 126;
    const digit = seg[2];
    if (digit === '0' || digit === '8' || digit === '9') return 15;
    if ('1234567'.includes(digit)) return 54;
  }
  return undefined;
}

function matchSegment(seg: string): { code: number; len: number } | undefined {
  const ru = russiaCode(seg);
  if (ru !== undefined) return { code: ru, len: 2 };
  const list = PREFIX_GROUPS.get(seg[0]);
  if (!list) return undefined;
  for (const { prefix, code } of list) {
    if (seg.startsWith(prefix)) return { code, len: prefix.length };
  }
  return undefined;
}

/**
 * Infers the DXCC entity from a callsign prefix. Handles portable calls such as
 * `VK3XYZ/P` or `W1ABC/VP2E` by picking the segment with the most specific
 * prefix match.
 */
export function inferDxccFromCall(call: string | undefined | null): DxccEntity | undefined {
  if (!call) return undefined;
  const clean = call.toUpperCase().replace(/[^A-Z0-9/]/g, '');
  const segments = clean.split('/').filter(Boolean);
  if (!segments.length) return undefined;
  const candidates = segments.length > 1 ? segments.filter((s) => !PORTABLE_SUFFIX.has(s)) : segments;
  const haystack = candidates.length ? candidates : segments;
  let best: { code: number; len: number } | undefined;
  for (const seg of haystack) {
    const hit = matchSegment(seg);
    if (!hit) continue;
    if (!best || hit.len > best.len) best = hit;
  }
  return best ? dxccEntity(best.code) : undefined;
}
