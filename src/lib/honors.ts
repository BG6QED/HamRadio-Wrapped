import type {
  ActivationStats,
  AwardProgress,
  AwardsProgress,
  BandPointSlice,
  BandPointStats,
  ConfirmationStats,
  HonorsStats,
  NormalizedQSO,
  PotaProgress,
  ZoneStats,
} from '../types';
import { normalizeBand } from './band';

/** Bands that count for DXCC Challenge band-points (160 m–6 m, excluding 60 m). */
const CHALLENGE_BANDS = ['160m', '80m', '40m', '30m', '20m', '17m', '15m', '12m', '10m', '6m'] as const;
const CHALLENGE_SET = new Set<string>(CHALLENGE_BANDS);

/** 50 US states; DC counts as Maryland under ARRL WAS rules. */
const US_STATES = new Set([
  'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'FL', 'GA', 'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME',
  'MD', 'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ', 'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA',
  'RI', 'SC', 'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY',
]);

/** VUCC starts at 50 MHz (6 m) and goes up through the microwave bands. */
const VHF_BANDS = new Set([
  '6m', '4m', '2m', '1.25m', '70cm', '33cm', '23cm', '13cm', '9cm', '6cm', '3cm', '1.25cm', '6mm', '4mm', '2.5mm', '2mm', '1mm',
]);

const MODE_GROUPS = ['CW', 'Phone', 'Digital'] as const;

function entityKeyOf(q: NormalizedQSO): string | undefined {
  return q.dxcc ? `dxcc:${q.dxcc}` : q.country ? `country:${q.country}` : undefined;
}

function modeGroupOf(q: NormalizedQSO): (typeof MODE_GROUPS)[number] | undefined {
  const mode = (q.submode || q.mode || '').toUpperCase();
  if (!mode || mode === 'UNKNOWN') return undefined;
  if (mode === 'CW') return 'CW';
  if (mode === 'SSB' || mode === 'FM' || mode === 'AM' || mode === 'PHONE' || mode === 'USB' || mode === 'LSB') return 'Phone';
  return 'Digital';
}

function isVhfQso(q: NormalizedQSO): boolean {
  const band = q.band ? normalizeBand(q.band) : undefined;
  if (band && VHF_BANDS.has(band)) return true;
  return q.freq !== undefined && q.freq >= 50;
}

/**
 * VUCC counts Maidenhead fields (4-character squares, e.g. `ON80`), not the
 * 6/8-character sub-squares many loggers store (e.g. `ON80ce`). Collapsing to
 * the 4-character square keeps one grid from being counted several times.
 */
export function vuccGrid(grid?: string | null): string | undefined {
  if (!grid) return undefined;
  const cleaned = String(grid).trim().toUpperCase().replace(/\s+/g, '');
  const m = cleaned.match(/^([A-R]{2}[0-9]{2})/);
  return m ? m[1] : undefined;
}

interface VuccBucket {
  worked: Set<string>;
  confirmed: Set<string>;
  lotw: Set<string>;
}

function addGridToBucket(bucket: VuccBucket, grid: string, confirmed: boolean, lotw: boolean): void {
  bucket.worked.add(grid);
  if (confirmed) bucket.confirmed.add(grid);
  if (lotw) bucket.lotw.add(grid);
}

function addVuccGrid(
  map: Map<string, VuccBucket>,
  band: string,
  grid: string,
  confirmed: boolean,
  lotw: boolean,
): void {
  let bucket = map.get(band);
  if (!bucket) {
    bucket = { worked: new Set(), confirmed: new Set(), lotw: new Set() };
    map.set(band, bucket);
  }
  addGridToBucket(bucket, grid, confirmed, lotw);
}

/**
 * VUCC is a single-band award: pick the band with the most worked squares.
 * Ties prefer the band with more confirmed grids, then the lower frequency.
 */
