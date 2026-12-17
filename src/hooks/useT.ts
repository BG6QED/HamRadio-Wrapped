import { useAppStore } from '../store/appStore';
import { tr } from '../lib/i18n';

/** Reactive translate hook bound to the store's active language. */
export function useT() {
  const lang = useAppStore((s) => s.lang);
  const t = (key: string, params?: Record<string, unknown>): string => tr(lang, key, params);
  return { lang, t };
}
