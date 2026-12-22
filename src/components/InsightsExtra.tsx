import { useMemo } from 'react';
import { useT } from '../hooks/useT';
import { localizeCountry, localizePlace, chinaProvinceForQso } from '../lib/countries';
import { localizeChinaProvince, type ChinaProvinceCode } from '../lib/china';
import { formatDate, formatDistance, formatInt, isoToMs, localHour, percentNumber, qsoTimestamp } from '../lib/format';
import { bandSortValue } from '../lib/band';
import { gridToLatLon, haversineKm } from '../lib/geo';
import { qsoCalendarDate, type WrappedComputeOptions } from '../lib/stats';
import { parsePropModes, propModeLabel } from '../lib/propModes';
import { contestLabel, normalizeContestId } from '../lib/contests';
import { normalizeSatelliteName } from '../lib/satellites';
import { computeRarePrefixes } from '../lib/rarePrefixes';
import type { GeoPoint, HonorsStats, NormalizedQSO, RarePropKind } from '../types';

const RARE_KINDS: RarePropKind[] = ['EME', 'MS', 'AS', 'AUR'];

interface Props {
  qsos: NormalizedQSO[];
  allQsos: NormalizedQSO[];
  year: number;
  tzOpts: WrappedComputeOptions;
  honors: HonorsStats;
  home?: GeoPoint;
}

interface ContactPoint {
  q: NormalizedQSO;
  km: number;
}

function longestStreak(counts: Map<string, number>): { count: number; start: string; end: string } {
  const days = [...counts.keys()].sort();
  let best = 0;
  let run = 0;
  let runStart = '';
  let bestStart = '';
  let bestEnd = '';
  let previous = Number.NEGATIVE_INFINITY;
  for (const day of days) {
    const n = Math.round(isoToMs(day) / 86_400_000);
    run = n === previous + 1 ? run + 1 : 1;
    if (run === 1) runStart = day;
    previous = n;
    if (run > best) {
      best = run;
      bestStart = runStart;
      bestEnd = day;
    }
  }
  return { count: best, start: bestStart, end: bestEnd };
}

function entityKey(q: NormalizedQSO): string | undefined {
  const province = chinaProvinceForQso(q.country, q.call);
  if (province) return `p${province}`;
  if (q.dxcc) return `d${q.dxcc}`;
  if (q.country) return `c${q.country}`;
  return undefined;
}

function propName(token: string, t: (key: string, options?: Record<string, unknown>) => string): string {
  return propModeLabel((key) => t(key), token);
}

