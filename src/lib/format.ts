import { tr } from './i18n';
import { localizePlace } from './countries';
import type { Lang, WrappedData, WrappedWindow } from '../types';

const numberCache = new Map<string, Intl.NumberFormat>();
const dateCache = new Map<string, Intl.DateTimeFormat>();

function nf(lang: Lang, opts: Intl.NumberFormatOptions = {}): Intl.NumberFormat {
  const key = lang + JSON.stringify(opts);
  let f = numberCache.get(key);
  if (!f) {
    f = new Intl.NumberFormat(lang, opts);
    numberCache.set(key, f);
  }
  return f;
}

function df(lang: Lang, opts: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = lang + JSON.stringify(opts);
  let f = dateCache.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat(lang, { timeZone: 'UTC', ...opts });
    dateCache.set(key, f);
  }
  return f;
}

export function formatInt(lang: Lang, value: number): string {
  return nf(lang).format(Math.round(value));
}

/**
 * Percentage value as text: whole numbers for anything >= 1%, and up to two
 * *significant* decimals for tiny shares so a rare mode never reads "0%".
 * e.g. 1171/2001 → "59", 6/563 → "1", 1/563 → "0.18", 0.004% → "<0.01".
 */
export function percentNumber(part: number, total: number): string {
  return percentValueText(total > 0 ? (part / total) * 100 : 0);
}

/** Same rule as percentNumber, with the `%` suffix. */
export function formatPercent(part: number, total: number): string {
  return `${percentNumber(part, total)}%`;
}

/** Format an already-scaled percentage value (e.g. 98.91 from logHealth). */
export function formatPercentValue(value: number): string {
  return `${percentValueText(value)}%`;
}

function percentValueText(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0';
  if (value >= 1) return String(Math.round(value));
  if (value < 0.005) return '<0.01';
  return value.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
}

export function isoToMs(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, (m || 1) - 1, d || 1);
}

