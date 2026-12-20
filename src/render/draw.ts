import { C, FONT, clamp01, hexToRgba, mulberry32, type SceneEnv } from './core';
import { SITE_HOST } from '../lib/site';

export interface TextOpts {
  size?: number;
  weight?: number | string;
  family?: string;
  color?: string;
  alpha?: number;
  align?: CanvasTextAlign;
  tracking?: number;
  maxWidth?: number;
}

export function setFont(ctx: CanvasRenderingContext2D, weight: number | string, size: number, family: string): void {
  ctx.font = `${weight} ${size}px ${family}`;
}

export function drawText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  opts: TextOpts = {},
): void {
  const {
    size = 32,
    weight = 500,
    family = FONT.sans,
    color = C.cream,
    alpha = 1,
    align = 'left',
    tracking = 0,
  } = opts;
  if (!text) return;
  setFont(ctx, weight, size, family);
  const prevA = ctx.globalAlpha;
  ctx.globalAlpha = prevA * clamp01(alpha);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  if (tracking) {
    drawTracked(ctx, text, x, y, tracking, align, size);
  } else {
    ctx.fillText(text, x, y);
  }
  ctx.globalAlpha = prevA;
}

function drawTracked(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  tracking: number,
  align: CanvasTextAlign,
  size: number,
): void {
  const chars = [...text];
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + tracking * Math.max(0, chars.length - 1);
  let cursor = x;
  if (align === 'center') cursor = x - total / 2;
  else if (align === 'right') cursor = x - total;
  ctx.textAlign = 'left';
  for (let i = 0; i < chars.length; i++) {
    ctx.fillText(chars[i], cursor, y);
    cursor += widths[i] + tracking;
  }
  // Keep approximate baseline consistent with top alignment.
  void size;
}

export function measureTracked(ctx: CanvasRenderingContext2D, text: string, size: number, tracking: number, weight: number | string, family: string): number {
  setFont(ctx, weight, size, family);
  return [...text].reduce((sum, ch) => sum + ctx.measureText(ch).width, 0) + tracking * Math.max(0, [...text].length - 1);
}

/** Letter-spaced label, mostly used for mono / uppercase eyebrows. */
export function spacedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  opts: TextOpts = {},
): number {
  const { size = 22, weight = 600, family = FONT.mono, tracking = 4, align = 'left', alpha = 1, color = C.muted } = opts;
  const width = measureTracked(ctx, text, size, tracking, weight, family);
  let startX = x;
  if (align === 'center') startX = x - width / 2;
  else if (align === 'right') startX = x - width;
  drawText(ctx, text, startX, y, { size, weight, family, color, alpha, align: 'left', tracking });
  return width;
}

const CLOSING_PUNCT = /^[，。；：！？、）》」』】,.!?;:%)]$/;

/** Word-aware wrapping that also breaks CJK per character and keeps punctuation with its phrase. */
export function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const out: string[] = [];
  const paragraphs = text.split('\n');
  for (const paragraph of paragraphs) {
    if (!paragraph.trim()) {
      out.push('');
      continue;
    }
    const tokens = paragraph.match(/[\u2E80-\u9FFF\uF900-\uFAFF\uFF00-\uFFEF]|[^\s\u2E80-\u9FFF\uF900-\uFAFF\uFF00-\uFFEF]+|\s+/g) || [];
    let line = '';
    for (const token of tokens) {
      if (/^\s+$/.test(token)) {
        if (line && !line.endsWith(' ')) line += ' ';
        continue;
      }
      const candidate = line + token;
      if (!line || ctx.measureText(candidate).width <= maxWidth || (CLOSING_PUNCT.test(token) && ctx.measureText(candidate).width <= maxWidth * 1.04)) {
        line = candidate;
      } else {
        out.push(line.replace(/\s+$/, ''));
        line = token;
      }
    }
    if (line.trim()) out.push(line.replace(/\s+$/, ''));
    else if (!out.length) out.push('');
  }
  return out;
}

export interface ParagraphOpts extends TextOpts {
  lineHeight?: number;
  maxLines?: number;
}

