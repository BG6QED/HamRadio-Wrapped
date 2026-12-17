import satellites from '../data/satellites.json';

interface SatelliteRecord {
  displayName: string;
  noradId: number;
  aliases: string[];
}

export interface NormalizedSatellite {
  displayName: string;
  noradId?: number;
  matched: boolean;
}

function norm(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

const aliasIndex = new Map<string, SatelliteRecord>();
for (const sat of satellites as SatelliteRecord[]) {
  aliasIndex.set(norm(sat.displayName), sat);
  for (const alias of sat.aliases) aliasIndex.set(norm(alias), sat);
}

/**
 * Resolves SAT_NAME variants (TEVEL1, TEVEL-1, tevel 1 …) to one display name.
 * Unknown names are preserved verbatim — never dropped and never an error.
 */
export function normalizeSatelliteName(raw?: string | null): NormalizedSatellite | undefined {
  if (!raw) return undefined;
  const trimmed = String(raw).trim();
  if (!trimmed || /^[-–—]+$/.test(trimmed)) return undefined;
  const hit = aliasIndex.get(norm(trimmed));
  if (hit) return { displayName: hit.displayName, noradId: hit.noradId, matched: true };
  return { displayName: trimmed.replace(/\s+/g, ' '), matched: false };
}
