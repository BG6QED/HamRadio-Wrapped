import { clamp01, hexToRgba } from './core';

const TAU = Math.PI * 2;

export type Pt = [number, number];

function halo(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha: number): void {
  if (alpha <= 0.001 || r <= 0) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, hexToRgba(color, alpha));
  g.addColorStop(0.42, hexToRgba(color, alpha * 0.42));
  g.addColorStop(1, hexToRgba(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

export interface WavefrontOpts {
  color: string;
  /** Spacing between successive wavefronts, px. */
  gap?: number;
  /** Half-angle of each wavefront arc, radians. */
  spread?: number;
  width?: number;
  alpha?: number;
  /** Brightness factor of the oldest (rearmost) wavefront. */
  floor?: number;
  glow?: number;
  /** Cyclic drift 0..1 — animate with p so the fronts glide outward. */
  flow?: number;
  /** Translucent beam cone under the fronts (true or strength multiplier). */
  wash?: boolean | number;
  /** Dark halo under each front (for bright skies). */
  underlay?: boolean;
  underlayColor?: string;
  /** Thin white highlight arc inside each front (for dark scenes). */
  glint?: boolean;
  /** Small luminous spark on the leading front. */
  tip?: boolean;
}

/**
 * Radio wavefronts: a cone of concentric phase fronts radiating from
 * `origin` toward `toward`. Nothing is drawn as a straight ray — the signal
 * is a train of ripples whose reach is driven by `progress`.
 * Returns the centre point of the leading front.
 */
export function drawWavefronts(
  ctx: CanvasRenderingContext2D,
  origin: Pt,
  toward: Pt,
  progress: number,
  opts: WavefrontOpts,
): Pt {
  const dx = toward[0] - origin[0];
  const dy = toward[1] - origin[1];
  const dist = Math.max(1e-3, Math.hypot(dx, dy));
  const ang = Math.atan2(dy, dx);
  const gap = opts.gap ?? 30;
  const spread = opts.spread ?? 0.1;
  const width = opts.width ?? 2.2;
  const alpha = opts.alpha ?? 0.92;
  const floor = opts.floor ?? 0.18;
  const glow = opts.glow ?? 0;
  const prog = clamp01(progress);
  if (prog <= 0.002) return origin;
  const headR = prog * dist;
  const flow = ((((opts.flow ?? 0) % 1) + 1) % 1);
  const underColor = opts.underlayColor ?? 'rgba(8,15,38,0.32)';

  if (opts.wash) {
    const w = typeof opts.wash === 'number' ? opts.wash : 1;
    const g = ctx.createRadialGradient(origin[0], origin[1], 0, origin[0], origin[1], headR);
    g.addColorStop(0, hexToRgba(opts.color, 0.01 * w));
    g.addColorStop(0.5, hexToRgba(opts.color, 0.035 * w));
    g.addColorStop(1, hexToRgba(opts.color, 0.1 * w));
    ctx.save();
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(origin[0], origin[1]);
    ctx.arc(origin[0], origin[1], headR, ang - spread, ang + spread);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.lineCap = 'round';

  const frontAlpha = (r: number, k: number) =>
    alpha * (floor + (1 - floor) * Math.pow(k, 1.55)) * clamp01(r / (gap * 0.85));

  for (let r = gap * flow; r <= headR + 0.01; r += gap) {
    if (r < 1.5) continue;
    const k = clamp01(r / headR);
    const a = frontAlpha(r, k);
    if (a <= 0.012) continue;
    const lw = width * (0.7 + 0.5 * k);

    if (opts.underlay) {
      ctx.globalAlpha = Math.min(1, a * 0.95);
      ctx.strokeStyle = underColor;
      ctx.lineWidth = lw + 2.6;
      ctx.beginPath();
      ctx.arc(origin[0], origin[1], r, ang - spread, ang + spread);
      ctx.stroke();
    }

    ctx.globalAlpha = a;
    ctx.strokeStyle = opts.color;
    ctx.lineWidth = lw;
    if (glow > 0 && k > 0.45) {
      ctx.shadowColor = opts.color;
      ctx.shadowBlur = glow * (0.35 + 0.65 * k);
    } else {
      ctx.shadowBlur = 0;
    }
    ctx.beginPath();
    ctx.arc(origin[0], origin[1], r, ang - spread, ang + spread);
    ctx.stroke();

    if (opts.glint && r > 3) {
      ctx.shadowBlur = 0;
      ctx.globalAlpha = a * 0.55;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = Math.max(0.8, lw * 0.32);
      ctx.beginPath();
      ctx.arc(origin[0], origin[1], r - lw * 0.55, ang - spread * 0.92, ang + spread * 0.92);
      ctx.stroke();
    }
  }
  ctx.restore();

  const head: Pt = [origin[0] + Math.cos(ang) * headR, origin[1] + Math.sin(ang) * headR];
  if (opts.tip && prog > 0.01 && prog < 0.992) {
    ctx.save();
    halo(ctx, head[0], head[1], Math.max(16, width * 8), opts.color, 0.5);
    ctx.beginPath();
    ctx.arc(head[0], head[1], Math.max(2.6, width * 1.15), 0, TAU);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(head[0], head[1], Math.max(1.5, width * 0.68), 0, TAU);
    ctx.fillStyle = opts.color;
    ctx.fill();
    ctx.restore();
  }
  return head;
}

export interface DaySpiralOpts {
  cx: number;
  cy: number;
  rOuter: number;
  rInner: number;
  turns?: number;
  /** Span of the wait in days — one bead per day (clamped to 12..420). */
  days: number;
  /** 0..1 reveal along the spiral. */
  progress: number;
  color: string;
  dimColor?: string;
  /** Dot radius multiplier. */
  dot?: number;
  alpha?: number;
  head?: boolean;
}

export interface DaySpiralLayout {
  start: Pt;
  end: Pt;
  count: number;
  litFloat: number;
}

/**
 * The waiting orbit: one bead per day, wound inward as a spiral from the
 * previous contact to the reunion. Unlit days are dim beads; the reveal
 * lights them one by one with a travelling spark at the head.
 */
export function drawDaySpiral(ctx: CanvasRenderingContext2D, opts: DaySpiralOpts): DaySpiralLayout {
  const N = Math.max(12, Math.min(420, Math.round(opts.days)));
  const turns = opts.turns ?? 2.5;
  const SAMPLES = 900;
  const raw = (u: number): Pt => {
    const th = Math.PI + u * turns * TAU;
    const r = opts.rOuter + (opts.rInner - opts.rOuter) * u;
    return [opts.cx + Math.cos(th) * r, opts.cy + Math.sin(th) * r];
  };
  const pts: Pt[] = [];
  const cum: number[] = [0];
  for (let i = 0; i <= SAMPLES; i++) {
    const pt = raw(i / SAMPLES);
    pts.push(pt);
    if (i > 0) cum.push(cum[i - 1] + Math.hypot(pt[0] - pts[i - 1][0], pt[1] - pts[i - 1][1]));
  }
  const total = cum[SAMPLES];
  const dayPts: Pt[] = [];
  let cursor = 0;
  for (let i = 0; i < N; i++) {
    const target = total * (i / Math.max(1, N - 1));
    while (cursor < SAMPLES - 1 && cum[cursor + 1] < target) cursor++;
    const span = cum[cursor + 1] - cum[cursor] || 1;
    const f = clamp01((target - cum[cursor]) / span);
    const a = pts[cursor];
    const b = pts[cursor + 1];
    dayPts.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
  }

  const prog = clamp01(opts.progress);
  const litFloat = prog * (N - 1);
  const lit = Math.floor(litFloat);
  const overall = opts.alpha ?? 1;
  const baseR = opts.dot ?? 1;
  const color = opts.color;
  const dim = opts.dimColor ?? 'rgba(15,23,42,0.12)';

  ctx.save();
  // Days still to come: faint bead orbit.
  ctx.fillStyle = dim;
  for (let i = lit + 1; i < N; i++) {
    ctx.globalAlpha = overall;
    ctx.beginPath();
    ctx.arc(dayPts[i][0], dayPts[i][1], 1.5 * baseR, 0, TAU);
    ctx.fill();
  }
  // Days already waited: colour deepens and beads swell toward the reunion.
  for (let i = 0; i <= lit && i < N; i++) {
    const u = i / (N - 1);
    const marker = i % 30 === 0;
    const r = (1.45 + 0.8 * u + (marker ? 0.95 : 0)) * baseR;
    const a = overall * (0.5 + 0.48 * u);
    ctx.globalAlpha = a;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(dayPts[i][0], dayPts[i][1], r, 0, TAU);
    ctx.fill();
    if (marker) {
      ctx.globalAlpha = a * 0.92;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(dayPts[i][0], dayPts[i][1], r * 0.42, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();

  if (prog > 0.001 && prog < 0.999 && opts.head !== false) {
    const i0 = Math.min(N - 2, lit);
    const f = litFloat - i0;
    const a = dayPts[i0];
    const b = dayPts[i0 + 1];
    const hx = a[0] + (b[0] - a[0]) * f;
    const hy = a[1] + (b[1] - a[1]) * f;
    ctx.save();
    ctx.globalAlpha = overall;
    halo(ctx, hx, hy, 26 * baseR, color, 0.42);
    ctx.beginPath();
    ctx.arc(hx, hy, 5.2 * baseR, 0, TAU);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(hx, hy, 3.1 * baseR, 0, TAU);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  }

  return { start: dayPts[0], end: dayPts[N - 1], count: N, litFloat };
}
