import i18n from 'i18next';
import zhCN from '../locales/zh-CN.json';
import en from '../locales/en.json';
import type { Lang } from '../types';

export const SUPPORTED_LANGS: Lang[] = ['zh-CN', 'en'];

i18n.init({
  resources: {
    'zh-CN': { translation: zhCN },
    en: { translation: en },
  },
  lng: 'zh-CN',
  fallbackLng: 'zh-CN',
  initImmediate: false,
  interpolation: { escapeValue: false },
  returnNull: false,
});

export function detectLang(): Lang {
  try {
    const saved = localStorage.getItem('hw:lang');
    if (saved && SUPPORTED_LANGS.includes(saved as Lang)) return saved as Lang;
  } catch {
    // storage can be disabled in private mode; fall through to navigator
  }
  const nav = typeof navigator !== 'undefined' ? navigator.language : 'zh-CN';
  return nav.toLowerCase().startsWith('zh') ? 'zh-CN' : 'en';
}

/** Translate for non-React renderers. */
export function tr(lang: Lang, key: string, options: Record<string, unknown> = {}): string {
  return i18n.t(key, { lng: lang, ...options }) as string;
}

export default i18n;
