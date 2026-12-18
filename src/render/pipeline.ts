import type { Lang, Orientation, TzMode, WrappedData } from '../types';
import {
  makeSceneEnv,
  POSTER_H,
  POSTER_W,
  type RenderAssets,
  type SceneDefinition,
  type SceneId,
} from './core';
import { getSceneDrawer } from './registry';
import { drawLandscapeScene, WIDE_H, WIDE_W } from './landscape';
import { clamp01 } from './core';
import { paintCardTransition, transitionPhases } from './transition';

/** Progress a scene rests at before scrolling drives its elements further. */
export const REST_PROGRESS = 0.58;

/**
 * Canvas stage pipeline.
 *
 * Portrait (1080 x 1920) and landscape (1920 x 1080) are authored as two
 * separate compositions: poster scenes for 9:16, `landscape.ts` for 16:9.
 * Both feed the live view, the PNG exporter and the video exporter.
 */
export interface StageState {
  data: WrappedData;
  scenes: SceneDefinition[];
  assets: RenderAssets;
  lang: Lang;
  tzMode: TzMode;
  orientation: Orientation;
  sceneIndex: number;
  progress: number;
  backdropOnly?: boolean;
  /** Skip the site QR on the summary card (exports only). */
  hideQr?: boolean;
}

export const STAGE_SIZE: Record<Orientation, { w: number; h: number }> = {
  portrait: { w: POSTER_W, h: POSTER_H },
  landscape: { w: WIDE_W, h: WIDE_H },
};

/** Canvas `scale` is the device-pixel ratio applied on top of logical size. */
const buffers = new Map<number, HTMLCanvasElement>();

function getBuffer(scale: number): HTMLCanvasElement {
  let canvas = buffers.get(scale);
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.width = Math.round(POSTER_W * scale);
    canvas.height = Math.round(POSTER_H * scale);
    buffers.set(scale, canvas);
  }
  return canvas;
}

/** Paints one portrait poster scene at `[0..1]` progress into a context at DPR `scale`. */
export function paintPoster(
  ctx: CanvasRenderingContext2D,
  state: StageState,
  sceneIndex: number,
  progress: number,
  scale = 1,
): void {
  const scene = state.scenes[sceneIndex];
  if (!scene) return;
  ctx.save();
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, POSTER_W, POSTER_H);
  const env = makeSceneEnv(
    ctx,
    scene,
    sceneIndex,
    state.scenes.length,
    Math.max(0, Math.min(1, progress)),
    state.data,
    state.assets,
    { width: POSTER_W, height: POSTER_H, lang: state.lang, tzMode: state.tzMode, backdropOnly: state.backdropOnly, hideQr: state.hideQr },
  );
  getSceneDrawer(scene.id)(env);
  ctx.restore();
}

/** Paints one true 16:9 landscape scene at `[0..1]` progress at DPR `scale`. */
export function paintLandscape(
  ctx: CanvasRenderingContext2D,
  state: StageState,
  sceneIndex: number,
  progress: number,
  scale = 1,
): void {
  const scene = state.scenes[sceneIndex];
  if (!scene) return;
  ctx.save();
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, WIDE_W, WIDE_H);
  const env = makeSceneEnv(
    ctx,
    scene,
    sceneIndex,
    state.scenes.length,
    Math.max(0, Math.min(1, progress)),
    state.data,
    state.assets,
    { width: WIDE_W, height: WIDE_H, lang: state.lang, tzMode: state.tzMode, margin: 96, backdropOnly: state.backdropOnly, hideQr: state.hideQr },
  );
  drawLandscapeScene(env);
  ctx.restore();
}

/** Renders the active scene (portrait poster or landscape spread) to `target`. */
export function renderStage(target: HTMLCanvasElement, state: StageState, scale = 1): void {
  const dims = STAGE_SIZE[state.orientation];
  const pw = Math.round(dims.w * scale);
  const ph = Math.round(dims.h * scale);
  if (target.width !== pw) target.width = pw;
  if (target.height !== ph) target.height = ph;
  const ctx = target.getContext('2d');
  if (!ctx) return;

  if (state.orientation === 'landscape') {
    paintLandscape(ctx, state, state.sceneIndex, state.progress, scale);
    return;
  }

  const buf = getBuffer(scale);
  const bctx = buf.getContext('2d');
  if (!bctx) return;
  paintPoster(bctx, state, state.sceneIndex, state.progress, scale);

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, pw, ph);
  ctx.drawImage(buf, 0, 0);
}

