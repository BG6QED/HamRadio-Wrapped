import { useEffect, useMemo, useState } from 'react';
import { useT } from '../hooks/useT';
import { useAppStore } from '../store/appStore';
import {
  CSV_FIELDS,
  csvToQsos,
  guessCsvMapping,
  previewTable,
  type CsvFieldKey,
  type CsvMapping,
  type CsvTable,
} from '../lib/csv';
import { LogParseError, parseErrorKey } from '../lib/parsers';
import { Icon } from './icons';
import { Select } from './Select';

interface Props {
  table: CsvTable;
  fileName: string;
  onClose: () => void;
}

export function CsvMapper({ table, fileName, onClose }: Props) {
  const { t } = useT();
  const acceptLog = useAppStore((s) => s.acceptLog);
  const navigate = useAppStore((s) => s.navigate);
  const notify = useAppStore((s) => s.notify);
  const [mapping, setMapping] = useState<CsvMapping>(() => guessCsvMapping(table.headers));
  const [error, setError] = useState<string | null>(null);
  const preview = useMemo(() => previewTable(table, 5), [table]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const setField = (key: CsvFieldKey, col: number | null) => {
    setError(null);
    setMapping((prev) => {
      const next = { ...prev };
      if (col === null || Number.isNaN(col)) delete next[key];
      else next[key] = col;
      return next;
    });
  };

  const submit = async () => {
    if (mapping.call === undefined) {
      setError(t('csv.missingCall'));
      return;
    }
    if (mapping.date === undefined) {
      setError(t('csv.missingDate'));
      return;
    }
    try {
      const parsed = csvToQsos(table, mapping);
      const year = await acceptLog(parsed.qsos, {
        source: 'csv',
        name: fileName,
        notices: parsed.notices,
      });
      if (year === null) {
        setError(t('csv.noRows'));
        return;
      }
      notify('success', 'landing.loadedFile', { name: fileName });
      navigate('wrapped');
      onClose();
    } catch (err) {
      if (err instanceof LogParseError) setError(t(parseErrorKey(err.code), err.params || {}));
      else setError(t('csv.parseFailed', { reason: err instanceof Error ? err.message : String(err) }));
    }
  };

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal csv-modal" role="dialog" aria-modal="true" aria-labelledby="csv-title">
        <header className="modal__head">
          <div>
            <div className="eyebrow">{t('brand.latin')}</div>
            <h2 id="csv-title" className="modal__title">
              {t('csv.title')}
            </h2>
            <p className="modal__lead">{t('csv.lead')}</p>
            <div className="modal__meta">
              {t('csv.fileInfo', { name: fileName, rows: table.rows.length, cols: table.headers.length })}
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label={t('common.close')}>
            <Icon name="close" size={18} />
          </button>
        </header>

        <section className="csv-section">
          <div className="section-label">{t('csv.preview')}</div>
          <div className="table-wrap">
            <table className="preview-table">
              <thead>
                <tr>
                  {table.headers.map((h, i) => (
                    <th key={`${h}-${i}`}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {preview.map((row, r) => (
                  <tr key={r}>
                    {table.headers.map((_, c) => (
                      <td key={c}>{row[c] || <span className="muted">—</span>}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="csv-section">
          <div className="section-label">{t('csv.mapping')}</div>
          <div className="mapping-grid">
            {CSV_FIELDS.map((field) => {
              const value = mapping[field.key];
              return (
                <label key={field.key} className={`field mapping-field ${field.required ? 'is-required' : ''}`}>
                  <span className="field__label">{t(field.labelKey)}</span>
                  <Select
                    className="input select"
                    value={value === undefined ? '' : String(value)}
                    onChange={(v) => setField(field.key, v === '' ? null : Number(v))}
                    options={[
                      { value: '', label: t('csv.ignore') },
                      ...table.headers.map((h, i) => ({ value: String(i), label: h })),
                    ]}
                  />
                </label>
              );
            })}
          </div>
        </section>

        {error && (
          <div className="inline-error" role="alert">
            <Icon name="close" size={15} />
            <span>{error}</span>
          </div>
        )}

        <footer className="modal__foot">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button type="button" className="btn btn-primary" onClick={submit}>
            {t('csv.import')}
            <Icon name="arrowRight" size={16} />
          </button>
        </footer>
      </div>
    </div>
  );
}
