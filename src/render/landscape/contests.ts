import { M, barRow, countUp, gradientFor, kicker, panel, pill, themeOf, wideBackdrop, wideBody, wideChrome, wideTitle } from './shared';
import { C, FONT, type SceneEnv, clamp01, easeOutCubic, hexToRgba, seg } from '../core';
import { drawHeroNumber, drawText, fitSize, setFont } from '../draw';
import { tr } from '../../lib/i18n';
import { formatDate, formatInt } from '../../lib/format';
import { contestLabel } from '../../lib/contests';

/* ------------------------------------------------------------------ */
/* Contests (wide)                                                     */
/* ------------------------------------------------------------------ */

export function drawContestsWide(env: SceneEnv): void {
  const { ctx, p, data, lang, isZh } = env;
  const theme = themeOf(env);
  wideBackdrop(env);
  if (env.backdropOnly) return;
  wideChrome(env);
  kicker(env, tr(lang, 'scenes.contests.label'));

  const n = data.contests.length;
  const he = easeOutCubic(seg(p, 0.04, 0.3));
  drawHeroNumber(ctx, formatInt(lang, countUp(n, p, 0.04, 0.3)), M - 6, 190, 176, {
    fill: gradientFor(ctx, theme, 194, 380),
  });
  setFont(ctx, 800, 176, FONT.sans);
  const nw = ctx.measureText(formatInt(lang, n)).width;
  const unitLines = tr(lang, 'scenes.contests.unit').split('\n');
  unitLines.forEach((line, i) => {
    drawText(ctx, line, M + nw + 22, 236 + i * 34, {
      size: isZh ? 22 : 20,
      family: FONT.sans,
      weight: 600,
      color: C.cream,
      alpha: (i === 0 ? 0.86 : 0.55) * he,
    });
  });

  const titleEnd = wideTitle(env, tr(lang, 'scenes.contests.title'), M, 396, 730, {
    base: isZh ? 62 : 54,
    max: 70,
  });
  const bodyEnd = wideBody(
    env,
    tr(lang, 'scenes.contests.body', {
      count: formatInt(lang, n),
      qso: formatInt(lang, data.contestQsoCount),
    }),
    M,
    titleEnd + 20,
    710,
    { alpha: easeOutCubic(seg(p, 0.14, 0.34)) },
  );
  const top = data.contests[0];
  if (top) {
    wideBody(
      env,
      tr(lang, 'scenes.contests.top', { name: contestLabel(top.id, lang), count: formatInt(lang, top.count) }),
      M,
      bodyEnd + 26,
      710,
      {
        alpha: easeOutCubic(seg(p, 0.26, 0.42)),
        color: theme.accent,
        size: isZh ? 23 : 20,
      },
    );
  }
  const qa = easeOutCubic(seg(p, 0.36, 0.5));
  ctx.save();
  ctx.globalAlpha *= clamp01(qa);
  pill(ctx, tr(lang, 'scenes.contests.qsoCount', { count: formatInt(lang, data.contestQsoCount) }), M, 850, theme);
  ctx.restore();

  // Right panel: contest list with dates and bars.
  const px = 884;
  const py = 168;
  const pw = 940;
  const ph = 784;
  const pa = easeOutCubic(seg(p, 0.06, 0.3));
  panel(ctx, px, py, pw, ph, { alpha: pa });
  ctx.save();
  ctx.globalAlpha *= clamp01(pa);
  drawText(ctx, tr(lang, 'scenes.contests.topList'), px + 44, py + 40, {
    size: 19,
    family: FONT.sans,
    weight: 600,
    color: C.muted,
  });
  if (data.contests.length > 6) {
    drawText(ctx, tr(lang, 'scenes.contests.other', { count: formatInt(lang, data.contests.length - 6) }), px + pw - 44, py + 40, {
      size: 16,
      family: FONT.mono,
      weight: 600,
      color: C.muted,
      align: 'right',
    });
  }
  const rows = data.contests.slice(0, 6);
  const maxCount = Math.max(1, ...rows.map((r) => r.count));
  const rowTop = py + 104;
  const rowH = rows.length > 4 ? (ph - 140) / rows.length : 108;
  rows.forEach((c, i) => {
    const a = easeOutCubic(seg(p, 0.16 + i * 0.045, 0.32 + i * 0.045));
    const y = rowTop + i * rowH;
    const label = contestLabel(c.id, lang);
    ctx.save();
    ctx.globalAlpha *= clamp01(a);
    ctx.translate((1 - a) * 20, 0);
    drawText(ctx, String(i + 1).padStart(2, '0'), px + 44, y + 8, {
      size: 16,
      family: FONT.mono,
      weight: 600,
      color: C.dim,
    });
    const labelSize = Math.min(28, fitSize(ctx, label, pw - 250, 28, FONT.sans, 700, 15));
    drawText(ctx, label, px + 92, y, { size: labelSize, family: FONT.sans, weight: 700, color: C.cream });
    const range =
      c.firstDate === c.lastDate
        ? formatDate(c.firstDate, lang, 'monthDay')
        : tr(lang, 'scenes.contests.range', {
            start: formatDate(c.firstDate, lang, 'monthDay'),
            end: formatDate(c.lastDate, lang, 'monthDay'),
          });
    drawText(ctx, range, px + 92, y + labelSize + 8, {
      size: isZh ? 16 : 14,
      family: isZh ? FONT.sans : FONT.mono,
      weight: 500,
      color: C.muted,
      alpha: 0.82,
    });
    drawText(ctx, tr(lang, 'scenes.contests.times', { count: formatInt(lang, c.count) }), px + pw - 44, y + 4, {
      size: 25,
      family: FONT.sans,
      weight: 700,
      color: i === 0 ? theme.accent : C.cream,
      align: 'right',
    });
    barRow(
      ctx,
      px + 440,
      y + 24,
      pw - 440 - 170,
      c.count / maxCount,
      i === 0 ? theme.accent : hexToRgba(theme.accent, 0.5),
      'rgba(15,23,42,0.06)',
      10,
    );
    ctx.restore();
  });
  ctx.restore();
}
