import { M, TAU, countUp, drawEyebrow } from './shared';
import { C, FONT, type SceneEnv, easeInOutCubic, easeOutCubic, seg } from '../core';
import { amberGradient, drawBackdrop, drawChrome, drawGlow, drawGlowDot, drawHairline, drawHeading, drawHeroNumber, drawParagraph, drawText, fitSize, setFont } from '../draw';
import { tr } from '../../lib/i18n';
import { formatInt } from '../../lib/format';

/* ------------------------------------------------------------------ */
/* 11 · Year-over-year resonance (only shown for positive growth)      */
/* ------------------------------------------------------------------ */

export function cubicPoint(
  p0: [number, number],
  c1: [number, number],
  c2: [number, number],
  p1: [number, number],
  t: number,
): [number, number] {
  const mt = 1 - t;
  return [
    mt ** 3 * p0[0] + 3 * mt * mt * t * c1[0] + 3 * mt * t * t * c2[0] + t ** 3 * p1[0],
    mt ** 3 * p0[1] + 3 * mt * mt * t * c1[1] + 3 * mt * t * t * c2[1] + t ** 3 * p1[1],
  ];
}

export function drawResonance(env: SceneEnv): void {
  const { ctx, W, H, p, data, lang, isZh } = env;
  const yy = data.yearOverYear;
  if (!yy) return;
  drawBackdrop(env, { seed: 121, beaconX: W * 0.72, beaconY: H * 0.62, warmAlpha: 0.15, coolAlpha: 0.06, rings: false, grid: true });
  if (env.backdropOnly) return;
  drawEyebrow(env);

  drawHeading(env, tr(lang, 'scenes.resonance.title'), M, 200, W - M * 2, {
    baseSize: isZh ? 86 : 68,
    weight: 800,
    family: isZh ? FONT.serif : FONT.display,
    lineHeightRatio: isZh ? 1.24 : 1.1,
  });

  const deltaShown = countUp(yy.delta, p, 0.06, 0.32);
  const deltaText = `+${formatInt(lang, yy.delta)}`;
  const dSize = fitSize(ctx, deltaText, 560, 214, FONT.display, 800, 140);
  drawHeroNumber(ctx, `+${formatInt(lang, deltaShown)}`, M - 4, 466, dSize, { fill: amberGradient(ctx, 470, 680) });
  setFont(ctx, 800, dSize, FONT.display);
  const dw = ctx.measureText(deltaText).width;
  drawParagraph(ctx, tr(lang, 'scenes.resonance.unit'), M + dw + 26, 514, 330, {
    size: isZh ? 34 : 28,
    weight: 600,
    family: FONT.serif,
    color: C.cream,
    alpha: 0.92 * easeOutCubic(seg(p, 0.12, 0.32)),
    lineHeight: isZh ? 54 : 40,
  });

  const be = easeOutCubic(seg(p, 0.16, 0.34));
  const body = tr(lang, 'scenes.resonance.body', {
    prevYear: yy.prevYear,
    delta: formatInt(lang, yy.delta),
  });
  drawParagraph(ctx, body, M, 760, 880, {
    size: isZh ? 34 : 29,
    weight: 500,
    family: FONT.serif,
    color: C.cream,
    alpha: 0.9 * be,
    lineHeight: isZh ? 56 : 45,
  });

  // Slope chart
  const prevP: [number, number] = [258, 1226];
  const currP: [number, number] = [822, 1012];
  const baseY = 1340;
  [1040, 1136, 1226, 1318].forEach((gy) => {
    drawHairline(ctx, 130, gy, W - 130, gy, 'rgba(15,23,42,0.06)', 1, 1);
  });
  drawHairline(ctx, 130, baseY, W - 130, baseY, 'rgba(15,23,42,0.13)', 1.2, 0.8);
  // dashed stems
  ctx.save();
  ctx.setLineDash([4, 8]);
  ctx.strokeStyle = 'rgba(15,23,42,0.2)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(prevP[0], prevP[1] + 78);
  ctx.lineTo(prevP[0], baseY);
  ctx.moveTo(currP[0], currP[1] + 98);
  ctx.lineTo(currP[0], baseY);
  ctx.stroke();
  ctx.restore();

  const c1: [number, number] = [470, prevP[1]];
  const c2: [number, number] = [610, currP[1]];
  const lineIn = easeInOutCubic(seg(p, 0.2, 0.56));
  // soft ribbon
  ctx.save();
  if (lineIn > 0) {
    ctx.beginPath();
    ctx.moveTo(prevP[0], prevP[1]);
    const n = 40;
    for (let i = 1; i <= Math.round(n * lineIn); i++) {
      const pt = cubicPoint(prevP, c1, c2, currP, i / n);
      ctx.lineTo(pt[0], pt[1]);
    }
    ctx.strokeStyle = 'rgba(37,99,235,0.09)';
    ctx.lineWidth = 34;
    ctx.lineCap = 'round';
    ctx.stroke();
    // main curve
    ctx.beginPath();
    ctx.moveTo(prevP[0], prevP[1]);
    for (let i = 1; i <= Math.round(n * lineIn); i++) {
      const pt = cubicPoint(prevP, c1, c2, currP, i / n);
      ctx.lineTo(pt[0], pt[1]);
    }
    const lg = ctx.createLinearGradient(prevP[0], 0, currP[0], 0);
    lg.addColorStop(0, 'rgba(15,23,42,0.6)');
    lg.addColorStop(0.55, '#2563EB');
    lg.addColorStop(1, '#60A5FA');
    ctx.strokeStyle = lg;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.shadowColor = 'rgba(37,99,235,0.55)';
    ctx.shadowBlur = 18;
    ctx.stroke();
    if (lineIn < 1) {
      const tip = cubicPoint(prevP, c1, c2, currP, lineIn);
      drawGlowDot(ctx, tip[0], tip[1], 7, C.amber, 1);
    }
  }
  ctx.restore();

  // Nodes
  const n1 = easeOutCubic(seg(p, 0.12, 0.34));
  const n2 = easeOutCubic(seg(p, 0.48, 0.68));
  ctx.save();
  ctx.globalAlpha = n1;
  ctx.beginPath();
  ctx.arc(prevP[0], prevP[1], 76, 0, TAU);
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(15,23,42,0.38)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();
  const prevText = formatInt(lang, yy.prevTotal);
  drawText(ctx, prevText, prevP[0], prevP[1] - 22, {
    size: fitSize(ctx, prevText, 118, 42, FONT.display, 800, 26),
    family: FONT.display,
    weight: 800,
    color: C.cream,
    alpha: 0.92 * n1,
    align: 'center',
  });
  const prevLabel = `${tr(lang, 'scenes.resonance.prevLabel')} · ${yy.prevYear}`;
  drawText(ctx, prevLabel, prevP[0], prevP[1] - 126, {
    size: isZh ? 24 : 20,
    family: isZh ? FONT.serif : FONT.mono,
    weight: 500,
    color: C.muted,
    alpha: 0.82 * n1,
    align: 'center',
  });

  ctx.save();
  ctx.globalAlpha = n2;
  drawGlow(ctx, currP[0], currP[1], 210, C.amber, 0.22);
  ctx.beginPath();
  ctx.arc(currP[0], currP[1], 96 * (0.92 + 0.08 * n2), 0, TAU);
  ctx.fillStyle = amberGradient(ctx, currP[1] - 96, currP[1] + 96);
  ctx.fill();
  ctx.restore();
  const currText = formatInt(lang, data.totalQso);
  drawText(ctx, currText, currP[0], currP[1] - 28, {
    size: fitSize(ctx, currText, 150, 52, FONT.display, 800, 30),
    family: FONT.display,
    weight: 800,
    color: '#FFFFFF',
    alpha: n2,
    align: 'center',
  });
  drawText(ctx, `${tr(lang, 'scenes.resonance.currLabel')} · ${data.window.year ?? ''}`, currP[0], currP[1] - 146, {
    size: isZh ? 24 : 20,
    family: isZh ? FONT.serif : FONT.mono,
    weight: 600,
    color: C.amber,
    alpha: 0.95 * n2,
    align: 'center',
  });

  drawText(ctx, tr(lang, 'scenes.resonance.foot', { prev: formatInt(lang, yy.prevTotal), curr: formatInt(lang, data.totalQso) }), W / 2, 1402, {
    size: 22,
    family: isZh ? FONT.serif : FONT.mono,
    weight: 500,
    color: C.muted,
    alpha: 0.8 * easeOutCubic(seg(p, 0.5, 0.66)),
    align: 'center',
    tracking: 1.4,
  });

  drawChrome(env);
}
