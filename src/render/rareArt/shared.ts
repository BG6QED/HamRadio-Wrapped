import { type Lang, type RarePropContact, type RarePropKind } from '../../types';
import { tr } from '../../lib/i18n';
import { formatDate } from '../../lib/format';
import { localizeCountry } from '../../lib/countries';
import { FONT, clamp01, mulberry32 } from '../core';
import { drawGlow, drawGlowDot, drawText } from '../draw';

export const TAU = Math.PI * 2;

export type Pt = [number, number];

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

export function quadAt(a: Pt, c: Pt, b: Pt, t: number): Pt {
  const mt = 1 - t;
  return [
    mt * mt * a[0] + 2 * mt * t * c[0] + t * t * b[0],
    mt * mt * a[1] + 2 * mt * t * c[1] + t * t * b[1],
  ];
}

export function drawStars(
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

export function drawBeam(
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

export function drawBounceRings(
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
export function drawStationSilhouette(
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

export function sceneCaption(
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

export function sceneFooter(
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


export function seg01(p: number, a: number, b: number): number {
  if (b <= a) return p >= b ? 1 : 0;
  return clamp01((p - a) / (b - a));
}
