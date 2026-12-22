/**
 * Core data contracts for Ham Radio Wrapped.
 * Every input source (ADIF, ADX, Cabrillo, CSV, Wavelog, LoTW) is normalised
 * into NormalizedQSO; every statistic is derived from it in one pure pass.
 */

export type Lang = 'zh-CN' | 'zh-TW' | 'ja' | 'en';
export type TzMode = 'utc' | 'local';
export type Orientation = 'portrait' | 'landscape';
export type LogSource = 'file' | 'csv' | 'wavelog' | 'lotw';

export interface NormalizedQSO {
  id: string;
  call: string;
  /** ISO 8601 calendar date, YYYY-MM-DD (UTC in ADI/ADX sources). */
  qsoDate: string;
  /** HHMMSS, UTC. Missing time is normalised to 000000. */
  timeOn: string;
  band?: string;
  /** MHz. ADIF FREQ is already MHz; Wavelog API v2 Hz is converted on ingest. */
  freq?: number;
  mode: string;
  submode?: string;
  propMode?: string;
  satName?: string;
  /** ADIF CONTEST_ID or Cabrillo CONTEST header value, raw uppercase. */
  contestId?: string;
  gridsquare?: string;
  /** Valid grids supplied by ADIF VUCC_GRIDS (a QSO may exchange multiple grids). */
  vuccGrids?: string[];
  myGridsquare?: string;
  dxcc?: number;
  /** Canonical English country name, or the raw value when unknown. */
  country?: string;
  lat?: number;
  lon?: number;
  myLat?: number;
  myLon?: number;
  /** Distance supplied by the logger, km. Only used when grids are unavailable. */
  distanceKm?: number;
  operator?: string;
  stationCallsign?: string;
  myCity?: string;
  myCountry?: string;
  cqZone?: number;
  ituZone?: number;
  /** ADIF STATE; only US 50-state values feed WAS progress. */
  state?: string;
  /** ADIF IOTA reference, e.g. NA-001. */
  iota?: string;
  /** First worked POTA park reference, retained for compatibility. */
  potaRef?: string;
  /** All valid worked POTA references (POTA_REF / SIG_INFO when SIG=POTA). */
  potaRefs?: string[];
  /** First activated POTA park reference, retained for compatibility. */
  myPotaRef?: string;
  /** All valid activated POTA references (MY_POTA_REF / MY_SIG_INFO when MY_SIG=POTA). */
  myPotaRefs?: string[];
  /** undefined = the source log had no such confirmation field. */
  qsl?: { lotwRcvd?: boolean; eqslRcvd?: boolean; qslRcvd?: boolean };
}

export interface ContactProfile {
  call: string;
  country?: string;
  dxcc?: number;
  totalCount: number;
  firstDate: string;
  lastDate: string;
  monthsActive: number[];
  bands: string[];
  modes: string[];
  longestGapDays: number;
  specialDates: string[];
  /** QSO count per calendar date, used by the relationship timeline renderer. */
  dateCounts: Record<string, number>;
}

export interface Reunion {
  call: string;
  country?: string;
  gapDays: number;
  date: string;
  previousDate: string;
}

export interface RelationGraph {
  contacts: Map<string, ContactProfile>;
  /** Calls heard for the first time inside this window. */
  newFriends: string[];
  /** Calls worked at least 3 times inside this window. */
  oldFriends: string[];
  /** Calls present in at least 6 distinct months inside this window. */
  steadyCompanions: string[];
  /** Consecutive contacts to the same call separated by more than 180 days. */
  reunions: Reunion[];
}

export interface GeoPoint {
  lat: number;
  lon: number;
}

/** One worked DXCC entity / country with a representative coordinate on the map card. */
export interface WorkedMapPoint {
  country?: string;
  dxcc?: number;
  lat: number;
  lon: number;
  /** QSOs with this entity in the window. */
  count: number;
  /** Distinct callsigns worked in this entity. */
  uniqueCalls: number;
}

export type TasteTrait = 'nightOwl' | 'earlyBird' | 'digital' | 'cw' | 'bandLoyal' | 'allRound';

