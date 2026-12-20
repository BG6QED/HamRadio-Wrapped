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
import { careerDeltaText, careerHighlightYear, drawCareerChart, drawCareerLegend } from '../careerChart';
import { tr } from '../../lib/i18n';
import { formatInt } from '../../lib/format';

export function drawCareer(env: SceneEnv): void {
  const { ctx, W, p, data, lang, isZh } = env;
  const career = data.career;
  drawBackdrop(env, { seed: 263, beaconX: W * 0.84, beaconY: 0.12, warmAlpha: 0.16, coolAlpha: 0.1, rings: false, grid: true });
  if (env.backdropOnly) return;
  drawEyebrow(env);

  drawHeading(env, tr(lang, 'scenes.career.title'), M, 194, W - M * 2, {
    baseSize: isZh ? 84 : 62,
    weight: 800,
    family: isZh ? FONT.serif : FONT.display,
    lineHeightRatio: isZh ? 1.24 : 1.12,
  });

  const bodyA = easeOutCubic(seg(p, 0.08, 0.24));
  drawParagraph(
    ctx,
    tr(lang, 'scenes.career.body', {
      first: career.firstYear ?? '—',
      last: career.lastYear ?? '—',
      years: career.spanYears,
      total: formatInt(lang, career.totalQso),
    }),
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
      maxLines: 2,
    },
  );

  const theme = posterThemeFor(env.scene.id);

  // Chart card.
  const ce = easeOutQuint(seg(p, 0.06, 0.26));
  if (ce > 0) {
    const cardX = M;
    const cardY = 556;
    const cardW = W - M * 2;
    const cardH = 784;
    ctx.save();
    ctx.globalAlpha *= clamp01(ce);
    ctx.translate(0, (1 - ce) * 24);
    fillRoundRect(ctx, cardX, cardY, cardW, cardH, 28, 'rgba(255,255,255,0.82)');
    strokeRoundRect(ctx, cardX, cardY, cardW, cardH, 28, 'rgba(15,23,42,0.09)', 1.2);
    drawCareerLegend(env, { x: cardX + 32, y: cardY + 36, alpha: 1, theme, size: isZh ? 20 : 16 });
    drawCareerChart(env, {
      x: cardX + 18,
      y: cardY + 82,
      w: cardW - 36,
      h: cardH - 118,
      alpha: 1,
      barProgress: seg(p, 0.12, 0.58),
      lineProgress: seg(p, 0.28, 0.72),
      theme,
      highlightYear: careerHighlightYear(env),
    });
    ctx.restore();
  }

  // Bottom stat card: total QSO / cumulative DXCC / best year.
  const se = easeOutQuint(seg(p, 0.32, 0.52));
  if (se > 0) {
    const cardX = M;
    const cardY = 1372;
    const cardW = W - M * 2;
    const cardH = 212;
    ctx.save();
    ctx.globalAlpha *= clamp01(se);
    ctx.translate(0, (1 - se) * 24);
    fillRoundRect(ctx, cardX, cardY, cardW, cardH, 28, 'rgba(255,255,255,0.82)');
    strokeRoundRect(ctx, cardX, cardY, cardW, cardH, 28, 'rgba(15,23,42,0.09)', 1.2);
    const cols = [
      {
        label: tr(lang, 'scenes.career.totalQso'),
        value: formatInt(lang, career.totalQso),
        sub: tr(lang, 'scenes.career.subYears', { n: career.spanYears }),
        color: '#F97316',
      },
      {
        label: tr(lang, 'scenes.career.totalDxcc'),
        value: formatInt(lang, career.totalDxcc),
        sub: tr(lang, 'scenes.career.subAllTime'),
        color: '#2563EB',
      },
      {
        label: tr(lang, 'scenes.career.bestYear'),
        value: career.bestYear ? String(career.bestYear.year) : '—',
        sub: career.bestYear ? tr(lang, 'scenes.career.subQso', { n: formatInt(lang, career.bestYear.qso) }) : '',
        color: '#0D9488',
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
        ctx.moveTo(x0, cardY + 38);
        ctx.lineTo(x0, cardY + cardH - 34);
        ctx.stroke();
        ctx.restore();
      }
      fillRoundRect(ctx, x0 + 30, cardY + 30, 30, 5, 2.5, col.color);
      drawText(ctx, col.label, x0 + 30, cardY + 48, {
        size: isZh ? 22 : 16,
        family: isZh ? FONT.serif : FONT.mono,
        weight: 600,
        color: C.muted,
        alpha: 0.95,
      });
      const vs = fitSize(ctx, col.value, colW - 58, 54, FONT.display, 800, 24);
      drawText(ctx, col.value, x0 + 30, cardY + 86, {
        size: vs,
        family: FONT.display,
        weight: 800,
        color: C.cream,
      });
      if (col.sub) {
        drawText(ctx, col.sub, x0 + 30, cardY + 158, {
          size: isZh ? 19 : 15,
          family: isZh ? FONT.serif : FONT.sans,
          weight: 500,
          color: C.muted,
          alpha: 0.88,
        });
      }
    });
    ctx.restore();
  }

  const delta = careerDeltaText(env);
  if (delta) {
    const da = easeOutCubic(seg(p, 0.5, 0.68));
    if (da > 0) {
      drawParagraph(ctx, delta, M, 1620, W - M * 2, {
        size: isZh ? 23 : 19,
        family: isZh ? FONT.serif : FONT.sans,
        weight: 500,
        color: C.muted,
        alpha: 0.9 * da,
        lineHeight: isZh ? 36 : 29,
        maxLines: 2,
      });
    }
  }

  drawChrome(env);
}
