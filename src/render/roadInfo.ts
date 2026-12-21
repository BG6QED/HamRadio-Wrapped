import type { SceneEnv } from './core';
import { formatInt } from '../lib/format';

export interface RoadSummary {
  calls: Array<{ call: string; count: number; grids: string[] }>;
  /** Multi-operator strings from OPERATOR field (not portable calls). */
  multiOps: Array<{ call: string; count: number }>;
  grids: string[];
  /** Parks activated from (MY_POTA_REF). */
  activatedParks: string[];
  /** Parks contacted by others (POTA_REF). Kept separate from activations. */
  workedParks: string[];
  parkTotal: number;
  hasRoad: boolean;
  hasParks: boolean;
  heroIsParks: boolean;
  heroParkKind: 'activated' | 'worked' | 'both' | null;
  heroNum: number;
  heroLabelKey: string;
  heroSubKey: string;
  heroSubParams: Record<string, unknown>;
  portableQso: number;
  sessions: number;
  bodyKey: string;
  bodyParams: Record<string, unknown>;
}

export function roadSummary(env: SceneEnv): RoadSummary {
  const { lang, data } = env;
  const a = data.honors.activations;
  const calls = a.portableCalls;
  const multiOps = a.multiOps;
  const grids = a.activationGrids;
  const activated = a.activatedParks;
  const worked = a.workedParks;
  const parkTotal = new Set([...activated, ...worked]).size;
  const hasRoad = a.activationCount > 0 || a.portableQsoCount > 0 || grids.length > 0 || calls.length > 0 || multiOps.length > 0;
  const hasParks = parkTotal > 0;
  const heroIsParks = a.portableQsoCount <= 0 && hasParks;
  const heroParkKind: RoadSummary['heroParkKind'] = !heroIsParks
    ? null
    : activated.length && worked.length
      ? 'both'
      : activated.length
        ? 'activated'
        : 'worked';
  const heroNum = heroIsParks
    ? heroParkKind === 'both'
      ? parkTotal
      : heroParkKind === 'activated'
        ? activated.length
        : worked.length
    : a.portableQsoCount;

  let bodyKey: string;
  if (hasRoad && hasParks) {
    if (activated.length && worked.length) bodyKey = 'scenes.onTheRoad.bodyRoadParksBoth';
    else if (activated.length) bodyKey = 'scenes.onTheRoad.bodyRoadParksActivated';
    else bodyKey = 'scenes.onTheRoad.bodyRoadParksWorked';
  } else if (hasRoad) {
    bodyKey = 'scenes.onTheRoad.bodyRoadOnly';
  } else if (activated.length && worked.length) {
    bodyKey = 'scenes.onTheRoad.bodyParksOnlyBoth';
  } else {
    bodyKey = activated.length ? 'scenes.onTheRoad.bodyParksOnlyActivated' : 'scenes.onTheRoad.bodyParksOnlyWorked';
  }

  let heroLabelKey = 'scenes.onTheRoad.heroPortable';
  let heroSubKey = 'scenes.onTheRoad.heroShare';
  if (heroIsParks) {
    heroLabelKey =
      heroParkKind === 'activated'
        ? 'scenes.onTheRoad.heroParks'
        : heroParkKind === 'worked'
          ? 'scenes.onTheRoad.heroWorkedParks'
          : 'scenes.onTheRoad.heroParksUnion';
    heroSubKey =
      heroParkKind === 'activated'
        ? 'scenes.onTheRoad.heroParkSub'
        : heroParkKind === 'worked'
          ? 'scenes.onTheRoad.heroWorkedParkSub'
          : 'scenes.onTheRoad.heroParksBothSub';
  }
  const parksParam = activated.length ? (worked.length ? parkTotal : activated.length) : worked.length;

  return {
    calls,
    multiOps,
    grids,
    activatedParks: activated,
    workedParks: worked,
    parkTotal,
    hasRoad,
    hasParks,
    heroIsParks,
    heroParkKind,
    heroNum,
    heroLabelKey,
    heroSubKey,
    heroSubParams: {
      activated: activated.length,
      worked: worked.length,
    },
    portableQso: a.portableQsoCount,
    sessions: a.activationCount,
    bodyKey,
    bodyParams: {
      qso: formatInt(lang, a.portableQsoCount),
      grids: grids.length,
      parks: parksParam,
      activated: activated.length,
      worked: worked.length,
    },
  };
}

export function onTheRoadVisible(env: SceneEnv): boolean {
  const s = roadSummary(env);
  return s.hasRoad || s.hasParks;
}
