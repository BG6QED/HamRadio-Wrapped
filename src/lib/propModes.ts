/**
 * PROP_MODE helpers shared by stats, insights and the canvas renderers.
 *
 * Logs in the wild carry the full ADIF 3.1.4 enumeration (RPT, LOS, BS, ECH,
 * IRL, INTERNET, GWAVE, F2, ION, ...) as well as free-text aliases such as
 * "METEOR SCATTER", "SIMPLEX", "中继" or "直频". Everything funnels through
 * `parsePropModes` so a QSO is counted once per canonical code.
 */

export const PROP_MODE_CODES = [
  'AS',
  'AUE',
  'AUR',
  'BS',
  'ECH',
  'EME',
  'ES',
  'F2',
  'FAI',
  'GWAVE',
  'INTERNET',
  'ION',
  'IRL',
  'LOS',
  'MS',
  'RPT',
  'RS',
  'SAT',
  'TEP',
  'TR',
] as const;

export type PropModeCode = (typeof PROP_MODE_CODES)[number];

const CODE_SET = new Set<string>(PROP_MODE_CODES);

/** Canonical aliases, keyed by normalised (uppercase, single-spaced) text. */
const ALIASES: Record<string, string> = {
  // Repeater / transponder
  REPEATER: 'RPT',
  REPEATERS: 'RPT',
  REP: 'RPT',
  RPT: 'RPT',
  TRANSPONDER: 'RPT',
  'FM REPEATER': 'RPT',
  "中继": "RPT",
  "中繼": "RPT",
  "中继转发": "RPT",
  "リピーター": "RPT",
  "レピーター": "RPT",
  // Simplex / direct / line of sight
  SIMPLEX: 'LOS',
  SIMP: 'LOS',
  'FM SIMPLEX': 'LOS',
  'FM DIRECT': 'LOS',
  DIRECT: 'LOS',
  "DIRECT RF": "LOS",
  "DIRECT RF TO RF": "LOS",
  "DIRECT FREQUENCY": "LOS",
  LOS: 'LOS',
  "LINE OF SIGHT": "LOS",
  "直频": "LOS",
  "直頻": "LOS",
  "视距": "LOS",
  "視距": "LOS",
  "直接通信": "LOS",
  "直接": "LOS",
  "見通し": "LOS",
  // Meteor scatter
  MS: 'MS',
  METEOR: 'MS',
  "METEOR SCATTER": "MS",
  METEORSCATTER: 'MS',
  "METEOR TRAIL": "MS",
  "METEOR BURST": "MS",
  MTR: 'MS',
  MET: 'MS',
  MSK: 'MS',
  MSK144: 'MS',
  'METEORIC SCATTER': 'MS',
  "流星散射": "MS",
  "流星余迹散射": "MS",
  "流星餘跡散射": "MS",
  "流星散乱": "MS",
  "流星バースト": "MS",
  // Aurora family
  AUR: 'AUR',
  AURORA: 'AUR',
  "极光": "AUR",
  "極光": "AUR",
  "オーロラ": "AUR",
  AUE: 'AUE',
  "AURORA E": "AUE",
  "AURORAL E": "AUE",
  "极光E": "AUE",
  "極光E": "AUE",
  "オーロラE": "AUE",
  // Sporadic E
  ES: 'ES',
  "SPORADIC E": "ES",
  SPORADIC: 'ES',
  "突发E": "ES",
  "突发E层": "ES",
  "突發E層": "ES",
  "スポラディックE": "ES",
  // F2 / ionosphere
  F2: 'F2',
  "F2 REFLECTION": "F2",
  "F2层反射": "F2",
  "F2層反射": "F2",
  ION: 'ION',
  IONOSCATTER: 'ION',
  "电离层散射": "ION",
  "電離層散射": "ION",
  "電離圏散乱": "ION",
  FAI: 'FAI',
  "FIELD ALIGNED IRREGULARITIES": "FAI",
  "FIELD-ALIGNED IRREGULARITY": "FAI",
  "FIELD ALIGNED IRREGULARITY": "FAI",
  "场向不规则体": "FAI",
  "場向不規則體": "FAI",
  // Troposphere / ground wave
  TR: 'TR',
  TROPO: 'TR',
  "TROPO SCATTER": "TR",
  TROPOSPHERIC: 'TR',
  "TROPOSPHERIC SCATTER": "TR",
  "TROPOSPHERIC DUCTING": "TR",
  "TROPO DUCTING": "TR",
  "对流层散射": "TR",
  "對流層散射": "TR",
  "対流圏散乱": "TR",
  GWAVE: 'GWAVE',
  "GROUND WAVE": "GWAVE",
  GW: 'GWAVE',
  "地波": "GWAVE",
  "地上波": "GWAVE",
  // Aircraft / rain / back scatter
  AS: 'AS',
  AIRCRAFT: 'AS',
  "AIRCRAFT SCATTER": "AS",
  "飞机散射": "AS",
  "飛機散射": "AS",
  "航空機散乱": "AS",
  RS: 'RS',
  RAIN: 'RS',
  "RAIN SCATTER": "RS",
  "雨散射": "RS",
  "雨散乱": "RS",
  BS: 'BS',
  "BACK SCATTER": "BS",
  BACKSCATTER: 'BS',
  "背向散射": "BS",
  // Satellite / EME
  SAT: 'SAT',
  SATELLITE: 'SAT',
  SATS: 'SAT',
  "卫星": "SAT",
  "衛星": "SAT",
  "サテライト": "SAT",
  EME: 'EME',
  MOONBOUNCE: 'EME',
  "MOON BOUNCE": "EME",
  "月面反射": "EME",
  "月球反射": "EME",
  // Trans-equatorial
  TEP: 'TEP',
  "TRANS EQUATORIAL": "TEP",
  "TRANS-EQUATORIAL": "TEP",
  "跨赤道": "TEP",
  "跨赤道传播": "TEP",
  // Internet-linked
  INTERNET: 'INTERNET',
  "INTERNET ASSISTED": "INTERNET",
  "网络转发": "INTERNET",
  "網路轉發": "INTERNET",
  "インターネット": "INTERNET",
  IRL: 'IRL',
  IRLP: 'IRL',
  ECH: 'ECH',
  ECHOLINK: 'ECH',
};

