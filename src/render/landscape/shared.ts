import { type GeoProjection, geoGraticule10, geoNaturalEarth1, geoPath } from 'd3-geo';
import { C, FONT, type SceneEnv, WORLD, clamp01, easeOutCubic, hexToRgba, mulberry32, seg } from '../core';
import { type PosterTheme, drawGrain, drawParagraph, drawPill, drawSignalMark, drawText, fillRoundRect, fitSize, posterThemeFor, spacedText, strokeRoundRect } from '../draw';
import { tr } from '../../lib/i18n';
import { SITE_HOST } from '../../lib/site';

export const WIDE_W = 1920;
export const WIDE_H = 1080;
export const W = WIDE_W;
export const H = WIDE_H;
export const M = 96;
export const TAU = Math.PI * 2;

/* ------------------------------------------------------------------ */
/* Shared landscape primitives                                         */
/* ------------------------------------------------------------------ */

export function softBlob(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string, alpha: number): void {
  const g = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
  g.addColorStop(0, hexToRgba(color, alpha));
  g.addColorStop(1, hexToRgba(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
}

export function wideBackdrop(env: SceneEnv): void {
  const { ctx } = env;
  const W = env.W;
  const H = env.H;
  const theme = posterThemeFor(env.scene.id);
  const bg = ctx.createLinearGradient(0, 0, W * 0.55, H);
  bg.addColorStop(0, theme.top);
  bg.addColorStop(0.55, theme.mid);
  bg.addColorStop(1, theme.bottom);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  softBlob(ctx, W * 0.88, H * 0.08, W * 0.38, theme.tintA, 0.55);
  softBlob(ctx, W * 0.02, H * 0.95, W * 0.38, theme.tintB, 0.42);
  softBlob(ctx, W * 0.5, H * 0.46, W * 0.28, theme.accent, 0.04);

  // One quiet geometric motif per theme, kept out of the reading column.
  ctx.save();
  switch (theme.art) {
    case 'orb': {
      ctx.strokeStyle = hexToRgba(theme.accent, 0.1);
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(W * 0.9, H * 0.1, 180 + i * 90, 0, TAU);
        ctx.stroke();
      }
      break;
    }
    case 'rings': {
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.arc(W * 0.06, H * 0.08, 90 + i * 74, 0, TAU);
        ctx.strokeStyle = hexToRgba(i % 2 ? theme.accent2 : theme.accent, 0.08);
        ctx.lineWidth = i === 0 ? 10 : 2;
        ctx.stroke();
      }
      break;
    }
    case 'overlap': {
      ctx.fillStyle = hexToRgba(theme.accent, 0.055);
      ctx.beginPath();
      ctx.arc(W * 0.91, H * 0.9, 300, 0, TAU);
      ctx.fill();
      ctx.fillStyle = hexToRgba(theme.accent2, 0.055);
      ctx.beginPath();
      ctx.arc(W * 0.8, H * 0.98, 270, 0, TAU);
      ctx.fill();
      break;
    }
    case 'grid': {
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 9; c++) {
          ctx.beginPath();
          ctx.arc(W - 70 - c * 32, 70 + r * 32, 4 - c * 0.2, 0, TAU);
          ctx.fillStyle = hexToRgba(c % 3 === 0 ? theme.accent2 : theme.accent, 0.16 - c * 0.013);
          ctx.fill();
        }
      }
      break;
    }
    case 'bars': {
      const heights = [120, 210, 160, 280, 230, 330];
      heights.forEach((h, i) => {
        fillRoundRect(ctx, W - 420 + i * 58, H - 90 - h, 36, h, 14, hexToRgba(theme.accent, 0.055 + i * 0.012));
      });
      break;
    }
    case 'sprinkle': {
      const rnd = mulberry32(env.sceneIdx * 13 + 7);
      for (let i = 0; i < 24; i++) {
        const x = rnd() * W;
        const y = rnd() * H;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rnd() * Math.PI);
        ctx.globalAlpha = 0.1 + rnd() * 0.12;
        ctx.fillStyle = [theme.accent, theme.accent2, '#FBBF24', '#60A5FA'][i % 4];
        const s = 5 + rnd() * 8;
        if (i % 3 === 0) {
          ctx.beginPath();
          ctx.arc(0, 0, s * 0.5, 0, TAU);
          ctx.fill();
        } else {
          fillRoundRect(ctx, -s * 0.7, -s * 0.28, s * 1.4, s * 0.56, s * 0.28, ctx.fillStyle as string);
        }
        ctx.restore();
      }
      break;
    }
  }
  ctx.restore();
  drawGrain(ctx, W, H, 0.016);
}