/** Draws wrapped text; returns the y coordinate just below the last line. */
export function drawParagraph(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  opts: ParagraphOpts = {},
): { y: number; lines: number; size: number } {
  const {
    size = 38,
    weight = 500,
    family = FONT.serif,
    color = C.cream,
    alpha = 1,
    align = 'left',
    lineHeight = Math.round(size * 1.55),
    maxLines,
  } = opts;
  setFont(ctx, weight, size, family);
  let lines = wrapLines(ctx, text, maxWidth);
  let truncated = false;
  if (maxLines && lines.length > maxLines) {
    lines = lines.slice(0, maxLines);
    truncated = true;
  }
  const prevA = ctx.globalAlpha;
  ctx.globalAlpha = prevA * clamp01(alpha);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  const drawX = align === 'center' ? x + maxWidth / 2 : align === 'right' ? x + maxWidth : x;
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];
    if (truncated && i === lines.length - 1) line = `${line.replace(/\s+$/, '')}…`;
    if (opts.tracking) drawTracked(ctx, line, drawX, y + i * lineHeight, opts.tracking, align, size);
    else ctx.fillText(line, drawX, y + i * lineHeight);
  }
  ctx.globalAlpha = prevA;
  return { y: y + lines.length * lineHeight, lines: lines.length, size };
}

/** Finds the largest size ≤ baseSize for which every explicit line fits maxWidth. */
export function fitSize(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  baseSize: number,
  family: string,
  weight: number | string,
  minSize = 42,
): number {
  const lines = text.split('\n');
  setFont(ctx, weight, baseSize, family);
  let widest = 0;
  for (const line of lines) widest = Math.max(widest, ctx.measureText(line).width);
  if (widest <= maxWidth || widest === 0) return baseSize;
  return Math.max(minSize, Math.floor(baseSize * (maxWidth / widest) * 0.985));
}

/** Fitted display heading. Returns the y coordinate below the last line. */
export function drawHeading(
  env: SceneEnv,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  opts: {
    baseSize?: number;
    minSize?: number;
    weight?: number;
    family?: string;
    color?: string;
    alpha?: number;
    align?: CanvasTextAlign;
    lineHeightRatio?: number;
    maxSize?: number;
  } = {},
): { y: number; size: number; lineHeight: number } {
  const { ctx } = env;
  const baseSize = opts.baseSize ?? (env.isZh ? 88 : 74);
  const family = opts.family ?? FONT.serif;
  const weight = opts.weight ?? 800;
  const size = Math.min(opts.maxSize ?? 120, fitSize(ctx, text, maxWidth, baseSize, family, weight, opts.minSize ?? 44));
  const lineHeight = Math.round(size * (opts.lineHeightRatio ?? (env.isZh ? 1.24 : 1.12)));
  const res = drawParagraph(ctx, text, x, y, maxWidth, {
    size,
    weight,
    family,
    color: opts.color ?? C.cream,
    alpha: opts.alpha ?? 1,
    align: opts.align,
    lineHeight,
  });
  return { y: res.y, size, lineHeight };
}

/** Warm amber-to-honey gradient for display numerals. */
export function amberGradient(ctx: CanvasRenderingContext2D, y0: number, y1: number, alpha = 1): CanvasGradient {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, hexToRgba('#3B82F6', alpha));
  g.addColorStop(0.5, hexToRgba('#6366F1', alpha));
  g.addColorStop(1, hexToRgba('#8B5CF6', alpha));
  return g;
}

export function creamGradient(ctx: CanvasRenderingContext2D, y0: number, y1: number, alpha = 1): CanvasGradient {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, hexToRgba('#0F172A', alpha));
  g.addColorStop(1, hexToRgba('#475569', alpha));
  return g;
}

/** Giant gradient number / numeral. */
export function drawHeroNumber(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  opts: { align?: CanvasTextAlign; alpha?: number; fill?: string | CanvasGradient; weight?: number; tracking?: number; family?: string } = {},
): void {
  const { align = 'left', alpha = 1, weight = 800, tracking = -size * 0.035, family = FONT.display } = opts;
  setFont(ctx, weight, size, family);
  const prevA = ctx.globalAlpha;
  ctx.globalAlpha = prevA * clamp01(alpha);
  ctx.fillStyle = opts.fill ?? amberGradient(ctx, y, y + size);
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  if (tracking) drawTracked(ctx, text, x, y, tracking, align, size);
  else ctx.fillText(text, x, y);
  ctx.globalAlpha = prevA;
}

