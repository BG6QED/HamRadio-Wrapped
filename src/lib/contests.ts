import type { Lang } from '../types';

/**
 * Contest identifiers arrive as free-form ADIF CONTEST_ID values or Cabrillo
 * CONTEST headers ("CQ-WW-SSB", "CQWWCW", "ARRL-FIELD-DAY", "IARU-HF"…).
 * Normalise them into a stable key and a readable label; unknown contests keep
 * their original wording rather than being dropped.
 */
export function normalizeContestId(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  const id = raw
    .trim()
    .toUpperCase()
    .replace(/[\s_]+/g, '-')
    .replace(/[^A-Z0-9/-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
  return id || undefined;
}

const RULES: Array<{ re: RegExp; base: string }> = [
  { re: /ARRL[-_]?(FD|FIELD[-_]?DAY)|FIELD[-_]?DAY/, base: 'ARRL Field Day' },
  { re: /ARRL[-_]?DX/, base: 'ARRL DX' },
  { re: /ARRL[-_]?10/, base: 'ARRL 10m' },
  { re: /ARRL[-_]?VHF/, base: 'ARRL VHF' },
  { re: /ARRL[-_]?160/, base: 'ARRL 160m' },
  { re: /ARRL[-_]?SS/, base: 'ARRL Sweepstakes' },
  { re: /CQ[-_]?WW[-_]?VHF|CQVHF/, base: 'CQ WW VHF' },
  { re: /CQ[-_]?WW[-_]?160|CQ[-_]?160|CQ160/, base: 'CQ 160m' },
  { re: /CQ[-_]?WW|CQWW/, base: 'CQ WW' },
  { re: /CQ[-_]?WPX|CQWPX/, base: 'CQ WPX' },
  { re: /CQ[-_]?MM|CQMM/, base: 'CQ MM' },
  { re: /IARU/, base: 'IARU HF' },
  { re: /RSGB[-_]?IOTA|(^|-)IOTA/, base: 'RSGB IOTA' },
  { re: /RSGB[-_]?FIELD/, base: 'RSGB Field Day' },
  { re: /ALL[-_]?ASIAN/, base: 'All Asian' },
  { re: /JIDX/, base: 'JIDX' },
  { re: /WAE/, base: 'WAE' },
  { re: /WW[-_]?DIGI|FT8[-_]?ROUNDUP|FT4[-_]?ROUNDUP/, base: 'WW Digi' },
  { re: /POTA/, base: 'POTA' },
  { re: /SOTA/, base: 'SOTA' },
  { re: /RDA/, base: 'RDA' },
  { re: /IOTA/, base: 'IOTA' },
];

function modeSuffix(id: string): string {
  if (/(^|-)SSB($|-)|CQWWSSB|CQWPXSSB|PHONE/.test(id)) return 'SSB';
  if (/(^|-)CW($|-)|CQWWCW|CQWPXCW/.test(id)) return 'CW';
  if (/(^|-)RTTY($|-)|CQWWRTTY|CQWPXRTTY/.test(id)) return 'RTTY';
  if (/(^|-)FT8($|-)|FT8/.test(id)) return 'FT8';
  if (/(^|-)FT4($|-)|FT4/.test(id)) return 'FT4';
  if (/(^|-)DIGI(TAL)?($|-)|DIGITAL/.test(id)) return 'Digital';
  return '';
}

export function contestLabel(id: string, lang: Lang): string {
  const key = normalizeContestId(id) || id;
  const rule = RULES.find((r) => r.re.test(key));
  const suffix = modeSuffix(key);
  if (rule) {
    if (rule.base.includes(suffix) || !suffix) return rule.base;
    return `${rule.base} ${suffix}`;
  }
  // Unknown contest: keep the organiser's wording readable.
  const cleaned = key.replace(/[-/]+/g, ' ').replace(/\s+/g, ' ').trim();
  void lang;
  return cleaned || key;
}
