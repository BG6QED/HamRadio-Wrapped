import { M, TAU, barRow, countUp, gradientFor, kicker, panel, pill, themeOf, wideBackdrop, wideBody, wideChrome, wideTitle } from './shared';
import { C, FONT, type SceneEnv, clamp01, easeOutCubic, hexToRgba, seg } from '../core';
import { drawGlow, drawHeroNumber, drawText, fillRoundRect, roundRectPath, setFont, strokeRoundRect } from '../draw';
import { tr } from '../../lib/i18n';
import { formatDate, formatInt } from '../../lib/format';

/* ------------------------------------------------------------------ */
/* 09 · Satellites                                                     */
/* ------------------------------------------------------------------ */

export function drawOrbitArt(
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

export function drawSatellitesWide(env: SceneEnv): void {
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
