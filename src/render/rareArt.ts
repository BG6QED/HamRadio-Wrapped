import type { Lang, RarePropContact, RarePropKind } from '../types';
import { tr } from '../lib/i18n';
import { formatDate } from '../lib/format';
import { localizeCountry } from '../lib/countries';
import { FONT, clamp01, easeInOutCubic, easeOutCubic, hexToRgba, mulberry32 } from './core';
import { drawGlow, drawGlowDot, drawPill, drawText } from './draw';

const TAU = Math.PI * 2;

type Pt = [number, number];

/** Technical route captions drawn as decorative labels on the rare-path cards. */
export const RARE_ROUTE: Record<RarePropKind, string> = {
  EME: 'EME  ·  EARTH — MOON — EARTH',
  MS: 'MS  ·  STATION — METEOR — STATION',
  AS: 'AS  ·  STATION — AIRCRAFT — STATION',
  AUR: 'AUR  ·  STATION — AURORA — STATION',
};

/** Short English captions used above the landscape illustration panel. */
export const RARE_PANEL_CAPTION: Record<RarePropKind, string> = {
  EME: 'EARTH — MOON — EARTH',
  MS: 'STATION — METEOR — STATION',
  AS: 'STATION — AIRCRAFT — STATION',
  AUR: 'STATION — AURORA — STATION',
};

/** Label for the ground end of the path: Earth for EME, a station otherwise. */
export const RARE_START_LABEL: Record<RarePropKind, string> = {
  EME: 'EARTH',
  MS: 'STATION',
  AS: 'STATION',
  AUR: 'STATION',
};

/** Node label drawn next to the reflecting medium. */
export const RARE_NODE_LABEL: Record<RarePropKind, string> = {
  EME: 'MOON',
  MS: 'METEOR',
  AS: 'AIRCRAFT',
  AUR: 'AURORA',
};

/** Colour identity per propagation card: hero numeral gradient and accent. */
export const RARE_PALETTE: Record<RarePropKind, { hero: [string, string, string]; accent: string }> = {
  EME: { hero: ['#3B82F6', '#6366F1', '#8B5CF6'], accent: '#6366F1' },
  MS: { hero: ['#EA580C', '#F59E0B', '#FBBF24'], accent: '#D97706' },
  AS: { hero: ['#0369A1', '#0EA5E9', '#38BDF8'], accent: '#0284C7' },
  AUR: { hero: ['#047857', '#10B981', '#34D399'], accent: '#059669' },
};


/** Card caption listing the contacts behind a rare propagation kind, with dates. */
export function rareContactLabel(
  rare: RarePropContact,
  lang: Lang,
  singleStyle: 'monthDay' | 'long' = 'monthDay',
): string {
  const entries = rare.entries && rare.entries.length ? rare.entries : [{ call: rare.call, date: rare.qsoDate }];
  if (entries.length > 1) {
    const shown = entries.slice(0, 4);
    const items = shown.map((entry) =>
      tr(lang, 'scenes.rareProp.contactItem', {
        call: entry.call,
        date: formatDate(entry.date, lang, 'monthDay'),
      }),
    );
    const more = entries.length > shown.length ? '  +' + String(entries.length - shown.length) : '';
    return items.join('  /  ') + more;
  }
  const only = entries[0];
  return tr(lang, 'scenes.rareProp.contact', {
    call: only.call,
    country: localizeCountry(rare.country, lang) || tr(lang, 'common.unknownPlace'),
    date: formatDate(only.date, lang, singleStyle),
  });
}

export function rareHeroGradient(ctx: CanvasRenderingContext2D, kind: RarePropKind, y0: number, y1: number): CanvasGradient {
  const [c0, c1, c2] = RARE_PALETTE[kind].hero;
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, c0);
  g.addColorStop(0.52, c1);
  g.addColorStop(1, c2);
  return g;
}

/* ------------------------------------------------------------------ */
/* Shared drawing helpers                                             */
/* ------------------------------------------------------------------ */

function quadAt(a: Pt, c: Pt, b: Pt, t: number): Pt {
  const mt = 1 - t;
  return [
    mt * mt * a[0] + 2 * mt * t * c[0] + t * t * b[0],
    mt * mt * a[1] + 2 * mt * t * c[1] + t * t * b[1],
  ];
}

