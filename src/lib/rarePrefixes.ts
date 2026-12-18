import raw from '../data/rarePrefixes.json';
import type { NormalizedQSO, RarePrefixWorked } from '../types';
import { dxccEntity, inferDxccFromCall } from './dxcc';

interface RareRankRef {
  rank: number;
  prefix: string;
}

/** DXCC entity code → position on the rarity ranking (1 = rarest). */
const RARITY = raw as unknown as Record<string, RareRankRef>;

/** Only entities inside the top N of the rarity ranking count as "rare prefixes". */
export const RARE_PREFIX_MAX_RANK = 100;

export interface RarePrefixResult {
  /** Distinct rare-prefix entities worked in the window, rarest first. */
  worked: RarePrefixWorked[];
  /** QSO count that landed on a rare-prefix entity. */
  qsoCount: number;
}

function resolveDxcc(q: NormalizedQSO): number | undefined {
  if (q.dxcc && q.dxcc > 0) return q.dxcc;
  return inferDxccFromCall(q.call)?.code;
}

/**
 * Matches every QSO in the window against the DXCC rarity ranking. Entities in
 * the top {@link RARE_PREFIX_MAX_RANK} are kept, grouped per entity and sorted
 * rarest-first; the count counts every QSO on those entities.
 */
export function computeRarePrefixes(qsos: NormalizedQSO[]): RarePrefixResult {
  interface Bucket {
    ref: RareRankRef;
    code: number;
    count: number;
    calls: Set<string>;
    firstDate: string;
    firstKey: string;
    firstCall: string;
  }
  const map = new Map<number, Bucket>();
  let qsoCount = 0;

  for (const q of qsos) {
    const code = resolveDxcc(q);
    if (code === undefined) continue;
    const ref = RARITY[String(code)];
    if (!ref || ref.rank > RARE_PREFIX_MAX_RANK) continue;
    qsoCount += 1;
    const key = `${q.qsoDate}T${q.timeOn || '000000'}`;
    let bucket = map.get(code);
    if (!bucket) {
      bucket = {
        ref,
        code,
        count: 0,
        calls: new Set<string>(),
        firstDate: q.qsoDate,
        firstKey: key,
        firstCall: q.call,
      };
      map.set(code, bucket);
    }
    bucket.count += 1;
    bucket.calls.add(q.call);
    if (key < bucket.firstKey) {
      bucket.firstKey = key;
      bucket.firstDate = q.qsoDate;
      bucket.firstCall = q.call;
    }
  }

  const worked: RarePrefixWorked[] = [...map.values()]
    .map((b) => {
      const entity = dxccEntity(b.code);
      return {
        rank: b.ref.rank,
        prefix: b.ref.prefix,
        dxcc: b.code,
        entityEn: entity?.en ?? b.ref.prefix,
        entityZh: entity?.zh,
        call: b.firstCall,
        calls: [...b.calls].sort(),
        count: b.count,
        qsoDate: b.firstDate,
      };
    })
    .sort((a, b) => a.rank - b.rank || b.count - a.count);

  return { worked, qsoCount };
}
