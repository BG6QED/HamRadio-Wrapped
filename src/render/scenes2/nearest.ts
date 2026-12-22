import { M, drawEyebrow } from './shared';
import { C, FONT, type SceneEnv, clamp01, easeOutCubic, easeOutQuint, seg } from '../core';
import {
  amberGradient,
  drawBackdrop,
  drawChrome,
  drawHeading,
  drawHeroNumber,
  drawParagraph,
  drawText,
  fillRoundRect,
  fitSize,
  setFont,
  strokeRoundRect,
} from '../draw';
import { drawNearestDial } from '../nearestDial';
import { tr } from '../../lib/i18n';
import { localizePlace } from '../../lib/countries';
import { bearingDeg, compassKey, gridToLatLon } from '../../lib/geo';
import { distanceParts, formatDate, formatDistance, formatInt } from '../../lib/format';

/* ------------------------------------------------------------------ */
/* 08 · Nearest neighbour                                              */
/* ------------------------------------------------------------------ */

export function drawNearest(env: SceneEnv): void {
  const { ctx, W, p, data, lang, isZh } = env;
  const n = data.nearest;
  if (!n) return;
  drawBackdrop(env, { seed: 171, beaconX: W * 0.5, beaconY: 0.55, warmAlpha: 0.16, coolAlpha: 0.08, rings: false, grid: true });
  if (env.backdropOnly) return;
  drawEyebrow(env);

  drawHeading(env, tr(lang, 'scenes.nearest.title'), M, 194, W - M * 2, {
    baseSize: isZh ? 84 : 64,
    weight: 800,
    family: isZh ? FONT.serif : FONT.display,
    lineHeightRatio: isZh ? 1.24 : 1.12,
  });

  // Hero distance
  const d = distanceParts(n.distanceKm, lang);
  const he = easeOutQuint(seg(p, 0.08, 0.3));
  ctx.save();
  ctx.globalAlpha = clamp01(0.1 + he);
  ctx.translate(0, (1 - he) * 26);
  drawText(ctx, tr(lang, 'scenes.nearest.distance'), M + 2, 446, {
    size: isZh ? 23 : 18,
    family: isZh ? FONT.serif : FONT.mono,
    weight: 600,
    color: C.muted,
    alpha: 0.9,
  });
  const valueSize = 140;
  const valStr = he > 0.05 ? formatInt(lang, Math.round(d.value * he)) : '0';
  drawHeroNumber(ctx, valStr, M - 4, 472, valueSize, {
    fill: amberGradient(ctx, 472, 472 + valueSize),
  });
  setFont(ctx, 800, valueSize, FONT.display);
  const vw = Math.min(ctx.measureText(formatInt(lang, d.value)).width, W - M * 2 - 140);
  drawText(ctx, d.unit, M + vw + 18, 472 + valueSize * 0.62, {
    size: isZh ? 40 : 30,
    family: isZh ? FONT.serif : FONT.mono,
    weight: 700,
    color: '#F97316',
    alpha: 0.92,
  });
  ctx.restore();

  drawParagraph(ctx, tr(lang, 'scenes.nearest.body', { distance: formatDistance(n.distanceKm, lang) }), M, 644, W - M * 2, {
    size: isZh ? 28 : 23,
    family: isZh ? FONT.serif : FONT.sans,
    weight: 500,
    color: C.muted,
    alpha: 0.9 * easeOutCubic(seg(p, 0.18, 0.36)),
    lineHeight: isZh ? 44 : 36,
    maxLines: 2,
  });

  // Resolve bearing from the Maidenhead locators (falling back to log coords).
  const myGrid = data.myGrid;
  const theirsGrid = n.grid;
  const myPt = gridToLatLon(myGrid) ?? n.myPoint;
  const dxPt = gridToLatLon(theirsGrid) ?? n.dxPoint;
  const sameGrid = Boolean(n.distanceKm < 1 || (myGrid && theirsGrid && myGrid === theirsGrid));
  const bearing = !sameGrid && myPt && dxPt ? bearingDeg(myPt, dxPt) : undefined;
  const dirName = bearing !== undefined ? tr(lang, `scenes.nearest.dirs.${compassKey(bearing)}`) : '';

  drawNearestDial(ctx, {
    cx: W / 2,
    cy: 1044,
    R: 204,
    p,
    isZh,
    bearing,
    sameGrid,
    call: n.call,
    youLabel: tr(lang, 'scenes.nearest.you'),
  });

  // Bottom contact card: who + direction + grid path
  const ce = easeOutQuint(seg(p, 0.42, 0.64));
  if (ce > 0) {
    const cardX = M;
    const cardY = 1358;
    const cardW = W - M * 2;
    const cardH = 234;
    const rightW = 340;
    ctx.save();
    ctx.globalAlpha *= clamp01(ce);
    ctx.translate(0, (1 - ce) * 24);
    fillRoundRect(ctx, cardX, cardY, cardW, cardH, 28, 'rgba(255,255,255,0.84)');
    strokeRoundRect(ctx, cardX, cardY, cardW, cardH, 28, 'rgba(15,23,42,0.09)', 1.2);
    fillRoundRect(ctx, cardX + 30, cardY + 30, 36, 5, 2.5, '#F97316');
    drawText(ctx, tr(lang, 'scenes.nearest.closest'), cardX + 30, cardY + 66, {
      size: isZh ? 21 : 16,
      family: isZh ? FONT.serif : FONT.mono,
      weight: 600,
      color: C.muted,
      alpha: 0.95,
    });
    const leftMaxW = cardW - 60 - rightW - 24;
    const callSize = fitSize(ctx, n.call, leftMaxW, 58, FONT.mono, 700, 32);
    drawText(ctx, n.call, cardX + 30, cardY + 112, {
      size: callSize,
      family: FONT.mono,
      weight: 700,
      color: C.cream,
    });
    const sub = [
      localizePlace(n.country, n.call, lang) || '',
      tr(lang, 'scenes.nearest.bandMode', { band: (n.band || '—').toUpperCase(), mode: (n.mode || '—').toUpperCase() }),
      formatDate(n.qsoDate, lang, 'long'),
    ]
      .filter(Boolean)
      .join('  ·  ');
    const subSize = fitSize(ctx, sub, leftMaxW, isZh ? 21 : 16, isZh ? FONT.serif : FONT.sans, 500, 13);
    drawText(ctx, sub, cardX + 30, cardY + 184, {
      size: subSize,
      family: isZh ? FONT.serif : FONT.sans,
      weight: 500,
      color: C.muted,
      alpha: 0.92,
    });

    // Right column: direction + grid path
    const rx = cardX + cardW - 30;
    drawText(ctx, tr(lang, 'scenes.nearest.direction'), rx, cardY + 58, {
      size: isZh ? 19 : 15,
      family: isZh ? FONT.serif : FONT.mono,
      weight: 600,
      color: C.muted,
      alpha: 0.9,
      align: 'right',
    });
    if (dirName) {
      const dirText = `${dirName} · ${Math.round(bearing!)}°`;
      const dSize = fitSize(ctx, dirText, rightW, 36, FONT.display, 800, 22);
      drawText(ctx, dirText, rx, cardY + 106, {
        size: dSize,
        family: FONT.display,
        weight: 800,
        color: '#F97316',
        align: 'right',
      });
    } else if (sameGrid) {
      const sameText = tr(lang, 'scenes.nearest.sameGrid');
      const sSize = fitSize(ctx, sameText, rightW, 24, isZh ? FONT.serif : FONT.sans, 700, 15);
      drawText(ctx, sameText, rx, cardY + 104, {
        size: sSize,
        family: isZh ? FONT.serif : FONT.sans,
        weight: 700,
        color: '#F97316',
        align: 'right',
      });
    }
    if (myGrid && theirsGrid) {
      const gp = tr(lang, 'scenes.nearest.gridPath', { mine: myGrid, theirs: theirsGrid });
      const gSize = fitSize(ctx, gp, rightW, 22, FONT.mono, 600, 14);
      drawText(ctx, gp, rx, cardY + 170, {
        size: gSize,
        family: FONT.mono,
        weight: 600,
        color: C.muted,
        align: 'right',
        alpha: 0.9,
      });
    }
    ctx.restore();
  }

  drawChrome(env);
}
