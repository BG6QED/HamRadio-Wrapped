import type { FeatureCollection, Geometry } from 'geojson';
import type { AwardImage, Lang, TzMode, WrappedData } from '../types';
import { setCopyWindow } from '../lib/i18n';

export type SceneId =
  | 'intro'
  | 'station'
  | 'bookends'
  | 'oldFriends'
  | 'steadyFriends'
  | 'reunion'
  | 'newFriends'
  | 'peakHour'
  | 'farthest'
  | 'nearest'
  | 'worldMap'
  | 'taste'
  | 'career'
  | 'onTheRoad'
  | 'propModes'
  | 'rarePropEme'
  | 'rarePropMs'
  | 'rarePropAs'
  | 'rarePropAur'
  | 'satellites'
  | 'contests'
  | 'honors'
  | 'rarePrefixes'
  | 'heatmap'
  | 'streak'
  | 'records'
  | 'resonance'
  | 'moment'
  | 'awards'
  | 'outro';

export interface SceneDefinition {
  id: SceneId;
  duration: number;
  labelKey: string;
}

export interface RenderAssets {
  world: FeatureCollection;
  awardImages: AwardImage[];
}

export interface RenderOptions {
  width: number;
  height: number;
  lang: Lang;
  tzMode: TzMode;
  margin?: number;
  /** Draw only the scene's backdrop (no chrome, headings, charts or text). */
  backdropOnly?: boolean;
  /** Skip the site QR on the summary card (used by exports). */
  hideQr?: boolean;
}

export const POSTER_W = 1080;
export const POSTER_H = 1920;

/**
 * Country geometry for the world maps. Loaded on demand via loadWorld() so the
 * 106 KB topojson + topojson-client stay out of the initial bundle. Exported as
 * a live binding: every `import { WORLD }` sees the populated value once loaded.
 * Safe to treat as ready after `await loadWorld()` (called before first paint).
 */
export let WORLD: FeatureCollection = { type: 'FeatureCollection', features: [] };

let worldLoad: Promise<void> | undefined;
export function loadWorld(): Promise<void> {
  if (worldLoad) return worldLoad;
  worldLoad = Promise.all([
    import('topojson-client'),
    import('world-atlas/countries-110m.json'),
  ])
    .then(([{ feature }, topoMod]) => {
      const topo = topoMod.default as unknown as { objects: { countries: never } };
      WORLD = feature(topo as never, topo.objects.countries) as unknown as FeatureCollection<Geometry>;
    })
    .catch((err) => {
      worldLoad = undefined; // allow a retry on next call
      throw err;
    });
  return worldLoad;
}

export const C = {
  ink: '#FFFFFF',
  inkDeep: '#FFFFFF',
  navy: '#F8FAFC',
  navyLift: '#EEF2FF',
  amber: '#2563EB',
  honey: '#7C3AED',
  coral: '#F97316',
  cream: '#0F172A',
  paper: '#0F172A',
  muted: '#64748B',
  dim: '#94A3B8',
  line: 'rgba(15,23,42,0.12)',
  cyan: '#0EA5E9',
  red: '#F43F5E',
};

export const FONT = {
  display: '"Inter Variable", "Noto Sans SC Variable", "Microsoft YaHei", sans-serif',
  sans: '"Inter Variable", "Noto Sans SC Variable", "Microsoft YaHei", sans-serif',
  serif: '"Noto Sans SC Variable", "Inter Variable", "Microsoft YaHei", sans-serif',
  mono: '"JetBrains Mono Variable", monospace',
};

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - clamp01(t), 3);
}

export function easeOutQuint(t: number): number {
  return 1 - Math.pow(1 - clamp01(t), 5);
}

export function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/** Normalised segment progress: 0 before a, 1 after b. */
export function seg(p: number, a: number, b: number): number {
  if (b <= a) return p >= b ? 1 : 0;
  return clamp01((p - a) / (b - a));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function hexToRgba(hex: string, alpha: number): string {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(full, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, alpha))})`;
}

export interface SceneEnv {
  ctx: CanvasRenderingContext2D;
  W: number;
  H: number;
  p: number;
  scene: SceneDefinition;
  sceneIdx: number;
  sceneCount: number;
  data: WrappedData;
  assets: RenderAssets;
  lang: Lang;
  tzMode: TzMode;
  M: number;
  isZh: boolean;
  backdropOnly: boolean;
  hideQr: boolean;
}

export function makeSceneEnv(
  ctx: CanvasRenderingContext2D,
  scene: SceneDefinition,
  sceneIdx: number,
  sceneCount: number,
  progress: number,
  data: WrappedData,
  assets: RenderAssets,
  opts: RenderOptions,
): SceneEnv {
  setCopyWindow(data.window?.kind);
  return {
    ctx,
    W: opts.width,
    H: opts.height,
    p: clamp01(progress),
    scene,
    sceneIdx,
    sceneCount,
    data,
    assets,
    lang: opts.lang,
    tzMode: opts.tzMode,
    M: opts.margin ?? 84,
    isZh: opts.lang.startsWith('zh'),
    backdropOnly: opts.backdropOnly === true,
    hideQr: opts.hideQr === true,
  };
}

