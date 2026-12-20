import { M, countUp, drawEyebrow } from './shared';
import { C, FONT, type SceneEnv, clamp01, easeOutCubic, hexToRgba, seg } from '../core';
import { amberGradient, drawBackdrop, drawChrome, drawHairline, drawHeading, drawHeroNumber, drawParagraph, drawText, fillRoundRect, posterThemeFor, setFont, strokeRoundRect } from '../draw';
import { tr } from '../../lib/i18n';
import { formatDate, formatInt, formatMonthShort } from '../../lib/format';

/* ------------------------------------------------------------------ */
/* 10 · Streak / showing up                                            */
/* ------------------------------------------------------------------ */

export function drawStreak(env: SceneEnv): void {
  const { ctx, W, H, p, data, lang, isZh } = env;
  drawBackdrop(env, { seed: 111, beaconX: W * 0.2, beaconY: H * 0.58, warmAlpha: 0.15, coolAlpha: 0.06, rings: false, grid: true });
  if (env.backdropOnly) return;
  drawEyebrow(env);

  drawHeading(env, tr(lang, 'scenes.streak.title'), M, 200, W - M * 2, {
    baseSize: isZh ? 86 : 68,
    weight: 800,
    family: isZh ? FONT.serif : FONT.display,
    lineHeightRatio: isZh ? 1.24 : 1.1,
  });

  const days = countUp(data.activeDays, p, 0.06, 0.32);
  drawHeroNumber(ctx, formatInt(lang, days), M - 4, 466, 222, { fill: amberGradient(ctx, 472, 682) });
  setFont(ctx, 800, 222, FONT.display);
  const numW = ctx.measureText(formatInt(lang, data.activeDays)).width;
  drawParagraph(ctx, tr(lang, 'scenes.streak.unit'), M + numW + 28, 512, 350, {
    size: isZh ? 36 : 30,
    weight: 600,
    family: FONT.serif,
    color: C.cream,
    alpha: 0.92 * easeOutCubic(seg(p, 0.12, 0.32)),
    lineHeight: isZh ? 56 : 42,
  });

  const firstDate = formatDate(data.firstQso.qsoDate, lang, 'monthDay');
  const lastDate = formatDate(data.lastQso.qsoDate, lang, 'monthDay');
  const bodyText =
    data.longestStreak > 1
      ? tr(lang, 'scenes.streak.body', {
          first: firstDate,
          last: lastDate,
          days: formatInt(lang, data.activeDays),
          streak: formatInt(lang, data.longestStreak),
        })
      : tr(lang, 'scenes.streak.bodyNoRun', {
          first: firstDate,
          last: lastDate,
          days: formatInt(lang, data.activeDays),
        });
  drawParagraph(ctx, bodyText, M, 760, 880, {
    size: isZh ? 33 : 28,
    weight: 500,
    family: FONT.serif,
    color: C.cream,
    alpha: 0.9 * easeOutCubic(seg(p, 0.16, 0.34)),
    lineHeight: isZh ? 53 : 43,
    maxLines: 4,
  });

  // Monthly bars — the same bar rhythm as the landscape card, no curve.
  const theme = posterThemeFor(env.scene.id);
  const panelX = 44;
  const panelY = 982;
  const panelW = W - panelX * 2;
  const panelH = 304;
  const pe = easeOutCubic(seg(p, 0.12, 0.3));
  ctx.save();
  ctx.globalAlpha = pe;
  fillRoundRect(ctx, panelX, panelY, panelW, panelH, 28, 'rgba(255,255,255,0.76)');
  strokeRoundRect(ctx, panelX, panelY, panelW, panelH, 28, 'rgba(15,23,42,0.09)', 1.3);
  ctx.restore();

  const chartX = panelX + 40;
  const chartW = panelW - 80;
  const baseY = 1226;
  const maxH = 138;
  const slot = chartW / 12;
  const bw = Math.min(42, slot * 0.5);
  drawText(ctx, tr(lang, 'scenes.streak.monthlyAppearances'), panelX + 28, panelY + 34, {
    size: isZh ? 24 : 20,
    family: FONT.sans,
    weight: 600,
    color: C.muted,
    alpha: 0.86 * pe,
  });
  for (const frac of [0.33, 0.66, 1]) {
    drawHairline(ctx, chartX, baseY - maxH * frac, chartX + chartW, baseY - maxH * frac, 'rgba(15,23,42,0.055)', 1, pe);
  }
  drawHairline(ctx, chartX, baseY, chartX + chartW, baseY, 'rgba(15,23,42,0.16)', 1.2, pe);
  const months = data.months;
  const maxM = Math.max(1, ...months);
  months.forEach((v, i) => {
    const a = easeOutCubic(seg(p, 0.18 + i * 0.022, 0.34 + i * 0.022));
    const bh = Math.max(4, (v / maxM) * maxH * a);
    const x = chartX + i * slot + (slot - bw) / 2;
    const isPeak = v === maxM && v > 0;
    fillRoundRect(
      ctx,
      x,
      baseY - bh,
      bw,
      bh,
      bw / 2,
      isPeak ? theme.accent : hexToRgba(theme.accent, 0.28 + (v / maxM) * 0.32),
    );
    drawText(ctx, isZh ? `${i + 1}月` : formatMonthShort(lang, i), x + bw / 2, baseY + 18, {
      size: isZh ? 15 : 13,
      family: isZh ? FONT.serif : FONT.mono,
      weight: 500,
      color: isPeak ? C.cream : C.muted,
      alpha: 0.72 * clamp01(a),
      align: 'center',
    });
    if (isPeak) {
      drawText(ctx, formatInt(lang, v), x + bw / 2, baseY - bh - 24, {
        size: 22,
        family: FONT.sans,
        weight: 800,
        color: theme.accent,
        alpha: clamp01(a),
        align: 'center',
      });
    }
  });

  // Stat blocks
  const sy = 1356;
  const se = easeOutCubic(seg(p, 0.48, 0.64));
  drawHairline(ctx, M, sy - 22, W - M, sy - 22, C.line, 1.2, 0.65 * se);
  drawText(ctx, tr(lang, 'scenes.streak.longest').toUpperCase(), M, sy, {
    size: 19,
    family: isZh ? FONT.serif : FONT.mono,
    weight: 500,
    color: C.muted,
    alpha: 0.78 * se,
    tracking: 2,
  });
  drawText(ctx, tr(lang, 'scenes.streak.longestValue', { count: data.longestStreak }), M, sy + 34, {
    size: isZh ? 58 : 50,
    family: FONT.display,
    weight: 800,
    color: C.amber,
    alpha: se,
  });
  drawHairline(ctx, 520, sy - 2, 520, sy + 112, C.line, 1.2, 0.7 * se);
  drawText(ctx, tr(lang, 'scenes.streak.busiest').toUpperCase(), 560, sy, {
    size: 19,
    family: isZh ? FONT.serif : FONT.mono,
    weight: 500,
    color: C.muted,
    alpha: 0.78 * se,
    tracking: 2,
  });
  drawText(
    ctx,
    tr(lang, 'scenes.streak.busiestValue', {
      date: formatDate(data.busiestDay.date, lang, 'monthDay'),
      count: formatInt(lang, data.busiestDay.count),
    }),
    560,
    sy + 44,
    {
      size: isZh ? 36 : 28,
      family: isZh ? FONT.serif : FONT.mono,
      weight: 600,
      color: C.cream,
      alpha: 0.92 * se,
    },
  );
  drawText(ctx, tr(lang, 'scenes.streak.firstLast'), M, 1556, {
    size: isZh ? 28 : 25,
    family: FONT.serif,
    weight: 500,
    color: C.cream,
    alpha: 0.64 * easeOutCubic(seg(p, 0.54, 0.68)),
  });

  drawChrome(env);
}