/** Band x mode cross-tab for the "signal palate" card. */
export interface BandModeMatrix {
  /** Top bands by QSO count, at most 7. */
  bands: string[];
  /** Top modes by QSO count, at most 6. */
  modes: string[];
  /** cells[bandIndex][modeIndex] = QSO count. */
  cells: number[][];
  bandTotals: number[];
  modeTotals: number[];
  /** Sum of shown cells. */
  total: number;
  topBand?: string;
  topBandShare: number;
  topMode?: string;
  topModeShare: number;
  digitalShare: number;
  cwShare: number;
  nightShare: number;
  earlyShare: number;
  /** Auto-assigned palate title. */
  trait: TasteTrait;
}

/** One calendar year of the full log history (all uploaded / fetched QSOs). */
export interface YearlyStat {
  year: number;
  qso: number;
  /** Distinct DXCC entities / countries worked inside this year. */
  dxcc: number;
  uniqueCalls: number;
  /** Entities worked for the first time ever in this year. */
  newDxcc: number;
  /** Distinct entities worked up to and including this year. */
  cumulativeDxcc: number;
  /** QSO change vs the immediately previous calendar year. */
  delta: number;
}

/** Multi-year / career picture derived from the full log history. */
export interface CareerStats {
  /** Every calendar year from the first to the last, including quiet years. */
  years: YearlyStat[];
  firstYear?: number;
  lastYear?: number;
  spanYears: number;
  bestYear?: YearlyStat;
  totalQso: number;
  totalDxcc: number;
  /** Most recent year's change vs the previous calendar year. */
  lastDelta?: number;
}

/** One ADIF PROP_MODE token and how many contacts used it. */
export interface PropModeStat {
  mode: string;
  count: number;
}

export interface FarthestContact {
  call: string;
  country?: string;
  dxcc?: number;
  distanceKm: number;
  qsoDate: string;
  grid?: string;
  band?: string;
  mode: string;
  myPoint?: GeoPoint;
  dxPoint?: GeoPoint;
}

export type RarePropKind = 'EME' | 'MS' | 'AS' | 'AUR';

/** One contact behind a rare propagation kind. */
export interface RarePropEntry {
  call: string;
  /** ISO date YYYY-MM-DD of the contact. */
  date: string;
}

/** ADIF PROP_MODE tokens treated as rare propagation (SAT/ES/TR/TEP stay regular). */
export interface RarePropContact {
  kind: RarePropKind;
  modeLabel: string;
  count: number;
  call: string;
  /** All distinct callsigns worked via this propagation kind in the window. */
  calls: string[];
  /** Each contact (call + ISO date) behind this kind, oldest first. */
  entries: RarePropEntry[];
  country?: string;
  qsoDate: string;
  band?: string;
  distanceKm?: number;
}

/** A DXCC entity in the rare-prefix ranking that was worked inside the window. */
export interface RarePrefixWorked {
  /** Position in the rarity ranking (1 = rarest). */
  rank: number;
  /** Representative prefix from the ranking list, e.g. P5. */
  prefix: string;
  dxcc: number;
  entityEn: string;
  entityZh?: string;
  /** First callsign worked for this entity in the window. */
  call: string;
  calls: string[];
  count: number;
  /** First QSO date in the window. */
  qsoDate: string;
}

export interface SatelliteStat {
  name: string;
  count: number;
  firstDate: string;
  country?: string;
  call: string;
  noradId?: number;
}

/** A callsign met over amateur satellites in the window, most frequent first. */
export interface SatelliteCallStat {
  call: string;
  count: number;
}

/** LoTW / eQSL / paper-card confirmation picture for the active window. */
export interface ConfirmationStats {
  /** True when at least one LoTW / QSL / eQSL status field existed in the source log. */
  hasData: boolean;
  totalQso: number;
  confirmedQso: number;
  lotwQso: number;
  eqslQso: number;
  cardQso: number;
  workedDxcc: number;
  confirmedDxcc: number;
  lotwDxcc: number;
}

export interface BandPointSlice {
  key: string;
  worked: number;
  confirmed: number;
  lotwConfirmed: number;
}

export interface BandPointStats {
  /** Unique entity x band slots on the ten DXCC Challenge bands (160-6 m, excluding 60 m). */
  worked: number;
  confirmed: number;
  lotwConfirmed: number;
  perBand: BandPointSlice[];
  /** Unique entity x mode-group slots (CW / Phone / Digital). */
  modeWorked: number;
  modeConfirmed: number;
  modeLotwConfirmed: number;
  perMode: BandPointSlice[];
}

export interface ZoneStats {
  cqZones: number[];
  ituZones: number[];
}

