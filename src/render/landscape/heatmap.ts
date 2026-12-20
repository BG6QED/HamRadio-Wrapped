import { M, countUp, gradientFor, kicker, panel, themeOf, wideBackdrop, wideBody, wideChrome, wideTitle } from './shared';
import { C, FONT, type SceneEnv, clamp01, easeOutCubic, hexToRgba, seg } from '../core';
import { drawHeroNumber, drawText, fillRoundRect, setFont } from '../draw';
import { tr } from '../../lib/i18n';
import { formatDate, formatInt, formatMonthShort } from '../../lib/format';

/* ------------------------------------------------------------------ */
/* 10 · Heatmap                                                        */
/* ------------------------------------------------------------------ */

export function heatColor(count: number, max: number, accent: string): string {
  if (count <= 0) return 'rgba(15,23,42,0.05)';
  const f = Math.pow(count / max, 0.6);
  return hexToRgba(accent, 0.2 + f * 0.78);
}

export function drawHeatmapWide(env: SceneEnv): void {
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
    drawText(ctx, lang !== 'en' ? `${ml.month + 1}月` : formatMonthShort(lang, ml.month), gridX + wk * pitch, y, {
      size: 15,
      family: FONT.sans,
      weight: 500,
      color: C.muted,
    });
  });
  // Weekday markers next to the first block.
  const wd = lang === 'ja' ? ['月', '水', '金', '日'] : isZh ? ['一', '三', '五', '日'] : ['M', 'W', 'F', 'S'];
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
