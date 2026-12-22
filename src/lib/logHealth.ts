import type { NormalizedQSO } from '../types';

export interface LogHealth {
  total: number;
  score: number;
  grid: number;
  country: number;
  mode: number;
  time: number;
  duplicates: number;
  futureDates: number;
  hasConfirmation: boolean;
}

function duplicateKey(q: NormalizedQSO): string {
  return [
    q.call.trim().toUpperCase(),
    q.qsoDate,
    q.timeOn || '',
    q.band || '',
    q.mode || '',
    (q.stationCallsign || q.operator || '').toUpperCase(),
    (q.myGridsquare || '').toUpperCase(),
  ].join('|');
}

/** Lightweight completeness/quality summary over the whole imported log. */
export function computeLogHealth(qsos: NormalizedQSO[], now = new Date()): LogHealth {
  const total = qsos.length;
  if (!total) {
    return { total: 0, score: 0, grid: 0, country: 0, mode: 0, time: 0, duplicates: 0, futureDates: 0, hasConfirmation: false };
  }
  const today = now.toISOString().slice(0, 10);
  let grid = 0;
  let country = 0;
  let mode = 0;
  let time = 0;
  let hasConfirmation = false;
  let futureDates = 0;
  let duplicates = 0;
  const seen = new Set<string>();
  for (const q of qsos) {
    if (q.gridsquare || (q.vuccGrids && q.vuccGrids.length > 0)) grid++;
    if (q.country || q.dxcc) country++;
    if (q.mode && q.mode !== 'UNKNOWN') mode++;
    if (q.timeOn && q.timeOn !== '000000') time++;
    if (q.qsoDate > today) futureDates++;
    if (q.qsl && (q.qsl.lotwRcvd !== undefined || q.qsl.qslRcvd !== undefined || q.qsl.eqslRcvd !== undefined)) {
      hasConfirmation = true;
    }
    const key = duplicateKey(q);
    if (seen.has(key)) duplicates++;
    else seen.add(key);
  }
  const pct = (n: number) => Number(((n / total) * 100).toFixed(2));
  const fields = [pct(grid), pct(country), pct(mode), pct(time)];
  const completeness = fields.reduce((a, b) => a + b, 0) / fields.length;
  const penalty =
    Math.min(20, duplicates > 0 ? Math.max(1, Math.round((duplicates / total) * 100)) : 0) +
    Math.min(20, futureDates > 0 ? Math.max(1, Math.round((futureDates / total) * 100)) : 0);
  return {
    total,
    score: Math.max(0, Math.round(completeness) - penalty),
    grid: pct(grid),
    country: pct(country),
    mode: pct(mode),
    time: pct(time),
    duplicates,
    futureDates,
    hasConfirmation,
  };
}
