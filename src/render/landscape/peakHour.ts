import { M, countUp, gradientFor, kicker, panel, themeOf, wideBackdrop, wideBody, wideChrome, wideTitle } from './shared';
import { C, FONT, type SceneEnv, clamp01, easeOutCubic, hexToRgba, seg } from '../core';
import { drawHeroNumber, drawText, fillRoundRect, fitSize, setFont } from '../draw';
import { tr } from '../../lib/i18n';
import { formatInt, hourPeriodKey } from '../../lib/format';

/* ------------------------------------------------------------------ */
/* 06 · Peak hour                                                      */
/* ------------------------------------------------------------------ */

export function drawPeakHourWide(env: SceneEnv): void {
  const { ctx, p, data, lang, isZh } = env;
  const theme = themeOf(env);
  wideBackdrop(env);
  if (env.backdropOnly) return;
  wideChrome(env);
  kicker(env, tr(lang, 'scenes.peakHour.label'));

  const h = data.peakHour;
  const periodKey = hourPeriodKey(h);
  const period = tr(lang, `scenes.peakHour.periods.${periodKey}`);
  const hourText = `${String(h).padStart(2, '0')}:00`;
  const he = easeOutCubic(seg(p, 0.04, 0.3));
  ctx.save();
  ctx.globalAlpha *= clamp01(he);
  ctx.translate(0, (1 - he) * 24);
  const hourSize = fitSize(ctx, hourText, 720, 196, FONT.sans, 800, 110);
  drawHeroNumber(ctx, hourText, M - 6, 196, hourSize, { fill: gradientFor(ctx, theme, 200, 200 + hourSize) });
  ctx.restore();

  const titleEnd = wideTitle(env, tr(lang, 'scenes.peakHour.title'), M, 438, 740, { base: isZh ? 62 : 54, max: 70 });
  const bodyEnd = wideBody(
    env,
    tr(lang, `scenes.peakHour.bodies.${periodKey}`, { period, hour: isZh ? String(h).padStart(2, '0') : String(h) }),
    M,
    titleEnd + 22,
    720,
    { alpha: easeOutCubic(seg(p, 0.14, 0.34)), size: isZh ? 25 : 22 },
  );
  const pe = easeOutCubic(seg(p, 0.3, 0.46));
  ctx.save();
  ctx.globalAlpha *= clamp01(pe);
  drawHeroNumber(ctx, formatInt(lang, countUp(data.peakHourCount, p, 0.16, 0.4)), M, bodyEnd + 36, 68, {
    fill: gradientFor(ctx, theme, bodyEnd + 36, bodyEnd + 104),
  });
  setFont(ctx, 800, 68, FONT.sans);
  const cw = ctx.measureText(formatInt(lang, data.peakHourCount)).width;
  drawText(ctx, tr(lang, 'scenes.peakHour.unit').split('\n')[0], M + cw + 16, bodyEnd + 56, {
    size: 21,
    family: FONT.sans,
    weight: 600,
    color: C.cream,
    alpha: 0.7,
  });
  ctx.restore();

  // Right panel: 24-hour bar chart.
  const px = 884;
  const py = 168;
  const pw = 940;
  const ph = 784;
  const pa = easeOutCubic(seg(p, 0.06, 0.3));
  panel(ctx, px, py, pw, ph, { alpha: pa });
  ctx.save();
  ctx.globalAlpha *= clamp01(pa);
  drawText(ctx, tr(lang, 'scenes.peakHour.periods.' + periodKey), px + 46, py + 40, {
    size: 22,
    family: FONT.sans,
    weight: 700,
    color: theme.accent,
  });
  drawText(ctx, hourText, px + pw - 46, py + 38, {
    size: 28,
    family: FONT.mono,
    weight: 700,
    color: C.cream,
    align: 'right',
  });

  const chartX = px + 58;
  const chartW = pw - 116;
  const baseY = py + ph - 136;
  const maxH = 430;
  const maxVal = Math.max(1, ...data.hours);
  const slot = chartW / 24;
  const bw = Math.min(24, slot * 0.56);
  // baseline grid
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
  data.hours.forEach((v, i) => {
    if (!v) return;
    const a = easeOutCubic(seg(p, 0.08 + i * 0.014, 0.3 + i * 0.014));
    const bh = Math.max(6, (v / maxVal) * maxH * a);
    const x = chartX + i * slot + (slot - bw) / 2;
    const active = i === data.peakHour;
    if (active) {
      ctx.save();
      ctx.shadowColor = hexToRgba(theme.accent, 0.4);
      ctx.shadowBlur = 18;
      fillRoundRect(ctx, x, baseY - bh, bw, bh, bw / 2, theme.accent);
      ctx.restore();
    } else {
      fillRoundRect(ctx, x, baseY - bh, bw, bh, bw / 2, hexToRgba(theme.accent, 0.24 + (v / maxVal) * 0.3));
    }
  });
  // x labels
  [0, 6, 12, 18, 23].forEach((i) => {
    drawText(ctx, String(i).padStart(2, '0'), chartX + i * slot + slot / 2, baseY + 22, {
      size: 15,
      family: FONT.mono,
      weight: 500,
      color: C.muted,
      align: 'center',
    });
  });
  drawText(ctx, tr(lang, 'scenes.peakHour.clockHint'), px + 46, py + ph - 60, {
    size: 17,
    family: FONT.sans,
    weight: 500,
    color: C.muted,
    alpha: 0.8,
  });
  ctx.restore();
}