function bestVuccBand(map: Map<string, VuccBucket>): { band: string; bucket: VuccBucket } | undefined {
  let best: { band: string; bucket: VuccBucket } | undefined;
  for (const [band, bucket] of map) {
    if (bucket.worked.size === 0) continue;
    if (
      !best ||
      bucket.worked.size > best.bucket.worked.size ||
      (bucket.worked.size === best.bucket.worked.size &&
        (bucket.confirmed.size > best.bucket.confirmed.size ||
          (bucket.confirmed.size === best.bucket.confirmed.size &&
            (bucket.lotw.size > best.bucket.lotw.size ||
              (bucket.lotw.size === best.bucket.lotw.size && vuccBandRank(band) < vuccBandRank(best.band))))))
    ) {
      best = { band, bucket };
    }
  }
  return best;
}

/** Award levels. Once a level is reached the row advances to the next one. */
const DXCC_LEVELS = [100, 150, 200, 250, 300, 350, 400];
const IOTA_LEVELS = [100, 200, 500, 1000];
const POTA_LEVELS = [10, 100, 1000];

/**
 * ARRL VUCC rule 1(b)/3: the qualifying credit count and endorsement step
 * depend on the band. 50/144 MHz and Satellite need 100 credits (+25),
 * 222/432 MHz need 50 (+10), 902/1296 MHz need 25 (+5), 2.3 GHz 10 (+5),
 * and 3.4 GHz and above 5 (+5).
 */
function vuccMilestones(band?: string): number[] {
  const shf = band && /^(9cm|6cm|3cm|1\.25cm|6mm|4mm|2\.5mm|2mm|1mm)$/.test(band);
  const base =
    band === '1.25m' || band === '70cm' ? 50
      : band === '33cm' || band === '23cm' ? 25
        : band === '13cm' ? 10
          : shf ? 5
            : 100;
  const step = base === 100 ? 25 : base === 50 ? 10 : 5;
  const levels: number[] = [];
  for (let n = base; n <= 1000; n += step) levels.push(n);
  return levels;
}

/**
 * The next award level above the worked count, plus the highest level already
 * reached (0 when none). Falls back to the single `target` for older data.
 */
export function awardStep(progress: {
  worked: number;
  target: number;
  milestones?: number[];
}): { target: number; achieved: number } {
  const levels = progress.milestones?.length ? [...progress.milestones].sort((a, b) => a - b) : [progress.target];
  let achieved = 0;
  let target = levels[0];
  for (let i = 0; i < levels.length; i++) {
    if (progress.worked < levels[i]) {
      target = levels[i];
      break;
    }
    achieved = levels[i];
    target = levels[i + 1] ?? levels[i];
  }
  return { target, achieved };
}

const VUCC_BAND_ORDER = ['6m', '4m', '2m', '1.25m', '70cm', '33cm', '23cm', '13cm', '9cm', '6cm', '3cm', '1.25cm', '6mm', '4mm', '2.5mm', '2mm', '1mm'];
const vuccBandRank = (band: string): number => {
  const i = VUCC_BAND_ORDER.indexOf(band);
  return i < 0 ? VUCC_BAND_ORDER.length : i;
};

function mostCommon<T>(map: Map<T, number>): T | undefined {
  let best: T | undefined;
  let bestCount = 0;
  for (const [key, count] of map) {
    if (count > bestCount) {
      best = key;
      bestCount = count;
    }
  }
  return best;
}

function sliceList(
  keys: readonly string[],
  sets: Map<string, { worked: Set<string>; confirmed: Set<string>; lotw: Set<string> }>,
): BandPointSlice[] {
  return keys.map((key) => {
    const s = sets.get(key);
    return {
      key,
      worked: s?.worked.size || 0,
      confirmed: s?.confirmed.size || 0,
      lotwConfirmed: s?.lotw.size || 0,
    };
  });
}

function addSlot(
  map: Map<string, { worked: Set<string>; confirmed: Set<string>; lotw: Set<string> }>,
  key: string,
  entity: string,
  confirmed: boolean,
  lotw: boolean,
): void {
  let bucket = map.get(key);
  if (!bucket) {
    bucket = { worked: new Set(), confirmed: new Set(), lotw: new Set() };
    map.set(key, bucket);
  }
  bucket.worked.add(entity);
  if (confirmed) bucket.confirmed.add(entity);
  if (lotw) bucket.lotw.add(entity);
}

