/**
 * Lightweight DXCC / country localisation table for the wrapped narrative.
 * Source strings in ADIF vary in casing ("JAPAN" / "Japan"); we canonicalise
 * them first, then localise for display. Unknown entities fall back to a
 * clean title-cased version of the source string so new DXCC entities never
 * break rendering; DXCC entity names also receive Chinese labels from the
 * local DXCC reference when available.
 */
import { dxccEntityByName } from './dxcc';
import { chinaCallOrigin, localizeChinaProvince, type ChinaProvinceCode } from './china';
import zhTwNames from '../data/zh-tw-names.json';
import jaNames from '../data/country-ja.json';

interface CountryName {
  en: string;
  zh: string;
}

const C = (en: string, zh: string): CountryName => ({ en, zh });

export const COUNTRIES: Record<string, CountryName> = {
  JAPAN: C('Japan', '日本'),
  CHINA: C('China', '中国'),
  INDONESIA: C('Indonesia', '印度尼西亚'),
  'EUROPEAN RUSSIA': C('European Russia', '俄罗斯欧洲部分'),
  'ASIATIC RUSSIA': C('Asiatic Russia', '俄罗斯亚洲部分'),
  'UNITED STATES OF AMERICA': C('United States of America', '美国'),
  'REPUBLIC OF KOREA': C('Republic of Korea', '韩国'),
  AUSTRALIA: C('Australia', '澳大利亚'),
  BRAZIL: C('Brazil', '巴西'),
  'TAIWAN, CHINA': C('Taiwan, China', '中国台湾'),
  THAILAND: C('Thailand', '泰国'),
  ARGENTINA: C('Argentina', '阿根廷'),
  ITALY: C('Italy', '意大利'),
  'FEDERAL REPUBLIC OF GERMANY': C('Federal Republic of Germany', '德国'),
  'HONG KONG, CHINA': C('Hong Kong, China', '中国香港'),
  KAZAKHSTAN: C('Kazakhstan', '哈萨克斯坦'),
  PHILIPPINES: C('Philippines', '菲律宾'),
  POLAND: C('Poland', '波兰'),
  UKRAINE: C('Ukraine', '乌克兰'),
  FRANCE: C('France', '法国'),
  SPAIN: C('Spain', '西班牙'),
  'REPUBLIC OF SOUTH AFRICA': C('Republic of South Africa', '南非'),
  FINLAND: C('Finland', '芬兰'),
  'EAST MALAYSIA': C('East Malaysia', '马来西亚东部'),
  ROMANIA: C('Romania', '罗马尼亚'),
  AUSTRIA: C('Austria', '奥地利'),
  INDIA: C('India', '印度'),
  'NEW ZEALAND': C('New Zealand', '新西兰'),
  SLOVENIA: C('Slovenia', '斯洛文尼亚'),
  GREECE: C('Greece', '希腊'),
  'BOSNIA-HERZEGOVINA': C('Bosnia-Herzegovina', '波斯尼亚和黑塞哥维那'),
  'BOSNIA AND HERZEGOVINA': C('Bosnia-Herzegovina', '波斯尼亚和黑塞哥维那'),
  KOSOVO: C('Kosovo', '科索沃'),
  'REPUBLIC OF KOSOVO': C('Kosovo', '科索沃'),
  'ST. HELENA': C('St. Helena', '圣赫勒拿'),
  'SAINT HELENA': C('St. Helena', '圣赫勒拿'),
  HUNGARY: C('Hungary', '匈牙利'),
  NORWAY: C('Norway', '挪威'),
  SWEDEN: C('Sweden', '瑞典'),
  SWITZERLAND: C('Switzerland', '瑞士'),
  'CZECH REPUBLIC': C('Czech Republic', '捷克'),
  CHILE: C('Chile', '智利'),
  'WEST MALAYSIA': C('West Malaysia', '马来西亚西部'),
  'VIET NAM': C('Viet Nam', '越南'),
  BULGARIA: C('Bulgaria', '保加利亚'),
  NETHERLANDS: C('Netherlands', '荷兰'),
  ESTONIA: C('Estonia', '爱沙尼亚'),
  BELARUS: C('Belarus', '白俄罗斯'),
  CROATIA: C('Croatia', '克罗地亚'),
  ENGLAND: C('England', '英格兰'),
  URUGUAY: C('Uruguay', '乌拉圭'),
  HAWAII: C('Hawaii', '夏威夷'),
  DENMARK: C('Denmark', '丹麦'),
  LITHUANIA: C('Lithuania', '立陶宛'),
  BELGIUM: C('Belgium', '比利时'),
  'SLOVAK REPUBLIC': C('Slovak Republic', '斯洛伐克'),
  MONGOLIA: C('Mongolia', '蒙古'),
  'FIJI ISLANDS': C('Fiji Islands', '斐济'),
  GUAM: C('Guam', '关岛'),
  LATVIA: C('Latvia', '拉脱维亚'),
  SINGAPORE: C('Singapore', '新加坡'),
  'NEW CALEDONIA': C('New Caledonia', '新喀里多尼亚'),
  ISRAEL: C('Israel', '以色列'),
  'MAURITIUS ISLAND': C('Mauritius Island', '毛里求斯'),
  SARDINIA: C('Sardinia', '撒丁岛'),
  KUWAIT: C('Kuwait', '科威特'),
  'CANARY ISLANDS': C('Canary Islands', '加那利群岛'),
  'UNITED ARAB EMIRATES': C('United Arab Emirates', '阿拉伯联合酋长国'),
  PAKISTAN: C('Pakistan', '巴基斯坦'),
  KYRGYZSTAN: C('Kyrgyzstan', '吉尔吉斯斯坦'),
  MEXICO: C('Mexico', '墨西哥'),
  'NORTH MACEDONIA': C('North Macedonia', '北马其顿'),
  PARAGUAY: C('Paraguay', '巴拉圭'),
  'BALEARIC ISLANDS': C('Balearic Islands', '巴利阿里群岛'),
  MOLDOVA: C('Moldova', '摩尔多瓦'),
  SERBIA: C('Serbia', '塞尔维亚'),
  UZBEKISTAN: C('Uzbekistan', '乌兹别克斯坦'),
  OGASAWARA: C('Ogasawara', '小笠原群岛'),
  TURKEY: C('Turkey', '土耳其'),
  ALASKA: C('Alaska', '阿拉斯加'),
  'SRI LANKA': C('Sri Lanka', '斯里兰卡'),
  ECUADOR: C('Ecuador', '厄瓜多尔'),
  SCOTLAND: C('Scotland', '苏格兰'),
  'RODRIGUEZ ISLAND': C('Rodriguez Island', '罗德里格斯岛'),
  CORSICA: C('Corsica', '科西嘉岛'),
  CANADA: C('Canada', '加拿大'),
  'REUNION ISLAND': C('Reunion Island', '留尼汪'),
  PORTUGAL: C('Portugal', '葡萄牙'),
  'SAUDI ARABIA': C('Saudi Arabia', '沙特阿拉伯'),
  KENYA: C('Kenya', '肯尼亚'),
  ZIMBABWE: C('Zimbabwe', '津巴布韦'),
  OMAN: C('Oman', '阿曼'),
  CYPRUS: C('Cyprus', '塞浦路斯'),
  SAMOA: C('Samoa', '萨摩亚'),
  BAHRAIN: C('Bahrain', '巴林'),
  KALININGRAD: C('Kaliningrad', '加里宁格勒'),
  WALES: C('Wales', '威尔士'),
  IRELAND: C('Ireland', '爱尔兰'),
  QATAR: C('Qatar', '卡塔尔'),
  ZAMBIA: C('Zambia', '赞比亚'),
  BANGLADESH: C('Bangladesh', '孟加拉国'),
  LUXEMBOURG: C('Luxembourg', '卢森堡'),
  AZORES: C('Azores', '亚速尔群岛'),
  VANUATU: C('Vanuatu', '瓦努阿图'),
  'MARIANA ISLANDS': C('Mariana Islands', '马里亚纳群岛'),
  'MACAO, CHINA': C('Macao, China', '中国澳门'),
  ROTUMA: C('Rotuma', '罗图马'),
  MALAWI: C('Malawi', '马拉维'),
  'MARSHALL ISLANDS': C('Marshall Islands', '马绍尔群岛'),
  JORDAN: C('Jordan', '约旦'),
  'FRENCH POLYNESIA': C('French Polynesia', '法属波利尼西亚'),
  'ISLE OF MAN': C('Isle of Man', '马恩岛'),
  LEBANON: C('Lebanon', '黎巴嫩'),
  DODECANESE: C('Dodecanese', '佐泽卡尼索斯'),
  'NORFOLK ISLAND': C('Norfolk Island', '诺福克岛'),
  MONTENEGRO: C('Montenegro', '黑山'),
  'PAPUA NEW GUINEA': C('Papua New Guinea', '巴布亚新几内亚'),
  'CEUTA & MELILLA': C('Ceuta & Melilla', '休达和梅利利亚'),
  'AGALEGA & SAINT BRANDON ISLANDS': C('Agalega & Saint Brandon Islands', '阿加莱加和圣布兰登群岛'),
  TAJIKISTAN: C('Tajikistan', '塔吉克斯坦'),
  'MADEIRA ISLANDS': C('Madeira Islands', '马德拉群岛'),
  ANGOLA: C('Angola', '安哥拉'),
  ARMENIA: C('Armenia', '亚美尼亚'),
  MALDIVES: C('Maldives', '马尔代夫'),
  'WESTERN KIRIBATI': C('Western Kiribati', '西基里巴斯'),
  AZERBAIJAN: C('Azerbaijan', '阿塞拜疆'),
  ALBANIA: C('Albania', '阿尔巴尼亚'),
  BRUNEI: C('Brunei', '文莱'),
  'NORTHERN IRELAND': C('Northern Ireland', '北爱尔兰'),
  'DEMOCRATIC PEOPLES REPUBLIC OF KOREA': C('Democratic People\'s Republic of Korea', '朝鲜'),
  'REPUBLIC OF THE PHILIPPINES': C('Philippines', '菲律宾'),
  'FED REP OF GERMANY': C('Federal Republic of Germany', '德国'),
  'FED. REP. GERMANY': C('Federal Republic of Germany', '德国'),
  'FED REP GERMANY': C('Federal Republic of Germany', '德国'),
  'CZECHIA': C('Czech Republic', '捷克'),
  'VIETNAM': C('Viet Nam', '越南'),
  'SOUTH KOREA': C('Republic of Korea', '韩国'),
  'KOREA': C('Republic of Korea', '韩国'),
  'RUSSIA': C('Russia', '俄罗斯'),
  'SCOTLAND, UK': C('Scotland', '苏格兰'),
  'UNITED KINGDOM': C('United Kingdom', '英国'),
  'GREAT BRITAIN': C('United Kingdom', '英国'),
  'USA': C('United States of America', '美国'),
  'UNITED STATES': C('United States of America', '美国'),
  'GERMANY': C('Germany', '德国'),
  'THE NETHERLANDS': C('Netherlands', '荷兰'),
  'TÜRKIYE': C('Turkey', '土耳其'),
  'TURKIYE': C('Turkey', '土耳其'),
  'HONG KONG': C('Hong Kong, China', '中国香港'),
  'MACAO': C('Macao, China', '中国澳门'),
  'MACAU': C('Macao, China', '中国澳门'),
  'TAIWAN': C('Taiwan, China', '中国台湾'),
  'PALESTINE': C('Palestine', '巴勒斯坦'),
};

