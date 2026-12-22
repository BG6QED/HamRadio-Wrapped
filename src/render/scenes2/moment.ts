import { M, countUp, countryOf, drawEyebrow } from './shared';
import { C, FONT, type SceneEnv, clamp01, easeOutCubic, easeOutQuint, hexToRgba, seg } from '../core';
import { amberGradient, creamGradient, drawBackdrop, drawChrome, drawGlow, drawHeading, drawHeroNumber, drawParagraph, drawText, fitSize, spacedText } from '../draw';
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

  // Contact spotlight: the station you worked that day sits on a live
  // waveform — the trace of the QSO that lit up the frequency.
  const country = countryOf(m.country, env, m.call);
  const ge = easeOutCubic(seg(p, 0.18, 0.44));
  const contactLabel = tr(lang, 'scenes.moment.contactLabel');
  spacedText(ctx, isZh ? contactLabel : contactLabel.toUpperCase(), M, 916, {
    size: 20,
    tracking: 2.6,
    color: C.muted,
    alpha: 0.78 * ge,
    family: FONT.mono,
    weight: 600,
  });

  const callSize = fitSize(ctx, m.call, W - M * 2, 118, FONT.mono, 700, 56);
  ctx.save();
  ctx.translate(0, (1 - ge) * 22);
  ctx.globalAlpha *= clamp01(ge);
  drawHeroNumber(ctx, m.call, M - 4, 944, callSize, {
    fill: amberGradient(ctx, 944, 944 + callSize),
    family: FONT.mono,
    weight: 700,
    tracking: -callSize * 0.02,
  });
  ctx.restore();
  if (country) {
    drawText(ctx, country, M + 2, 1108, {
      size: isZh ? 34 : 30,
      family: isZh ? FONT.serif : FONT.sans,
      weight: 600,
      color: C.cream,
      alpha: 0.72 * ge,
    });
  }

  // Animated waveform + oscilloscope graticule
  const waveIn = easeOutCubic(seg(p, 0.26, 0.7));
  const wx0 = M;
  const ww = W - M * 2;
  const wy = 1218;
  ctx.save();
  ctx.globalAlpha = 0.55 * ge;
  ctx.strokeStyle = 'rgba(15,23,42,0.12)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(wx0, wy);
  ctx.lineTo(wx0 + ww, wy);
  for (let i = 0; i <= 8; i++) {
    const gx = wx0 + (ww * i) / 8;
    const tick = i % 4 === 0 ? 8 : 4;
    ctx.moveTo(gx, wy - tick);
    ctx.lineTo(gx, wy + tick);
  }
  ctx.stroke();
  ctx.restore();

  const waves = [
    { amp: 34, cycles: 5.5, phase: 0.2, width: 2.8, from: C.amber, to: C.cyan, alpha: 0.92, dir: 1 },
    { amp: 18, cycles: 9, phase: 1.9, width: 1.6, from: C.cyan, to: C.amber, alpha: 0.42, dir: -1 },
  ];
  waves.forEach((w, wi) => {
    const grad = ctx.createLinearGradient(wx0, 0, wx0 + ww, 0);
    grad.addColorStop(0, hexToRgba(w.from, 0.08));
    grad.addColorStop(0.2, hexToRgba(w.from, w.alpha));
    grad.addColorStop(0.8, hexToRgba(w.to, w.alpha));
    grad.addColorStop(1, hexToRgba(w.to, 0.08));
    ctx.save();
    ctx.strokeStyle = grad;
    ctx.lineWidth = w.width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    const steps = 200;
    const limit = Math.floor(steps * waveIn);
    let headX = wx0;
    let headY = wy;
    for (let i = 0; i <= limit; i++) {
      const t = i / steps;
      const env = Math.pow(Math.sin(Math.PI * t), 0.65) * waveIn;
      const y = wy + Math.sin(t * Math.PI * 2 * w.cycles + w.phase + p * 7 * w.dir) * w.amp * env;
      const x = wx0 + t * ww;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
      headX = x;
      headY = y;
    }
    ctx.stroke();
    if (wi === 0 && waveIn > 0.02 && waveIn < 0.995) {
      drawGlow(ctx, headX, headY, 32, C.cyan, 0.4);
      ctx.beginPath();
      ctx.arc(headX, headY, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = C.amber;
      ctx.fill();
    }
    ctx.restore();
  });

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
