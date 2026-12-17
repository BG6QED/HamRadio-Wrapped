import { useEffect } from 'react';
import { useT } from '../hooks/useT';
import { useAppStore } from '../store/appStore';
import { AwardManager } from './AwardManager';
import { Icon } from './icons';

/** Modal wrapper around AwardManager so awards can be edited from the player too. */
export function AwardsModal() {
  const { t } = useT();
  const open = useAppStore((s) => s.awardsDialogOpen);
  const mode = useAppStore((s) => s.awardsDialogMode);
  const close = useAppStore((s) => s.closeAwardsDialog);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, close]);

  if (!open) return null;
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="modal awards-modal" role="dialog" aria-modal="true" aria-labelledby="awards-title">
        <header className="modal__head">
          <div>
            <div className="eyebrow">{t('brand.latin')}</div>
            <h2 id="awards-title" className="modal__title">
              {t('landing.awardsTitle')}
            </h2>
            <p className="modal__lead">{t('landing.awardsLead')}</p>
          </div>
          <button type="button" className="icon-btn" onClick={() => close()} aria-label={t('common.close')}>
            <Icon name="close" size={18} />
          </button>
        </header>
        <AwardManager />
        <footer className="modal__foot">
          <div className="privacy-note privacy-note--inline">
            <Icon name="shield" size={15} />
            <span>{t('landing.trust')}</span>
          </div>
          <button type="button" className="btn btn-primary" onClick={() => close(mode === 'player')}>
            {mode === 'player' ? t('player.awardsUpdated') : t('common.close')}
            <Icon name="arrowRight" size={16} />
          </button>
        </footer>
      </div>
    </div>
  );
}