export function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  // Editorial, sharp corners: never rounder than a crisp 4px hairline.
  const radius = Math.max(0, Math.min(r, 4, Math.min(w, h) / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function fillRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string | CanvasGradient,
): void {
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
}

export function strokeRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  stroke: string,
  lw = 1.5,
): void {
  roundRectPath(ctx, x, y, w, h, r);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lw;
  ctx.stroke();
}

export function drawGlow(ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number, color: string, alpha: number): void {
  if (alpha <= 0 || radius <= 0) return;
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
  g.addColorStop(0, hexToRgba(color, alpha));
  g.addColorStop(0.45, hexToRgba(color, alpha * 0.38));
  g.addColorStop(1, hexToRgba(color, 0));
  const prev = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = g;
  ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
  ctx.globalCompositeOperation = prev;
}

export function drawGlowDot(ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number, color = C.amber, alpha = 1): void {
  if (alpha <= 0) return;
  drawGlow(ctx, cx, cy, radius * 5, color, 0.3 * alpha);
  const g = ctx.createRadialGradient(cx - radius * 0.25, cy - radius * 0.25, 0, cx, cy, radius);
  g.addColorStop(0, hexToRgba('#FFF6DE', alpha));
  g.addColorStop(0.45, hexToRgba(color, alpha));
  g.addColorStop(1, hexToRgba('#FF7A4D', alpha * 0.8));
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
}

export function drawPill(
  ctx: CanvasRenderingContext2D,
  label: string,
  x: number,
  y: number,
  opts: {
    size?: number;
    height?: number;
    paddingX?: number;
    bg?: string;
    color?: string;
    border?: string;
    weight?: number;
    family?: string;
    dotColor?: string;
    align?: 'left' | 'right' | 'center';
    alpha?: number;
    tracking?: number;
  } = {},
): number {
  const {
    size = 21,
    family = FONT.mono,
    weight = 600,
    paddingX = 20,
    bg = 'rgba(15,23,42,0.06)',
    color = C.cream,
    border = 'rgba(15,23,42,0.16)',
    tracking = 1.2,
    alpha = 1,
    align = 'left',
  } = opts;
  const height = opts.height ?? Math.round(size * 2.1);
  const textW = measureTracked(ctx, label, size, tracking, weight, family);
  const w = Math.ceil(textW + paddingX * 2);
  const left = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  const prevA = ctx.globalAlpha;
  ctx.globalAlpha = prevA * clamp01(alpha);
  // Flat label block with a crisp accent rule on the left edge (no capsule, no dot).
  fillRoundRect(ctx, left, y, w, height, 2, bg);
  if (border) strokeRoundRect(ctx, left, y, w, height, 2, border, 1.2);
  fillRoundRect(ctx, left, y, 3, height, 0, opts.dotColor || border);
  drawText(ctx, label, left + paddingX, y + (height - size) / 2 - 1, {
    size,
    family,
    weight,
    color,
    tracking,
  });
  ctx.globalAlpha = prevA;
  return w;
}

export function drawHairline(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color = C.line,
  width = 1.5,
  alpha = 1,
): void {
  const prev = ctx.globalAlpha;
  ctx.globalAlpha = prev * alpha;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
  ctx.globalAlpha = prev;
}

/** Brand glyph: a central signal with two pairs of arcs. */
export function drawSignalMark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color = C.amber,
  alpha = 1,
): void {
  const prev = ctx.globalAlpha;
  ctx.globalAlpha = prev * clamp01(alpha);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.4, size * 0.085);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(x, y, size * 0.11, 0, Math.PI * 2);
  ctx.fill();
  const radii = [0.28, 0.48, 0.7];
  for (const r of radii) {
    ctx.beginPath();
    ctx.arc(x, y, size * r, -Math.PI * 0.24, Math.PI * 0.24);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, size * r, Math.PI * 0.76, Math.PI * 1.24);
    ctx.stroke();
  }
  ctx.globalAlpha = prev;
}

let noiseCanvas: HTMLCanvasElement | null = null;
const noisePatterns = new WeakMap<CanvasRenderingContext2D, CanvasPattern>();

function getNoisePattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  const cached = noisePatterns.get(ctx);
  if (cached) return cached;
  if (!noiseCanvas) {
    noiseCanvas = document.createElement('canvas');
    noiseCanvas.width = 160;
    noiseCanvas.height = 160;
    const nctx = noiseCanvas.getContext('2d');
    if (!nctx) return null;
    const img = nctx.createImageData(160, 160);
    const rnd = mulberry32(20231231);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.floor(rnd() * 255);
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = Math.floor(rnd() * 110);
    }
    nctx.putImageData(img, 0, 0);
  }
  const pattern = ctx.createPattern(noiseCanvas, 'repeat');
  if (pattern) noisePatterns.set(ctx, pattern);
  return pattern;
}

export function drawGrain(ctx: CanvasRenderingContext2D, W: number, H: number, alpha = 0.07): void {
  const pattern = getNoisePattern(ctx);
  if (!pattern) return;
  const prevA = ctx.globalAlpha;
  const prevOp = ctx.globalCompositeOperation;
  ctx.globalAlpha = prevA * alpha;
  ctx.globalCompositeOperation = 'soft-light';
  ctx.fillStyle = pattern;
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = prevOp;
  ctx.globalAlpha = prevA;
}

/** Concentric radio-wave rings around a beacon. */
export function drawRadioRings(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  baseR: number,
  count: number,
  opts: { color?: string; alpha?: number; width?: number; t?: number; dashed?: boolean; step?: number; fill?: boolean } = {},
): void {
  const { color = C.cream, alpha = 0.08, width = 1.4, t = 0, dashed = false, step = 1.65, fill = false } = opts;
  const prevA = ctx.globalAlpha;
  for (let i = 0; i < count; i++) {
    const pulse = 0.85 + 0.15 * Math.sin(t * Math.PI * 2 + i * 0.8);
    const r = baseR * Math.pow(step, i) * (i === 0 ? 1 : pulse);
    ctx.globalAlpha = prevA * alpha * (1 - i * 0.07);
    ctx.beginPath();
    if (dashed) ctx.setLineDash([8, 12]);
    else ctx.setLineDash([]);
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    if (fill) {
      ctx.fillStyle = hexToRgba(color, 0.06);
      ctx.fill();
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.globalAlpha = prevA;
}

export interface BackdropOpts {
  seed?: number;
  beaconX?: number;
  beaconY?: number;
  warmAlpha?: number;
  coolAlpha?: number;
  rings?: boolean;
  ringBase?: number;
  ringCount?: number;
  stars?: boolean;
  grid?: boolean;
  grain?: number;
  vignette?: number;
}

export interface PosterTheme {
  top: string;
  mid: string;
  bottom: string;
  tintA: string;
  tintB: string;
  accent: string;
  accent2: string;
  art: 'orb' | 'rings' | 'grid' | 'bars' | 'sprinkle' | 'overlap';
}

/** Soft pastel fields + one clean piece of geometric art, in the spirit of a yearly review card. */
const POSTER_THEMES: Record<string, PosterTheme> = {
  intro: { top: '#EEF2FF', mid: '#F5F3FF', bottom: '#FFF7ED', tintA: '#C7D2FE', tintB: '#FBCFE8', accent: '#4F46E5', accent2: '#EC4899', art: 'orb' },
  station: { top: '#ECFEFF', mid: '#F0F9FF', bottom: '#EEF2FF', tintA: '#A5F3FC', tintB: '#C7D2FE', accent: '#0891B2', accent2: '#4F46E5', art: 'grid' },
  oldFriends: { top: '#ECFDF5', mid: '#F0FDFA', bottom: '#F0F9FF', tintA: '#A7F3D0', tintB: '#BAE6FD', accent: '#059669', accent2: '#2563EB', art: 'rings' },
  steadyFriends: { top: '#EFF6FF', mid: '#EEF2FF', bottom: '#FAF5FF', tintA: '#BFDBFE', tintB: '#DDD6FE', accent: '#3B82F6', accent2: '#8B5CF6', art: 'overlap' },
  reunion: { top: '#FFF1F2', mid: '#FFF7ED', bottom: '#FEFCE8', tintA: '#FECDD3', tintB: '#FED7AA', accent: '#E11D48', accent2: '#F97316', art: 'orb' },
  newFriends: { top: '#EFF6FF', mid: '#F0F9FF', bottom: '#ECFEFF', tintA: '#BFDBFE', tintB: '#A5F3FC', accent: '#0EA5E9', accent2: '#6366F1', art: 'grid' },
  peakHour: { top: '#EEF2FF', mid: '#FAF5FF', bottom: '#FFF7ED', tintA: '#DDD6FE', tintB: '#FED7AA', accent: '#6366F1', accent2: '#F59E0B', art: 'rings' },
  farthest: { top: '#ECFEFF', mid: '#F0FDFA', bottom: '#EFF6FF', tintA: '#A5F3FC', tintB: '#BFDBFE', accent: '#0891B2', accent2: '#3B82F6', art: 'rings' },
  nearest: { top: '#EFF6FF', mid: '#F5F3FF', bottom: '#FFF7ED', tintA: '#BFDBFE', tintB: '#FED7AA', accent: '#2563EB', accent2: '#F97316', art: 'orb' },
  worldMap: { top: '#EFF6FF', mid: '#EEF2FF', bottom: '#FFF7ED', tintA: '#BFDBFE', tintB: '#FED7AA', accent: '#2563EB', accent2: '#F59E0B', art: 'grid' },
  taste: { top: '#FFF7ED', mid: '#FFFBEB', bottom: '#EFF6FF', tintA: '#FDE68A', tintB: '#C7D2FE', accent: '#2563EB', accent2: '#F97316', art: 'bars' },
  career: { top: '#ECFDF5', mid: '#EFF6FF', bottom: '#FFF7ED', tintA: '#A7F3D0', tintB: '#BFDBFE', accent: '#0D9488', accent2: '#F97316', art: 'bars' },
  onTheRoad: { top: '#F0FDFA', mid: '#EFF6FF', bottom: '#FFF7ED', tintA: '#99F6E4', tintB: '#FED7AA', accent: '#0D9488', accent2: '#F97316', art: 'grid' },
  propModes: { top: '#F5F3FF', mid: '#F0F9FF', bottom: '#FFF7ED', tintA: '#DDD6FE', tintB: '#BAE6FD', accent: '#7C3AED', accent2: '#F97316', art: 'rings' },
  bookends: { top: '#F0F9FF', mid: '#EEF2FF', bottom: '#FFF7ED', tintA: '#BAE6FD', tintB: '#FED7AA', accent: '#2563EB', accent2: '#F97316', art: 'grid' },
  records: { top: '#F0FDF4', mid: '#EFF6FF', bottom: '#FFF7ED', tintA: '#BBF7D0', tintB: '#FED7AA', accent: '#059669', accent2: '#F97316', art: 'bars' },
  rareProp: { top: '#F5F3FF', mid: '#FAF5FF', bottom: '#EEF2FF', tintA: '#DDD6FE', tintB: '#C7D2FE', accent: '#7C3AED', accent2: '#6366F1', art: 'overlap' },
  satellites: { top: '#EEF2FF', mid: '#F5F3FF', bottom: '#FDF2F8', tintA: '#C7D2FE', tintB: '#FBCFE8', accent: '#6366F1', accent2: '#0EA5E9', art: 'grid' },
  contests: { top: '#FFF7ED', mid: '#FFFBEB', bottom: '#FEF2F2', tintA: '#FED7AA', tintB: '#FECACA', accent: '#EA580C', accent2: '#E11D48', art: 'bars' },
  honors: { top: '#ECFDF5', mid: '#F0FDFA', bottom: '#EFF6FF', tintA: '#A7F3D0', tintB: '#BFDBFE', accent: '#059669', accent2: '#2563EB', art: 'grid' },
  rarePrefixes: { top: '#FFFBEB', mid: '#FEF3C7', bottom: '#F5F3FF', tintA: '#FDE68A', tintB: '#DDD6FE', accent: '#B45309', accent2: '#7C3AED', art: 'rings' },
  heatmap: { top: '#F0F9FF', mid: '#EFF6FF', bottom: '#F5F3FF', tintA: '#BAE6FD', tintB: '#C7D2FE', accent: '#3B82F6', accent2: '#8B5CF6', art: 'bars' },
  streak: { top: '#F0FDF4', mid: '#ECFDF5', bottom: '#F0F9FF', tintA: '#BBF7D0', tintB: '#BAE6FD', accent: '#16A34A', accent2: '#0EA5E9', art: 'bars' },
  resonance: { top: '#FFF7ED', mid: '#FFF1F2', bottom: '#FAF5FF', tintA: '#FED7AA', tintB: '#FBCFE8', accent: '#F97316', accent2: '#EC4899', art: 'overlap' },
  moment: { top: '#FFF1F2', mid: '#FDF2F8', bottom: '#FFF7ED', tintA: '#FECDD3', tintB: '#FED7AA', accent: '#F43F5E', accent2: '#F59E0B', art: 'sprinkle' },
  awards: { top: '#FAF5FF', mid: '#F5F3FF', bottom: '#FFF7ED', tintA: '#DDD6FE', tintB: '#FED7AA', accent: '#8B5CF6', accent2: '#F59E0B', art: 'orb' },
  outro: { top: '#EEF2FF', mid: '#FDF2F8', bottom: '#FFF7ED', tintA: '#C7D2FE', tintB: '#FBCFE8', accent: '#4F46E5', accent2: '#EC4899', art: 'sprinkle' },
};
const FALLBACK_THEME = POSTER_THEMES.intro;

export function posterThemeFor(sceneId: string): PosterTheme {
  return POSTER_THEMES[sceneId] ?? FALLBACK_THEME;
}

function softBlob(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string, alpha: number): void {
  const g = ctx.createRadialGradient(cx, cy, r * 0.15, cx, cy, r);
  g.addColorStop(0, hexToRgba(color, alpha));
  g.addColorStop(1, hexToRgba(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
}

/** Shared soft-colour backdrop for every poster scene. Text sits on it in dark slate. */
export function drawBackdrop(env: SceneEnv, opts: BackdropOpts = {}): void {
  const { ctx, W, H, scene } = env;
  const theme = posterThemeFor(scene.id);
  const { seed = 7, rings = false } = opts;

  // Pale three-stop page gradient.
  const bg = ctx.createLinearGradient(0, 0, W * 0.4, H);
  bg.addColorStop(0, theme.top);
  bg.addColorStop(0.55, theme.mid);
  bg.addColorStop(1, theme.bottom);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Two large, low-saturation colour washes.
  softBlob(ctx, W * 0.9, H * 0.08, W * 0.75, theme.tintA, 0.72);
  softBlob(ctx, W * 0.02, H * 0.9, W * 0.8, theme.tintB, 0.6);

  switch (theme.art) {
    case 'orb': {
      const cx = W * 0.84;
      const cy = H * 0.1;
      softBlob(ctx, cx, cy, 320, theme.accent, 0.14);
      ctx.save();
      ctx.strokeStyle = hexToRgba(theme.accent, 0.22);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 190, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = hexToRgba('#FFFFFF', 0.5);
      ctx.beginPath();
      ctx.arc(cx, cy, 188, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }
    case 'rings': {
      ctx.save();
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(W * 0.85, H * 0.13, 96 + i * 62, 0, Math.PI * 2);
        ctx.strokeStyle = hexToRgba(i % 2 ? theme.accent2 : theme.accent, 0.22 - i * 0.04);
        ctx.lineWidth = i === 0 ? 10 : 2;
        ctx.stroke();
      }
      ctx.restore();
      break;
    }
    case 'overlap': {
      ctx.save();
      ctx.fillStyle = hexToRgba(theme.accent, 0.12);
      ctx.beginPath();
      ctx.arc(W * 0.86, H * 0.1, 170, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = hexToRgba(theme.accent2, 0.12);
      ctx.beginPath();
      ctx.arc(W * 0.73, H * 0.16, 150, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }
    case 'grid': {
      ctx.save();
      for (let r = 0; r < 6; r++) {
        for (let c = 0; c < 7; c++) {
          const x = W * 0.68 + c * 42 + (r % 2) * 21;
          const y = H * 0.07 + r * 42;
          ctx.beginPath();
          ctx.arc(x, y, 6 - c * 0.5, 0, Math.PI * 2);
          ctx.fillStyle = hexToRgba(c % 3 === 0 ? theme.accent2 : theme.accent, 0.3 - c * 0.028);
          ctx.fill();
        }
      }
      ctx.restore();
      break;
    }
    case 'bars': {
      ctx.save();
      const heights = [86, 148, 112, 196, 158, 234];
      heights.forEach((h, i) => {
        const w = 34;
        const x = W - 360 + i * 52;
        const y = H * 0.165 - h;
        fillRoundRect(ctx, x, y, w, h, 12, hexToRgba(theme.accent, 0.16 + i * 0.045));
      });
      ctx.restore();
      break;
    }
    case 'sprinkle': {
      const rnd = mulberry32(seed * 3 + 11);
      ctx.save();
      for (let i = 0; i < 26; i++) {
        const x = rnd() * W;
        const y = rnd() * H * 0.42;
        const s = 5 + rnd() * 9;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rnd() * Math.PI);
        ctx.globalAlpha = 0.22 + rnd() * 0.25;
        ctx.fillStyle = [theme.accent, theme.accent2, '#FBBF24', '#60A5FA'][i % 4];
        if (i % 3 === 0) {
          ctx.beginPath();
          ctx.arc(0, 0, s * 0.5, 0, Math.PI * 2);
          ctx.fill();
        } else if (i % 3 === 1) {
          roundRectPath(ctx, -s * 0.7, -s * 0.28, s * 1.4, s * 0.56, s * 0.28);
          ctx.fill();
        } else {
          ctx.fillRect(-s * 0.35, -s * 0.35, s * 0.7, s * 0.7);
        }
        ctx.restore();
      }
      ctx.restore();
      break;
    }
  }

  if (opts.grid && theme.art !== 'grid') {
    ctx.save();
    ctx.strokeStyle = 'rgba(15,23,42,0.035)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= W; x += 90) {
      ctx.beginPath();
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, H);
      ctx.stroke();
    }
    ctx.restore();
  }
  if (rings) {
    ctx.save();
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(W * 0.86, H * 0.14, 120 + i * 60, 0, Math.PI * 2);
      ctx.strokeStyle = hexToRgba(theme.accent, 0.14 - i * 0.03);
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.restore();
  }
  // Very light paper grain; flat gradients stay clean.
  drawGrain(ctx, W, H, 0.025);
}


/** Shared top/bottom editorial chrome for poster scenes. */
export function drawChrome(env: SceneEnv, opts: { header?: boolean; footer?: boolean } = {}): void {
  const { ctx, W, H, data, sceneIdx, sceneCount } = env;
  const { header = true, footer = true } = opts;
  const yearText = data.window.kind === 'year' ? String(data.window.year) : data.window.label.replace(/\s/g, '');

  if (header) {
    drawSignalMark(ctx, env.M + 14, 86, 34, C.amber, 0.95);
    spacedText(ctx, 'HAM RADIO WRAPPED', env.M + 46, 74, {
      size: 20,
      tracking: 3.6,
      color: C.cream,
      alpha: 0.78,
      weight: 600,
    });
    spacedText(ctx, yearText, W - env.M, 78, {
      size: 16,
      tracking: 2.4,
      color: C.amber,
      alpha: 0.82,
      align: 'right',
      weight: 600,
    });
    void sceneIdx;
    void sceneCount;
  }

  if (footer) {
    // The scene name already sits above the story; the footer carries the
    // station's identity instead so the same label is not printed twice.
    const mark =
      [data.stationCall || data.operator, data.myGrid].filter(Boolean).join(' · ').toUpperCase() || yearText;
    const lineY = H - 122;
    drawHairline(ctx, env.M, lineY, W - env.M, lineY, C.line, 1.2, 0.75);
    spacedText(ctx, mark, env.M, lineY + 22, {
      size: 18,
      tracking: 2.2,
      color: C.cream,
      alpha: 0.62,
      family: FONT.mono,
      weight: 600,
    });
    spacedText(ctx, SITE_HOST, W - env.M, lineY + 23, {
      size: 14,
      tracking: 1.2,
      color: C.cream,
      alpha: 0.48,
      family: FONT.mono,
      weight: 500,
      align: 'right',
    });
  }
}