function drawStars(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  count: number,
  seed: number,
  p: number,
  maxY = 1,
): void {
  const rnd = mulberry32(seed);
  for (let i = 0; i < count; i++) {
    const sx = x + rnd() * w;
    const sy = y + rnd() * h * maxY;
    const sr = (0.55 + rnd() * 1.5) * Math.min(w / 912, h / 588);
    const tw = 0.45 + 0.35 * Math.sin(p * Math.PI * 4 + i * 1.7 + rnd() * 3);
    const bright = 0.25 + rnd() * 0.55;
    ctx.save();
    ctx.globalAlpha = clamp01(bright * tw + 0.12);
    ctx.fillStyle = i % 11 === 0 ? '#FDE68A' : i % 7 === 0 ? '#7DD3FC' : '#E2E8F0';
    ctx.beginPath();
    ctx.arc(sx, sy, i % 17 === 0 ? sr * 1.7 : sr, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

function drawBeam(
  ctx: CanvasRenderingContext2D,
  a: Pt,
  c: Pt,
  b: Pt,
  progress: number,
  color: string,
  opts: { scale?: number; guide?: boolean; underlay?: boolean } = {},
): void {
  const S = opts.scale ?? 1;
  if (opts.guide !== false) {
    ctx.save();
    ctx.setLineDash([5 * S, 9 * S]);
    ctx.strokeStyle = 'rgba(226,232,240,0.26)';
    ctx.lineWidth = Math.max(1, 1.4 * S);
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.quadraticCurveTo(c[0], c[1], b[0], b[1]);
    ctx.stroke();
    ctx.restore();
  }
  if (progress <= 0.002) return;
  const steps = 44;
  const maxI = Math.max(1, Math.round(steps * progress));
  ctx.save();
  ctx.lineCap = 'round';
  if (opts.underlay) {
    ctx.strokeStyle = 'rgba(8,15,38,0.32)';
    ctx.lineWidth = Math.max(3.4, 7 * S);
    ctx.beginPath();
    for (let i = 0; i <= maxI; i++) {
      const pt = quadAt(a, c, b, (i / steps) * progress);
      if (i === 0) ctx.moveTo(pt[0], pt[1]);
      else ctx.lineTo(pt[0], pt[1]);
    }
    ctx.stroke();
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2.2, 3.6 * S);
  ctx.shadowColor = color;
  ctx.shadowBlur = 14 * S;
  ctx.beginPath();
  for (let i = 0; i <= maxI; i++) {
    const pt = quadAt(a, c, b, (i / steps) * progress);
    if (i === 0) ctx.moveTo(pt[0], pt[1]);
    else ctx.lineTo(pt[0], pt[1]);
  }
  ctx.stroke();
  ctx.shadowBlur = 0;
  // Small wavefront arcs trailing the packet.
  for (let k = 1; k <= 2; k++) {
    const t = progress - k * 0.06;
    if (t <= 0.03) continue;
    const pt = quadAt(a, c, b, t);
    const pt2 = quadAt(a, c, b, Math.min(1, t + 0.015));
    const ang = Math.atan2(pt2[1] - pt[1], pt2[0] - pt[0]);
    ctx.save();
    ctx.translate(pt[0], pt[1]);
    ctx.rotate(ang);
    ctx.globalAlpha = 0.55 - k * 0.17;
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.4, 2 * S);
    ctx.beginPath();
    ctx.arc(-10 * S, 0, 16 * S, -0.72, 0.72);
    ctx.stroke();
    ctx.restore();
  }
  const tip = quadAt(a, c, b, progress);
  const prev = quadAt(a, c, b, Math.max(0, progress - 0.02));
  const ang = Math.atan2(tip[1] - prev[1], tip[0] - prev[0]);
  ctx.translate(tip[0], tip[1]);
  ctx.rotate(ang);
  ctx.beginPath();
  ctx.moveTo(10 * S, 0);
  ctx.lineTo(-4 * S, 6 * S);
  ctx.lineTo(-4 * S, -6 * S);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
  drawGlowDot(ctx, tip[0], tip[1], Math.max(4.5, 5.5 * S), color, 0.95);
}

function drawBounceRings(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  visible: number,
  color: string,
  p: number,
  S: number,
): void {
  const a = clamp01(visible);
  if (a <= 0.01) return;
  ctx.save();
  for (let k = 0; k < 3; k++) {
    const t = (p * 1.15 + k / 3) % 1;
    const r = (10 + t * 46) * S;
    ctx.globalAlpha = (1 - t) * 0.62 * a;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TAU);
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.3, 1.9 * S);
    ctx.stroke();
  }
  ctx.restore();
  drawGlow(ctx, cx, cy, 42 * S, color, 0.55 * a);
  drawGlowDot(ctx, cx, cy, Math.max(4, 5.2 * S), '#FFFBEB', a);
  // Four-point flare.
  ctx.save();
  ctx.globalAlpha = a * 0.9;
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(1.3, 1.8 * S);
  const fl = 20 * S;
  ctx.beginPath();
  ctx.moveTo(cx - fl, cy);
  ctx.lineTo(cx + fl, cy);
  ctx.moveTo(cx, cy - fl);
  ctx.lineTo(cx, cy + fl);
  ctx.stroke();
  ctx.restore();
}