export function themeOf(env: SceneEnv): PosterTheme {
  return posterThemeFor(env.scene.id);
}

export function wideChrome(env: SceneEnv): void {
  const { ctx, data, sceneIdx, sceneCount } = env;
  const theme = themeOf(env);
  const yearText = data.window.kind === 'year' && data.window.year ? String(data.window.year) : data.window.label;

  drawSignalMark(ctx, M + 12, 58, 26, theme.accent, 0.95);
  spacedText(ctx, 'HAM RADIO WRAPPED', M + 38, 52, {
    size: 16,
    tracking: 3,
    color: C.cream,
    alpha: 0.62,
    family: FONT.mono,
    weight: 600,
  });
  drawText(ctx, yearText, W - M, 50, {
    size: 15,
    family: FONT.mono,
    weight: 600,
    color: theme.accent,
    alpha: 0.9,
    align: 'right',
    tracking: 1.4,
  });
  void sceneIdx;
  void sceneCount;

  // Bottom rule, scene name and progress dots.
  ctx.save();
  ctx.strokeStyle = 'rgba(15,23,42,0.1)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(M, H - 86);
  ctx.lineTo(W - M, H - 86);
  ctx.stroke();
  ctx.restore();

  // The scene name already sits above the story; the footer carries the
  // station's identity instead so the same label is not printed twice.
  const stationMark =
    [data.stationCall || data.operator, data.myGrid].filter(Boolean).join(' · ').toUpperCase() || yearText;
  spacedText(ctx, stationMark, M, H - 68, {
    size: 16,
    tracking: 2.4,
    color: C.cream,
    alpha: 0.55,
    family: FONT.mono,
    weight: 600,
  });
  spacedText(ctx, SITE_HOST, W - M, H - 67, {
    size: 12,
    tracking: 1.1,
    color: C.cream,
    alpha: 0.48,
    family: FONT.mono,
    weight: 500,
    align: 'right',
  });

  void sceneCount;
  void sceneIdx;
}

export function kicker(env: SceneEnv, text?: string): void {
  const { ctx, lang, scene, sceneIdx } = env;
  const theme = themeOf(env);
  const label = text ?? tr(lang, `scenes.${scene.id}.label`);
  spacedText(ctx, env.isZh || text ? label : label.toUpperCase(), M, 141, {
    size: 17,
    tracking: 2.8,
    color: theme.accent,
    alpha: 0.95,
    family: FONT.mono,
    weight: 700,
  });
  void sceneIdx;
}

export function wideTitle(env: SceneEnv, text: string, x: number, y: number, maxW: number, opts: { base?: number; max?: number; color?: string; alpha?: number } = {}): number {
  const { ctx, isZh } = env;
  const base = opts.base ?? (isZh ? 68 : 58);
  const size = Math.min(opts.max ?? 86, fitSize(ctx, text, maxW, base, FONT.sans, 800, 36));
  const lineHeight = Math.round(size * (isZh ? 1.22 : 1.08));
  const res = drawParagraph(ctx, text, x, y, maxW, {
    size,
    weight: 800,
    family: FONT.sans,
    color: opts.color ?? C.cream,
    alpha: opts.alpha ?? 1,
    lineHeight,
  });
  return res.y;
}

export function wideBody(env: SceneEnv, text: string, x: number, y: number, maxW: number, opts: { size?: number; alpha?: number; color?: string } = {}): number {
  const { ctx, isZh } = env;
  const size = opts.size ?? (isZh ? 27 : 23);
  const res = drawParagraph(ctx, text, x, y, maxW, {
    size,
    weight: 500,
    family: FONT.sans,
    color: opts.color ?? C.cream,
    alpha: (opts.alpha ?? 1) * 0.66,
    lineHeight: isZh ? 45 : 38,
  });
  return res.y;
}

