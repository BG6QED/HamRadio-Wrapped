import {
  geoGraticule10,
  geoInterpolate,
  geoNaturalEarth1,
  geoOrthographic,
  geoPath,
  type GeoProjection,
} from 'd3-geo';
import type { Feature, LineString } from 'geojson';
import {
  C,
  FONT,
  WORLD,
  clamp01,
  easeInOutCubic,
  easeOutCubic,
  easeOutQuint,
  hexToRgba,
  mulberry32,
  seg,
  type SceneEnv,
  type SceneId,
} from './core';
import {
  drawGrain,
  drawGlow,
  drawGlowDot,
  drawHairline,
  drawHeroNumber,
  drawParagraph,
  drawPill,
  drawRadioRings,
  drawSignalMark,
  drawText,
  fillRoundRect,
  fitSize,
  measureTracked,
  roundRectPath,
  setFont,
  spacedText,
  strokeRoundRect,
} from './draw';
import { posterThemeFor, type PosterTheme } from './draw';
import { tr } from '../lib/i18n';
import { SITE_HOST } from '../lib/site';
import { drawSiteQr } from './qr';
import {
  distanceParts,
  formatDate,
  formatDistance,
  formatInt,
  formatMonthShort,
  formatPeriod,
  hourPeriodKey,
} from '../lib/format';
import { localizeCountry } from '../lib/countries';
import { contestLabel } from '../lib/contests';
import { awardRowsOf } from '../lib/honors';
import { RARE_PREFIX_MAX_RANK } from '../lib/rarePrefixes';
import { gridToLatLon } from '../lib/geo';

/** Landscape scenes are authored directly in 1920 x 1080 — no portrait crop. */
export const WIDE_W = 1920;
export const WIDE_H = 1080;
const W = WIDE_W;
const H = WIDE_H;
const M = 96;
const TAU = Math.PI * 2;

/* ------------------------------------------------------------------ */
/* Shared landscape primitives                                         */
/* ------------------------------------------------------------------ */

