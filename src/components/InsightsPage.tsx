import { useEffect, useMemo, useRef, useState } from 'react';
import { useT } from '../hooks/useT';
import { useAppStore } from '../store/appStore';
import {
  buildHeatmap,
  makeYearWindow,
  qsoCalendarDate,
  type WrappedComputeOptions,
} from '../lib/stats';
import {
  formatDate,
  formatInt,
  formatMonthName,
  formatMonthShort,
  periodLabel,
  qsoTimestamp,
  sanitizeFilename,
  slugCall,
} from '../lib/format';
import { localizePlace } from '../lib/countries';
import { parsePropModes, propModeLabel } from '../lib/propModes';
import { computeLogHealth } from '../lib/logHealth';
import { gridToLatLon } from '../lib/geo';
import { downloadBlob } from '../lib/download';
import { blobToDataUrl, isWeChatBrowser } from '../lib/wechat';
import { heatLevel, renderHeatmapPng } from '../lib/heatmapPng';
import { computeHonors, mergeAwardsWithYear } from '../lib/honors';
import type { NormalizedQSO } from '../types';
import { AwardManager } from './AwardManager';
import { Icon } from './icons';
import { ImageSaveSheet } from './ImageSaveSheet';
import { Select } from './Select';
import { RecordsPanel } from './RecordsPanel';
import { InsightsExtra } from './InsightsExtra';

interface HoverTip {
  date: string;
  count: number;
  x: number;
  y: number;
}