function sumWorked(slices: BandPointSlice[]): number {
  return slices.reduce((n, s) => n + s.worked, 0);
}

function sumConfirmed(slices: BandPointSlice[]): number {
  return slices.reduce((n, s) => n + s.confirmed, 0);
}

function sumLotw(slices: BandPointSlice[]): number {
  return slices.reduce((n, s) => n + s.lotwConfirmed, 0);
}

/**
 * Pure honours/confirmation pass. Runs in one linear scan so multi-year logs
 * with tens of thousands of QSOs stay cheap and allocation-light.
 */
export function computeHonors(qsos: NormalizedQSO[]): HonorsStats {
  let hasConfirmationFields = false;
  let confirmedQso = 0;
  let lotwQso = 0;
  let eqslQso = 0;
  let cardQso = 0;

  const workedEntities = new Set<string>();
  const confirmedEntities = new Set<string>();
  const lotwEntities = new Set<string>();

  const bandSlots = new Map<string, { worked: Set<string>; confirmed: Set<string>; lotw: Set<string> }>();
  const modeSlots = new Map<string, { worked: Set<string>; confirmed: Set<string>; lotw: Set<string> }>();
  for (const band of CHALLENGE_BANDS) bandSlots.set(band, { worked: new Set(), confirmed: new Set(), lotw: new Set() });
  for (const mode of MODE_GROUPS) modeSlots.set(mode, { worked: new Set(), confirmed: new Set(), lotw: new Set() });

  const cqSet = new Set<number>();
  const ituSet = new Set<number>();

  let stateFieldSeen = false;
  const workedStates = new Set<string>();
  const confirmedStates = new Set<string>();
  const lotwStates = new Set<string>();

  const groundVucc = new Map<string, VuccBucket>();
  // ARRL VUCC rule 4(b): crossband contacts are allowed only for the Satellite
  // award, so all satellite grids share one bucket instead of per-band buckets.
  const satVucc: VuccBucket = { worked: new Set(), confirmed: new Set(), lotw: new Set() };

  let iotaSeen = false;
  const workedIota = new Set<string>();
  const confirmedIota = new Set<string>();
  const lotwIota = new Set<string>();

  const workedParks = new Set<string>();
  const activatedParks = new Set<string>();

  const callCounts = new Map<string, number>();
  const gridCounts = new Map<string, number>();
  const sessionCounts = new Map<string, { call: string; grid: string; count: number }>();
  const multiOpCounts = new Map<string, number>();

  for (const q of qsos) {
    const qsl = q.qsl;
    const qslPresent = Boolean(qsl && (qsl.lotwRcvd !== undefined || qsl.eqslRcvd !== undefined || qsl.qslRcvd !== undefined));
    if (qslPresent) hasConfirmationFields = true;
    const isLotw = qsl?.lotwRcvd === true;
    const isEqsl = qsl?.eqslRcvd === true;
    const isCard = qsl?.qslRcvd === true;
    const isConfirmed = isLotw || isEqsl || isCard;
    // ARRL's e-QSL policy rejects electronic confirmations for DXCC, WAS, VUCC
    // and WAC; only LoTW and paper cards count. IOTA/POTA have their own rules
    // and still accept eQSL, so those rows keep the broader `isConfirmed`.
    const isArrlConfirmed = isLotw || isCard;

    if (isConfirmed) confirmedQso++;
    if (isLotw) lotwQso++;
    if (isEqsl) eqslQso++;
    if (isCard) cardQso++;

    const entity = entityKeyOf(q);
    if (entity) {
      workedEntities.add(entity);
      if (isArrlConfirmed) confirmedEntities.add(entity);
      if (isLotw) lotwEntities.add(entity);

      const band = q.band ? normalizeBand(q.band) : undefined;
      if (band && CHALLENGE_SET.has(band)) addSlot(bandSlots, band, entity, isArrlConfirmed, isLotw);
      const modeGroup = modeGroupOf(q);
      if (modeGroup) addSlot(modeSlots, modeGroup, entity, isArrlConfirmed, isLotw);
    }

    if (q.cqZone !== undefined && q.cqZone >= 1 && q.cqZone <= 40) cqSet.add(q.cqZone);
    if (q.ituZone !== undefined && q.ituZone >= 1 && q.ituZone <= 90) ituSet.add(q.ituZone);

    if (q.state) {
      stateFieldSeen = true;
      let st = q.state.toUpperCase();
      if (st === 'DC') st = 'MD';
      if (US_STATES.has(st)) {
        workedStates.add(st);
        if (isArrlConfirmed) confirmedStates.add(st);
        if (isLotw) lotwStates.add(st);
      }
    }

    const satName = q.satName?.trim();
    const vuccBand = q.band ? normalizeBand(q.band) : undefined;
    // VUCC_GRIDS can contain multiple exchanged grids while GRIDSQUARE is empty
    // or contains only one of them. Collapse every locator to its 4-character
    // square before adding it to the appropriate award bucket.
    const qsoGrids = new Set<string>();
    for (const grid of q.vuccGrids ?? []) {
      const grid4 = vuccGrid(grid);
      if (grid4) qsoGrids.add(grid4);
    }
    const primaryGrid4 = vuccGrid(q.gridsquare);
    if (primaryGrid4) qsoGrids.add(primaryGrid4);
    for (const grid4 of qsoGrids) {
      if (isVhfQso(q)) {
        // Ground VHF+ contacts and satellite contacts are separate VUCC awards.
        // Satellite pools every band (crossband is permitted for Satellite only).
        if (satName) addGridToBucket(satVucc, grid4, isArrlConfirmed, isLotw);
        else addVuccGrid(groundVucc, vuccBand ?? 'vhf', grid4, isArrlConfirmed, isLotw);
      } else if (satName && !vuccBand) {
        // A satellite QSO without a band still counts as a satellite contact.
        addGridToBucket(satVucc, grid4, isArrlConfirmed, isLotw);
      }
    }

    if (q.iota) {
      iotaSeen = true;
      workedIota.add(q.iota);
      if (isConfirmed) confirmedIota.add(q.iota);
      if (isLotw) lotwIota.add(q.iota);
    }

    for (const ref of q.potaRefs ?? (q.potaRef ? [q.potaRef] : [])) workedParks.add(ref);
    for (const ref of q.myPotaRefs ?? (q.myPotaRef ? [q.myPotaRef] : [])) activatedParks.add(ref);

    // STATION_CALLSIGN / MY_CALL is the actual station identity and is the
    // only source for portable/expedition calls. OPERATOR is the list of
    // human operators and must NOT be treated as a portable call: a slash-
    // joined OPERATOR (BI1NWO/BH9DWE/BI1MHK) means multiple operators.
    const stationCall = (q.stationCallsign || '').trim().toUpperCase();
    const operator = (q.operator || '').trim().toUpperCase();
    const grid = (q.myGridsquare || '').trim().toUpperCase();
    if (stationCall) callCounts.set(stationCall, (callCounts.get(stationCall) || 0) + 1);
    if (grid) gridCounts.set(grid, (gridCounts.get(grid) || 0) + 1);
    if (stationCall) {
      const key = `${stationCall}|${grid}`;
      const cur = sessionCounts.get(key);
      if (cur) cur.count++;
      else sessionCounts.set(key, { call: stationCall, grid, count: 1 });
    }
    // Multi-operator: two or more callsigns joined by '/' in OPERATOR.
    if (operator) {
      const segs = operator.split('/').filter(Boolean);
      if (segs.length >= 2) multiOpCounts.set(operator, (multiOpCounts.get(operator) || 0) + 1);
    }
  }

  // Portable / expedition sessions: a station callsign with a slash or
  // different from the primary call, or the primary call from a non-home grid.
  const primaryCall = mostCommon(callCounts);
  const primaryGrid = mostCommon(gridCounts);
  let portableQsoCount = 0;
  let activationCount = 0;
  const activationGrids = new Set<string>();
  const portableCallMap = new Map<string, { count: number; grids: Set<string> }>();
  for (const session of sessionCounts.values()) {
    const callPortable = session.call.includes('/') || (primaryCall !== undefined && session.call !== primaryCall);
    const gridMoved = Boolean(session.grid && primaryGrid && session.grid !== primaryGrid);
    if (!callPortable && !gridMoved) continue;
    portableQsoCount += session.count;
    activationCount++;
    if (session.grid) activationGrids.add(session.grid);
    if (callPortable) {
      let pc = portableCallMap.get(session.call);
      if (!pc) {
        pc = { count: 0, grids: new Set() };
        portableCallMap.set(session.call, pc);
      }
      pc.count += session.count;
      if (session.grid) pc.grids.add(session.grid);
    }
  }
  const portableCalls = [...portableCallMap.entries()]
    .map(([call, v]) => ({ call, count: v.count, grids: [...v.grids].sort() }))
    .sort((a, b) => b.count - a.count || a.call.localeCompare(b.call));
  const multiOps = [...multiOpCounts.entries()]
    .map(([call, count]) => ({ call, count }))
    .sort((a, b) => b.count - a.count || a.call.localeCompare(b.call));

  const perBand = sliceList(CHALLENGE_BANDS, bandSlots);
  const perMode = sliceList(MODE_GROUPS, modeSlots);
  const bandPoints: BandPointStats = {
    worked: sumWorked(perBand),
    confirmed: sumConfirmed(perBand),
    lotwConfirmed: sumLotw(perBand),
    perBand,
    modeWorked: sumWorked(perMode),
    modeConfirmed: sumConfirmed(perMode),
    modeLotwConfirmed: sumLotw(perMode),
    perMode,
  };

  const confirmations: ConfirmationStats = {
    hasData: hasConfirmationFields,
    totalQso: qsos.length,
    confirmedQso,
    lotwQso,
    eqslQso,
    cardQso,
    workedDxcc: workedEntities.size,
    confirmedDxcc: confirmedEntities.size,
    lotwDxcc: lotwEntities.size,
  };

  const zones: ZoneStats = {
    cqZones: [...cqSet].sort((a, b) => a - b),
    ituZones: [...ituSet].sort((a, b) => a - b),
  };

  const activations: ActivationStats = {
    portableQsoCount,
    portableCalls,
    multiOps,
    activationCount,
    activationGrids: [...activationGrids].sort(),
    activatedParks: [...activatedParks].sort(),
    workedParks: [...workedParks].sort(),
  };

  const dxcc: AwardProgress = {
    target: 100,
    worked: workedEntities.size,
    confirmed: confirmedEntities.size,
    lotw: lotwEntities.size,
    milestones: DXCC_LEVELS,
  };
  const awards: AwardsProgress = { dxcc };
  if (stateFieldSeen) {
    awards.was = {
      target: 50,
      worked: workedStates.size,
      confirmed: confirmedStates.size,
      lotw: lotwStates.size,
      milestones: [50],
    };
  }
  const groundBest = bestVuccBand(groundVucc);
  if (groundBest) {
    awards.vucc = {
      target: 100,
      worked: groundBest.bucket.worked.size,
      confirmed: groundBest.bucket.confirmed.size,
      lotw: groundBest.bucket.lotw.size,
      band: groundBest.band,
      milestones: vuccMilestones(groundBest.band),
    };
  }
  if (satVucc.worked.size > 0) {
    awards.satelliteVucc = {
      target: 100,
      worked: satVucc.worked.size,
      confirmed: satVucc.confirmed.size,
      lotw: satVucc.lotw.size,
      // Satellite is one crossband award; no single band applies.
      milestones: vuccMilestones(),
    };
  }
  if (iotaSeen) {
    awards.iota = {
      target: 100,
      worked: workedIota.size,
      confirmed: confirmedIota.size,
      lotw: lotwIota.size,
      milestones: IOTA_LEVELS,
    };
  }
  if (workedParks.size > 0 || activatedParks.size > 0) {
    awards.pota = {
      target: 100,
      worked: workedParks.size,
      activated: activatedParks.size,
      milestones: POTA_LEVELS,
    };
  }

  const hasAwardsMeta = Boolean(awards.was || awards.vucc || awards.satelliteVucc || awards.iota || awards.pota);
  const hasData = Boolean(
    confirmations.hasData ||
      bandPoints.worked > 0 ||
      bandPoints.modeWorked > 0 ||
      zones.cqZones.length > 0 ||
      zones.ituZones.length > 0 ||
      activations.activationCount > 0 ||
      activations.activatedParks.length > 0 ||
      activations.workedParks.length > 0 ||
      hasAwardsMeta,
  );

  return { confirmations, bandPoints, zones, activations, awards, hasData };
}

