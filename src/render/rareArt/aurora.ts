import { type Pt, TAU, drawBeam, drawBounceRings, drawStars, drawStationSilhouette, sceneCaption, sceneFooter, seg01 } from './shared';
import { FONT, clamp01, easeInOutCubic, hexToRgba, mulberry32 } from '../core';
import { drawGlow, drawPill, drawText } from '../draw';

export function pineTree(ctx: CanvasRenderingContext2D, cx: number, baseY: number, height: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx, baseY - height);
  for (let i = 1; i <= 3; i++) {
    const yy = baseY - height + (height * i) / 3.3;
    const hw = (height * 0.16) + i * (height * 0.075);
    ctx.lineTo(cx + hw, yy);
    ctx.lineTo(cx + hw * 0.42, yy);
  }
  ctx.lineTo(cx + height * 0.06, baseY);
  ctx.lineTo(cx - height * 0.06, baseY);
  for (let i = 3; i >= 1; i--) {
    const yy = baseY - height + (height * i) / 3.3;
    const hw = (height * 0.16) + i * (height * 0.075);
    ctx.lineTo(cx - hw * 0.42, yy);
    ctx.lineTo(cx - hw, yy);
  }
  ctx.closePath();
  ctx.fill();
}

export function drawAuroraScene(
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

  const sky = ctx.createLinearGradient(0, y, 0, y + h);
  sky.addColorStop(0, '#020617');
  sky.addColorStop(0.34, '#06182E');
  sky.addColorStop(0.62, '#0A2B3A');
  sky.addColorStop(0.82, '#0C3A35');
  sky.addColorStop(1, '#061F1E');
  ctx.fillStyle = sky;
  ctx.fillRect(x, y, w, h);

  drawStars(ctx, x, y, w, h, 140, 1801, p, 0.72);

  // Aurora curtains: layered ribbons with slowly travelling folds.
  const ribbon = (
    base: number,
    height: number,
    phase: number,
    alpha: number,
    topColor: string,
    midColor: string,
  ) => {
    const N = 64;
    const topPts: Pt[] = [];
    const botPts: Pt[] = [];
    for (let i = 0; i <= N; i++) {
      const tx = i / N;
      const px = x + (tx * 1.12 - 0.06) * w;
      const wave =
        Math.sin(tx * Math.PI * 3.1 + phase + p * TAU) * 0.028 +
        Math.sin(tx * Math.PI * 6.4 - phase * 1.3 + p * TAU * 0.6) * 0.012;
      const gap =
        height +
        Math.sin(tx * Math.PI * 4.3 + phase * 0.8 + p * TAU * 0.7) * 0.055 +
        Math.sin(tx * Math.PI * 9 + phase) * 0.02;
      const ty = y + (base + wave) * h;
      topPts.push([px, ty]);
      botPts.push([px, ty + gap * h]);
    }
    const g = ctx.createLinearGradient(0, y + base * h - h * 0.08, 0, y + (base + height + 0.09) * h);
    g.addColorStop(0, hexToRgba(topColor, 0));
    g.addColorStop(0.16, hexToRgba(topColor, 0.55 * alpha));
    g.addColorStop(0.42, hexToRgba(midColor, 0.95 * alpha));
    g.addColorStop(0.72, hexToRgba('#2DD4BF', 0.6 * alpha));
    g.addColorStop(1, hexToRgba('#2DD4BF', 0));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.shadowColor = hexToRgba(midColor, 0.75 * alpha);
    ctx.shadowBlur = 24 * S;
    ctx.beginPath();
    topPts.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt[0], pt[1]) : ctx.lineTo(pt[0], pt[1])));
    for (let i = botPts.length - 1; i >= 0; i--) ctx.lineTo(botPts[i][0], botPts[i][1]);
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();
    ctx.restore();

    // Vertical ray striations inside the curtain.
    const rnd = mulberry32(900 + Math.round(phase * 100));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (let i = 0; i < 34; i++) {
      const tx = 0.02 + rnd() * 0.96;
      const idx = Math.floor(tx * N);
      const top = topPts[idx];
      const bot = botPts[idx];
      const sway = Math.sin(p * TAU + i * 0.9 + phase) * 5 * S;
      const rayG = ctx.createLinearGradient(0, top[1], 0, bot[1]);
      rayG.addColorStop(0, hexToRgba('#E0E7FF', 0));
      rayG.addColorStop(0.3, hexToRgba('#BBF7D0', 0.5 * alpha));
      rayG.addColorStop(0.7, hexToRgba('#6EE7B7', 0.32 * alpha));
      rayG.addColorStop(1, 'rgba(45,212,191,0)');
      ctx.strokeStyle = rayG;
      ctx.lineWidth = (1.2 + rnd() * 3.4) * S;
      ctx.beginPath();
      ctx.moveTo(top[0] + sway, top[1] + 4 * S);
      ctx.lineTo(bot[0] - sway * 0.5, bot[1] - 4 * S);
      ctx.stroke();
    }
    ctx.restore();
  };

  ribbon(0.16, 0.3, 0.4, 0.5, '#A78BFA', '#34D399');
  ribbon(0.23, 0.29, 1.8, 0.88, '#C4B5FD', '#22D3EE');
  ribbon(0.32, 0.24, 3.2, 0.74, '#A7F3D0', '#34D399');
  ribbon(0.45, 0.17, 4.6, 0.45, '#818CF8', '#2DD4BF');

  // Snowfield near the horizon with soft aurora reflection.
  const snow = ctx.createLinearGradient(0, Y(0.8), 0, y + h);
  snow.addColorStop(0, '#0E3A3C');
  snow.addColorStop(0.5, '#08262C');
  snow.addColorStop(1, '#031218');
  ctx.fillStyle = snow;
  ctx.fillRect(x, Y(0.8), w, h * 0.2);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  drawGlow(ctx, X(0.5), Y(0.84), w * 0.42, '#34D399', 0.24);
  ctx.restore();

  // Distant ridge and pines.
  ctx.fillStyle = '#041418';
  ctx.beginPath();
  ctx.moveTo(x, Y(0.83));
  ctx.quadraticCurveTo(X(0.22), Y(0.795), X(0.44), Y(0.822));
  ctx.quadraticCurveTo(X(0.68), Y(0.85), X(0.82), Y(0.815));
  ctx.quadraticCurveTo(X(0.92), Y(0.8), x + w, Y(0.83));
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
  ctx.fill();
  const rndT = mulberry32(555);
  for (let i = 0; i < 15; i++) {
    const tx = 0.22 + rndT() * 0.56;
    const th = (26 + rndT() * 42) * S;
    pineTree(ctx, X(tx), Y(0.845 + rndT() * 0.015), th, '#031116');
  }

  // Stations.
  const stationSc = 0.86 * S;
  const leftBeacon = drawStationSilhouette(ctx, X(0.13), Y(0.868), stationSc, '#D1FAE5', '#FBBF24', p);
  const rightBeacon = drawStationSilhouette(ctx, X(0.87), Y(0.868), stationSc, '#D1FAE5', '#FBBF24', p);

  const P: Pt = [X(0.5), Y(0.53)];
  const up = easeInOutCubic(seg01(p, 0.14, 0.42));
  const down = easeInOutCubic(seg01(p, 0.46, 0.74));
  const upC: Pt = [X(0.27), Y(0.54)];
  const downC: Pt = [X(0.73), Y(0.54)];
  drawBeam(ctx, leftBeacon, upC, P, up, '#5EEAD4', { scale: S });
  drawBeam(ctx, P, downC, rightBeacon, down, '#FDE68A', { scale: S });
  drawBounceRings(ctx, P[0], P[1], Math.max(up, down), '#6EE7B7', p, S);

  // Labels.
  sceneCaption(ctx, 'AUR · AURORA', X(0.05), Y(0.055), S, '#E2E8F0');
  drawText(ctx, '100–300 KM', X(0.95), Y(0.058), {
    size: 12.5 * S,
    family: FONT.mono,
    weight: 700,
    color: '#A7F3D0',
    align: 'right',
    tracking: 2 * S,
    alpha: 0.82,
  });
  drawPill(ctx, 'AURORA CURTAIN', P[0], Math.max(Y(0.2), P[1] - 58 * S), {
    size: 12.5 * S,
    height: 30 * S,
    paddingX: 12 * S,
    bg: 'rgba(4,20,26,0.74)',
    border: 'rgba(110,231,183,0.6)',
    color: '#A7F3D0',
    dotColor: '#34D399',
    family: FONT.mono,
    align: 'center',
    alpha: clamp01(up * 1.4),
    tracking: 1.5 * S,
  });
  sceneFooter(ctx, 'AUR', x, w, y + h, S, '#CBD5E1', { left: 0.13, right: 0.87 });
}
