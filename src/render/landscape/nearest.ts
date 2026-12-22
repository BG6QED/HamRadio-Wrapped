import { M, gradientFor, kicker, panel, themeOf, wideBackdrop, wideBody, wideChrome, wideTitle } from './shared';
import { C, FONT, type SceneEnv, clamp01, easeOutCubic, seg } from '../core';
import { drawHeroNumber, drawText, fitSize, setFont } from '../draw';
import { drawNearestDial } from '../nearestDial';
import { tr } from '../../lib/i18n';
import { localizePlace } from '../../lib/countries';
import { bearingDeg, compassKey, gridToLatLon } from '../../lib/geo';
import { distanceParts, formatDate, formatDistance, formatInt } from '../../lib/format';

/* ------------------------------------------------------------------ */
/* 08 · Nearest neighbour (landscape)                                  */
/* ------------------------------------------------------------------ */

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

  // Hero distance
  const d = distanceParts(n.distanceKm, lang);
  const heroY = bodyEnd + 26;
  const heroSize = 164;
  const de = easeOutCubic(seg(p, 0.14, 0.4));
  ctx.save();
  ctx.globalAlpha *= clamp01(de);
  const shown = Math.round(d.value * de);
  const numStr = formatInt(lang, shown);
  drawHeroNumber(ctx, numStr, M - 4, heroY, heroSize, {
    fill: gradientFor(ctx, theme, heroY, heroY + heroSize + 2),
  });
  setFont(ctx, 800, heroSize, FONT.display);
  const numW = Math.min(ctx.measureText(formatInt(lang, d.value)).width, 460);
  drawText(ctx, d.unit, M + numW + 14, heroY + heroSize * 0.6, {
    size: isZh ? 36 : 28,
    family: isZh ? FONT.serif : FONT.mono,
    weight: 700,
    color: '#F97316',
    alpha: 0.92,
  });
  ctx.restore();
  drawText(ctx, tr(lang, 'scenes.nearest.distance'), M + 2, heroY + heroSize + 18, {
    size: isZh ? 23 : 19,
    family: isZh ? FONT.serif : FONT.sans,
    weight: 600,
    color: C.muted,
    alpha: 0.9 * easeOutCubic(seg(p, 0.24, 0.42)),
  });

  // Bearing from locators (fall back to log coordinates)
  const myGrid = data.myGrid;
  const theirsGrid = n.grid;
  const myPt = gridToLatLon(myGrid) ?? n.myPoint;
  const dxPt = gridToLatLon(theirsGrid) ?? n.dxPoint;
  const sameGrid = Boolean(n.distanceKm < 1 || (myGrid && theirsGrid && myGrid === theirsGrid));
  const bearing = !sameGrid && myPt && dxPt ? bearingDeg(myPt, dxPt) : undefined;
  const dirName = bearing !== undefined ? tr(lang, `scenes.nearest.dirs.${compassKey(bearing)}`) : undefined;

  // Right panel: compass dial + contact summary
  const px = 760;
  const py = 156;
  const pw = 1064;
  const ph = 792;
  const pa = easeOutCubic(seg(p, 0.06, 0.28));
  panel(ctx, px, py, pw, ph, { alpha: pa, radius: 28 });
  ctx.save();
  ctx.globalAlpha *= clamp01(pa);

  drawNearestDial(ctx, {
    cx: px + 304,
    cy: py + ph / 2 - 4,
    R: 198,
    p,
    isZh,
    bearing,
    sameGrid,
    call: n.call,
    showCall: false,
    youLabel: tr(lang, 'scenes.nearest.you'),
  });

  // Right column
  const x0 = px + 570;
  const cw = px + pw - 46 - x0;
  const rx = x0 + cw;
  const a = easeOutCubic(seg(p, 0.2, 0.48));
  ctx.save();
  ctx.globalAlpha *= clamp01(a);

  drawText(ctx, tr(lang, 'scenes.nearest.closest'), x0, py + 196, {
    size: isZh ? 19 : 15,
    family: isZh ? FONT.serif : FONT.mono,
    weight: 600,
    color: C.muted,
    alpha: 0.95,
  });
  const callSize = fitSize(ctx, n.call, cw, 70, FONT.mono, 700, 38);
  drawText(ctx, n.call, x0 - 2, py + 252, {
    size: callSize,
    family: FONT.mono,
    weight: 700,
    color: C.cream,
  });
  const country = localizePlace(n.country, n.call, lang);
  if (country) {
    drawText(ctx, country, x0, py + 338, {
      size: isZh ? 26 : 22,
      family: isZh ? FONT.serif : FONT.sans,
      weight: 600,
      color: C.cream,
      alpha: 0.78,
    });
  }
  const detail = [
    tr(lang, 'scenes.nearest.bandMode', { band: (n.band || '—').toUpperCase(), mode: (n.mode || '—').toUpperCase() }),
    formatDate(n.qsoDate, lang, 'long'),
  ]
    .filter(Boolean)
    .join('  ·  ');
  drawText(ctx, detail, x0, py + 382, {
    size: isZh ? 19 : 16,
    family: isZh ? FONT.serif : FONT.sans,
    weight: 500,
    color: C.muted,
    alpha: 0.92,
  });

  // Divider
  ctx.save();
  ctx.strokeStyle = 'rgba(15,23,42,0.10)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x0, py + 424);
  ctx.lineTo(rx, py + 424);
  ctx.stroke();
  ctx.restore();

  drawText(ctx, tr(lang, 'scenes.nearest.direction'), x0, py + 452, {
    size: isZh ? 19 : 15,
    family: isZh ? FONT.serif : FONT.mono,
    weight: 600,
    color: C.muted,
    alpha: 0.95,
  });
  if (dirName) {
    const dirText = `${dirName} · ${Math.round(bearing!)}°`;
    const dSize = fitSize(ctx, dirText, cw, 56, FONT.display, 800, 30);
    drawText(ctx, dirText, x0 - 2, py + 492, {
      size: dSize,
      family: FONT.display,
      weight: 800,
      color: '#F97316',
    });
  } else if (sameGrid) {
    const sameText = tr(lang, 'scenes.nearest.sameGrid');
    const sSize = fitSize(ctx, sameText, cw, 30, isZh ? FONT.serif : FONT.sans, 700, 18);
    drawText(ctx, sameText, x0, py + 490, {
      size: sSize,
      family: isZh ? FONT.serif : FONT.sans,
      weight: 700,
      color: '#F97316',
    });
  } else {
    drawText(ctx, '—', x0, py + 492, {
      size: 44,
      family: FONT.display,
      weight: 800,
      color: '#F97316',
    });
  }
  if (myGrid && theirsGrid) {
    const gp = tr(lang, 'scenes.nearest.gridPath', { mine: myGrid, theirs: theirsGrid });
    const gSize = fitSize(ctx, gp, cw, 24, FONT.mono, 600, 15);
    drawText(ctx, gp, x0, py + 574, {
      size: gSize,
      family: FONT.mono,
      weight: 600,
      color: C.muted,
      alpha: 0.9,
    });
  }
  ctx.restore();

  ctx.restore();
}
