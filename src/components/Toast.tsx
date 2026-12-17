import { useEffect } from 'react';
import { formatNotice, useAppStore } from '../store/appStore';
import { useT } from '../hooks/useT';
import { Icon } from './icons';

const ICON = {
  info: 'sparkle',
  success: 'check',
  error: 'close',
} as const;

export function Toast() {
  const notice = useAppStore((s) => s.notice);
  const clearNotice = useAppStore((s) => s.clearNotice);
  const lang = useAppStore((s) => s.lang);
  const { t } = useT();

  useEffect(() => {
    if (!notice) return;
    const id = window.setTimeout(
      () => {
        if (useAppStore.getState().notice?.id === notice.id) clearNotice();
      },
      notice.type === 'error' ? 5600 : 3600,
    );
    return () => window.clearTimeout(id);
  }, [notice, clearNotice]);

  if (!notice) return null;
  return (
    <div className={`toast toast--${notice.type}`} role={notice.type === 'error' ? 'alert' : 'status'} aria-live="polite">
      <span className="toast__badge" aria-hidden="true">
        <Icon name={ICON[notice.type]} size={15} />
      </span>
      <span className="toast__msg">{formatNotice(notice, lang)}</span>
      <button type="button" className="toast__close" onClick={clearNotice} aria-label={t('toast.dismiss')}>
        <Icon name="close" size={14} />
      </button>
    </div>
  );
}
