import type { Lang } from '../types';

/**
 * Chinese mainland amateur callsign district/province mapping.
 *
 * Callsign form: B + station-kind letter + district digit + 2–3 letter suffix.
 * The first suffix letter selects the province inside a district, per the MIIT
 * amateur callsign allocation table (双字母与三字母号段首字母相同).
 */
export type ChinaProvinceCode =
  | 'BJ' | 'TJ' | 'HE' | 'SX' | 'NM'
  | 'LN' | 'JL' | 'HL'
  | 'SH' | 'JS' | 'ZJ' | 'AH' | 'FJ' | 'JX' | 'SD'
  | 'HA' | 'HB' | 'HN' | 'GD' | 'GX' | 'HI'
  | 'CQ' | 'SC' | 'GZ' | 'YN' | 'XZ'
  | 'SN' | 'GS' | 'QH' | 'NX' | 'XJ';

export type ChinaSpecialRegion = 'HK' | 'MO' | 'TW';

export type ChinaCallOrigin =
  | { kind: 'province'; code: ChinaProvinceCode }
  | { kind: 'region'; region: ChinaSpecialRegion };

interface ProvinceNames {
  zh: string;
  tw: string;
  ja: string;
  en: string;
}

const PROVINCES: Record<ChinaProvinceCode, ProvinceNames> = {
  BJ: { zh: '北京', tw: '北京', ja: '北京', en: 'Beijing' },
  TJ: { zh: '天津', tw: '天津', ja: '天津', en: 'Tianjin' },
  HE: { zh: '河北', tw: '河北', ja: '河北', en: 'Hebei' },
  SX: { zh: '山西', tw: '山西', ja: '山西', en: 'Shanxi' },
  NM: { zh: '内蒙古', tw: '內蒙古', ja: '内モンゴル', en: 'Inner Mongolia' },
  LN: { zh: '辽宁', tw: '遼寧', ja: '遼寧', en: 'Liaoning' },
  JL: { zh: '吉林', tw: '吉林', ja: '吉林', en: 'Jilin' },
  HL: { zh: '黑龙江', tw: '黑龍江', ja: '黒竜江', en: 'Heilongjiang' },
  SH: { zh: '上海', tw: '上海', ja: '上海', en: 'Shanghai' },
  JS: { zh: '江苏', tw: '江蘇', ja: '江蘇', en: 'Jiangsu' },
  ZJ: { zh: '浙江', tw: '浙江', ja: '浙江', en: 'Zhejiang' },
  AH: { zh: '安徽', tw: '安徽', ja: '安徽', en: 'Anhui' },
  FJ: { zh: '福建', tw: '福建', ja: '福建', en: 'Fujian' },
  JX: { zh: '江西', tw: '江西', ja: '江西', en: 'Jiangxi' },
  SD: { zh: '山东', tw: '山東', ja: '山東', en: 'Shandong' },
  HA: { zh: '河南', tw: '河南', ja: '河南', en: 'Henan' },
  HB: { zh: '湖北', tw: '湖北', ja: '湖北', en: 'Hubei' },
  HN: { zh: '湖南', tw: '湖南', ja: '湖南', en: 'Hunan' },
  GD: { zh: '广东', tw: '廣東', ja: '広東', en: 'Guangdong' },
  GX: { zh: '广西', tw: '廣西', ja: '広西', en: 'Guangxi' },
  HI: { zh: '海南', tw: '海南', ja: '海南', en: 'Hainan' },
  CQ: { zh: '重庆', tw: '重慶', ja: '重慶', en: 'Chongqing' },
  SC: { zh: '四川', tw: '四川', ja: '四川', en: 'Sichuan' },
  GZ: { zh: '贵州', tw: '貴州', ja: '貴州', en: 'Guizhou' },
  YN: { zh: '云南', tw: '雲南', ja: '雲南', en: 'Yunnan' },
  XZ: { zh: '西藏', tw: '西藏', ja: 'チベット', en: 'Tibet' },
  SN: { zh: '陕西', tw: '陝西', ja: '陝西', en: 'Shaanxi' },
  GS: { zh: '甘肃', tw: '甘肅', ja: '甘粛', en: 'Gansu' },
  QH: { zh: '青海', tw: '青海', ja: '青海', en: 'Qinghai' },
  NX: { zh: '宁夏', tw: '寧夏', ja: '寧夏', en: 'Ningxia' },
  XJ: { zh: '新疆', tw: '新疆', ja: '新疆', en: 'Xinjiang' },
};

const DISTRICT_PROVINCES: Record<string, Array<[string, ChinaProvinceCode]>> = {
  '1': [['X', 'BJ']],
  '2': [['H', 'HL'], ['P', 'JL'], ['X', 'LN']],
  '3': [['F', 'TJ'], ['L', 'NM'], ['R', 'HE'], ['X', 'SX']],
  '4': [['H', 'SH'], ['P', 'SD'], ['X', 'JS']],
  '5': [['H', 'ZJ'], ['P', 'JX'], ['X', 'FJ']],
  '6': [['H', 'AH'], ['P', 'HA'], ['X', 'HB']],
  '7': [['H', 'HN'], ['P', 'GD'], ['X', 'GX'], ['Z', 'HI']],
  '8': [['F', 'SC'], ['L', 'CQ'], ['R', 'GZ'], ['X', 'YN']],
  '9': [['F', 'SN'], ['L', 'GS'], ['R', 'NX'], ['X', 'QH']],
  '0': [['F', 'XJ'], ['L', 'XZ']],
};

const SPECIAL_CALLS: Array<{ re: RegExp; region: ChinaSpecialRegion }> = [
  { re: /^VR2/, region: 'HK' },
  { re: /^XX9/, region: 'MO' },
  { re: /^B[VWX]/, region: 'TW' },
  { re: /^B[MOPQ][0-9]/, region: 'TW' },
];

/** Parses mainland province / HK-MO-TW origin from a British-style amateur call. */
export function chinaCallOrigin(call?: string | null): ChinaCallOrigin | undefined {
  if (!call) return undefined;
  const clean = String(call).toUpperCase().replace(/[^A-Z0-9/]/g, '');
  const segments = clean.split('/').filter(Boolean);
  if (!segments.length) return undefined;

  for (const seg of segments) {
    for (const item of SPECIAL_CALLS) {
      if (item.re.test(seg)) return { kind: 'region', region: item.region };
    }
  }

  for (const seg of segments) {
    // Only standard calls with a station-kind letter can map to a province.
    // CRAC event calls such as B4CRA / B6CRA omit that letter and stay "China".
    const m = seg.match(/^B([A-LR-Z])([0-9])([A-Z]{2,3})$/);
    if (!m) continue;
    const rules = DISTRICT_PROVINCES[m[2]];
    if (!rules) continue;
    const first = m[3][0];
    const hit = rules.find(([end]) => first <= end);
    if (hit) return { kind: 'province', code: hit[1] };
  }
  return undefined;
}

export function localizeChinaProvince(code: ChinaProvinceCode, lang: Lang | string): string {
  const names = PROVINCES[code];
  if (lang === 'en') return names.en;
  if (lang === 'ja') return names.ja;
  if (lang === 'zh-TW') return names.tw;
  return names.zh;
}
