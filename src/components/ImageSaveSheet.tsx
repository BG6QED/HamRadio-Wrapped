import { useEffect } from 'react';
import { useT } from '../hooks/useT';
import { Icon } from './icons';

export interface SaveSheetImage {
  /** data: URL of the generated PNG; empty while a gallery card is still rendering. */
  url: string;
  name: string;
}

export interface SaveSheetGallery {
  index: number;
  total: number;
  busy: boolean;
  onPrev: () => void;
  onNext: () => void;
}

interface Props {
  image: SaveSheetImage | null;
  gallery?: SaveSheetGallery | null;
  onClose: () => void;
}

/**
 * WeChat-only image viewer. MicroMessenger blocks anchor downloads, Web Share
 * and popups, but long-press on an <img> natively offers "save to album" and
 * "send to friend", so PNG exports opened in WeChat are shown here instead.
 */
export function ImageSaveSheet({ image, gallery, onClose }: Props) {
  const { t } = useT();

  useEffect(() => {
    if (!image) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [image, onClose]);

  if (!image) return null;
  return (
    <div
      className="wx-sheet"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="wx-sheet__card" role="dialog" aria-modal="true" aria-label={t('player.wechatSaveTitle')}>
        <div className="wx-sheet__head">
          <div className="wx-sheet__heading">
            <strong>{t('player.wechatSaveTitle')}</strong>
            {gallery && (
              <span className="wx-sheet__count">
                {t('player.wechatPage', { index: gallery.index + 1, total: gallery.total })}
              </span>
            )}
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label={t('common.close')}>
            <Icon name="close" size={18} />
          </button>
        </div>

        <div className="wx-sheet__stage">
          {image.url ? (
            <img className="wx-sheet__img" src={image.url} alt={image.name} />
          ) : null}
          {gallery?.busy && (
            <span className="wx-sheet__busy" role="status" aria-live="polite">
              <span className="spinner spinner--sm" aria-hidden="true" />
            </span>
          )}
        </div>

        <div className="wx-sheet__foot">
          <p className="wx-sheet__hint">{t('player.wechatSaveHint')}</p>
          {gallery && (
            <div className="wx-sheet__pager">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={gallery.onPrev}
                disabled={gallery.busy || gallery.index <= 0}
              >
                <Icon name="chevronLeft" size={15} />
                {t('player.wechatPrev')}
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={gallery.onNext}
                disabled={gallery.busy || gallery.index >= gallery.total - 1}
              >
                {t('player.wechatNext')}
                <Icon name="chevronRight" size={15} />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