export function InsightsPage() {
  const { t, lang } = useT();
  const allQsos = useAppStore((s) => s.allQsos);
  const years = useAppStore((s) => s.years);
  const data = useAppStore((s) => s.data);
  const displayTz = useAppStore((s) => s.displayTz);
  const setDisplayTz = useAppStore((s) => s.setDisplayTz);
  const localYearBucket = useAppStore((s) => s.localYearBucket);
  const setLang = useAppStore((s) => s.setLang);
  const navigate = useAppStore((s) => s.navigate);
  const notify = useAppStore((s) => s.notify);

  const [year, setYear] = useState<number>(() => data?.window.anchorYear ?? years[0] ?? new Date().getFullYear());
  const [band, setBand] = useState('all');
  const [mode, setMode] = useState('all');
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [hover, setHover] = useState<HoverTip | null>(null);
  const [pngBusy, setPngBusy] = useState(false);
  const [wxImage, setWxImage] = useState<{ url: string; name: string } | null>(null);
  const gridScrollRef = useRef<HTMLDivElement | null>(null);

  const tzOpts = useMemo<WrappedComputeOptions>(
    () => ({ tzMode: displayTz, localYearBucket }),
    [displayTz, localYearBucket],
  );
  const hasLog = allQsos.length > 0;
  const health = useMemo(() => computeLogHealth(allQsos), [allQsos]);
  const healthTone = health.score >= 90 ? 'good' : health.score >= 75 ? 'fair' : 'low';
  const healthStatus = t(
    healthTone === 'good' ? 'insights.healthGood' : healthTone === 'fair' ? 'insights.healthFair' : 'insights.healthLow',
  );
  const healthNotes: Array<{ key: string; text: string; warn?: boolean }> = [];
  if (health.duplicates > 0) {
    healthNotes.push({ key: 'dup', text: t('insights.healthDuplicates', { count: formatInt(lang, health.duplicates) }), warn: true });
  }
  if (health.futureDates > 0) {
    healthNotes.push({ key: 'future', text: t('insights.healthFuture', { count: formatInt(lang, health.futureDates) }), warn: true });
  }
  if (!healthNotes.length) healthNotes.push({ key: 'ok', text: t('insights.healthAllGood') });
  if (!health.hasConfirmation) healthNotes.push({ key: 'conf', text: t('insights.healthNoConf') });

  // Keep the local year filter valid when a different log is loaded.
  useEffect(() => {
    if (years.length && !years.includes(year)) {
      setYear(years[0]);
      setBand('all');
      setMode('all');
      setSelectedDate(null);
    }
  }, [years, year]);

  // Dismiss the floating tooltip when the page scrolls.
  useEffect(() => {
    if (!hover) return;
    const clear = () => setHover(null);
    window.addEventListener('scroll', clear, true);
    return () => window.removeEventListener('scroll', clear, true);
  }, [hover]);

  const yearQsos = useMemo(() => {
    if (!hasLog) return [] as NormalizedQSO[];
    const w = makeYearWindow(year);
    return allQsos.filter((q) => {
      const d = qsoCalendarDate(q, tzOpts);
      return d >= w.startDate && d <= w.endDate;
    });
  }, [allQsos, hasLog, year, tzOpts]);

  const homePoint = useMemo(() => {
    for (const q of yearQsos) {
      if (q.myLat != null && q.myLon != null) return { lat: q.myLat, lon: q.myLon };
      const grid = gridToLatLon(q.myGridsquare);
      if (grid) return grid;
    }
    return undefined;
  }, [yearQsos]);

  const bandOptions = useMemo(() => {
    const m = new Map<string, number>();
    for (const q of yearQsos) if (q.band) m.set(q.band, (m.get(q.band) || 0) + 1);
    return [...m.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);
  }, [yearQsos]);

  const modeOptions = useMemo(() => {
    const m = new Map<string, number>();
    for (const q of yearQsos) {
      const name = q.mode && q.mode !== 'UNKNOWN' ? q.mode : undefined;
      if (name) m.set(name, (m.get(name) || 0) + 1);
    }
    return [...m.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);
  }, [yearQsos]);

  const effectiveBand = band !== 'all' && bandOptions.some((b) => b.name === band) ? band : 'all';
  const effectiveMode = mode !== 'all' && modeOptions.some((m) => m.name === mode) ? mode : 'all';
  const filtersActive = effectiveBand !== 'all' || effectiveMode !== 'all';

  const filtered = useMemo(
    () =>
      yearQsos.filter(
        (q) =>
          (effectiveBand === 'all' || q.band === effectiveBand) &&
          (effectiveMode === 'all' || (q.mode === effectiveMode && q.mode !== 'UNKNOWN')),
      ),
    [yearQsos, effectiveBand, effectiveMode],
  );

  const derived = useMemo(() => {
    const daily = new Map<string, number>();
    const calls = new Map<string, { count: number; country?: string }>();
    const bandCounts = new Map<string, number>();
    const modeCounts = new Map<string, number>();
    const propCounts = new Map<string, number>();
    let msk144NoProp = 0;
    const months = new Array<number>(12).fill(0);
    const entities = new Set<string>();
    const grids = new Set<string>();
    const qsoByDate = new Map<string, NormalizedQSO[]>();

    for (const q of filtered) {
      if (q.gridsquare) grids.add(q.gridsquare);
      const d = qsoCalendarDate(q, tzOpts);
      daily.set(d, (daily.get(d) || 0) + 1);
      const c = calls.get(q.call);
      if (c) {
        c.count++;
        if (!c.country && q.country) c.country = q.country;
      } else {
        calls.set(q.call, { count: 1, country: q.country });
      }
      if (q.band) bandCounts.set(q.band, (bandCounts.get(q.band) || 0) + 1);
      if (q.mode && q.mode !== 'UNKNOWN') modeCounts.set(q.mode, (modeCounts.get(q.mode) || 0) + 1);
      if (q.propMode) {
        for (const token of parsePropModes(q.propMode)) {
          propCounts.set(token, (propCounts.get(token) || 0) + 1);
        }
      } else if (/^MSK144$/i.test((q.mode || '').trim())) {
        msk144NoProp++;
      }
      const monthIdx = Number(d.slice(5, 7)) - 1;
      if (monthIdx >= 0 && monthIdx < 12) months[monthIdx]++;
      if (q.dxcc) entities.add(`d${q.dxcc}`);
      else if (q.country) entities.add(`c${q.country}`);
      const arr = qsoByDate.get(d);
      if (arr) arr.push(q);
      else qsoByDate.set(d, [q]);
    }

    let busiest: { date: string; count: number } | null = null;
    let maxDay = 0;
    for (const [date, count] of daily) {
      if (count > maxDay) maxDay = count;
      if (!busiest || count > busiest.count) busiest = { date, count };
    }

    const bandStats = [...bandCounts.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
    const modeStats = [...modeCounts.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
    const friends = [...calls.entries()]
      .map(([call, info]) => ({ call, count: info.count, country: info.country }))
      .sort((a, b) => b.count - a.count);
    const propList = [...propCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
    const heatmap = buildHeatmap(daily, `${year}-01-01`, `${year}-12-31`);

    return { daily, calls, bandStats, modeStats, propList, msk144NoProp, months, entities, grids, qsoByDate, busiest, maxDay, friends, heatmap };
  }, [filtered, year, tzOpts]);

  const selected = selectedDate ?? derived.busiest?.date ?? null;
  const selectedCount = selected ? derived.daily.get(selected) || 0 : 0;
  const selectedQsos = useMemo(() => {
    if (!selected) return [] as NormalizedQSO[];
    const list = derived.qsoByDate.get(selected) || [];
    return [...list].sort((a, b) => (a.timeOn || '').localeCompare(b.timeOn || ''));
  }, [selected, derived]);

  // Awards are lifetime achievements: progress uses the whole log, while the
  // selected year contributes only a plain "this year +N" statistic.
  const filteredHonors = useMemo(() => {
    const yearHonors = computeHonors(filtered);
    const careerHonors = computeHonors(allQsos);
    return { ...yearHonors, awards: mergeAwardsWithYear(careerHonors.awards, yearHonors.awards) };
  }, [filtered, allQsos]);

  // Prefer the locale's labels, but fall back to Intl if a translation is
  // missing a separator so the weekday columns never shift or collapse.
  const weekdays = useMemo(() => {
    const parts = t('insights.weekdays')
      .split(',')
      .map((part) => part.trim());
    if (parts.length === 7 && parts.every(Boolean)) return parts;
    const fmt = new Intl.DateTimeFormat(lang, { weekday: 'narrow', timeZone: 'UTC' });
    return Array.from({ length: 7 }, (_, i) => fmt.format(new Date(Date.UTC(2024, 0, 1 + i))));
  }, [t, lang]);

  const resetFilters = () => {
    setBand('all');
    setMode('all');
    setSelectedDate(null);
  };

  const onYearChange = (value: string) => {
    const y = Number(value);
    if (!Number.isFinite(y)) return;
    setYear(y);
    setBand('all');
    setMode('all');
    setSelectedDate(null);
    setHover(null);
    if (gridScrollRef.current) gridScrollRef.current.scrollLeft = 0;
  };

  const exportPng = async () => {
    if (pngBusy || !filtered.length) return;
    setPngBusy(true);
    try {
      const filterNote = [
        effectiveBand !== 'all' ? effectiveBand : null,
        effectiveMode !== 'all' ? effectiveMode : null,
      ]
        .filter(Boolean)
        .join(' · ');
      const blob = await renderHeatmapPng({
        heatmap: derived.heatmap,
        year,
        maxCount: derived.maxDay,
        lang,
        summary: {
          total: filtered.length,
          days: derived.daily.size,
          calls: derived.calls.size,
          entities: derived.entities.size,
        },
        bands: derived.bandStats,
        modes: derived.modeStats,
        months: derived.months,
        filterNote: filterNote || undefined,
      });
      const raw = slugCall(data?.operator || data?.stationCall || '');
      const call = raw && raw !== 'HAM-WRAPPED' ? raw : 'ham-wrapped';
      const name = sanitizeFilename(`${call}_heatmap_${year}.png`);
      // WeChat blocks anchor downloads; show the PNG for long-press saving.
      const wxUrl = isWeChatBrowser() ? await blobToDataUrl(blob) : null;
      if (wxUrl) {
        setWxImage({ url: wxUrl, name });
      } else {
        downloadBlob(blob, name);
        notify('success', 'insights.exportPngDone', { name });
      }
    } catch (err) {
      notify('error', 'player.exportFailed', { reason: err instanceof Error ? err.message : String(err) });
    } finally {
      setPngBusy(false);
    }
  };

  // The label follows the year actually being summarised, not the player's
  // current window (which may be a custom range from another year).
  const activeWindowLabel = periodLabel(makeYearWindow(year), lang);

  // ---- Derived presentation helpers ----
  const peakMonth = derived.months.reduce((best, v, i, arr) => (v > arr[best] ? i : best), 0);
  const maxMonth = Math.max(1, ...derived.months);
  const topBands = derived.bandStats.slice(0, 9);
  const topModes = derived.modeStats.slice(0, 8);
  const topFriends = derived.friends.slice(0, 10);
  const maxBand = Math.max(1, ...topBands.map((b) => b.count));
  const maxMode = Math.max(1, ...topModes.map((m) => m.count));
  const heat = derived.heatmap;
  const topBand = derived.bandStats[0];
  const topMode = derived.modeStats[0];
  const navItems = [
    ['insights-overview', 'insights.navOverview'],
    ['insights-awards', 'insights.navAwards'],
    ['insights-calendar', 'insights.navCalendar'],
    ['insights-bands', 'insights.navBands'],
    ['insights-rhythm', 'insights.navRhythm'],
    ['insights-records', 'insights.navRecords'],
    ['insights-more', 'insights.navMore'],
    ['insights-places', 'insights.navPlaces'],
    ['insights-friends', 'insights.navFriends'],
    ['insights-keepsakes', 'landing.awardsTitle'],
  ] as const;
  const jumpTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const dayTime = (q: NormalizedQSO): string => {
    if (displayTz === 'local') {
      const d = new Date(qsoTimestamp(q));
      return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    }
    if (!q.timeOn || q.timeOn === '000000') return '--:--';
    return `${q.timeOn.slice(0, 2)}:${q.timeOn.slice(2, 4)}`;
  };

  return (
    <div className="insights">
      <header className="insights__top">
        <a
          className="brand brand--insights"
          href="#/"
          onClick={(e) => {
            e.preventDefault();
            navigate('home');
          }}
        >
          <span className="brand__mark" aria-hidden="true">
            <span className="brand__pulse" />
          </span>
          <span className="brand__text">
            <span className="brand__name">{t('brand.name')}</span>
            <span className="brand__latin">{t('brand.latin')}</span>
          </span>
        </a>
        <div className="insights__top-right">
          <span className="pill pill--privacy">
            <Icon name="shield" size={13} />
            {t('common.localOnly')}
          </span>
          <div className="lang-toggle lang-toggle--sm" role="group" aria-label={t('nav.lang')}>
            <button type="button" className={lang === 'zh-CN' ? 'is-active' : ''} onClick={() => setLang('zh-CN')}>
              简中
            </button>
            <button type="button" className={lang === 'zh-TW' ? 'is-active' : ''} onClick={() => setLang('zh-TW')}>
              繁中
            </button>
            <button type="button" className={lang === 'ja' ? 'is-active' : ''} onClick={() => setLang('ja')}>
              日本語
            </button>
            <button type="button" className={lang === 'en' ? 'is-active' : ''} onClick={() => setLang('en')}>
              EN
            </button>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => navigate('wrapped')}>
            <Icon name="arrowLeft" size={15} />
            {t('insights.backToWrapped')}
          </button>
        </div>
      </header>

      <main className="insights__main">
        <section className="insights__hero">
          <div>
            <div className="eyebrow">
              <span className="eyebrow__line" />
              {t('insights.eyebrow')}
            </div>
            <h1 className="insights__title">{t('insights.title')}</h1>
            <p className="insights__lead">{t('insights.lead')}</p>
          </div>
          <div className="insights__hero-actions">
            <button type="button" className="btn btn-primary" onClick={() => navigate('wrapped')}>
              <Icon name="play" size={16} />
              {t('insights.backToWrapped')}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => navigate('home')}>
              {t('insights.backHome')}
            </button>
          </div>
        </section>

        {!hasLog ? (
          <section className="panel insights-empty">
            <div className="insights-empty__mark" aria-hidden="true">
              <Icon name="layers" size={28} />
            </div>
            <h3>{t('insights.noLog')}</h3>
            <div className="insights-empty__actions">
              <button type="button" className="btn btn-primary" onClick={() => navigate('home')}>
                <Icon name="upload" size={16} />
                {t('landing.uploadCta')}
              </button>
            </div>
          </section>
        ) : (
          <>
            {/* ---------- Filters ---------- */}
            <section className="panel insights-filters">
              <label className="field field--tight">
                <span className="field__label">{t('insights.filterYear')}</span>
                <Select
                  className="input select select--sm"
                  value={String(year)}
                  onChange={(v) => onYearChange(v)}
                  options={years.map((y) => ({ value: String(y), label: String(y) }))}
                />
              </label>
              <label className="field field--tight">
                <span className="field__label">{t('insights.filterBand')}</span>
                <Select
                  className="input select select--sm"
                  value={effectiveBand}
                  onChange={(v) => {
                    setBand(v);
                    setSelectedDate(null);
                  }}
                  options={[
                    { value: 'all', label: t('insights.allBands') },
                    ...bandOptions.map((b) => ({
                      value: b.name,
                      label: `${b.name} · ${formatInt(lang, b.count)}`,
                    })),
                  ]}
                />
              </label>
              <label className="field field--tight">
                <span className="field__label">{t('insights.filterMode')}</span>
                <Select
                  className="input select select--sm"
                  value={effectiveMode}
                  onChange={(v) => {
                    setMode(v);
                    setSelectedDate(null);
                  }}
                  options={[
                    { value: 'all', label: t('insights.allModes') },
                    ...modeOptions.map((m) => ({
                      value: m.name,
                      label: `${m.name} · ${formatInt(lang, m.count)}`,
                    })),
                  ]}
                />
              </label>
              <div className="insights-tz-field" role="group" aria-label={t('player.timezone')}>
                <span className="field__label">{t('player.timezone')}</span>
                <div className="seg-mini">
                  <button
                    type="button"
                    className={displayTz === 'utc' ? 'is-active' : ''}
                    aria-pressed={displayTz === 'utc'}
                    onClick={() => void setDisplayTz('utc')}
                  >
                    {t('player.tzUtc')}
                  </button>
                  <button
                    type="button"
                    className={displayTz === 'local' ? 'is-active' : ''}
                    aria-pressed={displayTz === 'local'}
                    onClick={() => void setDisplayTz('local')}
                  >
                    {t('player.tzLocal')}
                  </button>
                </div>
              </div>
              <div className="insights-filters__meta">
                <span className="pill pill--soft">
                  {t('insights.activeWindow')}: {activeWindowLabel}
                </span>
                {filtersActive && (
                  <>
                    <span className="pill pill--amber">{t('insights.filteredBadge')}</span>
                    <button type="button" className="btn btn-quiet btn-xs" onClick={resetFilters}>
                      {t('insights.resetFilters')}
                    </button>
                  </>
                )}
              </div>
            </section>

            {filtered.length === 0 ? (
              <section className="panel insights-empty">
                <div className="insights-empty__mark" aria-hidden="true">
                  <Icon name="sparkle" size={26} />
                </div>
                <h3>{t('insights.emptyFilter')}</h3>
                <button type="button" className="btn btn-primary" onClick={resetFilters}>
                  {t('insights.resetFilters')}
                </button>
              </section>
            ) : (
              <>
                <nav className="insights-subnav" aria-label={t('insights.title')}>
                  {navItems.map(([id, key]) => (
                    <button key={id} type="button" onClick={() => jumpTo(id)}>
                      {t(key)}
                    </button>
                  ))}
                </nav>

                {/* ---------- Summary ---------- */}
                <section className="insights-stats" id="insights-overview">
                  <div className="stat-card">
                    <span className="stat-card__value">{formatInt(lang, filtered.length)}</span>
                    <span className="stat-card__label">{t('insights.summaryQso')}</span>
                  </div>
                  <div className="stat-card">
                    <span className="stat-card__value">{formatInt(lang, derived.daily.size)}</span>
                    <span className="stat-card__label">{t('insights.summaryDays')}</span>
                  </div>
                  <div className="stat-card">
                    <span className="stat-card__value">{formatInt(lang, derived.calls.size)}</span>
                    <span className="stat-card__label">{t('insights.summaryCalls')}</span>
                  </div>
                  <div className="stat-card">
                    <span className="stat-card__value">{formatInt(lang, derived.entities.size)}</span>
                    <span className="stat-card__label">{t('insights.summaryEntities')}</span>
                  </div>
                  <div className="stat-card">
                    <span className="stat-card__value">{formatInt(lang, derived.grids.size)}</span>
                    <span className="stat-card__label">{t('insights.summaryGrids')}</span>
                  </div>
                </section>

                {/* ---------- Confirmations & awards ---------- */}
                <RecordsPanel honors={filteredHonors} />

                {/* ---------- Heatmap + selected day ---------- */}
                <section className="insights-grid" id="insights-calendar">
                  <div className="panel heat-card">
                    <div className="panel__head">
                      <div>
                        <h2 className="panel__title">{t('insights.heatmapTitle')}</h2>
                        <p className="panel__lead">{t('insights.heatmapHint')}</p>
                      </div>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => void exportPng()} disabled={pngBusy}>
                        {pngBusy ? <span className="spinner spinner--sm" /> : <Icon name="download" size={15} />}
                        {t('insights.exportPng')}
                      </button>
                    </div>

                    <div className="heatmap">
                      <div className="heatmap__weekdays" aria-hidden="true">
                        {weekdays.map((w, i) => (
                          <span key={i}>{i === 0 || i === 2 || i === 4 ? w : ''}</span>
                        ))}
                      </div>
                      <div className="heatmap__scroll" ref={gridScrollRef}>
                        <div
                          className="heatmap__inner"
                          style={{ minWidth: `${Math.max(620, heat.weekCount * 16)}px` }}
                        >
                          <div
                            className="heatmap__months"
                            style={{ gridTemplateColumns: `repeat(${heat.weekCount}, minmax(0, 1fr))` }}
                            aria-hidden="true"
                          >
                            {heat.monthLabels.map((m) => (
                              <span key={`${m.month}-${m.week}`} style={{ gridColumn: m.week + 1 }}>
                                {formatMonthShort(lang, m.month)}
                              </span>
                            ))}
                          </div>
                          <div
                            className="heatmap__grid"
                            style={{ gridTemplateColumns: `repeat(${heat.weekCount}, minmax(0, 1fr))` }}
                            role="grid"
                            aria-label={t('insights.heatmapTitle')}
                          >
                            {heat.cells.map((c) => {
                              const level = heatLevel(c.count, derived.maxDay);
                              const isSel = selected === c.date;
                              return (
                                <button
                                  key={c.date}
                                  type="button"
                                  role="gridcell"
                                  className={`hm-cell hm-cell--l${level} ${isSel ? 'is-selected' : ''} ${c.count > 0 ? 'has-qso' : ''}`}
                                  style={{ gridColumn: c.week + 1, gridRow: c.weekday + 1 }}
                                  aria-label={`${formatDate(c.date, lang, 'long')} · ${t('insights.dayQsoCount', { count: c.count })}`}
                                  aria-pressed={isSel}
                                  onClick={() => {
                                    setSelectedDate(c.date);
                                    setHover(null);
                                  }}
                                  onPointerEnter={(e) => {
                                    if (e.pointerType !== 'mouse') return;
                                    setHover({ date: c.date, count: c.count, x: e.clientX, y: e.clientY });
                                  }}
                                  onPointerMove={(e) => {
                                    if (e.pointerType !== 'mouse') return;
                                    setHover((h) => (h ? { ...h, x: e.clientX, y: e.clientY } : h));
                                  }}
                                  onPointerLeave={(e) => {
                                    if (e.pointerType === 'mouse') setHover(null);
                                  }}
                                  onPointerCancel={() => setHover(null)}
                                />
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="heat-card__foot">
                      <div className="heat-legend" aria-hidden="true">
                        <span>{t('insights.legendLess')}</span>
                        {[0, 1, 2, 3, 4, 5].map((l) => (
                          <i key={l} className={`hm-swatch hm-cell--l${l}`} />
                        ))}
                        <span>{t('insights.legendMore')}</span>
                      </div>
                      <div className="heat-card__peak">
                        {t('insights.peakMonth')}:{' '}
                        <strong>
                          {t('insights.peakMonthValue', {
                            month: formatMonthName(lang, peakMonth),
                            count: formatInt(lang, derived.months[peakMonth]),
                          })}
                        </strong>
                      </div>
                    </div>
                  </div>

                  <div className="day-slot">
                    <aside className="panel day-card" aria-live="polite">
                    <div className="day-card__top">
                      <div className="section-label">{t('insights.selectedDay')}</div>
                      <span className="panel__note">{displayTz === 'local' ? t('player.tzLocal') : 'UTC'}</span>
                    </div>
                    {selected ? (
                      <>
                        <div className="day-card__headline">
                          <div className="day-card__date">{formatDate(selected, lang, 'long')}</div>
                          {selectedCount > 0 && (
                            <div className="day-card__count">
                              <strong>{formatInt(lang, selectedCount)}</strong>
                              <span>{t('common.qso')}</span>
                            </div>
                          )}
                        </div>
                        {selectedCount > 0 ? (
                          <>
                            <p className="day-card__lead">{t('insights.dayPartners')}</p>
                            <ul className="day-list">
                              {selectedQsos.map((q) => {
                                const country = localizePlace(q.country, q.call, lang);
                                const time = dayTime(q);
                                return (
                                  <li key={q.id} className="day-row">
                                    <span className="day-row__time">{time}</span>
                                    <span className="day-row__call">{q.call}</span>
                                    <span className="day-row__country">{country || t('common.unknownPlace')}</span>
                                    <span className="day-row__tags">
                                      {q.band ? <em>{q.band}</em> : null}
                                      {q.mode && q.mode !== 'UNKNOWN' ? <em>{q.mode}</em> : null}
                                    </span>
                                  </li>
                                );
                              })}
                            </ul>
                          </>
                        ) : (
                          <div className="day-card__quiet">
                            <div className="day-card__quiet-mark" aria-hidden="true">
                              <Icon name="clock" size={22} />
                            </div>
                            <h3>{t('insights.dayEmptyTitle')}</h3>
                            <p>{t('insights.dayEmptyBody')}</p>
                          </div>
                        )}
                      </>
                    ) : (
                      <p className="panel__lead">{t('insights.selectDayHint')}</p>
                    )}
                    </aside>
                  </div>
                </section>

                {/* ---------- Analytics ---------- */}
                <section className="insights-analytics insights-extra__row insights-extra__row--prefs" id="insights-bands">
                  <div className="panel mini-panel pref-panel">
                    <div className="panel__head panel__head--compact">
                      <h3 className="panel__title panel__title--sm">{t('insights.navBands')}</h3>
                    </div>
                    <div className="pref-grid">
                      <div className="pref-col">
                        <div className="pref-col__title">{t('insights.bandTitle')}</div>
                        {topBand && filtered.length > 0 && (
                          <p className="panel__insight">
                            {t('insights.insightTopBand', { name: topBand.name, pct: Math.round((topBand.count / filtered.length) * 100) })}
                          </p>
                        )}
                        <div className="bar-list">
                          {topBands.map((b) => (
                            <div key={b.name} className="bar-row" title={`${b.name} · ${t('insights.times', { count: b.count })}`}>
                              <span className="bar-row__name">{b.name}</span>
                              <span className="bar-row__track">
                                <span
                                  className="bar-row__fill bar-row__fill--amber"
                                  style={{ width: `${Math.max(4, (b.count / maxBand) * 100)}%` }}
                                />
                              </span>
                              <span className="bar-row__count">{formatInt(lang, b.count)}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="pref-col pref-col--side">
                        <div className="pref-block">
                          <div className="pref-col__title">{t('insights.modeTitle')}</div>
                          {topMode && filtered.length > 0 && (
                            <p className="panel__insight">
                              {t('insights.insightTopMode', { name: topMode.name, pct: Math.round((topMode.count / filtered.length) * 100) })}
                            </p>
                          )}
                          <div className="bar-list">
                            {topModes.map((m) => (
                              <div key={m.name} className="bar-row" title={`${m.name} · ${t('insights.times', { count: m.count })}`}>
                                <span className="bar-row__name">{m.name}</span>
                                <span className="bar-row__track">
                                  <span
                                    className="bar-row__fill bar-row__fill--cyan"
                                    style={{ width: `${Math.max(4, (m.count / maxMode) * 100)}%` }}
                                  />
                                </span>
                                <span className="bar-row__count">{formatInt(lang, m.count)}</span>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="pref-block pref-block--prop">
                          <div className="pref-col__title">{t('insights.propTitle')}</div>
                          {derived.propList.length > 0 ? (
                            <div className="bar-list">
                              {derived.propList.map(([method, count]) => (
                                <div key={method} className="bar-row" title={propModeLabel((key) => t(key), method)}>
                                  <span className="bar-row__name">{propModeLabel((key) => t(key), method)}</span>
                                  <span className="bar-row__track">
                                    <span
                                      className="bar-row__fill bar-row__fill--cyan"
                                      style={{ width: `${Math.max(4, (count / derived.propList[0][1]) * 100)}%` }}
                                    />
                                  </span>
                                  <span className="bar-row__count">{formatInt(lang, count)}</span>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="panel__lead">{t('insights.propEmpty')}</p>
                          )}
                          {derived.msk144NoProp > 0 && (
                            <p className="panel__lead pref-prop-hint">
                              {t('insights.propMsk144Hint', { count: formatInt(lang, derived.msk144NoProp) })}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="panel mini-panel month-panel">
                    <div className="panel__head panel__head--compact">
                      <h3 className="panel__title panel__title--sm">{t('insights.monthTitle')}</h3>
                      <span className="panel__note">
                        {t('insights.peakMonthValue', {
                          month: formatMonthName(lang, peakMonth),
                          count: formatInt(lang, derived.months[peakMonth]),
                        })}
                      </span>
                    </div>
                    <div className="month-bars">
                      {derived.months.map((v, i) => (
                        <div
                          key={i}
                          className={`month-bar ${i === peakMonth ? 'is-peak' : ''} ${v === 0 ? 'is-empty' : ''}`}
                          title={`${formatMonthName(lang, i)} · ${t('insights.times', { count: v })}`}
                        >
                          <span className="month-bar__value">{v > 0 ? formatInt(lang, v) : ''}</span>
                          <span className="month-bar__track">
                            <span
                              className="month-bar__fill"
                              style={{ height: `${v > 0 ? Math.max(5, Math.pow(v / maxMonth, 0.72) * 100) : 0}%` }}
                            />
                          </span>
                          <span className="month-bar__label">{i + 1}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </section>

                {/* ---------- Deep-dive analytics ---------- */}
                <InsightsExtra
                  qsos={filtered}
                  allQsos={allQsos}
                  year={year}
                  tzOpts={tzOpts}
                  honors={filteredHonors}
                  home={homePoint}
                />

                {/* ---------- Top friends ---------- */}
                <section className="panel friends-card" id="insights-friends">
                  <div className="panel__head panel__head--compact">
                    <h3 className="panel__title panel__title--sm">{t('insights.topFriendsTitle')}</h3>
                    <span className="count-pill">{formatInt(lang, derived.calls.size)}</span>
                  </div>
                  {topFriends.length === 0 ? (
                    <p className="panel__lead">{t('insights.topFriendsEmpty')}</p>
                  ) : (
                    <div className="friends-grid">
                      {topFriends.map((f, i) => {
                        const country = localizePlace(f.country, f.call, lang);
                        return (
                          <div key={f.call} className={`friend-chip ${i === 0 ? 'is-top' : ''}`}>
                            <span className="friend-chip__rank">{String(i + 1).padStart(2, '0')}</span>
                            <div className="friend-chip__main">
                              <span className="friend-chip__call">{f.call}</span>
                              <span className="friend-chip__country">{country || t('common.unknownPlace')}</span>
                            </div>
                            <span className="friend-chip__count">{t('insights.times', { count: f.count })}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                {/* ---------- Log health ---------- */}
                <section className="panel log-health" aria-label={t('insights.healthTitle')}>
                  <div className="log-health__summary">
                    <div className="section-label">{t('insights.healthTitle')}</div>
                    <div className="log-health__score-row">
                      <strong>{t('insights.healthScore', { score: health.score })}</strong>
                      <span className={`log-health__badge is-${healthTone}`}>{healthStatus}</span>
                    </div>
                    <span className="panel__note">{t('insights.healthCount', { count: formatInt(lang, health.total) })}</span>
                  </div>
                  <div className="log-health__fields">
                    {(
                      [
                        ['insights.healthGrid', health.grid],
                        ['insights.healthCountry', health.country],
                        ['insights.healthMode', health.mode],
                        ['insights.healthTime', health.time],
                      ] as const
                    ).map(([key, pct]) => (
                      <div key={key} className="log-health__field">
                        <span>{t(key)}</span>
                        <strong>{pct}%</strong>
                        <i>
                          <b style={{ width: `${pct}%` }} />
                        </i>
                      </div>
                    ))}
                  </div>
                  <div className="log-health__notes">
                    {healthNotes.map((note) => (
                      <span key={note.key} className={note.warn ? 'is-warn' : ''}>
                        {note.text}
                      </span>
                    ))}
                  </div>
                </section>
              </>
            )}
          </>
        )}

        <section className="panel insights-awards" id="insights-keepsakes">
          <div className="panel__head panel__head--compact">
            <h3 className="panel__title panel__title--sm">{t('landing.awardsTitle')}</h3>
            <span className="panel__note">{t('landing.awardsLead')}</span>
          </div>
          <AwardManager />
        </section>
      </main>

      <footer className="insights__foot">
        <span>{t('brand.latin')}</span>
        <span>{t('landing.footerNote')}</span>
      </footer>

      {hover && (
        <div
          className="hm-tip"
          style={{
            left: Math.min(hover.x + 14, (typeof window !== 'undefined' ? window.innerWidth : 1200) - 200),
            top: Math.max(8, hover.y - 52),
          }}
          role="tooltip"
        >
          <strong>{formatDate(hover.date, lang, 'weekday')}</strong>
          <span>{t('insights.dayQsoCount', { count: hover.count })}</span>
        </div>
      )}

      <ImageSaveSheet image={wxImage} onClose={() => setWxImage(null)} />
    </div>
  );
}
