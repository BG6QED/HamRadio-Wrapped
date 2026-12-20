import { type Pt, TAU, drawBeam, drawBounceRings, drawStars, drawStationSilhouette, quadAt, sceneCaption, sceneFooter, seg01 } from './shared';
import { FONT, clamp01, easeInOutCubic, easeOutCubic, mulberry32 } from '../core';
import { drawGlow, drawGlowDot, drawPill, drawText } from '../draw';

export function drawMeteorScene(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  p: number,
): void {
  const S = Math.min(w / 912, h / 588);
  const X = (t: number) => x + w * t;
  const Y = (t: number) => y + h * t;

  const sky = ctx.createLinearGradient(x, y, x + w * 0.85, y + h);
  sky.addColorStop(0, '#040714');
  sky.addColorStop(0.42, '#0B1436');
  sky.addColorStop(0.78, '#1C1A4C');
  sky.addColorStop(1, '#301B4A');
  ctx.fillStyle = sky;
  ctx.fillRect(x, y, w, h);

  // Faint galaxy band and warm horizon glow.
  ctx.save();
  ctx.translate(X(0.45), Y(0.38));
  ctx.rotate(-0.42);
  const band = ctx.createRadialGradient(0, 0, 10, 0, 0, w * 0.58);
  band.addColorStop(0, 'rgba(99,102,241,0.26)');
  band.addColorStop(0.5, 'rgba(56,189,248,0.10)');
  band.addColorStop(1, 'rgba(56,189,248,0)');
  ctx.scale(1, 0.36);
  ctx.fillStyle = band;
  ctx.beginPath();
  ctx.arc(0, 0, w * 0.58, 0, TAU);
  ctx.fill();
  ctx.restore();
  drawGlow(ctx, X(0.24), Y(0.72), h * 0.5, '#F59E0B', 0.14);
  drawGlow(ctx, X(0.74), Y(0.14), h * 0.42, '#6366F1', 0.24);

  drawStars(ctx, x, y, w, h, 150, 1201, p, 0.82);

  // Faint background streaks.
  const rndF = mulberry32(311);
  for (let i = 0; i < 5; i++) {
    const sx = X(0.1 + rndF() * 0.8);
    const sy = Y(0.05 + rndF() * 0.38);
    const len = (40 + rndF() * 70) * S;
    const ang = 2.25 + (rndF() - 0.5) * 0.25;
    const g = ctx.createLinearGradient(sx, sy, sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(1, 'rgba(224,242,254,0.28)');
    ctx.save();
    ctx.strokeStyle = g;
    ctx.lineWidth = Math.max(1, 1.4 * S);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
    ctx.stroke();
    ctx.restore();
  }

  // Two small companion meteors.
  const drawSmallMeteor = (aT: number, cT: number, bT: number, prog: number, alpha: number) => {
    if (prog <= 0.01) return;
    const a: Pt = [X(aT), Y(0.02)];
    const c: Pt = [X(cT), Y(0.14)];
    const b: Pt = [X(bT), Y(0.3)];
    const head = quadAt(a, c, b, prog);
    const tail = quadAt(a, c, b, Math.max(0, prog - 0.18));
    const g = ctx.createLinearGradient(tail[0], tail[1], head[0], head[1]);
    g.addColorStop(0, 'rgba(224,242,254,0)');
    g.addColorStop(0.7, 'rgba(191,219,254,0.7)');
    g.addColorStop(1, '#FFFFFF');
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = g;
    ctx.lineWidth = Math.max(2, 2.8 * S);
    ctx.lineCap = 'round';
    ctx.shadowColor = '#93C5FD';
    ctx.shadowBlur = 12 * S;
    ctx.beginPath();
    ctx.moveTo(tail[0], tail[1]);
    ctx.lineTo(head[0], head[1]);
    ctx.stroke();
    ctx.restore();
    drawGlowDot(ctx, head[0], head[1], Math.max(3, 4 * S), '#EFF6FF', 0.95);
  };
  drawSmallMeteor(0.42, 0.48, 0.28, 0.25 + 0.5 * easeOutCubic(seg01(p, 0.08, 0.55)), 0.85);
  drawSmallMeteor(0.98, 0.94, 0.84, 0.28 + 0.48 * easeOutCubic(seg01(p, 0.16, 0.66)), 0.7);

  // Main meteor: long curved trail with a bright head.
  const MA: Pt = [X(0.85), Y(0.015)];
  const MC: Pt = [X(0.53), Y(0.2)];
  const MB: Pt = [X(0.16), Y(0.68)];
  const mProg = easeOutCubic(seg01(p, 0.04, 0.78));
  const headT = 0.3 + 0.32 * mProg;
  const tailT = Math.max(0, headT - 0.36);
  const head = quadAt(MA, MC, MB, headT);
  const tail = quadAt(MA, MC, MB, tailT);

  // Broad pollen glow first.
  ctx.save();
  const glowGrad = ctx.createLinearGradient(tail[0], tail[1], head[0], head[1]);
  glowGrad.addColorStop(0, 'rgba(249,115,22,0)');
  glowGrad.addColorStop(0.55, 'rgba(249,115,22,0.32)');
  glowGrad.addColorStop(1, 'rgba(251,191,36,0.62)');
  ctx.strokeStyle = glowGrad;
  ctx.lineWidth = 30 * S;
  ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(249,115,22,0.85)';
  ctx.shadowBlur = 34 * S;
  ctx.beginPath();
  for (let i = 0; i <= 22; i++) {
    const pt = quadAt(MA, MC, MB, tailT + ((headT - tailT) * i) / 22);
    if (i === 0) ctx.moveTo(pt[0], pt[1]);
    else ctx.lineTo(pt[0], pt[1]);
  }
  ctx.stroke();
  ctx.restore();

  ctx.save();
  const coreGrad = ctx.createLinearGradient(tail[0], tail[1], head[0], head[1]);
  coreGrad.addColorStop(0, 'rgba(254,243,199,0)');
  coreGrad.addColorStop(0.45, 'rgba(253,230,138,0.85)');
  coreGrad.addColorStop(0.86, '#FFFBEB');
  coreGrad.addColorStop(1, '#FFFFFF');
  ctx.strokeStyle = coreGrad;
  ctx.lineWidth = Math.max(4, 7 * S);
  ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(253,224,71,0.9)';
  ctx.shadowBlur = 18 * S;
  ctx.beginPath();
  for (let i = 0; i <= 22; i++) {
    const pt = quadAt(MA, MC, MB, tailT + ((headT - tailT) * i) / 22);
    if (i === 0) ctx.moveTo(pt[0], pt[1]);
    else ctx.lineTo(pt[0], pt[1]);
  }
  ctx.stroke();
  ctx.restore();

  // Sparks shed behind the meteor head.
  const rnd = mulberry32(77);
  for (let i = 0; i < 14; i++) {
    const pt = quadAt(MA, MC, MB, Math.max(0, headT - 0.05 - rnd() * 0.28));
    const ox = (rnd() - 0.5) * 28 * S;
    const oy = (rnd() - 0.5) * 28 * S;
    ctx.beginPath();
    ctx.arc(pt[0] + ox, pt[1] + oy, (1 + rnd() * 2) * S, 0, TAU);
    ctx.fillStyle = `rgba(254,243,199,${0.35 + rnd() * 0.5})`;
    ctx.fill();
  }
  // Head glow + star flare.
  drawGlow(ctx, head[0], head[1], 54 * S, '#F59E0B', 0.8);
  drawGlowDot(ctx, head[0], head[1], Math.max(5, 8.5 * S), '#FFFBEB', 1);
  ctx.save();
  ctx.strokeStyle = 'rgba(255,251,235,0.9)';
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(1.4, 2 * S);
  ctx.beginPath();
  ctx.moveTo(head[0] - 26 * S, head[1] - 11 * S);
  ctx.lineTo(head[0] + 26 * S, head[1] + 11 * S);
  ctx.moveTo(head[0] + 6 * S, head[1] - 24 * S);
  ctx.lineTo(head[0] - 6 * S, head[1] + 24 * S);
  ctx.stroke();
  ctx.restore();

  // Rolling ridge + dark foreground.
  const hill = ctx.createLinearGradient(0, Y(0.78), 0, y + h);
  hill.addColorStop(0, '#0D1330');
  hill.addColorStop(0.5, '#070B1C');
  hill.addColorStop(1, '#02040C');
  ctx.fillStyle = hill;
  ctx.beginPath();
  ctx.moveTo(x, Y(0.84));
  ctx.bezierCurveTo(X(0.18), Y(0.78), X(0.32), Y(0.85), X(0.5), Y(0.82));
  ctx.bezierCurveTo(X(0.68), Y(0.79), X(0.82), Y(0.85), x + w, Y(0.81));
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.strokeStyle = 'rgba(148,163,184,0.16)';
  ctx.lineWidth = Math.max(1, 1.4 * S);
  ctx.beginPath();
  ctx.moveTo(x, Y(0.84));
  ctx.bezierCurveTo(X(0.18), Y(0.78), X(0.32), Y(0.85), X(0.5), Y(0.82));
  ctx.bezierCurveTo(X(0.68), Y(0.79), X(0.82), Y(0.85), x + w, Y(0.81));
  ctx.stroke();
  ctx.restore();

  // Stations + reflections.
  const groundY = Y(0.86);
  const stationSc = 0.86 * S;
  const leftBeacon = drawStationSilhouette(ctx, X(0.13), groundY, stationSc, '#CBD5E1', '#FBBF24', p);
  const rightBeacon = drawStationSilhouette(ctx, X(0.87), groundY, stationSc, '#CBD5E1', '#FBBF24', p);

  const P = quadAt(MA, MC, MB, 0.52);
  const up = easeInOutCubic(seg01(p, 0.16, 0.42));
  const down = easeInOutCubic(seg01(p, 0.46, 0.72));
  const upC: Pt = [(leftBeacon[0] + P[0]) / 2 - w * 0.06, Math.min(leftBeacon[1], P[1]) - h * 0.1];
  const downC: Pt = [(P[0] + rightBeacon[0]) / 2 + w * 0.06, Math.min(rightBeacon[1], P[1]) - h * 0.08];
  drawBeam(ctx, leftBeacon, upC, P, up, '#38BDF8', { scale: S });
  drawBeam(ctx, P, downC, rightBeacon, down, '#FDE68A', { scale: S });
  drawBounceRings(ctx, P[0], P[1], Math.max(up, down), '#FBBF24', p, S);

  // Labels.
  sceneCaption(ctx, 'MS · METEOR SCATTER', X(0.05), Y(0.055), S, '#E2E8F0');
  drawText(ctx, '80–125 KM', X(0.95), Y(0.058), {
    size: 12.5 * S,
    family: FONT.mono,
    weight: 700,
    color: '#FDE68A',
    align: 'right',
    tracking: 2 * S,
    alpha: 0.78,
  });
  drawPill(ctx, 'METEOR TRAIL', P[0], Math.max(Y(0.11), P[1] - 58 * S), {
    size: 12.5 * S,
    height: 30 * S,
    paddingX: 12 * S,
    bg: 'rgba(15,23,42,0.74)',
    border: 'rgba(253,230,138,0.55)',
    color: '#FDE68A',
    dotColor: '#F59E0B',
    family: FONT.mono,
    align: 'center',
    alpha: clamp01(up * 1.4),
    tracking: 1.5 * S,
  });
  sceneFooter(ctx, 'MS', x, w, y + h, S, '#CBD5E1', { left: 0.13, right: 0.87 });
}

/* ------------------------------------------------------------------ */
/* AS · Aircraft scatter                                              */
/* ------------------------------------------------------------------ */
