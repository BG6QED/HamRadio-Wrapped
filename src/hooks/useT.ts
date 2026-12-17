import { useAppStore } from '../store/appStore';
import { setCopyWindow, tr } from '../lib/i18n';

/** Reactive translate hook bound to the store's active language and time window. */
export function useT() {
  const lang = useAppStore((s) => s.lang);
  const windowKind = useAppStore((s) => s.wrappedWindow?.kind);
  const t = (key: string, params?: Record<string, unknown>): string => {
    setCopyWindow(windowKind);
    return tr(lang, key, params);
  };
  return { lang, t };
}