/** Uppercase, NFKC, strip bracketed notes, unify separators and whitespace. */
function normalizeText(raw: string): string {
  return raw
    .normalize('NFKC')
    .toUpperCase()
    .replace(/[（(【\[][^）)】\]]*[）)】\]]/g, ' ')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function matchSegment(segment: string): string | undefined {
  const key = normalizeText(segment);
  if (!key) return undefined;
  if (CODE_SET.has(key)) return key;
  return ALIASES[key];
}

/**
 * Parse one ADIF PROP_MODE value into canonical, de-duplicated codes.
 * Unknown alphanumeric tokens are kept as-is so the UI can still show them.
 */
export function parsePropModes(raw?: string | null): string[] {
  if (!raw) return [];
  const text = raw.normalize('NFKC').toUpperCase().trim();
  if (!text) return [];

  const out: string[] = [];
  const seen = new Set<string>();
  const push = (code: string) => {
    if (code && !seen.has(code)) {
      seen.add(code);
      out.push(code);
    }
  };

  // Whole string first: "METEOR SCATTER", "LINE OF SIGHT", "中继", "RPT".
  const whole = matchSegment(text);
  if (whole) {
    push(whole);
    return out;
  }

  const cleaned = text.replace(/[（(【\[][^）)】\]]*[）)】\]]/g, ' ');
  const parts = cleaned
    .split(/[;,/|+\\]+|\s+/)
    .map((part) => part.trim())
    .filter(Boolean);

  let i = 0;
  while (i < parts.length) {
    let matched = false;
    for (let span = Math.min(4, parts.length - i); span >= 1; span--) {
      const code = matchSegment(parts.slice(i, i + span).join(' '));
      if (code) {
        push(code);
        i += span;
        matched = true;
        break;
      }
    }
    if (matched) continue;
    const token = parts[i];
    if (/^[A-Z0-9]{1,12}$/.test(token)) push(token);
    i += 1;
  }
  return out;
}

/** Localized label for a canonical code; unknown codes fall back to the raw token. */
export function propModeLabel(t: (key: string) => string, mode: string): string {
  if (mode === 'OTHER') return t('scenes.propModes.other');
  if (CODE_SET.has(mode)) {
    const key = `scenes.propModes.modeNames.${mode}`;
    const name = t(key);
    if (name && name !== key) return name;
  }
  return mode;
}
