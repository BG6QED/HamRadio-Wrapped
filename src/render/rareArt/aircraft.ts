import { type Pt, TAU, drawBeam, drawBounceRings, drawStationSilhouette, quadAt, sceneCaption, sceneFooter, seg01 } from './shared';
import { FONT, easeInOutCubic, mulberry32 } from '../core';
import { drawGlow, drawText } from '../draw';

export function drawCloud(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, alpha: number): void {
  ctx.save();
  ctx.globalAlpha *= alpha;
  const puffs: Array<[number, number, number, number]> = [
    [-54, 4, 36, 20],
    [-18, -12, 42, 26],
    [24, -8, 38, 23],
    [58, 6, 30, 17],
    [-78, 12, 26, 14],
    [0, 12, 32, 16],
  ];
  for (const [ox, oy, rx, ry] of puffs) {
    ctx.beginPath();
    ctx.ellipse(cx + ox * s, cy + oy * s, rx * s, ry * s, 0, 0, TAU);
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.fill();
  }
  // Soft blue underside.
  const g = ctx.createLinearGradient(0, cy - 18 * s, 0, cy + 28 * s);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(1, 'rgba(30,64,175,0.18)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 12 * s, 90 * s, 22 * s, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

export function drawAircraftScene(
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
  sky.addColorStop(0, '#0B3B5E');
  sky.addColorStop(0.34, '#0284C7');
  sky.addColorStop(0.66, '#38BDF8');
  sky.addColorStop(0.86, '#BAE6FD');
  sky.addColorStop(1, '#E0F2FE');
  ctx.fillStyle = sky;
  ctx.fillRect(x, y, w, h);

  // Warm sun halo in the upper left.
  drawGlow(ctx, X(0.16), Y(0.15), h * 0.48, '#FEF9C3', 0.55);
  ctx.save();
  ctx.beginPath();
  ctx.arc(X(0.16), Y(0.15), 26 * S, 0, TAU);
  ctx.fillStyle = 'rgba(254,249,195,0.92)';
  ctx.fill();
  ctx.restore();

  // Clouds drifting slowly.
  drawCloud(ctx, X(0.82) + Math.sin(p * TAU) * 6 * S, Y(0.2), 0.5 * S, 0.34);
  drawCloud(ctx, X(0.16) + Math.sin(p * TAU + 1) * 8 * S, Y(0.62), 1.05 * S, 0.78);
  drawCloud(ctx, X(0.76) + Math.sin(p * TAU + 2) * 9 * S, Y(0.6), 0.72 * S, 0.55);
  drawCloud(ctx, X(0.46) + Math.sin(p * TAU + 3) * 5 * S, Y(0.78), 1.3 * S, 0.45);
  drawCloud(ctx, X(0.34) + Math.sin(p * TAU + 4) * 7 * S, Y(0.28), 0.48 * S, 0.34);

  // Flight corridor arc.
  const FA: Pt = [X(0.03), Y(0.27)];
  const FC: Pt = [X(0.5), Y(0.25)];
  const FB: Pt = [X(0.98), Y(0.62)];
  ctx.save();
  ctx.setLineDash([6 * S, 10 * S]);
  ctx.strokeStyle = 'rgba(255,255,255,0.62)';
  ctx.lineWidth = Math.max(1.4, 2 * S);
  ctx.beginPath();
  ctx.moveTo(FA[0], FA[1]);
  ctx.quadraticCurveTo(FC[0], FC[1], FB[0], FB[1]);
  ctx.stroke();
  ctx.restore();

  // Ground horizon skyline.
  const ground = ctx.createLinearGradient(0, Y(0.78), 0, y + h);
  ground.addColorStop(0, 'rgba(8,20,38,0)');
  ground.addColorStop(0.45, 'rgba(8,20,38,0.72)');
  ground.addColorStop(1, 'rgba(4,11,24,0.96)');
  ctx.fillStyle = ground;
  ctx.fillRect(x, Y(0.78), w, h * 0.22);
  ctx.fillStyle = '#081426';
  ctx.beginPath();
  ctx.moveTo(x, Y(0.868));
  ctx.quadraticCurveTo(X(0.18), Y(0.846), X(0.36), Y(0.862));
  ctx.quadraticCurveTo(X(0.55), Y(0.878), X(0.72), Y(0.855));
  ctx.quadraticCurveTo(X(0.88), Y(0.838), x + w, Y(0.862));
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
  ctx.fill();
  // A few rooftop windows.
  const rndW = mulberry32(404);
  for (let i = 0; i < 18; i++) {
    const wx = X(0.05 + rndW() * 0.9);
    const wy = Y(0.862 + rndW() * 0.07);
    ctx.fillStyle = `rgba(253,230,138,${0.25 + rndW() * 0.4})`;
    ctx.fillRect(wx, wy, 3.2 * S, 2.4 * S);
  }

  // Stations on the skyline.
  const stationSc = 0.86 * S;
  const leftBeacon = drawStationSilhouette(ctx, X(0.13), Y(0.868), stationSc, '#E2E8F0', '#FBBF24', p);
  const rightBeacon = drawStationSilhouette(ctx, X(0.87), Y(0.868), stationSc, '#E2E8F0', '#FBBF24', p);

  // Aircraft glides along the corridor.
  const t = 0.45 + 0.1 * easeInOutCubic(p);
  const pos = quadAt(FA, FC, FB, t);
  const pos2 = quadAt(FA, FC, FB, Math.min(1, t + 0.015));
  const ang = Math.atan2(pos2[1] - pos[1], pos2[0] - pos[0]);
  const L = 165 * S;
  const B: Pt = [pos[0], pos[1]];

  // Contrail behind the aircraft.
  const cTail = quadAt(FA, FC, FB, Math.max(0, t - 0.22));
  const trailG = ctx.createLinearGradient(cTail[0], cTail[1], pos[0], pos[1]);
  trailG.addColorStop(0, 'rgba(255,255,255,0)');
  trailG.addColorStop(0.6, 'rgba(255,255,255,0.34)');
  trailG.addColorStop(1, 'rgba(255,255,255,0.58)');
  ctx.save();
  ctx.strokeStyle = trailG;
  ctx.lineWidth = 9 * S;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cTail[0], cTail[1]);
  for (let i = 1; i <= 18; i++) {
    const pt = quadAt(FA, FC, FB, t - 0.22 + (0.22 * i) / 18);
    ctx.lineTo(pt[0], pt[1]);
  }
  ctx.stroke();
  ctx.restore();

  // Beams: station -> aircraft -> station, drawn under the airframe.
  const up = easeInOutCubic(seg01(p, 0.14, 0.42));
  const down = easeInOutCubic(seg01(p, 0.46, 0.74));
  const upC: Pt = [(leftBeacon[0] + B[0]) / 2 - w * 0.05, Math.min(leftBeacon[1], B[1]) - h * 0.06];
  const downC: Pt = [(B[0] + rightBeacon[0]) / 2 + w * 0.05, Math.min(rightBeacon[1], B[1]) - h * 0.04];
  drawBeam(ctx, leftBeacon, upC, B, up, '#FDE047', { scale: S, underlay: true });
  drawBeam(ctx, B, downC, rightBeacon, down, '#FFFFFF', { scale: S, underlay: true });
  drawBounceRings(ctx, B[0], B[1], Math.max(up, down), '#FB7185', p, S);

  // ---- Airliner (top view, banking along the corridor) ----
  ctx.save();
  ctx.translate(pos[0], pos[1]);
  ctx.rotate(ang);
  ctx.shadowColor = 'rgba(8,47,73,0.35)';
  ctx.shadowBlur = 26 * S;
  ctx.shadowOffsetY = 14 * S;

  // Main wings swept back.
  for (const sign of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(L * 0.2, sign * L * 0.05);
    ctx.lineTo(-L * 0.14, sign * L * 0.72);
    ctx.lineTo(-L * 0.32, sign * L * 0.72);
    ctx.lineTo(-L * 0.14, sign * L * 0.07);
    ctx.closePath();
    const wg = ctx.createLinearGradient(L * 0.2, sign * L * 0.05, -L * 0.3, sign * L * 0.72);
    wg.addColorStop(0, '#F8FAFC');
    wg.addColorStop(1, '#CBD5E1');
    ctx.fillStyle = wg;
    ctx.fill();
    ctx.strokeStyle = 'rgba(15,23,42,0.34)';
    ctx.lineWidth = 1.5 * S;
    ctx.stroke();
    // Coral winglet.
    ctx.beginPath();
    ctx.moveTo(-L * 0.14, sign * L * 0.72);
    ctx.lineTo(-L * 0.01, sign * L * 0.8);
    ctx.lineWidth = 5.5 * S;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#F43F5E';
    ctx.stroke();
    // Engine nacelle.
    ctx.save();
    ctx.translate(-L * 0.01, sign * L * 0.38);
    ctx.beginPath();
    ctx.ellipse(0, 0, L * 0.12, L * 0.055, 0, 0, TAU);
    ctx.fillStyle = '#1E293B';
    ctx.fill();
    ctx.strokeStyle = 'rgba(148,163,184,0.8)';
    ctx.lineWidth = 1.2 * S;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(L * 0.085, 0, L * 0.032, L * 0.045, 0, 0, TAU);
    ctx.fillStyle = '#F43F5E';
    ctx.fill();
    ctx.restore();
  }

  // Tailplanes.
  for (const sign of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(-L * 0.66, sign * L * 0.04);
    ctx.lineTo(-L * 0.86, sign * L * 0.3);
    ctx.lineTo(-L * 0.95, sign * L * 0.3);
    ctx.lineTo(-L * 0.84, sign * L * 0.04);
    ctx.closePath();
    ctx.fillStyle = '#FB7185';
    ctx.fill();
    ctx.strokeStyle = 'rgba(127,29,29,0.35)';
    ctx.lineWidth = 1.2 * S;
    ctx.stroke();
  }

  // Fuselage.
  const fuse = () => {
    ctx.beginPath();
    ctx.moveTo(L, 0);
    ctx.bezierCurveTo(L * 0.86, -L * 0.085, L * 0.44, -L * 0.12, -L * 0.16, -L * 0.115);
    ctx.bezierCurveTo(-L * 0.56, -L * 0.11, -L * 0.84, -L * 0.07, -L, -L * 0.025);
    ctx.quadraticCurveTo(-L * 1.035, 0, -L, L * 0.025);
    ctx.bezierCurveTo(-L * 0.84, L * 0.07, -L * 0.56, L * 0.11, -L * 0.16, L * 0.115);
    ctx.bezierCurveTo(L * 0.44, L * 0.12, L * 0.86, L * 0.085, L, 0);
    ctx.closePath();
  };
  fuse();
  const fg = ctx.createLinearGradient(0, -L * 0.13, 0, L * 0.13);
  fg.addColorStop(0, '#FFFFFF');
  fg.addColorStop(0.55, '#F1F5F9');
  fg.addColorStop(1, '#CBD5E1');
  ctx.fillStyle = fg;
  ctx.fill();
  ctx.strokeStyle = 'rgba(15,23,42,0.42)';
  ctx.lineWidth = 1.7 * S;
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  // Coral tail fin band.
  ctx.save();
  fuse();
  ctx.clip();
  ctx.fillStyle = '#F43F5E';
  ctx.fillRect(-L * 0.98, -L * 0.14, L * 0.2, L * 0.28);
  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  ctx.fillRect(-L * 0.795, -L * 0.14, L * 0.032, L * 0.28);
  // Fuselage seam.
  ctx.strokeStyle = 'rgba(148,163,184,0.35)';
  ctx.lineWidth = 1 * S;
  ctx.beginPath();
  ctx.moveTo(L * 0.56, 0);
  ctx.lineTo(-L * 0.72, 0);
  ctx.stroke();
  ctx.restore();

  // Cockpit glazing.
  ctx.beginPath();
  ctx.moveTo(L * 0.9, 0);
  ctx.quadraticCurveTo(L * 0.76, -L * 0.07, L * 0.68, -L * 0.045);
  ctx.lineTo(L * 0.66, L * 0.045);
  ctx.quadraticCurveTo(L * 0.76, L * 0.07, L * 0.9, 0);
  ctx.closePath();
  ctx.fillStyle = '#0F172A';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(L * 0.78, -L * 0.018, L * 0.045, L * 0.012, -0.2, 0, TAU);
  ctx.fillStyle = 'rgba(125,211,252,0.5)';
  ctx.fill();
  ctx.restore();

  // Labels.
  sceneCaption(ctx, 'AS · AIRCRAFT SCATTER', X(0.05), Y(0.055), S, '#F0F9FF');
  drawText(ctx, 'FL350 · 900 KM/H', X(0.95), Y(0.058), {
    size: 12.5 * S,
    family: FONT.mono,
    weight: 700,
    color: '#F0F9FF',
    align: 'right',
    tracking: 2 * S,
    alpha: 0.78,
  });
  sceneFooter(ctx, 'AS', x, w, y + h, S, '#E2E8F0', { left: 0.13, right: 0.87 });
}

/* ------------------------------------------------------------------ */
/* AUR · Aurora propagation                                           */
/* ------------------------------------------------------------------ */
