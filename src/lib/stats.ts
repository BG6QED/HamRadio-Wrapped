import type {
  ContactProfile,
  FarthestContact,
  GeoPoint,
  HeatmapData,
  NormalizedQSO,
  RarePropContact,
  RarePropKind,
  Reunion,
  SatelliteStat,
  SpecialMoment,
  TasteTrait,
  TzMode,
  WrappedData,
  YearlyStat,
  WrappedWindow,
} from '../types';
import { bandSortValue, normalizeBand } from './band';
import {
  isoToMs,
  localDateIso,
  localHour,
  localOffsetHours,
  msToIso,
  qsoTimestamp,
} from './format';
import { gridToLatLon, haversineKm } from './geo';
import { normalizeSatelliteName } from './satellites';
import { normalizeContestId } from './contests';
import { computeHonors, mergeAwardsWithYear, vuccGrid } from './honors';
import { computeRarePrefixes } from './rarePrefixes';
import { parsePropModes } from './propModes';

const DAY_MS = 86_400_000; // shared by heatmap bucketing and streaks
const SPECIAL_MD = ['01-01', '02-14', '05-01', '05-05', '10-01', '12-24', '12-25', '12-31'];

export interface WrappedComputeOptions {
  tzMode: TzMode;
  /** Bucket dates (and therefore year boundaries) in local time. Used near UTC±12. */
  localYearBucket?: boolean;
}

export function makeYearWindow(year: number): WrappedWindow {
  return {
    kind: 'year',
    year,
    anchorYear: year,
    startMs: Date.UTC(year, 0, 1),
    endMs: Date.UTC(year + 1, 0, 1),
    startDate: `${year}-01-01`,
    endDate: `${year}-12-31`,
    label: String(year),
  };
}

export function makeCustomWindow(startDate: string, endDate: string): WrappedWindow {
  const start = isoToMs(startDate);
  const endExclusive = isoToMs(endDate) + DAY_MS;
  const anchorYear = Number(endDate.slice(0, 4));
  return {
    kind: 'custom',
    anchorYear,
    startMs: start,
    endMs: endExclusive,
    startDate,
    endDate,
    label: `${startDate} — ${endDate}`,
  };
}

/** Calendar date used for bucketing under the current timezone policy. */
export function qsoCalendarDate(q: NormalizedQSO, opts: WrappedComputeOptions): string {
  if (opts.tzMode === 'local' && opts.localYearBucket) {
    return localDateIso(qsoTimestamp(q));
  }
  return q.qsoDate;
}

export function filterQsosInWindow(
  allQsos: NormalizedQSO[],
  window: WrappedWindow,
  opts: WrappedComputeOptions,
): NormalizedQSO[] {
  return allQsos.filter((q) => {
    const d = qsoCalendarDate(q, opts);
    return d >= window.startDate && d <= window.endDate;
  });
}

/** All years present in a log, newest first. */
export function getLogYears(qsos: NormalizedQSO[], opts: WrappedComputeOptions): number[] {
  const years = new Set<number>();
  for (const q of qsos) {
    const d = qsoCalendarDate(q, opts);
    const y = Number(d.slice(0, 4));
    if (Number.isFinite(y) && y > 1900) years.add(y);
  }
  return [...years].sort((a, b) => b - a);
}

/**
 * Default year rule (client `new Date()`, no server dependency):
 *   March–October  → current year (UI also offers a hint to switch to last year)
 *   November–February → current year in Nov/Dec, previous year in Jan/Feb
 */
export function defaultYearTarget(now = new Date()): { year: number; suggestPrevious: boolean } {
  const month = now.getMonth() + 1;
  const year = now.getFullYear();
  if (month <= 2) return { year: year - 1, suggestPrevious: false };
  if (month >= 11) return { year, suggestPrevious: false };
  return { year, suggestPrevious: true };
}

/**
 * Selection rule: follow `defaultYearTarget`, then fall back to the newest year
 * in the log not after the target (so a log ending in 2024 opened in Dec 2026
 * lands on 2024). If the target is present it is always chosen.
 */
export function chooseDefaultYear(years: number[]): number | null {
  if (!years.length) return null;
  const target = defaultYearTarget().year;
  if (years.includes(target)) return target;
  const before = years.filter((y) => y <= target);
  return before.length ? Math.max(...before) : Math.max(...years);
}

/** True when the UI should show the "you can also switch to last year" hint. */
export function shouldSuggestPreviousYear(
  years: number[],
  selectedYear: number | null,
  now = new Date(),
): boolean {
  const { year, suggestPrevious } = defaultYearTarget(now);
  return suggestPrevious && selectedYear === year && years.includes(year - 1);
}

