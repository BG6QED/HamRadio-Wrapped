import { M, countUp, drawEyebrow } from './shared';
import { C, FONT, type SceneEnv, clamp01, easeOutCubic, hexToRgba, seg } from '../core';
import { amberGradient, drawBackdrop, drawChrome, drawHairline, drawHeading, drawHeroNumber, drawParagraph, drawPill, drawText, fillRoundRect, fitSize, setFont, spacedText } from '../draw';
import { tr } from '../../lib/i18n';
import { formatDate, formatInt } from '../../lib/format';
import { contestLabel } from '../../lib/contests';

/* ------------------------------------------------------------------ */
/* 15 · Contests (ADIF CONTEST_ID / Cabrillo header)                   */
/* ------------------------------------------------------------------ */

export function drawContests(env: SceneEnv): void {
  const { ctx, W, H, p, data, lang, isZh } = env;
  drawBackdrop(env, { seed: 87, beaconX: W * 0.8, beaconY: H * 0.16, rings: false, grid: false });
  if (env.backdropOnly) return;
  drawEyebrow(env);

  drawHeading(env, tr(lang, 'scenes.contests.title'), M, 200, W - M * 2, {
    baseSize: isZh ? 86 : 68,
    weight: 800,
    family: isZh ? FONT.serif : FONT.display,
    lineHeightRatio: isZh ? 1.24 : 1.1,
  });

  const n = data.contests.length;
  const he = easeOutCubic(seg(p, 0.04, 0.28));
  drawHeroNumber(ctx, formatInt(lang, countUp(n, p, 0.06, 0.32)), M - 4, 462, 212, {
    fill: amberGradient(ctx, 470, 680),
  });
  setFont(ctx, 800, 212, FONT.display);
  const numW = ctx.measureText(formatInt(lang, n)).width;
  drawParagraph(ctx, tr(lang, 'scenes.contests.unit'), M + numW + 26, 502, 440, {
    size: isZh ? 34 : 28,
    weight: 600,
    family: FONT.serif,
    color: C.cream,
    alpha: 0.92 * he,
    lineHeight: isZh ? 54 : 40,
    maxLines: 2,
  });

  drawParagraph(
    ctx,
    tr(lang, 'scenes.contests.body', {
      count: formatInt(lang, n),
      qso: formatInt(lang, data.contestQsoCount),
    }),
    M,
    704,
    890,
    {
      size: isZh ? 33 : 27,
      weight: 500,
      family: FONT.serif,
      color: C.cream,
      alpha: 0.88 * easeOutCubic(seg(p, 0.16, 0.34)),
      lineHeight: isZh ? 51 : 42,
      maxLines: 3,
    },
  );

  const listIn = easeOutCubic(seg(p, 0.22, 0.36));
  drawHairline(ctx, M, 846, W - M, 846, C.line, 1.2, 0.75 * listIn);
  spacedText(ctx, isZh ? tr(lang, 'scenes.contests.topList') : tr(lang, 'scenes.contests.topList').toUpperCase(), M, 868, {
    size: 18,
    tracking: 3,
    color: C.muted,
    alpha: 0.85 * listIn,
    family: FONT.mono,
    weight: 600,
  });

  const rows = data.contests.slice(0, 6);
  const maxCount = Math.max(1, ...rows.map((r) => r.count));
  const rowTop = 924;
  const rowH = rows.length > 4 ? Math.min(96, 540 / rows.length) : 104;
  const barX = M + 54;
  const barW = W - M * 2 - 54;
  rows.forEach((c, i) => {
    const a = easeOutCubic(seg(p, 0.26 + i * 0.045, 0.42 + i * 0.045));
    const y = rowTop + i * rowH;
    const label = contestLabel(c.id, lang);
    ctx.save();
    ctx.globalAlpha *= clamp01(a);
    ctx.translate((1 - a) * 20, 0);
    drawText(ctx, String(i + 1).padStart(2, '0'), M, y + 5, {
      size: 16,
      family: FONT.mono,
      weight: 600,
      color: C.amber,
      alpha: 0.8,
    });
    const labelSize = Math.min(30, fitSize(ctx, label, barW - 130, 30, FONT.sans, 700, 16));
    drawText(ctx, label, barX, y, { size: labelSize, family: FONT.sans, weight: 700, color: C.cream });
    const range =
      c.firstDate === c.lastDate
        ? formatDate(c.firstDate, lang, 'monthDay')
        : tr(lang, 'scenes.contests.range', {
            start: formatDate(c.firstDate, lang, 'monthDay'),
            end: formatDate(c.lastDate, lang, 'monthDay'),
          });
    drawText(ctx, range, barX, y + labelSize + 6, {
      size: isZh ? 16 : 14,
      family: isZh ? FONT.sans : FONT.mono,
      weight: 500,
      color: C.muted,
      alpha: 0.82,
    });
    drawText(ctx, tr(lang, 'scenes.contests.times', { count: formatInt(lang, c.count) }), W - M, y + 2, {
      size: 26,
      family: FONT.sans,
      weight: 700,
      color: i === 0 ? C.amber : C.cream,
      align: 'right',
    });
    const trackY = y + Math.min(72, rowH - 22);
    fillRoundRect(ctx, barX, trackY, barW, 6, 3, 'rgba(15,23,42,0.06)');
    fillRoundRect(ctx, barX, trackY, Math.max(6, barW * (c.count / maxCount)), 6, 3, hexToRgba(C.amber, i === 0 ? 0.92 : 0.42));
    ctx.restore();
  });

  const fe = easeOutCubic(seg(p, 0.44, 0.62));
  drawHairline(ctx, M, 1520, W - M, 1520, C.line, 1.2, 0.75 * fe);
  drawPill(ctx, tr(lang, 'scenes.contests.qsoCount', { count: formatInt(lang, data.contestQsoCount) }), M, 1540, {
    size: 19,
    bg: 'rgba(37,99,235,0.10)',
    border: 'rgba(37,99,235,0.30)',
    color: C.amber,
    dotColor: C.amber,
    alpha: fe,
  });
  if (data.contests.length > rows.length) {
    drawText(ctx, tr(lang, 'scenes.contests.other', { count: formatInt(lang, data.contests.length - rows.length) }), W - M, 1552, {
      size: 19,
      family: FONT.sans,
      weight: 600,
      color: C.muted,
      alpha: 0.85 * fe,
      align: 'right',
    });
  }

  drawChrome(env);
}
