import { geoContains, geoGraticule10, geoInterpolate, geoOrthographic, geoPath } from 'd3-geo';
import type { Feature, LineString } from 'geojson';
import { FONT, type SceneEnv, WORLD, clamp01, easeOutCubic, hexToRgba } from './core';
import { drawGlow, drawGlowDot, drawText, type PosterTheme } from './draw';
import { tr } from '../lib/i18n';
import type { WorkedMapPoint } from '../types';

const TAU = Math.PI * 2;
const D2R = Math.PI / 180;
const R2D = 180 / Math.PI;

/** Which 110m country polygons contain at least one worked coordinate (cached per data set). */
const litCache = new WeakMap<WorkedMapPoint[], Set<number>>();
function litFeatures(points: WorkedMapPoint[]): Set<number> {
  const cached = litCache.get(points);
  if (cached) return cached;
  const set = new Set<number>();
  const features = WORLD.features as Array<Feature>;
  for (const pt of points) {
    for (let i = 0; i < features.length; i++) {
      if (set.has(i)) continue;
      if (geoContains(features[i] as never, [pt.lon, pt.lat])) {
        set.add(i);
        break;
      }
    }
  }
  litCache.set(points, set);
  return set;
}

function isVisible(lat: number, lon: number, cLon: number, cLat: number): boolean {
  const a = lat * D2R;
  const b = cLat * D2R;
  const dl = (lon - cLon) * D2R;
  return Math.sin(a) * Math.sin(b) + Math.cos(a) * Math.cos(b) * Math.cos(dl) > 0.015;
}

/** Pick a rotation that keeps the home grid and most worked entities on the near hemisphere. */
function rotationFor(env: SceneEnv): [number, number] {
  const { data } = env;
  let x = 0;
  let y = 0;
  let z = 0;
  let wsum = 0;
  const add = (lat: number, lon: number, w: number) => {
    const la = lat * D2R;
    const lo = lon * D2R;
    x += Math.cos(la) * Math.cos(lo) * w;
    y += Math.cos(la) * Math.sin(lo) * w;
    z += Math.sin(la) * w;
    wsum += w;
  };
  for (const pt of data.mapPoints) add(pt.lat, pt.lon, Math.sqrt(pt.count));
  const home = data.mapMyPoint;
  if (home) add(home.lat, home.lon, wsum * 0.85);
  const len = Math.hypot(x, y, z);
  if (!len) return home ? [-home.lon, -home.lat] : [0, 0];
  const cLon = Math.atan2(y, x) * R2D;
  const cLat = Math.asin(z / len) * R2D;
  if (home && !isVisible(home.lat, home.lon, cLon, cLat)) return [-home.lon, -home.lat];
  return [-cLon, -cLat];
}

export interface WorkedGlobeOpts {
  cx: number;
  cy: number;
  R: number;
  /** Overall fade-in. */
  alpha: number;
  /** 0..1 reveal of lit countries and dots. */
  litProgress: number;
  /** 0..1 staggered great-circle arc drawing. */
  arcProgress: number;
  theme: Pick<PosterTheme, 'accent' | 'accent2' | 'tintA' | 'tintB'>;
  /** Label size next to the home marker. */
  youLabelSize?: number;
  /** Maximum arcs drawn (the rest still get a dot). */
  maxArcs?: number;
}

/**
 * Orthographic "year on the map" globe: worked countries lit, great-circle arcs
 * from the home grid. Returns the projected home point when it is on the near side.
 */
