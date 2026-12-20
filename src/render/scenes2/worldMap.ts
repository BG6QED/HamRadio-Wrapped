import { M, drawEyebrow } from './shared';
import { C, FONT, type SceneEnv, clamp01, easeOutCubic, easeOutQuint, seg } from '../core';
import {
  drawBackdrop,
  drawChrome,
  drawGlowDot,
  drawHeading,
  drawParagraph,
  drawText,
  fillRoundRect,
  fitSize,
  posterThemeFor,
  strokeRoundRect,
} from '../draw';
import { drawWorkedGlobe } from '../globe';
import { tr } from '../../lib/i18n';
import { formatDistance, formatInt } from '../../lib/format';

export function drawWorldMap(env: SceneEnv): void {
  const { ctx, W, p, data, lang, isZh } = env;
  drawBackdrop(env, { seed: 213, beaconX: W * 0.82, beaconY: 0.12, warmAlpha: 0.18, coolAlpha: 0.1, rings: false, grid: true });
  if (env.backdropOnly) return;
  drawEyebrow(env);

  drawHeading(env, tr(lang, 'scenes.worldMap.title'), M, 194, W - M * 2, {
    baseSize: isZh ? 84 : 64,
    weight: 800,
    family: isZh ? FONT.serif : FONT.display,
    lineHeightRatio: isZh ? 1.24 : 1.12,
  });

  const bodyA = easeOutCubic(seg(p, 0.08, 0.24));
  drawParagraph(ctx, tr(lang, 'scenes.worldMap.body', { count: data.mapPoints.length }), M, 430, W - M * 2, {
    size: isZh ? 29 : 24,
    family: isZh ? FONT.serif : FONT.sans,
    weight: 500,
    color: C.muted,
    alpha: 0.9 * bodyA,
    lineHeight: isZh ? 45 : 37,
    maxLines: 3,
  });

  // Legend: orange = worked entity, blue = home grid.
  const legendY = 556;
  const la = easeOutCubic(seg(p, 0.12, 0.28));
  if (la > 0) {
    ctx.save();
    ctx.globalAlpha *= la;
    drawGlowDot(ctx, M + 10, legendY + 13, 6, '#F97316', 0.95);
    const regLabel = tr(lang, 'scenes.worldMap.regions');
    drawText(ctx, regLabel, M + 30, legendY, {
      size: isZh ? 23 : 18,
      family: isZh ? FONT.serif : FONT.sans,
      weight: 600,
      color: C.muted,
    });
    ctx.font = `600 ${isZh ? 23 : 18}px ${isZh ? FONT.serif : FONT.sans}`;
    const rw = ctx.measureText(regLabel).width;
    const x2 = M + 30 + rw + 44;
    drawGlowDot(ctx, x2, legendY + 13, 6, '#2563EB', 0.95);
    drawText(ctx, tr(lang, 'scenes.worldMap.you'), x2 + 20, legendY, {
      size: isZh ? 23 : 18,
      family: isZh ? FONT.serif : FONT.sans,
      weight: 600,
      color: C.muted,
    });
    ctx.restore();
  }

  const theme = posterThemeFor(env.scene.id);
  const ga = easeOutCubic(seg(p, 0.1, 0.3));
  drawWorkedGlobe(env, {
    cx: W / 2,
    cy: 1090,
    R: 326,
    alpha: ga,
    litProgress: seg(p, 0.2, 0.5),
    arcProgress: seg(p, 0.28, 0.84),
    theme,
    youLabelSize: isZh ? 22 : 17,
  });

  // Bottom recap card: places lit / contacts / farthest.
  const ce = easeOutQuint(seg(p, 0.48, 0.7));
  if (ce > 0) {
    const cardX = M;
    const cardY = 1456;
    const cardW = W - M * 2;
    const cardH = 236;
    ctx.save();
    ctx.globalAlpha *= clamp01(ce);
    ctx.translate(0, (1 - ce) * 24);
    fillRoundRect(ctx, cardX, cardY, cardW, cardH, 28, 'rgba(255,255,255,0.82)');
    strokeRoundRect(ctx, cardX, cardY, cardW, cardH, 28, 'rgba(15,23,42,0.09)', 1.2);
    const cols = [
      { label: tr(lang, 'scenes.worldMap.regions'), value: formatInt(lang, data.mapPoints.length), color: '#F97316' },
      { label: tr(lang, 'scenes.worldMap.contacts'), value: formatInt(lang, data.totalQso), color: '#2563EB' },
      {
        label: tr(lang, 'scenes.worldMap.farthest'),
        value: data.farthest ? formatDistance(data.farthest.distanceKm, lang) : '—',
        color: '#7C3AED',
      },
    ];
    const colW = cardW / cols.length;
    cols.forEach((col, i) => {
      const x0 = cardX + i * colW;
      if (i > 0) {
        ctx.save();
        ctx.strokeStyle = 'rgba(15,23,42,0.08)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x0, cardY + 42);
        ctx.lineTo(x0, cardY + cardH - 42);
        ctx.stroke();
        ctx.restore();
      }
      fillRoundRect(ctx, x0 + 30, cardY + 34, 30, 5, 2.5, col.color);
      drawText(ctx, col.label, x0 + 30, cardY + 54, {
        size: isZh ? 22 : 16,
        family: isZh ? FONT.serif : FONT.mono,
        weight: 600,
        color: C.muted,
        alpha: 0.95,
      });
      const vs = fitSize(ctx, col.value, colW - 58, 54, FONT.display, 800, 26);
      drawText(ctx, col.value, x0 + 30, cardY + 100, {
        size: vs,
        family: FONT.display,
        weight: 800,
        color: C.cream,
      });
    });
    ctx.restore();
  }

  drawChrome(env);
}
