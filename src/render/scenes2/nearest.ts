import { M, TAU, drawEyebrow } from './shared';
import { C, FONT, type SceneEnv, clamp01, easeOutCubic, easeOutQuint, hexToRgba, seg } from '../core';
import {
  drawBackdrop,
  drawChrome,
  drawGlow,
  drawGlowDot,
  drawHeading,
  drawParagraph,
  drawText,
  fillRoundRect,
  fitSize,
  strokeRoundRect,
} from '../draw';
import { tr } from '../../lib/i18n';
import { distanceParts, formatDate, formatDistance } from '../../lib/format';

export function drawNearest(env: SceneEnv): void {
  const { ctx, W, p, data, lang, isZh } = env;
  const n = data.nearest;
  if (!n) return;
  drawBackdrop(env, { seed: 171, beaconX: W * 0.5, beaconY: 0.55, warmAlpha: 0.16, coolAlpha: 0.08, rings: false, grid: true });
  if (env.backdropOnly) return;
  drawEyebrow(env);

  drawHeading(env, tr(lang, 'scenes.nearest.title'), M, 194, W - M * 2, {
    baseSize: isZh ? 84 : 64,
    weight: 800,
    family: isZh ? FONT.serif : FONT.display,
    lineHeightRatio: isZh ? 1.24 : 1.12,
  });

  // Hero distance
  const d = distanceParts(n.distanceKm, lang);
  const he = easeOutQuint(seg(p, 0.08, 0.3));
  ctx.save();
  ctx.globalAlpha = clamp01(0.1 + he);
  ctx.translate(0, (1 - he) * 26);
  drawText(ctx, tr(lang, 'scenes.nearest.distance'), M, 446, {
    size: isZh ? 24 : 19,
    family: isZh ? FONT.serif : FONT.mono,
    weight: 600,
    color: C.muted,
    alpha: 0.9,
  });
  const valueSize = 136;
  const valStr = he > 0.05 ? (d.value * he).toLocaleString('en-US', { maximumFractionDigits: 0 }) : '0';
  drawText(ctx, valStr, M - 4, 480, {
    size: valueSize,
    family: FONT.display,
    weight: 800,
    color: '#F97316',
  });
  ctx.save();
  ctx.font = `800 ${valueSize}px ${FONT.display}`;
  const vw = Math.min(ctx.measureText(valStr).width, W - M * 2 - 120);
  ctx.restore();
  drawText(ctx, d.unit, M + vw + 16, 480 + valueSize * 0.58, {
    size: isZh ? 40 : 30,
    family: isZh ? FONT.serif : FONT.mono,
    weight: 700,
    color: '#F97316',
    alpha: 0.9,
  });
  ctx.restore();

  drawParagraph(ctx, tr(lang, 'scenes.nearest.body', { distance: formatDistance(n.distanceKm, lang) }), M, 640, W - M * 2, {
    size: isZh ? 29 : 24,
    family: isZh ? FONT.serif : FONT.sans,
    weight: 500,
    color: C.muted,
    alpha: 0.9 * easeOutCubic(seg(p, 0.18, 0.34)),
    lineHeight: isZh ? 45 : 37,
    maxLines: 2,
  });

  // Local radar: concentric rings with two stations very close together.
  const cx = W / 2;
  const cy = 1066;
  const bloom = easeOutCubic(seg(p, 0.16, 0.56));
  drawGlow(ctx, cx, cy, 250, '#F59E0B', 0.16 * bloom);
  for (let i = 0; i < 4; i++) {
    const rr = 78 + i * 62;
    ctx.save();
    ctx.globalAlpha = 0.36 * bloom * (1 - i * 0.16);
    ctx.strokeStyle = hexToRgba('#F97316', 0.42);
    ctx.lineWidth = i === 0 ? 2 : 1.4;
    ctx.setLineDash(i % 2 === 0 ? [] : [4, 10]);
    ctx.beginPath();
    ctx.arc(cx, cy, rr * (0.86 + 0.14 * bloom), 0, TAU);
    ctx.stroke();
    ctx.restore();
  }
  // Rotating sweep line
  const sweep = (p * 2.4) % 1;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(sweep * TAU);
  const sg = ctx.createLinearGradient(0, 0, 220, 0);
  sg.addColorStop(0, hexToRgba('#F97316', 0));
  sg.addColorStop(1, hexToRgba('#F97316', 0.3 * bloom));
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, 190, -0.38, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  const home: [number, number] = [cx - 44, cy + 26];
  const other: [number, number] = [cx + 52, cy - 30];
  const pe = easeOutCubic(seg(p, 0.3, 0.5));
  if (pe > 0) {
    ctx.save();
    ctx.globalAlpha = pe;
    ctx.strokeStyle = hexToRgba('#F97316', 0.85);
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.setLineDash([2, 9]);
    ctx.beginPath();
    ctx.moveTo(home[0], home[1]);
    ctx.lineTo(home[0] + (other[0] - home[0]) * pe, home[1] + (other[1] - home[1]) * pe);
    ctx.stroke();
    ctx.restore();
  }
  // Home node
  drawGlowDot(ctx, home[0], home[1], 9, '#2563EB', 0.95);
  drawGlowDot(ctx, home[0], home[1], 22, '#2563EB', 0.18);
  drawText(ctx, tr(lang, 'scenes.nearest.you'), home[0], home[1] + 46, {
    size: isZh ? 22 : 17,
    family: isZh ? FONT.serif : FONT.mono,
    weight: 600,
    color: '#2563EB',
    align: 'center',
  });
  // Closest station node
  const oe = easeOutCubic(seg(p, 0.36, 0.54));
  if (oe > 0) {
    drawGlowDot(ctx, other[0], other[1], 10 * oe, '#F97316', 0.95);
    drawGlowDot(ctx, other[0], other[1], 26 * oe, '#F97316', 0.22);
    const cs = fitSize(ctx, n.call, 300, 34, FONT.mono, 700, 20);
    drawText(ctx, n.call, other[0], other[1] - 42, {
      size: cs,
      family: FONT.mono,
      weight: 700,
      color: C.cream,
      align: 'center',
      alpha: oe,
    });
  }

  // Bottom contact card
  const ce = easeOutQuint(seg(p, 0.42, 0.64));
  if (ce > 0) {
    const cardX = M;
    const cardY = 1384;
    const cardW = W - M * 2;
    const cardH = 244;
    ctx.save();
    ctx.globalAlpha = clamp01(ce);
    ctx.translate(0, (1 - ce) * 24);
    fillRoundRect(ctx, cardX, cardY, cardW, cardH, 28, 'rgba(255,255,255,0.82)');
    strokeRoundRect(ctx, cardX, cardY, cardW, cardH, 28, 'rgba(15,23,42,0.09)', 1.2);
    fillRoundRect(ctx, cardX + 28, cardY + 28, 38, 5, 2.5, '#F97316');
    drawText(ctx, tr(lang, 'scenes.nearest.closest'), cardX + 28, cardY + 62, {
      size: isZh ? 22 : 17,
      family: isZh ? FONT.serif : FONT.mono,
      weight: 600,
      color: C.muted,
      alpha: 0.95,
    });
    const callSize = fitSize(ctx, n.call, cardW - 56, 60, FONT.mono, 700, 34);
    drawText(ctx, n.call, cardX + 28, cardY + 108, {
      size: callSize,
      family: FONT.mono,
      weight: 700,
      color: C.cream,
    });
    const subParts = [
      n.country || '',
      n.grid || '',
      tr(lang, 'scenes.nearest.bandMode', { band: n.band || '—', mode: (n.mode || '—').toUpperCase() }),
      formatDate(n.qsoDate, lang, 'long'),
    ].filter(Boolean);
    drawText(ctx, subParts.join('  ·  '), cardX + 28, cardY + 186, {
      size: isZh ? 22 : 18,
      family: isZh ? FONT.serif : FONT.sans,
      weight: 500,
      color: C.muted,
      alpha: 0.9,
    });
    drawText(ctx, formatDistance(n.distanceKm, lang), cardX + cardW - 28, cardY + 84, {
      size: isZh ? 32 : 27,
      family: FONT.display,
      weight: 800,
      color: '#F97316',
      align: 'right',
    });
    ctx.restore();
  }

  drawChrome(env);
}
