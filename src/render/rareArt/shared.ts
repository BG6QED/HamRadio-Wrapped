import { type Lang, type RarePropContact, type RarePropKind } from '../../types';
import { tr } from '../../lib/i18n';
import { formatDate } from '../../lib/format';
import { localizePlace } from '../../lib/countries';
import { FONT, clamp01, mulberry32 } from '../core';
import { drawGlow, drawGlowDot, drawText } from '../draw';
import { drawWavefronts } from '../wave';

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
    country: localizePlace(rare.country, only.call, lang) || tr(lang, 'common.unknownPlace'),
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

/**
 * A radio leg drawn as a cone of wavefronts radiating from `a` toward `b`.
 */
export function drawBeam(
  ctx: CanvasRenderingContext2D,
  a: Pt,
  b: Pt,
  progress: number,
  color: string,
  opts: { scale?: number; underlay?: boolean; flow?: number; gap?: number; spread?: number } = {},
): void {
  const S = opts.scale ?? 1;
  drawWavefronts(ctx, a, b, progress, {
    color,
    gap: opts.gap ?? 18 * S,
    spread: opts.spread ?? 0.13,
    width: Math.max(1.8, 2.6 * S),
    alpha: 0.95,
    floor: 0.22,
    glow: 11 * S,
    flow: opts.flow ?? 0,
    wash: 1,
    underlay: opts.underlay,
    glint: !opts.underlay,
    tip: true,
  });
}

/**
 * Vector Moon that matches the Earth globe's lighting: lit from the upper
 * left, soft terminator toward the lower right, rim light on the lit edge.
 * Maria and craters are drawn in local space so they never smear.
 */
export function drawMoonSphere(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  R: number,
  opts: { seed?: number; ring?: string; glow?: string; glowAlpha?: number } = {},
): void {
  const ring = opts.ring ?? 'rgba(15,23,42,0.12)';
  const seed = opts.seed ?? 77;

  drawGlow(ctx, cx, cy, R * 1.75, opts.glow ?? '#CBD5E1', opts.glowAlpha ?? 0.35);

  // Sphere body with a soft cast shadow.
  ctx.save();
  ctx.shadowColor = 'rgba(15,23,42,0.22)';
  ctx.shadowBlur = R * 0.45;
  ctx.shadowOffsetY = R * 0.14;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, TAU);
  const base = ctx.createRadialGradient(cx - R * 0.38, cy - R * 0.42, R * 0.05, cx, cy, R * 1.06);
  base.addColorStop(0, '#FFFFFF');
  base.addColorStop(0.3, '#F5F7FB');
  base.addColorStop(0.58, '#DDE4EF');
  base.addColorStop(0.82, '#B6C2D4');
  base.addColorStop(1, '#808DA4');
  ctx.fillStyle = base;
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, TAU);
  ctx.clip();

  // Maria — broad soft basaltic plains.
  const maria: Array<[number, number, number, number, number]> = [
    [-0.3, -0.26, 0.42, 0.3, 0.3],
    [0.1, -0.34, 0.28, 0.2, 0.24],
    [-0.02, 0.02, 0.36, 0.26, 0.26],
    [0.36, 0.1, 0.22, 0.2, 0.22],
    [-0.34, 0.22, 0.24, 0.2, 0.22],
    [0.16, 0.36, 0.24, 0.15, 0.18],
  ];
  maria.forEach(([mx, my, rx, ry, alpha], i) => {
    ctx.save();
    ctx.translate(cx + mx * R, cy + my * R);
    ctx.rotate((i - 2) * 0.35);
    ctx.scale(rx, ry);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
    g.addColorStop(0, `rgba(100,116,139,${alpha})`);
    g.addColorStop(0.55, `rgba(100,116,139,${alpha * 0.72})`);
    g.addColorStop(1, 'rgba(100,116,139,0)');
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, TAU);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.restore();
  });

  // Fine tonal specks.
  const rnd = mulberry32(seed);
  for (let i = 0; i < 26; i++) {
    const a = rnd() * TAU;
    const rr = Math.sqrt(rnd()) * R * 0.86;
    const px = cx + Math.cos(a) * rr;
    const py = cy + Math.sin(a) * rr;
    const cr = R * (0.014 + rnd() * 0.03);
    ctx.beginPath();
    ctx.arc(px, py, cr, 0, TAU);
    ctx.fillStyle = `rgba(100,116,139,${0.07 + rnd() * 0.08})`;
    ctx.fill();
  }
  // Rimmed craters: faint floor + sunlit upper-left arc.
  for (let i = 0; i < 9; i++) {
    const a = rnd() * TAU;
    const rr = Math.sqrt(rnd()) * R * 0.74;
    const px = cx + Math.cos(a) * rr;
    const py = cy + Math.sin(a) * rr;
    const cr = R * (0.04 + rnd() * 0.055);
    const cg = ctx.createRadialGradient(px - cr * 0.2, py - cr * 0.2, cr * 0.1, px, py, cr);
    cg.addColorStop(0, 'rgba(100,116,139,0.2)');
    cg.addColorStop(0.7, 'rgba(100,116,139,0.12)');
    cg.addColorStop(1, 'rgba(100,116,139,0)');
    ctx.beginPath();
    ctx.arc(px, py, cr, 0, TAU);
    ctx.fillStyle = cg;
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.arc(px, py, cr, Math.PI * 0.86, Math.PI * 1.72);
    ctx.strokeStyle = `rgba(255,255,255,${0.28 + rnd() * 0.22})`;
    ctx.lineWidth = Math.max(1, R * 0.016);
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();
  }

  // Terminator shade toward the lower right, matching the Earth's lighting.
  const shade = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
  shade.addColorStop(0, 'rgba(15,23,42,0)');
  shade.addColorStop(0.42, 'rgba(15,23,42,0)');
  shade.addColorStop(0.8, 'rgba(15,23,42,0.28)');
  shade.addColorStop(1, 'rgba(15,23,42,0.55)');
  ctx.fillStyle = shade;
  ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
  ctx.restore();

  // Rim light and hairline outline.
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R, Math.PI * 0.78, Math.PI * 1.68);
  ctx.strokeStyle = 'rgba(255,255,255,0.88)';
  ctx.lineWidth = Math.max(1.8, R * 0.035);
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, R - 1, Math.PI * 0.08, Math.PI * 0.52);
  ctx.strokeStyle = 'rgba(148,163,184,0.35)';
  ctx.lineWidth = Math.max(1, R * 0.02);
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, TAU);
  ctx.strokeStyle = ring;
  ctx.lineWidth = Math.max(1, R * 0.018);
  ctx.stroke();
  ctx.restore();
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