const ALIASES: Record<string, string> = {
  'FED REP OF GERMANY': 'FEDERAL REPUBLIC OF GERMANY',
  'FEDERAL REPUBLIC OF GERMANY': 'FEDERAL REPUBLIC OF GERMANY',
  GERMANY: 'FEDERAL REPUBLIC OF GERMANY',
  'SOUTH KOREA': 'REPUBLIC OF KOREA',
  KOREA: 'REPUBLIC OF KOREA',
  'REPUBLIC OF KOREA': 'REPUBLIC OF KOREA',
  VIETNAM: 'VIET NAM',
  CZECHIA: 'CZECH REPUBLIC',
  TAIWAN: 'TAIWAN, CHINA',
  'TAIWAN, CHINA': 'TAIWAN, CHINA',
  'HONG KONG': 'HONG KONG, CHINA',
  'HONG KONG, CHINA': 'HONG KONG, CHINA',
  MACAU: 'MACAO, CHINA',
  MACAO: 'MACAO, CHINA',
  'MACAO, CHINA': 'MACAO, CHINA',
  USA: 'UNITED STATES OF AMERICA',
  'UNITED STATES': 'UNITED STATES OF AMERICA',
  'UNITED STATES OF AMERICA': 'UNITED STATES OF AMERICA',
  'TÜRKIYE': 'TURKEY',
  TURKIYE: 'TURKEY',
  TURKEY: 'TURKEY',
  RUSSIA: 'RUSSIA',
  UK: 'UNITED KINGDOM',
  'GREAT BRITAIN': 'UNITED KINGDOM',
};