function softBlob(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string, alpha: number): void {
  const g = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
  g.addColorStop(0, hexToRgba(color, alpha));
  g.addColorStop(1, hexToRgba(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
}

function wideBackdrop(env: SceneEnv): void {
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

function themeOf(env: SceneEnv): PosterTheme {
  return posterThemeFor(env.scene.id);
}

function wideChrome(env: SceneEnv): void {
  const { ctx, data, lang, scene, sceneIdx, sceneCount } = env;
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

  const label = tr(lang, `scenes.${scene.id}.label`);
  spacedText(ctx, env.isZh ? label : label.toUpperCase(), M, H - 68, {
    size: 16,
    tracking: env.isZh ? 2.6 : 3,
    color: C.cream,
    alpha: 0.55,
    family: env.isZh ? FONT.sans : FONT.mono,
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

function kicker(env: SceneEnv, text?: string): void {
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

function wideTitle(env: SceneEnv, text: string, x: number, y: number, maxW: number, opts: { base?: number; max?: number; color?: string; alpha?: number } = {}): number {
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

function wideBody(env: SceneEnv, text: string, x: number, y: number, maxW: number, opts: { size?: number; alpha?: number; color?: string } = {}): number {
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

function panel(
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

function clipText(ctx: CanvasRenderingContext2D, text: string, maxW: number): string {
  if (ctx.measureText(text).width <= maxW) return text;
  let out = text;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxW) out = out.slice(0, -1);
  return `${out}…`;
}

function pill(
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

function statTile(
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

function barRow(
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

function countUp(target: number, p: number, start = 0.06, end = 0.34): number {
  return Math.round(target * easeOutCubic(seg(p, start, end)));
}

function gradientFor(ctx: CanvasRenderingContext2D, theme: PosterTheme, y0: number, y1: number): CanvasGradient {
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

function drawWorldPanel(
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

/* ------------------------------------------------------------------ */
/* 01 · Intro                                                          */
/* ------------------------------------------------------------------ */

function drawIntroWide(env: SceneEnv): void {
  const { ctx, p, data, lang, isZh } = env;
  const theme = themeOf(env);
  wideBackdrop(env);
  if (env.backdropOnly) return;
  wideChrome(env);
  kicker(env, tr(lang, 'scenes.intro.kicker'));

  const win = data.window;
  const yearText = win.kind === 'year' && win.year ? String(win.year) : String(win.anchorYear);
  const ye = easeOutQuint(seg(p, 0.02, 0.26));
  ctx.save();
  ctx.globalAlpha = clamp01(0.15 + ye);
  ctx.translate(0, (1 - ye) * 34);
  const yearSize = fitSize(ctx, yearText, 760, isZh ? 290 : 280, FONT.sans, 800, 130);
  drawHeroNumber(ctx, yearText, M - 8, 186, yearSize, { fill: gradientFor(ctx, theme, 190, 190 + yearSize) });
  ctx.restore();
  fillRoundRect(ctx, M + 4, 186 + 260, 60, 5, 2.5, hexToRgba(theme.accent, 0.85 * ye));
  if (win.kind === 'custom') {
    pill(ctx, formatPeriod(win, lang), M + 84, 286, theme, { alpha: easeOutCubic(seg(p, 0.08, 0.22)) });
  }

  const te = easeOutCubic(seg(p, 0.12, 0.32));
  ctx.save();
  ctx.globalAlpha = clamp01(te);
  ctx.translate(0, (1 - te) * 22);
  const titleEnd = wideTitle(env, tr(lang, data.lowVolume ? 'scenes.intro.lowTitle' : 'scenes.intro.title'), M, 468, 740, { base: isZh ? 70 : 60, max: 78 });
  const be = easeOutCubic(seg(p, 0.2, 0.4));
  const period = formatPeriod(win, lang);
  wideBody(
    env,
    tr(lang, data.lowVolume ? 'scenes.intro.lowBody' : 'scenes.intro.body', { period, count: formatInt(lang, data.totalQso) }),
    M,
    titleEnd + 26,
    730,
    { alpha: be, size: isZh ? 25 : 22 },
  );
  ctx.restore();

  // Operator + period pills along the bottom of the left column.
  const pe = easeOutCubic(seg(p, 0.3, 0.46));
  ctx.save();
  ctx.globalAlpha = clamp01(pe);
  if (data.operator || data.stationCall) {
    pill(ctx, `${tr(lang, 'scenes.intro.operator')}  ${data.operator || data.stationCall}`, M, 850, theme);
  }
  pill(ctx, formatPeriod(win, lang), M + (data.operator || data.stationCall ? 278 : 0), 850, theme, { filled: true });
  ctx.restore();

  // Right: one white data panel with a live signal and four headline numbers.
  const px = 884;
  const py = 168;
  const pw = 940;
  const ph = 784;
  const pa = easeOutCubic(seg(p, 0.06, 0.3));
  panel(ctx, px, py, pw, ph, { alpha: pa });
  ctx.save();
  ctx.globalAlpha *= clamp01(pa);
  ctx.translate(0, (1 - pa) * 26);
  ctx.beginPath();
  roundRectPath(ctx, px + 26, py + 26, pw - 52, 274, 26);
  ctx.clip();
  const cy = py + 168;
  for (let i = 0; i < 5; i++) {
    const isMain = i === 2;
    const baseY = cy + (i - 2) * 34;
    const amp = isMain ? 54 : 28 - Math.abs(i - 2) * 5;
    const phase = p * TAU * 0.9 + i * 1.15;
    const grad = ctx.createLinearGradient(px + 26, 0, px + pw - 26, 0);
    grad.addColorStop(0, hexToRgba(theme.accent, 0));
    grad.addColorStop(0.18, hexToRgba(isMain ? theme.accent : theme.tintA, isMain ? 0.75 : 0.5));
    grad.addColorStop(0.5, hexToRgba(isMain ? theme.accent : theme.tintA, isMain ? 0.95 : 0.65));
    grad.addColorStop(0.82, hexToRgba(isMain ? theme.accent2 : theme.tintA, isMain ? 0.75 : 0.5));
    grad.addColorStop(1, hexToRgba(theme.accent2, 0));
    ctx.strokeStyle = grad;
    ctx.lineWidth = isMain ? 3.5 : 1.6;
    ctx.beginPath();
    for (let s = 0; s <= 90; s++) {
      const x = px + 26 + (s / 90) * (pw - 52);
      const y =
        baseY +
        Math.sin((s / 90) * 9.5 + phase) * amp * (0.55 + 0.45 * Math.sin(p * Math.PI)) +
        Math.sin((s / 90) * 23 - phase * 0.6) * (isMain ? 10 : 4);
      if (s === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  const dotX = px + 26 + ((p * 0.85 + 0.12) % 1) * (pw - 52);
  const dotY = cy + Math.sin((dotX - px - 26) * 0.018 + p * TAU * 0.9 + 2 * 1.15) * 54;
  drawGlowDot(ctx, dotX, dotY, 7, theme.accent, 0.95);
  ctx.restore();

  // Four stat tiles.
  const tiles: Array<[string, string, string]> = [
    [formatInt(lang, data.totalQso), tr(lang, 'landing.statQso'), theme.accent],
    [formatInt(lang, data.uniqueCalls), tr(lang, 'common.calls'), theme.accent2],
    [formatInt(lang, data.dxccCount), 'DXCC', '#0EA5E9'],
    [formatInt(lang, data.activeDays), tr(lang, 'scenes.heatmap.activeDay'), '#10B981'],
  ];
  const gap = 20;
  const tw = (pw - 88 - gap) / 2;
  const th = 168;
  const ty0 = py + 330;
  tiles.forEach(([value, label, color], i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const a = easeOutCubic(seg(p, 0.04 + i * 0.035, 0.2 + i * 0.035));
    statTile(ctx, px + 44 + col * (tw + gap), ty0 + row * (th + gap), tw, th, value, label, color, pa * a);
  });
}

/* ------------------------------------------------------------------ */
/* 02 · Old friends                                                    */
/* ------------------------------------------------------------------ */

function drawOldFriendsWide(env: SceneEnv): void {
  const { ctx, p, data, lang, isZh } = env;
  const theme = themeOf(env);
  wideBackdrop(env);
  if (env.backdropOnly) return;
  wideChrome(env);
  kicker(env, tr(lang, 'scenes.oldFriends.label'));

  const n = data.oldFriends.length;
  const top = data.topFriend;
  const ne = easeOutCubic(seg(p, 0.04, 0.3));
  const numText = formatInt(lang, countUp(n, p, 0.04, 0.3));
  drawHeroNumber(ctx, numText, M - 6, 196, 176, { fill: gradientFor(ctx, theme, 200, 380) });
  setFont(ctx, 800, 176, FONT.sans);
  const nw = ctx.measureText(formatInt(lang, n)).width;
  const unitLines = tr(lang, 'scenes.oldFriends.unit').split('\n');
  unitLines.forEach((line, i) => {
    drawText(ctx, line, M + nw + 22, 236 + i * 34, {
      size: 22,
      family: FONT.sans,
      weight: 600,
      color: C.cream,
      alpha: (i === 0 ? 0.86 : 0.55) * ne,
    });
  });

  const titleEnd = wideTitle(env, tr(lang, 'scenes.oldFriends.title'), M, 400, 730, { base: isZh ? 66 : 58, max: 74 });
  const be = easeOutCubic(seg(p, 0.14, 0.34));
  wideBody(env, tr(lang, 'scenes.oldFriends.body', { count: formatInt(lang, n) }), M, titleEnd + 20, 710, { alpha: be });

  // Focus friend card.
  if (top) {
    const fa = easeOutCubic(seg(p, 0.24, 0.44));
    const fx = M;
    const fy = 736;
    const fw = 716;
    const fh = 188;
    panel(ctx, fx, fy, fw, fh, { alpha: fa, radius: 28, fill: 'rgba(255,255,255,0.74)' });
    ctx.save();
    ctx.globalAlpha *= clamp01(fa);
    ctx.translate(0, (1 - fa) * 18);
    const call = top.call;
    setFont(ctx, 700, 38, FONT.mono);
    drawText(ctx, call, fx + 34, fy + 30, { size: 38, family: FONT.mono, weight: 700, color: C.cream });
    const callW = ctx.measureText(call).width;
    const country = localizeCountry(top.country, lang);
    if (country) {
      drawText(ctx, `· ${country}`, fx + 42 + callW, fy + 42, {
        size: 20,
        family: FONT.sans,
        weight: 500,
        color: C.muted,
      });
    }
    drawText(ctx, tr(lang, 'scenes.oldFriends.times', { count: formatInt(lang, top.totalCount) }), fx + fw - 34, fy + 28, {
      size: 38,
      family: FONT.sans,
      weight: 800,
      color: theme.accent,
      align: 'right',
    });
    const detail =
      top.firstDate === top.lastDate
        ? tr(lang, 'scenes.oldFriends.focusSameDay', {
            date: formatDate(top.firstDate, lang, 'monthDay'),
            call,
            count: formatInt(lang, top.totalCount),
          })
        : tr(lang, 'scenes.oldFriends.focusRange', {
            call,
            count: formatInt(lang, top.totalCount),
            start: formatDate(top.firstDate, lang, 'monthDay'),
            end: formatDate(top.lastDate, lang, 'monthDay'),
          });
    drawParagraph(ctx, detail, fx + 34, fy + 92, fw - 68, {
      size: isZh ? 21 : 19,
      weight: 500,
      family: FONT.sans,
      color: C.cream,
      alpha: 0.62,
      lineHeight: isZh ? 32 : 28,
      maxLines: 2,
    });
    ctx.restore();
  }

  // Right: ranked list of old friends.
  const px = 884;
  const py = 168;
  const pw = 940;
  const ph = 784;
  const pa = easeOutCubic(seg(p, 0.06, 0.3));
  panel(ctx, px, py, pw, ph, { alpha: pa });
  ctx.save();
  ctx.globalAlpha *= clamp01(pa);
  drawText(ctx, isZh ? '今年相遇至少 3 次的朋友' : 'Friends met at least 3 times this year', px + 44, py + 40, {
    size: 19,
    family: FONT.sans,
    weight: 500,
    color: C.muted,
  });

  const rows = data.oldFriends
    .map((call) => ({ call, profile: data.relation.contacts.get(call) }))
    .filter((r): r is { call: string; profile: NonNullable<ReturnType<typeof data.relation.contacts.get>> } => Boolean(r.profile))
    .sort((a, b) => b.profile.totalCount - a.profile.totalCount)
    .slice(0, 7);
  const maxCount = Math.max(1, ...rows.map((r) => r.profile.totalCount));
  const rowTop = py + 96;
  const rowH = rows.length > 4 ? (ph - 140) / Math.max(rows.length, 1) : 92;
  rows.forEach((row, i) => {
    const a = easeOutCubic(seg(p, 0.12 + i * 0.045, 0.28 + i * 0.045));
    const y = rowTop + i * rowH;
    ctx.save();
    ctx.globalAlpha *= clamp01(a);
    ctx.translate((1 - a) * 18, 0);
    drawText(ctx, String(i + 1).padStart(2, '0'), px + 44, y + 10, {
      size: 16,
      family: FONT.mono,
      weight: 600,
      color: C.dim,
      alpha: 0.9,
    });
    drawText(ctx, row.call, px + 92, y + 2, {
      size: 27,
      family: FONT.mono,
      weight: 700,
      color: C.cream,
    });
    const country = localizeCountry(row.profile.country, lang);
    if (country) {
      drawText(ctx, clipText(ctx, country, 190), px + 92, y + 36, {
        size: 17,
        family: FONT.sans,
        weight: 500,
        color: C.muted,
      });
    }
    barRow(ctx, px + 430, y + 22, 280, row.profile.totalCount / maxCount, i === 0 ? theme.accent : hexToRgba(theme.accent, 0.55), 'rgba(15,23,42,0.06)', 10);
    drawText(ctx, tr(lang, 'scenes.oldFriends.times', { count: formatInt(lang, row.profile.totalCount) }), px + pw - 44, y + 8, {
      size: 26,
      family: FONT.sans,
      weight: 700,
      color: i === 0 ? theme.accent : C.cream,
      align: 'right',
    });
    ctx.restore();
    if (i < rows.length - 1) {
      ctx.save();
      ctx.strokeStyle = 'rgba(15,23,42,0.07)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px + 44, y + rowH - 12);
      ctx.lineTo(px + pw - 44, y + rowH - 12);
      ctx.stroke();
      ctx.restore();
    }
  });
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* 03 · Steady friends                                                 */
/* ------------------------------------------------------------------ */

function drawSteadyFriendsWide(env: SceneEnv): void {
  const { ctx, p, data, lang, isZh } = env;
  const theme = themeOf(env);
  wideBackdrop(env);
  if (env.backdropOnly) return;
  wideChrome(env);
  kicker(env, tr(lang, 'scenes.steadyFriends.label'));

  const call = data.steadyCompanions[0];
  const profile = call ? data.relation.contacts.get(call) : undefined;
  if (!call || !profile) return;
  const months = profile.monthsActive.length;
  const me = easeOutCubic(seg(p, 0.04, 0.3));
  const numText = formatInt(lang, countUp(months, p, 0.04, 0.3));
  drawHeroNumber(ctx, numText, M - 6, 190, 190, { fill: gradientFor(ctx, theme, 194, 380) });
  setFont(ctx, 800, 190, FONT.sans);
  const nw = ctx.measureText(formatInt(lang, months)).width;
  const unitLines = tr(lang, 'scenes.steadyFriends.unit').split('\n');
  unitLines.forEach((line, i) => {
    drawText(ctx, line, M + nw + 22, 236 + i * 34, {
      size: 22,
      family: FONT.sans,
      weight: 600,
      color: C.cream,
      alpha: (i === 0 ? 0.86 : 0.55) * me,
    });
  });

  const titleEnd = wideTitle(env, tr(lang, 'scenes.steadyFriends.title'), M, 400, 730, { base: isZh ? 66 : 58, max: 74 });
  const be = easeOutCubic(seg(p, 0.14, 0.34));
  const bodyEnd = wideBody(
    env,
    tr(lang, 'scenes.steadyFriends.body', { call, months: formatInt(lang, months) }),
    M,
    titleEnd + 20,
    705,
    { alpha: be },
  );
  // Complete list of friends who stayed at least 6 months (max 10, then an ellipsis).
  const listIn = easeOutCubic(seg(p, 0.26, 0.44));
  const shownCalls = data.steadyCompanions.slice(0, 10);
  const callsLine = shownCalls.join(' · ') + (data.steadyCompanions.length > 10 ? ' …' : '');
  drawText(ctx, tr(lang, 'scenes.steadyFriends.companionsLabel'), M, bodyEnd + 30, {
    size: 18,
    family: FONT.mono,
    weight: 600,
    color: C.muted,
    alpha: 0.85 * listIn,
  });
  drawParagraph(ctx, callsLine, M, bodyEnd + 66, 705, {
    size: isZh ? 23 : 19,
    weight: 600,
    family: FONT.mono,
    color: C.cream,
    alpha: 0.86 * listIn,
    lineHeight: isZh ? 36 : 32,
    maxLines: 4,
  });

  // Right panel: 12-month activity ring + companion list.
  const px = 884;
  const py = 168;
  const pw = 940;
  const ph = 784;
  const pa = easeOutCubic(seg(p, 0.06, 0.3));
  panel(ctx, px, py, pw, ph, { alpha: pa });
  ctx.save();
  ctx.globalAlpha *= clamp01(pa);

  setFont(ctx, 700, 34, FONT.mono);
  drawText(ctx, call, px + 46, py + 38, { size: 34, family: FONT.mono, weight: 700, color: C.cream });
  const callW = ctx.measureText(call).width;
  const country = localizeCountry(profile.country, lang);
  if (country) {
    drawText(ctx, `· ${country}`, px + 54 + callW, py + 48, { size: 20, family: FONT.sans, weight: 500, color: C.muted });
  }
  drawText(ctx, tr(lang, 'scenes.steadyFriends.monthCount', { count: months }), px + pw - 46, py + 44, {
    size: 22,
    family: FONT.sans,
    weight: 700,
    color: theme.accent,
    align: 'right',
  });

  const cols = 12;
  const gridX = px + 52;
  const gridW = pw - 104;
  const cellW = gridW / cols;
  const cy = py + 224;
  // connecting baseline
  ctx.save();
  ctx.strokeStyle = 'rgba(15,23,42,0.08)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(gridX + cellW / 2, cy);
  ctx.lineTo(gridX + gridW - cellW / 2, cy);
  ctx.stroke();
  ctx.restore();
  for (let m = 0; m < cols; m++) {
    const active = profile.monthsActive.includes(m);
    const a = easeOutCubic(seg(p, 0.1 + m * 0.022, 0.24 + m * 0.022));
    const cx = gridX + cellW * m + cellW / 2;
    const r = active ? 24 : 17;
    ctx.save();
    ctx.globalAlpha *= clamp01(a);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TAU);
    ctx.fillStyle = active ? theme.accent : hexToRgba(theme.tintA, 0.35);
    ctx.fill();
    if (active) {
      ctx.strokeStyle = hexToRgba('#FFFFFF', 0.75);
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
    drawText(ctx, formatMonthShort(lang, m), cx, cy + 42, {
      size: 13,
      family: FONT.sans,
      weight: 500,
      color: active ? C.cream : C.dim,
      alpha: (active ? 0.8 : 0.55) * a,
      align: 'center',
    });
  }

  // Other steady friends list.
  const others = data.steadyCompanions.slice(1, 6);
  const listTop = py + 336;
  if (others.length) {
    ctx.save();
    ctx.strokeStyle = 'rgba(15,23,42,0.07)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px + 46, listTop - 26);
    ctx.lineTo(px + pw - 46, listTop - 26);
    ctx.stroke();
    ctx.restore();
  }
  const maxMonths = Math.max(6, ...others.map((c) => data.relation.contacts.get(c)?.monthsActive.length || 0));
  others.forEach((c, i) => {
    const pf = data.relation.contacts.get(c);
    if (!pf) return;
    const a = easeOutCubic(seg(p, 0.28 + i * 0.05, 0.44 + i * 0.05));
    const y = listTop + i * 72;
    ctx.save();
    ctx.globalAlpha *= clamp01(a);
    drawText(ctx, c, px + 46, y, { size: 24, family: FONT.mono, weight: 700, color: C.cream });
    const cn = localizeCountry(pf.country, lang);
    if (cn) {
      drawText(ctx, clipText(ctx, cn, 170), px + 46, y + 30, { size: 15, family: FONT.sans, weight: 500, color: C.muted });
    }
    barRow(ctx, px + 360, y + 16, 360, pf.monthsActive.length / maxMonths, hexToRgba(theme.accent, 0.6), 'rgba(15,23,42,0.06)', 9);
    drawText(ctx, tr(lang, 'scenes.steadyFriends.monthCount', { count: pf.monthsActive.length }), px + pw - 46, y + 4, {
      size: 20,
      family: FONT.sans,
      weight: 700,
      color: C.cream,
      align: 'right',
    });
    ctx.restore();
  });
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* 04 · Reunion                                                        */
/* ------------------------------------------------------------------ */

function drawReunionWide(env: SceneEnv): void {
  const { ctx, p, data, lang, isZh } = env;
  const theme = themeOf(env);
  wideBackdrop(env);
  if (env.backdropOnly) return;
  wideChrome(env);
  kicker(env, tr(lang, 'scenes.reunion.label'));

  const r = data.reunions[0];
  if (!r) return;
  const titleEnd = wideTitle(env, tr(lang, 'scenes.reunion.title'), M, 196, 730, { base: isZh ? 64 : 56, max: 72 });
  const be = easeOutCubic(seg(p, 0.12, 0.32));
  const bodyEnd = wideBody(
    env,
    tr(lang, 'scenes.reunion.body', {
      date: formatDate(r.date, lang, 'long'),
      call: r.call,
      days: formatInt(lang, r.gapDays),
    }),
    M,
    titleEnd + 24,
    710,
    { alpha: be },
  );
  wideBody(env, tr(lang, 'scenes.reunion.note'), M, bodyEnd + 30, 690, {
    alpha: easeOutCubic(seg(p, 0.26, 0.42)),
    color: theme.accent,
    size: isZh ? 23 : 20,
  });

  const px = 884;
  const py = 168;
  const pw = 940;
  const ph = 784;
  const pa = easeOutCubic(seg(p, 0.06, 0.3));
  panel(ctx, px, py, pw, ph, { alpha: pa });
  ctx.save();
  ctx.globalAlpha *= clamp01(pa);

  const cx = px + pw / 2;
  const lineY = py + 250;
  const leftX = px + 160;
  const rightX = px + pw - 160;
  // timeline baseline
  ctx.save();
  ctx.strokeStyle = 'rgba(15,23,42,0.1)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(leftX, lineY);
  ctx.lineTo(rightX, lineY);
  ctx.stroke();
  ctx.restore();
  // arc
  const arcA = easeInOutCubic(seg(p, 0.16, 0.48));
  ctx.save();
  ctx.strokeStyle = hexToRgba(theme.accent, 0.75);
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  const steps = 60;
  for (let i = 0; i <= steps * arcA; i++) {
    const t = i / steps;
    const x = leftX + (rightX - leftX) * t;
    const y = lineY - Math.sin(t * Math.PI) * 118;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.restore();
  // endpoints
  [
    [leftX, tr(lang, 'scenes.reunion.previous'), formatDate(r.previousDate, lang, 'monthDay')],
    [rightX, tr(lang, 'scenes.reunion.now'), formatDate(r.date, lang, 'monthDay')],
  ].forEach(([x, label, date], i) => {
    const a = easeOutCubic(seg(p, 0.08 + i * 0.12, 0.24 + i * 0.12));
    ctx.save();
    ctx.globalAlpha *= clamp01(a);
    ctx.beginPath();
    ctx.arc(Number(x), lineY, i === 1 ? 13 : 10, 0, TAU);
    ctx.fillStyle = i === 1 ? theme.accent : hexToRgba(theme.accent, 0.45);
    ctx.fill();
    drawText(ctx, String(label), Number(x) - (i === 0 ? 18 : 18), lineY + 34, {
      size: 18,
      family: FONT.sans,
      weight: 600,
      color: C.muted,
      align: i === 0 ? 'left' : 'right',
    });
    drawText(ctx, String(date), Number(x), lineY + 64, {
      size: 22,
      family: FONT.sans,
      weight: 700,
      color: C.cream,
      align: i === 0 ? 'left' : 'right',
    });
    ctx.restore();
  });

  // Big gap number.
  const ge = easeOutCubic(seg(p, 0.2, 0.46));
  const gapText = formatInt(lang, countUp(r.gapDays, p, 0.2, 0.46));
  const gapSize = fitSize(ctx, formatInt(lang, r.gapDays), 520, 168, FONT.sans, 800, 96);
  ctx.save();
  ctx.globalAlpha *= clamp01(ge);
  drawHeroNumber(ctx, gapText, cx, py + 66, gapSize, { fill: gradientFor(ctx, theme, py + 66, py + 66 + gapSize), align: 'center' });
  drawText(ctx, tr(lang, 'scenes.reunion.unit').split('\n')[0], cx, py + 66 + gapSize + 6, {
    size: 24,
    family: FONT.sans,
    weight: 700,
    color: C.cream,
    align: 'center',
    alpha: 0.82,
  });
  ctx.restore();

  // Other reunions list below.
  const more = data.reunions.slice(1, 4);
  if (more.length) {
    const listY = py + 470;
    ctx.save();
    ctx.strokeStyle = 'rgba(15,23,42,0.07)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px + 46, listY);
    ctx.lineTo(px + pw - 46, listY);
    ctx.stroke();
    ctx.restore();
    more.forEach((item, i) => {
      const a = easeOutCubic(seg(p, 0.36 + i * 0.06, 0.5 + i * 0.06));
      const y = listY + 26 + i * 78;
      ctx.save();
      ctx.globalAlpha *= clamp01(a);
      drawText(ctx, item.call, px + 46, y, { size: 26, family: FONT.mono, weight: 700, color: C.cream });
      const cn = localizeCountry(item.country, lang);
      if (cn) {
        drawText(ctx, cn, px + 46, y + 32, { size: 16, family: FONT.sans, weight: 500, color: C.muted });
      }
      drawText(ctx, `${formatDate(item.previousDate, lang, 'monthDay')}  →  ${formatDate(item.date, lang, 'monthDay')}`, px + 330, y + 6, {
        size: 20,
        family: FONT.sans,
        weight: 500,
        color: C.muted,
      });
      drawText(ctx, `${formatInt(lang, item.gapDays)} ${env.isZh ? '天' : 'd'}`, px + pw - 46, y + 2, {
        size: 24,
        family: FONT.sans,
        weight: 700,
        color: theme.accent,
        align: 'right',
      });
      ctx.restore();
    });
  }
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* 05 · New friends                                                    */
/* ------------------------------------------------------------------ */

function drawNewFriendsWide(env: SceneEnv): void {
  const { ctx, p, data, lang, isZh } = env;
  const theme = themeOf(env);
  wideBackdrop(env);
  if (env.backdropOnly) return;
  wideChrome(env);
  kicker(env, tr(lang, 'scenes.newFriends.label'));

  const n = data.newFriends.length;
  const ne = easeOutCubic(seg(p, 0.04, 0.3));
  const numText = formatInt(lang, countUp(n, p, 0.04, 0.3));
  drawHeroNumber(ctx, numText, M - 6, 190, 176, { fill: gradientFor(ctx, theme, 194, 380) });
  setFont(ctx, 800, 176, FONT.sans);
  const nw = ctx.measureText(formatInt(lang, n)).width;
  const unitLines = tr(lang, 'scenes.newFriends.unit').split('\n');
  unitLines.forEach((line, i) => {
    drawText(ctx, line, M + nw + 22, 236 + i * 34, {
      size: 22,
      family: FONT.sans,
      weight: 600,
      color: C.cream,
      alpha: (i === 0 ? 0.86 : 0.55) * ne,
    });
  });

  const titleEnd = wideTitle(env, tr(lang, 'scenes.newFriends.title'), M, 394, 730, { base: isZh ? 62 : 54, max: 70 });
  wideBody(env, tr(lang, 'scenes.newFriends.body', { count: formatInt(lang, n) }), M, titleEnd + 18, 710, {
    alpha: easeOutCubic(seg(p, 0.14, 0.34)),
  });

  const h = data.newFriendHighlight;
  if (h) {
    const fa = easeOutCubic(seg(p, 0.24, 0.44));
    const fx = M;
    const fy = 700;
    const fw = 716;
    const fh = 204;
    panel(ctx, fx, fy, fw, fh, { alpha: fa, radius: 28, fill: 'rgba(255,255,255,0.74)' });
    ctx.save();
    ctx.globalAlpha *= clamp01(fa);
    drawText(ctx, h.call, fx + 34, fy + 30, { size: 38, family: FONT.mono, weight: 700, color: C.cream });
    const cn = localizeCountry(h.country, lang);
    if (cn) {
      drawText(ctx, cn, fx + 34, fy + 80, { size: 22, family: FONT.sans, weight: 600, color: C.muted });
    }
    drawText(ctx, formatDate(h.qsoDate, lang, 'long'), fx + fw - 34, fy + 36, {
      size: 20,
      family: FONT.sans,
      weight: 500,
      color: C.muted,
      align: 'right',
    });
    if (h.distanceKm) {
      drawText(ctx, formatDistance(h.distanceKm, lang), fx + fw - 34, fy + 74, {
        size: 30,
        family: FONT.sans,
        weight: 800,
        color: theme.accent,
        align: 'right',
      });
    }
    const sentence =
      cn && h.distanceKm
        ? tr(lang, 'scenes.newFriends.farthest', { country: cn, call: h.call, date: formatDate(h.qsoDate, lang, 'monthDay') })
        : tr(lang, 'scenes.newFriends.noFarthest', {
            call: h.call,
            country: cn || tr(lang, 'common.unknownPlace'),
            date: formatDate(h.qsoDate, lang, 'monthDay'),
          });
    drawParagraph(ctx, sentence, fx + 34, fy + 128, fw - 68, {
      size: isZh ? 20 : 18,
      family: FONT.sans,
      weight: 500,
      color: C.cream,
      alpha: 0.62,
      lineHeight: isZh ? 30 : 26,
      maxLines: 2,
    });
    ctx.restore();
  }

  const px = 884;
  const py = 168;
  const pw = 940;
  const ph = 784;
  const pa = easeOutCubic(seg(p, 0.06, 0.3));
  panel(ctx, px, py, pw, ph, { alpha: pa });
  const mapA = easeOutCubic(seg(p, 0.12, 0.38));
  const mapH = 400;
  ctx.save();
  ctx.beginPath();
  roundRectPath(ctx, px + 26, py + 26, pw - 52, mapH, 24);
  ctx.clip();
  const { project } = drawWorldPanel(env, px + 26, py + 26, pw - 52, mapH, theme, pa * mapA);
  // dots
  const pts = data.newFriendPoints.slice(0, 60);
  pts.forEach((pt, i) => {
    const a = easeOutCubic(seg(p, 0.24 + i * 0.006, 0.4 + i * 0.006));
    const xy = project([pt.lon, pt.lat]);
    if (!xy) return;
    ctx.save();
    ctx.globalAlpha *= clamp01(pa * a);
    ctx.beginPath();
    ctx.arc(xy[0], xy[1], 6.4, 0, TAU);
    ctx.fillStyle = i === 0 ? theme.accent2 : theme.accent;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(xy[0], xy[1], 10 + 3.5 * Math.sin(p * Math.PI * 6 + i), 0, TAU);
    ctx.strokeStyle = hexToRgba(i === 0 ? theme.accent2 : theme.accent, 0.32);
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  });
  ctx.restore();

  // list of new calls below the map
  const listTop = py + 456;
  ctx.save();
  ctx.globalAlpha *= clamp01(pa);
  drawText(ctx, tr(lang, 'scenes.newFriends.archive'), px + 46, listTop, {
    size: 17,
    family: FONT.sans,
    weight: 600,
    color: C.muted,
  });
  const calls = data.newFriends.slice(0, 6);
  calls.forEach((call, i) => {
    const a = easeOutCubic(seg(p, 0.34 + i * 0.04, 0.48 + i * 0.04));
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = px + 46 + col * 440;
    const y = listTop + 44 + row * 74;
    const pf = data.relation.contacts.get(call);
    ctx.save();
    ctx.globalAlpha *= clamp01(a);
    drawText(ctx, call, x, y, { size: 24, family: FONT.mono, weight: 700, color: C.cream });
    const cn = pf ? localizeCountry(pf.country, lang) : undefined;
    if (cn) {
      drawText(ctx, clipText(ctx, cn, 170), x + 180, y + 8, { size: 16, family: FONT.sans, weight: 500, color: C.muted });
    }
    if (pf) {
      drawText(ctx, formatDate(pf.firstDate, lang, 'monthDay'), x + 400, y + 8, {
        size: 16,
        family: FONT.sans,
        weight: 500,
        color: C.dim,
        align: 'right',
      });
    }
    ctx.restore();
  });
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* 06 · Peak hour                                                      */
/* ------------------------------------------------------------------ */

function drawPeakHourWide(env: SceneEnv): void {
  const { ctx, p, data, lang, isZh } = env;
  const theme = themeOf(env);
  wideBackdrop(env);
  if (env.backdropOnly) return;
  wideChrome(env);
  kicker(env, tr(lang, 'scenes.peakHour.label'));

  const h = data.peakHour;
  const periodKey = hourPeriodKey(h);
  const period = tr(lang, `scenes.peakHour.periods.${periodKey}`);
  const hourText = `${String(h).padStart(2, '0')}:00`;
  const he = easeOutCubic(seg(p, 0.04, 0.3));
  ctx.save();
  ctx.globalAlpha *= clamp01(he);
  ctx.translate(0, (1 - he) * 24);
  const hourSize = fitSize(ctx, hourText, 720, 196, FONT.sans, 800, 110);
  drawHeroNumber(ctx, hourText, M - 6, 196, hourSize, { fill: gradientFor(ctx, theme, 200, 200 + hourSize) });
  ctx.restore();

  const titleEnd = wideTitle(env, tr(lang, 'scenes.peakHour.title'), M, 438, 740, { base: isZh ? 62 : 54, max: 70 });
  const bodyEnd = wideBody(
    env,
    tr(lang, 'scenes.peakHour.body', { period, hour: isZh ? String(h).padStart(2, '0') : String(h) }),
    M,
    titleEnd + 22,
    720,
    { alpha: easeOutCubic(seg(p, 0.14, 0.34)), size: isZh ? 25 : 22 },
  );
  const pe = easeOutCubic(seg(p, 0.3, 0.46));
  ctx.save();
  ctx.globalAlpha *= clamp01(pe);
  drawHeroNumber(ctx, formatInt(lang, countUp(data.peakHourCount, p, 0.16, 0.4)), M, bodyEnd + 36, 68, {
    fill: gradientFor(ctx, theme, bodyEnd + 36, bodyEnd + 104),
  });
  setFont(ctx, 800, 68, FONT.sans);
  const cw = ctx.measureText(formatInt(lang, data.peakHourCount)).width;
  drawText(ctx, tr(lang, 'scenes.peakHour.unit').split('\n')[0], M + cw + 16, bodyEnd + 56, {
    size: 21,
    family: FONT.sans,
    weight: 600,
    color: C.cream,
    alpha: 0.7,
  });
  ctx.restore();

  // Right panel: 24-hour bar chart.
  const px = 884;
  const py = 168;
  const pw = 940;
  const ph = 784;
  const pa = easeOutCubic(seg(p, 0.06, 0.3));
  panel(ctx, px, py, pw, ph, { alpha: pa });
  ctx.save();
  ctx.globalAlpha *= clamp01(pa);
  drawText(ctx, tr(lang, 'scenes.peakHour.periods.' + periodKey), px + 46, py + 40, {
    size: 22,
    family: FONT.sans,
    weight: 700,
    color: theme.accent,
  });
  drawText(ctx, hourText, px + pw - 46, py + 38, {
    size: 28,
    family: FONT.mono,
    weight: 700,
    color: C.cream,
    align: 'right',
  });

  const chartX = px + 58;
  const chartW = pw - 116;
  const baseY = py + ph - 136;
  const maxH = 430;
  const maxVal = Math.max(1, ...data.hours);
  const slot = chartW / 24;
  const bw = Math.min(24, slot * 0.56);
  // baseline grid
  [0.25, 0.5, 0.75, 1].forEach((f) => {
    ctx.save();
    ctx.strokeStyle = 'rgba(15,23,42,0.05)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(chartX, baseY - maxH * f);
    ctx.lineTo(chartX + chartW, baseY - maxH * f);
    ctx.stroke();
    ctx.restore();
  });
  data.hours.forEach((v, i) => {
    if (!v) return;
    const a = easeOutCubic(seg(p, 0.08 + i * 0.014, 0.3 + i * 0.014));
    const bh = Math.max(6, (v / maxVal) * maxH * a);
    const x = chartX + i * slot + (slot - bw) / 2;
    const active = i === data.peakHour;
    if (active) {
      ctx.save();
      ctx.shadowColor = hexToRgba(theme.accent, 0.4);
      ctx.shadowBlur = 18;
      fillRoundRect(ctx, x, baseY - bh, bw, bh, bw / 2, theme.accent);
      ctx.restore();
    } else {
      fillRoundRect(ctx, x, baseY - bh, bw, bh, bw / 2, hexToRgba(theme.accent, 0.24 + (v / maxVal) * 0.3));
    }
  });
  // x labels
  [0, 6, 12, 18, 23].forEach((i) => {
    drawText(ctx, String(i).padStart(2, '0'), chartX + i * slot + slot / 2, baseY + 22, {
      size: 15,
      family: FONT.mono,
      weight: 500,
      color: C.muted,
      align: 'center',
    });
  });
  drawText(ctx, tr(lang, 'scenes.peakHour.clockHint'), px + 46, py + ph - 60, {
    size: 17,
    family: FONT.sans,
    weight: 500,
    color: C.muted,
    alpha: 0.8,
  });
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* 07 · Farthest                                                       */
/* ------------------------------------------------------------------ */

function drawFarthestWide(env: SceneEnv): void {
  const { ctx, p, data, lang, isZh } = env;
  const theme = themeOf(env);
  wideBackdrop(env);
  if (env.backdropOnly) return;
  wideChrome(env);
  kicker(env, tr(lang, 'scenes.farthest.label'));

  const far = data.farthest;
  if (!far) return;
  const titleEnd = wideTitle(env, tr(lang, 'scenes.farthest.title'), M, 192, 740, { base: isZh ? 62 : 54, max: 70 });
  const dist = distanceParts(far.distanceKm, lang);
  const de = easeOutCubic(seg(p, 0.06, 0.34));
  const valueText = formatInt(lang, countUp(dist.value, p, 0.08, 0.36));
  const valueSize = fitSize(ctx, formatInt(lang, dist.value), 620, 152, FONT.sans, 800, 96);
  ctx.save();
  ctx.globalAlpha *= clamp01(de);
  drawHeroNumber(ctx, valueText, M - 4, titleEnd + 30, valueSize, { fill: gradientFor(ctx, theme, titleEnd + 30, titleEnd + 30 + valueSize) });
  setFont(ctx, 800, valueSize, FONT.sans);
  const vw = ctx.measureText(valueText).width;
  drawText(ctx, dist.unit, M + vw + 18, titleEnd + 30 + valueSize * 0.55, {
    size: isZh ? 40 : 32,
    family: FONT.sans,
    weight: 700,
    color: C.cream,
    alpha: 0.8,
  });
  ctx.restore();

  const bodyY = Math.min(736, titleEnd + 30 + valueSize + 26);
  const country = localizeCountry(far.country, lang);
  const body = country
    ? tr(lang, 'scenes.farthest.body', {
        date: formatDate(far.qsoDate, lang, 'long'),
        distance: formatDistance(far.distanceKm, lang),
        country,
        call: far.call,
      })
    : tr(lang, 'scenes.farthest.bodyNoPlace', {
        date: formatDate(far.qsoDate, lang, 'long'),
        distance: formatDistance(far.distanceKm, lang),
        call: far.call,
      });
  const bodyEnd = wideBody(env, body, M, bodyY, 700, { alpha: easeOutCubic(seg(p, 0.2, 0.38)) });
  const exA = easeOutCubic(seg(p, 0.3, 0.46));
  ctx.save();
  ctx.globalAlpha *= clamp01(exA);
  pill(ctx, tr(lang, 'scenes.farthest.exchange', { band: (far.band || '—').toUpperCase(), mode: (far.mode || '—').toUpperCase() }), M, bodyEnd + 22, theme);
  ctx.restore();

  // Right panel: orthographic globe.
  const px = 884;
  const py = 168;
  const pw = 940;
  const ph = 784;
  const pa = easeOutCubic(seg(p, 0.06, 0.3));
  panel(ctx, px, py, pw, ph, { alpha: pa });
  ctx.save();
  ctx.globalAlpha *= clamp01(pa);
  const gcx = px + 255;
  const gcy = py + ph / 2 - 6;
  const R = 196;

  const from = far.myPoint;
  const to = far.dxPoint;
  if (from && to) {
    const mid = geoInterpolate([from.lon, from.lat], [to.lon, to.lat])(0.55) as [number, number];
    const proj = geoOrthographic().rotate([-mid[0], -mid[1]]).translate([gcx, gcy]).scale(R).clipAngle(90);
    drawGlow(ctx, gcx, gcy, R * 1.5, theme.accent, 0.08);
    const path = geoPath(proj, ctx);
    const sg = ctx.createRadialGradient(gcx - R * 0.3, gcy - R * 0.35, R * 0.1, gcx, gcy, R * 1.05);
    sg.addColorStop(0, hexToRgba('#FFFFFF', 0.95));
    sg.addColorStop(0.6, hexToRgba(theme.tintA, 0.55));
    sg.addColorStop(1, hexToRgba(theme.tintB, 0.55));
    ctx.save();
    ctx.beginPath();
    ctx.arc(gcx, gcy, R, 0, TAU);
    ctx.fillStyle = sg;
    ctx.fill();
    ctx.strokeStyle = hexToRgba(theme.accent, 0.24);
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.clip();
    ctx.beginPath();
    path(geoGraticule10() as never);
    ctx.strokeStyle = 'rgba(15,23,42,0.07)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.beginPath();
    path(WORLD as never);
    ctx.fillStyle = hexToRgba('#FFFFFF', 0.6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(15,23,42,0.16)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.restore();

    // Great-circle arc.
    const arcIn = easeOutCubic(seg(p, 0.26, 0.58));
    if (arcIn > 0) {
      const interp = geoInterpolate([from.lon, from.lat], [to.lon, to.lat]);
      const pts: Array<[number, number]> = [];
      const steps = 50;
      const n = Math.max(2, Math.round(steps * arcIn));
      for (let i = 0; i <= n; i++) pts.push(interp((i / steps) * arcIn) as [number, number]);
      const line: Feature<LineString> = { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: pts } };
      ctx.save();
      ctx.beginPath();
      path(line as never);
      ctx.strokeStyle = theme.accent;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.shadowColor = hexToRgba(theme.accent, 0.6);
      ctx.shadowBlur = 16;
      ctx.stroke();
      ctx.restore();
      if (arcIn < 1) {
        const cur = proj(interp(arcIn) as [number, number]);
        if (cur) drawGlowDot(ctx, cur[0], cur[1], 6, theme.accent2, 0.95);
      }
    }
    const pFrom = proj([from.lon, from.lat]);
    const pTo = proj([to.lon, to.lat]);
    if (pFrom) {
      ctx.beginPath();
      ctx.arc(pFrom[0], pFrom[1], 8, 0, TAU);
      ctx.fillStyle = theme.accent2;
      ctx.fill();
      drawText(ctx, tr(lang, 'scenes.farthest.origin'), pFrom[0], pFrom[1] + 18, {
        size: 15,
        family: FONT.sans,
        weight: 600,
        color: C.cream,
        alpha: 0.7,
        align: 'center',
      });
    }
    if (pTo) {
      const done = easeOutCubic(seg(p, 0.5, 0.62));
      ctx.save();
      ctx.globalAlpha *= clamp01(done);
      drawGlow(ctx, pTo[0], pTo[1], 46, theme.accent, 0.3);
      drawGlowDot(ctx, pTo[0], pTo[1], 9, theme.accent, 1);
      ctx.restore();
      drawText(ctx, `${far.call}${country ? ` · ${country}` : ''}`, pTo[0], pTo[1] + 18, {
        size: 17,
        family: FONT.mono,
        weight: 700,
        color: C.cream,
        alpha: done,
        align: 'center',
      });
    }
  } else {
    drawRadioRings(ctx, gcx, gcy, 120, 5, { color: theme.accent, alpha: 0.2, t: p, dashed: true, step: 1.2 });
    drawGlowDot(ctx, gcx, gcy, 12, theme.accent, 0.9);
    drawText(ctx, far.call, gcx, gcy + 40, {
      size: 30,
      family: FONT.mono,
      weight: 700,
      color: C.cream,
      align: 'center',
    });
  }

  // Farthest contact per band — each band has its own reach.
  const bands = data.farthestByBand.slice(0, 5);
  if (bands.length) {
    const bx = px + 560;
    const by = py + 90;
    const bw = pw - 560 - 46;
    drawText(ctx, isZh ? '各波段最远距离' : 'Farthest by band', bx, by, {
      size: 16,
      family: FONT.sans,
      weight: 700,
      color: theme.accent,
      alpha: 0.95,
    });
    const maxBandDist = Math.max(1, ...bands.map((b) => b.distanceKm));
    const rowH = bands.length > 4 ? 112 : 124;
    bands.forEach((b, i) => {
      const a = easeOutCubic(seg(p, 0.12 + i * 0.045, 0.28 + i * 0.045));
      const y = by + 44 + i * rowH;
      ctx.save();
      ctx.globalAlpha *= clamp01(a);
      ctx.translate((1 - a) * 16, 0);
      fillRoundRect(ctx, bx, y + 2, 62, 28, 8, hexToRgba(theme.accent, 0.12));
      drawText(ctx, b.band.toUpperCase(), bx, y + 6, {
        size: 17,
        family: FONT.mono,
        weight: 700,
        color: theme.accent,
      });
      drawText(ctx, formatDistance(b.distanceKm, lang), bx + bw, y - 2, {
        size: 25,
        family: FONT.sans,
        weight: 800,
        color: i === 0 ? theme.accent : C.cream,
        align: 'right',
      });
      const cn = localizeCountry(b.country, lang);
      drawText(ctx, clipText(ctx, `${b.call}${cn ? ` · ${cn}` : ''} · ${formatDate(b.qsoDate, lang, 'monthDay')}`, bw - 70), bx + 72, y + 8, {
        size: 14,
        family: FONT.sans,
        weight: 500,
        color: C.muted,
      });
      barRow(ctx, bx, y + 42, bw, b.distanceKm / maxBandDist, i === 0 ? theme.accent : hexToRgba(theme.accent, 0.45), 'rgba(15,23,42,0.06)', 8);
      ctx.restore();
    });
  }
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* 08 · Rare propagation                                               */
/* ------------------------------------------------------------------ */

function drawRarePropWide(env: SceneEnv): void {
  const { ctx, p, data, lang, isZh } = env;
  const theme = themeOf(env);
  wideBackdrop(env);
  if (env.backdropOnly) return;
  wideChrome(env);
  kicker(env, tr(lang, 'scenes.rareProp.label'));

  const rare = data.rareProps[0];
  if (!rare) return;
  const isEme = rare.kind === 'EME';
  const titleEnd = wideTitle(env, tr(lang, isEme ? 'scenes.rareProp.title' : 'scenes.rareProp.titleOther'), M, 190, 740, {
    base: isZh ? 60 : 52,
    max: 68,
  });

  const totalRare = data.rareProps.reduce((sum, r) => sum + r.count, 0);
  if (isEme) {
    const rt = distanceParts(384_400 * 2, lang);
    const de = easeOutCubic(seg(p, 0.06, 0.32));
    const valueText = formatInt(lang, countUp(rt.value, p, 0.08, 0.34));
    const vs = fitSize(ctx, formatInt(lang, rt.value), 600, 148, FONT.sans, 800, 92);
    ctx.save();
    ctx.globalAlpha *= clamp01(de);
    drawHeroNumber(ctx, valueText, M - 4, titleEnd + 26, vs, { fill: gradientFor(ctx, theme, titleEnd + 26, titleEnd + 26 + vs) });
    drawText(ctx, rt.unit, M, titleEnd + 26 + vs + 6, { size: 22, family: FONT.sans, weight: 700, color: theme.accent });
    ctx.restore();
    const bodyY = Math.min(700, titleEnd + 26 + vs + 54);
    wideBody(
      env,
      tr(lang, 'scenes.rareProp.bodyEme', { distance: formatDistance(384_400 * 2, lang) }),
      M,
      bodyY,
      700,
      { alpha: easeOutCubic(seg(p, 0.18, 0.36)) },
    );
  } else {
    const de = easeOutCubic(seg(p, 0.06, 0.32));
    const valueText = formatInt(lang, countUp(totalRare, p, 0.08, 0.34));
    ctx.save();
    ctx.globalAlpha *= clamp01(de);
    drawHeroNumber(ctx, valueText, M - 4, titleEnd + 26, 148, { fill: gradientFor(ctx, theme, titleEnd + 30, titleEnd + 180) });
    ctx.restore();
    const bodyY = titleEnd + 196;
    wideBody(env, tr(lang, 'scenes.rareProp.bodyRare', { mode: rare.modeLabel }), M, bodyY, 700, {
      alpha: easeOutCubic(seg(p, 0.18, 0.36)),
    });
  }

  // Right panel.
  const px = 884;
  const py = 168;
  const pw = 940;
  const ph = 784;
  const pa = easeOutCubic(seg(p, 0.06, 0.3));
  panel(ctx, px, py, pw, ph, { alpha: pa });
  ctx.save();
  ctx.globalAlpha *= clamp01(pa);

  if (isEme) {
    // Deep-space viewport inside the white panel: Earth, Moon, and the radio
    // wave round trip with visible wavefronts and a lunar reflection flash.
    drawText(ctx, tr(lang, 'scenes.rareProp.emojiCaption'), px + pw / 2, py + 34, {
      size: 17,
      family: FONT.mono,
      weight: 600,
      color: C.muted,
      align: 'center',
      tracking: 2.6,
    });
    const ax = px + 28;
    const ay = py + 72;
    const aw = pw - 56;
    const ah = ph - 176;
    ctx.save();
    roundRectPath(ctx, ax, ay, aw, ah, 26);
    ctx.clip();
    const space = ctx.createLinearGradient(ax, ay, ax + aw, ay + ah);
    space.addColorStop(0, '#070B1C');
    space.addColorStop(0.55, '#0F1735');
    space.addColorStop(1, '#1A1338');
    ctx.fillStyle = space;
    ctx.fillRect(ax, ay, aw, ah);
    drawGlow(ctx, ax + 250, ay + ah * 0.62, 460, '#2563EB', 0.26);
    drawGlow(ctx, ax + aw - 150, ay + 150, 300, '#7C3AED', 0.2);

    // Star field with a few brighter twinkles.
    const rndS = mulberry32(2024);
    for (let i = 0; i < 110; i++) {
      const sx = ax + rndS() * aw;
      const sy = ay + rndS() * ah;
      const sr = 0.6 + rndS() * 1.5;
      const tw = 0.35 + 0.4 * (0.5 + 0.5 * Math.sin(p * Math.PI * 4 + i * 1.7));
      ctx.save();
      ctx.globalAlpha = clamp01(0.35 + rndS() * 0.55) * tw;
      ctx.fillStyle = i % 9 === 0 ? '#FDE68A' : '#E2E8F0';
      ctx.beginPath();
      ctx.arc(sx, sy, i % 13 === 0 ? sr * 1.7 : sr, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    // Orbit guide
    ctx.save();
    ctx.setLineDash([4, 12]);
    ctx.strokeStyle = 'rgba(148,163,184,0.25)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(ax + 250, ay + ah - 210, 540, 270, -0.2, 0, TAU);
    ctx.stroke();
    ctx.restore();

    const ec: [number, number] = [ax + 250, ay + ah - 210];
    const er = 116;
    const mc: [number, number] = [ax + aw - 198, ay + 162];
    const mr = 64;

    // ---- Earth (orthographic globe centred on the operator's station) ----
    const station = gridToLatLon(data.myGrid) || { lat: 39.9, lon: 116.4 };
    drawGlow(ctx, ec[0], ec[1], er * 1.7, '#3B82F6', 0.42);
    ctx.save();
    ctx.beginPath();
    ctx.arc(ec[0], ec[1], er + 8, 0, TAU);
    ctx.strokeStyle = 'rgba(96,165,250,0.38)';
    ctx.lineWidth = 3;
    ctx.stroke();
    const eg = ctx.createRadialGradient(ec[0] - er * 0.36, ec[1] - er * 0.4, er * 0.08, ec[0], ec[1], er * 1.04);
    eg.addColorStop(0, '#93C5FD');
    eg.addColorStop(0.38, '#3B82F6');
    eg.addColorStop(0.74, '#1D4ED8');
    eg.addColorStop(1, '#0B1E4B');
    ctx.beginPath();
    ctx.arc(ec[0], ec[1], er, 0, TAU);
    ctx.fillStyle = eg;
    ctx.fill();
    ctx.clip();
    const projE = geoOrthographic()
      .rotate([-station.lon, -station.lat])
      .translate([ec[0], ec[1]])
      .scale(er)
      .clipAngle(90);
    const pathE = geoPath(projE, ctx);
    ctx.beginPath();
    pathE(geoGraticule10() as never);
    ctx.strokeStyle = 'rgba(191,219,254,0.14)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.beginPath();
    pathE(WORLD as never);
    ctx.fillStyle = 'rgba(110,231,183,0.62)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(220,252,231,0.4)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    // A few soft cloud bands.
    const rndC = mulberry32(77);
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.ellipse(
        ec[0] - er * 0.6 + rndC() * er * 1.2,
        ec[1] - er * 0.6 + rndC() * er * 1.2,
        er * (0.16 + rndC() * 0.22),
        er * (0.04 + rndC() * 0.05),
        rndC() * Math.PI,
        0,
        TAU,
      );
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fill();
    }
    // Terminator shade + rim light.
    const term = ctx.createLinearGradient(ec[0] - er, ec[1] - er, ec[0] + er, ec[1] + er);
    term.addColorStop(0.35, 'rgba(2,6,23,0)');
    term.addColorStop(1, 'rgba(2,6,23,0.62)');
    ctx.fillStyle = term;
    ctx.fillRect(ec[0] - er, ec[1] - er, er * 2, er * 2);
    ctx.restore();
    ctx.save();
    ctx.beginPath();
    ctx.arc(ec[0], ec[1], er, Math.PI * 0.78, Math.PI * 1.68);
    ctx.strokeStyle = 'rgba(191,219,254,0.72)';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();

    // Station marker on the globe.
    const stPt = projE([station.lon, station.lat]) || [ec[0], ec[1]];
    const stPulse = 5 + 3 * Math.sin(p * Math.PI * 8);
    drawGlow(ctx, stPt[0], stPt[1], 34, '#F59E0B', 0.5);
    ctx.save();
    ctx.beginPath();
    ctx.arc(stPt[0], stPt[1], 11 + stPulse, 0, TAU);
    ctx.strokeStyle = 'rgba(253,230,138,0.6)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(stPt[0], stPt[1], 4.2, 0, TAU);
    ctx.fillStyle = '#FDE68A';
    ctx.fill();
    ctx.restore();
    drawPill(ctx, tr(lang, 'scenes.rareProp.station'), stPt[0], stPt[1] - 44, {
      size: 13,
      height: 28,
      paddingX: 11,
      align: 'center',
      bg: 'rgba(15,23,42,0.72)',
      border: 'rgba(253,230,138,0.55)',
      color: '#FDE68A',
      dotColor: '#F59E0B',
      family: FONT.sans,
    });

    // ---- Moon with maria, craters and phase shading ----
    drawGlow(ctx, mc[0], mc[1], mr * 2.1, '#E2E8F0', 0.24);
    const mg = ctx.createRadialGradient(mc[0] - mr * 0.42, mc[1] - mr * 0.46, mr * 0.08, mc[0], mc[1], mr * 1.06);
    mg.addColorStop(0, '#FFFFFF');
    mg.addColorStop(0.34, '#F1F5F9');
    mg.addColorStop(0.62, '#CBD5E1');
    mg.addColorStop(0.86, '#7C8798');
    mg.addColorStop(1, '#1E293B');
    ctx.beginPath();
    ctx.arc(mc[0], mc[1], mr, 0, TAU);
    ctx.fillStyle = mg;
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.arc(mc[0], mc[1], mr, 0, TAU);
    ctx.clip();
    // maria (dark basaltic plains)
    const maria: Array<[number, number, number, number]> = [
      [-0.28, -0.22, 0.34, 0.22],
      [0.14, -0.34, 0.26, 0.16],
      [-0.06, 0.06, 0.3, 0.2],
      [0.34, 0.14, 0.2, 0.15],
      [-0.36, 0.26, 0.18, 0.14],
    ];
    maria.forEach(([mx, my, rx, ry]) => {
      const gg = ctx.createRadialGradient(mc[0] + mx * mr, mc[1] + my * mr, 2, mc[0] + mx * mr, mc[1] + my * mr, Math.max(rx, ry) * mr);
      gg.addColorStop(0, 'rgba(71,85,105,0.42)');
      gg.addColorStop(1, 'rgba(71,85,105,0)');
      ctx.save();
      ctx.translate(mc[0] + mx * mr, mc[1] + my * mr);
      ctx.scale(rx, ry);
      ctx.beginPath();
      ctx.arc(0, 0, mr, 0, TAU);
      ctx.fillStyle = gg;
      ctx.fill();
      ctx.restore();
    });
    // craters with rim light
    const rndM = mulberry32(9);
    for (let i = 0; i < 11; i++) {
      const a = rndM() * TAU;
      const rr = Math.sqrt(rndM()) * mr * 0.8;
      const cr = 2.5 + rndM() * 8;
      const cx = mc[0] + Math.cos(a) * rr;
      const cy = mc[1] + Math.sin(a) * rr;
      ctx.beginPath();
      ctx.arc(cx, cy, cr, 0, TAU);
      ctx.fillStyle = `rgba(71,85,105,${0.18 + rndM() * 0.18})`;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx - cr * 0.18, cy - cr * 0.2, cr * 0.7, Math.PI * 0.9, Math.PI * 1.75);
      ctx.strokeStyle = 'rgba(255,255,255,0.42)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    // phase shadow from lower right
    const mShadow = ctx.createLinearGradient(mc[0] - mr, mc[1] - mr, mc[0] + mr, mc[1] + mr);
    mShadow.addColorStop(0.42, 'rgba(2,6,23,0)');
    mShadow.addColorStop(1, 'rgba(2,6,23,0.62)');
    ctx.fillStyle = mShadow;
    ctx.fillRect(mc[0] - mr, mc[1] - mr, mr * 2, mr * 2);
    ctx.restore();
    ctx.save();
    ctx.beginPath();
    ctx.arc(mc[0], mc[1], mr, Math.PI * 0.72, Math.PI * 1.62);
    ctx.strokeStyle = 'rgba(255,255,255,0.72)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();

    drawText(ctx, 'EARTH', ec[0], ec[1] + er + 22, {
      size: 14,
      family: FONT.mono,
      weight: 700,
      color: '#E2E8F0',
      alpha: 0.72,
      align: 'center',
      tracking: 3,
    });
    drawText(ctx, 'MOON', mc[0], mc[1] - mr - 34, {
      size: 14,
      family: FONT.mono,
      weight: 700,
      color: '#E2E8F0',
      alpha: 0.72,
      align: 'center',
      tracking: 3,
    });

    // ---- Radio path: station → Moon → station ----
    const mNear: [number, number] = [
      mc[0] + ((ec[0] - mc[0]) / Math.hypot(ec[0] - mc[0], ec[1] - mc[1])) * (mr + 3),
      mc[1] + ((ec[1] - mc[1]) / Math.hypot(ec[0] - mc[0], ec[1] - mc[1])) * (mr + 3),
    ];
    const outP0: [number, number] = [stPt[0] + 4, stPt[1] - 4];
    const outP1: [number, number] = mNear;
    const outC: [number, number] = [(outP0[0] + outP1[0]) / 2 - 30, Math.min(outP0[1], outP1[1]) - 210];
    const inP0: [number, number] = [mNear[0] + 10, mNear[1] + 14];
    const inP1: [number, number] = [stPt[0] + 14, stPt[1] + 12];
    const inC: [number, number] = [(inP0[0] + inP1[0]) / 2 + 10, Math.max(inP0[1], inP1[1]) + 118];

    const quadAt = (a: [number, number], c: [number, number], b: [number, number], t: number): [number, number] => {
      const mt = 1 - t;
      return [mt * mt * a[0] + 2 * mt * t * c[0] + t * t * b[0], mt * mt * a[1] + 2 * mt * t * c[1] + t * t * b[1]];
    };

    const drawBeam = (
      a: [number, number],
      c: [number, number],
      b: [number, number],
      prog: number,
      color: string,
      dashedGuide: boolean,
    ): [number, number] => {
      if (dashedGuide) {
        ctx.save();
        ctx.setLineDash([5, 10]);
        ctx.strokeStyle = 'rgba(203,213,225,0.26)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(a[0], a[1]);
        ctx.quadraticCurveTo(c[0], c[1], b[0], b[1]);
        ctx.stroke();
        ctx.restore();
      }
      if (prog <= 0.002) return a;
      const steps = 54;
      const maxI = Math.max(1, Math.round(steps * prog));
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.shadowColor = color;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      for (let i = 0; i <= maxI; i++) {
        const pt = quadAt(a, c, b, (i / steps) * prog);
        if (i === 0) ctx.moveTo(pt[0], pt[1]);
        else ctx.lineTo(pt[0], pt[1]);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
      // Travelling wavefront arcs behind the packet.
      for (let k = 1; k <= 4; k++) {
        const t = prog - k * 0.085;
        if (t <= 0.02 || t >= 0.99) continue;
        const pt = quadAt(a, c, b, t);
        const pt2 = quadAt(a, c, b, Math.min(1, t + 0.015));
        const ang = Math.atan2(pt2[1] - pt[1], pt2[0] - pt[0]);
        ctx.save();
        ctx.translate(pt[0], pt[1]);
        ctx.rotate(ang);
        ctx.globalAlpha = 0.55 - k * 0.1;
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(-22, 0, 30, -0.72, 0.72);
        ctx.stroke();
        ctx.restore();
      }
      const tip = quadAt(a, c, b, prog);
      // Arrowhead at the leading edge.
      const tipPrev = quadAt(a, c, b, Math.max(0, prog - 0.02));
      const tipAng = Math.atan2(tip[1] - tipPrev[1], tip[0] - tipPrev[0]);
      ctx.save();
      ctx.translate(tip[0], tip[1]);
      ctx.rotate(tipAng);
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(-4, 6);
      ctx.lineTo(-4, -6);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.restore();
      drawGlowDot(ctx, tip[0], tip[1], 5.5, color, 0.95);
      ctx.restore();
      return tip;
    };

    const up = easeInOutCubic(seg(p, 0.08, 0.38));
    const down = easeInOutCubic(seg(p, 0.42, 0.74));
    drawBeam(outP0, outC, outP1, up, '#38BDF8', true);
    drawBeam(inP0, inC, inP1, down, '#FBBF24', true);

    // Reflection flash + ripple rings at the lunar surface.
    const bounce = seg(p, 0.34, 0.48);
    if (bounce > 0) {
      const fade = 1 - Math.max(0, bounce - 0.55) / 0.45;
      ctx.save();
      ctx.globalAlpha = clamp01(fade);
      for (let i = 0; i < 3; i++) {
        const rr = 6 + i * 13 + bounce * 26;
        ctx.beginPath();
        ctx.arc(mNear[0], mNear[1], rr, 0, TAU);
        ctx.strokeStyle = hexToRgba('#FDE68A', 0.65 - i * 0.17);
        ctx.lineWidth = 2.2 - i * 0.4;
        ctx.stroke();
      }
      drawGlow(ctx, mNear[0], mNear[1], 42, '#FDE68A', 0.45 * bounce);
      drawGlowDot(ctx, mNear[0], mNear[1], 6, '#FEF3C7', 1);
      ctx.restore();
      drawPill(ctx, tr(lang, 'scenes.rareProp.bounce'), mNear[0] + 20, mNear[1] + 24, {
        size: 13,
        height: 28,
        paddingX: 11,
        bg: 'rgba(15,23,42,0.72)',
        border: 'rgba(253,230,138,0.55)',
        color: '#FDE68A',
        dotColor: '#F59E0B',
        family: FONT.sans,
        alpha: clamp01(bounce),
      });
    }

    // Path labels.
    const oneWay = formatDistance(384_400, lang);
    const upLbl = quadAt(outP0, outC, outP1, 0.46);
    drawPill(ctx, tr(lang, 'scenes.rareProp.outbound', { distance: oneWay }), upLbl[0], upLbl[1] - 44, {
      size: 13,
      height: 28,
      paddingX: 12,
      align: 'center',
      bg: 'rgba(8,15,38,0.72)',
      border: 'rgba(56,189,248,0.55)',
      color: '#BAE6FD',
      dotColor: '#38BDF8',
      family: FONT.sans,
      alpha: clamp01(up * 1.5),
    });
    const dnLbl = quadAt(inP0, inC, inP1, 0.46);
    drawPill(ctx, tr(lang, 'scenes.rareProp.inbound', { distance: oneWay }), dnLbl[0], dnLbl[1] + 14, {
      size: 13,
      height: 28,
      paddingX: 12,
      align: 'center',
      bg: 'rgba(8,15,38,0.72)',
      border: 'rgba(251,191,36,0.55)',
      color: '#FDE68A',
      dotColor: '#FBBF24',
      family: FONT.sans,
      alpha: clamp01(down * 1.5 + 0.15),
    });
    ctx.restore();

    const rareCalls = rare.calls && rare.calls.length ? rare.calls : [rare.call];
    const dateLong = formatDate(rare.qsoDate, lang, 'long');
    const contactLine =
      rareCalls.length > 1
        ? tr(lang, 'scenes.rareProp.contacts', { calls: rareCalls.join(' · '), date: dateLong })
        : tr(lang, 'scenes.rareProp.contact', {
            call: rareCalls[0],
            country: localizeCountry(rare.country, lang) || tr(lang, 'common.unknownPlace'),
            date: dateLong,
          });
    const contactSize = fitSize(ctx, contactLine, pw - 110, 19, FONT.sans, 500, 12);
    drawText(ctx, contactLine, px + pw / 2, py + ph - 58, {
      size: contactSize,
      family: FONT.sans,
      weight: 500,
      color: C.muted,
      align: 'center',
    });
  } else {
    // Rare contacts list.
    const items = data.rareProps.slice(0, 5);
    items.forEach((item, i) => {
      const a = easeOutCubic(seg(p, 0.14 + i * 0.06, 0.3 + i * 0.06));
      const y = py + 54 + i * 136;
      ctx.save();
      ctx.globalAlpha *= clamp01(a);
      fillRoundRect(ctx, px + 44, y, pw - 88, 112, 24, 'rgba(255,255,255,0.58)');
      strokeRoundRect(ctx, px + 44, y, pw - 88, 112, 24, 'rgba(15,23,42,0.06)', 1);
      pill(ctx, item.kind, px + 70, y + 32, theme, { filled: true, size: 16, height: 44 });
      drawText(ctx, item.modeLabel, px + 220, y + 26, {
        size: 28,
        family: FONT.sans,
        weight: 700,
        color: C.cream,
      });
      const itemCalls = item.calls && item.calls.length ? item.calls : [item.call];
      const itemLine = `${itemCalls.join(' · ')}${localizeCountry(item.country, lang) ? ` · ${localizeCountry(item.country, lang)}` : ''} · ${formatDate(item.qsoDate, lang, 'long')}`;
      const itemSize = fitSize(ctx, itemLine, pw - 380, 17, FONT.sans, 500, 11);
      drawText(ctx, itemLine, px + 220, y + 66, {
        size: itemSize,
        family: FONT.sans,
        weight: 500,
        color: C.muted,
      });
      drawText(ctx, tr(lang, 'scenes.oldFriends.times', { count: formatInt(lang, item.count) }), px + pw - 74, y + 34, {
        size: 30,
        family: FONT.sans,
        weight: 800,
        color: theme.accent,
        align: 'right',
      });
      ctx.restore();
    });
    drawText(ctx, tr(lang, 'scenes.rareProp.count', { count: formatInt(lang, totalRare) }), px + 46, py + ph - 66, {
      size: 19,
      family: FONT.sans,
      weight: 500,
      color: C.muted,
    });
  }
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* 09 · Satellites                                                     */
/* ------------------------------------------------------------------ */

function drawOrbitArt(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  tilt: number,
  p: number,
  color: string,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, TAU);
  ctx.strokeStyle = hexToRgba(color, 0.28);
  ctx.lineWidth = 1.8;
  ctx.setLineDash([5, 10]);
  ctx.stroke();
  ctx.setLineDash([]);
  const angle = p * TAU * 0.82 + 0.6;
  const sx = Math.cos(angle) * rx;
  const sy = Math.sin(angle) * ry;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(-tilt);
  drawGlow(ctx, 0, 0, 44, color, 0.24);
  fillRoundRect(ctx, -15, -11, 30, 22, 6, '#FFFFFF');
  strokeRoundRect(ctx, -15, -11, 30, 22, 6, color, 2);
  fillRoundRect(ctx, -31, -7, 14, 14, 3, hexToRgba(color, 0.85));
  fillRoundRect(ctx, 17, -7, 14, 14, 3, hexToRgba(color, 0.85));
  ctx.restore();
  ctx.restore();
}

function drawSatellitesWide(env: SceneEnv): void {
  const { ctx, p, data, lang, isZh } = env;
  const theme = themeOf(env);
  wideBackdrop(env);
  if (env.backdropOnly) return;
  wideChrome(env);
  kicker(env, tr(lang, 'scenes.satellites.label'));

  const n = data.satellites.length;
  const ne = easeOutCubic(seg(p, 0.04, 0.3));
  const numText = formatInt(lang, countUp(n, p, 0.04, 0.3));
  drawHeroNumber(ctx, numText, M - 6, 190, 176, { fill: gradientFor(ctx, theme, 194, 380) });
  setFont(ctx, 800, 176, FONT.sans);
  const nw = ctx.measureText(formatInt(lang, n)).width;
  const unitLines = tr(lang, 'scenes.satellites.unit').split('\n');
  unitLines.forEach((line, i) => {
    drawText(ctx, line, M + nw + 22, 236 + i * 34, {
      size: 22,
      family: FONT.sans,
      weight: 600,
      color: C.cream,
      alpha: (i === 0 ? 0.86 : 0.55) * ne,
    });
  });

  const titleEnd = wideTitle(env, tr(lang, 'scenes.satellites.title'), M, 396, 730, { base: isZh ? 62 : 54, max: 70 });
  const bodyEnd = wideBody(env, tr(lang, 'scenes.satellites.body', { count: formatInt(lang, n) }), M, titleEnd + 20, 710, {
    alpha: easeOutCubic(seg(p, 0.14, 0.34)),
  });
  const top = data.satellites[0];
  let leftEnd = bodyEnd;
  if (top) {
    leftEnd = wideBody(env, tr(lang, 'scenes.satellites.top', { name: top.name, count: formatInt(lang, top.count) }), M, bodyEnd + 26, 710, {
      alpha: easeOutCubic(seg(p, 0.26, 0.42)),
      color: theme.accent,
      size: isZh ? 23 : 20,
    });
  }
  const satCalls = data.satelliteCalls.slice(0, 3);
  if (satCalls.length) {
    const callsText = satCalls.map((c) => `${c.call} × ${c.count}`).join(' · ');
    wideBody(env, tr(lang, 'scenes.satellites.topCalls', { calls: callsText }), M, leftEnd + 8, 710, {
      alpha: easeOutCubic(seg(p, 0.3, 0.44)),
      size: isZh ? 22 : 20,
    });
  }
  const qa = easeOutCubic(seg(p, 0.34, 0.48));
  ctx.save();
  ctx.globalAlpha *= clamp01(qa);
  pill(ctx, tr(lang, 'scenes.satellites.qsoCount', { count: formatInt(lang, data.satelliteQsoCount) }), M, 850, theme);
  ctx.restore();
  const ge = easeOutCubic(seg(p, 0.38, 0.52));
  if (ge > 0 && (data.satelliteGridCount > 0 || data.satelliteDxccCount > 0)) {
    const parts: string[] = [];
    if (data.satelliteGridCount > 0) {
      parts.push(tr(lang, 'scenes.satellites.grids', { count: formatInt(lang, data.satelliteGridCount) }));
    }
    if (data.satelliteDxccCount > 0) {
      parts.push(tr(lang, 'scenes.satellites.dxcc', { count: formatInt(lang, data.satelliteDxccCount) }));
    }
    drawText(ctx, parts.join('  ·  '), M, 908, {
      size: isZh ? 22 : 19,
      family: isZh ? FONT.sans : FONT.sans,
      weight: 600,
      color: C.cream,
      alpha: 0.72 * ge,
    });
  }

  // Right panel.
  const px = 884;
  const py = 168;
  const pw = 940;
  const ph = 784;
  const pa = easeOutCubic(seg(p, 0.06, 0.3));
  panel(ctx, px, py, pw, ph, { alpha: pa });
  ctx.save();
  ctx.globalAlpha *= clamp01(pa);

  // Orbit art area clipped to top of panel.
  ctx.save();
  ctx.beginPath();
  roundRectPath(ctx, px + 26, py + 26, pw - 52, 322, 24);
  ctx.clip();
  // planet horizon
  const planetG = ctx.createRadialGradient(px + pw / 2 - 120, py + 420, 40, px + pw / 2, py + 480, 360);
  planetG.addColorStop(0, hexToRgba(theme.accent, 0.42));
  planetG.addColorStop(0.6, hexToRgba(theme.accent, 0.2));
  planetG.addColorStop(1, hexToRgba(theme.accent, 0.04));
  ctx.beginPath();
  ctx.arc(px + pw / 2, py + 486, 318, 0, TAU);
  ctx.fillStyle = planetG;
  ctx.fill();
  ctx.strokeStyle = hexToRgba(theme.accent, 0.3);
  ctx.lineWidth = 2;
  ctx.stroke();
  drawOrbitArt(ctx, px + pw / 2, py + 218, 330, 108, -0.28, p, theme.accent);
  drawOrbitArt(ctx, px + pw / 2, py + 236, 250, 76, 0.36, p * 0.9 + 0.15, theme.accent2);
  ctx.restore();

  drawText(ctx, tr(lang, 'scenes.satellites.orbit'), px + 46, py + 370, {
    size: 15,
    family: FONT.mono,
    weight: 600,
    color: C.muted,
    tracking: 2,
  });
  drawText(ctx, tr(lang, 'scenes.satellites.topList'), px + pw - 46, py + 370, {
    size: 15,
    family: FONT.sans,
    weight: 600,
    color: C.muted,
    align: 'right',
  });

  const list = data.satellites.slice(0, 4);
  const maxCount = Math.max(1, ...list.map((s) => s.count));
  list.forEach((sat, i) => {
    const a = easeOutCubic(seg(p, 0.2 + i * 0.06, 0.36 + i * 0.06));
    const y = py + 414 + i * 82;
    ctx.save();
    ctx.globalAlpha *= clamp01(a);
    drawText(ctx, sat.name, px + 46, y, { size: 25, family: FONT.mono, weight: 700, color: C.cream });
    drawText(ctx, formatDate(sat.firstDate, lang, 'monthDay'), px + 46, y + 32, {
      size: 15,
      family: FONT.sans,
      weight: 500,
      color: C.muted,
    });
    barRow(ctx, px + 360, y + 16, 350, sat.count / maxCount, i === 0 ? theme.accent : hexToRgba(theme.accent, 0.5), 'rgba(15,23,42,0.06)', 10);
    drawText(ctx, tr(lang, 'scenes.oldFriends.times', { count: formatInt(lang, sat.count) }), px + pw - 46, y + 4, {
      size: 24,
      family: FONT.sans,
      weight: 700,
      color: i === 0 ? theme.accent : C.cream,
      align: 'right',
    });
    ctx.restore();
  });
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* 10 · Heatmap                                                        */
/* ------------------------------------------------------------------ */

function heatColor(count: number, max: number, accent: string): string {
  if (count <= 0) return 'rgba(15,23,42,0.05)';
  const f = Math.pow(count / max, 0.6);
  return hexToRgba(accent, 0.2 + f * 0.78);
}

function drawHeatmapWide(env: SceneEnv): void {
  const { ctx, p, data, lang, isZh } = env;
  const theme = themeOf(env);
  wideBackdrop(env);
  if (env.backdropOnly) return;
  wideChrome(env);
  kicker(env, tr(lang, 'scenes.heatmap.label'));

  const titleEnd = wideTitle(env, tr(lang, 'scenes.heatmap.title'), M, 190, 740, { base: isZh ? 62 : 54, max: 70 });
  const bodyEnd = wideBody(
    env,
    tr(lang, 'scenes.heatmap.body', { days: formatInt(lang, data.activeDays), count: formatInt(lang, data.totalQso) }),
    M,
    titleEnd + 20,
    710,
    { alpha: easeOutCubic(seg(p, 0.1, 0.28)) },
  );

  const de = easeOutCubic(seg(p, 0.06, 0.3));
  ctx.save();
  ctx.globalAlpha *= clamp01(de);
  drawHeroNumber(ctx, formatInt(lang, countUp(data.activeDays, p, 0.06, 0.3)), M - 4, bodyEnd + 34, 164, {
    fill: gradientFor(ctx, theme, bodyEnd + 34, bodyEnd + 198),
  });
  setFont(ctx, 800, 164, FONT.sans);
  const nw = ctx.measureText(formatInt(lang, data.activeDays)).width;
  drawText(ctx, isZh ? tr(lang, 'scenes.heatmap.unitDays') : 'days', M + nw + 20, bodyEnd + 100, {
    size: isZh ? 42 : 34,
    family: FONT.sans,
    weight: 700,
    color: C.cream,
    alpha: 0.84,
  });
  drawText(ctx, tr(lang, 'scenes.heatmap.activeDay'), M + nw + 24, bodyEnd + 160, {
    size: 18,
    family: FONT.sans,
    weight: 600,
    color: C.muted,
  });
  ctx.restore();

  // Peak day card.
  const pka = easeOutCubic(seg(p, 0.3, 0.46));
  const peakY = Math.min(858, bodyEnd + 240);
  panel(ctx, M, peakY, 716, 106, { alpha: pka, radius: 24, fill: 'rgba(255,255,255,0.68)' });
  ctx.save();
  ctx.globalAlpha *= clamp01(pka);
  drawText(ctx, tr(lang, 'scenes.heatmap.peak'), M + 28, peakY + 20, { size: 16, family: FONT.sans, weight: 600, color: theme.accent });
  drawText(ctx, tr(lang, 'scenes.heatmap.peakValue', { date: formatDate(data.busiestDay.date, lang, 'long'), count: formatInt(lang, data.busiestDay.count) }), M + 28, peakY + 50, {
    size: 24,
    family: FONT.sans,
    weight: 700,
    color: C.cream,
  });
  ctx.restore();

  // Right panel: heatmap grid.
  const px = 884;
  const py = 168;
  const pw = 940;
  const ph = 784;
  const pa = easeOutCubic(seg(p, 0.06, 0.3));
  panel(ctx, px, py, pw, ph, { alpha: pa });
  ctx.save();
  ctx.globalAlpha *= clamp01(pa);

  const hm = data.heatmap;
  const maxCount = Math.max(1, ...hm.cells.map((c) => c.count));
  const half = Math.ceil(hm.weekCount / 2);
  const gridX = px + 72;
  const availW = pw - 144;
  const gap = 5;
  const pitch = Math.min(availW / Math.max(1, half), 26);
  const cell = Math.max(8, pitch - gap);
  const blockH = 7 * pitch;
  const blockGap = 44;
  const gridY = py + 186;

  // Month labels for both halves.
  let lastWeek = -10;
  let lastBlock = -1;
  hm.monthLabels.forEach((ml, i) => {
    const block = ml.week >= half ? 1 : 0;
    const wk = ml.week - block * half;
    const prev = block === lastBlock ? lastWeek : -10;
    if (i > 0 && block === lastBlock && wk - prev < 3) return;
    lastWeek = wk;
    lastBlock = block;
    const y = gridY + block * (blockH + blockGap) - 34;
    drawText(ctx, isZh ? `${ml.month + 1}月` : formatMonthShort(lang, ml.month), gridX + wk * pitch, y, {
      size: 15,
      family: FONT.sans,
      weight: 500,
      color: C.muted,
    });
  });
  // Weekday markers next to the first block.
  const wd = isZh ? ['一', '三', '五', '日'] : ['M', 'W', 'F', 'S'];
  wd.forEach((d, i) => {
    drawText(ctx, d, px + 44, gridY + i * 2 * pitch + 3, { size: 12, family: FONT.sans, weight: 500, color: C.dim });
  });

  hm.cells.forEach((c) => {
    const delay = 0.04 + c.week * 0.004 + c.weekday * 0.006;
    const a = easeOutCubic(seg(p, delay, delay + 0.18));
    const block = c.week >= half ? 1 : 0;
    const wk = c.week - block * half;
    const x = gridX + wk * pitch;
    const y = gridY + block * (blockH + blockGap) + c.weekday * pitch;
    ctx.save();
    ctx.globalAlpha *= clamp01(a);
    if (c.count > 0) {
      if (c.count === data.busiestDay.count) {
        ctx.shadowColor = hexToRgba(theme.accent, 0.55);
        ctx.shadowBlur = 14;
      }
      fillRoundRect(ctx, x, y, cell, cell, 5, heatColor(c.count, maxCount, theme.accent));
    } else {
      fillRoundRect(ctx, x, y, cell, cell, 5, 'rgba(15,23,42,0.045)');
    }
    ctx.restore();
  });

  // Legend under the second block.
  const legendY = gridY + 2 * blockH + blockGap + 36;
  drawText(ctx, tr(lang, 'scenes.heatmap.legendLess'), px + 48, legendY, { size: 15, family: FONT.sans, weight: 500, color: C.muted });
  for (let i = 0; i < 5; i++) {
    fillRoundRect(ctx, px + 98 + i * 26, legendY + 1, 18, 18, 4, i === 0 ? 'rgba(15,23,42,0.05)' : heatColor(i + 1, 5, theme.accent));
  }
  drawText(ctx, tr(lang, 'scenes.heatmap.legendMore'), px + 236, legendY, { size: 15, family: FONT.sans, weight: 500, color: C.muted });
  drawText(ctx, `${hm.startDate} — ${hm.endDate}`, px + pw - 48, legendY, {
    size: 14,
    family: FONT.mono,
    weight: 500,
    color: C.dim,
    align: 'right',
  });

  // Summary divider + peak line
  const sumY = py + 62;
  drawText(ctx, tr(lang, 'scenes.heatmap.peak'), px + 48, sumY, { size: 16, family: FONT.sans, weight: 600, color: C.muted });
  drawText(ctx, `${formatDate(data.busiestDay.date, lang, 'long')} · ${formatInt(lang, data.busiestDay.count)}`, px + 48, sumY + 30, {
    size: 24,
    family: FONT.sans,
    weight: 700,
    color: C.cream,
  });
  drawText(ctx, tr(lang, 'scenes.heatmap.body', { days: formatInt(lang, data.activeDays), count: formatInt(lang, data.totalQso) }), px + pw - 48, sumY + 28, {
    size: 17,
    family: FONT.sans,
    weight: 500,
    color: C.muted,
    align: 'right',
  });
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* 11 · Streak                                                         */
/* ------------------------------------------------------------------ */

function drawStreakWide(env: SceneEnv): void {
  const { ctx, p, data, lang, isZh } = env;
  const theme = themeOf(env);
  wideBackdrop(env);
  if (env.backdropOnly) return;
  wideChrome(env);
  kicker(env, tr(lang, 'scenes.streak.label'));

  const first = formatDate(data.firstQso.qsoDate, lang, 'monthDay');
  const last = formatDate(data.lastQso.qsoDate, lang, 'monthDay');
  const titleEnd = wideTitle(env, tr(lang, 'scenes.streak.title'), M, 190, 740, { base: isZh ? 64 : 56, max: 72 });
  const body = data.longestStreak > 1
    ? tr(lang, 'scenes.streak.body', {
        first,
        last,
        days: formatInt(lang, data.activeDays),
        streak: formatInt(lang, data.longestStreak),
      })
    : tr(lang, 'scenes.streak.bodyNoRun', { first, last, days: formatInt(lang, data.activeDays) });
  const bodyEnd = wideBody(env, body, M, titleEnd + 22, 710, { alpha: easeOutCubic(seg(p, 0.12, 0.32)) });

  // Big streak stat.
  const se = easeOutCubic(seg(p, 0.16, 0.4));
  ctx.save();
  ctx.globalAlpha *= clamp01(se);
  drawHeroNumber(ctx, formatInt(lang, countUp(data.longestStreak, p, 0.16, 0.4)), M - 4, bodyEnd + 34, 172, {
    fill: gradientFor(ctx, theme, bodyEnd + 34, bodyEnd + 206),
  });
  setFont(ctx, 800, 172, FONT.sans);
  const nw = ctx.measureText(formatInt(lang, data.longestStreak)).width;
  drawText(ctx, tr(lang, 'scenes.streak.longest'), M + nw + 22, bodyEnd + 82, {
    size: 22,
    family: FONT.sans,
    weight: 600,
    color: C.muted,
  });
  drawText(ctx, tr(lang, 'scenes.streak.longestValue', { count: formatInt(lang, data.longestStreak) }), M + nw + 22, bodyEnd + 120, {
    size: 28,
    family: FONT.sans,
    weight: 700,
    color: C.cream,
  });
  ctx.restore();

  // Range line.
  const re = easeOutCubic(seg(p, 0.32, 0.48));
  ctx.save();
  ctx.globalAlpha *= clamp01(re);
  fillRoundRect(ctx, M, 866, 716, 2, 1, 'rgba(15,23,42,0.1)');
  drawText(ctx, first, M, 890, { size: 22, family: FONT.sans, weight: 600, color: C.cream });
  drawText(ctx, last, M + 716, 890, { size: 22, family: FONT.sans, weight: 600, color: C.cream, align: 'right' });
  drawText(ctx, tr(lang, 'scenes.streak.unit').split('\n')[0], M + 358, 892, {
    size: 18,
    family: FONT.sans,
    weight: 500,
    color: C.muted,
    align: 'center',
  });
  ctx.restore();

  // Right panel: monthly bars + streak row.
  const px = 884;
  const py = 168;
  const pw = 940;
  const ph = 784;
  const pa = easeOutCubic(seg(p, 0.06, 0.3));
  panel(ctx, px, py, pw, ph, { alpha: pa });
  ctx.save();
  ctx.globalAlpha *= clamp01(pa);

  drawText(ctx, env.isZh ? '每个月的出现' : 'Appearances by month', px + 46, py + 38, {
    size: 20,
    family: FONT.sans,
    weight: 600,
    color: C.muted,
  });
  drawText(ctx, tr(lang, 'scenes.streak.busiest'), px + pw - 46, py + 38, {
    size: 17,
    family: FONT.sans,
    weight: 500,
    color: C.muted,
    align: 'right',
  });
  drawText(ctx, tr(lang, 'scenes.streak.busiestValue', { date: formatDate(data.busiestDay.date, lang, 'long'), count: formatInt(lang, data.busiestDay.count) }), px + pw - 46, py + 66, {
    size: 22,
    family: FONT.sans,
    weight: 700,
    color: C.cream,
    align: 'right',
  });

  const months = data.months;
  const maxM = Math.max(1, ...months);
  const chartX = px + 58;
  const chartW = pw - 116;
  const baseY = py + 592;
  const maxH = 390;
  const slot = chartW / 12;
  const bw = Math.min(42, slot * 0.52);
  [0.25, 0.5, 0.75, 1].forEach((f) => {
    ctx.save();
    ctx.strokeStyle = 'rgba(15,23,42,0.05)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(chartX, baseY - maxH * f);
    ctx.lineTo(chartX + chartW, baseY - maxH * f);
    ctx.stroke();
    ctx.restore();
  });
  months.forEach((v, i) => {
    const a = easeOutCubic(seg(p, 0.14 + i * 0.026, 0.34 + i * 0.026));
    const bh = Math.max(4, (v / maxM) * maxH * a);
    const x = chartX + i * slot + (slot - bw) / 2;
    const isPeak = v === maxM && v > 0;
    fillRoundRect(ctx, x, baseY - bh, bw, bh, bw / 2, isPeak ? theme.accent : hexToRgba(theme.accent, 0.28 + (v / maxM) * 0.32));
    drawText(ctx, formatMonthShort(lang, i), x + bw / 2, baseY + 18, {
      size: 14,
      family: FONT.sans,
      weight: 500,
      color: isPeak ? C.cream : C.muted,
      align: 'center',
    });
  });
  drawText(ctx, tr(lang, 'scenes.streak.firstLast'), px + 48, py + ph - 64, {
    size: 17,
    family: FONT.sans,
    weight: 500,
    color: C.muted,
  });
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* 12 · Resonance (year over year)                                     */
/* ------------------------------------------------------------------ */

function drawResonanceWide(env: SceneEnv): void {
  const { ctx, p, data, lang, isZh } = env;
  const theme = themeOf(env);
  wideBackdrop(env);
  if (env.backdropOnly) return;
  wideChrome(env);
  kicker(env, tr(lang, 'scenes.resonance.label'));

  const y = data.yearOverYear;
  if (!y) return;
  const titleEnd = wideTitle(env, tr(lang, 'scenes.resonance.title'), M, 190, 740, { base: isZh ? 64 : 56, max: 72 });
  const bodyEnd = wideBody(
    env,
    tr(lang, 'scenes.resonance.body', { prevYear: y.prevYear, delta: formatInt(lang, y.delta) }),
    M,
    titleEnd + 22,
    710,
    { alpha: easeOutCubic(seg(p, 0.12, 0.32)) },
  );
  const de = easeOutCubic(seg(p, 0.14, 0.4));
  ctx.save();
  ctx.globalAlpha *= clamp01(de);
  drawHeroNumber(ctx, `+${formatInt(lang, countUp(y.delta, p, 0.14, 0.4))}`, M - 4, bodyEnd + 34, 172, {
    fill: gradientFor(ctx, theme, bodyEnd + 34, bodyEnd + 206),
  });
  ctx.restore();
  const fe = easeOutCubic(seg(p, 0.3, 0.46));
  ctx.save();
  ctx.globalAlpha *= clamp01(fe);
  pill(ctx, tr(lang, 'scenes.resonance.foot', { prev: formatInt(lang, y.prevTotal), curr: formatInt(lang, y.prevTotal + y.delta) }), M, 870, theme, { filled: true });
  ctx.restore();

  // Right panel: two-bar comparison.
  const px = 884;
  const py = 168;
  const pw = 940;
  const ph = 784;
  const pa = easeOutCubic(seg(p, 0.06, 0.3));
  panel(ctx, px, py, pw, ph, { alpha: pa });
  ctx.save();
  ctx.globalAlpha *= clamp01(pa);

  const prev = y.prevTotal;
  const curr = y.prevTotal + y.delta;
  const maxV = Math.max(1, prev, curr);
  const baseY = py + 620;
  const maxH = 420;
  const barW = 190;
  const lx = px + 240;
  const rx = px + pw - 240 - barW;
  // grid
  [0.25, 0.5, 0.75, 1].forEach((f) => {
    ctx.save();
    ctx.strokeStyle = 'rgba(15,23,42,0.05)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px + 70, baseY - maxH * f);
    ctx.lineTo(px + pw - 70, baseY - maxH * f);
    ctx.stroke();
    ctx.restore();
  });
  // prev bar
  const pa1 = easeOutCubic(seg(p, 0.1, 0.38));
  const ph1 = Math.max(6, (prev / maxV) * maxH * pa1);
  fillRoundRect(ctx, lx, baseY - ph1, barW, ph1, 26, hexToRgba(theme.tintB, 0.95));
  strokeRoundRect(ctx, lx, baseY - ph1, barW, ph1, 26, hexToRgba(C.cream, 0.1), 1.2);
  drawText(ctx, formatInt(lang, prev), lx + barW / 2, baseY - ph1 - 58, {
    size: 44,
    family: FONT.sans,
    weight: 800,
    color: C.cream,
    align: 'center',
  });
  drawText(ctx, String(y.prevYear), lx + barW / 2, baseY + 22, {
    size: 20,
    family: FONT.sans,
    weight: 600,
    color: C.muted,
    align: 'center',
  });
  drawText(ctx, tr(lang, 'scenes.resonance.prevLabel'), lx + barW / 2, baseY + 54, {
    size: 16,
    family: FONT.sans,
    weight: 500,
    color: C.dim,
    align: 'center',
  });
  // curr bar
  const pa2 = easeOutCubic(seg(p, 0.18, 0.46));
  const ph2 = Math.max(6, (curr / maxV) * maxH * pa2);
  const cg = ctx.createLinearGradient(0, baseY - ph2, 0, baseY);
  cg.addColorStop(0, theme.accent);
  cg.addColorStop(1, theme.accent2);
  ctx.save();
  ctx.shadowColor = hexToRgba(theme.accent, 0.25);
  ctx.shadowBlur = 34;
  ctx.shadowOffsetY = 14;
  fillRoundRect(ctx, rx, baseY - ph2, barW, ph2, 26, cg);
  ctx.restore();
  drawText(ctx, formatInt(lang, curr), rx + barW / 2, baseY - ph2 - 58, {
    size: 44,
    family: FONT.sans,
    weight: 800,
    color: theme.accent,
    align: 'center',
  });
  drawText(ctx, String(y.prevYear + 1), rx + barW / 2, baseY + 22, {
    size: 20,
    family: FONT.sans,
    weight: 600,
    color: C.cream,
    align: 'center',
  });
  drawText(ctx, tr(lang, 'scenes.resonance.currLabel'), rx + barW / 2, baseY + 54, {
    size: 16,
    family: FONT.sans,
    weight: 500,
    color: C.muted,
    align: 'center',
  });
  // growth label between
  drawText(ctx, tr(lang, 'scenes.resonance.unit').split('\n')[0], px + pw / 2, py + 84, {
    size: 18,
    family: FONT.sans,
    weight: 600,
    color: C.muted,
    align: 'center',
  });
  drawText(ctx, `+${formatInt(lang, y.delta)}`, px + pw / 2, py + 118, {
    size: 30,
    family: FONT.sans,
    weight: 800,
    color: theme.accent,
    align: 'center',
  });
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* 13 · Special moment                                                 */
/* ------------------------------------------------------------------ */

function drawMomentWide(env: SceneEnv): void {
  const { ctx, p, data, lang, isZh } = env;
  const theme = themeOf(env);
  wideBackdrop(env);
  if (env.backdropOnly) return;
  wideChrome(env);
  kicker(env, tr(lang, 'scenes.moment.label'));

  const m = data.specialMoment;
  if (!m) return;
  const titleEnd = wideTitle(env, tr(lang, `scenes.moment.${m.kind}.title`), M, 190, 740, { base: isZh ? 60 : 52, max: 68 });
  const dateLong = formatDate(m.date, lang, 'long');
  const country = localizeCountry(m.country, lang);
  const bodyEnd = wideBody(
    env,
    tr(lang, `scenes.moment.${m.kind}.body`, {
      date: dateLong,
      count: formatInt(lang, m.qsoCount),
      call: m.call,
    }),
    M,
    titleEnd + 22,
    710,
    { alpha: easeOutCubic(seg(p, 0.12, 0.32)) },
  );
  const noteA = easeOutCubic(seg(p, 0.28, 0.44));
  wideBody(
    env,
    tr(lang, `scenes.moment.${m.kind}.note`, {
      call: m.call,
      countryPart: country ? tr(lang, 'scenes.moment.countryPart', { country }) : '',
    }),
    M,
    bodyEnd + 28,
    700,
    { alpha: noteA, color: theme.accent, size: isZh ? 23 : 20 },
  );
  // call pill
  ctx.save();
  ctx.globalAlpha *= clamp01(noteA);
  pill(ctx, `${m.call}${country ? ` · ${country}` : ''}`, M, 862, theme);
  ctx.restore();

  // Right panel: calendar card with big day.
  const px = 884;
  const py = 168;
  const pw = 940;
  const ph = 784;
  const pa = easeOutCubic(seg(p, 0.06, 0.3));
  panel(ctx, px, py, pw, ph, { alpha: pa });
  ctx.save();
  ctx.globalAlpha *= clamp01(pa);

  const [yy, , dd] = m.date.split('-').map(Number);
  const monthLabel = formatDate(m.date, lang, 'month');
  const cx = px + pw / 2;
  // Decorative rings
  ctx.save();
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(cx, py + 380, 200 + i * 58, 0, TAU);
    ctx.strokeStyle = hexToRgba(theme.accent, 0.12 - i * 0.03);
    ctx.lineWidth = i === 0 ? 1.5 : 1;
    ctx.stroke();
  }
  ctx.restore();

  drawText(ctx, `${yy}`, cx, py + 46, { size: 22, family: FONT.mono, weight: 600, color: C.muted, align: 'center', tracking: 2 });
  drawText(ctx, monthLabel.toUpperCase(), cx, py + 82, {
    size: 26,
    family: FONT.sans,
    weight: 700,
    color: theme.accent,
    align: 'center',
    tracking: isZh ? 4 : 2.5,
  });
  const de = easeOutCubic(seg(p, 0.08, 0.34));
  const dayText = String(dd).padStart(2, '0');
  ctx.save();
  ctx.globalAlpha *= clamp01(de);
  ctx.translate(0, (1 - de) * 26);
  drawHeroNumber(ctx, dayText, cx, py + 142, 300, { fill: gradientFor(ctx, theme, py + 142, py + 442), align: 'center' });
  ctx.restore();

  // count badge
  const be = easeOutCubic(seg(p, 0.26, 0.42));
  ctx.save();
  ctx.globalAlpha *= clamp01(be);
  const badge = `${formatInt(lang, m.qsoCount)}  ${tr(lang, 'scenes.moment.timesAt')}`;
  const bw = measureTracked(ctx, badge, 22, 0.8, 700, FONT.sans) + 58;
  drawPill(ctx, badge, cx, py + ph - 126, {
    size: 22,
    height: 54,
    paddingX: 26,
    bg: hexToRgba(theme.accent, 0.12),
    border: hexToRgba(theme.accent, 0.34),
    color: theme.accent,
    dotColor: theme.accent,
    align: 'center',
    family: FONT.sans,
    weight: 700,
  });
  void bw;
  drawText(ctx, `${m.call}${country ? ` · ${country}` : ''}`, cx, py + ph - 54, {
    size: 20,
    family: FONT.sans,
    weight: 500,
    color: C.muted,
    align: 'center',
  });
  ctx.restore();
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* 14 · Awards                                                         */
/* ------------------------------------------------------------------ */

function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: ImageBitmap,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
): void {
  if (!img.width || !img.height) return;
  const scale = Math.max(w / img.width, h / img.height);
  const sw = w / scale;
  const sh = h / scale;
  const sx = (img.width - sw) / 2;
  const sy = (img.height - sh) / 2;
  ctx.save();
  ctx.beginPath();
  roundRectPath(ctx, x, y, w, h, radius);
  ctx.clip();
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  ctx.restore();
}

function drawAwardsWide(env: SceneEnv): void {
  const { ctx, p, data, lang, isZh } = env;
  const theme = themeOf(env);
  wideBackdrop(env);
  if (env.backdropOnly) return;
  wideChrome(env);
  kicker(env, tr(lang, 'scenes.awards.label'));

  const imgs = env.assets.awardImages;
  const titleEnd = wideTitle(env, tr(lang, 'scenes.awards.title'), M, 190, 740, { base: isZh ? 62 : 54, max: 70 });
  const bodyEnd = wideBody(env, tr(lang, 'scenes.awards.body'), M, titleEnd + 22, 710, {
    alpha: easeOutCubic(seg(p, 0.12, 0.32)),
  });
  const countA = easeOutCubic(seg(p, 0.24, 0.42));
  wideBody(env, tr(lang, 'scenes.awards.count', { count: formatInt(lang, imgs.length) }), M, bodyEnd + 26, 710, {
    alpha: countA,
    color: theme.accent,
    size: isZh ? 24 : 21,
  });
  wideBody(env, tr(lang, 'scenes.awards.note'), M, 830, 690, {
    alpha: easeOutCubic(seg(p, 0.34, 0.48)),
    size: isZh ? 22 : 19,
  });
  void data;

  // Right panel: award image cards.
  const px = 884;
  const py = 168;
  const pw = 940;
  const ph = 784;
  const pa = easeOutCubic(seg(p, 0.06, 0.3));
  panel(ctx, px, py, pw, ph, { alpha: pa });
  ctx.save();
  ctx.globalAlpha *= clamp01(pa);
  const shown = imgs;
  const n = shown.length;
  const innerX = px + 40;
  const innerY = py + 40;
  const innerW = pw - 80;
  const innerH = ph - 80;

  if (n === 1) {
    const cw = Math.min(520, innerW);
    const ch = Math.min(660, innerH);
    const cx = px + (pw - cw) / 2;
    const cy = py + (ph - ch) / 2;
    const a = easeOutCubic(seg(p, 0.12, 0.36));
    ctx.save();
    ctx.globalAlpha *= clamp01(a);
    ctx.shadowColor = 'rgba(15,23,42,0.18)';
    ctx.shadowBlur = 36;
    ctx.shadowOffsetY = 16;
    fillRoundRect(ctx, cx, cy, cw, ch, 24, '#FFFFFF');
    ctx.restore();
    drawImageCover(ctx, shown[0].bitmap, cx + 16, cy + 16, cw - 32, ch - 94, 16);
    drawText(ctx, clipText(ctx, shown[0].captionZh || shown[0].name, cw - 44), cx + 22, cy + ch - 58, {
      size: 19,
      family: FONT.sans,
      weight: 600,
      color: C.cream,
      alpha: a,
    });
  } else {
    const cols = n <= 2 ? 2 : n <= 6 ? 3 : Math.min(5, Math.ceil(Math.sqrt(n * 1.25)));
    const rows = Math.ceil(n / cols);
    const gapX = rows > 2 || cols > 3 ? 14 : 22;
    const gapY = rows > 2 ? 14 : 22;
    const cw = (innerW - gapX * (cols - 1)) / cols;
    const ch = (innerH - gapY * (rows - 1)) / rows;
    const showCaption = ch >= 96 && cw >= 120;
    const capH = showCaption ? (rows > 2 || cols > 3 ? 28 : 44) : 0;
    const capSize = rows > 2 || cols > 3 ? 12 : 15;
    const step = Math.min(0.04, 0.26 / n);
    shown.forEach((img, i) => {
      const a = easeOutCubic(seg(p, 0.08 + i * step, 0.24 + i * step));
      const col = i % cols;
      const row = Math.floor(i / cols);
      const cx = innerX + col * (cw + gapX);
      const cy = innerY + row * (ch + gapY);
      ctx.save();
      ctx.globalAlpha *= clamp01(a);
      ctx.translate(0, (1 - a) * 18);
      ctx.shadowColor = 'rgba(15,23,42,0.14)';
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 10;
      fillRoundRect(ctx, cx, cy, cw, ch, 20, '#FFFFFF');
      ctx.restore();
      const pad = cw < 170 ? 8 : 12;
      drawImageCover(ctx, img.bitmap, cx + pad, cy + pad, cw - pad * 2, ch - capH - pad * 2, 14);
      if (showCaption) {
        drawText(ctx, clipText(ctx, img.captionZh || img.name, cw - 36), cx + 18, cy + ch - capH + 4, {
          size: capSize,
          family: FONT.sans,
          weight: 600,
          color: C.cream,
          alpha: 0.88 * a,
        });
      }
    });
  }
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Callsigns & operating grids (wide)                                  */
/* ------------------------------------------------------------------ */

function drawStationWide(env: SceneEnv): void {
  const { ctx, p, data, lang, isZh } = env;
  const theme = themeOf(env);
  wideBackdrop(env);
  if (env.backdropOnly) return;
  wideChrome(env);
  kicker(env, tr(lang, 'scenes.station.label'));

  const gridCount = data.myGrids.length;
  const callCount = data.stationCalls.length;
  const heroTarget = gridCount > 0 ? gridCount : callCount;
  const he = easeOutCubic(seg(p, 0.04, 0.3));
  drawHeroNumber(ctx, formatInt(lang, countUp(heroTarget, p, 0.04, 0.3)), M - 6, 190, 176, {
    fill: gradientFor(ctx, theme, 194, 380),
  });
  setFont(ctx, 800, 176, FONT.sans);
  const nw = ctx.measureText(formatInt(lang, heroTarget)).width;
  const unitLines = tr(lang, gridCount > 0 ? 'scenes.station.unit' : 'scenes.station.unitNoGrid').split('\n');
  unitLines.forEach((line, i) => {
    drawText(ctx, line, M + nw + 22, 236 + i * 34, {
      size: isZh ? 22 : 20,
      family: FONT.sans,
      weight: 600,
      color: C.cream,
      alpha: (i === 0 ? 0.86 : 0.55) * he,
    });
  });

  const titleEnd = wideTitle(env, tr(lang, 'scenes.station.title'), M, 396, 730, {
    base: isZh ? 62 : 54,
    max: 70,
  });
  const body = gridCount > 0
    ? tr(lang, 'scenes.station.body', { calls: formatInt(lang, callCount), grids: formatInt(lang, gridCount) })
    : tr(lang, 'scenes.station.bodyNoGrid', { calls: formatInt(lang, callCount) });
  const bodyEnd = wideBody(env, body, M, titleEnd + 20, 710, {
    alpha: easeOutCubic(seg(p, 0.14, 0.34)),
  });
  const summaryParts: string[] = [];
  summaryParts.push(
    data.workedGridCount > 0
      ? tr(lang, 'scenes.station.worked', { count: formatInt(lang, data.workedGridCount) })
      : tr(lang, 'scenes.station.workedNone'),
  );
  if (data.newDxccCount > 0) {
    summaryParts.push(tr(lang, 'scenes.station.newDxcc', { count: formatInt(lang, data.newDxccCount) }));
  }
  wideBody(env, summaryParts.join('  ·  '), M, bodyEnd + 26, 710, {
    alpha: easeOutCubic(seg(p, 0.26, 0.42)),
    color: theme.accent,
    size: isZh ? 23 : 20,
  });

  // Right panel: callsigns on the left, operating grids on the right.
  const px = 884;
  const py = 168;
  const pw = 940;
  const ph = 784;
  const pa = easeOutCubic(seg(p, 0.06, 0.3));
  panel(ctx, px, py, pw, ph, { alpha: pa });
  ctx.save();
  ctx.globalAlpha *= clamp01(pa);

  const splitX = px + 470;
  ctx.save();
  ctx.strokeStyle = 'rgba(15,23,42,0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(splitX, py + 42);
  ctx.lineTo(splitX, py + ph - 42);
  ctx.stroke();
  ctx.restore();

  drawText(ctx, tr(lang, 'scenes.station.callsTitle'), px + 44, py + 40, {
    size: 19,
    family: FONT.sans,
    weight: 600,
    color: C.muted,
  });
  if (data.stationCalls.length > 5) {
    drawText(ctx, tr(lang, 'scenes.station.more', { count: formatInt(lang, data.stationCalls.length - 5) }), splitX - 26, py + 40, {
      size: 16,
      family: FONT.mono,
      weight: 600,
      color: C.muted,
      align: 'right',
    });
  }
  data.stationCalls.slice(0, 5).forEach((item, i) => {
    const a = easeOutCubic(seg(p, 0.16 + i * 0.045, 0.32 + i * 0.045));
    const y = py + 104 + i * 92;
    ctx.save();
    ctx.globalAlpha *= clamp01(a);
    ctx.translate((1 - a) * 18, 0);
    drawText(ctx, item.call, px + 44, y, { size: 28, family: FONT.mono, weight: 700, color: C.cream });
    if (item.grids.length) {
      drawText(ctx, item.grids.slice(0, 5).join(' · '), px + 44, y + 38, {
        size: 15,
        family: FONT.mono,
        weight: 500,
        color: C.muted,
        alpha: 0.72,
      });
    }
    drawText(ctx, tr(lang, 'scenes.station.times', { count: formatInt(lang, item.count) }), splitX - 26, y + 5, {
      size: 22,
      family: FONT.sans,
      weight: 700,
      color: i === 0 ? theme.accent : C.muted,
      align: 'right',
    });
    if (i < Math.min(4, data.stationCalls.length - 1)) {
      ctx.strokeStyle = 'rgba(15,23,42,0.07)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px + 44, y + 68);
      ctx.lineTo(splitX - 26, y + 68);
      ctx.stroke();
    }
    ctx.restore();
  });

  const gx = splitX + 40;
  drawText(ctx, tr(lang, 'scenes.station.gridsTitle'), gx, py + 40, {
    size: 19,
    family: FONT.sans,
    weight: 600,
    color: C.muted,
  });
  if (data.myGrids.length > 8) {
    drawText(ctx, tr(lang, 'scenes.station.more', { count: formatInt(lang, data.myGrids.length - 8) }), px + pw - 44, py + 40, {
      size: 16,
      family: FONT.mono,
      weight: 600,
      color: C.muted,
      align: 'right',
    });
  }
  data.myGrids.slice(0, 8).forEach((g, i) => {
    const a = easeOutCubic(seg(p, 0.2 + i * 0.035, 0.36 + i * 0.035));
    const y = py + 104 + i * 74;
    ctx.save();
    ctx.globalAlpha *= clamp01(a);
    ctx.translate(0, (1 - a) * 12);
    fillRoundRect(ctx, gx, y + 13, 18, 2.5, 0, hexToRgba(theme.accent, 0.9));
    drawText(ctx, g.grid, gx + 30, y, { size: 26, family: FONT.mono, weight: 700, color: C.cream });
    drawText(ctx, tr(lang, 'scenes.station.times', { count: formatInt(lang, g.count) }), px + pw - 44, y + 4, {
      size: 20,
      family: FONT.sans,
      weight: 600,
      color: C.muted,
      align: 'right',
    });
    ctx.restore();
  });

  // Bottom strip: grid squares worked this year.
  if (data.workedGrids.length) {
    const wgy = py + ph - 206;
    ctx.save();
    ctx.strokeStyle = 'rgba(15,23,42,0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px + 44, wgy);
    ctx.lineTo(px + pw - 44, wgy);
    ctx.stroke();
    ctx.restore();
    drawText(ctx, tr(lang, 'scenes.station.workedTitle'), px + 44, wgy + 20, {
      size: 19,
      family: FONT.sans,
      weight: 600,
      color: C.muted,
    });
    let x2 = px + 44;
    let y2 = wgy + 68;
    const we = easeOutCubic(seg(p, 0.36, 0.54));
    data.workedGrids.slice(0, 14).forEach((w) => {
      setFont(ctx, 700, 22, FONT.mono);
      const gw = ctx.measureText(w.grid).width;
      const cnt = formatInt(lang, w.count);
      setFont(ctx, 500, 14, FONT.mono);
      const cw = ctx.measureText(cnt).width;
      const itemW = gw + 6 + cw + 30;
      if (x2 + itemW > px + pw - 44) {
        x2 = px + 44;
        y2 += 42;
      }
      drawText(ctx, w.grid, x2, y2, { size: 22, family: FONT.mono, weight: 700, color: C.cream, alpha: 0.9 * we });
      drawText(ctx, cnt, x2 + gw + 6, y2 + 8, { size: 14, family: FONT.mono, weight: 600, color: theme.accent, alpha: 0.85 * we });
      x2 += itemW;
    });
  }
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Contests (wide)                                                     */
/* ------------------------------------------------------------------ */

function drawContestsWide(env: SceneEnv): void {
  const { ctx, p, data, lang, isZh } = env;
  const theme = themeOf(env);
  wideBackdrop(env);
  if (env.backdropOnly) return;
  wideChrome(env);
  kicker(env, tr(lang, 'scenes.contests.label'));

  const n = data.contests.length;
  const he = easeOutCubic(seg(p, 0.04, 0.3));
  drawHeroNumber(ctx, formatInt(lang, countUp(n, p, 0.04, 0.3)), M - 6, 190, 176, {
    fill: gradientFor(ctx, theme, 194, 380),
  });
  setFont(ctx, 800, 176, FONT.sans);
  const nw = ctx.measureText(formatInt(lang, n)).width;
  const unitLines = tr(lang, 'scenes.contests.unit').split('\n');
  unitLines.forEach((line, i) => {
    drawText(ctx, line, M + nw + 22, 236 + i * 34, {
      size: isZh ? 22 : 20,
      family: FONT.sans,
      weight: 600,
      color: C.cream,
      alpha: (i === 0 ? 0.86 : 0.55) * he,
    });
  });

  const titleEnd = wideTitle(env, tr(lang, 'scenes.contests.title'), M, 396, 730, {
    base: isZh ? 62 : 54,
    max: 70,
  });
  const bodyEnd = wideBody(
    env,
    tr(lang, 'scenes.contests.body', {
      count: formatInt(lang, n),
      qso: formatInt(lang, data.contestQsoCount),
    }),
    M,
    titleEnd + 20,
    710,
    { alpha: easeOutCubic(seg(p, 0.14, 0.34)) },
  );
  const top = data.contests[0];
  if (top) {
    wideBody(
      env,
      tr(lang, 'scenes.contests.top', { name: contestLabel(top.id, lang), count: formatInt(lang, top.count) }),
      M,
      bodyEnd + 26,
      710,
      {
        alpha: easeOutCubic(seg(p, 0.26, 0.42)),
        color: theme.accent,
        size: isZh ? 23 : 20,
      },
    );
  }
  const qa = easeOutCubic(seg(p, 0.36, 0.5));
  ctx.save();
  ctx.globalAlpha *= clamp01(qa);
  pill(ctx, tr(lang, 'scenes.contests.qsoCount', { count: formatInt(lang, data.contestQsoCount) }), M, 850, theme);
  ctx.restore();

  // Right panel: contest list with dates and bars.
  const px = 884;
  const py = 168;
  const pw = 940;
  const ph = 784;
  const pa = easeOutCubic(seg(p, 0.06, 0.3));
  panel(ctx, px, py, pw, ph, { alpha: pa });
  ctx.save();
  ctx.globalAlpha *= clamp01(pa);
  drawText(ctx, tr(lang, 'scenes.contests.topList'), px + 44, py + 40, {
    size: 19,
    family: FONT.sans,
    weight: 600,
    color: C.muted,
  });
  if (data.contests.length > 6) {
    drawText(ctx, tr(lang, 'scenes.contests.other', { count: formatInt(lang, data.contests.length - 6) }), px + pw - 44, py + 40, {
      size: 16,
      family: FONT.mono,
      weight: 600,
      color: C.muted,
      align: 'right',
    });
  }
  const rows = data.contests.slice(0, 6);
  const maxCount = Math.max(1, ...rows.map((r) => r.count));
  const rowTop = py + 104;
  const rowH = rows.length > 4 ? (ph - 140) / rows.length : 108;
  rows.forEach((c, i) => {
    const a = easeOutCubic(seg(p, 0.16 + i * 0.045, 0.32 + i * 0.045));
    const y = rowTop + i * rowH;
    const label = contestLabel(c.id, lang);
    ctx.save();
    ctx.globalAlpha *= clamp01(a);
    ctx.translate((1 - a) * 20, 0);
    drawText(ctx, String(i + 1).padStart(2, '0'), px + 44, y + 8, {
      size: 16,
      family: FONT.mono,
      weight: 600,
      color: C.dim,
    });
    const labelSize = Math.min(28, fitSize(ctx, label, pw - 250, 28, FONT.sans, 700, 15));
    drawText(ctx, label, px + 92, y, { size: labelSize, family: FONT.sans, weight: 700, color: C.cream });
    const range =
      c.firstDate === c.lastDate
        ? formatDate(c.firstDate, lang, 'monthDay')
        : tr(lang, 'scenes.contests.range', {
            start: formatDate(c.firstDate, lang, 'monthDay'),
            end: formatDate(c.lastDate, lang, 'monthDay'),
          });
    drawText(ctx, range, px + 92, y + labelSize + 8, {
      size: isZh ? 16 : 14,
      family: isZh ? FONT.sans : FONT.mono,
      weight: 500,
      color: C.muted,
      alpha: 0.82,
    });
    drawText(ctx, tr(lang, 'scenes.contests.times', { count: formatInt(lang, c.count) }), px + pw - 44, y + 4, {
      size: 25,
      family: FONT.sans,
      weight: 700,
      color: i === 0 ? theme.accent : C.cream,
      align: 'right',
    });
    barRow(
      ctx,
      px + 440,
      y + 24,
      pw - 440 - 170,
      c.count / maxCount,
      i === 0 ? theme.accent : hexToRgba(theme.accent, 0.5),
      'rgba(15,23,42,0.06)',
      10,
    );
    ctx.restore();
  });
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* 15 · Outro / share card                                             */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/* 15 · Summary card (Mastodon-Wrapped style dashboard)                */
/* ------------------------------------------------------------------ */

interface SummaryTile {
  value: string;
  label: string;
  glyph: string;
  color: string;
}

function drawSummaryDashboard(env: SceneEnv): void {
  const { ctx, p, data, lang, isZh } = env;
  const CW = env.W;
  const CH = env.H;
  const tall = CH > CW * 1.2;
  const theme = themeOf(env);
  wideBackdrop(env);
  if (env.backdropOnly) return;

  const M = tall ? 56 : 96;
  const aw = CW - M * 2;
  const callsign = data.operator || data.stationCall || 'HAM';
  const yearText = data.window.kind === 'year' && data.window.year ? String(data.window.year) : formatPeriod(data.window, lang);
  const ease = (a: number, b: number) => easeOutCubic(seg(p, a, b));

  // ---- Header: callsign and year report (no avatar) ----
  const hIn = ease(0, 0.14);
  const acx = CW / 2;
  ctx.save();
  ctx.globalAlpha *= clamp01(hIn);
  ctx.translate(0, (1 - hIn) * 14);
  drawText(ctx, callsign, acx, tall ? 86 : 40, {
    size: tall ? 64 : 46,
    family: FONT.sans,
    weight: 800,
    color: C.cream,
    align: 'center',
    tracking: -1.5,
  });
  drawText(ctx, `@${callsign} · ${yearText} ${tr(lang, 'scenes.outro.reportLabel')}`, acx, tall ? 170 : 100, {
    size: tall ? 25 : 16,
    family: FONT.mono,
    weight: 700,
    color: '#7C3AED',
    align: 'center',
    tracking: 1.2,
  });
  ctx.restore();

  // ---- Site QR in the top-right corner ----
  if (!env.hideQr) {
    const qrSize = tall ? 142 : 112;
    drawSiteQr(ctx, CW - M - qrSize, tall ? 38 : 18, qrSize, hIn);
  }

  // ---- 15 headline tiles ----
  const tiles: SummaryTile[] = [
    { value: formatInt(lang, data.totalQso), label: tr(lang, 'landing.statQso'), glyph: isZh ? '联' : 'Q', color: '#2563EB' },
    { value: formatInt(lang, data.activeDays), label: tr(lang, 'scenes.heatmap.activeDay'), glyph: isZh ? '日' : 'D', color: '#10B981' },
    { value: formatInt(lang, data.uniqueCalls), label: tr(lang, 'scenes.outro.statFriends'), glyph: isZh ? '友' : 'F', color: '#8B5CF6' },
    { value: formatInt(lang, data.dxccCount), label: tr(lang, 'scenes.outro.statDxcc'), glyph: 'DX', color: '#F97316' },
    { value: formatInt(lang, data.workedGridCount), label: tr(lang, 'scenes.outro.statGrids'), glyph: isZh ? '网' : 'G', color: '#0EA5E9' },
    { value: formatInt(lang, data.bandCount), label: isZh ? '波段' : 'Bands', glyph: isZh ? '波' : 'B', color: '#0EA5E9' },
    { value: formatInt(lang, data.modeCount), label: isZh ? '模式' : 'Modes', glyph: isZh ? '模' : 'M', color: '#EC4899' },
    { value: formatInt(lang, data.contests.length), label: tr(lang, 'scenes.outro.statContests'), glyph: isZh ? '赛' : 'C', color: '#F59E0B' },
    { value: formatInt(lang, data.satelliteGridCount), label: tr(lang, 'scenes.outro.statSatGrids'), glyph: isZh ? '星' : 'S', color: '#8B5CF6' },
    { value: data.bestBand ? data.bestBand.name.toUpperCase() : '—', label: tr(lang, 'scenes.outro.topBand'), glyph: isZh ? '段' : '★', color: '#14B8A6' },
    { value: `${String(data.peakHour).padStart(2, '0')}:00`, label: tr(lang, 'scenes.outro.topHour'), glyph: isZh ? '时' : 'T', color: '#6366F1' },
    { value: `${formatInt(lang, data.longestStreak)}${isZh ? ' 天' : 'd'}`, label: tr(lang, 'scenes.streak.longest'), glyph: isZh ? '续' : 'S', color: '#EF4444' },
    { value: data.farthest ? formatDistance(data.farthest.distanceKm, lang) : '—', label: tr(lang, 'scenes.farthest.label'), glyph: isZh ? '远' : 'R', color: '#0EA5E9' },
    { value: data.topFriend ? data.topFriend.call : '—', label: tr(lang, 'scenes.outro.topFriend'), glyph: isZh ? '遇' : 'H', color: '#D946EF' },
    { value: formatInt(lang, data.newFriends.length), label: tr(lang, 'scenes.newFriends.label'), glyph: isZh ? '新' : 'N', color: '#F59E0B' },
  ];

  const cols = tall ? 3 : 5;
  const gapX = tall ? 12 : 14;
  const gapY = tall ? 12 : 12;
  const tileW = (aw - gapX * (cols - 1)) / cols;
  const tileH = tall ? 106 : 78;
  const tileTop = tall ? 232 : 150;
  const iconSize = tall ? 38 : 32;

  const drawTile = (x: number, y: number, t: SummaryTile, alpha: number) => {
    ctx.save();
    ctx.globalAlpha *= clamp01(alpha);
    fillRoundRect(ctx, x, y, tileW, tileH, 2, 'rgba(255,255,255,0.9)');
    strokeRoundRect(ctx, x, y, tileW, tileH, 2, 'rgba(15,23,42,0.11)', 1);
    fillRoundRect(ctx, x, y, 3, tileH, 0, t.color);
    const ix = x + (tall ? 16 : 14);
    const iy = y + (tileH - iconSize) / 2;
    fillRoundRect(ctx, ix, iy, iconSize, iconSize, 1, hexToRgba(t.color, 0.12));
    drawText(ctx, t.glyph, ix + iconSize / 2, iy + iconSize / 2 - (t.glyph.length > 1 ? (tall ? 8 : 7) : (tall ? 10 : 9)), {
      size: tall ? (t.glyph.length > 1 ? 13 : 17) : (t.glyph.length > 1 ? 11 : 14),
      family: FONT.sans,
      weight: 800,
      color: t.color,
      align: 'center',
    });
    const tx = ix + iconSize + (tall ? 14 : 12);
    const tw = x + tileW - tx - 14;
    drawText(ctx, clipText(ctx, t.label, tw), tx, tall ? y + 16 : y + 12, {
      size: tall ? 15 : 12,
      family: FONT.sans,
      weight: 500,
      color: C.muted,
      alpha: 0.95,
    });
    const vMax = tall ? 34 : 23;
    const vSize = Math.min(vMax, fitSize(ctx, t.value, tw, vMax, FONT.sans, 800, tall ? 16 : 12));
    drawText(ctx, t.value, tx, y + tileH - vSize - (tall ? 18 : 15), {
      size: vSize,
      family: FONT.sans,
      weight: 800,
      color: t.color,
    });
    ctx.restore();
  };
  tiles.forEach((t, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const a = easeOutCubic(seg(p, 0.04 + i * 0.008, 0.15 + i * 0.008));
    drawTile(M + col * (tileW + gapX), tileTop + row * (tileH + gapY), t, a);
  });

  // ---- Chart card geometry ----
  const gap = 14;
  let trendBox: { x: number; y: number; w: number; h: number };
  let hourBox: { x: number; y: number; w: number; h: number };
  let bandBox: { x: number; y: number; w: number; h: number };
  let heatBox: { x: number; y: number; w: number; h: number };
  if (tall) {
    trendBox = { x: M, y: 822, w: aw, h: 224 };
    const wSmall = (aw - gap) / 2;
    hourBox = { x: M, y: 1060, w: wSmall, h: 224 };
    bandBox = { x: M + wSmall + gap, y: 1060, w: wSmall, h: 224 };
    heatBox = { x: M, y: 1298, w: aw, h: 436 };
  } else {
    const w1 = 560;
    const w2 = 548;
    const w3 = aw - w1 - w2 - gap * 2;
    trendBox = { x: M, y: 424, w: w1, h: 236 };
    hourBox = { x: M + w1 + gap, y: 424, w: w2, h: 236 };
    bandBox = { x: M + w1 + w2 + gap * 2, y: 424, w: w3, h: 236 };
    heatBox = { x: M, y: 676, w: aw, h: 288 };
  }

  const drawCard = (box: { x: number; y: number; w: number; h: number }, alpha: number) => {
    panel(ctx, box.x, box.y, box.w, box.h, { alpha, radius: 3, fill: 'rgba(255,255,255,0.88)', border: 'rgba(15,23,42,0.10)' });
  };

  // ---- Line / area chart helper ----
  const drawLineChart = (
    box: { x: number; y: number; w: number; h: number },
    values: number[],
    color: string,
    reveal: number,
    labels: Array<{ i: number; text: string }>,
    highlight?: number,
    opts: { dots?: boolean; annotateTop?: number } = {},
  ) => {
    const padL = 18;
    const padR = 18;
    const padT = 54;
    const padB = 26;
    const x0 = box.x + padL;
    const x1 = box.x + box.w - padR;
    const yTop = box.y + padT;
    const yBot = box.y + box.h - padB;
    const maxV = Math.max(1, ...values);
    const n = values.length;
    const px = (i: number) => x0 + (i / Math.max(1, n - 1)) * (x1 - x0);
    const py = (v: number) => yBot - (v / maxV) * (yBot - yTop);
    // baseline
    ctx.save();
    ctx.strokeStyle = 'rgba(15,23,42,0.06)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x0, yBot);
    ctx.lineTo(x1, yBot);
    ctx.stroke();
    ctx.restore();

    const traceLine = () => {
      ctx.beginPath();
      ctx.moveTo(px(0), py(values[0]));
      for (let i = 1; i < n; i++) {
        const cx = (px(i - 1) + px(i)) / 2;
        ctx.bezierCurveTo(cx, py(values[i - 1]), cx, py(values[i]), px(i), py(values[i]));
      }
    };
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0 - 2, box.y + 38, (x1 - x0 + 4) * clamp01(reveal), box.h - 38);
    ctx.clip();
    // Area fill
    ctx.beginPath();
    ctx.moveTo(px(0), yBot);
    ctx.lineTo(px(0), py(values[0]));
    for (let i = 1; i < n; i++) {
      const cx = (px(i - 1) + px(i)) / 2;
      ctx.bezierCurveTo(cx, py(values[i - 1]), cx, py(values[i]), px(i), py(values[i]));
    }
    ctx.lineTo(px(n - 1), yBot);
    ctx.closePath();
    const area = ctx.createLinearGradient(0, yTop, 0, yBot);
    area.addColorStop(0, hexToRgba(color, 0.3));
    area.addColorStop(1, hexToRgba(color, 0));
    ctx.fillStyle = area;
    ctx.fill();
    // Line
    traceLine();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.stroke();
    if (opts.dots) {
      for (let i = 0; i < n; i++) {
        if (values[i] <= 0) {
          ctx.beginPath();
          ctx.arc(px(i), py(0), 1.3, 0, TAU);
          ctx.fillStyle = 'rgba(15,23,42,0.16)';
          ctx.fill();
          continue;
        }
        const ratio = values[i] / maxV;
        ctx.beginPath();
        ctx.arc(px(i), py(values[i]), 2.4 + ratio * 2.4, 0, TAU);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
    }
    ctx.restore();

    // Peak dot
    if (highlight !== undefined && reveal > 0.5) {
      const hx = px(highlight);
      const hy = py(values[highlight]);
      const a = easeOutCubic(seg(reveal, 0.5, 1));
      ctx.save();
      ctx.globalAlpha *= clamp01(a);
      ctx.setLineDash([3, 5]);
      ctx.strokeStyle = hexToRgba(color, 0.35);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(hx, yBot);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(hx, hy, 6, 0, TAU);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }
    // Every active hour sits on the curve; the busiest ones get labels too.
    if (opts.dots && opts.annotateTop && reveal > 0.55) {
      const ranked = values
        .map((v, i) => ({ v, i }))
        .filter((x) => x.v > 0)
        .sort((a, b) => b.v - a.v || a.i - b.i)
        .slice(0, opts.annotateTop);
      const placed: number[] = [];
      const a = easeOutCubic(seg(reveal, 0.55, 1));
      ranked.forEach(({ v, i }) => {
        const x = px(i);
        if (placed.some((p0) => Math.abs(p0 - x) < 46)) return;
        placed.push(x);
        const y = py(v);
        ctx.save();
        ctx.globalAlpha *= clamp01(a);
        ctx.beginPath();
        ctx.arc(x, y, 5.2, 0, TAU);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.stroke();
        const label = `${String(i).padStart(2, '0')}:00`;
        const lx = Math.max(box.x + 26, Math.min(box.x + box.w - 26, x));
        const ly = y - 17 > yTop - 12 ? y - 17 : y + 9;
        drawText(ctx, label, lx, ly, {
          size: tall ? 13 : 10.5,
          family: FONT.mono,
          weight: 700,
          color,
          align: 'center',
        });
        ctx.restore();
      });
    }
    // X labels
    labels.forEach((l) => {
      drawText(ctx, l.text, px(l.i), yBot + 8, {
        size: tall ? 13 : 11,
        family: FONT.sans,
        weight: 500,
        color: C.muted,
        align: 'center',
      });
    });
  };

  const cardReveal = (i: number) => easeOutCubic(seg(p, 0.12 + i * 0.05, 0.3 + i * 0.05));

  // ---- Trend card ----
  const c1 = cardReveal(0);
  drawCard(trendBox, c1);
  ctx.save();
  ctx.globalAlpha *= clamp01(c1);
  drawText(ctx, tr(lang, 'scenes.outro.trendTitle'), trendBox.x + 20, trendBox.y + 18, {
    size: tall ? 19 : 14.5,
    family: FONT.sans,
    weight: 700,
    color: C.muted,
  });
  drawText(ctx, `${formatInt(lang, data.totalQso)} ${tr(lang, 'common.qso')}`, trendBox.x + trendBox.w - 20, trendBox.y + 16, {
    size: tall ? 21 : 16,
    family: FONT.sans,
    weight: 800,
    color: C.cream,
    align: 'right',
  });
  const monthLabels = data.months.map((_, i) => ({ i, text: isZh ? `${i + 1}月` : formatMonthShort(lang, i) }));
  drawLineChart(
    trendBox,
    data.months,
    theme.accent,
    ease(0.08, 0.34),
    monthLabels,
    data.months.reduce((best, v, i, arr) => (v > arr[best] ? i : best), 0),
    { dots: true },
  );
  ctx.restore();

  // ---- Hours card ----
  const c2 = cardReveal(1);
  drawCard(hourBox, c2);
  ctx.save();
  ctx.globalAlpha *= clamp01(c2);
  drawText(ctx, tr(lang, 'scenes.outro.hourTitle'), hourBox.x + 20, hourBox.y + 18, {
    size: tall ? 19 : 14.5,
    family: FONT.sans,
    weight: 700,
    color: C.muted,
  });
  drawText(ctx, `${String(data.peakHour).padStart(2, '0')}:00 ${tr(lang, 'scenes.outro.peakLabel')}`, hourBox.x + hourBox.w - 20, hourBox.y + 16, {
    size: tall ? 19 : 15,
    family: FONT.sans,
    weight: 800,
    color: '#0891B2',
    align: 'right',
  });
  const hourLabels = [0, 6, 12, 18, 23].map((i) => ({ i, text: String(i).padStart(2, '0') }));
  drawLineChart(hourBox, data.hours, '#0891B2', ease(0.12, 0.38), hourLabels, data.peakHour, { dots: true, annotateTop: 3 });
  ctx.restore();

  // ---- Band mix card ----
  const c3 = cardReveal(2);
  drawCard(bandBox, c3);
  ctx.save();
  ctx.globalAlpha *= clamp01(c3);
  drawText(ctx, tr(lang, 'scenes.outro.bandTitle'), bandBox.x + 20, bandBox.y + 18, {
    size: tall ? 19 : 14.5,
    family: FONT.sans,
    weight: 700,
    color: C.muted,
  });
  const bandsTop = data.bands.slice(0, 4);
  const bandMax = Math.max(1, ...bandsTop.map((b) => b.count));
  const bandTotal = bandsTop.reduce((s, b) => s + b.count, 0) || 1;
  const bandColors = ['#2563EB', '#10B981', '#8B5CF6', '#F97316'];
  const rowsTop = bandBox.y + 52;
  const rowH = Math.min(46, (bandBox.h - 64) / Math.max(1, bandsTop.length));
  bandsTop.forEach((b, i) => {
    const a = easeOutCubic(seg(p, 0.16 + i * 0.04, 0.3 + i * 0.04));
    const y = rowsTop + i * rowH;
    ctx.save();
    ctx.globalAlpha *= clamp01(a);
    const name = b.name.toUpperCase();
    drawText(ctx, name, bandBox.x + 20, y, {
      size: tall ? 18 : 14,
      family: FONT.mono,
      weight: 700,
      color: C.cream,
    });
    const pct = Math.round((b.count / bandTotal) * 100);
    drawText(ctx, `${formatInt(lang, b.count)} (${pct}%)`, bandBox.x + bandBox.w - 20, y - 1, {
      size: tall ? 17 : 13.5,
      family: FONT.sans,
      weight: 700,
      color: C.cream,
      align: 'right',
    });
    barRow(ctx, bandBox.x + 20, y + 24, bandBox.w - 40, (b.count / bandMax) * a, bandColors[i % bandColors.length], 'rgba(15,23,42,0.06)', 8);
    ctx.restore();
  });
  ctx.restore();

  // ---- Calendar heatmap card ----
  const c4 = cardReveal(3);
  drawCard(heatBox, c4);
  ctx.save();
  ctx.globalAlpha *= clamp01(c4);
  drawText(ctx, tr(lang, 'scenes.outro.calendarTitle'), heatBox.x + 22, heatBox.y + 18, {
    size: tall ? 19 : 15,
    family: FONT.sans,
    weight: 700,
    color: C.muted,
  });
  drawText(ctx, `${yearText}`, heatBox.x + heatBox.w - 22, heatBox.y + 16, {
    size: tall ? 21 : 17,
    family: FONT.sans,
    weight: 800,
    color: C.cream,
    align: 'right',
  });
  const hm = data.heatmap;
  const hmMax = Math.max(1, ...hm.cells.map((c) => c.count));
  const blocks = tall ? 2 : 1;
  const half = Math.ceil(hm.weekCount / blocks);
  const hxPad = tall ? 78 : 48;
  const hx0 = heatBox.x + hxPad;
  const availW = heatBox.w - hxPad - (tall ? 44 : 30);
  const pitchX = Math.min(availW / Math.max(1, half), tall ? 34 : 30);
  const cellW = Math.max(8, pitchX - 5);
  const yPitch = tall ? 22 : 25;
  const cellH = tall ? 17 : 20;
  const gridTop = heatBox.y + (tall ? 64 : 64);
  const blockH = 7 * yPitch;
  const blockGap = tall ? 16 : 0;

  // month labels
  let lastBlock = -1;
  let lastWk = -10;
  hm.monthLabels.forEach((ml) => {
    const block = Math.min(blocks - 1, Math.floor(ml.week / half));
    const wk = ml.week - block * half;
    const prev = block === lastBlock ? lastWk : -10;
    if (block === lastBlock && wk - prev < 3) return;
    lastWk = wk;
    lastBlock = block;
    drawText(ctx, isZh ? `${ml.month + 1}月` : formatMonthShort(lang, ml.month), hx0 + wk * pitchX, gridTop + block * (blockH + blockGap) - 20, {
      size: tall ? 14 : 11.5,
      family: FONT.sans,
      weight: 500,
      color: C.muted,
    });
  });
  // weekday labels in the left gutter, right-aligned against the grid
  const wd = isZh ? ['一', '三', '五', '日'] : ['M', 'W', 'F', 'S'];
  wd.forEach((d, i) => {
    drawText(ctx, d, hx0 - 11, gridTop + i * 2 * yPitch + 3, {
      size: tall ? 13 : 11.5,
      family: FONT.sans,
      weight: 500,
      color: C.dim,
      align: 'right',
    });
  });
  hm.cells.forEach((c) => {
    const block = Math.min(blocks - 1, Math.floor(c.week / half));
    const wk = c.week - block * half;
    const delay = 0.06 + c.week * 0.005 + c.weekday * 0.006;
    const a = easeOutCubic(seg(p, delay, delay + 0.16));
    const x = hx0 + wk * pitchX;
    const y = gridTop + block * (blockH + blockGap) + c.weekday * yPitch;
    ctx.save();
    ctx.globalAlpha *= clamp01(a);
    if (c.count > 0) {
      if (c.count === data.busiestDay.count) {
        ctx.shadowColor = hexToRgba(theme.accent, 0.5);
        ctx.shadowBlur = 10;
      }
      fillRoundRect(ctx, x, y, cellW, cellH, 4, heatColor(c.count, hmMax, '#3B82F6'));
    } else {
      fillRoundRect(ctx, x, y, cellW, cellH, 4, 'rgba(15,23,42,0.045)');
    }
    ctx.restore();
  });
  // Legend bottom-right
  const legendY = heatBox.y + heatBox.h - 30;
  const lgW = 14;
  const lgGap = 5;
  const totalLg = lgW * 5 + lgGap * 4;
  const lgX = heatBox.x + heatBox.w - 24 - totalLg - 40;
  drawText(ctx, tr(lang, 'scenes.heatmap.legendLess'), lgX - 26, legendY - 1, {
    size: tall ? 14 : 12,
    family: FONT.sans,
    weight: 500,
    color: C.muted,
    align: 'left',
  });
  for (let i = 0; i < 5; i++) {
    fillRoundRect(ctx, lgX + i * (lgW + lgGap), legendY, lgW, lgW, 3.5, i === 0 ? 'rgba(15,23,42,0.05)' : heatColor(i + 1, 5, '#3B82F6'));
  }
  drawText(ctx, tr(lang, 'scenes.heatmap.legendMore'), lgX + totalLg + 8, legendY - 1, {
    size: tall ? 14 : 12,
    family: FONT.sans,
    weight: 500,
    color: C.muted,
  });
  ctx.restore();

  // ---- Footer ----
  const fIn = ease(0.18, 0.34);
  ctx.save();
  ctx.globalAlpha *= clamp01(fIn);
  const foot = `HAM RADIO WRAPPED · ${yearText} · ${SITE_HOST}`;
  spacedText(ctx, foot, CW / 2, tall ? 1856 : 1024, {
    size: tall ? 12 : 13,
    tracking: 2.2,
    color: C.muted,
    alpha: 0.62,
    family: FONT.mono,
    weight: 500,
    align: 'center',
  });
  ctx.restore();
}

function drawHonorsWide(env: SceneEnv): void {
  const { ctx, p, data, lang, isZh } = env;
  const theme = themeOf(env);
  wideBackdrop(env);
  if (env.backdropOnly) return;
  wideChrome(env);
  kicker(env, tr(lang, 'scenes.honors.label'));

  const h = data.honors;
  const c = h.confirmations;
  const bp = h.bandPoints;
  const zones = h.zones;
  const act = h.activations;
  const hasConf = c.hasData;
  const heroTarget = hasConf ? c.confirmedDxcc : bp.worked;
  const heroStr = formatInt(lang, heroTarget);
  const heroSize = Math.min(176, fitSize(ctx, heroStr, 520, 176, FONT.sans, 800, 110));
  const he = easeOutCubic(seg(p, 0.04, 0.3));
  drawHeroNumber(ctx, formatInt(lang, countUp(heroTarget, p, 0.04, 0.3)), M - 6, 190, heroSize, {
    fill: gradientFor(ctx, theme, 194, 380),
  });
  setFont(ctx, 800, heroSize, FONT.sans);
  const nw = ctx.measureText(heroStr).width;
  const unitLines = tr(lang, hasConf ? 'scenes.honors.unitConfirmedDxcc' : 'scenes.honors.unitBandPoints').split('\n');
  unitLines.forEach((line, i) => {
    drawText(ctx, line, M + nw + 22, 236 + i * 34, {
      size: isZh ? 22 : 20,
      family: FONT.sans,
      weight: 600,
      color: C.cream,
      alpha: (i === 0 ? 0.86 : 0.55) * he,
    });
  });

  const titleEnd = wideTitle(env, tr(lang, 'scenes.honors.title'), M, 396, 730, {
    base: isZh ? 62 : 54,
    max: 70,
  });
  const body = hasConf
    ? tr(lang, 'scenes.honors.bodyWithConf', {
        total: formatInt(lang, c.totalQso),
        confirmed: formatInt(lang, c.confirmedQso),
        lotw: formatInt(lang, c.lotwQso),
        confirmedDxcc: formatInt(lang, c.confirmedDxcc),
      })
    : tr(lang, 'scenes.honors.bodyNoConf');
  let cursorY = wideBody(env, body, M, titleEnd + 18, 710, {
    alpha: easeOutCubic(seg(p, 0.14, 0.34)),
  });

  const lines: string[] = [];
  lines.push(
    `${formatInt(lang, bp.worked)} ${tr(lang, 'scenes.honors.bandPointsLabel')}  ·  ${formatInt(lang, bp.modeWorked)} ${tr(lang, 'scenes.honors.modePointsLabel')}`,
  );
  const cqPart = `${tr(lang, 'scenes.honors.cqZonesLabel')} ${zones.cqZones.length ? `${formatInt(lang, zones.cqZones.length)}/40` : '—'}`;
  const ituPart = `${tr(lang, 'scenes.honors.ituZonesLabel')} ${zones.ituZones.length ? `${formatInt(lang, zones.ituZones.length)}/90` : '—'}`;
  lines.push(`${cqPart}  ·  ${ituPart}`);
  if (act.activationCount > 0) {
    lines.push(
      `${tr(lang, 'scenes.honors.activationsTitle')} ${formatInt(lang, act.activationCount)} ${tr(lang, 'scenes.honors.activationsUnit')}  ·  ${formatInt(lang, act.activationGrids.length)} ${tr(lang, 'scenes.honors.activationGrids')}`,
    );
  } else if (act.workedParks.length || act.activatedParks.length) {
    lines.push(
      tr(lang, 'scenes.honors.parksSub', {
        worked: formatInt(lang, act.workedParks.length),
        activated: formatInt(lang, act.activatedParks.length),
      }),
    );
  }
  if (hasConf) {
    lines.push(
      tr(lang, 'scenes.honors.confirmLine', {
        total: formatInt(lang, c.totalQso),
        confirmed: formatInt(lang, c.confirmedQso),
        lotw: formatInt(lang, c.lotwQso),
        card: formatInt(lang, c.cardQso),
        eqsl: formatInt(lang, c.eqslQso),
      }),
    );
  }
  cursorY += 18;
  lines.slice(0, 4).forEach((line, i) => {
    const a = easeOutCubic(seg(p, 0.24 + i * 0.04, 0.4 + i * 0.04));
    if (cursorY > 900) return;
    const size = isZh ? 21 : 18;
    const fitted = Math.min(size, fitSize(ctx, line, 700, size, FONT.sans, 500, 13));
    drawText(ctx, line, M, cursorY, {
      size: fitted,
      family: FONT.sans,
      weight: 500,
      color: i === 0 ? C.cream : C.muted,
      alpha: (i === 0 ? 0.88 : 0.8) * a,
    });
    cursorY += 38;
  });

  // Right panel: award progress list.
  const px = 884;
  const py = 168;
  const pw = 940;
  const ph = 784;
  const pa = easeOutCubic(seg(p, 0.06, 0.3));
  panel(ctx, px, py, pw, ph, { alpha: pa });
  ctx.save();
  ctx.globalAlpha *= clamp01(pa);
  drawText(ctx, tr(lang, 'scenes.honors.awardsTitle'), px + 44, py + 40, {
    size: 19,
    family: FONT.sans,
    weight: 600,
    color: C.muted,
  });

  const rows = awardRowsOf(h.awards);
  const rowTop = py + 98;
  const rowH = rows.length > 5 ? 98 : rows.length === 5 ? 108 : 116;
  rows.forEach((row, i) => {
    const a = easeOutCubic(seg(p, 0.16 + i * 0.04, 0.32 + i * 0.04));
    const barP = easeOutCubic(seg(p, 0.22 + i * 0.04, 0.5 + i * 0.04));
    const y = rowTop + i * rowH;
    const frac = row.target > 0 ? Math.min(1, row.worked / row.target) : 0;
    ctx.save();
    ctx.globalAlpha *= clamp01(a);
    ctx.translate((1 - a) * 20, 0);
    const label = tr(lang, row.labelKey);
    const labelSize = Math.min(27, fitSize(ctx, label, pw - 310, 27, FONT.sans, 700, 17));
    drawText(ctx, label, px + 44, y, {
      size: labelSize,
      family: FONT.sans,
      weight: 700,
      color: C.cream,
    });
    const valText = `${formatInt(lang, row.worked)}/${formatInt(lang, row.target)}`;
    drawText(ctx, valText, px + pw - 44, y + 1, {
      size: 24,
      family: FONT.sans,
      weight: 800,
      color: i === 0 ? theme.accent : C.cream,
      align: 'right',
    });
    const barY = y + 42;
    barRow(ctx, px + 44, barY, pw - 88, frac * barP, i === 0 ? theme.accent : hexToRgba(theme.accent2, 0.7), 'rgba(15,23,42,0.06)', 8);
    let sub = '';
    if (row.key === 'pota') {
      sub = tr(lang, 'scenes.honors.awardPotaSub', {
        worked: formatInt(lang, row.worked),
        activated: formatInt(lang, row.activated || 0),
      });
    } else if (hasConf) {
      sub = tr(lang, 'scenes.honors.awardConfirmed', {
        confirmed: formatInt(lang, row.confirmed),
        lotw: formatInt(lang, row.lotw),
      });
    }
    if (sub) {
      drawText(ctx, sub, px + 44, barY + 16, {
        size: 16,
        family: FONT.sans,
        weight: 500,
        color: C.muted,
        alpha: 0.9,
      });
    }
    if (i < rows.length - 1) {
      drawHairline(ctx, px + 44, y + rowH - 10, px + pw - 44, y + rowH - 10, 'rgba(15,23,42,0.07)', 1, 0.8);
    }
    ctx.restore();
  });
  ctx.restore();
}

function drawRarePrefixesWide(env: SceneEnv): void {
  const { ctx, p, data, lang, isZh } = env;
  const theme = themeOf(env);
  wideBackdrop(env);
  if (env.backdropOnly) return;
  wideChrome(env);
  kicker(env, tr(lang, 'scenes.rarePrefixes.label'));

  const list = data.rarePrefixes;
  const n = list.length;
  const he = easeOutCubic(seg(p, 0.04, 0.3));
  drawHeroNumber(ctx, formatInt(lang, countUp(n, p, 0.04, 0.3)), M - 6, 190, 176, {
    fill: gradientFor(ctx, theme, 194, 380),
  });
  setFont(ctx, 800, 176, FONT.sans);
  const nw = ctx.measureText(formatInt(lang, n)).width;
  const unitLines = tr(lang, 'scenes.rarePrefixes.unit').split('\n');
  unitLines.forEach((line, i) => {
    drawText(ctx, line, M + nw + 22, 236 + i * 34, {
      size: isZh ? 22 : 20,
      family: FONT.sans,
      weight: 600,
      color: C.cream,
      alpha: (i === 0 ? 0.86 : 0.55) * he,
    });
  });

  const titleEnd = wideTitle(env, tr(lang, 'scenes.rarePrefixes.title'), M, 396, 730, {
    base: isZh ? 62 : 54,
    max: 70,
  });
  const bodyEnd = wideBody(
    env,
    tr(lang, 'scenes.rarePrefixes.body', {
      count: formatInt(lang, n),
      qso: formatInt(lang, data.rarePrefixQsoCount),
    }),
    M,
    titleEnd + 20,
    710,
    { alpha: easeOutCubic(seg(p, 0.14, 0.34)) },
  );
  void bodyEnd;
  const qa = easeOutCubic(seg(p, 0.36, 0.5));
  ctx.save();
  ctx.globalAlpha *= clamp01(qa);
  pill(ctx, tr(lang, 'scenes.rarePrefixes.qsoCount', { count: formatInt(lang, data.rarePrefixQsoCount) }), M, 850, theme);
  ctx.restore();

  // Right panel: rarest prefixes with rarity bars.
  const px = 884;
  const py = 168;
  const pw = 940;
  const ph = 784;
  const pa = easeOutCubic(seg(p, 0.06, 0.3));
  panel(ctx, px, py, pw, ph, { alpha: pa });
  ctx.save();
  ctx.globalAlpha *= clamp01(pa);
  drawText(ctx, tr(lang, 'scenes.rarePrefixes.topList'), px + 44, py + 40, {
    size: 19,
    family: FONT.sans,
    weight: 600,
    color: C.muted,
  });
  const rows = list.slice(0, 6);
  if (list.length > rows.length) {
    drawText(ctx, tr(lang, 'scenes.rarePrefixes.more', { count: formatInt(lang, list.length - rows.length) }), px + pw - 44, py + 40, {
      size: 16,
      family: FONT.mono,
      weight: 600,
      color: C.muted,
      align: 'right',
    });
  }
  const rowTop = py + 104;
  const rowH = rows.length > 4 ? (ph - 140) / rows.length : 108;
  const prefixX = px + 112;
  const barX = px + 148;
  const barW = pw - 148 - 150;
  rows.forEach((r, i) => {
    const a = easeOutCubic(seg(p, 0.16 + i * 0.045, 0.32 + i * 0.045));
    const y = rowTop + i * rowH;
    ctx.save();
    ctx.globalAlpha *= clamp01(a);
    ctx.translate((1 - a) * 20, 0);
    drawText(ctx, `#${String(r.rank).padStart(2, '0')}`, px + 44, y + 8, {
      size: 16,
      family: FONT.mono,
      weight: 700,
      color: i === 0 ? theme.accent : C.dim,
    });
    drawText(ctx, r.prefix, prefixX, y - 2, {
      size: 28,
      family: FONT.mono,
      weight: 700,
      color: C.cream,
    });
    setFont(ctx, 700, 28, FONT.mono);
    const prefixW = ctx.measureText(r.prefix).width;
    const nameX = prefixX + prefixW + 14;
    const name = localizeCountry(r.entityEn, lang) ?? r.entityEn;
    const nameSize = Math.min(isZh ? 20 : 17, fitSize(ctx, name, Math.max(120, px + pw - 44 - nameX - 110), isZh ? 20 : 17, FONT.sans, 600, 13));
    drawText(ctx, name, nameX, y + 1, {
      size: nameSize,
      family: FONT.sans,
      weight: 600,
      color: C.cream,
      alpha: 0.86,
    });
    // Full worked callsigns sit beside the entity name, with the date at the far right.
    const callsText = r.calls.join(' · ');
    const callsMax = Math.max(80, px + pw - 44 - nameX - 84);
    const callsSize = Math.min(isZh ? 19 : 18, fitSize(ctx, callsText, callsMax, isZh ? 19 : 18, FONT.mono, 700, 11));
    drawText(ctx, callsText, nameX, y + 28, {
      size: callsSize,
      family: FONT.mono,
      weight: 700,
      color: C.cream,
      alpha: 0.9,
    });
    drawText(ctx, formatDate(r.qsoDate, lang, 'monthDay'), px + pw - 44, y + 34, {
      size: 13,
      family: FONT.mono,
      weight: 500,
      color: C.muted,
      alpha: 0.78,
      align: 'right',
    });
    drawText(ctx, tr(lang, 'scenes.rarePrefixes.times', { count: formatInt(lang, r.count) }), px + pw - 44, y + 4, {
      size: 22,
      family: FONT.sans,
      weight: 700,
      color: i === 0 ? theme.accent : C.cream,
      align: 'right',
    });
    const frac = Math.max(0.06, (RARE_PREFIX_MAX_RANK - r.rank + 1) / RARE_PREFIX_MAX_RANK);
    barRow(ctx, barX, y + 60, barW, frac, i === 0 ? theme.accent : hexToRgba(theme.accent, 0.5), 'rgba(15,23,42,0.06)', 6);
    ctx.restore();
  });
  ctx.restore();
}

export function drawOutroDashboard(env: SceneEnv): void {
  drawSummaryDashboard(env);
}


/* ------------------------------------------------------------------ */
/* Dispatch                                                            */
/* ------------------------------------------------------------------ */

const WIDE_DRAWERS: Record<SceneId, (env: SceneEnv) => void> = {
  intro: drawIntroWide,
  station: drawStationWide,
  oldFriends: drawOldFriendsWide,
  steadyFriends: drawSteadyFriendsWide,
  reunion: drawReunionWide,
  newFriends: drawNewFriendsWide,
  peakHour: drawPeakHourWide,
  farthest: drawFarthestWide,
  rareProp: drawRarePropWide,
  satellites: drawSatellitesWide,
  contests: drawContestsWide,
  honors: drawHonorsWide,
  rarePrefixes: drawRarePrefixesWide,
  heatmap: drawHeatmapWide,
  streak: drawStreakWide,
  resonance: drawResonanceWide,
  moment: drawMomentWide,
  awards: drawAwardsWide,
  outro: drawOutroDashboard,
};

export function drawLandscapeScene(env: SceneEnv): void {
  const drawer = WIDE_DRAWERS[env.scene.id] ?? drawIntroWide;
  drawer(env);
}
