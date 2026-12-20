/** Frequency / band helpers shared by ADIF, Cabrillo and CSV ingest. */

const BAND_ALIASES: Record<string, string> = {
  '1.8m': '160m',
  '3.5m': '80m',
  '7m': '40m',
  '14m': '20m',
  '21m': '15m',
  '28m': '10m',
  '50m': '6m',
  '144m': '2m',
  '432m': '70cm',
  '1296m': '23cm',
  '2400m': '13cm',
  '10ghz': '3cm',
  '24ghz': '1.25cm',
  '47000m': '6mm',
  '2200m': '2200m',
  '630m': '630m',
};

/** Canonical lower-case band label, e.g. "20M" → "20m", "70 cm" → "70cm". */
export function normalizeBand(raw?: string | null): string | undefined {
  if (raw == null) return undefined;
  let s = String(raw).trim().toLowerCase().replace(/\s+/g, '');
  if (!s) return undefined;
  s = s.replace('meters', 'm').replace('meter', 'm').replace('metres', 'm').replace('metre', 'm');
  s = s.replace('mhz', 'm').replace('ghz', 'g').replace('khz', 'k');
  if (BAND_ALIASES[s]) return BAND_ALIASES[s];
  if (/^\d+(\.\d+)?m$/.test(s)) return s;
  if (/^\d+(\.\d+)?cm$/.test(s)) return s;
  if (/^\d+(\.\d+)?mm$/.test(s)) return s;
  // Numbers like "20" in CSV band columns are metres.
  if (/^\d+(\.\d+)?$/.test(s)) return `${s}m`;
  return s;
}

/** Derives an amateur band from a frequency in MHz. */
export function freqMHzToBand(freq?: number): string | undefined {
  if (!freq || !Number.isFinite(freq) || freq <= 0) return undefined;
  const f = freq;
  const ranges: Array<[number, number, string]> = [
    [0.472, 0.479, '630m'],
    [1.8, 2.0, '160m'],
    [3.5, 4.0, '80m'],
    [5.06, 5.45, '60m'],
    [7.0, 7.3, '40m'],
    [10.1, 10.15, '30m'],
    [14.0, 14.35, '20m'],
    [18.068, 18.168, '17m'],
    [21.0, 21.45, '15m'],
    [24.89, 24.99, '12m'],
    [28.0, 29.7, '10m'],
    [40.0, 54.0, '6m'],
    [144.0, 148.0, '2m'],
    [222.0, 225.0, '1.25m'],
    [420.0, 450.0, '70cm'],
    [902.0, 928.0, '33cm'],
    [1240.0, 1325.0, '23cm'],
    [2300.0, 2450.0, '13cm'],
    [3300.0, 3500.0, '9cm'],
    [5650.0, 5925.0, '6cm'],
    [10000.0, 10500.0, '3cm'],
    [24000.0, 24500.0, '1.25cm'],
    [47000.0, 47200.0, '6mm'],
  ];
  for (const [lo, hi, band] of ranges) if (f >= lo && f <= hi) return band;
  return undefined;
}

/** Splits a band label into numeric value and unit, e.g. "70cm" → { value: "70", unit: "cm" }. */
export function splitBandLabel(name: string): { value: string; unit: string } {
  const m = name.trim().match(/^(\d+(?:\.\d+)?)\s*([a-zA-Z]+)$/);
  return m ? { value: m[1], unit: m[2] } : { value: name.trim(), unit: '' };
}

/** Display sorting: lower frequencies first, then unknown names at the end. */
export function bandSortValue(name: string): number {
  const m = name.match(/^(\d+(?:\.\d+)?)(m|cm|mm)$/);
  if (!m) return Number.MAX_SAFE_INTEGER;
  const n = Number(m[1]);
  if (m[2] === 'm') return n * 1000; // mm
  if (m[2] === 'cm') return n * 10; // mm
  return n;
}