/**
 * Awards are lifetime achievements, so progress must come from the whole log.
 * Keep that lifelong progress, but attach the selected year's distinct count
 * as a plain statistic (`thisYear`) shown separately — never as a progress bar.
 */
export function mergeAwardsWithYear(career: AwardsProgress, year: AwardsProgress): AwardsProgress {
  const attach = <T extends AwardProgress | PotaProgress>(base: T, yearAward: T | undefined): T => ({
    ...base,
    thisYear: yearAward?.worked ?? 0,
  });
  const out: AwardsProgress = { dxcc: attach(career.dxcc, year.dxcc) };
  if (career.was) out.was = attach(career.was, year.was);
  if (career.vucc) out.vucc = attach(career.vucc, year.vucc);
  if (career.satelliteVucc) out.satelliteVucc = attach(career.satelliteVucc, year.satelliteVucc);
  if (career.iota) out.iota = attach(career.iota, year.iota);
  if (career.pota) out.pota = attach(career.pota, year.pota);
  return out;
}

interface AwardRowView {
  key: 'dxcc' | 'was' | 'vucc' | 'satelliteVucc' | 'iota' | 'pota';
  labelKey: string;
  worked: number;
  /** Next award level (the row advances past levels already reached). */
  target: number;
  achieved: number;
  confirmed: number;
  lotw: number;
  band?: string;
  activated?: number;
  /** Distinct entities/grids/parks worked in the selected year. */
  thisYear?: number;
}

