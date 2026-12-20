import { C, FONT, clamp01, easeOutCubic, hexToRgba, seg } from './core';
import { drawGlow, drawGlowDot, drawText, fitSize } from './draw';
const DEG = Math.PI / 180;

export interface NearestDialOpts {
  cx: number;
  cy: number;
  R: number;
  p: number;
  isZh: boolean;
  bearing?: number;
  sameGrid: boolean;
  call: string;
  youLabel: string;
  showCall?: boolean;
}

/**
 * Compass dial for the "nearest neighbour" card: a bezel with degree ticks,
 * the home dot at the centre and a bearing ray to the neighbour placed at the
 * true great-circle heading computed from the two grid locators.
 */
export function drawNearestDial(ctx: CanvasRenderingContext2D, o: NearestDialOpts): void {
  const { cx, cy, R, p, isZh, bearing, sameGrid, call, youLabel, showCall = true } = o;
  const bloom = easeOutCubic(seg(p, 0.18, 0.56));
  const hasDir = bearing !== undefined || sameGrid;

  drawGlow(ctx, cx, cy, R * 1.45, '#2563EB', 0.07 * bloom);

  // Outer bezel ring + faint inner ring
  ctx.save();
  ctx.globalAlpha *= clamp01(bloom);
  ctx.strokeStyle = 'rgba(37,99,235,0.22)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([2, 9]);
  ctx.strokeStyle = 'rgba(15,23,42,0.14)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.66, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Bezel ticks (every 5°, longer every 30°)
  ctx.save();
  ctx.globalAlpha *= clamp01(bloom);
  for (let i = 0; i < 72; i++) {
    const a = i * 5 * DEG - Math.PI / 2;
    const major = i % 6 === 0;
    const len = major ? 13 : i % 3 === 0 ? 8 : 5;
    const r0 = R - len;
    const r1 = R - 2;
    ctx.strokeStyle = major ? 'rgba(15,23,42,0.28)' : 'rgba(15,23,42,0.12)';
    ctx.lineWidth = major ? 1.6 : 1;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
  }
  ctx.restore();

  // Cardinal letters
  ctx.save();
  ctx.globalAlpha *= clamp01(bloom);
  const cardinals: Array<[string, number, number]> = [
    ['N', 0, -1],
    ['E', 1, 0],
    ['S', 0, 1],
    ['W', -1, 0],
  ];
  cardinals.forEach(([txt, ux0, uy0]) => {
    drawText(ctx, txt, cx + ux0 * (R + 30), cy + uy0 * (R + 30) - 9 + (uy0 > 0 ? 4 : 0), {
      size: 18,
      family: FONT.mono,
      weight: 700,
      color: txt === 'N' ? C.amber : C.muted,
      alpha: 0.85,
      align: 'center',
    });
  });
  ctx.restore();

  // Direction unit vector + ray length
  let ux = 0;
  let uy = -1;
  let L = R * 0.64;
  if (sameGrid) {
    ux = 0.62;
    uy = -0.78;
    L = R * 0.24;
  } else if (bearing !== undefined) {
    ux = Math.sin(bearing * DEG);
    uy = -Math.cos(bearing * DEG);
  }
  const ex = cx + ux * L;
  const ey = cy + uy * L;
  const pe = easeOutCubic(seg(p, 0.26, 0.54));

  // Bearing arc, measured clockwise from north
  if (!sameGrid && bearing !== undefined) {
    const ae = easeOutCubic(seg(p, 0.3, 0.58));
    ctx.save();
    ctx.globalAlpha *= ae;
    ctx.strokeStyle = hexToRgba('#F97316', 0.45);
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.42, -Math.PI / 2, -Math.PI / 2 + bearing * DEG * ae);
    ctx.stroke();
    ctx.restore();
  }

  // Ray + arrowhead
  if (hasDir && pe > 0) {
    const tx = cx + ux * L * pe;
    const ty = cy + uy * L * pe;
    const grad = ctx.createLinearGradient(cx, cy, ex, ey);
    grad.addColorStop(0, hexToRgba('#2563EB', 0.28));
    grad.addColorStop(0.45, hexToRgba('#2563EB', 0.88));
    grad.addColorStop(1, hexToRgba('#F97316', 0.95));
    ctx.save();
    ctx.strokeStyle = grad;
    ctx.lineWidth = sameGrid ? 2 : 3.2;
    ctx.lineCap = 'round';
    if (sameGrid) ctx.setLineDash([3, 6]);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.restore();

    if (!sameGrid && pe > 0.92) {
      const hs = 11;
      const pxp = -uy;
      const pyp = ux;
      const tipX = cx + ux * (L - 13);
      const tipY = cy + uy * (L - 13);
      const baseX = cx + ux * (L - 13 - hs);
      const baseY = cy + uy * (L - 13 - hs);
      ctx.save();
      ctx.globalAlpha *= clamp01(pe);
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(baseX + pxp * 6.5, baseY + pyp * 6.5);
      ctx.lineTo(baseX - pxp * 6.5, baseY - pyp * 6.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  // Home dot
  const he = easeOutCubic(seg(p, 0.12, 0.34));
  if (he > 0) {
    ctx.save();
    ctx.globalAlpha *= he;
    drawGlow(ctx, cx, cy, R * 0.28, '#2563EB', 0.26);
    drawGlowDot(ctx, cx, cy, 7, '#2563EB', 0.98);
    ctx.restore();
  }

  // Neighbour dot
  if (hasDir) {
    const oe = easeOutCubic(seg(p, 0.34, 0.56));
    if (oe > 0) {
      ctx.save();
      ctx.globalAlpha *= oe;
      drawGlowDot(ctx, ex, ey, 9, '#F97316', 0.98);
      ctx.restore();
    }
  }

  // "You are here" label sits behind the centre, away from the ray.
  if (he > 0) {
    const uAlign: CanvasTextAlign = sameGrid || Math.abs(ux) < 0.22 ? 'center' : ux > 0 ? 'right' : 'left';
    const ySize = isZh ? 19 : 15;
    drawText(ctx, youLabel, cx - ux * 28, cy - uy * 28 - ySize / 2 + 1, {
      size: ySize,
      family: isZh ? FONT.serif : FONT.mono,
      weight: 600,
      color: '#2563EB',
      alpha: 0.9 * he,
      align: uAlign,
    });
  }

  // Callsign label sits just past the neighbour dot.
  const ce = easeOutCubic(seg(p, 0.38, 0.58));
  if (ce > 0 && hasDir && showCall) {
    const cSize = fitSize(ctx, call, 240, 25, FONT.mono, 700, 17);
    const cAlign: CanvasTextAlign = Math.abs(ux) < 0.22 ? 'center' : ux > 0 ? 'left' : 'right';
    drawText(ctx, call, cx + ux * (L + 34), cy + uy * (L + 34) - cSize / 2 + 1, {
      size: cSize,
      family: FONT.mono,
      weight: 700,
      color: C.cream,
      alpha: ce,
      align: cAlign,
    });
  }
}
