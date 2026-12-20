import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useT } from '../hooks/useT';
import { useAppStore } from '../store/appStore';
import { awardFromFile } from '../lib/awards';
import type { AwardImage } from '../types';
import { Icon } from './icons';
import { Select } from './Select';

function BitmapThumb({ award }: { award: AwardImage }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const cw = canvas.width;
    const ch = canvas.height;
    ctx.clearRect(0, 0, cw, ch);
    // Cover-fit the bitmap inside the thumbnail frame.
    const scale = Math.max(cw / award.bitmap.width, ch / award.bitmap.height);
    const w = award.bitmap.width * scale;
    const h = award.bitmap.height * scale;
    ctx.drawImage(award.bitmap, (cw - w) / 2, (ch - h) / 2, w, h);
  }, [award]);
  return <canvas ref={ref} width={320} height={220} className="award-thumb" aria-hidden="true" />;
}

export function AwardManager() {
  const { t, lang } = useT();
  const awards = useAppStore((s) => s.awards);
  const addAwards = useAppStore((s) => s.addAwards);
  const removeAward = useAppStore((s) => s.removeAward);
  const updateAward = useAppStore((s) => s.updateAward);
  const notify = useAppStore((s) => s.notify);
  const years = useAppStore((s) => s.years);
  const anchorYear = useAppStore((s) => s.data?.window.anchorYear ?? new Date().getFullYear());
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const onPick = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (!files.length || busy) return;

    setBusy(true);
    const accepted: AwardImage[] = [];
    let failed = 0;
    for (const file of files) {
      try {
        accepted.push(await awardFromFile(file));
      } catch (err) {
        failed += 1;
        const key = err instanceof Error && err.message.startsWith('awardsError') ? err.message : 'awardsErrorRead';
        if (failed <= 3) notify('error', key);
      }
    }
    setBusy(false);
    if (accepted.length) {
      addAwards(accepted);
      notify('success', 'landing.awardsLoaded', { count: accepted.length });
    }
  };

  const yearOptions = [...new Set([...years, anchorYear])].sort((a, b) => a - b);

  return (
    <div className="award-manager">
      <div className="award-manager__bar">
        <div className="award-manager__hint">
          <Icon name="image" size={16} />
          <span>{t('landing.awardsHint')}</span>
        </div>
        <div className="award-manager__actions">
          {awards.length > 0 && (
            <span className="award-count">{t('landing.awardsCount', { count: awards.length })}</span>
          )}
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
          >
            {busy ? <span className="spinner spinner--sm" /> : <Icon name="plus" size={15} />}
            {t('landing.awardsAdd')}
          </button>
          <input
            ref={inputRef}
            className="sr-only"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            multiple
            onChange={(e) => void onPick(e)}
            tabIndex={-1}
          />
        </div>
      </div>

      {awards.length === 0 ? (
        <div className="award-empty">
          <div className="award-empty__mark" aria-hidden="true">
            <Icon name="image" size={26} />
          </div>
          <p>{t('landing.awardsEmpty')}</p>
        </div>
      ) : (
        <div className="award-grid">
          {awards.map((award) => {
            const caption = lang.startsWith('zh') ? award.captionZh || '' : award.captionEn || '';
            const yearValue = award.year === undefined ? '' : String(award.year);
            return (
              <article key={award.id} className="award-item">
                <div className="award-item__frame">
                  <BitmapThumb award={award} />
                </div>
                <div className="award-item__body">
                  <div className="award-item__name" title={award.name}>
                    {award.name}
                  </div>
                  <div className="award-item__row">
                    <label className="award-item__year">
                      <span className="sr-only">{t('common.year')}</span>
                      <Select
                        className="input select select--sm"
                        value={yearValue}
                        onChange={(v) =>
                          updateAward(award.id, { year: v === '' ? null : Number(v) })
                        }
                        options={[
                          { value: '', label: t('landing.awardsYearAll') },
                          ...yearOptions.map((y) => ({
                            value: String(y),
                            label: t('landing.awardsYear', { year: y }),
                          })),
                        ]}
                      />
                    </label>
                    <button
                      type="button"
                      className="icon-btn icon-btn--sm icon-btn--danger"
                      onClick={() => removeAward(award.id)}
                      aria-label={t('landing.awardsRemove')}
                      title={t('landing.awardsRemove')}
                    >
                      <Icon name="trash" size={15} />
                    </button>
                  </div>
                  <input
                    className="input input--sm award-item__caption"
                    type="text"
                    value={caption}
                    placeholder={t('landing.awardsDefaultCaption')}
                    onChange={(e) =>
                      updateAward(
                        award.id,
                        lang.startsWith('zh')
                          ? { captionZh: e.target.value }
                          : { captionEn: e.target.value },
                      )
                    }
                  />
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
