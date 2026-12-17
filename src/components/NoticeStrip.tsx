import { useEffect, useState } from 'react';
import { useT } from '../hooks/useT';
import type { ParseNotice } from '../types';
import { Icon } from './icons';

/** Non-blocking degradation notes from the parsers (e.g. unknown Cabrillo contest). */
export function NoticeStrip({ notices }: { notices: ParseNotice[] }) {
  const { t } = useT();
  const [dismissed, setDismissed] = useState(false);
  useEffect(() => setDismissed(false), [notices]);
  if (!notices.length || dismissed) return null;
  return (
    <div className="notice-strip" role="status">
      <span className="notice-strip__icon" aria-hidden="true">
        <Icon name="sparkle" size={15} />
      </span>
      <ul className="notice-strip__list">
        {notices.map((n, i) => (
          <li key={`${n.key}-${i}`}>{t(n.key, n.params)}</li>
        ))}
      </ul>
      <button
        type="button"
        className="icon-btn icon-btn--sm"
        onClick={() => setDismissed(true)}
        aria-label={t('common.close')}
      >
        <Icon name="close" size={14} />
      </button>
    </div>
  );
}