/** The busiest 7-day span of a year, used for the “an expedition” quick window. */
export function findDensestWindow(qsos: NormalizedQSO[], days = 7, year?: number): { start: string; end: string } | null {
  const dates = new Map<string, number>();
  for (const q of qsos) {
    if (year && Number(q.qsoDate.slice(0, 4)) !== year) continue;
    dates.set(q.qsoDate, (dates.get(q.qsoDate) || 0) + 1);
  }
  if (!dates.size) return null;
  const sorted = [...dates.keys()].sort();
  let bestStart = sorted[0];
  let bestCount = -1;
  for (const start of sorted) {
    const s = isoToMs(start);
    let count = 0;
    for (const [d, c] of dates) {
      const t = isoToMs(d);
      if (t >= s && t < s + days * DAY_MS) count += c;
    }
    if (count > bestCount) {
      bestCount = count;
      bestStart = start;
    }
  }
  return { start: bestStart, end: msToIso(isoToMs(bestStart) + (days - 1) * DAY_MS) };
}

/** Builds the Monday-first calendar heatmap grid covering [start, end]. */
export function buildHeatmap(counts: Map<string, number>, startDate: string, endDate: string): HeatmapData {
  const startMs = isoToMs(startDate);
  const endMs = isoToMs(endDate);
  const startMondayOffset = (new Date(startMs).getUTCDay() + 6) % 7; // Mon=0 … Sun=6
  const weekZeroMs = startMs - startMondayOffset * DAY_MS;
  const cells = [];
  const monthLabels: Array<{ month: number; week: number }> = [];
  let lastLabelMonth = -1;
  let maxWeek = 0;

  for (let ms = startMs, guard = 0; ms <= endMs && guard < 800; ms += DAY_MS, guard++) {
    const date = msToIso(ms);
    const d = new Date(ms);
    const weekday = (d.getUTCDay() + 6) % 7;
    const week = Math.floor((ms - weekZeroMs) / (7 * DAY_MS));
    const month = d.getUTCMonth();
    maxWeek = Math.max(maxWeek, week);
    cells.push({ date, count: counts.get(date) || 0, week, weekday, month });
    if (month !== lastLabelMonth) {
      monthLabels.push({ month, week });
      lastLabelMonth = month;
    }
  }
  return {
    cells,
    weekCount: maxWeek + 1,
    monthLabels,
    startDate,
    endDate,
  };
}

interface QsoInfo {
  q: NormalizedQSO;
  ts: number;
  date: string;
  hour: number;
  dxPoint?: GeoPoint;
  myPoint?: GeoPoint;
  distanceKm?: number;
}

function buildProfile(call: string, infos: QsoInfo[]): ContactProfile {
  infos.sort((a, b) => a.ts - b.ts);
  const months = new Set<number>();
  const bands = new Set<string>();
  const modes = new Set<string>();
  const special = new Set<string>();
  const dateCounts: Record<string, number> = {};
  let longestGapDays = 0;
  for (let i = 0; i < infos.length; i++) {
    const info = infos[i];
    const q = info.q;
    months.add(Number(info.date.slice(5, 7)) - 1);
    dateCounts[info.date] = (dateCounts[info.date] || 0) + 1;
    if (q.band) bands.add(q.band);
    const mode = q.submode || q.mode;
    if (mode && mode !== 'UNKNOWN') modes.add(mode);
    if (SPECIAL_MD.includes(info.date.slice(5, 10))) special.add(info.date);
    if (i > 0) {
      const gap = (isoToMs(infos[i].date) - isoToMs(infos[i - 1].date)) / DAY_MS;
      longestGapDays = Math.max(longestGapDays, Math.max(0, Math.round(gap)));
    }
  }
  const first = infos[0];
  const last = infos[infos.length - 1];
  const withCountry = infos.find((i) => i.q.country)?.q;
  return {
    call,
    country: withCountry?.country,
    dxcc: infos.find((i) => i.q.dxcc)?.q.dxcc,
    totalCount: infos.length,
    firstDate: first.date,
    lastDate: last.date,
    monthsActive: [...months].sort((a, b) => a - b),
    bands: [...bands],
    modes: [...modes],
    longestGapDays,
    specialDates: [...special].sort(),
    dateCounts,
  };
}

function mostCommon<T>(values: Array<T | undefined>): T | undefined {
  const counts = new Map<T, number>();
  for (const v of values) {
    if (v === undefined || v === null || (v as unknown) === '') continue;
    counts.set(v, (counts.get(v) || 0) + 1);
  }
  let best: T | undefined;
  let bestCount = 0;
  for (const [v, c] of counts) {
    if (c > bestCount) {
      best = v;
      bestCount = c;
    }
  }
  return best;
}