/** Stable display order for award-progress rows across web UI and story scenes. */
export function awardRowsOf(awards: AwardsProgress): AwardRowView[] {
  const dxccStep = awardStep(awards.dxcc);
  const rows: AwardRowView[] = [
    {
      key: 'dxcc',
      labelKey: 'scenes.honors.awardDxcc',
      worked: awards.dxcc.worked,
      target: dxccStep.target,
      achieved: dxccStep.achieved,
      confirmed: awards.dxcc.confirmed,
      lotw: awards.dxcc.lotw,
      thisYear: awards.dxcc.thisYear,
    },
  ];
  const add = (key: AwardRowView['key'], labelKey: string, progress: AwardProgress) => {
    const step = awardStep(progress);
    rows.push({
      key,
      labelKey,
      worked: progress.worked,
      target: step.target,
      achieved: step.achieved,
      confirmed: progress.confirmed,
      lotw: progress.lotw,
      band: progress.band,
      thisYear: progress.thisYear,
    });
  };
  if (awards.was) add('was', 'scenes.honors.awardWas', awards.was);
  if (awards.vucc) add('vucc', 'scenes.honors.awardVucc', awards.vucc);
  if (awards.satelliteVucc) add('satelliteVucc', 'scenes.honors.awardSatVucc', awards.satelliteVucc);
  if (awards.iota) add('iota', 'scenes.honors.awardIota', awards.iota);
  if (awards.pota) {
    const step = awardStep(awards.pota);
    rows.push({
      key: 'pota',
      labelKey: 'scenes.honors.awardPota',
      worked: awards.pota.worked,
      target: step.target,
      achieved: step.achieved,
      confirmed: 0,
      lotw: 0,
      activated: awards.pota.activated,
      thisYear: awards.pota.thisYear,
    });
  }
  return rows;
}
