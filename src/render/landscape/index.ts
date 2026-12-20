import type { SceneEnv, SceneId } from '../core';
import { drawIntroWide } from './intro';
import { drawStationWide } from './station';
import { drawOldFriendsWide } from './oldFriends';
import { drawSteadyFriendsWide } from './steadyFriends';
import { drawReunionWide } from './reunion';
import { drawNewFriendsWide } from './newFriends';
import { drawPeakHourWide } from './peakHour';
import { drawFarthestWide } from './farthest';
import { drawRarePropWide } from './rareProp';
import { drawSatellitesWide } from './satellites';
import { drawContestsWide } from './contests';
import { drawHonorsWide } from './honors';
import { drawRarePrefixesWide } from './rarePrefixes';
import { drawHeatmapWide } from './heatmap';
import { drawStreakWide } from './streak';
import { drawResonanceWide } from './resonance';
import { drawMomentWide } from './moment';
import { drawAwardsWide } from './awards';
import { drawSummaryDashboard } from './summary';
import { drawRecordsWide } from './records';
import { drawBookendsWide } from './bookends';
import { drawNearestWide } from './nearest';
import { drawWorldMapWide } from './worldMap';
import { drawTasteWide } from './taste';
import { drawCareerWide } from './career';
import { drawOnTheRoadWide } from './onTheRoad';
import { drawPropModesWide } from './propModes';

export { WIDE_W, WIDE_H } from './shared';

/* ------------------------------------------------------------------ */
/* Dispatch                                                            */
/* ------------------------------------------------------------------ */

const WIDE_DRAWERS: Record<SceneId, (env: SceneEnv) => void> = {
  intro: drawIntroWide,
  station: drawStationWide,
  bookends: drawBookendsWide,
  oldFriends: drawOldFriendsWide,
  steadyFriends: drawSteadyFriendsWide,
  reunion: drawReunionWide,
  newFriends: drawNewFriendsWide,
  peakHour: drawPeakHourWide,
  farthest: drawFarthestWide,
  nearest: drawNearestWide,
  worldMap: drawWorldMapWide,
  taste: drawTasteWide,
  career: drawCareerWide,
  onTheRoad: drawOnTheRoadWide,
  propModes: drawPropModesWide,
  rarePropEme: (env) => drawRarePropWide(env, 'EME'),
  rarePropMs: (env) => drawRarePropWide(env, 'MS'),
  rarePropAs: (env) => drawRarePropWide(env, 'AS'),
  rarePropAur: (env) => drawRarePropWide(env, 'AUR'),
  satellites: drawSatellitesWide,
  contests: drawContestsWide,
  honors: drawHonorsWide,
  rarePrefixes: drawRarePrefixesWide,
  heatmap: drawHeatmapWide,
  streak: drawStreakWide,
  records: drawRecordsWide,
  resonance: drawResonanceWide,
  moment: drawMomentWide,
  awards: drawAwardsWide,
  outro: drawOutroDashboard,
};

export function drawLandscapeScene(env: SceneEnv): void {
  const drawer = WIDE_DRAWERS[env.scene.id] ?? drawIntroWide;
  drawer(env);
}

export function drawOutroDashboard(env: SceneEnv): void {
  drawSummaryDashboard(env);
}
