import { M, TAU, countUp, gradientFor, kicker, panel, themeOf, wideBackdrop, wideBody, wideChrome, wideTitle } from './shared';
import { C, FONT, type SceneEnv, clamp01, easeInOutCubic, easeOutCubic, hexToRgba, seg } from '../core';
import { drawHeroNumber, drawText, fitSize } from '../draw';
import { tr } from '../../lib/i18n';
import { formatDate, formatInt } from '../../lib/format';
import { localizeCountry } from '../../lib/countries';

/* ------------------------------------------------------------------ */
/* 04 · Reunion                                                        */
/* ------------------------------------------------------------------ */

export function drawReunionWide(env: SceneEnv): void {
  const { ctx, p, data, lang, isZh } = env;
  const theme = themeOf(env);
  wideBackdrop(env);
  if (env.backdropOnly) return;
  wideChrome(env);
  kicker(env, tr(lang, 'scenes.reunion.label'));

  const r = data.reunions[0];
  if (!r) return;
  const titleEnd = wideTitle(env, tr(lang, 'scenes.reunion.title'), M, 196, 730, { base: isZh ? 64 : 56, max: 72 });
  const be = easeOutCubic(seg(p, 0.12, 0.32));
  const bodyEnd = wideBody(
    env,
    tr(lang, 'scenes.reunion.body', {
      date: formatDate(r.date, lang, 'long'),
      call: r.call,
      days: formatInt(lang, r.gapDays),
    }),
    M,
    titleEnd + 24,
    710,
    { alpha: be },
  );
  wideBody(env, tr(lang, 'scenes.reunion.note'), M, bodyEnd + 30, 690, {
    alpha: easeOutCubic(seg(p, 0.26, 0.42)),
    color: theme.accent,
    size: isZh ? 23 : 20,
  });

  const px = 884;
  const py = 168;
  const pw = 940;
  const ph = 784;
  const pa = easeOutCubic(seg(p, 0.06, 0.3));
  panel(ctx, px, py, pw, ph, { alpha: pa });
  ctx.save();
  ctx.globalAlpha *= clamp01(pa);

  const cx = px + pw / 2;
  const lineY = py + 250;
  const leftX = px + 160;
  const rightX = px + pw - 160;
  // timeline baseline
  ctx.save();
  ctx.strokeStyle = 'rgba(15,23,42,0.1)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(leftX, lineY);
  ctx.lineTo(rightX, lineY);
  ctx.stroke();
  ctx.restore();
  // arc
  const arcA = easeInOutCubic(seg(p, 0.16, 0.48));
  ctx.save();
  ctx.strokeStyle = hexToRgba(theme.accent, 0.75);
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  const steps = 60;
  for (let i = 0; i <= steps * arcA; i++) {
    const t = i / steps;
    const x = leftX + (rightX - leftX) * t;
    const y = lineY - Math.sin(t * Math.PI) * 118;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.restore();
  // endpoints
  [
    [leftX, tr(lang, 'scenes.reunion.previous'), formatDate(r.previousDate, lang, 'monthDay')],
    [rightX, tr(lang, 'scenes.reunion.now'), formatDate(r.date, lang, 'monthDay')],
  ].forEach(([x, label, date], i) => {
    const a = easeOutCubic(seg(p, 0.08 + i * 0.12, 0.24 + i * 0.12));
    ctx.save();
    ctx.globalAlpha *= clamp01(a);
    ctx.beginPath();
    ctx.arc(Number(x), lineY, i === 1 ? 13 : 10, 0, TAU);
    ctx.fillStyle = i === 1 ? theme.accent : hexToRgba(theme.accent, 0.45);
    ctx.fill();
    drawText(ctx, String(label), Number(x) - (i === 0 ? 18 : 18), lineY + 34, {
      size: 18,
      family: FONT.sans,
      weight: 600,
      color: C.muted,
      align: i === 0 ? 'left' : 'right',
    });
    drawText(ctx, String(date), Number(x), lineY + 64, {
      size: 22,
      family: FONT.sans,
      weight: 700,
      color: C.cream,
      align: i === 0 ? 'left' : 'right',
    });
    ctx.restore();
  });

  // Big gap number.
  const ge = easeOutCubic(seg(p, 0.2, 0.46));
  const gapText = formatInt(lang, countUp(r.gapDays, p, 0.2, 0.46));
  const gapSize = fitSize(ctx, formatInt(lang, r.gapDays), 520, 168, FONT.sans, 800, 96);
  ctx.save();
  ctx.globalAlpha *= clamp01(ge);
  drawHeroNumber(ctx, gapText, cx, py + 66, gapSize, { fill: gradientFor(ctx, theme, py + 66, py + 66 + gapSize), align: 'center' });
  drawText(ctx, tr(lang, 'scenes.reunion.unit').split('\n')[0], cx, py + 66 + gapSize + 6, {
    size: 24,
    family: FONT.sans,
    weight: 700,
    color: C.cream,
    align: 'center',
    alpha: 0.82,
  });
  ctx.restore();

  // Other reunions list below.
  const more = data.reunions.slice(1, 4);
  if (more.length) {
    const listY = py + 470;
    ctx.save();
    ctx.strokeStyle = 'rgba(15,23,42,0.07)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px + 46, listY);
    ctx.lineTo(px + pw - 46, listY);
    ctx.stroke();
    ctx.restore();
    more.forEach((item, i) => {
      const a = easeOutCubic(seg(p, 0.36 + i * 0.06, 0.5 + i * 0.06));
      const y = listY + 26 + i * 78;
      ctx.save();
      ctx.globalAlpha *= clamp01(a);
      drawText(ctx, item.call, px + 46, y, { size: 26, family: FONT.mono, weight: 700, color: C.cream });
      const cn = localizeCountry(item.country, lang);
      if (cn) {
        drawText(ctx, cn, px + 46, y + 32, { size: 16, family: FONT.sans, weight: 500, color: C.muted });
      }
      drawText(ctx, `${formatDate(item.previousDate, lang, 'monthDay')}  →  ${formatDate(item.date, lang, 'monthDay')}`, px + 330, y + 6, {
        size: 20,
        family: FONT.sans,
        weight: 500,
        color: C.muted,
      });
      drawText(ctx, `${formatInt(lang, item.gapDays)} ${tr(lang, 'scenes.reunion.daysUnit')}`, px + pw - 46, y + 2, {
        size: 24,
        family: FONT.sans,
        weight: 700,
        color: theme.accent,
        align: 'right',
      });
      ctx.restore();
    });
  }
  ctx.restore();
}
