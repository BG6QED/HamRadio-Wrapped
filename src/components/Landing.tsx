import { useEffect, useRef, useState } from 'react';
import { useT } from '../hooks/useT';
import { useAppStore } from '../store/appStore';
import { distanceParts, formatInt } from '../lib/format';
import { defaultYearTarget, findDensestWindow } from '../lib/stats';
import type { CsvTable } from '../lib/csv';
import { AwardManager } from './AwardManager';
import { Icon } from './icons';
import { LogInput } from './LogInput';
import { NoticeStrip } from './NoticeStrip';
import { RecordsPanel } from './RecordsPanel';

interface Props {
  onCsv: (table: CsvTable, fileName: string) => void;
}

function isoDaysAgo(days: number): string {
  const now = new Date();
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - days));
  return d.toISOString().slice(0, 10);
}

export function Landing({ onCsv }: Props) {
  const { t, lang } = useT();
  const data = useAppStore((s) => s.data);
  const years = useAppStore((s) => s.years);
  const allQsos = useAppStore((s) => s.allQsos);
  const source = useAppStore((s) => s.source);
  const logName = useAppStore((s) => s.logName);
  const wrappedWindow = useAppStore((s) => s.wrappedWindow);
  const logNotices = useAppStore((s) => s.logNotices);
  const langNow = useAppStore((s) => s.lang);
  const setLang = useAppStore((s) => s.setLang);
  const navigate = useAppStore((s) => s.navigate);
  const selectYear = useAppStore((s) => s.selectYear);
  const applyCustomWindow = useAppStore((s) => s.applyCustomWindow);
  const displayTz = useAppStore((s) => s.displayTz);
  const localYearBucket = useAppStore((s) => s.localYearBucket);
  const awardsCount = useAppStore((s) => s.awards.length);

  const [startDate, setStartDate] = useState(wrappedWindow?.startDate || `${new Date().getUTCFullYear()}-01-01`);
  const [endDate, setEndDate] = useState(wrappedWindow?.endDate || isoDaysAgo(0));
  const [importOpen, setImportOpen] = useState(false);
  const customRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    if (!importOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setImportOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [importOpen]);

  const target = defaultYearTarget();
  const anchorYear = data?.window.anchorYear ?? target.year;
  const sourceLabel = t(`inputs.source${source === 'file' ? 'File' : source === 'csv' ? 'Csv' : 'Wavelog'}`);
  const callsign = data ? data.operator || data.stationCall || t('landing.stationFallback') : '';

  const openImport = () => setImportOpen(true);
  const handleCsv = (table: CsvTable, fileName: string) => {
    setImportOpen(false);
    onCsv(table, fileName);
  };
  const startWrapped = () => navigate('wrapped');
  const fillPreset12m = () => {
    setStartDate(isoDaysAgo(364));
    setEndDate(isoDaysAgo(0));
  };
  const fillPreset90d = () => {
    setStartDate(isoDaysAgo(89));
    setEndDate(isoDaysAgo(0));
  };
  const fillPresetExpedition = () => {
    const found = findDensestWindow(allQsos, 7, anchorYear);
    if (found) {
      setStartDate(found.start);
      setEndDate(found.end);
    }
  };
  const onApply = async () => {
    if (await applyCustomWindow(startDate, endDate)) {
      if (customRef.current) customRef.current.open = false;
    }
  };

  const farPart = data?.farthest ? distanceParts(data.farthest.distanceKm, lang) : null;
  const tiles: Array<{ key: string; value: string; unit?: string; label: string; color: string }> = data
    ? [
        { key: 'qso', value: formatInt(lang, data.totalQso), label: t('landing.statQso'), color: 'blue' },
        { key: 'active', value: formatInt(lang, data.activeDays), label: t('landing.activeDays'), color: 'green' },
        { key: 'calls', value: formatInt(lang, data.uniqueCalls), label: t('landing.uniqueCalls'), color: 'violet' },
        { key: 'dxcc', value: formatInt(lang, data.dxccCount), label: t('landing.dxccRegions'), color: 'orange' },
        { key: 'grids', value: formatInt(lang, data.workedGridCount), label: t('landing.statGrids'), color: 'sky' },
        { key: 'contests', value: formatInt(lang, data.contests.length), label: t('landing.statContests'), color: 'teal' },
        { key: 'bands', value: formatInt(lang, data.bandCount), label: t('landing.statBands'), color: 'amber' },
        {
          key: 'farthest',
          value: farPart ? formatInt(lang, farPart.value) : '—',
          unit: farPart?.unit,
          label: t('landing.statFarthest'),
          color: 'pink',
        },
      ]
    : [];

  const awardsSection = (
    <section className="awards-block" id="awards-section">
      <div className="awards-block__head">
        <h2>{t('landing.awardsTitle')}</h2>
        <p>{t('landing.awardsLead')}</p>
      </div>
      <div className={`card awards-card ${awardsCount === 0 ? 'is-empty' : ''}`}>
        <AwardManager />
      </div>
    </section>
  );

  return (
    <div className="page">
      <header className="topbar">
        <a className="brand brand--site" href="#/" onClick={(e) => e.preventDefault()}>
          <span className="brand__mark" aria-hidden="true"><span className="brand__pulse" /></span>
          <span className="brand__text">
            <span className="brand__name">{t('brand.latin')}</span>
          </span>
        </a>
        <div className="topbar__right">
          <span className="topbar__privacy">
            <Icon name="shield" size={13} />
            {t('common.localOnly')}
          </span>
          <div className="lang-toggle" role="group" aria-label={t('nav.lang')}>
            <button type="button" className={langNow === 'zh-CN' ? 'is-active' : ''} onClick={() => setLang('zh-CN')} aria-pressed={langNow === 'zh-CN'}>简中</button>
            <button type="button" className={langNow === 'zh-TW' ? 'is-active' : ''} onClick={() => setLang('zh-TW')} aria-pressed={langNow === 'zh-TW'}>繁中</button>
            <button type="button" className={langNow === 'ja' ? 'is-active' : ''} onClick={() => setLang('ja')} aria-pressed={langNow === 'ja'}>日本語</button>
            <button type="button" className={langNow === 'en' ? 'is-active' : ''} onClick={() => setLang('en')} aria-pressed={langNow === 'en'}>EN</button>
          </div>
        </div>
      </header>

      <main className="home">
        {!data ? (
          <>
            <section className="intro">
              <h1 className="intro__title">{t('brand.latin')}</h1>
              <p className="intro__sub">{t('landing.subtitle')}</p>
              <p className="intro__lead">{t('landing.leadShort')}</p>
            </section>

            <section className="setup" id="import-section">
              <div className="card setup__card">
                <LogInput onCsv={onCsv} />
              </div>
              <div className="setup__meta">
                <div className="fmt-row">
                  <span>{t('landing.formatsLabel')}</span>
                  {['ADI', 'ADX', 'Cabrillo', 'CSV', 'Wavelog'].map((f) => (
                    <span key={f} className="fmt-chip">{f}</span>
                  ))}
                </div>
                <p className="setup__privacy">
                  <Icon name="shield" size={13} />
                  {t('landing.privacyShort')}
                </p>
              </div>
            </section>
            {awardsSection}
          </>
        ) : (
          <section className="report">
            <div className="card report__head">
              <h1 className="report__name">{callsign}</h1>
              <p className="report__meta">
                {logName || sourceLabel} · {sourceLabel} · {data.window.label}
                {data.myGrids.length === 1 && data.myGrid ? ` · ${data.myGrid}` : ''}
              </p>
              {(data.stationCalls.length > 1 || data.myGrids.length > 1) && (
                <div className="report__variants">
                  {data.stationCalls.length > 1 && (
                    <span>
                      <em>{t('landing.variantsCalls')}</em>
                      {data.stationCalls
                        .slice(0, 4)
                        .map((s) => s.call)
                        .join(' · ')}
                      {data.stationCalls.length > 4
                        ? ` ${t('landing.more', { count: data.stationCalls.length - 4 })}`
                        : ''}
                    </span>
                  )}
                  {data.myGrids.length > 1 && (
                    <span>
                      <em>{t('landing.variantsGrids')}</em>
                      {data.myGrids
                        .slice(0, 4)
                        .map((g) => g.grid)
                        .join(' · ')}
                      {data.myGrids.length > 4
                        ? ` ${t('landing.more', { count: data.myGrids.length - 4 })}`
                        : ''}
                    </span>
                  )}
                </div>
              )}
              <div className="report__actions">
                <button type="button" className="btn btn-primary" onClick={startWrapped}>
                  <Icon name="play" size={16} />
                  {t('landing.playWrapped')}
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => navigate('insights')}>
                  <Icon name="layers" size={16} />
                  {t('landing.openInsights')}
                </button>
                <button type="button" className="btn btn-ghost" onClick={openImport}>
                  <Icon name="upload" size={15} />
                  {t('landing.changeLog')}
                </button>
              </div>
            </div>

            <section className="card rangebar" aria-label={t('landing.rangeTitle')}>
              <div className="rangebar__row">
                <div className="rangebar__group">
                  <span className="rangebar__label">{t('inputs.selectYear')}</span>
                  <div className="seg-row">
                    {years.map((y) => {
                      const active = wrappedWindow?.kind === 'year' && data.window.year === y;
                      return (
                        <button
                          key={y}
                          type="button"
                          className={`seg-pill ${active ? 'is-active' : ''}`}
                          onClick={() => selectYear(y)}
                          aria-pressed={active}
                        >
                          {y}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="rangebar__group">
                  <span className="rangebar__label">{t('player.timezone')}</span>
                  <div className="seg-mini" role="group" aria-label={t('player.timezone')}>
                    <button type="button" className={displayTz === 'utc' ? 'is-active' : ''} onClick={() => useAppStore.getState().setDisplayTz('utc')}>{t('player.tzUtc')}</button>
                    <button type="button" className={displayTz === 'local' ? 'is-active' : ''} onClick={() => useAppStore.getState().setDisplayTz('local')}>{t('player.tzLocal')}</button>
                  </div>
                  {displayTz === 'local' && (
                    <label className="check-row">
                      <input
                        type="checkbox"
                        checked={localYearBucket}
                        onChange={(e) => useAppStore.getState().setLocalYearBucket(e.target.checked)}
                      />
                      <span>{t('player.tzLocalYear')}</span>
                    </label>
                  )}
                </div>
                <details className="rangebar__custom" ref={customRef}>
                  <summary>
                    <span>{t('inputs.customWindow')}</span>
                    {wrappedWindow?.kind === 'custom' && <span className="rangebar__badge">{wrappedWindow.label}</span>}
                    <Icon name="chevronDown" size={14} className="rangebar__chev" />
                  </summary>
                  <div className="rangebar__body">
                    <div className="date-row">
                      <label className="field field--tight">
                        <span className="sr-only">{t('inputs.customStart')}</span>
                        <input className="input input--sm" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                      </label>
                      <span className="date-row__dash" aria-hidden="true">–</span>
                      <label className="field field--tight">
                        <span className="sr-only">{t('inputs.customEnd')}</span>
                        <input className="input input--sm" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
                      </label>
                    </div>
                    <div className="preset-row">
                      <button type="button" className="chip-btn" onClick={fillPreset12m}>{t('inputs.preset12m')}</button>
                      <button type="button" className="chip-btn" onClick={fillPreset90d}>{t('inputs.preset90d')}</button>
                      <button type="button" className="chip-btn" onClick={fillPresetExpedition} title={t('inputs.presetExpeditionHint')}>
                        {t('inputs.presetExpedition')}
                      </button>
                    </div>
                    <button type="button" className="btn btn-soft btn-sm" onClick={onApply}>{t('inputs.applyWindow')}</button>
                  </div>
                </details>
              </div>
              <NoticeStrip notices={logNotices} />
            </section>

            <div className="tiles">
              {tiles.map((tile) => (
                <div key={tile.key} className={`tile tile--${tile.color}`}>
                  <span className="tile__dot" aria-hidden="true" />
                  <span className="tile__label">{tile.label}</span>
                  <strong className="tile__value">
                    {tile.value}
                    {tile.unit ? <span className="tile__unit">{tile.unit}</span> : null}
                  </strong>
                </div>
              ))}
            </div>

            <RecordsPanel honors={data.honors} />

            {awardsSection}
          </section>
        )}
      </main>

      {importOpen && (
        <div
          className="modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setImportOpen(false);
          }}
        >
          <div className="modal import-modal" role="dialog" aria-modal="true" aria-labelledby="import-modal-title">
            <header className="modal__head">
              <div>
                <h2 id="import-modal-title" className="modal__title">{t('landing.changeLog')}</h2>
                <p className="modal__lead">{t('landing.changeLogLead')}</p>
              </div>
              <button type="button" className="icon-btn" onClick={() => setImportOpen(false)} aria-label={t('common.close')}>
                <Icon name="close" size={18} />
              </button>
            </header>
            <LogInput onCsv={handleCsv} onDone={() => setImportOpen(false)} />
          </div>
        </div>
      )}

      <footer className="app-footer">
        <span>{t('brand.latin')}</span>
        <span className="app-footer__dot">·</span>
        <span>{t('landing.footerPrivacy')}</span>
      </footer>
    </div>
  );
}
