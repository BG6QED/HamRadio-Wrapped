import { M, TAU, gradientFor, kicker, panel, themeOf, wideBackdrop, wideBody, wideChrome, wideTitle } from './shared';
import { C, FONT, type SceneEnv, clamp01, easeOutCubic, hexToRgba, seg } from '../core';
import { drawGlow, drawGlowDot, drawHeroNumber, drawText, fillRoundRect, fitSize, strokeRoundRect } from '../draw';
import { tr } from '../../lib/i18n';
import { distanceParts, formatDate, formatDistance } from '../../lib/format';

export function drawNearestWide(env: SceneEnv): void {
  const { ctx, p, data, lang, isZh } = env;
  const n = data.nearest;
  if (!n) return;
  const theme = themeOf(env);
  wideBackdrop(env);
  if (env.backdropOnly) return;
  wideChrome(env);
  kicker(env, tr(lang, 'scenes.nearest.label'));

  const titleEnd = wideTitle(env, tr(lang, 'scenes.nearest.title'), M, 190, 600, { base: isZh ? 64 : 56, max: 72 });
  const bodyEnd = wideBody(env, tr(lang, 'scenes.nearest.body', { distance: formatDistance(n.distanceKm, lang) }), M, titleEnd + 24, 590, {
    alpha: easeOutCubic(seg(p, 0.1, 0.28)),
  });
  const d = distanceParts(n.distanceKm, lang);
  const heroY = bodyEnd + 26;
  const de = easeOutCubic(seg(p, 0.14, 0.4));
  ctx.save();
  ctx.globalAlpha *= clamp01(de);
  const shown = Math.round(d.value * easeOutCubic(seg(p, 0.14, 0.4)));
  const numStr = shown.toLocaleString('en-US');
  const heroSize = 164;
  ctx.save();
  ctx.font = `800 ${heroSize}px ${FONT.display}`;
  const numW = Math.min(ctx.measureText(numStr).width, 460);
  ctx.restore();
  drawHeroNumber(ctx, numStr, M - 4, heroY, heroSize, {
    fill: gradientFor(ctx, theme, heroY, heroY + heroSize + 2),
  });
  drawText(ctx, d.unit, M + numW + 12, heroY + heroSize * 0.58, {
    size: isZh ? 34 : 26,
    family: isZh ? FONT.serif : FONT.mono,
    weight: 700,
    color: '#F97316',
    alpha: 0.9,
  });
  ctx.restore();
  drawText(ctx, tr(lang, 'scenes.nearest.distance'), M + 2, heroY + heroSize + 18, {
    size: isZh ? 24 : 20,
    family: isZh ? FONT.serif : FONT.sans,
    weight: 600,
    color: C.muted,
    alpha: 0.9 * easeOutCubic(seg(p, 0.24, 0.42)),
  });

  // Right panel: local radar and closest station.
  const px = 760;
  const py = 156;
  const pw = 1064;
  const ph = 792;
  const pa = easeOutCubic(seg(p, 0.06, 0.28));
  panel(ctx, px, py, pw, ph, { alpha: pa, radius: 28 });
  ctx.save();
  ctx.globalAlpha *= clamp01(pa);

  const cx = px + pw / 2;
  const cy = py + 332;
  const bloom = easeOutCubic(seg(p, 0.18, 0.54));
  drawGlow(ctx, cx, cy, 300, '#F59E0B', 0.12 * bloom);
  for (let i = 0; i < 4; i++) {
    const rr = 82 + i * 68;
    ctx.save();
    ctx.globalAlpha *= 0.4 * bloom * (1 - i * 0.17);
    ctx.strokeStyle = hexToRgba('#F97316', 0.5);
    ctx.lineWidth = i === 0 ? 2.2 : 1.4;
    ctx.setLineDash(i % 2 === 0 ? [] : [5, 11]);
    ctx.beginPath();
    ctx.arc(cx, cy, rr * (0.86 + 0.14 * bloom), 0, TAU);
    ctx.stroke();
    ctx.restore();
  }

  const home: [number, number] = [cx - 46, cy + 28];
  const other: [number, number] = [cx + 58, cy - 32];
  const pe = easeOutCubic(seg(p, 0.3, 0.48));
  if (pe > 0) {
    ctx.save();
    ctx.globalAlpha *= pe;
    ctx.strokeStyle = hexToRgba('#F97316', 0.9);
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.setLineDash([2, 9]);
    ctx.beginPath();
    ctx.moveTo(home[0], home[1]);
    ctx.lineTo(home[0] + (other[0] - home[0]) * pe, home[1] + (other[1] - home[1]) * pe);
    ctx.stroke();
    ctx.restore();
  }
  drawGlowDot(ctx, home[0], home[1], 9, '#2563EB', 0.95);
  drawGlowDot(ctx, home[0], home[1], 22, '#2563EB', 0.18);
  drawText(ctx, tr(lang, 'scenes.nearest.you'), home[0], home[1] + 42, {
    size: isZh ? 20 : 16,
    family: isZh ? FONT.serif : FONT.mono,
    weight: 600,
    color: '#2563EB',
    align: 'center',
  });
  drawGlowDot(ctx, other[0], other[1], 10, '#F97316', 0.95);
  drawGlowDot(ctx, other[0], other[1], 26, '#F97316', 0.22);
  drawText(ctx, n.call, other[0], other[1] - 42, {
    size: fitSize(ctx, n.call, 300, 32, FONT.mono, 700, 18),
    family: FONT.mono,
    weight: 700,
    color: C.cream,
    align: 'center',
  });

  // Info strip along the bottom of the panel.
  const stripX = px + 34;
  const stripY = py + ph - 196;
  const stripW = pw - 68;
  const stripH = 162;
  fillRoundRect(ctx, stripX, stripY, stripW, stripH, 22, 'rgba(255,255,255,0.72)');
  strokeRoundRect(ctx, stripX, stripY, stripW, stripH, 22, 'rgba(15,23,42,0.07)', 1);
  fillRoundRect(ctx, stripX + 26, stripY + 24, 32, 5, 2.5, '#F97316');
  drawText(ctx, tr(lang, 'scenes.nearest.closest'), stripX + 26, stripY + 58, {
    size: isZh ? 19 : 15,
    family: isZh ? FONT.serif : FONT.mono,
    weight: 600,
    color: C.muted,
  });
  drawText(ctx, n.call, stripX + 26, stripY + 118, {
    size: fitSize(ctx, n.call, stripW * 0.42, 52, FONT.mono, 700, 30),
    family: FONT.mono,
    weight: 700,
    color: C.cream,
  });
  const detail = [
    n.country || '',
    tr(lang, 'scenes.nearest.bandMode', { band: n.band || '—', mode: (n.mode || '—').toUpperCase() }),
    formatDate(n.qsoDate, lang, 'long'),
  ]
    .filter(Boolean)
    .join('  ·  ');
  drawText(ctx, detail, stripX + stripW - 26, stripY + 96, {
    size: isZh ? 19 : 16,
    family: isZh ? FONT.serif : FONT.sans,
    weight: 500,
    color: C.muted,
    align: 'right',
    alpha: 0.9,
  });
  drawText(ctx, formatDistance(n.distanceKm, lang), stripX + stripW - 26, stripY + 134, {
    size: isZh ? 28 : 23,
    family: FONT.display,
    weight: 800,
    color: '#F97316',
    align: 'right',
  });

  ctx.restore();
}
