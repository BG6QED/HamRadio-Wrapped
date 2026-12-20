import { M, countUp, gradientFor, kicker, panel, themeOf, wideBackdrop, wideBody, wideChrome, wideTitle } from './shared';
import { C, FONT, type SceneEnv, clamp01, easeOutCubic, hexToRgba, seg } from '../core';
import { drawHeroNumber, drawText, fillRoundRect, setFont } from '../draw';
import { tr } from '../../lib/i18n';
import { formatDate, formatInt, formatMonthShort } from '../../lib/format';

/* ------------------------------------------------------------------ */
/* 11 · Streak                                                         */
/* ------------------------------------------------------------------ */

export function drawStreakWide(env: SceneEnv): void {
  const { ctx, p, data, lang, isZh } = env;
  const theme = themeOf(env);
  wideBackdrop(env);
  if (env.backdropOnly) return;
  wideChrome(env);
  kicker(env, tr(lang, 'scenes.streak.label'));

  const first = formatDate(data.firstQso.qsoDate, lang, 'monthDay');
  const last = formatDate(data.lastQso.qsoDate, lang, 'monthDay');
  const titleEnd = wideTitle(env, tr(lang, 'scenes.streak.title'), M, 190, 740, { base: isZh ? 64 : 56, max: 72 });
  const body = data.longestStreak > 1
    ? tr(lang, 'scenes.streak.body', {
        first,
        last,
        days: formatInt(lang, data.activeDays),
        streak: formatInt(lang, data.longestStreak),
      })
    : tr(lang, 'scenes.streak.bodyNoRun', { first, last, days: formatInt(lang, data.activeDays) });
  const bodyEnd = wideBody(env, body, M, titleEnd + 22, 710, { alpha: easeOutCubic(seg(p, 0.12, 0.32)) });

  // Big streak stat.
  const se = easeOutCubic(seg(p, 0.16, 0.4));
  ctx.save();
  ctx.globalAlpha *= clamp01(se);
  drawHeroNumber(ctx, formatInt(lang, countUp(data.longestStreak, p, 0.16, 0.4)), M - 4, bodyEnd + 34, 172, {
    fill: gradientFor(ctx, theme, bodyEnd + 34, bodyEnd + 206),
  });
  setFont(ctx, 800, 172, FONT.sans);
  const nw = ctx.measureText(formatInt(lang, data.longestStreak)).width;
  drawText(ctx, tr(lang, 'scenes.streak.longest'), M + nw + 22, bodyEnd + 82, {
    size: 22,
    family: FONT.sans,
    weight: 600,
    color: C.muted,
  });
  drawText(ctx, tr(lang, 'scenes.streak.longestValue', { count: formatInt(lang, data.longestStreak) }), M + nw + 22, bodyEnd + 120, {
    size: 28,
    family: FONT.sans,
    weight: 700,
    color: C.cream,
  });
  ctx.restore();

  // Range line.
  const re = easeOutCubic(seg(p, 0.32, 0.48));
  ctx.save();
  ctx.globalAlpha *= clamp01(re);
  fillRoundRect(ctx, M, 866, 716, 2, 1, 'rgba(15,23,42,0.1)');
  drawText(ctx, first, M, 890, { size: 22, family: FONT.sans, weight: 600, color: C.cream });
  drawText(ctx, last, M + 716, 890, { size: 22, family: FONT.sans, weight: 600, color: C.cream, align: 'right' });
  drawText(ctx, tr(lang, 'scenes.streak.unit').split('\n')[0], M + 358, 892, {
    size: 18,
    family: FONT.sans,
    weight: 500,
    color: C.muted,
    align: 'center',
  });
  ctx.restore();

  // Right panel: monthly bars + streak row.
  const px = 884;
  const py = 168;
  const pw = 940;
  const ph = 784;
  const pa = easeOutCubic(seg(p, 0.06, 0.3));
  panel(ctx, px, py, pw, ph, { alpha: pa });
  ctx.save();
  ctx.globalAlpha *= clamp01(pa);

  drawText(ctx, tr(lang, 'scenes.streak.monthlyAppearances'), px + 46, py + 38, {
    size: 20,
    family: FONT.sans,
    weight: 600,
    color: C.muted,
  });
  drawText(ctx, tr(lang, 'scenes.streak.busiest'), px + pw - 46, py + 38, {
    size: 17,
    family: FONT.sans,
    weight: 500,
    color: C.muted,
    align: 'right',
  });
  drawText(ctx, tr(lang, 'scenes.streak.busiestValue', { date: formatDate(data.busiestDay.date, lang, 'long'), count: formatInt(lang, data.busiestDay.count) }), px + pw - 46, py + 66, {
    size: 22,
    family: FONT.sans,
    weight: 700,
    color: C.cream,
    align: 'right',
  });

  const months = data.months;
  const maxM = Math.max(1, ...months);
  const chartX = px + 58;
  const chartW = pw - 116;
  const baseY = py + 592;
  const maxH = 390;
  const slot = chartW / 12;
  const bw = Math.min(42, slot * 0.52);
  [0.25, 0.5, 0.75, 1].forEach((f) => {
    ctx.save();
    ctx.strokeStyle = 'rgba(15,23,42,0.05)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(chartX, baseY - maxH * f);
    ctx.lineTo(chartX + chartW, baseY - maxH * f);
    ctx.stroke();
    ctx.restore();
  });
  months.forEach((v, i) => {
    const a = easeOutCubic(seg(p, 0.14 + i * 0.026, 0.34 + i * 0.026));
    const bh = Math.max(4, (v / maxM) * maxH * a);
    const x = chartX + i * slot + (slot - bw) / 2;
    const isPeak = v === maxM && v > 0;
    fillRoundRect(ctx, x, baseY - bh, bw, bh, bw / 2, isPeak ? theme.accent : hexToRgba(theme.accent, 0.28 + (v / maxM) * 0.32));
    drawText(ctx, formatMonthShort(lang, i), x + bw / 2, baseY + 18, {
      size: 14,
      family: FONT.sans,
      weight: 500,
      color: isPeak ? C.cream : C.muted,
      align: 'center',
    });
  });
  drawText(ctx, tr(lang, 'scenes.streak.firstLast'), px + 48, py + ph - 64, {
    size: 17,
    family: FONT.sans,
    weight: 500,
    color: C.muted,
  });
  ctx.restore();
}
