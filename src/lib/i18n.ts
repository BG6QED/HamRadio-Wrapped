import i18n from 'i18next';
import zhCN from '../locales/zh-CN.json';
import zhTW from '../locales/zh-TW.json';
import ja from '../locales/ja.json';
import en from '../locales/en.json';
import type { Lang } from '../types';

export const SUPPORTED_LANGS: Lang[] = ['zh-CN', 'zh-TW', 'ja', 'en'];

i18n.init({
  resources: {
    'zh-CN': { translation: zhCN },
    'zh-TW': { translation: zhTW },
    ja: { translation: ja },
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
  const lower = nav.toLowerCase();
  if (lower.startsWith('ja')) return 'ja';
  if (lower.startsWith('zh')) {
    if (lower.includes('hant') || lower.includes('tw') || lower.includes('hk') || lower.includes('mo')) return 'zh-TW';
    return 'zh-CN';
  }
  return 'en';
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
export function isZhLang(lang: Lang): boolean {
  return lang.startsWith('zh');
}

/** Pick a literal for the active language (for labels not yet in locale files). */
export function langPick(lang: Lang, cn: string, tw: string, ja: string, enText: string): string {
  switch (lang) {
    case 'zh-CN': return cn;
    case 'zh-TW': return tw;
    case 'ja': return ja;
    default: return enText;
  }
}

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