export function panel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: { radius?: number; alpha?: number; fill?: string; border?: string } = {},
): void {
  const { radius = 4, alpha = 1, fill = 'rgba(255,255,255,0.86)', border = 'rgba(15,23,42,0.10)' } = opts;
  ctx.save();
  ctx.globalAlpha *= clamp01(alpha);
  ctx.shadowColor = 'rgba(15,23,42,0.05)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 8;
  fillRoundRect(ctx, x, y, w, h, Math.min(radius, 4), fill);
  ctx.shadowColor = 'transparent';
  strokeRoundRect(ctx, x, y, w, h, Math.min(radius, 4), border, 1.1);
  ctx.restore();
}

export function clipText(ctx: CanvasRenderingContext2D, text: string, maxW: number): string {
  if (ctx.measureText(text).width <= maxW) return text;
  let out = text;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxW) out = out.slice(0, -1);
  return `${out}…`;
}

export function pill(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  theme: PosterTheme,
  opts: { size?: number; height?: number; align?: 'left' | 'center' | 'right'; alpha?: number; filled?: boolean } = {},
): void {
  const { size = 18, height = 40, align = 'left', alpha = 1, filled = false } = opts;
  drawPill(ctx, text, x, y, {
    size,
    height,
    align,
    alpha,
    bg: filled ? hexToRgba(theme.accent, 0.14) : 'rgba(255,255,255,0.72)',
    border: hexToRgba(theme.accent, 0.3),
    color: theme.accent,
    dotColor: theme.accent,
    family: FONT.sans,
    tracking: 0.4,
  });
}

export function statTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  value: string,
  label: string,
  color: string,
  alpha: number,
): void {
  ctx.save();
  ctx.globalAlpha *= clamp01(alpha);
  fillRoundRect(ctx, x, y, w, h, 24, 'rgba(255,255,255,0.62)');
  strokeRoundRect(ctx, x, y, w, h, 24, 'rgba(15,23,42,0.06)', 1);
  fillRoundRect(ctx, x + 24, y + 26, 26, 4, 2, color);
  drawText(ctx, label, x + 24, y + 42, {
    size: 17,
    family: FONT.sans,
    weight: 500,
    color: C.muted,
    alpha: 0.92,
  });
  drawText(ctx, value, x + 24, y + h - 76, {
    size: 52,
    family: FONT.sans,
    weight: 800,
    color: C.cream,
  });
  ctx.restore();
}

export function barRow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  frac: number,
  color: string,
  bg = 'rgba(15,23,42,0.06)',
  h = 10,
): void {
  fillRoundRect(ctx, x, y, w, h, h / 2, bg);
  if (frac > 0) fillRoundRect(ctx, x, y, Math.max(h, w * clamp01(frac)), h, h / 2, color);
}

export function countUp(target: number, p: number, start = 0.06, end = 0.34): number {
  return Math.round(target * easeOutCubic(seg(p, start, end)));
}

export function gradientFor(ctx: CanvasRenderingContext2D, theme: PosterTheme, y0: number, y1: number): CanvasGradient {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  // Warm-on-cool pairs turn muddy; keep the big numerals inside one family.
  if (theme.accent === '#6366F1' && theme.accent2 === '#F59E0B') {
    g.addColorStop(0, '#6366F1');
    g.addColorStop(1, '#0EA5E9');
    return g;
  }
  g.addColorStop(0, theme.accent);
  g.addColorStop(1, theme.accent2);
  return g;
}

export function drawWorldPanel(
  env: SceneEnv,
  px: number,
  py: number,
  pw: number,
  ph: number,
  theme: PosterTheme,
  alpha: number,
): { project: (pt: [number, number]) => [number, number] | null } {
  const { ctx } = env;
  const proj = geoNaturalEarth1().fitExtent(
    [
      [px + pw * 0.05, py + ph * 0.12],
      [px + pw * 0.95, py + ph * 0.88],
    ],
    WORLD as never,
  ) as GeoProjection;
  const path = geoPath(proj, ctx);
  ctx.save();
  ctx.globalAlpha *= clamp01(alpha);
  ctx.beginPath();
  path(geoGraticule10() as never);
  ctx.strokeStyle = 'rgba(15,23,42,0.05)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.beginPath();
  path(WORLD as never);
  ctx.fillStyle = hexToRgba(theme.tintA, 0.55);
  ctx.fill();
  ctx.strokeStyle = 'rgba(15,23,42,0.12)';
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.restore();
  return {
    project: (pt) => {
      const r = proj(pt);
      return r ? [r[0], r[1]] : null;
    },
  };
}
