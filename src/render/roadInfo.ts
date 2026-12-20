import type { SceneEnv } from './core';
import { formatInt } from '../lib/format';

export interface RoadSummary {
  calls: Array<{ call: string; count: number; grids: string[] }>;
  grids: string[];
  parkItems: string[];
  parksActivated: boolean;
  hasRoad: boolean;
  hasParks: boolean;
  heroIsParks: boolean;
  heroNum: number;
  portableQso: number;
  sessions: number;
  bodyKey: string;
  bodyParams: Record<string, unknown>;
  parkLabelKey: string;
}

export function roadSummary(env: SceneEnv): RoadSummary {
  const { lang, data } = env;
  const a = data.honors.activations;
  const calls = a.portableCalls;
  const grids = a.activationGrids;
  const activated = a.activatedParks;
  const worked = a.workedParks;
  const parkItems = activated.length ? activated : worked;
  const hasRoad = a.activationCount > 0 || a.portableQsoCount > 0 || grids.length > 0 || calls.length > 0;
  const hasParks = parkItems.length > 0;
  const heroIsParks = a.portableQsoCount <= 0 && activated.length > 0;
  const heroNum = heroIsParks ? parkItems.length : a.portableQsoCount;
  let bodyKey: string;
  if (hasRoad && hasParks) {
    bodyKey = activated.length ? 'scenes.onTheRoad.bodyRoadParksActivated' : 'scenes.onTheRoad.bodyRoadParksWorked';
  } else if (hasRoad) {
    bodyKey = 'scenes.onTheRoad.bodyRoadOnly';
  } else {
    bodyKey = activated.length ? 'scenes.onTheRoad.bodyParksOnlyActivated' : 'scenes.onTheRoad.bodyParksOnlyWorked';
  }
  return {
    calls,
    grids,
    parkItems,
    parksActivated: activated.length > 0,
    hasRoad,
    hasParks,
    heroIsParks,
    heroNum,
    portableQso: a.portableQsoCount,
    sessions: a.activationCount,
    bodyKey,
    bodyParams: {
      qso: formatInt(lang, a.portableQsoCount),
      grids: grids.length,
      parks: parkItems.length,
    },
    parkLabelKey: activated.length ? 'scenes.onTheRoad.activatedParks' : 'scenes.onTheRoad.workedParks',
  };
}

export function onTheRoadVisible(env: SceneEnv): boolean {
  const s = roadSummary(env);
  return s.hasRoad || s.hasParks;
}
