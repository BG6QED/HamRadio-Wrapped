import { M, drawEyebrow } from './shared';
import { C, FONT, type SceneEnv, clamp01, easeOutCubic, easeOutQuint, seg } from '../core';
import {
  drawBackdrop,
  drawChrome,
  drawHeading,
  drawParagraph,
  drawText,
  fillRoundRect,
  fitSize,
  posterThemeFor,
  strokeRoundRect,
} from '../draw';
import { drawTasteMatrix, tasteCopy } from '../tasteMatrix';
import { tr } from '../../lib/i18n';

export function drawTaste(env: SceneEnv): void {
  const { ctx, W, p, data, lang, isZh } = env;
  drawBackdrop(env, { seed: 241, beaconX: W * 0.86, beaconY: 0.1, warmAlpha: 0.2, coolAlpha: 0.1, rings: false, grid: true });
  if (env.backdropOnly) return;
  drawEyebrow(env);

  drawHeading(env, tr(lang, 'scenes.taste.title'), M, 194, W - M * 2, {
    baseSize: isZh ? 84 : 62,
    weight: 800,
    family: isZh ? FONT.serif : FONT.display,
    lineHeightRatio: isZh ? 1.24 : 1.12,
  });

  const bodyA = easeOutCubic(seg(p, 0.08, 0.24));
  drawParagraph(ctx, tr(lang, 'scenes.taste.body'), M, 424, W - M * 2, {
    size: isZh ? 29 : 24,
    family: isZh ? FONT.serif : FONT.sans,
    weight: 500,
    color: C.muted,
    alpha: 0.9 * bodyA,
    lineHeight: isZh ? 45 : 37,
    maxLines: 2,
  });

  // Trait banner: the auto-assigned palate title.
  const copy = tasteCopy(env);
  const be = easeOutQuint(seg(p, 0.1, 0.3));
  if (be > 0) {
    const bx = M;
    const by = 538;
    const bw = W - M * 2;
    const bh = 196;
    ctx.save();
    ctx.globalAlpha *= clamp01(be);
    ctx.translate(0, (1 - be) * 22);
    fillRoundRect(ctx, bx, by, bw, bh, 28, 'rgba(255,255,255,0.82)');
    strokeRoundRect(ctx, bx, by, bw, bh, 28, 'rgba(15,23,42,0.09)', 1.2);
    fillRoundRect(ctx, bx + 32, by + 28, 34, 5, 2.5, '#F97316');
    drawText(ctx, tr(lang, 'scenes.taste.traitLabel'), bx + 32, by + 44, {
      size: isZh ? 21 : 17,
      family: isZh ? FONT.serif : FONT.mono,
      weight: 600,
      color: C.muted,
      alpha: 0.95,
    });
    const nameSize = fitSize(ctx, copy.name, bw - 72, isZh ? 68 : 54, isZh ? FONT.serif : FONT.display, 800, 38);
    drawText(ctx, copy.name, bx + 32, by + 70, {
      size: nameSize,
      family: isZh ? FONT.serif : FONT.display,
      weight: 800,
      color: C.cream,
    });
    drawText(ctx, copy.sub, bx + 32, by + 70 + nameSize + 10, {
      size: isZh ? 24 : 20,
      family: isZh ? FONT.serif : FONT.sans,
      weight: 500,
      color: C.muted,
      alpha: 0.92,
    });
    ctx.restore();
  }

  // Band x mode heat table.
  const ta = easeOutCubic(seg(p, 0.14, 0.32));
  const reveal = seg(p, 0.16, 0.72);
  const theme = posterThemeFor(env.scene.id);
  const tableY = 776;
  const tableH = 860;
  const tableBottom = drawTasteMatrix(env, {
    x: M,
    y: tableY,
    w: W - M * 2,
    h: tableH,
    alpha: ta,
    reveal,
    labelW: 132,
    headerH: 66,
    rowGap: 10,
    colGap: 10,
    maxRowH: 118,
    theme,
  });

  if (tableBottom > 0) {
    const ne = easeOutCubic(seg(p, 0.5, 0.68));
    if (ne > 0) {
      ctx.save();
      ctx.globalAlpha *= ne;
      drawText(ctx, tr(lang, 'scenes.taste.matrixNote'), M, tableBottom + 26, {
        size: isZh ? 20 : 16,
        family: isZh ? FONT.serif : FONT.mono,
        weight: 500,
        color: C.muted,
        alpha: 0.88,
      });
      const m = data.bandMode;
      if (m.topBand && m.topMode) {
        drawText(ctx, tr(lang, 'scenes.taste.topPair', { band: m.topBand, mode: m.topMode }), W - M, tableBottom + 26, {
          size: isZh ? 20 : 16,
          family: isZh ? FONT.serif : FONT.mono,
          weight: 500,
          color: C.muted,
          alpha: 0.88,
          align: 'right',
        });
      }
      ctx.restore();
    }
  }

  drawChrome(env);
}