export interface ActivationStats {
  /** QSOs sent from a portable / expedition station callsign or from a non-home grid. */
  portableQsoCount: number;
  /** Station callsigns used away from the home call (e.g. BI1MHK/5). */
  portableCalls: Array<{ call: string; count: number; grids: string[] }>;
  /** Multi-operator strings from the ADIF OPERATOR field (e.g. BI1NWO/BH9DWE). Not portable calls. */
  multiOps: Array<{ call: string; count: number }>;
  /** Distinct (station callsign + operating grid) locations outside the home setup. */
  activationCount: number;
  activationGrids: string[];
  activatedParks: string[];
  workedParks: string[];
}

export interface AwardProgress {
  target: number;
  worked: number;
  confirmed: number;
  lotw: number;
  /** Best single band for VUCC-style awards (e.g. `6m`). */
  band?: string;
  /** Real award levels (e.g. DXCC 100/150/200...). The row shows the next level above `worked`. */
  milestones?: number[];
  /** Distinct entities/grids worked in the selected year — a count, not lifelong progress. */
  thisYear?: number;
}

export interface PotaProgress {
  target: number;
  worked: number;
  activated: number;
  milestones?: number[];
  /** Distinct parks worked in the selected year — a count, not lifelong progress. */
  thisYear?: number;
}

export interface AwardsProgress {
  dxcc: AwardProgress;
  was?: AwardProgress;
  vucc?: AwardProgress;
  satelliteVucc?: AwardProgress;
  iota?: AwardProgress;
  pota?: PotaProgress;
}

export interface HonorsStats {
  confirmations: ConfirmationStats;
  bandPoints: BandPointStats;
  zones: ZoneStats;
  activations: ActivationStats;
  awards: AwardsProgress;
  hasData: boolean;
}

/** Distinct station callsigns and operating grids used inside the window. */
export interface StationCallStat {
  call: string;
  count: number;
  grids: string[];
}

export interface GridStat {
  grid: string;
  count: number;
}

export interface ContestStat {
  id: string;
  count: number;
  firstDate: string;
  lastDate: string;
}

export interface SpecialMoment {
  kind: 'newYear' | 'yearEnd' | 'hamDay' | 'holiday';
  date: string;
  qsoCount: number;
  call: string;
  country?: string;
}

export interface HeatCell {
  date: string;
  count: number;
  /** Column, Monday = row 0. */
  week: number;
  /** 0..6, Monday..Sunday. */
  weekday: number;
  /** 0..11, for labels. */
  month: number;
}

export interface HeatmapData {
  cells: HeatCell[];
  weekCount: number;
  monthLabels: Array<{ month: number; week: number }>;
  /** Layout may span two calendar years (e.g. a 12-month rolling window). */
  startDate: string;
  endDate: string;
}

export interface WrappedWindow {
  kind: 'year' | 'custom';
  year?: number;
  anchorYear: number;
  startMs: number;
  endMs: number;
  startDate: string;
  endDate: string;
  label: string;
}