/** Deep-dive panels that complement the heatmap in the insights view. */
export function InsightsExtra({ qsos, allQsos, year, tzOpts, honors, home }: Props) {
  const { t, lang } = useT();

  const derived = useMemo(() => {
    const hours = new Array<number>(24).fill(0);
    const weekdays = new Array<number>(7).fill(0);
    const bands = new Map<string, number>();
    const modes = new Map<string, number>();
    const bandMode = new Map<string, Map<string, number>>();
    const rarePropMap = new Map<RarePropKind, { count: number; calls: Set<string> }>();
    const entities = new Map<string, { country?: string; province?: ChinaProvinceCode; count: number }>();
    const contestMap = new Map<string, { count: number; firstDate: string; lastDate: string }>();
    let contestQsoCount = 0;
    const satMap = new Map<string, { name: string; count: number }>();
    const satGrids = new Set<string>();
    let satQsoCount = 0;
    const daily = new Map<string, number>();
    let first: NormalizedQSO | undefined;
    let last: NormalizedQSO | undefined;
    let farthest: ContactPoint | undefined;
    let nearest: ContactPoint | undefined;
    const farthestByBand = new Map<string, ContactPoint>();
    const farthestByMode = new Map<string, ContactPoint>();

    for (const q of qsos) {
      const date = qsoCalendarDate(q, tzOpts);
      daily.set(date, (daily.get(date) || 0) + 1);

      const ts = qsoTimestamp(q);
      if (!first || ts < qsoTimestamp(first)) first = q;
      if (!last || ts > qsoTimestamp(last)) last = q;

      const hour = tzOpts.tzMode === 'local' ? localHour(ts) : Number(q.timeOn?.slice(0, 2)) || 0;
      hours[hour]++;
      const weekday = (new Date(isoToMs(date)).getUTCDay() + 6) % 7;
      weekdays[weekday]++;

      const band = q.band || '—';
      const mode = q.mode && q.mode !== 'UNKNOWN' ? q.mode : '—';
      bands.set(band, (bands.get(band) || 0) + 1);
      modes.set(mode, (modes.get(mode) || 0) + 1);
      let row = bandMode.get(band);
      if (!row) {
        row = new Map<string, number>();
        bandMode.set(band, row);
      }
      row.set(mode, (row.get(mode) || 0) + 1);

      if (q.propMode) {
        for (const token of parsePropModes(q.propMode)) {
          if ((RARE_KINDS as string[]).includes(token)) {
            const kind = token as RarePropKind;
            const entry = rarePropMap.get(kind) ?? { count: 0, calls: new Set<string>() };
            entry.count++;
            entry.calls.add(q.call);
            rarePropMap.set(kind, entry);
          }
        }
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
          contestMap.set(contestId, { count: 1, firstDate: date, lastDate: date });
        }
      }

      const sat = normalizeSatelliteName(q.satName);
      if (sat) {
        satQsoCount++;
        const cur = satMap.get(sat.displayName);
        if (cur) cur.count++;
        else satMap.set(sat.displayName, { name: sat.displayName, count: 1 });
        if (q.gridsquare) satGrids.add(q.gridsquare.toUpperCase());
      }

      const key = entityKey(q);
      if (key) {
        const entry = entities.get(key) ?? { country: q.country, province: chinaProvinceForQso(q.country, q.call), count: 0 };
        entry.count++;
        entities.set(key, entry);
      }

      const dx = q.lat != null && q.lon != null ? { lat: q.lat, lon: q.lon } : gridToLatLon(q.gridsquare);
      const my =
        q.myLat != null && q.myLon != null
          ? { lat: q.myLat, lon: q.myLon }
          : gridToLatLon(q.myGridsquare) ?? home;
      if (dx && my) {
        const km = haversineKm(my, dx);
        if (!farthest || km > farthest.km) farthest = { q, km };
        if (!nearest || km < nearest.km) nearest = { q, km };
        if (band !== '—') {
          const prev = farthestByBand.get(band);
          if (!prev || km > prev.km) farthestByBand.set(band, { q, km });
        }
        if (mode !== '—') {
          const prev = farthestByMode.get(mode);
          if (!prev || km > prev.km) farthestByMode.set(mode, { q, km });
        }
      }
    }

    let busiest: { date: string; count: number } | undefined;
    for (const [date, count] of daily) {
      if (!busiest || count > busiest.count) busiest = { date, count };
    }

    const topBands = [...bands.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([name]) => name);
    const topModes = [...modes.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([name]) => name);
    const matrix = topBands.map((b) => topModes.map((m) => bandMode.get(b)?.get(m) || 0));
    const maxCell = Math.max(1, ...matrix.flat());

    const farthestBands = [...farthestByBand.entries()]
      .map(([key, point]) => ({ key, point }))
      .sort((a, b) => bandSortValue(b.key) - bandSortValue(a.key));
    const farthestModes = [...farthestByMode.entries()]
      .map(([key, point]) => ({ key, point, count: modes.get(key) || 0 }))
      .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key))
      .slice(0, 4);
    const entityList = [...entities.entries()]
      .map(([key, info]) => ({ key, country: info.country, province: info.province, count: info.count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
    const contests = [...contestMap.entries()]
      .map(([id, info]) => ({ id, count: info.count, firstDate: info.firstDate, lastDate: info.lastDate }))
      .sort((a, b) => b.count - a.count || a.id.localeCompare(b.id))
      .slice(0, 6);
    const satellites = [...satMap.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, 6);
    const rarePropList = RARE_KINDS.filter((kind) => rarePropMap.has(kind)).map((kind) => {
      const info = rarePropMap.get(kind)!;
      return { kind, count: info.count, calls: info.calls.size };
    });
    const rarePropQsoCount = rarePropList.reduce((sum, r) => sum + r.count, 0);

    return {
      hours,
      weekdays,
      topBands,
      topModes,
      matrix,
      maxCell,
      rarePropList,
      rarePropQsoCount,
      entityList,
      entityTotal: entities.size,
      contests,
      contestCount: contestMap.size,
      contestQsoCount,
      satellites,
      satCount: satMap.size,
      satQsoCount,
      satGridCount: satGrids.size,
      busiest,
      streak: longestStreak(daily),
      first,
      last,
      farthest,
      farthestBands,
      farthestModes,
      nearest,
      activeDays: daily.size,
    };
  }, [qsos, tzOpts, home]);

  const rarePrefixes = useMemo(() => computeRarePrefixes(qsos), [qsos]);

  const career = useMemo(() => {
    const byYear = new Map<string, { qso: number; entities: Set<string> }>();
    for (const q of allQsos) {
      const y = qsoCalendarDate(q, tzOpts).slice(0, 4);
      if (!/^\d{4}$/.test(y)) continue;
      let entry = byYear.get(y);
      if (!entry) {
        entry = { qso: 0, entities: new Set<string>() };
        byYear.set(y, entry);
      }
      entry.qso++;
      const key = entityKey(q);
      if (key) entry.entities.add(key);
    }
    const labels = [...byYear.keys()].sort();
    if (!labels.length) return [] as Array<{ year: number; qso: number; cumulative: number; decline: boolean }>;
    const seen = new Set<string>();
    const rows: Array<{ year: number; qso: number; cumulative: number; decline: boolean }> = [];
    let previousQso = 0;
    for (let n = Number(labels[0]); n <= Number(labels[labels.length - 1]); n++) {
      const entry = byYear.get(String(n));
      for (const key of entry?.entities ?? []) seen.add(key);
      const qso = entry?.qso ?? 0;
      rows.push({ year: n, qso, cumulative: seen.size, decline: rows.length > 0 && qso < previousQso });
      previousQso = qso;
    }
    return rows.slice(-14);
  }, [allQsos, tzOpts]);

  const maxHour = Math.max(1, ...derived.hours);
  const peakHour = derived.hours.indexOf(maxHour);
  const maxWeekday = Math.max(1, ...derived.weekdays);
  const maxCareerQso = Math.max(1, ...career.map((r) => r.qso));
  const maxEntity = Math.max(1, ...derived.entityList.map((e) => e.count));
  const weekdayLabels = t('insights.weekdays').split(',');
  const matrixBandTotals = derived.topBands.map((_, bandIndex) =>
    derived.matrix[bandIndex].reduce((sum, n) => sum + n, 0),
  );
  const matrixModeTotals = derived.topModes.map((_, modeIndex) =>
    derived.matrix.reduce((sum, row) => sum + (row[modeIndex] || 0), 0),
  );
  const matrixGrandTotal = matrixBandTotals.reduce((sum, n) => sum + n, 0);

  const qsoDateTime = (q: NormalizedQSO): string => {
    if (tzOpts.tzMode === 'local') {
      const d = new Date(qsoTimestamp(q));
      const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const time = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
      return `${formatDate(date, lang, 'compact')} ${time} ${t('player.tzLocal')}`;
    }
    const time = (q.timeOn || '000000').padStart(6, '0');
    return `${formatDate(q.qsoDate, lang, 'compact')} ${time.slice(0, 2)}:${time.slice(2, 4)} UTC`;
  };

  const records = [
    { key: 'recordBusiest', value: derived.busiest ? formatDate(derived.busiest.date, lang, 'monthDay') : '—', sub: derived.busiest ? t('insights.times', { count: formatInt(lang, derived.busiest.count) }) : '—', top: true },
    {
      key: 'recordStreak',
      value: formatInt(lang, derived.streak.count),
      sub: derived.streak.count > 0
        ? t('insights.recordStreakRange', {
            count: formatInt(lang, derived.streak.count),
            start: formatDate(derived.streak.start, lang, 'compact'),
            end: formatDate(derived.streak.end, lang, 'compact'),
          })
        : t('insights.recordDays', { count: formatInt(lang, 0) }),
    },
    { key: 'recordNearest', value: derived.nearest ? formatDistance(derived.nearest.km, lang) : '—', sub: derived.nearest ? `${derived.nearest.q.call} · ${localizePlace(derived.nearest.q.country, derived.nearest.q.call, lang) || ''}` : '—' },
    { key: 'recordFirst', value: derived.first ? formatDate(qsoCalendarDate(derived.first, tzOpts), lang, 'monthDay') : '—', sub: derived.first ? `${derived.first.call} · ${derived.first.mode}` : '—' },
    { key: 'recordLast', value: derived.last ? formatDate(qsoCalendarDate(derived.last, tzOpts), lang, 'monthDay') : '—', sub: derived.last ? `${derived.last.call} · ${derived.last.mode}` : '—' },
  ];

  const activation = honors.activations;
  const hasRoad = activation.portableQsoCount > 0 || activation.activationGrids.length > 0 || activation.activatedParks.length > 0 || activation.workedParks.length > 0 || activation.multiOps.length > 0;
  const roadCount =
    activation.portableQsoCount ||
    activation.workedParks.length ||
    activation.activatedParks.length ||
    activation.activationGrids.length ||
    activation.multiOps.length ||
    activation.portableCalls.length;

  return (
    <div className="insights-extra">
      {/* ---------- Band × mode matrix (bands as columns, modes as rows) ---------- */}
      <section className="panel mini-panel matrix-panel">
        <div className="panel__head panel__head--compact">
          <h3 className="panel__title panel__title--sm">{t('insights.bandModeTitle')}</h3>
          <span className="panel__note">{t('insights.bandModeHint')}</span>
        </div>
        {derived.topBands.length > 0 && derived.topModes.length > 0 ? (
          <div className="matrix-scroll">
            <div
              className="matrix-grid"
              style={{ gridTemplateColumns: `minmax(72px, 0.9fr) repeat(${derived.topBands.length}, minmax(0, 1fr)) 62px` }}
            >
              <div className="matrix-corner" />
              {derived.topBands.map((band) => (
                <div key={band} className="matrix-head">{band}</div>
              ))}
              <div className="matrix-head matrix-head--total">{t('insights.matrixTotal')}</div>

              {derived.topModes.map((mode, modeIndex) => (
                <div key={mode} className="matrix-row_group" style={{ display: 'contents' }}>
                  <div className="matrix-rowhead">
                    <strong>{mode}</strong>
                  </div>
                  {derived.topBands.map((band, bandIndex) => {
                    const count = derived.matrix[bandIndex][modeIndex] || 0;
                    const alpha = count > 0 ? 0.08 + 0.86 * Math.pow(count / derived.maxCell, 0.72) : 0;
                    return (
                      <div
                        key={`${band}-${mode}`}
                        className="matrix-cell"
                        style={{ background: count > 0 ? `rgba(37, 99, 235, ${alpha.toFixed(3)})` : '#f8fafc', color: alpha > 0.58 ? '#fff' : '#334155' }}
                        title={`${band} · ${mode} · ${formatInt(lang, count)}`}
                      >
                        {count > 0 ? formatInt(lang, count) : '·'}
                      </div>
                    );
                  })}
                  <div className="matrix-total">{formatInt(lang, matrixModeTotals[modeIndex])}</div>
                </div>
              ))}

              <div className="matrix-rowhead matrix-rowhead--total">
                <strong>{t('insights.matrixTotal')}</strong>
              </div>
              {derived.topBands.map((band, bandIndex) => (
                <div key={`total-${band}`} className="matrix-total-cell">
                  {formatInt(lang, matrixBandTotals[bandIndex])}
                </div>
              ))}
              <div className="matrix-total matrix-total--grand">{formatInt(lang, matrixGrandTotal)}</div>
            </div>
          </div>
        ) : (
          <p className="panel__lead">—</p>
        )}
      </section>

      {/* ---------- Hour and weekday rhythm ---------- */}
      <section className="insights-analytics insights-extra__row insights-extra__row--time" id="insights-rhythm">
        <div className="panel mini-panel">
          <div className="panel__head panel__head--compact">
            <h3 className="panel__title panel__title--sm">{t('insights.hourTitle')}</h3>
            <span className="panel__note">
              {t('insights.insightPeakHour', { hour: String(peakHour).padStart(2, '0'), count: formatInt(lang, maxHour) })} ·{' '}
              {tzOpts.tzMode === 'local' ? t('player.tzLocal') : 'UTC'}
            </span>
          </div>
          <div className="month-bars month-bars--hours" style={{ gridTemplateColumns: 'repeat(24, minmax(0, 1fr))', height: 132 }}>
            {derived.hours.map((count, hour) => (
              <div
                key={hour}
                className={`month-bar ${hour === peakHour ? 'is-peak' : ''} ${count === 0 ? 'is-empty' : ''}`}
                title={`${String(hour).padStart(2, '0')}:00 · ${t('insights.times', { count: formatInt(lang, count) })}`}
              >
                <span className="month-bar__value">{count > 0 ? formatInt(lang, count) : ''}</span>
                <span className="month-bar__track">
                  <span className="month-bar__fill" style={{ height: `${count > 0 ? Math.max(5, Math.pow(count / maxHour, 0.72) * 100) : 0}%` }} />
                </span>
                <span className="month-bar__label">{hour % 3 === 0 ? String(hour).padStart(2, '0') : ''}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="panel mini-panel">
          <div className="panel__head panel__head--compact">
            <h3 className="panel__title panel__title--sm">{t('insights.weekdayTitle')}</h3>
            <span className="count-pill">{String(year)}</span>
          </div>
          <div className="month-bars" style={{ gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', height: 132 }}>
            {derived.weekdays.map((count, index) => (
              <div
                key={index}
                className={`month-bar ${count === maxWeekday ? 'is-peak' : ''} ${count === 0 ? 'is-empty' : ''}`}
                title={`${weekdayLabels[index] || ''} · ${t('insights.times', { count: formatInt(lang, count) })}`}
              >
                <span className="month-bar__value">{count > 0 ? formatInt(lang, count) : ''}</span>
                <span className="month-bar__track">
                  <span className="month-bar__fill" style={{ height: `${count > 0 ? Math.max(5, Math.pow(count / maxWeekday, 0.72) * 100) : 0}%` }} />
                </span>
                <span className="month-bar__label">{weekdayLabels[index] || ''}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Records ---------- */}
      <section className="panel friends-card" id="insights-records">
        <div className="panel__head panel__head--compact">
          <h3 className="panel__title panel__title--sm">{t('insights.recordTitle')}</h3>
          <span className="count-pill">{t('insights.activeDays', { count: formatInt(lang, derived.activeDays) })}</span>
        </div>
        <div className="record-grid">
          {records.map((r) => (
            <div key={r.key} className={`record-item ${r.top ? 'is-top' : ''}`}>
              <div className="record-item__label">{t(`insights.${r.key}`)}</div>
              <div className="record-item__value" title={r.value}>{r.value}</div>
              <div className="record-item__sub" title={r.sub}>{r.sub}</div>
            </div>
          ))}
        </div>
        {(derived.farthestBands.length > 0 || derived.farthestModes.length > 0) && (
          <div className="record-breakdown">
            {derived.farthestBands.length > 0 && (
              <div className="record-group">
                <h4 className="record-group__title">{t('insights.recordFarthestByBand')}</h4>
                <div className="record-band-grid">
                  {derived.farthestBands.map(({ key, point }) => {
                    const country = localizePlace(point.q.country, point.q.call, lang) || point.q.country || '';
                    const meta = `${point.q.mode && point.q.mode !== 'UNKNOWN' ? point.q.mode : '—'} · ${qsoDateTime(point.q)}`;
                    return (
                      <div key={key} className="record-row" title={`${key} · ${point.q.call}${country ? ` · ${country}` : ''} · ${meta} · ${formatDistance(point.km, lang)}`}>
                        <span className="record-row__tag">{key}</span>
                        <span className="record-row__who">
                          <span className="record-row__call">
                            <strong>{point.q.call}</strong>
                            {country ? ` · ${country}` : ''}
                          </span>
                          <span className="record-row__meta">{meta}</span>
                        </span>
                        <strong className="record-row__value">{formatDistance(point.km, lang)}</strong>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
            {derived.farthestModes.length > 0 && (
              <div className="record-group">
                <h4 className="record-group__title">{t('insights.recordFarthestByMode')}</h4>
                <div className="record-mode-grid">
                  {derived.farthestModes.map(({ key, point }) => {
                    const country = localizePlace(point.q.country, point.q.call, lang) || point.q.country || '';
                    const meta = `${point.q.band || '—'} · ${qsoDateTime(point.q)}`;
                    return (
                      <div key={key} className="record-mode-card" title={`${key} · ${point.q.call}${country ? ` · ${country}` : ''} · ${meta} · ${formatDistance(point.km, lang)}`}>
                        <div className="record-mode-card__head">
                          <span className="record-row__tag">{key}</span>
                          <strong className="record-row__value">{formatDistance(point.km, lang)}</strong>
                        </div>
                        <div className="record-mode-card__call">
                          <strong>{point.q.call}</strong>
                          {country ? ` · ${country}` : ''}
                        </div>
                        <div className="record-row__meta">{meta}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* ---------- More existing data: contests, satellites, rare prefixes, rare propagation ---------- */}
      {(derived.contests.length > 0 || derived.satellites.length > 0 || rarePrefixes.worked.length > 0 || derived.rarePropList.length > 0) && (
        <section className="panel mini-panel insights-more" id="insights-more">
          <div className="panel__head panel__head--compact">
            <h3 className="panel__title panel__title--sm">{t('insights.navMore')}</h3>
          </div>
          <div className="more-list">
            {derived.contests.length > 0 && (
              <div className="more-row">
                <div className="more-row__head">
                  <h4>{t('insights.contestPanelTitle')}</h4>
                  <span className="count-pill">{formatInt(lang, derived.contestCount)}</span>
                </div>
                <div className="more-row__body">
                  <p className="panel__note">
                    {t('insights.contestPanelSummary', {
                      contests: formatInt(lang, derived.contestCount),
                      qso: formatInt(lang, derived.contestQsoCount),
                      pct: percentNumber(derived.contestQsoCount, qsos.length),
                    })}
                  </p>
                  <div className="more-chips">
                    {derived.contests.slice(0, 5).map((c) => (
                      <span
                        key={c.id}
                        className="more-chip"
                        title={`${formatDate(c.firstDate, lang, 'compact')} – ${formatDate(c.lastDate, lang, 'compact')}`}
                      >
                        <span>{contestLabel(c.id, lang)}</span>
                        <b>{formatInt(lang, c.count)}</b>
                      </span>
                    ))}
                    {derived.contestCount > 5 && (
                      <span className="more-chip more-chip--more">+{formatInt(lang, derived.contestCount - 5)}</span>
                    )}
                  </div>
                </div>
              </div>
            )}

            {derived.satellites.length > 0 && (
              <div className="more-row">
                <div className="more-row__head">
                  <h4>{t('insights.satPanelTitle')}</h4>
                  <span className="count-pill">{formatInt(lang, derived.satCount)}</span>
                </div>
                <div className="more-row__body">
                  <p className="panel__note">
                    {t('insights.satPanelSummary', {
                      qso: formatInt(lang, derived.satQsoCount),
                      sats: formatInt(lang, derived.satCount),
                    })}
                    {derived.satGridCount > 0 ? ` · ${t('insights.satPanelGrids', { count: formatInt(lang, derived.satGridCount) })}` : ''}
                  </p>
                  <div className="more-chips">
                    {derived.satellites.slice(0, 5).map((sat) => (
                      <span key={sat.name} className="more-chip">
                        <span>{sat.name}</span>
                        <b>{formatInt(lang, sat.count)}</b>
                      </span>
                    ))}
                    {derived.satCount > 5 && (
                      <span className="more-chip more-chip--more">+{formatInt(lang, derived.satCount - 5)}</span>
                    )}
                  </div>
                </div>
              </div>
            )}

            {rarePrefixes.worked.length > 0 && (
              <div className="more-row">
                <div className="more-row__head">
                  <h4>{t('insights.rarePanelTitle')}</h4>
                  <span className="count-pill">{formatInt(lang, rarePrefixes.worked.length)}</span>
                </div>
                <div className="more-row__body">
                  <p className="panel__note">
                    {t('insights.rarePanelSummary', {
                      count: formatInt(lang, rarePrefixes.worked.length),
                      qso: formatInt(lang, rarePrefixes.qsoCount),
                    })}
                  </p>
                  <div className="more-chips">
                    {rarePrefixes.worked.slice(0, 8).map((r) => {
                      const place = localizeCountry(r.entityEn, lang) || r.entityEn;
                      return (
                        <span
                          key={r.prefix}
                          className="more-chip"
                          title={`${t('scenes.rarePrefixes.rankLabel', { rank: r.rank })} · ${r.prefix} · ${place}`}
                        >
                          <span>{r.prefix} · {place}</span>
                          <b>{formatInt(lang, r.count)}</b>
                        </span>
                      );
                    })}
                    {rarePrefixes.worked.length > 8 && (
                      <span className="more-chip more-chip--more">+{formatInt(lang, rarePrefixes.worked.length - 8)}</span>
                    )}
                  </div>
                </div>
              </div>
            )}

            {derived.rarePropList.length > 0 && (
              <div className="more-row">
                <div className="more-row__head">
                  <h4>{t('insights.rarePropPanelTitle')}</h4>
                  <span className="count-pill">{formatInt(lang, derived.rarePropList.length)}</span>
                </div>
                <div className="more-row__body">
                  <p className="panel__note">
                    {t('insights.rarePropPanelSummary', {
                      kinds: formatInt(lang, derived.rarePropList.length),
                      qso: formatInt(lang, derived.rarePropQsoCount),
                    })}
                  </p>
                  <div className="more-chips">
                    {derived.rarePropList.map((r) => (
                      <span
                        key={r.kind}
                        className="more-chip"
                        title={t('insights.rarePropCalls', { count: formatInt(lang, r.calls) })}
                      >
                        <span>{propName(r.kind, t)}</span>
                        <b>{formatInt(lang, r.count)}</b>
                      </span>
                    ))}
                  </div>
                  <p className="panel__note more-note">
                    {derived.rarePropList
                      .map((r) => `${propName(r.kind, t)} · ${t('insights.rarePropCalls', { count: formatInt(lang, r.calls) })}`)
                      .join(' / ')}
                  </p>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* ---------- DXCC entities, road and career ---------- */}
      <div className="insights-stack" id="insights-places">
        <section className="panel mini-panel">
          <div className="panel__head panel__head--compact">
            <h3 className="panel__title panel__title--sm">{t('insights.entityTitle')}</h3>
            <span className="count-pill">{formatInt(lang, derived.entityTotal)}</span>
          </div>
          {derived.entityList.length > 0 ? (
            <div className="entity-grid">
              {derived.entityList.map((e) => {
                const place = e.province ? localizeChinaProvince(e.province, lang) : localizeCountry(e.country, lang);
                return (
                  <div key={e.key} className="bar-row bar-row--wide" title={`${place || e.country || ''} · ${formatInt(lang, e.count)}`}>
                    <span className="bar-row__name">{place || t('common.unknownPlace')}</span>
                    <span className="bar-row__track">
                      <span className="bar-row__fill bar-row__fill--amber" style={{ width: `${Math.max(4, (e.count / maxEntity) * 100)}%` }} />
                    </span>
                    <span className="bar-row__count">{formatInt(lang, e.count)}</span>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="panel__lead">—</p>
          )}
        </section>

        <section className="panel mini-panel road-panel">
          <div className="panel__head panel__head--compact">
            <h3 className="panel__title panel__title--sm">{t('insights.roadTitle')}</h3>
            <span className="count-pill">{formatInt(lang, roadCount)}</span>
          </div>
          {hasRoad ? (
            <div className="road-inline">
              {activation.portableCalls.length > 0 && (
                <div className="road-inline__group">
                  <span className="road-inline__label">{t('insights.roadPortable')}</span>
                  <div className="road-group__chips">
                    {activation.portableCalls.slice(0, 10).map((item) => (
                      <span key={item.call} className="pill pill--soft">{item.call} · {formatInt(lang, item.count)}</span>
                    ))}
                  </div>
                </div>
              )}
              {activation.multiOps.length > 0 && (
                <div className="road-inline__group">
                  <span className="road-inline__label">{t('insights.roadMultiOp')}</span>
                  <div className="road-group__chips">
                    {activation.multiOps.slice(0, 10).map((item) => (
                      <span key={item.call} className="pill pill--soft">{item.call} · {formatInt(lang, item.count)}</span>
                    ))}
                  </div>
                </div>
              )}
              {activation.activationGrids.length > 0 && (
                <div className="road-inline__group">
                  <span className="road-inline__label">{t('insights.roadGrids')}</span>
                  <div className="road-group__chips">
                    {activation.activationGrids.slice(0, 10).map((grid) => (
                      <span key={grid} className="pill pill--soft">{grid}</span>
                    ))}
                  </div>
                </div>
              )}
              {activation.activatedParks.length > 0 && (
                <div className="road-inline__group">
                  <span className="road-inline__label">{t('insights.roadActivatedParks')}</span>
                  <div className="road-group__chips">
                    {activation.activatedParks.slice(0, 12).map((park) => (
                      <span key={park} className="pill pill--soft">{park}</span>
                    ))}
                  </div>
                </div>
              )}
              {activation.workedParks.length > 0 && (
                <div className="road-inline__group">
                  <span className="road-inline__label">{t('insights.roadWorkedParks')}</span>
                  <div className="road-group__chips">
                    {activation.workedParks.slice(0, 12).map((park) => (
                      <span key={park} className="pill pill--soft">{park}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <p className="panel__lead">{t('insights.roadEmpty')}</p>
          )}
        </section>
      </div>

      {career.length > 0 && (
        <section className="panel friends-card career-panel">
          <div className="panel__head panel__head--compact">
            <h3 className="panel__title panel__title--sm">{t('insights.careerTitle')}</h3>
            <span className="panel__note">{t('insights.careerHint')}</span>
          </div>
          <div className="career-grid">
            {career.map((row) => {
              const pct = Math.max(4, Math.round((row.qso / maxCareerQso) * 100));
              return (
                <div
                  key={row.year}
                  className={`career-card ${row.year === year ? 'is-current' : ''}`}
                  title={`${row.year} · ${formatInt(lang, row.qso)} · ${t('insights.careerDxccLabel', { count: formatInt(lang, row.cumulative) })}${row.decline ? ` · ${t('insights.careerDecline')}` : ''}`}
                >
                  <div className="career-card__head">
                    <span className="career-card__year">{row.year}</span>
                    {row.decline && <span className="career-card__flag">{t('insights.careerDecline')}</span>}
                  </div>
                  <div className="career-card__value">
                    <strong>{formatInt(lang, row.qso)}</strong>
                    <span>{t('common.qso')}</span>
                  </div>
                  <div className="career-card__track">
                    <i className={row.decline ? 'is-decline' : ''} style={{ width: `${pct}%` }} />
                  </div>
                  <div className="career-card__foot">
                    {t('insights.careerDxccLabel', { count: formatInt(lang, row.cumulative) })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
