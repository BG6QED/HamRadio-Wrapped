import type { Lang, RarePropKind, WrappedData } from '../types';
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
  drawRecords,
  drawBookends,
  drawNearest,
  drawWorldMap,
  drawTaste,
  drawCareer,
  drawOnTheRoad,
  drawPropModes,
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
  { id: 'intro', baseDuration: 3.2, shouldShow: () => true, draw: drawIntro },
  {
    id: 'station',
    baseDuration: 3.2,
    shouldShow: (d) => d.stationCalls.length > 0 || d.myGrids.length > 0,
    draw: drawStation,
  },
  { id: 'bookends', baseDuration: 3.4, shouldShow: (d) => d.firstQso.id !== d.lastQso.id, draw: drawBookends },
  {
    id: 'oldFriends',
    baseDuration: 3.6,
    shouldShow: (d) => d.oldFriends.length > 0 && Boolean(d.topFriend),
    draw: drawOldFriends,
  },
  {
    id: 'steadyFriends',
    baseDuration: 3.6,
    shouldShow: (d) => d.steadyCompanions.length > 0,
    draw: drawSteadyFriends,
  },
  {
    id: 'reunion',
    baseDuration: 3.2,
    shouldShow: (d) => d.reunions.length > 0,
    draw: drawReunion,
  },
  {
    id: 'newFriends',
    baseDuration: 3.6,
    shouldShow: (d) => d.newFriends.length > 0 && Boolean(d.newFriendHighlight),
    draw: drawNewFriends,
  },
  { id: 'peakHour', baseDuration: 3.2, shouldShow: (d) => d.totalQso > 0, draw: drawPeakHour },
  { id: 'farthest', baseDuration: 3.6, shouldShow: (d) => Boolean(d.farthest), draw: drawFarthest },
  { id: 'nearest', baseDuration: 3.4, shouldShow: (d) => d.totalQso > 1 && Boolean(d.nearest), draw: drawNearest },
  {
    id: 'worldMap',
    baseDuration: 4.2,
    shouldShow: (d) => d.mapPoints.length > 0 && Boolean(d.mapMyPoint),
    draw: drawWorldMap,
  },
  {
    id: 'taste',
    baseDuration: 4.0,
    shouldShow: (d) => d.bandMode.total > 0 && d.bandMode.bands.length > 0 && d.bandMode.modes.length > 0,
    draw: drawTaste,
  },
  {
    id: 'onTheRoad',
    baseDuration: 3.8,
    shouldShow: (d) => {
      const a = d.honors.activations;
      return (
        a.activationCount > 0 ||
        a.portableQsoCount > 0 ||
        a.activationGrids.length > 0 ||
        a.portableCalls.length > 0 ||
        a.activatedParks.length > 0 ||
        a.workedParks.length > 0
      );
    },
    draw: drawOnTheRoad,
  },
  ...(
    [
      ['rarePropEme', 'EME'],
      ['rarePropMs', 'MS'],
      ['rarePropAs', 'AS'],
      ['rarePropAur', 'AUR'],
    ] as Array<[SceneId, RarePropKind]>
  ).map(
    ([id, kind]): SceneSpec => ({
      id,
      baseDuration: 3.6,
      shouldShow: (d) => d.rareProps.some((r) => r.kind === kind),
      draw: (env) => drawRareProp(env, kind),
    }),
  ),
  {
    id: 'propModes',
    baseDuration: 4.0,
    shouldShow: (d) => {
      if (d.propModeQsoCount <= 0) return false;
      const nonRare = d.propModes.some((m) => !['EME', 'MS', 'AS', 'AUR'].includes(m.mode));
      return nonRare || d.propModeQsoCount / Math.max(1, d.totalQso) >= 0.05;
    },
    draw: drawPropModes,
  },
  { id: 'satellites', baseDuration: 3.6, shouldShow: (d) => d.satellites.length > 0, draw: drawSatellites },
  { id: 'contests', baseDuration: 3.4, shouldShow: (d) => d.contests.length > 0, draw: drawContests },
  { id: 'honors', baseDuration: 3.8, shouldShow: (d) => d.honors.hasData, draw: drawHonors },
  { id: 'rarePrefixes', baseDuration: 3.6, shouldShow: (d) => d.rarePrefixes.length > 0, draw: drawRarePrefixes },
  { id: 'heatmap', baseDuration: 3.2, shouldShow: () => true, draw: drawHeatmapScene },
  { id: 'streak', baseDuration: 3.2, shouldShow: () => true, draw: drawStreak },
  { id: 'records', baseDuration: 3.4, shouldShow: () => true, draw: drawRecords },
  {
    id: 'career',
    baseDuration: 4.4,
    shouldShow: (d) => d.career.spanYears > 1,
    draw: drawCareer,
  },
  {
    id: 'resonance',
    baseDuration: 3.2,
    shouldShow: (d) => Boolean(d.yearOverYear && d.yearOverYear.delta > 0),
    draw: drawResonance,
  },
  { id: 'moment', baseDuration: 3.2, shouldShow: (d) => Boolean(d.specialMoment), draw: drawMoment },
  {
    id: 'awards',
    baseDuration: 3.4,
    shouldShow: (_d, assets) => assets.awardImages.length > 0,
    draw: drawAwards,
  },
  { id: 'outro', baseDuration: 3.8, shouldShow: () => true, draw: drawOutroDashboard },
];

/**
 * Builds the scene script for a specific wrapped dataset. Scenes whose data is
 * missing are removed entirely (they never take time or show empty states).
 * Every scene keeps its own short duration — there is no total-length cap or
 * floor, so the film simply runs as long as the scenes present require.
 */
export function buildScenes(data: WrappedData, assets: RenderAssets): SceneDefinition[] {
  return SPECS.filter((spec) => spec.shouldShow(data, assets)).map((spec) => ({
    id: spec.id,
    duration: spec.baseDuration,
    labelKey: `scenes.${spec.id}.label`,
  }));
}

export function getSceneDrawer(id: SceneId): (env: SceneEnv) => void {
  return SPECS.find((s) => s.id === id)?.draw || drawIntro;
}

export function sceneLabel(scene: SceneDefinition, lang: Lang): string {
  return tr(lang, scene.labelKey);
}

export type { SceneId, SceneDefinition };