function specialMomentFor(infos: QsoInfo[]): SpecialMoment | undefined {
  const byDate = new Map<string, { count: number; first: QsoInfo }>();
  for (const info of infos) {
    const md = info.date.slice(5, 10);
    if (!SPECIAL_MD.includes(md)) continue;
    const cur = byDate.get(info.date);
    if (!cur) byDate.set(info.date, { count: 1, first: info });
    else cur.count++;
  }
  let best: { score: number; date: string; count: number; first: QsoInfo; kind: SpecialMoment['kind'] } | undefined;
  for (const [date, { count, first }] of byDate) {
    const md = date.slice(5, 10);
    let kind: SpecialMoment['kind'] = 'holiday';
    let base = 300;
    if (md === '12-31') {
      kind = 'yearEnd';
      base = count >= 10 ? 1000 : 500;
    } else if (md === '01-01') {
      kind = 'newYear';
      base = count >= 10 ? 950 : 480;
    } else if (md === '05-05') {
      kind = 'hamDay';
      base = count >= 5 ? 800 : 470;
    }
    const score = base + count;
    if (!best || score > best.score) best = { score, date, count, first, kind };
  }
  if (!best) return undefined;
  return {
    kind: best.kind,
    date: best.date,
    qsoCount: best.count,
    call: best.first.q.call,
    country: best.first.q.country,
  };
}

/**
 * Pure statistics + relationship engine. It runs in one pass over the window's
 * QSOs and never mutates its input.
 */
