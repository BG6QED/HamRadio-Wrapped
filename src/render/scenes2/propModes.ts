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
  strokeRoundRect,
} from '../draw';
import { drawPropList, propEntries } from '../propRows';
import { tr } from '../../lib/i18n';
import { formatInt } from '../../lib/format';

export function drawPropModes(env: SceneEnv): void {
  const { ctx, W, p, data, lang, isZh } = env;
  drawBackdrop(env, { seed: 291, beaconX: W * 0.84, beaconY: 0.12, warmAlpha: 0.16, coolAlpha: 0.1, rings: false, grid: true });
  if (env.backdropOnly) return;
  drawEyebrow(env);

  drawHeading(env, tr(lang, 'scenes.propModes.title'), M, 194, W - M * 2, {
    baseSize: isZh ? 84 : 62,
    weight: 800,
    family: isZh ? FONT.serif : FONT.display,
    lineHeightRatio: isZh ? 1.24 : 1.12,
  });

  const pct = data.totalQso > 0 ? Math.round((data.propModeQsoCount / data.totalQso) * 100) : 0;
  const bodyA = easeOutCubic(seg(p, 0.08, 0.24));
  drawParagraph(
    ctx,
    tr(lang, 'scenes.propModes.body', { qso: formatInt(lang, data.propModeQsoCount), pct }),
    M,
    424,
    W - M * 2,
    {
      size: isZh ? 29 : 24,
      family: isZh ? FONT.serif : FONT.sans,
      weight: 500,
      color: C.muted,
      alpha: 0.9 * bodyA,
      lineHeight: isZh ? 45 : 37,
      maxLines: 3,
    },
  );

  // Hero: number of distinct propagation modes.
  const he = easeOutQuint(seg(p, 0.12, 0.34));
  if (he > 0) {
    const heroNum = data.propModes.length;
    const heroStr = formatInt(lang, heroNum);
    const heroSize = fitSize(ctx, heroStr, 300, 156, FONT.display, 800, 88);
    ctx.save();
    ctx.globalAlpha *= clamp01(he);
    ctx.translate(0, (1 - he) * 20);
    drawText(ctx, tr(lang, 'scenes.propModes.heroLabel'), M, 604, {
      size: isZh ? 24 : 19,
      family: isZh ? FONT.serif : FONT.mono,
      weight: 600,
      color: C.muted,
      alpha: 0.95,
    });
    drawText(ctx, heroStr, M - 4, 644, {
      size: heroSize,
      family: FONT.display,
      weight: 800,
      color: '#7C3AED',
    });
    ctx.font = `800 ${heroSize}px ${FONT.display}`;
    const hw = Math.min(ctx.measureText(heroStr).width, 280);
    const sub = tr(lang, 'scenes.propModes.heroSub', { qso: formatInt(lang, data.propModeQsoCount), pct });
    const subMaxW = W - M * 2 - hw - 24;
    const subSize = fitSize(ctx, sub, subMaxW, isZh ? 25 : 20, isZh ? FONT.serif : FONT.sans, 600, 14);
    drawText(ctx, sub, M + hw + 18, 644 + heroSize * 0.58, {
      size: subSize,
      family: isZh ? FONT.serif : FONT.sans,
      weight: 600,
      color: '#7C3AED',
      alpha: 0.9,
    });
    ctx.restore();
  }

  // Bar list card.
  const ce = easeOutQuint(seg(p, 0.18, 0.4));
  const entries = propEntries(data);
  const rowH = 100;
  const cardY = 864;
  const cardH = Math.max(460, 56 + entries.length * rowH);
  if (ce > 0) {
    const cardX = M;
    const cardW = W - M * 2;
    ctx.save();
    ctx.globalAlpha *= clamp01(ce);
    ctx.translate(0, (1 - ce) * 24);
    fillRoundRect(ctx, cardX, cardY, cardW, cardH, 28, 'rgba(255,255,255,0.82)');
    strokeRoundRect(ctx, cardX, cardY, cardW, cardH, 28, 'rgba(15,23,42,0.09)', 1.2);
    drawPropList(env, {
      x: cardX + 28,
      y: cardY + 28,
      w: cardW - 56,
      h: cardH - 56,
      alpha: 1,
      reveal: seg(p, 0.24, 0.76),
      maxRowH: 110,
      tokenW: isZh ? 200 : 186,
    });
    ctx.restore();
  }

  const ne = easeOutCubic(seg(p, 0.5, 0.68));
  if (ne > 0) {
    const msk = data.propModeUnsetMsk144 > 0;
    const noteText = msk
      ? tr(lang, 'scenes.propModes.noteMsk144', { count: formatInt(lang, data.propModeUnsetMsk144) })
      : tr(lang, 'scenes.propModes.note');
    drawText(ctx, noteText, M, cardY + cardH + 28, {
      size: fitSize(ctx, noteText, W - M * 2, isZh ? 20 : 16, isZh ? FONT.serif : FONT.mono, 500, 13),
      family: isZh ? FONT.serif : FONT.mono,
      weight: 500,
      color: C.muted,
      alpha: 0.88 * ne,
    });
  }

  drawChrome(env);
}