export interface WrappedData {
  operator?: string;
  stationCall?: string;
  myGrid?: string;
  /** All callsigns used inside the window, most used first. */
  stationCalls: StationCallStat[];
  /** All MY_GRIDSQUARE values operated from inside the window. */
  myGrids: GridStat[];
  /** Distinct worked grid squares inside the window. */
  workedGridCount: number;
  /** Worked grid squares with QSO counts, most worked first. */
  workedGrids: GridStat[];
  /** DXCC entities worked for the first time inside the window. */
  newDxccCount: number;
  window: WrappedWindow;
  totalQso: number;
  uniqueCalls: number;
  dxccCount: number;
  countryCount: number;
  bandCount: number;
  modeCount: number;
  bands: Array<{ name: string; count: number }>;
  modes: Array<{ name: string; count: number }>;
  months: number[];
  hours: number[];
  peakHour: number;
  peakHourCount: number;
  firstQso: NormalizedQSO;
  lastQso: NormalizedQSO;
  activeDays: number;
  longestStreak: number;
  /** Inclusive dates (YYYY-MM-DD) of the longest consecutive-day streak. */
  longestStreakRange?: { start: string; end: string };
  busiestDay: { date: string; count: number };
  dailyCounts: Array<{ date: string; count: number }>;
  heatmap: HeatmapData;
  relation: RelationGraph;
  oldFriends: string[];
  steadyCompanions: string[];
  newFriends: string[];
  reunions: Reunion[];
  farthest?: FarthestContact;
  /** Closest contact with a positive distance (same shape as FarthestContact). */
  nearest?: FarthestContact;
  /** Distinct worked entities with usable coordinates, most worked first. */
  mapPoints: WorkedMapPoint[];
  /** Home / operating coordinate that the map arcs start from. */
  mapMyPoint?: GeoPoint;
  /** Band x mode matrix plus derived palate traits. */
  bandMode: BandModeMatrix;
  /** All-time yearly history from every QSO in the uploaded log(s). */
  career: CareerStats;
  /** ADIF PROP_MODE token breakdown (all tokens, most used first). */
  propModes: PropModeStat[];
  /** Contacts with at least one PROP_MODE token. */
  propModeQsoCount: number;
  /** Contacts with NO PROP_MODE whose MODE is MSK144 (usually meteor scatter). Hint only — never counted as propagation. */
  propModeUnsetMsk144: number;
  /** Farthest contact per band (only bands with at least one distance). */
  farthestByBand: Array<{
    band: string;
    distanceKm: number;
    call: string;
    country?: string;
    qsoDate: string;
    mode: string;
  }>;
  /** Farthest new friend when distance data exists, otherwise a representative new call. */
  newFriendHighlight?: {
    call: string;
    country?: string;
    dxcc?: number;
    qsoDate: string;
    distanceKm?: number;
  };
  /** Distinct map endpoints (one per new friend with usable coordinates). */
  newFriendPoints: Array<{ call: string; lat: number; lon: number; country?: string }>;
  rareProps: RarePropContact[];
  satellites: SatelliteStat[];
  satelliteQsoCount: number;
  /** Callsigns met most often over satellites, highest count first. */
  satelliteCalls: SatelliteCallStat[];
  /** Distinct worked grid squares via satellite (VUCC satellite style). */
  satelliteGrids: string[];
  satelliteGridCount: number;
  satelliteDxccCount: number;
  /** Rare-prefix entities (rarity ranking top 100) worked in the window, rarest first. */
  rarePrefixes: RarePrefixWorked[];
  rarePrefixQsoCount: number;
  /** Contests identified from CONTEST_ID or Cabrillo headers. */
  contests: ContestStat[];
  contestQsoCount: number;
  specialMoment?: SpecialMoment;
  yearOverYear?: { prevYear: number; prevTotal: number; delta: number };
  lowVolume: boolean;
  bestBand?: { name: string; count: number };
  topFriend?: ContactProfile;
  tzMode: TzMode;
  /** Smallest UTC offset magnitude in hours for boundary hint. */
  localOffsetHours: number;
  /** Confirmations, DXCC band/mode points, zones, portable activations and award progress. */
  honors: HonorsStats;
}

export interface AwardImage {
  id: string;
  name: string;
  bitmap: ImageBitmap;
  /** Encoded copy kept for local persistence across refreshes. */
  blob?: Blob;
  width: number;
  height: number;
  /** undefined / 0 means "all years"; otherwise only shown for that anchor year. */
  year?: number;
  captionZh?: string;
  captionEn?: string;
}

export interface ParseNotice {
  key: string;
  params?: Record<string, unknown>;
}

export interface ParsedLog {
  qsos: NormalizedQSO[];
  format: 'adi' | 'adx' | 'cabrillo' | 'csv';
  headers?: string[];
  warnings: string[];
  /** i18n keys translated by the UI (data layer never hardcodes user-facing copy). */
  notices?: ParseNotice[];
  meta?: { callsign?: string; contest?: string; contestRecognised?: boolean };
}

export interface WavelogConfig {
  baseUrl: string;
  apiKey: string;
  version: 'v1' | 'v2';
  stationId?: string;
  /** v1 station profiles to pull in one go; falls back to stationId. */
  stationIds?: string[];
}

export interface WavelogStation {
  id: string;
  name: string;
  callsign: string;
  grid?: string;
}

/** LoTW credentials; password stays in memory and is never persisted. */
export interface LotwConfig {
  login: string;
  password: string;
  /** Inclusive UTC start date (YYYY-MM-DD). */
  since?: string;
  /** qso_qsl=yes: only confirmed QSLs. */
  confirmedOnly: boolean;
  /** Optional self-hosted proxy URL; empty uses the build/dev default. */
  proxyUrl?: string;
}