export function msToIso(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** QSO date + HHMMSS UTC → epoch milliseconds. */
export function qsoTimestamp(q: { qsoDate: string; timeOn?: string }): number {
  const [y, m, d] = q.qsoDate.split('-').map(Number);
  const t = (q.timeOn || '000000').padStart(6, '0');
  return Date.UTC(y, (m || 1) - 1, d || 1, Number(t.slice(0, 2)) || 0, Number(t.slice(2, 4)) || 0, Number(t.slice(4, 6)) || 0);
}

export function formatDate(
  iso: string,
  lang: Lang,
  style: 'long' | 'monthDay' | 'month' | 'monthShort' | 'weekday' | 'compact' | 'yearMonth' = 'monthDay',
): string {
  const date = new Date(isoToMs(iso));
  switch (style) {
    case 'long':
      return df(lang, { year: 'numeric', month: 'long', day: 'numeric' }).format(date);
    case 'month':
      return df(lang, { month: 'long' }).format(date);
    case 'monthShort':
      return df(lang, { month: 'short' }).format(date);
    case 'weekday':
      return df(lang, { weekday: 'short', month: 'short', day: 'numeric' }).format(date);
    case 'compact':
      // Always name the month and the day: a bare 03/28 is ambiguous about
      // which number is the month and which is the day.
      return lang === 'en'
        ? df(lang, { month: 'short', day: 'numeric' }).format(date)
        : df(lang, { month: 'long', day: 'numeric' }).format(date);
    case 'yearMonth':
      return df(lang, { year: 'numeric', month: 'short' }).format(date);
    case 'monthDay':
    default:
      return df(lang, { month: 'long', day: 'numeric' }).format(date);
  }
}

export function formatMonthName(lang: Lang, monthIndex: number): string {
  return df(lang, { month: 'long' }).format(new Date(Date.UTC(2024, monthIndex, 1)));
}

export function formatMonthShort(lang: Lang, monthIndex: number): string {
  return df(lang, { month: 'short' }).format(new Date(Date.UTC(2024, monthIndex, 1)));
}

export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

/** Distance in the user's unit: kilometres for Chinese/Japanese, miles for en. */
export function distanceParts(km: number, lang: Lang): { value: number; unit: string } {
  if (lang === 'en') {
    return { value: Math.round(km * 0.621371), unit: tr(lang, 'common.miles') };
  }
  return { value: Math.round(km), unit: tr(lang, 'common.km') };
}

export function formatDistance(km: number, lang: Lang): string {
  const { value, unit } = distanceParts(km, lang);
  return lang === 'en' ? `${formatInt(lang, value)} ${unit}` : `${formatInt(lang, value)} ${unit}`;
}

/** Local calendar date for an instant. */
export function localDateIso(ms: number, timeZone?: string): string {
  const f = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const parts = f.formatToParts(new Date(ms));
  const get = (type: string) => parts.find((p) => p.type === type)?.value || '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function localHour(ms: number): number {
  const f = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    hourCycle: 'h23',
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
  const hour = Number(f.format(new Date(ms)));
  return Number.isFinite(hour) ? hour % 24 : 0;
}

export function localOffsetHours(now = new Date()): number {
  return -now.getTimezoneOffset() / 60;
}

export function hourPeriodKey(hour: number): string {
  if (hour === 23 || hour <= 1) return 'deepNight';
  if (hour <= 5) return 'earlyMorning';
  if (hour <= 8) return 'morning';
  if (hour <= 11) return 'forenoon';
  if (hour === 12) return 'noon';
  if (hour <= 17) return 'afternoon';
  if (hour <= 19) return 'evening';
  return 'night';
}

/** Translates a wrapped window into a natural-language period phrase. */
export function formatPeriod(window: WrappedWindow, lang: Lang): string {
  if (window.kind === 'year' && window.year) {
    return lang === 'en' ? `In ${window.year}` : `${window.year} 年`;
  }
  const a = formatDate(window.startDate, lang, 'monthDay');
  const b = formatDate(new Date(window.endMs - 1).toISOString().slice(0, 10), lang, 'monthDay');
  // endDate is stored inclusive (last covered day) for display.
  const end = formatDate(window.endDate, lang, 'monthDay');
  if (lang === 'en') return `From ${a} to ${end || b}`;
  if (lang === 'ja') return `${a} 〜 ${end || b}`;
  return `${a} 至 ${end || b}`;
}

export function periodLabel(window: WrappedWindow, lang: Lang): string {
  if (window.kind === 'year' && window.year) return String(window.year);
  const end = formatDate(window.endDate, lang, 'compact');
  const start = formatDate(window.startDate, lang, 'compact');
  return `${start} – ${end}`;
}

/** Builds the pre-filled HamMoe / Mastodon Web Intent text (text only). */
export function buildShareText(data: WrappedData, lang: Lang): string {
  const total = formatInt(lang, data.totalQso);
  const friends = formatInt(lang, data.uniqueCalls);
  const dxccPart = data.dxccCount > 0 ? tr(lang, 'share.dxccPart', { count: formatInt(lang, data.dxccCount) }) : '';
  let farthest = '';
  if (data.farthest) {
    const country = localizePlace(data.farthest.country, data.farthest.call, lang) || tr(lang, 'common.unknownPlace');
    farthest = tr(lang, 'share.farthestPart', {
      distance: formatDistance(data.farthest.distanceKm, lang),
      country,
    });
  }
  if (data.window.kind === 'year' && data.window.year) {
    return tr(lang, data.dxccCount > 0 ? 'share.textYear' : 'share.textYearNoDxcc', {
      year: data.window.year,
      total,
      friends,
      dxcc: dxccPart,
      farthest,
    });
  }
  return tr(lang, 'share.textCustom', {
    label: periodLabel(data.window, lang),
    total,
    friends,
    dxcc: dxccPart,
    farthest,
  });
}

export function slugCall(call?: string): string {
  const cleaned = (call || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return cleaned || 'HAM-WRAPPED';
}

export function sanitizeFilename(input: string): string {
  return input.replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, '_');
}

/** Parse flexible date strings from CSV/Cabrillo-ish inputs into YYYY-MM-DD. */
export function normalizeDateString(input: unknown): string | undefined {
  if (input == null) return undefined;
  const s = String(input).trim();
  if (!s) return undefined;
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) {
    const [, y, mo, d] = m;
    const date = new Date(Date.UTC(Number(y), Number(mo) - 1, Number(d)));
    if (!Number.isNaN(date.getTime()) && date.getUTCMonth() === Number(mo) - 1) return date.toISOString().slice(0, 10);
  }
  m = s.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (m) {
    const [, y, mo, d] = m;
    const date = new Date(Date.UTC(Number(y), Number(mo) - 1, Number(d)));
    if (!Number.isNaN(date.getTime()) && date.getUTCMonth() === Number(mo) - 1) return date.toISOString().slice(0, 10);
  }
  // Try common locale formats with Date.parse (e.g. "May 3, 2023", "3 May 2023").
  const parsed = Date.parse(s);
  if (!Number.isNaN(parsed)) return new Date(parsed).toISOString().slice(0, 10);
  return undefined;
}

/** Normalise time strings (HHMM, HHMMSS, HH:MM[:SS]) to HHMMSS. */
export function normalizeTimeString(input: unknown): string {
  if (input == null) return '000000';
  const s = String(input).trim();
  const colon = s.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (colon) {
    return `${colon[1].padStart(2, '0')}${colon[2].padStart(2, '0')}${(colon[3] || '00').padStart(2, '0')}`;
  }
  const digits = s.replace(/\D/g, '');
  if (digits.length >= 6) return digits.slice(0, 6);
  if (digits.length >= 4) return `${digits.slice(0, 2)}${digits.slice(2, 4)}00`;
  if (digits.length === 3) return `0${digits}00`.slice(0, 6);
  return '000000';
}

export function parseBoolean(value: unknown): boolean {
  if (typeof value === 'boolean') return value;
  if (!value) return false;
  return /^(y|yes|true|1)$/i.test(String(value).trim());
}