export function computeWrapped(
  allQsos: NormalizedQSO[],
  window: WrappedWindow,
  opts: WrappedComputeOptions,
): WrappedData {
  const inWindow = filterQsosInWindow(allQsos, window, opts);
  if (!inWindow.length) throw new Error('computeWrapped requires a non-empty window');

  const useLocalDate = opts.tzMode === 'local' && Boolean(opts.localYearBucket);
  const dateOf = (q: NormalizedQSO) => (useLocalDate ? localDateIso(qsoTimestamp(q)) : q.qsoDate);

  // Every station callsign and operating grid used inside the window. Portable
  // suffixes (BG6QED/QRP) and club prefixes (B0/BG6QED) stay distinct entries,
  // and each callsign keeps the grids it was operated from.
  const stationCallMap = new Map<string, { count: number; grids: Set<string> }>();
  const myGridMap = new Map<string, number>();
  for (const q of inWindow) {
    const call = (q.stationCallsign || q.operator || '').trim().toUpperCase();
    if (call) {
      const entry = stationCallMap.get(call) || { count: 0, grids: new Set<string>() };
      entry.count++;
      if (q.myGridsquare) entry.grids.add(q.myGridsquare);
      stationCallMap.set(call, entry);
    }
    if (q.myGridsquare) myGridMap.set(q.myGridsquare, (myGridMap.get(q.myGridsquare) || 0) + 1);
  }
  const stationCalls: WrappedData['stationCalls'] = [...stationCallMap.entries()]
    .map(([call, v]) => ({ call, count: v.count, grids: [...v.grids].sort() }))
    .sort((a, b) => b.count - a.count || a.call.localeCompare(b.call));
  const myGrids: WrappedData['myGrids'] = [...myGridMap.entries()]
    .map(([grid, count]) => ({ grid, count }))
    .sort((a, b) => b.count - a.count || a.grid.localeCompare(b.grid));
  const stationCall = stationCalls[0]?.call;
  const operator = mostCommon(inWindow.map((q) => q.operator)) || stationCall;
  const myGrid = myGrids[0]?.grid;
  const globalMyPoint: GeoPoint | undefined =
    gridToLatLon(myGrid) ||
    (() => {
      const q = inWindow.find((x) => x.myLat !== undefined && x.myLon !== undefined);
      return q ? { lat: q.myLat as number, lon: q.myLon as number } : undefined;
    })();

  const entityKeyOf = (q: NormalizedQSO): string | undefined =>
    q.dxcc ? `dxcc:${q.dxcc}` : q.country ? `country:${q.country}` : undefined;
  const priorCalls = new Set<string>();
  const priorEntities = new Set<string>();
  for (const q of allQsos) {
    if (dateOf(q) < window.startDate) {
      priorCalls.add(q.call);
      const ek = entityKeyOf(q);
      if (ek) priorEntities.add(ek);
    }
  }

  const infos: QsoInfo[] = [];
  const hours = new Array<number>(24).fill(0);
  const months = new Array<number>(12).fill(0);
  const dayCounts = new Map<string, number>();
  const bandCounts = new Map<string, number>();
  const modeCounts = new Map<string, number>();
  const contacts = new Map<string, QsoInfo[]>();
  const newFriendSet = new Set<string>();
  const countrySet = new Set<string>();
  const dxccSet = new Set<number>();
  const workedGridMap = new Map<string, number>();
  const currentEntitySet = new Set<string>();
  const satGridSet = new Set<string>();
  const satDxccSet = new Set<string>();
  const contestMap = new Map<string, WrappedData['contests'][number]>();
  const bandModeMap = new Map<string, number>();
  const mapAgg = new Map<
    string,
    { country?: string; dxcc?: number; lat: number; lon: number; count: number; calls: Set<string> }
  >();
  let contestQsoCount = 0;

  for (const q of inWindow) {
    const ts = qsoTimestamp(q);
    const date = dateOf(q);
    const dxPoint =
      gridToLatLon(q.gridsquare) ||
      (q.lat !== undefined && q.lon !== undefined ? { lat: q.lat, lon: q.lon } : undefined);
    const myPoint =
      gridToLatLon(q.myGridsquare) ||
      (q.myLat !== undefined && q.myLon !== undefined ? { lat: q.myLat, lon: q.myLon } : undefined) ||
      globalMyPoint;
    let distanceKm: number | undefined;
    if (myPoint && dxPoint) distanceKm = haversineKm(myPoint, dxPoint);
    else if (q.distanceKm && q.distanceKm > 0) distanceKm = q.distanceKm;

    let hour: number;
    if (opts.tzMode === 'local') {
      hour = localHour(ts);
    } else {
      hour = Number((q.timeOn || '000000').slice(0, 2));
      if (!Number.isFinite(hour) || hour < 0 || hour > 23) hour = 0;
    }
    hours[hour]++;
    months[Math.max(0, Math.min(11, Number(date.slice(5, 7)) - 1))]++;
    dayCounts.set(date, (dayCounts.get(date) || 0) + 1);

    const band = q.band ? normalizeBand(q.band) : undefined;
    if (band) bandCounts.set(band, (bandCounts.get(band) || 0) + 1);
    const mode = (q.submode || q.mode || '').toUpperCase();
    if (mode && mode !== 'UNKNOWN') modeCounts.set(mode, (modeCounts.get(mode) || 0) + 1);
    if (band && mode && mode !== 'UNKNOWN') {
      const bmKey = `${band}\u0000${mode}`;
      bandModeMap.set(bmKey, (bandModeMap.get(bmKey) || 0) + 1);
    }

    if (q.country) countrySet.add(q.country);
    if (q.dxcc) dxccSet.add(q.dxcc);
    if (!priorCalls.has(q.call)) newFriendSet.add(q.call);
    if (q.gridsquare) workedGridMap.set(q.gridsquare, (workedGridMap.get(q.gridsquare) || 0) + 1);
    const ek = entityKeyOf(q);
    if (ek) currentEntitySet.add(ek);
    if (ek && dxPoint) {
      const agg = mapAgg.get(ek);
      if (agg) {
        agg.count++;
        agg.calls.add(q.call);
      } else {
        mapAgg.set(ek, {
          country: q.country,
          dxcc: q.dxcc,
          lat: dxPoint.lat,
          lon: dxPoint.lon,
          count: 1,
          calls: new Set([q.call]),
        });
      }
    }
    if (q.satName?.trim()) {
      const satGrid = vuccGrid(q.gridsquare);
      if (satGrid) satGridSet.add(satGrid);
      const sk = q.dxcc ? `dxcc:${q.dxcc}` : q.country ? `country:${q.country}` : undefined;
      if (sk) satDxccSet.add(sk);
    }
    const contestId = normalizeContestId(q.contestId);
    if (contestId) {
      contestQsoCount++;
      const cur = contestMap.get(contestId);
      if (cur) {
        cur.count++;
        if (date < cur.firstDate) cur.firstDate = date;
        if (date > cur.lastDate) cur.lastDate = date;
      } else {
        contestMap.set(contestId, { id: contestId, count: 1, firstDate: date, lastDate: date });
      }
    }

    const info: QsoInfo = { q, ts, date, hour, dxPoint, myPoint, distanceKm };
    infos.push(info);
    const list = contacts.get(q.call);
    if (list) list.push(info);
    else contacts.set(q.call, [info]);
  }

  infos.sort((a, b) => a.ts - b.ts);
  const firstInfo = infos[0];
  const lastInfo = infos[infos.length - 1];

  // Contact profiles and relationship graph
  const relationContacts = new Map<string, ContactProfile>();
  const reunions: Reunion[] = [];
  for (const [call, list] of contacts) {
    const profile = buildProfile(call, list);
    relationContacts.set(call, profile);
    for (let i = 1; i < list.length; i++) {
      const gap = (isoToMs(list[i].date) - isoToMs(list[i - 1].date)) / DAY_MS;
      if (gap > 180) {
        reunions.push({
          call,
          country: list[i].q.country || profile.country,
          gapDays: Math.round(gap),
          date: list[i].date,
          previousDate: list[i - 1].date,
        });
      }
    }
  }
  reunions.sort((a, b) => b.gapDays - a.gapDays);

  const oldFriends = [...relationContacts.values()]
    .filter((p) => p.totalCount >= 3)
    .sort((a, b) => b.totalCount - a.totalCount || a.firstDate.localeCompare(b.firstDate))
    .map((p) => p.call);
  const steadyCompanions = [...relationContacts.values()]
    .filter((p) => p.monthsActive.length >= 6)
    .sort((a, b) => b.monthsActive.length - a.monthsActive.length || b.totalCount - a.totalCount)
    .map((p) => p.call);
  const newFriends = [...newFriendSet].sort((a, b) => {
    const pa = relationContacts.get(a);
    const pb = relationContacts.get(b);
    return (pa?.firstDate || '').localeCompare(pb?.firstDate || '');
  });
  // Farthest contact with a usable distance
  let farthest: FarthestContact | undefined;
  let bestDistance = 0;
  let nearest: FarthestContact | undefined;
  let closestDistance = Infinity;
  const farthestByBandMap = new Map<string, NonNullable<WrappedData['farthestByBand']>[number]>();
  const newFriendPoints: WrappedData['newFriendPoints'] = [];
  const seenNewPoint = new Set<string>();
  let newFriendHighlight: WrappedData['newFriendHighlight'];
  let bestNewDistance = 0;
  const firstNewInfo = new Map<string, QsoInfo>();
  for (const info of infos) {
    if (info.distanceKm && info.distanceKm > bestDistance) {
      bestDistance = info.distanceKm;
      const fp = info.q.myGridsquare || info.myPoint ? gridToLatLon(info.q.myGridsquare) || info.myPoint : globalMyPoint;
      farthest = {
        call: info.q.call,
        country: info.q.country,
        dxcc: info.q.dxcc,
        distanceKm: info.distanceKm,
        qsoDate: info.date,
        grid: info.q.gridsquare,
        band: info.q.band,
        mode: info.q.submode || info.q.mode,
        myPoint: fp,
        dxPoint: info.dxPoint,
      };
    }
    if (info.distanceKm && info.distanceKm > 0 && info.distanceKm < closestDistance) {
      closestDistance = info.distanceKm;
      nearest = {
        call: info.q.call,
        country: info.q.country,
        dxcc: info.q.dxcc,
        distanceKm: info.distanceKm,
        qsoDate: info.date,
        grid: info.q.gridsquare,
        band: info.q.band,
        mode: info.q.submode || info.q.mode,
        myPoint: info.myPoint,
        dxPoint: info.dxPoint,
      };
    }
    const bandName = info.q.band ? normalizeBand(info.q.band) : undefined;
    if (info.distanceKm && bandName) {
      const prev = farthestByBandMap.get(bandName);
      if (!prev || info.distanceKm > prev.distanceKm) {
        farthestByBandMap.set(bandName, {
          band: bandName,
          distanceKm: info.distanceKm,
          call: info.q.call,
          country: info.q.country,
          qsoDate: info.date,
          mode: info.q.submode || info.q.mode,
        });
      }
    }
    if (newFriendSet.has(info.q.call)) {
      if (!firstNewInfo.has(info.q.call)) firstNewInfo.set(info.q.call, info);
      if (info.dxPoint && !seenNewPoint.has(info.q.call)) {
        seenNewPoint.add(info.q.call);
        newFriendPoints.push({
          call: info.q.call,
          lat: info.dxPoint.lat,
          lon: info.dxPoint.lon,
          country: info.q.country,
        });
      }
      if (info.distanceKm && info.distanceKm > bestNewDistance) {
        bestNewDistance = info.distanceKm;
        newFriendHighlight = {
          call: info.q.call,
          country: info.q.country,
          dxcc: info.q.dxcc,
          qsoDate: info.date,
          distanceKm: info.distanceKm,
        };
      }
    }
  }
  if (!newFriendHighlight && firstNewInfo.size) {
    // No grids/distances at all (e.g. Cabrillo): still honour a real new friend gracefully.
    const info = firstNewInfo.values().next().value as QsoInfo;
    newFriendHighlight = { call: info.q.call, country: info.q.country, dxcc: info.q.dxcc, qsoDate: info.date };
  }

  // Satellite contacts (normalised, aliases merged, unknown names kept)
  const satMap = new Map<string, SatelliteStat>();
  const satCallCounts = new Map<string, number>();
  let satelliteQsoCount = 0;
  for (const info of infos) {
    const norm = normalizeSatelliteName(info.q.satName);
    if (!norm) continue;
    satelliteQsoCount++;
    const existing = satMap.get(norm.displayName);
    if (existing) existing.count++;
    else {
      satMap.set(norm.displayName, {
        name: norm.displayName,
        count: 1,
        firstDate: info.date,
        country: info.q.country,
        call: info.q.call,
        noradId: norm.noradId,
      });
    }
    satCallCounts.set(info.q.call, (satCallCounts.get(info.q.call) || 0) + 1);
  }
  const satellites = [...satMap.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  const satelliteCalls = [...satCallCounts.entries()]
    .map(([call, count]) => ({ call, count }))
    .sort((a, b) => b.count - a.count || a.call.localeCompare(b.call));

  // Rare propagation (ADIF PROP_MODE). SAT has its own card; ES / TR / TEP are ordinary.
  // EME = Earth-Moon-Earth, MS = meteor scatter, AS = aircraft scatter, AUR = aurora.
  const RARE_ORDER: Record<RarePropKind, number> = { EME: 0, MS: 1, AS: 2, AUR: 3 };
  const RARE = Object.keys(RARE_ORDER);
  const rareMap = new Map<string, RarePropContact & { callSet: Set<string>; entrySet: Set<string> }>();
  for (const info of infos) {
    if (!info.q.propMode) continue;
    const tokens = parsePropModes(info.q.propMode);
    for (const token of tokens) {
      if (!RARE.includes(token)) continue;
      const kind = token as RarePropKind;
      const existing = rareMap.get(token);
      if (existing) {
        existing.count++;
        existing.callSet.add(info.q.call);
        const key = info.q.call + '|' + info.date;
        if (!existing.entrySet.has(key)) {
          existing.entrySet.add(key);
          existing.entries.push({ call: info.q.call, date: info.date });
        }
      } else {
        const key = info.q.call + '|' + info.date;
        rareMap.set(token, {
          kind,
          modeLabel: token,
          count: 1,
          call: info.q.call,
          calls: [],
          entries: [{ call: info.q.call, date: info.date }],
          callSet: new Set([info.q.call]),
          entrySet: new Set([key]),
          country: info.q.country,
          qsoDate: info.date,
          band: info.q.band,
          distanceKm: info.distanceKm,
        });
      }
    }
  }
  const rareProps: RarePropContact[] = [...rareMap.values()]
    .map(({ callSet, entrySet, ...rest }) => ({
      ...rest,
      calls: [...callSet].sort(),
      entries: [...rest.entries].sort((a, b) => a.date.localeCompare(b.date)),
    }))
    .sort((a, b) => RARE_ORDER[a.kind] - RARE_ORDER[b.kind] || b.count - a.count);

  // All PROP_MODE tokens (coverage across the window), used by the propagation overview card.
  const propMap = new Map<string, number>();
  let propModeQsoCount = 0;
  // MSK144 is a digital MODE, not a propagation mode. WSJT-X uses it mainly for
  // meteor scatter, but MODE alone is not proof of propagation, so we never
  // count it as MS — we only surface a hint when PROP_MODE is absent.
  let propModeUnsetMsk144 = 0;
  for (const info of infos) {
    if (!info.q.propMode) {
      if (/^MSK144$/i.test((info.q.mode || '').trim())) propModeUnsetMsk144++;
      continue;
    }
    const tokens = parsePropModes(info.q.propMode);
    if (!tokens.length) continue;
    propModeQsoCount++;
    for (const token of tokens) propMap.set(token, (propMap.get(token) || 0) + 1);
  }
  const propModes = [...propMap.entries()]
    .map(([mode, count]) => ({ mode, count }))
    .sort((a, b) => b.count - a.count || a.mode.localeCompare(b.mode));

  // Active days & streaks. Track the run's start so the winning streak can
  // report its exact calendar range instead of only a day count.
  const activeDates = [...dayCounts.keys()].sort();
  let longestStreak = activeDates.length ? 1 : 0;
  let run = 1;
  let runStart = activeDates[0] || '';
  let streakStart = activeDates[0] || '';
  let streakEnd = activeDates[0] || '';
  let busiestDate = activeDates[0];
  let busiestCount = 0;
  for (let i = 0; i < activeDates.length; i++) {
    const d = activeDates[i];
    if (i > 0) {
      const gap = (isoToMs(d) - isoToMs(activeDates[i - 1])) / DAY_MS;
      run = gap === 1 ? run + 1 : 1;
      if (run === 1) runStart = d;
      if (run > longestStreak) {
        longestStreak = run;
        streakStart = runStart;
        streakEnd = d;
      }
    }
    const c = dayCounts.get(d) || 0;
    if (c > busiestCount) {
      busiestCount = c;
      busiestDate = d;
    }
  }

  const bands = [...bandCounts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || bandSortValue(a.name) - bandSortValue(b.name));
  const modes = [...modeCounts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  let peakHour = 0;
  for (let h = 1; h < 24; h++) if (hours[h] > hours[peakHour]) peakHour = h;

  const dxccCount = dxccSet.size > 0 ? dxccSet.size : countrySet.size;

  // Band x mode matrix and palate trait.
  const matrixBands = bands.slice(0, 7).map((b) => b.name);
  const matrixModes = modes.slice(0, 6).map((m) => m.name);
  const matrixCells = matrixBands.map((b) =>
    matrixModes.map((m) => bandModeMap.get(`${b}\u0000${m}`) || 0),
  );
  const matrixBandTotals = matrixCells.map((row) => row.reduce((a, c) => a + c, 0));
  const matrixModeTotals = matrixModes.map((_, mi) => matrixCells.reduce((a, row) => a + row[mi], 0));
  const matrixTotal = matrixBandTotals.reduce((a, c) => a + c, 0);
  const bandCountAll = bands.reduce((a, b) => a + b.count, 0) || 1;
  const modeCountAll = modes.reduce((a, m) => a + m.count, 0) || 1;
  const hourTotal = hours.reduce((a, c) => a + c, 0) || 1;
  const phoneModes = new Set(['SSB', 'FM', 'AM', 'PHONE', 'USB', 'LSB']);
  let cwCount = 0;
  let digitalCount = 0;
  for (const m of modes) {
    if (m.name === 'CW') cwCount += m.count;
    else if (!phoneModes.has(m.name)) digitalCount += m.count;
  }
  const nightHours = [21, 22, 23, 0, 1, 2, 3, 4];
  const earlyHours = [5, 6, 7];
  const nightShare = nightHours.reduce((a, h) => a + hours[h], 0) / hourTotal;
  const earlyShare = earlyHours.reduce((a, h) => a + hours[h], 0) / hourTotal;
  const cwShare = cwCount / modeCountAll;
  const digitalShare = digitalCount / modeCountAll;
  const topBand = bands[0]?.name;
  const topMode = modes[0]?.name;
  const topBandShare = bands[0] ? bands[0].count / bandCountAll : 0;
  const topModeShare = modes[0] ? modes[0].count / modeCountAll : 0;
  let trait: TasteTrait = 'allRound';
  if (nightShare >= 0.42) trait = 'nightOwl';
  else if (earlyShare >= 0.28) trait = 'earlyBird';
  else if (digitalShare >= 0.5) trait = 'digital';
  else if (cwShare >= 0.35) trait = 'cw';
  else if (topBandShare >= 0.42 && topBand) trait = 'bandLoyal';
  const bandMode: WrappedData['bandMode'] = {
    bands: matrixBands,
    modes: matrixModes,
    cells: matrixCells,
    bandTotals: matrixBandTotals,
    modeTotals: matrixModeTotals,
    total: matrixTotal,
    topBand,
    topBandShare,
    topMode,
    topModeShare,
    digitalShare,
    cwShare,
    nightShare,
    earlyShare,
    trait,
  };

  // All-time yearly history (multi-year / career card).
  const yearAgg = new Map<number, { qso: number; entities: Set<string>; calls: Set<string> }>();
  for (const q of allQsos) {
    const y = Number(dateOf(q).slice(0, 4));
    if (!Number.isFinite(y) || y < 1900) continue;
    let agg = yearAgg.get(y);
    if (!agg) {
      agg = { qso: 0, entities: new Set<string>(), calls: new Set<string>() };
      yearAgg.set(y, agg);
    }
    agg.qso++;
    const ek = entityKeyOf(q);
    if (ek) agg.entities.add(ek);
    if (q.call) agg.calls.add(q.call);
  }
  const yearKeys = [...yearAgg.keys()].sort((a, b) => a - b);
  const careerYears: YearlyStat[] = [];
  if (yearKeys.length) {
    const seenEntities = new Set<string>();
    for (let y = yearKeys[0]; y <= yearKeys[yearKeys.length - 1]; y++) {
      const agg = yearAgg.get(y);
      let newDxcc = 0;
      if (agg) {
        for (const ek of agg.entities) {
          if (!seenEntities.has(ek)) {
            seenEntities.add(ek);
            newDxcc++;
          }
        }
      }
      const qso = agg ? agg.qso : 0;
      const prevYear = careerYears[careerYears.length - 1];
      careerYears.push({
        year: y,
        qso,
        dxcc: agg ? agg.entities.size : 0,
        uniqueCalls: agg ? agg.calls.size : 0,
        newDxcc,
        cumulativeDxcc: seenEntities.size,
        delta: prevYear ? qso - prevYear.qso : 0,
      });
    }
  }
  const bestYear = careerYears.reduce<YearlyStat | undefined>(
    (best, cur) => (!best || cur.qso > best.qso ? cur : best),
    undefined,
  );
  const career: WrappedData['career'] = {
    years: careerYears,
    firstYear: careerYears[0]?.year,
    lastYear: careerYears[careerYears.length - 1]?.year,
    spanYears: careerYears.length,
    bestYear,
    totalQso: allQsos.length,
    totalDxcc: careerYears.length ? careerYears[careerYears.length - 1].cumulativeDxcc : 0,
    lastDelta: careerYears.length > 1 ? careerYears[careerYears.length - 1].delta : undefined,
  };

  let yearOverYear: WrappedData['yearOverYear'];
  if (window.kind === 'year' && window.year) {
    const prevYear = window.year - 1;
    const prevTotal = allQsos.filter((q) => dateOf(q).startsWith(`${prevYear}-`)).length;
    if (prevTotal > 0 && inWindow.length > prevTotal) {
      yearOverYear = { prevYear, prevTotal, delta: inWindow.length - prevTotal };
    }
  }

  const heatmap = buildHeatmap(dayCounts, window.startDate, window.endDate);
  const topFriend = oldFriends.length ? relationContacts.get(oldFriends[0]) : undefined;
  const contests = [...contestMap.values()].sort((a, b) => b.count - a.count || a.id.localeCompare(b.id));
  const satelliteGrids = [...satGridSet].sort();
  const workedGrids: WrappedData['workedGrids'] = [...workedGridMap.entries()]
    .map(([grid, count]) => ({ grid, count }))
    .sort((a, b) => b.count - a.count || a.grid.localeCompare(b.grid));
  const newDxccCount = [...currentEntitySet].filter((k) => !priorEntities.has(k)).length;
  const rarePrefixResult = computeRarePrefixes(inWindow);
  const mapPoints: WrappedData['mapPoints'] = [...mapAgg.values()]
    .map((a) => ({
      country: a.country,
      dxcc: a.dxcc,
      lat: a.lat,
      lon: a.lon,
      count: a.count,
      uniqueCalls: a.calls.size,
    }))
    .sort((a, b) => b.count - a.count || (a.country || '').localeCompare(b.country || ''));

  return {
    operator,
    stationCall,
    myGrid,
    stationCalls,
    myGrids,
    workedGridCount: workedGrids.length,
    workedGrids,
    newDxccCount,
    window,
    totalQso: inWindow.length,
    uniqueCalls: relationContacts.size,
    dxccCount,
    countryCount: countrySet.size,
    bandCount: bands.length,
    modeCount: modes.length,
    bands,
    modes,
    months,
    hours,
    peakHour,
    peakHourCount: hours[peakHour],
    firstQso: firstInfo.q,
    lastQso: lastInfo.q,
    activeDays: activeDates.length,
    longestStreak,
    longestStreakRange: longestStreak > 0 ? { start: streakStart, end: streakEnd } : undefined,
    busiestDay: { date: busiestDate, count: busiestCount },
    dailyCounts: activeDates.map((date) => ({ date, count: dayCounts.get(date) || 0 })),
    heatmap,
    relation: {
      contacts: relationContacts,
      newFriends,
      oldFriends,
      steadyCompanions,
      reunions,
    },
    oldFriends,
    steadyCompanions,
    newFriends,
    reunions,
    farthest,
    nearest,
    mapPoints,
    mapMyPoint: globalMyPoint,
    bandMode,
    career,
    propModes,
    propModeQsoCount,
    propModeUnsetMsk144,
    farthestByBand: [...farthestByBandMap.values()].sort((a, b) => b.distanceKm - a.distanceKm),
    newFriendHighlight,
    newFriendPoints,
    rareProps,
    satellites,
    satelliteQsoCount,
    satelliteCalls,
    satelliteGrids,
    satelliteGridCount: satelliteGrids.length,
    satelliteDxccCount: satDxccSet.size,
    rarePrefixes: rarePrefixResult.worked,
    rarePrefixQsoCount: rarePrefixResult.qsoCount,
    contests,
    contestQsoCount,
    specialMoment: specialMomentFor(infos),
    yearOverYear,
    lowVolume: inWindow.length < 20,
    bestBand: bands[0],
    topFriend,
    tzMode: opts.tzMode,
    localOffsetHours: localOffsetHours(),
    // Awards are lifetime achievements: progress comes from the whole log,
    // while the selected year is shown only as a plain "this year +N" count.
    honors: (() => {
      const yearHonors = computeHonors(inWindow);
      const careerHonors = computeHonors(allQsos);
      return { ...yearHonors, awards: mergeAwardsWithYear(careerHonors.awards, yearHonors.awards) };
    })(),
  };
}
