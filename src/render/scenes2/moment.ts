import { M, TAU, countUp, countryOf, drawEyebrow } from './shared';
import { C, FONT, type SceneEnv, clamp01, easeOutCubic, easeOutQuint, hexToRgba, mulberry32, seg } from '../core';
import { amberGradient, creamGradient, drawBackdrop, drawChrome, drawGlow, drawHeading, drawHeroNumber, drawParagraph, drawSignalMark, drawText, fitSize } from '../draw';
import { tr } from '../../lib/i18n';
import { formatDate, formatInt } from '../../lib/format';

/* ------------------------------------------------------------------ */
/* 12 · Special moment                                                 */
/* ------------------------------------------------------------------ */

export function drawMoment(env: SceneEnv): void {
  const { ctx, W, H, p, data, lang, isZh } = env;
  const m = data.specialMoment;
  if (!m) return;
  drawBackdrop(env, { seed: 131, beaconX: W * 0.5, beaconY: H * 0.56, warmAlpha: 0.2, coolAlpha: 0.05, rings: false, grid: true });
  if (env.backdropOnly) return;
  drawEyebrow(env);

  const title = tr(lang, `scenes.moment.${m.kind}.title`);
  drawHeading(env, title, M, 200, W - M * 2, {
    baseSize: isZh ? 84 : 64,
    weight: 800,
    family: isZh ? FONT.serif : FONT.display,
    lineHeightRatio: isZh ? 1.24 : 1.12,
  });

  // Date + count hero
  const mmdd = `${m.date.slice(5, 7)}.${m.date.slice(8, 10)}`;
  const de = easeOutQuint(seg(p, 0.06, 0.26));
  ctx.save();
  ctx.translate(0, (1 - de) * 30);
  ctx.globalAlpha = clamp01(0.05 + de);
  drawHeroNumber(ctx, mmdd, M - 6, 482, isZh ? 194 : 186, { fill: amberGradient(ctx, 488, 690) });
  ctx.restore();
  drawText(ctx, formatDate(m.date, lang, 'long'), M + 4, 724, {
    size: isZh ? 34 : 28,
    family: FONT.serif,
    weight: 600,
    color: C.cream,
    alpha: 0.82 * easeOutCubic(seg(p, 0.16, 0.34)),
  });
  const cnt = countUp(m.qsoCount, p, 0.1, 0.34);
  drawHeroNumber(ctx, formatInt(lang, cnt), W - M, 486, 110, {
    fill: creamGradient(ctx, 492, 610),
    align: 'right',
  });
  drawText(ctx, tr(lang, 'scenes.moment.timesAt'), W - M, 622, {
    size: isZh ? 28 : 24,
    family: isZh ? FONT.serif : FONT.mono,
    weight: 500,
    color: C.muted,
    alpha: 0.85 * easeOutCubic(seg(p, 0.16, 0.34)),
    align: 'right',
  });

  // Signal burst
  const cx = W / 2;
  const cy = 1066;
  const bloom = easeOutCubic(seg(p, 0.18, 0.62));
  drawGlow(ctx, cx, cy, 420, C.amber, 0.2 * bloom);
  ctx.save();
  ctx.globalAlpha = 0.55 * bloom;
  ctx.setLineDash([3, 12]);
  ctx.strokeStyle = 'rgba(15,23,42,0.28)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(cx, cy, 330, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 228, 0, TAU);
  ctx.stroke();
  ctx.restore();

  const rnd = mulberry32(300 + m.qsoCount);
  // rays
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * TAU + rnd() * 0.08;
    const r0 = 134 + rnd() * 26;
    const len = (58 + rnd() * 154) * bloom;
    const r1 = r0 + len;
    const alpha = (0.12 + rnd() * 0.26) * bloom;
    ctx.save();
    ctx.strokeStyle = hexToRgba(i % 5 === 0 ? C.cyan : C.amber, alpha);
    ctx.lineWidth = i % 4 === 0 ? 2.6 : 1.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
    ctx.restore();
  }
  // particles (bounded so the visual stays elegant, not cluttered)
  const particleCount = Math.min(84, Math.max(18, m.qsoCount));
  for (let i = 0; i < particleCount; i++) {
    const a = rnd() * TAU;
    const rr = (148 + Math.pow(rnd(), 0.7) * 172) * (0.72 + 0.28 * bloom);
    const px = cx + Math.cos(a) * rr;
    const py = cy + Math.sin(a) * rr * 0.9;
    const tw = 0.55 + 0.45 * Math.sin(p * Math.PI * 10 + i * 1.7);
    const size = 1.6 + rnd() * 3.2;
    const e = easeOutCubic(seg(p, 0.2 + (i / particleCount) * 0.22, 0.4 + (i / particleCount) * 0.22));
    ctx.beginPath();
    ctx.arc(px, py, size * e, 0, TAU);
    ctx.fillStyle = i % 4 === 0 ? hexToRgba(C.cyan, 0.72 * tw * e) : hexToRgba('#60A5FA', 0.86 * tw * e);
    ctx.fill();
  }

  // Center medallion with the first call of that day
  const me = easeOutCubic(seg(p, 0.24, 0.46));
  ctx.save();
  ctx.globalAlpha = me;
  ctx.beginPath();
  ctx.arc(cx, cy, 112, 0, TAU);
  const med = ctx.createRadialGradient(cx, cy - 30, 12, cx, cy, 116);
  med.addColorStop(0, 'rgba(255,255,255,0.96)');
  med.addColorStop(1, 'rgba(226,232,240,0.96)');
  ctx.fillStyle = med;
  ctx.fill();
  ctx.strokeStyle = 'rgba(37,99,235,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  const country = countryOf(m.country, env);
  const callSize = fitSize(ctx, m.call, 180, 36, FONT.mono, 700, 22);
  drawText(ctx, m.call, cx, cy - 34, {
    size: callSize,
    family: FONT.mono,
    weight: 700,
    color: C.amber,
    alpha: me,
    align: 'center',
  });
  drawText(ctx, country || '', cx, cy + 10, {
    size: 24,
    family: FONT.serif,
    weight: 500,
    color: C.cream,
    alpha: 0.72 * me,
    align: 'center',
  });
  // small signal glyph
  drawSignalMark(ctx, cx, cy + 58, 24, C.cream, 0.5 * me);

  // Narrative
  const be = easeOutCubic(seg(p, 0.42, 0.58));
  const body = tr(lang, `scenes.moment.${m.kind}.body`, {
    date: formatDate(m.date, lang, 'long'),
    count: formatInt(lang, m.qsoCount),
    call: m.call,
  });
  const after = drawParagraph(ctx, body, M, 1414, 880, {
    size: isZh ? 34 : 29,
    weight: 500,
    family: FONT.serif,
    color: C.cream,
    alpha: 0.92 * be,
    lineHeight: isZh ? 56 : 45,
    maxLines: 4,
  });
  const note = tr(lang, `scenes.moment.${m.kind}.note`, {
    call: m.call,
    countryPart: country ? tr(lang, 'scenes.moment.countryPart', { country }) : '',
  });
  drawParagraph(ctx, note, M, Math.max(after.y + 16, 1630), 880, {
    size: isZh ? 29 : 25,
    weight: 500,
    family: FONT.serif,
    color: C.amber,
    alpha: 0.86 * easeOutCubic(seg(p, 0.5, 0.66)),
    lineHeight: isZh ? 45 : 38,
  });

  drawChrome(env);
}