function titleCase(input: string): string {
  const minor = new Set(['of', 'the', 'and', 'in', 'on', 'for', 'de', 'la']);
  return input
    .toLowerCase()
    .split(/\s+/)
    .map((word, index) =>
      word
        .split('-')
        .map((part, partIndex) =>
          partIndex > 0 || (index > 0 && minor.has(part)) ? part : part.charAt(0).toUpperCase() + part.slice(1),
        )
        .join('-'),
    )
    .join(' ');
}

export interface LocalizedCountry {
  key: string;
  en: string;
  zh: string;
}

/** Returns canonical, non-empty country data or undefined for placeholder values. */
export function resolveCountry(raw?: string | null): LocalizedCountry | undefined {
  if (!raw) return undefined;
  const cleaned = String(raw)
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[-–—\s]+|[-–—\s]+$/g, '')
    .trim();
  if (!cleaned || /^none$/i.test(cleaned) || /^unknown$/i.test(cleaned) || /^n\/?a$/i.test(cleaned)) return undefined;

  const upper = cleaned.toUpperCase();
  const key = ALIASES[upper] ?? upper;
  const known = COUNTRIES[key];
  if (known) return { key, en: known.en, zh: known.zh };
  const entity = dxccEntityByName(cleaned);
  if (entity) return { key: entity.en.toUpperCase(), en: entity.en, zh: entity.zh };
  const display = titleCase(cleaned);
  return { key, en: display, zh: display };
}

