import { M, countUp, drawEyebrow } from './shared';
import { C, FONT, type SceneEnv, easeOutCubic, hexToRgba, seg } from '../core';
import { amberGradient, drawBackdrop, drawChrome, drawGlow, drawHairline, drawHeading, drawHeroNumber, drawParagraph, drawPill, drawText, fillRoundRect, setFont, spacedText, strokeRoundRect } from '../draw';
import { tr } from '../../lib/i18n';
import { formatInt, formatMonthName, formatMonthShort } from '../../lib/format';

/* ------------------------------------------------------------------ */
/* 9 · Heatmap                                                         */
/* ------------------------------------------------------------------ */

export function heatColor(count: number, max: number): string {
  if (count <= 0) return 'rgba(15,23,42,0.055)';
  const ratio = Math.pow(count / max, 0.55);
  const level = 1 + Math.min(3, Math.floor(ratio * 3.2));
  return ['', '#1D4ED8', '#93C5FD', '#60A5FA', '#60A5FA'][level] || '#60A5FA';
}

export function drawHeatmapScene(env: SceneEnv): void {
  const { ctx, W, H, p, data, lang, isZh } = env;
  drawBackdrop(env, { seed: 101, beaconX: W * 0.25, beaconY: H * 0.5, warmAlpha: 0.13, coolAlpha: 0.05, rings: false, grid: true });
  if (env.backdropOnly) return;
  drawEyebrow(env);

  drawHeading(env, tr(lang, 'scenes.heatmap.title'), M, 200, W - M * 2, {
    baseSize: isZh ? 86 : 68,
    weight: 800,
    family: isZh ? FONT.serif : FONT.display,
    lineHeightRatio: isZh ? 1.24 : 1.1,
  });

  drawParagraph(ctx, tr(lang, 'scenes.heatmap.body', { days: formatInt(lang, data.activeDays), count: formatInt(lang, data.totalQso) }), M, 454, 880, {
    size: isZh ? 34 : 29,
    weight: 500,
    family: FONT.serif,
    color: C.cream,
    alpha: 0.84 * easeOutCubic(seg(p, 0.1, 0.28)),
    lineHeight: isZh ? 52 : 43,
  });

  // Hero: active days
  const days = countUp(data.activeDays, p, 0.06, 0.3);
  drawHeroNumber(ctx, formatInt(lang, days), M - 4, 576, 196, { fill: amberGradient(ctx, 580, 760) });
  setFont(ctx, 800, 196, FONT.display);
  const numW = ctx.measureText(formatInt(lang, data.activeDays)).width;
  drawText(ctx, isZh ? tr(lang, 'scenes.heatmap.unitDays') : 'days', M + numW + 24, 606, {
    size: isZh ? 50 : 42,
    family: isZh ? FONT.serif : FONT.display,
    weight: 700,
    color: C.cream,
    alpha: 0.92 * easeOutCubic(seg(p, 0.1, 0.3)),
  });
  spacedText(ctx, tr(lang, 'scenes.heatmap.activeDay').toUpperCase(), M + numW + 26, 684, {
    size: 18,
    tracking: 3,
    color: C.muted,
    alpha: 0.72 * easeOutCubic(seg(p, 0.1, 0.3)),
    family: isZh ? FONT.serif : FONT.mono,
  });

  // Right: longest streak (absorbed from the former `streak` scene).
  const re = easeOutCubic(seg(p, 0.14, 0.32));
  drawText(ctx, tr(lang, 'scenes.heatmap.longest'), W - M, 606, {
    size: 20,
    family: isZh ? FONT.serif : FONT.mono,
    weight: 500,
    color: C.muted,
    alpha: 0.78 * re,
    align: 'right',
  });
  drawText(ctx, tr(lang, 'scenes.heatmap.longestValue', { count: formatInt(lang, data.longestStreak) }), W - M, 646, {
    size: isZh ? 46 : 40,
    family: isZh ? FONT.serif : FONT.display,
    weight: 800,
    color: C.amber,
    alpha: re,
    align: 'right',
  });

  // Grid panel
  const panelX = 44;
  const panelY = 890;
  const panelW = W - panelX * 2;
  const panelH = 264;
  const pe = easeOutCubic(seg(p, 0.08, 0.26));
  ctx.save();
  ctx.globalAlpha = pe;
  fillRoundRect(ctx, panelX, panelY, panelW, panelH, 28, 'rgba(255,255,255,0.78)');
  strokeRoundRect(ctx, panelX, panelY, panelW, panelH, 28, 'rgba(15,23,42,0.10)', 1.4);
  ctx.restore();

  const hm = data.heatmap;
  const maxCount = Math.max(1, ...hm.cells.map((c) => c.count));
  const gap = 4.0;
  const available = W - 2 * 62;
  const pitch = Math.min(available / Math.max(1, hm.weekCount), 18.4);
  const cell = Math.max(6, pitch - gap);
  const gridW = hm.weekCount * pitch - gap;
  const startX = (W - gridW) / 2;
  const gridY = 966;

  // Month labels
  let lastLabelWeek = -10;
  hm.monthLabels.forEach((ml, i) => {
    if (i > 0 && ml.week - lastLabelWeek < 3) return;
    lastLabelWeek = ml.week;
    const x = startX + ml.week * pitch;
    drawText(ctx, lang !== 'en' ? `${ml.month + 1}月` : formatMonthShort(lang, ml.month), x, 924, {
      size: isZh ? 17 : 15,
      family: isZh ? FONT.serif : FONT.mono,
      weight: 500,
      color: C.muted,
      alpha: 0.78 * pe,
    });
  });

  hm.cells.forEach((c) => {
    const delay = 0.1 + c.week * 0.0055 + c.weekday * 0.008;
    const appear = c.count > 0 ? easeOutCubic(seg(p, delay, delay + 0.22)) : easeOutCubic(seg(p, 0.08, 0.24));
    if (appear <= 0) return;
    const x = startX + c.week * pitch;
    const y = gridY + c.weekday * pitch;
    if (c.count > 0) {
      ctx.save();
      ctx.globalAlpha = appear;
      if (c.count === data.busiestDay.count) {
        ctx.shadowColor = 'rgba(37,99,235,0.65)';
        ctx.shadowBlur = 14;
      }
      fillRoundRect(ctx, x, y, cell, cell, 3.6, heatColor(c.count, maxCount));
      ctx.restore();
    } else {
      fillRoundRect(ctx, x, y, cell, cell, 3.6, 'rgba(15,23,42,0.055)');
      // Bump alpha with the shared fade for a calm, unified entrance.
      void appear;
    }
  });

  // Legend — laid out from measured text so longer locales don't collide.
  const legendY = 1118;
  let lx = 62;
  const lessLabel = tr(lang, 'scenes.heatmap.legendLess');
  drawText(ctx, lessLabel, lx, legendY, {
    size: 17,
    family: isZh ? FONT.serif : FONT.mono,
    weight: 500,
    color: C.muted,
    alpha: 0.75 * pe,
  });
  setFont(ctx, 500, 17, isZh ? FONT.serif : FONT.mono);
  lx += ctx.measureText(lessLabel).width + 12;
  ['rgba(15,23,42,0.08)', '#1D4ED8', '#93C5FD', '#60A5FA', '#60A5FA'].forEach((col, i) => {
    fillRoundRect(ctx, lx + i * 21, legendY + 1, 15, 15, 3.5, col);
  });
  lx += 5 * 21 + 10;
  drawText(ctx, tr(lang, 'scenes.heatmap.legendMore'), lx, legendY, {
    size: 17,
    family: isZh ? FONT.serif : FONT.mono,
    weight: 500,
    color: C.muted,
    alpha: 0.75 * pe,
  });
  drawText(ctx, `${hm.startDate} — ${hm.endDate}`, W - 62, legendY, {
    size: 15,
    family: FONT.mono,
    weight: 500,
    color: C.dim,
    alpha: 0.8 * pe,
    align: 'right',
  });

  // Monthly rhythm panel
  const rhY = 1192;
  const rhH = 312;
  ctx.save();
  ctx.globalAlpha = pe;
  fillRoundRect(ctx, panelX, rhY, panelW, rhH, 28, 'rgba(255,255,255,0.66)');
  strokeRoundRect(ctx, panelX, rhY, panelW, rhH, 28, 'rgba(15,23,42,0.08)', 1.2);
  ctx.restore();
  spacedText(ctx, tr(lang, 'insights.monthTitle'), M, rhY + 26, {
    size: 19,
    tracking: 2.6,
    color: C.cream,
    alpha: 0.7 * pe,
    family: isZh ? FONT.serif : FONT.mono,
  });
  let peakMonth = 0;
  for (let i = 1; i < 12; i++) if (data.months[i] > data.months[peakMonth]) peakMonth = i;
  drawText(
    ctx,
    tr(lang, 'insights.peakMonthValue', { month: formatMonthName(lang, peakMonth), count: formatInt(lang, data.months[peakMonth]) }),
    W - M,
    rhY + 26,
    {
      size: 19,
      family: isZh ? FONT.serif : FONT.mono,
      weight: 500,
      color: C.amber,
      alpha: 0.85 * pe,
      align: 'right',
    },
  );

  const barBaseY = rhY + 246;
  const barMaxH = 144;
  const barStride = 76;
  const barW = 40;
  const barStartX = M + 2;
  const maxMonth = Math.max(1, ...data.months);
  drawHairline(ctx, barStartX, barBaseY, W - M, barBaseY, 'rgba(15,23,42,0.14)', 1, 0.8);
  data.months.forEach((m, i) => {
    const x = barStartX + i * barStride;
    const grow = easeOutCubic(seg(p, 0.26 + i * 0.022, 0.54 + i * 0.022));
    const ratio = m / maxMonth;
    const h = m > 0 ? Math.max(4, Math.pow(ratio, 0.72) * barMaxH * grow) : 0;
    const isPeak = i === peakMonth;
    if (h > 0) {
      const g = ctx.createLinearGradient(0, barBaseY - h, 0, barBaseY);
      if (isPeak) {
        g.addColorStop(0, '#60A5FA');
        g.addColorStop(1, '#8B5CF6');
      } else {
        g.addColorStop(0, hexToRgba('#2563EB', 0.78));
        g.addColorStop(1, hexToRgba('#8B5CF6', 0.28));
      }
      fillRoundRect(ctx, x, barBaseY - h, barW, h, 7, g);
      if (isPeak) drawGlow(ctx, x + barW / 2, barBaseY - h / 2, 70, C.amber, 0.15 * grow);
      drawText(ctx, formatInt(lang, m), x + barW / 2, barBaseY - h - 24, {
        size: 16,
        family: FONT.mono,
        weight: isPeak ? 700 : 500,
        color: isPeak ? C.amber : C.muted,
        alpha: (isPeak ? 0.95 : 0.7) * grow,
        align: 'center',
      });
    }
    drawText(ctx, lang !== 'en' ? `${i + 1}月` : formatMonthShort(lang, i), x + barW / 2, barBaseY + 14, {
      size: isZh ? 18 : 15,
      family: isZh ? FONT.serif : FONT.mono,
      weight: isPeak ? 700 : 500,
      color: isPeak ? C.amber : C.muted,
      alpha: (isPeak ? 0.95 : 0.76) * pe,
      align: 'center',
    });
  });

  // Insights call-to-action
  const ctaY = 1590;
  const ctaLabel = tr(lang, 'scenes.heatmap.insight');
  const ce = easeOutCubic(seg(p, 0.46, 0.62));
  const pillW = drawPill(ctx, ctaLabel, M, ctaY, {
    size: 25,
    height: 58,
    paddingX: 28,
    bg: 'rgba(37,99,235,0.12)',
    border: 'rgba(37,99,235,0.48)',
    color: C.amber,
    family: isZh ? FONT.serif : FONT.sans,
    weight: 600,
    tracking: 1.6,
    alpha: ce,
  });
  // arrow
  ctx.save();
  ctx.globalAlpha = ce;
  ctx.strokeStyle = C.amber;
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  const ax = M + pillW + 30;
  const ay = ctaY + 29;
  ctx.beginPath();
  ctx.moveTo(ax - 10, ay + 10);
  ctx.lineTo(ax + 10, ay - 10);
  ctx.moveTo(ax - 2, ay - 10);
  ctx.lineTo(ax + 10, ay - 10);
  ctx.lineTo(ax + 10, ay + 2);
  ctx.stroke();
  ctx.restore();
  spacedText(ctx, 'YEAR IN PIXELS  /  INSIGHTS', W - M, ctaY + 19, {
    size: 16,
    tracking: 2.8,
    color: C.muted,
    alpha: 0.6 * ce,
    align: 'right',
  });

  drawChrome(env);
}
