import type { Lang, WrappedData } from '../types';
import type { RenderAssets, SceneDefinition, SceneId } from './core';
import { tr } from '../lib/i18n';
import {
  drawIntro,
  drawOldFriends,
  drawSteadyFriends,
  drawReunion,
  drawNewFriends,
  drawPeakHour,
  drawFarthest,
} from './scenes1';
import {
  drawRareProp,
  drawSatellites,
  drawHeatmapScene,
  drawStreak,
  drawResonance,
  drawMoment,
  drawAwards,
  drawStation,
  drawContests,
  drawHonors,
  drawRarePrefixes,
} from './scenes2';
import { drawOutroDashboard } from './landscape';
import type { SceneEnv } from './core';

interface SceneSpec {
  id: SceneId;
  baseDuration: number;
  shouldShow: (data: WrappedData, assets: RenderAssets) => boolean;
  draw: (env: SceneEnv) => void;
}

const SPECS: SceneSpec[] = [
  { id: 'intro', baseDuration: 3.8, shouldShow: () => true, draw: drawIntro },
  {
    id: 'station',
    baseDuration: 3.8,
    shouldShow: (d) => d.stationCalls.length > 0 || d.myGrids.length > 0,
    draw: drawStation,
  },
  {
    id: 'oldFriends',
    baseDuration: 4.2,
    shouldShow: (d) => d.oldFriends.length > 0 && Boolean(d.topFriend),
    draw: drawOldFriends,
  },
  {
    id: 'steadyFriends',
    baseDuration: 4.2,
    shouldShow: (d) => d.steadyCompanions.length > 0,
    draw: drawSteadyFriends,
  },
  {
    id: 'reunion',
    baseDuration: 4,
    shouldShow: (d) => d.reunions.length > 0,
    draw: drawReunion,
  },
  {
    id: 'newFriends',
    baseDuration: 4.2,
    shouldShow: (d) => d.newFriends.length > 0 && Boolean(d.newFriendHighlight),
    draw: drawNewFriends,
  },
  { id: 'peakHour', baseDuration: 4, shouldShow: (d) => d.totalQso > 0, draw: drawPeakHour },
  { id: 'farthest', baseDuration: 4.2, shouldShow: (d) => Boolean(d.farthest), draw: drawFarthest },
  { id: 'rareProp', baseDuration: 4.2, shouldShow: (d) => d.rareProps.length > 0, draw: drawRareProp },
  { id: 'satellites', baseDuration: 4, shouldShow: (d) => d.satellites.length > 0, draw: drawSatellites },
  { id: 'contests', baseDuration: 4, shouldShow: (d) => d.contests.length > 0, draw: drawContests },
  { id: 'honors', baseDuration: 4.4, shouldShow: (d) => d.honors.hasData, draw: drawHonors },
  { id: 'rarePrefixes', baseDuration: 4.2, shouldShow: (d) => d.rarePrefixes.length > 0, draw: drawRarePrefixes },
  { id: 'heatmap', baseDuration: 3.8, shouldShow: () => true, draw: drawHeatmapScene },
  { id: 'streak', baseDuration: 4, shouldShow: () => true, draw: drawStreak },
  {
    id: 'resonance',
    baseDuration: 4,
    shouldShow: (d) => Boolean(d.yearOverYear && d.yearOverYear.delta > 0),
    draw: drawResonance,
  },
  { id: 'moment', baseDuration: 4, shouldShow: (d) => Boolean(d.specialMoment), draw: drawMoment },
  {
    id: 'awards',
    baseDuration: 4,
    shouldShow: (_d, assets) => assets.awardImages.length > 0,
    draw: drawAwards,
  },
  { id: 'outro', baseDuration: 4.8, shouldShow: () => true, draw: drawOutroDashboard },
];

const MIN_TOTAL = 26;
const MAX_TOTAL = 34;

/**
 * Builds the scene script for a specific wrapped dataset. Scenes whose data is
 * missing are removed entirely (they never take time or show empty states).
 * Durations are then nudged so the film always runs between 92 and 118 seconds.
 */
export function buildScenes(data: WrappedData, assets: RenderAssets): SceneDefinition[] {
  const chosen = SPECS.filter((spec) => spec.shouldShow(data, assets)).map((spec) => ({
    id: spec.id,
    duration: spec.baseDuration,
    labelKey: `scenes.${spec.id}.label`,
  }));
  const total = chosen.reduce((sum, s) => sum + s.duration, 0);
  if (total < MIN_TOTAL) {
    const add = (MIN_TOTAL - total) / chosen.length;
    chosen.forEach((s) => (s.duration += add));
  } else if (total > MAX_TOTAL) {
    const factor = MAX_TOTAL / total;
    chosen.forEach((s) => (s.duration *= factor));
  }
  return chosen.map((s) => ({ ...s, duration: Math.round(s.duration * 100) / 100 }));
}

export function getSceneDrawer(id: SceneId): (env: SceneEnv) => void {
  return SPECS.find((s) => s.id === id)?.draw || drawIntro;
}

export function sceneLabel(scene: SceneDefinition, lang: Lang): string {
  return tr(lang, scene.labelKey);
}

export type { SceneId, SceneDefinition };