export function drawWorkedGlobe(env: SceneEnv, opts: WorkedGlobeOpts): [number, number] | undefined {
  const { ctx, data, lang, isZh } = env;
  const pts = data.mapPoints;
  const home = data.mapMyPoint;
  if (!pts.length || !home) return undefined;
  const { cx, cy, R, theme } = opts;
  const alpha = clamp01(opts.alpha);
  if (alpha <= 0) return undefined;

  const rot = rotationFor(env);
  const cLon = -rot[0];
  const cLat = -rot[1];
  const proj = geoOrthographic().rotate(rot).translate([cx, cy]).scale(R).clipAngle(90);
  const path = geoPath(proj, ctx);

  ctx.save();
  ctx.globalAlpha *= alpha;

  // Sphere halo and base.
  drawGlow(ctx, cx, cy, R * 1.55, theme.accent, 0.1);
  const sg = ctx.createRadialGradient(cx - R * 0.32, cy - R * 0.36, R * 0.08, cx, cy, R * 1.04);
  sg.addColorStop(0, 'rgba(255,255,255,0.97)');
  sg.addColorStop(0.58, hexToRgba(theme.tintA, 0.55));
  sg.addColorStop(1, hexToRgba(theme.tintB, 0.68));
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, TAU);
  ctx.fillStyle = sg;
  ctx.fill();
  ctx.strokeStyle = hexToRgba(theme.accent, 0.22);
  ctx.lineWidth = 2;
  ctx.stroke();

  // Clipped map layer.
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R - 0.5, 0, TAU);
  ctx.clip();

  ctx.beginPath();
  path(geoGraticule10() as never);
  ctx.strokeStyle = 'rgba(15,23,42,0.06)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.beginPath();
  path(WORLD as never);
  ctx.fillStyle = 'rgba(255,255,255,0.66)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(15,23,42,0.14)';
  ctx.lineWidth = 0.8;
  ctx.stroke();

  const litA = easeOutCubic(clamp01(opts.litProgress));
  if (litA > 0) {
    const lit = litFeatures(pts);
    const features = WORLD.features as Array<Feature>;
    ctx.save();
    ctx.globalAlpha *= clamp01(0.25 + 0.75 * litA);
    ctx.fillStyle = hexToRgba('#F59E0B', 0.58);
    ctx.strokeStyle = hexToRgba('#EA580C', 0.72);
    ctx.lineWidth = 1;
    for (const i of lit) {
      ctx.beginPath();
      path(features[i] as never);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // Great-circle arcs, staggered from most-worked entity outward.
  const arcList = pts.slice(0, opts.maxArcs ?? 36);
  const total = arcList.length;
  const arcP = clamp01(opts.arcProgress);
  for (let i = 0; i < total; i++) {
    const pt = arcList[i];
    if (!isVisible(pt.lat, pt.lon, cLon, cLat)) continue;
    const stagger = total > 1 ? (i / (total - 1)) * 0.42 : 0;
    const a = easeOutCubic(clamp01((arcP - stagger) / 0.58));
    if (a <= 0.02) continue;
    const interp = geoInterpolate([home.lon, home.lat], [pt.lon, pt.lat]);
    const steps = 44;
    const n = Math.max(2, Math.round(steps * a));
    const coords: Array<[number, number]> = [];
    for (let k = 0; k <= n; k++) coords.push(interp((k / steps) * a) as [number, number]);
    const line: Feature<LineString> = {
      type: 'Feature',
      properties: {},
      geometry: { type: 'LineString', coordinates: coords },
    };
    ctx.save();
    ctx.globalAlpha *= clamp01(0.45 + 0.35 * a) * (0.65 + 0.35 * (pt.count / (pts[0].count || 1)) ** 0.3);
    ctx.beginPath();
    path(line as never);
    ctx.strokeStyle = '#F97316';
    ctx.lineWidth = i < 6 ? 2.6 : 2;
    ctx.lineCap = 'round';
    ctx.shadowColor = hexToRgba('#F97316', 0.55);
    ctx.shadowBlur = 8;
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore(); // clip

  // Destination dots sized by QSO count.
  const dotP = easeOutCubic(clamp01((arcP - 0.12) / 0.55));
  if (dotP > 0) {
    for (const pt of pts) {
      if (!isVisible(pt.lat, pt.lon, cLon, cLat)) continue;
      const pr = proj([pt.lon, pt.lat]);
      if (!pr) continue;
      const r = Math.min(12, 3.2 + Math.sqrt(pt.count) * 1.45);
      ctx.beginPath();
      ctx.arc(pr[0], pr[1], r * dotP + 2.2, 0, TAU);
      ctx.fillStyle = `rgba(255,255,255,${0.85 * dotP})`;
      ctx.fill();
      drawGlowDot(ctx, pr[0], pr[1], r * dotP, '#F97316', 0.95 * dotP);
    }
  }

  // Home marker on top.
  let homePt: [number, number] | undefined;
  if (isVisible(home.lat, home.lon, cLon, cLat)) {
    const pr = proj([home.lon, home.lat]);
    if (pr) {
      homePt = [pr[0], pr[1]];
      drawGlowDot(ctx, pr[0], pr[1], 8, '#2563EB', 0.95);
      drawGlowDot(ctx, pr[0], pr[1], 20, '#2563EB', 0.2);
      drawText(ctx, tr(lang, 'scenes.worldMap.you'), pr[0], pr[1] + 20, {
        size: opts.youLabelSize ?? (isZh ? 21 : 16),
        family: isZh ? FONT.serif : FONT.mono,
        weight: 700,
        color: '#2563EB',
        align: 'center',
      });
    }
  }

  // Crisp rim.
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, TAU);
  ctx.strokeStyle = hexToRgba(theme.accent, 0.26);
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.restore();
  return homePt;
}