/** Small ground station silhouette (lattice tower + Yagi + shack). Returns the beacon point. */
function drawStationSilhouette(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  sc: number,
  body: string,
  accent: string,
  p: number,
): Pt {
  ctx.save();
  // Shack with a lit window.
  const cw = 32 * sc;
  const ch = 19 * sc;
  const hx = x + 7 * sc;
  ctx.fillStyle = body;
  ctx.fillRect(hx, groundY - ch, cw, ch);
  ctx.beginPath();
  ctx.moveTo(hx - 4 * sc, groundY - ch);
  ctx.lineTo(hx + cw * 0.48, groundY - ch - 11 * sc);
  ctx.lineTo(hx + cw + 4 * sc, groundY - ch);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#FBBF24';
  ctx.fillRect(hx + cw * 0.56, groundY - ch * 0.7, 6.5 * sc, 6.5 * sc);

  // Lattice tower.
  const tx = x - 16 * sc;
  const topY = groundY - 98 * sc;
  ctx.strokeStyle = body;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(1.4, 2.1 * sc);
  ctx.beginPath();
  ctx.moveTo(tx - 13 * sc, groundY);
  ctx.lineTo(tx - 2.5 * sc, topY);
  ctx.moveTo(tx + 13 * sc, groundY);
  ctx.lineTo(tx + 2.5 * sc, topY);
  ctx.stroke();
  ctx.lineWidth = Math.max(1, 1.4 * sc);
  for (let i = 0; i < 4; i++) {
    const t0 = i / 4;
    const t1 = (i + 1) / 4;
    const y0 = groundY + (topY - groundY) * t0;
    const y1 = groundY + (topY - groundY) * t1;
    const w0 = (13 - 10.5 * t0) * sc;
    const w1 = (13 - 10.5 * t1) * sc;
    ctx.beginPath();
    ctx.moveTo(tx - w0, y0);
    ctx.lineTo(tx + w0, y0);
    ctx.moveTo(tx - w0, y0);
    ctx.lineTo(tx + w1, y1);
    ctx.moveTo(tx + w0, y0);
    ctx.lineTo(tx - w1, y1);
    ctx.stroke();
  }

  // Mast and Yagi beam.
  ctx.lineWidth = Math.max(1.7, 2.3 * sc);
  ctx.beginPath();
  ctx.moveTo(tx, topY);
  ctx.lineTo(tx, topY - 18 * sc);
  ctx.stroke();
  ctx.lineWidth = Math.max(1.2, 1.7 * sc);
  for (let i = 0; i < 3; i++) {
    const yy = topY - 17 * sc + i * 6 * sc;
    const hw = (15 - i * 4) * sc;
    ctx.beginPath();
    ctx.moveTo(tx - hw, yy);
    ctx.lineTo(tx + hw, yy);
    ctx.stroke();
  }

  // Beacon and outward wavefronts.
  const bx = tx;
  const by = topY - 21 * sc;
  drawGlow(ctx, bx, by, 26 * sc, accent, 0.5);
  for (let k = 0; k < 2; k++) {
    const t = (p * 0.9 + k * 0.5) % 1;
    ctx.save();
    ctx.globalAlpha = (1 - t) * 0.6;
    ctx.beginPath();
    ctx.arc(bx, by, (8 + t * 28) * sc, Math.PI * 1.14, Math.PI * 1.86);
    ctx.strokeStyle = accent;
    ctx.lineWidth = Math.max(1.2, 1.8 * sc);
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();
  }
  drawGlowDot(ctx, bx, by, Math.max(2.4, 3.2 * sc), accent, 0.96);
  ctx.restore();
  return [bx, by];
}

