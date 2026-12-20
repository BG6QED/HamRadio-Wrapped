import { M, countUp, gradientFor, kicker, panel, pill, themeOf, wideBackdrop, wideBody, wideChrome, wideTitle } from './shared';
import { C, FONT, type SceneEnv, clamp01, easeOutCubic, hexToRgba, seg } from '../core';
import { drawHeroNumber, drawText, fillRoundRect, strokeRoundRect } from '../draw';
import { tr } from '../../lib/i18n';
import { formatInt } from '../../lib/format';

/* ------------------------------------------------------------------ */
/* 12 · Resonance (year over year)                                     */
/* ------------------------------------------------------------------ */

export function drawResonanceWide(env: SceneEnv): void {
  const { ctx, p, data, lang, isZh } = env;
  const theme = themeOf(env);
  wideBackdrop(env);
  if (env.backdropOnly) return;
  wideChrome(env);
  kicker(env, tr(lang, 'scenes.resonance.label'));

  const y = data.yearOverYear;
  if (!y) return;
  const titleEnd = wideTitle(env, tr(lang, 'scenes.resonance.title'), M, 190, 740, { base: isZh ? 64 : 56, max: 72 });
  const bodyEnd = wideBody(
    env,
    tr(lang, 'scenes.resonance.body', { prevYear: y.prevYear, delta: formatInt(lang, y.delta) }),
    M,
    titleEnd + 22,
    710,
    { alpha: easeOutCubic(seg(p, 0.12, 0.32)) },
  );
  const de = easeOutCubic(seg(p, 0.14, 0.4));
  ctx.save();
  ctx.globalAlpha *= clamp01(de);
  drawHeroNumber(ctx, `+${formatInt(lang, countUp(y.delta, p, 0.14, 0.4))}`, M - 4, bodyEnd + 34, 172, {
    fill: gradientFor(ctx, theme, bodyEnd + 34, bodyEnd + 206),
  });
  ctx.restore();
  const fe = easeOutCubic(seg(p, 0.3, 0.46));
  ctx.save();
  ctx.globalAlpha *= clamp01(fe);
  pill(ctx, tr(lang, 'scenes.resonance.foot', { prev: formatInt(lang, y.prevTotal), curr: formatInt(lang, y.prevTotal + y.delta) }), M, 870, theme, { filled: true });
  ctx.restore();

  // Right panel: two-bar comparison.
  const px = 884;
  const py = 168;
  const pw = 940;
  const ph = 784;
  const pa = easeOutCubic(seg(p, 0.06, 0.3));
  panel(ctx, px, py, pw, ph, { alpha: pa });
  ctx.save();
  ctx.globalAlpha *= clamp01(pa);

  const prev = y.prevTotal;
  const curr = y.prevTotal + y.delta;
  const maxV = Math.max(1, prev, curr);
  const baseY = py + 620;
  const maxH = 420;
  const barW = 190;
  const lx = px + 240;
  const rx = px + pw - 240 - barW;
  // grid
  [0.25, 0.5, 0.75, 1].forEach((f) => {
    ctx.save();
    ctx.strokeStyle = 'rgba(15,23,42,0.05)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px + 70, baseY - maxH * f);
    ctx.lineTo(px + pw - 70, baseY - maxH * f);
    ctx.stroke();
    ctx.restore();
  });
  // prev bar
  const pa1 = easeOutCubic(seg(p, 0.1, 0.38));
  const ph1 = Math.max(6, (prev / maxV) * maxH * pa1);
  fillRoundRect(ctx, lx, baseY - ph1, barW, ph1, 26, hexToRgba(theme.tintB, 0.95));
  strokeRoundRect(ctx, lx, baseY - ph1, barW, ph1, 26, hexToRgba(C.cream, 0.1), 1.2);
  drawText(ctx, formatInt(lang, prev), lx + barW / 2, baseY - ph1 - 58, {
    size: 44,
    family: FONT.sans,
    weight: 800,
    color: C.cream,
    align: 'center',
  });
  drawText(ctx, String(y.prevYear), lx + barW / 2, baseY + 22, {
    size: 20,
    family: FONT.sans,
    weight: 600,
    color: C.muted,
    align: 'center',
  });
  drawText(ctx, tr(lang, 'scenes.resonance.prevLabel'), lx + barW / 2, baseY + 54, {
    size: 16,
    family: FONT.sans,
    weight: 500,
    color: C.dim,
    align: 'center',
  });
  // curr bar
  const pa2 = easeOutCubic(seg(p, 0.18, 0.46));
  const ph2 = Math.max(6, (curr / maxV) * maxH * pa2);
  const cg = ctx.createLinearGradient(0, baseY - ph2, 0, baseY);
  cg.addColorStop(0, theme.accent);
  cg.addColorStop(1, theme.accent2);
  ctx.save();
  ctx.shadowColor = hexToRgba(theme.accent, 0.25);
  ctx.shadowBlur = 34;
  ctx.shadowOffsetY = 14;
  fillRoundRect(ctx, rx, baseY - ph2, barW, ph2, 26, cg);
  ctx.restore();
  drawText(ctx, formatInt(lang, curr), rx + barW / 2, baseY - ph2 - 58, {
    size: 44,
    family: FONT.sans,
    weight: 800,
    color: theme.accent,
    align: 'center',
  });
  drawText(ctx, String(y.prevYear + 1), rx + barW / 2, baseY + 22, {
    size: 20,
    family: FONT.sans,
    weight: 600,
    color: C.cream,
    align: 'center',
  });
  drawText(ctx, tr(lang, 'scenes.resonance.currLabel'), rx + barW / 2, baseY + 54, {
    size: 16,
    family: FONT.sans,
    weight: 500,
    color: C.muted,
    align: 'center',
  });
  // growth label between
  drawText(ctx, tr(lang, 'scenes.resonance.unit').split('\n')[0], px + pw / 2, py + 84, {
    size: 18,
    family: FONT.sans,
    weight: 600,
    color: C.muted,
    align: 'center',
  });
  drawText(ctx, `+${formatInt(lang, y.delta)}`, px + pw / 2, py + 118, {
    size: 30,
    family: FONT.sans,
    weight: 800,
    color: theme.accent,
    align: 'center',
  });
  ctx.restore();
}
