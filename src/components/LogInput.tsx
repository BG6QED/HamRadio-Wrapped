import { useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { useT } from '../hooks/useT';
import { useAppStore } from '../store/appStore';
import { ingestLogFiles } from '../lib/ingest';
import { formatInt } from '../lib/format';
import { LogParseError } from '../lib/parsers';
import {
  WavelogError,
  clearWavelogSession,
  fetchWavelogLog,
  loadWavelogSession,
  saveWavelogSession,
  testWavelogConnection,
} from '../lib/wavelog';
import { getLogYears } from '../lib/stats';
import type { CsvTable } from '../lib/csv';
import type { WavelogConfig, WavelogStation } from '../types';
import { Icon } from './icons';
import { Select } from './Select';

interface Props {
  onCsv: (table: CsvTable, fileName: string) => void;
}

type WlBusy = null | 'test' | 'fetch';

export function LogInput({ onCsv }: Props) {
  const { t, lang } = useT();
  const notify = useAppStore((s) => s.notify);
  const acceptLog = useAppStore((s) => s.acceptLog);
  const displayTz = useAppStore((s) => s.displayTz);
  const localYearBucket = useAppStore((s) => s.localYearBucket);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [tab, setTab] = useState<'upload' | 'wavelog'>('upload');
  const [dragOver, setDragOver] = useState(false);
  const [fileBusy, setFileBusy] = useState(false);

  const savedSession = useMemo(() => loadWavelogSession(), []);
  const [wlBase, setWlBase] = useState(savedSession?.baseUrl || '');
  const [wlKey, setWlKey] = useState(savedSession?.apiKey || '');
  const [wlVersion, setWlVersion] = useState<'v1' | 'v2'>(savedSession?.version || 'v1');
  const [wlStationIds, setWlStationIds] = useState<string[]>(
    savedSession?.stationIds?.length ? savedSession.stationIds : savedSession?.stationId ? [savedSession.stationId] : [],
  );
  const [wlStations, setWlStations] = useState<WavelogStation[]>([]);
  const [wlBusy, setWlBusy] = useState<WlBusy>(null);
  const [wlError, setWlError] = useState<string | null>(null);
  const [wlProgress, setWlProgress] = useState(0);
  const [showKey, setShowKey] = useState(false);

  const describeError = (err: unknown): string => {
    if (err instanceof LogParseError) return t(err.code, err.params || {});
    if (err instanceof WavelogError) {
      switch (err.code) {
        case 'auth':
          return t('import.errorAuth');
        case 'network':
          return `${t('import.errorNetwork')} ${t('import.errorCors')}`;
        case 'http':
          return t('import.errorHttp', {
            status: err.status ?? '?',
            detail: err.detail ? ` · ${err.detail}` : '',
          });
        case 'empty':
          return t('import.errorEmpty');
        case 'validation':
          return t('import.baseUrlInvalid');
        case 'badResponse':
        default:
          return t('import.errorBadResponse');
      }
    }
    return t('errors.readFailed', { detail: err instanceof Error ? err.message : String(err) });
  };

  const handleFiles = async (files: File[]) => {
    if (!files.length || fileBusy) return;
    setFileBusy(true);
    try {
      const result = await ingestLogFiles(files);
      if (result.kind === 'csv') {
        onCsv(result.table, result.fileName);
        return;
      }
      const year = acceptLog(result.qsos, {
        source: 'file',
        name: result.fileName,
        notices: result.notices,
      });
      if (year === null) {
        notify('error', 'errors.noQso');
        return;
      }
      if (result.fileCount > 1) {
        notify('success', 'landing.loadedFiles', {
          count: result.fileCount,
          qsos: formatInt(lang, result.qsos.length),
          duplicates: result.duplicateCount,
        });
      } else {
        notify('success', 'landing.loadedFile', { name: result.fileName });
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      if (err instanceof LogParseError) {
        notify('error', err.code, err.params || {});
      } else {
        notify('error', 'errors.readFailed', { detail: err instanceof Error ? err.message : String(err) });
      }
    } finally {
      setFileBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const onPick = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    void handleFiles(files);
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragOver(false);
    const files = Array.from(event.dataTransfer.files || []);
    void handleFiles(files);
  };

  const buildConfig = (): WavelogConfig => ({
    baseUrl: wlBase.trim(),
    apiKey: wlKey.trim(),
    version: wlVersion,
    stationId: wlVersion === 'v1' ? wlStationIds[0] || undefined : undefined,
    stationIds: wlVersion === 'v1' && wlStationIds.length ? wlStationIds : undefined,
  });

  const toggleStation = (id: string) => {
    setWlStationIds((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  };
  const allStationsSelected = wlStations.length > 0 && wlStations.every((s) => wlStationIds.includes(s.id));

  const runTest = async () => {
    if (wlBusy) return;
    setWlError(null);
    setWlBusy('test');
    try {
      const cfg = buildConfig();
      const stations = await testWavelogConnection(cfg);
      setWlStations(stations);
      if (wlVersion === 'v1') {
        const valid = wlStationIds.filter((id) => stations.some((s) => s.id === id));
        const nextIds = valid.length ? valid : stations[0] ? [stations[0].id] : [];
        setWlStationIds(nextIds);
        saveWavelogSession({ ...cfg, stationId: nextIds[0], stationIds: nextIds });
      } else {
        saveWavelogSession({ ...cfg, stationId: undefined, stationIds: undefined });
      }
      notify('success', 'import.connectionOk', { count: stations.length });
    } catch (err) {
      setWlStations([]);
      setWlError(describeError(err));
    } finally {
      setWlBusy(null);
    }
  };

  const runFetch = async () => {
    if (wlBusy) return;
    setWlError(null);
    if (wlVersion === 'v1' && !wlStationIds.length) {
      setWlError(t('import.errorStation'));
      return;
    }
    if (!wlBase.trim() || !wlKey.trim()) {
      setWlError(t('import.baseUrlInvalid'));
      return;
    }
    const cfg = buildConfig();
    setWlBusy('fetch');
    setWlProgress(0);
    try {
      const qsos = await fetchWavelogLog(cfg, (n) => setWlProgress(n));
      saveWavelogSession(cfg);
      let host = cfg.baseUrl;
      try {
        host = new URL(cfg.baseUrl).hostname;
      } catch {
        // keep raw value
      }
      const stationSuffix =
        wlVersion === 'v1' && wlStationIds.length > 1
          ? ` · ${t('import.stationCount', { count: wlStationIds.length })}`
          : '';
      const year = acceptLog(qsos, { source: 'wavelog', name: `${host}${stationSuffix}`, notices: [] });
      if (year === null) {
        setWlError(t('import.errorEmpty'));
        return;
      }
      const years = getLogYears(qsos, { tzMode: displayTz, localYearBucket }).length;
      notify('success', 'import.fetched', { count: qsos.length, years });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setWlError(describeError(err));
    } finally {
      setWlBusy(null);
    }
  };

  const clearSession = () => {
    clearWavelogSession();
    setWlKey('');
    setWlBase('');
    setWlStationIds([]);
    setWlStations([]);
    setWlError(null);
    setWlProgress(0);
    notify('success', 'import.cleared');
  };

  return (
    <div className="log-input">
      <div className="seg-tabs" role="tablist" aria-label={t('inputs.importTitle')}>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'upload'}
          className={`seg-tab ${tab === 'upload' ? 'is-active' : ''}`}
          onClick={() => setTab('upload')}
        >
          <Icon name="upload" size={16} />
          {t('landing.tabUpload')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'wavelog'}
          className={`seg-tab ${tab === 'wavelog' ? 'is-active' : ''}`}
          onClick={() => setTab('wavelog')}
        >
          <Icon name="globe" size={16} />
          {t('landing.tabWavelog')}
        </button>
      </div>

      {tab === 'upload' && (
        <div className="loginput-panel">
          <div
            className={`dropzone ${dragOver ? 'is-dragover' : ''} ${fileBusy ? 'is-busy' : ''}`}
            role="button"
            tabIndex={0}
            onClick={() => !fileBusy && fileInputRef.current?.click()}
            onKeyDown={(e) => {
              if ((e.key === 'Enter' || e.key === ' ') && !fileBusy) {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
          >
            <div className="dropzone__icon" aria-hidden="true">
              {fileBusy ? <span className="spinner" /> : <Icon name="upload" size={26} />}
            </div>
            <div className="dropzone__title">{fileBusy ? t('landing.uploading') : t('landing.uploadDrop')}</div>
            <div className="dropzone__hint">{t('landing.uploadHint')}</div>
            <div className="dropzone__format">{t('landing.formatNote')}</div>
            <input
              ref={fileInputRef}
              className="sr-only"
              type="file"
              accept=".adi,.adif,.adx,.cbr,.log,.cab,.csv,.tsv,.txt"
              multiple
              onChange={onPick}
              tabIndex={-1}
            />
          </div>

        </div>
      )}

      {tab === 'wavelog' && (
        <div className="loginput-panel wl-form">
          <div className="wl-form__grid">
            <label className="field field--wide">
              <span className="field__label">{t('import.baseUrl')}</span>
              <input
                className="input"
                type="url"
                inputMode="url"
                autoComplete="off"
                spellCheck={false}
                placeholder={t('import.baseUrlPlaceholder')}
                value={wlBase}
                onChange={(e) => setWlBase(e.target.value)}
                disabled={wlBusy !== null}
              />
            </label>
            <label className="field field--wide">
              <span className="field__label">{t('import.apiKey')}</span>
              <span className="input-affix">
                <input
                  className="input"
                  type={showKey ? 'text' : 'password'}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder={t('import.apiKeyPlaceholder')}
                  value={wlKey}
                  onChange={(e) => setWlKey(e.target.value)}
                  disabled={wlBusy !== null}
                />
                <button
                  type="button"
                  className="input-affix__btn"
                  onClick={() => setShowKey((v) => !v)}
                  aria-label={showKey ? t('import.apiKey') : t('import.apiKey')}
                  title={showKey ? t('common.close') : t('import.apiKey')}
                >
                  <Icon name={showKey ? 'eyeOff' : 'eye'} size={17} />
                </button>
              </span>
            </label>
            <label className="field field--wide">
              <span className="field__label">{t('import.version')}</span>
              <Select
                className="input select"
                value={wlVersion}
                onChange={(v) => {
                  setWlVersion(v as 'v1' | 'v2');
                  setWlStations([]);
                  setWlStationIds([]);
                  setWlError(null);
                }}
                disabled={wlBusy !== null}
                options={[
                  { value: 'v1', label: t('import.versionV1') },
                  { value: 'v2', label: t('import.versionV2') },
                ]}
              />
            </label>
            <div className="field field--wide">
              <div className="wl-stations__head">
                <span className="field__label">{t('import.station')}</span>
                {wlVersion === 'v1' && wlStations.length > 0 && (
                  <span className="wl-stations__tools">
                    <span>{t('import.selectedStations', { count: wlStationIds.length, total: wlStations.length })}</span>
                    <button
                      type="button"
                      className="wl-link-btn"
                      onClick={() => setWlStationIds(allStationsSelected ? [] : wlStations.map((s) => s.id))}
                      disabled={wlBusy !== null}
                    >
                      {allStationsSelected ? t('import.clearSelection') : t('import.selectAll')}
                    </button>
                  </span>
                )}
              </div>
              {wlVersion === 'v2' ? (
                <div className="wl-station-note">{t('import.v2NoStation')}</div>
              ) : wlStations.length === 0 ? (
                <div className="wl-station-note">
                  {wlStationIds.length > 0
                    ? t('import.stationSavedHint', { count: wlStationIds.length })
                    : t('import.stationPlaceholder')}
                </div>
              ) : (
                <div className="wl-station-list" role="group" aria-label={t('import.station')}>
                  {wlStations.map((st) => {
                    const checked = wlStationIds.includes(st.id);
                    const primary = st.callsign || st.name;
                    const meta = st.callsign ? `${st.name}${st.grid ? ` · ${st.grid}` : ''}` : st.grid || '';
                    return (
                      <label key={st.id} className={`wl-station ${checked ? 'is-checked' : ''}`}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleStation(st.id)}
                          disabled={wlBusy !== null}
                        />
                        <span className="wl-station__call">{primary}</span>
                        {meta && <span className="wl-station__meta">{meta}</span>}
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
          <p className="hint">{t('import.detectHint')}</p>
          {wlError && (
            <div className="inline-error" role="alert">
              <Icon name="close" size={15} />
              <span>{wlError}</span>
            </div>
          )}
          {wlBusy === 'fetch' && (
            <div className="wl-progress" aria-live="polite">
              <span className="spinner spinner--sm" />
              <span>
                {t('import.fetching')} {wlProgress > 0 ? `· ${wlProgress}` : ''}
              </span>
            </div>
          )}
          <div className="wl-form__actions">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => void runTest()}
              disabled={wlBusy !== null || !wlBase.trim() || !wlKey.trim()}
            >
              {wlBusy === 'test' ? <span className="spinner spinner--sm" /> : <Icon name="link" size={16} />}
              {wlBusy === 'test' ? t('import.testing') : t('import.testConnection')}
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void runFetch()}
              disabled={wlBusy !== null || !wlBase.trim() || !wlKey.trim()}
            >
              {wlBusy === 'fetch' ? <span className="spinner spinner--sm" /> : <Icon name="download" size={16} />}
              {t('import.fetchLog')}
            </button>
            <button type="button" className="btn btn-quiet btn-sm wl-clear" onClick={clearSession} disabled={wlBusy !== null}>
              {t('import.clearSession')}
            </button>
          </div>
          <div className="privacy-note">
            <Icon name="shield" size={15} />
            <span>{t('import.sessionNotice')}</span>
          </div>
        </div>
      )}
    </div>
  );
}
