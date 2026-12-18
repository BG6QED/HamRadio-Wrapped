import gsap from 'gsap';
import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import type { Lang, Orientation, TzMode, WrappedData } from '../types';
import type { RenderAssets, SceneDefinition } from '../render/core';
import { renderStage, renderTransitionStage, REST_PROGRESS, STAGE_SIZE, type StageState } from '../render/pipeline';
import { canvasToBlob } from './download';
import { sanitizeFilename } from './format';

export class ExportError extends Error {
  code: 'unsupported' | 'aborted' | 'recorder' | 'empty';
  constructor(code: ExportError['code'], message?: string) {
    super(message || code);
    this.name = 'ExportError';
    this.code = code;
  }
}

export interface ExportBase {
  data: WrappedData;
  scenes: SceneDefinition[];
  assets: RenderAssets;
  lang: Lang;
  tzMode: TzMode;
  orientation: Orientation;
  /** Omit the site QR on the summary card (export option). */
  hideQr?: boolean;
}

/** `{CALL}_wrapped_{YEAR}` with the brief's `ham-wrapped` fallback. */
export function exportStem(base: ExportBase): string {
  const raw = (base.data.operator || base.data.stationCall || '').trim().toUpperCase();
  const call = raw.replace(/[^A-Z0-9/]+/g, '').replace(/\//g, '-');
  const tag =
    base.data.window.kind === 'year' && base.data.window.year
      ? String(base.data.window.year)
      : `${base.data.window.startDate}_${base.data.window.endDate}`;
  return sanitizeFilename(`${call || 'ham-wrapped'}_wrapped_${tag}`);
}

export function exportFileName(base: ExportBase, suffix: string, ext: string): string {
  const stem = exportStem(base);
  return `${stem}${suffix ? `_${sanitizeFilename(suffix)}` : ''}.${ext}`;
}

function stateFor(base: ExportBase, sceneIndex: number, progress: number): StageState {
  return {
    data: base.data,
    scenes: base.scenes,
    assets: base.assets,
    lang: base.lang,
    tzMode: base.tzMode,
    orientation: base.orientation,
    sceneIndex,
    progress,
    hideQr: base.hideQr,
  };
}

/** Renders a single still frame through the unified stage pipeline. */
export async function renderPngBlob(
  base: ExportBase,
  sceneIndex: number,
  progress: number,
  scale = 1,
): Promise<Blob> {
  if (!base.scenes.length) throw new ExportError('empty');
  const canvas = document.createElement('canvas');
  renderStage(canvas, stateFor(base, sceneIndex, progress), scale);
  return canvasToBlob(canvas, 'image/png');
}

export interface VideoMime {
  mime: string;
  ext: 'mp4' | 'webm';
  label: string;
}

/**
 * MIME probe order from the brief: MP4 first, then WebM VP9, then plain WebM.
 * Used by the MediaRecorder fallback when WebCodecs is unavailable.
 */
export function pickVideoMime(): VideoMime | null {
  if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') return null;
  if (typeof HTMLCanvasElement === 'undefined' || typeof HTMLCanvasElement.prototype.captureStream !== 'function') {
    return null;
  }
  const candidates: VideoMime[] = [
    { mime: 'video/mp4;codecs=avc1.42E01E', ext: 'mp4', label: 'MP4 / H.264' },
    { mime: 'video/mp4', ext: 'mp4', label: 'MP4' },
    { mime: 'video/webm;codecs=vp9', ext: 'webm', label: 'WebM / VP9' },
    { mime: 'video/webm;codecs=vp8', ext: 'webm', label: 'WebM / VP8' },
    { mime: 'video/webm', ext: 'webm', label: 'WebM' },
  ];
  for (const candidate of candidates) {
    try {
      if (typeof MediaRecorder.isTypeSupported !== 'function' || MediaRecorder.isTypeSupported(candidate.mime)) {
        return candidate;
      }
    } catch {
      // Some engines throw on unusual MIME strings; try the next one.
    }
  }
  return null;
}

export interface RecordOptions {
  fps?: number;
  scale?: number;
  /** Reports progress as two monotonic numbers (done / total, ratio is what matters). */
  onProgress?: (done: number, total: number) => void;
  signal?: AbortSignal;
}

export interface RecordResult {
  blob: Blob;
  mime: string;
  ext: string;
}

/** Shared card transition length in the film, matching the page's card change. */
export const FILM_TRANSITION_SEC = 1.0;

interface FramePlan {
  start: number;
  end: number;
  slice: SceneDefinition[];
  total: number;
  drawAt: (sliceTime: number) => void;
}

function makeFramePlan(base: ExportBase, fromIndex: number, toIndex: number, canvas: HTMLCanvasElement, scale: number): FramePlan {
  const start = Math.max(0, Math.min(fromIndex, base.scenes.length - 1));
  const end = Math.max(start, Math.min(toIndex, base.scenes.length - 1));
  const slice = base.scenes.slice(start, end + 1);
  const total = slice.reduce((sum, s) => sum + s.duration, 0);

  const drawAt = (sliceTime: number): void => {
    const t = Math.max(0, Math.min(total, sliceTime));
    let acc = 0;
    let picked = slice.length - 1;
    let local = slice[slice.length - 1].duration;
    for (let i = 0; i < slice.length; i++) {
      const dur = slice[i].duration;
      if (t < acc + dur || i === slice.length - 1) {
        picked = i;
        local = Math.max(0, Math.min(dur, t - acc));
        break;
      }
      acc += dur;
    }
    const sceneIndex = start + picked;
    const scene = slice[picked];
    const raw = scene.duration > 0 ? Math.max(0, Math.min(1, local / scene.duration)) : 1;
    const hasNext = picked < slice.length - 1;
    // Scenes that hand over to a transition finish their own build before the
    // transition starts so nothing snaps when the next scene forms in. The
    // first scene of a clip frames from its opening; later scenes enter at the
    // resting progress during the transition, then follow resting → full.
    const transStart = Math.max(0, scene.duration - FILM_TRANSITION_SEC);
    const rawA = transStart > 0 ? Math.min(1, local / transStart) : 1;
    let progress: number;
    if (picked === 0) progress = hasNext ? rawA : raw;
    else progress = REST_PROGRESS + (1 - REST_PROGRESS) * (hasNext ? rawA : raw);
    const remaining = scene.duration - local;
    if (hasNext && remaining < FILM_TRANSITION_SEC) {
      const mix = 1 - Math.max(0, remaining) / FILM_TRANSITION_SEC;
      renderTransitionStage(
        canvas,
        stateFor(base, sceneIndex, 1),
        stateFor(base, sceneIndex + 1, REST_PROGRESS),
        mix,
        scale,
      );
    } else {
      renderStage(canvas, stateFor(base, sceneIndex, progress), scale);
    }
  };

  return { start, end, slice, total, drawAt };
}

interface FastEncoderConfig {
  codec: string;
  width: number;
  height: number;
  bitrate: number;
  framerate: number;
  avc?: { format: 'avc' | 'annexb' };
}

/**
 * Offline WebCodecs export: renders and encodes every frame as fast as the
 * machine allows (no real-time waiting), muxing H.264 into MP4 in memory.
 * Returns null when the browser cannot encode H.264 this way so the caller
 * can fall back to MediaRecorder.
 */
async function encodeVideoOffline(
  base: ExportBase,
  fromIndex: number,
  toIndex: number,
  opts: RecordOptions,
): Promise<RecordResult | null> {
  if (!base.scenes.length) throw new ExportError('empty');
  const g = globalThis as unknown as {
    VideoEncoder?: any;
    VideoFrame?: any;
  };
  if (typeof g.VideoEncoder === 'undefined' || typeof g.VideoFrame === 'undefined') return null;

  const fps = Math.max(1, Math.min(60, Math.round(opts.fps ?? 30)));
  const scale = opts.scale ?? 1;
  const dims = STAGE_SIZE[base.orientation];
  const width = Math.round(dims.w * scale);
  const height = Math.round(dims.h * scale);
  const bitrate = Math.round(Math.max(6_000_000, Math.min(20_000_000, width * height * fps * 0.11)));

  const candidates: FastEncoderConfig[] = [
    { codec: 'avc1.640028', width, height, bitrate, framerate: fps, avc: { format: 'avc' } },
    { codec: 'avc1.4d0028', width, height, bitrate, framerate: fps, avc: { format: 'avc' } },
    { codec: 'avc1.42001f', width, height, bitrate, framerate: fps, avc: { format: 'avc' } },
  ];
  let picked: FastEncoderConfig | null = null;
  for (const cfg of candidates) {
    try {
      const support = await g.VideoEncoder.isConfigSupported(cfg);
      if (support?.supported) {
        picked = cfg;
        break;
      }
    } catch {
      // try the next profile
    }
  }
  if (!picked) return null;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const plan = makeFramePlan(base, fromIndex, toIndex, canvas, scale);
  const totalFrames = Math.max(1, Math.ceil(plan.total * fps));

  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    video: { codec: 'avc', width, height, frameRate: fps },
    fastStart: 'in-memory',
  });

  let fatal: Error | null = null;
  const encoder = new g.VideoEncoder({
    output: (chunk: any, meta: any) => {
      try {
        muxer.addVideoChunk(chunk, meta);
      } catch (err) {
        fatal = err instanceof Error ? err : new Error(String(err));
      }
    },
    error: (err: unknown) => {
      fatal = err instanceof Error ? err : new Error(String(err));
    },
  });

  const signal = opts.signal;
  const frameDurUs = Math.round(1_000_000 / fps);
  const keyEvery = Math.max(1, Math.round(fps * 2));
  try {
    encoder.configure(picked);
  } catch {
    try {
      encoder.close();
    } catch {
      // ignore
    }
    return null;
  }

  try {
    for (let i = 0; i < totalFrames; i++) {
      if (signal?.aborted) throw new ExportError('aborted');
      if (fatal) throw fatal;
      plan.drawAt(i / fps);
      const frame = new g.VideoFrame(canvas, {
        timestamp: Math.round(i * frameDurUs),
        duration: frameDurUs,
      });
      encoder.encode(frame, { keyFrame: i % keyEvery === 0 });
      frame.close();
      // Keep the encoder queue shallow so memory stays flat while pushing speed.
      while (encoder.encodeQueueSize > 8) {
        if (signal?.aborted) throw new ExportError('aborted');
        if (fatal) throw fatal;
        await new Promise<void>((resolve) => window.setTimeout(resolve, 1));
      }
      if (i % 5 === 0) {
        opts.onProgress?.(i + 1, totalFrames);
        // Yield so the progress overlay and cancel button stay responsive.
        await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
      }
    }
    if (signal?.aborted) throw new ExportError('aborted');
    if (fatal) throw fatal;
    opts.onProgress?.(totalFrames, totalFrames);
    await encoder.flush();
    if (fatal) throw fatal;
    encoder.close();
    muxer.finalize();
    const buffer = target.buffer;
    if (!buffer || !buffer.byteLength) return null;
    return { blob: new Blob([buffer], { type: 'video/mp4' }), mime: 'video/mp4', ext: 'mp4' };
  } catch (err) {
    try {
      encoder.close();
    } catch {
      // ignore
    }
    if (err instanceof ExportError) throw err;
    if (signal?.aborted) throw new ExportError('aborted');
    // Partial/failed hardware encode: let MediaRecorder take over.
    return null;
  }
}