export function localizeCountry(raw: string | undefined | null, lang: string): string | undefined {
  const resolved = resolveCountry(raw);
  if (!resolved) return undefined;
  if (lang === 'ja') {
    return (jaNames as Record<string, string>)[resolved.en.toUpperCase()] ?? resolved.en;
  }
  if (lang === 'zh-TW') {
    return (zhTwNames as Record<string, string>)[resolved.zh] ?? resolved.zh;
  }
  return lang.toLowerCase().startsWith('zh') ? resolved.zh : resolved.en;
}

function isChinaCountry(raw: string | undefined | null): boolean {
  const resolved = resolveCountry(raw);
  return !resolved || resolved.key === 'CHINA' || resolved.zh === '中国';
}

/** Mainland province for a QSO whose country is China; special regions stay regions. */
export function chinaProvinceForQso(country: string | undefined | null, call: string | undefined | null): ChinaProvinceCode | undefined {
  const origin = chinaCallOrigin(call);
  if (!origin || origin.kind !== 'province') return undefined;
  return isChinaCountry(country) ? origin.code : undefined;
}

/**
 * Best display place for a contact: Chinese mainland callsigns resolve to their
 * province, while HK/Macao/Taiwan callsigns and all other countries keep their
 * localized country label.
 */
export function localizePlace(country: string | undefined | null, call: string | undefined | null, lang: string): string | undefined {
  const origin = chinaCallOrigin(call);
  if (origin && isChinaCountry(country)) {
    if (origin.kind === 'province') return localizeChinaProvince(origin.code, lang);
    const regionCountry =
      origin.region === 'HK' ? 'Hong Kong, China' : origin.region === 'MO' ? 'Macao, China' : 'Taiwan, China';
    return localizeCountry(regionCountry, lang);
  }
  return localizeCountry(country, lang);
}

