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

/**
 * Copy context. When the active window is a custom date range, narrative copy
 * switches to its period-neutral variant (a `<key>Custom` entry in the locale
 * files) so cards don't say "this year" for a 7-day range. Labels without a
 * variant fall back to the original wording. Canvas drawing and React renders
 * both set this synchronously immediately before translating, so there is no
 * interleaving between the two.
 */
let copyIsCustom = false;

export function setCopyWindow(kind: 'year' | 'custom' | null | undefined): void {
  copyIsCustom = kind === 'custom';
}

/** Translate for non-React renderers. */
export function tr(lang: Lang, key: string, options: Record<string, unknown> = {}): string {
  if (copyIsCustom) {
    const variantKey = `${key}Custom`;
    if (i18n.exists(variantKey, { lng: lang })) {
      return i18n.t(variantKey, { lng: lang, ...options }) as string;
    }
  }
  return i18n.t(key, { lng: lang, ...options }) as string;
}

export default i18n;