function sceneCaption(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  S: number,
  color: string,
  align: CanvasTextAlign = 'left',
): void {
  drawText(ctx, text, x, y, {
    size: 13.5 * S,
    family: FONT.mono,
    weight: 700,
    color,
    align,
    tracking: 2.2 * S,
    alpha: 0.82,
  });
}

function sceneFooter(
  ctx: CanvasRenderingContext2D,
  kind: RarePropKind,
  x: number,
  w: number,
  bottom: number,
  S: number,
  color: string,
  labels: { left: number; right: number },
): void {
  drawText(ctx, 'STATION A', x + w * labels.left, bottom - 46 * S, {
    size: 11.5 * S,
    family: FONT.mono,
    weight: 700,
    color,
    align: 'center',
    tracking: 1.8 * S,
    alpha: 0.72,
  });
  drawText(ctx, 'STATION B', x + w * labels.right, bottom - 46 * S, {
    size: 11.5 * S,
    family: FONT.mono,
    weight: 700,
    color,
    align: 'center',
    tracking: 1.8 * S,
    alpha: 0.72,
  });
  drawText(ctx, RARE_ROUTE[kind], x + w / 2, bottom - 23 * S, {
    size: 12 * S,
    family: FONT.mono,
    weight: 600,
    color,
    align: 'center',
    tracking: 2.4 * S,
    alpha: 0.62,
  });
}

/* ------------------------------------------------------------------ */
/* MS · Meteor scatter                                                */
/* ------------------------------------------------------------------ */

function drawMeteorScene(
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

function drawCloud(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, alpha: number): void {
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

function drawAircraftScene(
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

function pineTree(ctx: CanvasRenderingContext2D, cx: number, baseY: number, height: number, color: string): void {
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

function drawAuroraScene(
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

function seg01(p: number, a: number, b: number): number {
  if (b <= a) return p >= b ? 1 : 0;
  return clamp01((p - a) / (b - a));
}

/**
 * Draws the complete art panel for one non-EME rare propagation kind inside
 * the given rectangle. Everything is driven by progress `p` so stills and
 * video frames stay deterministic.
 */
export function drawRareScene(
  ctx: CanvasRenderingContext2D,
  kind: RarePropKind,
  x: number,
  y: number,
  w: number,
  h: number,
  p: number,
): void {
  if (kind === 'EME') return;
  const S = Math.min(w / 912, h / 588);
  ctx.save();
  const r = 26 * S;
  ctx.beginPath();
  const rr = Math.min(r, w / 2, h / 2);
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
  ctx.clip();
  if (kind === 'MS') drawMeteorScene(ctx, x, y, w, h, p);
  else if (kind === 'AS') drawAircraftScene(ctx, x, y, w, h, p);
  else if (kind === 'AUR') drawAuroraScene(ctx, x, y, w, h, p);
  ctx.restore();
  // Crisp outer hairline so the panel sits cleanly on the cream card.
  ctx.save();
  const strokeR = Math.min(26 * S, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + strokeR, y);
  ctx.arcTo(x + w, y, x + w, y + h, strokeR);
  ctx.arcTo(x + w, y + h, x, y + h, strokeR);
  ctx.arcTo(x, y + h, x, y, strokeR);
  ctx.arcTo(x, y, x + w, y, strokeR);
  ctx.closePath();
  ctx.strokeStyle = hexToRgba('#0F172A', 0.14);
  ctx.lineWidth = Math.max(1.2, 1.5 * S);
  ctx.stroke();
  ctx.restore();
}