/** Real-time MediaRecorder fallback (WebM on browsers without H.264 WebCodecs). */
function recordStageVideoRealtime(
  base: ExportBase,
  fromIndex: number,
  toIndex: number,
  opts: RecordOptions,
): Promise<RecordResult> {
  const choice = pickVideoMime();
  if (!choice) return Promise.reject(new ExportError('unsupported'));
  if (!base.scenes.length) return Promise.reject(new ExportError('empty'));

  const fps = Math.max(1, Math.min(60, Math.round(opts.fps ?? 30)));
  const scale = opts.scale ?? 1;
  const signal = opts.signal;
  if (signal?.aborted) return Promise.reject(new ExportError('aborted'));

  const canvas = document.createElement('canvas');
  const plan = makeFramePlan(base, fromIndex, toIndex, canvas, scale);
  plan.drawAt(0);

  let stream: MediaStream;
  try {
    stream = canvas.captureStream(fps);
  } catch {
    return Promise.reject(new ExportError('unsupported'));
  }

  let recorder: MediaRecorder;
  try {
    recorder = new MediaRecorder(stream, {
      mimeType: choice.mime,
      videoBitsPerSecond: 8_000_000,
    });
  } catch {
    try {
      recorder = new MediaRecorder(stream);
    } catch {
      stream.getTracks().forEach((t) => t.stop());
      return Promise.reject(new ExportError('unsupported'));
    }
  }

  return new Promise<RecordResult>((resolve, reject) => {
    const chunks: Blob[] = [];
    let settled = false;
    let aborted = false;
    let finalizing = false;
    let lastReport = 0;
    const proxy = { t: 0 };
    let tl: gsap.core.Timeline | undefined;

    const cleanup = (): void => {
      try {
        tl?.kill();
      } catch {
        // already dead
      }
      signal?.removeEventListener('abort', onAbort);
      try {
        stream.getTracks().forEach((t) => t.stop());
      } catch {
        // ignore
      }
    };

    const fail = (err: Error): void => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(err);
    };

    tl = gsap.timeline({
      paused: true,
      onUpdate: () => {
        plan.drawAt(proxy.t);
        const now = performance.now();
        if (opts.onProgress && (now - lastReport > 90 || proxy.t >= plan.total)) {
          lastReport = now;
          opts.onProgress(Math.min(plan.total, proxy.t), plan.total);
        }
      },
      onComplete: () => finalize(),
    });
    tl.to(proxy, { t: plan.total, duration: plan.total, ease: 'none' }, 0);

    function finalize(): void {
      if (finalizing || settled) return;
      finalizing = true;
      plan.drawAt(plan.total);
      opts.onProgress?.(plan.total, plan.total);
      window.setTimeout(() => {
        try {
          if (recorder.state !== 'inactive') recorder.stop();
        } catch {
          fail(new ExportError('recorder'));
        }
      }, 220);
    }

    function onAbort(): void {
      aborted = true;
      try {
        tl?.kill();
      } catch {
        // ignore
      }
      try {
        if (recorder.state !== 'inactive') recorder.stop();
      } catch {
        fail(new ExportError('aborted'));
      }
    }

    recorder.ondataavailable = (event: BlobEvent) => {
      if (event.data && event.data.size > 0) chunks.push(event.data);
    };
    recorder.onerror = () => {
      fail(new ExportError(aborted ? 'aborted' : 'recorder'));
    };
    recorder.onstop = () => {
      if (aborted) {
        fail(new ExportError('aborted'));
        return;
      }
      if (settled) return;
      settled = true;
      cleanup();
      const mime = recorder.mimeType || choice.mime;
      const ext = /mp4/i.test(mime) ? 'mp4' : choice.ext;
      const blob = new Blob(chunks, { type: mime.split(';')[0] || 'video/webm' });
      if (!blob.size) {
        reject(new ExportError('recorder'));
        return;
      }
      resolve({ blob, mime, ext });
    };

    signal?.addEventListener('abort', onAbort, { once: true });

    try {
      recorder.start(250);
    } catch {
      fail(new ExportError('recorder'));
      return;
    }
    tl.play(0);
  });
}

/**
 * Exports scenes `[fromIndex..toIndex]` as a video. Uses offline WebCodecs
 * H.264 encoding (much faster than real time) when available and seamlessly
 * falls back to MediaRecorder otherwise. Card transitions match the page.
 */
export async function recordStageVideo(
  base: ExportBase,
  fromIndex: number,
  toIndex: number,
  opts: RecordOptions = {},
): Promise<RecordResult> {
  if (!base.scenes.length) throw new ExportError('empty');
  if (opts.signal?.aborted) throw new ExportError('aborted');
  const fast = await encodeVideoOffline(base, fromIndex, toIndex, opts);
  if (fast) return fast;
  if (opts.signal?.aborted) throw new ExportError('aborted');
  return recordStageVideoRealtime(base, fromIndex, toIndex, opts);
}