const transitionBuffers = new Map<string, HTMLCanvasElement>();

function getTransitionBuffer(key: string, w: number, h: number): HTMLCanvasElement {
  let canvas = transitionBuffers.get(key);
  if (!canvas) {
    canvas = document.createElement('canvas');
    transitionBuffers.set(key, canvas);
  }
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  return canvas;
}

/**
 * Renders a card-to-card transition shared by the scroll story and the video
 * exporter. Both frames are rendered through the normal stage pipeline, then
 * composited by `paintCardTransition` in logical stage coordinates.
 */
const backdropCache = new Map<string, HTMLCanvasElement>();
const MAX_BACKDROPS = 6;

/** Backdrop-only render of a scene (palette + artwork, no text/content). */
function getBackdropBuffer(state: StageState, sceneIndex: number, scale: number, pw: number, ph: number): HTMLCanvasElement {
  const sceneId = state.scenes[sceneIndex]?.id ?? 'intro';
  const key = `${state.orientation}:${pw}x${ph}:${sceneId}`;
  const hit = backdropCache.get(key);
  if (hit) {
    backdropCache.delete(key);
    backdropCache.set(key, hit);
    return hit;
  }
  const canvas = document.createElement('canvas');
  canvas.width = pw;
  canvas.height = ph;
  renderStage(canvas, { ...state, sceneIndex, progress: 0, backdropOnly: true }, scale);
  backdropCache.set(key, canvas);
  while (backdropCache.size > MAX_BACKDROPS) {
    const oldestKey = backdropCache.keys().next().value;
    if (oldestKey === undefined) break;
    const old = backdropCache.get(oldestKey);
    backdropCache.delete(oldestKey);
    if (old) {
      old.width = 1;
      old.height = 1;
    }
  }
  return canvas;
}

export function renderTransitionStage(
  target: HTMLCanvasElement,
  stateA: StageState,
  stateB: StageState,
  mix: number,
  scale = 1,
): void {
  const dims = STAGE_SIZE[stateA.orientation];
  const pw = Math.round(dims.w * scale);
  const ph = Math.round(dims.h * scale);
  if (target.width !== pw) target.width = pw;
  if (target.height !== ph) target.height = ph;
  const timing = transitionPhases(mix);
  const backA = getBackdropBuffer(stateA, stateA.sceneIndex, scale, pw, ph);
  const backB = getBackdropBuffer(stateB, stateB.sceneIndex, scale, pw, ph);
  const fullA = getTransitionBuffer('a', pw, ph);
  const fullB = getTransitionBuffer('b', pw, ph);
  // Scenes stay in place; their own elements do the moving. The outgoing card
  // rewinds to its backdrop, the backdrop field crossfades between palettes,
  // then the incoming card rebuilds its elements from the opening frames.
  if (timing.alphaA > 0.002) {
    const pA = clamp01(stateA.progress * (1 - timing.out));
    renderStage(fullA, { ...stateA, progress: pA, backdropOnly: false }, scale);
  }
  if (timing.alphaB > 0.002) {
    const pB = clamp01(stateB.progress * timing.in);
    renderStage(fullB, { ...stateB, progress: pB, backdropOnly: false }, scale);
  }
  const ctx = target.getContext('2d');
  if (!ctx) return;
  ctx.save();
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.filter = 'none';
  ctx.clearRect(0, 0, dims.w, dims.h);
  paintCardTransition(ctx, dims.w, dims.h, backA, backB, fullA, fullB, mix);
  ctx.restore();
}

export function totalDuration(scenes: SceneDefinition[]): number {
  return scenes.reduce((sum, s) => sum + s.duration, 0);
}

export function findSceneIndex(scenes: SceneDefinition[], id: SceneId): number {
  return scenes.findIndex((s) => s.id === id);
}
