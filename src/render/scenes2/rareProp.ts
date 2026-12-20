import { M, TAU, countUp, drawEyebrow } from './shared';
import { geoOrthographic } from 'd3-geo';
import { C, FONT, type SceneEnv, easeInOutCubic, easeOutCubic, hexToRgba, mulberry32, seg } from '../core';
import { amberGradient, drawBackdrop, drawChrome, drawGlow, drawGlowDot, drawHeading, drawHeroNumber, drawParagraph, drawPill, drawText, fitSize, setFont, spacedText } from '../draw';
import { drawGlobeBase } from '../scenes1';
import { type RarePropKind } from '../../types';
import { RARE_PALETTE, RARE_ROUTE, drawRareScene, rareContactLabel, rareHeroGradient } from '../rareArt';
import { tr } from '../../lib/i18n';
import { distanceParts, formatDistance, formatInt } from '../../lib/format';

/* ------------------------------------------------------------------ */
/* 7 · Rare propagation (EME Earth–Moon–Earth)                        */
/* ------------------------------------------------------------------ */

export function quadPoint(p0: [number, number], c: [number, number], p1: [number, number], t: number): [number, number] {
  const mt = 1 - t;
  return [mt * mt * p0[0] + 2 * mt * t * c[0] + t * t * p1[0], mt * mt * p0[1] + 2 * mt * t * c[1] + t * t * p1[1]];
}

export function drawQuadArc(
  ctx: CanvasRenderingContext2D,
  p0: [number, number],
  c: [number, number],
  p1: [number, number],
  progress: number,
  color: string,
  width: number,
): [number, number] | null {
  if (progress <= 0) return null;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.shadowColor = color;
  ctx.shadowBlur = 20;
  ctx.beginPath();
  const steps = 44;
  const end = Math.max(1, Math.round(steps * progress));
  let last: [number, number] = p0;
  for (let i = 0; i <= end; i++) {
    const t = (i / steps) * progress;
    const pt = quadPoint(p0, c, p1, t);
    if (i === 0) ctx.moveTo(pt[0], pt[1]);
    else ctx.lineTo(pt[0], pt[1]);
    last = pt;
  }
  ctx.stroke();
  ctx.restore();
  return last;
}

export function drawRareProp(env: SceneEnv, kind: RarePropKind = 'EME'): void {
  const { ctx, W, H, p, data, lang, isZh } = env;
  const rare = data.rareProps.find((r) => r.kind === kind);
  if (!rare) return;
  const isEme = kind === 'EME';
  const kindKey = kind.charAt(0) + kind.slice(1).toLowerCase();
  const kindName = tr(lang, `scenes.rareProp.kind${kindKey}`);
  const totalRare = data.rareProps.reduce((sum, r) => sum + r.count, 0);
  const distance = formatDistance(384_400 * 2, lang);
  const titleKey = isEme ? 'scenes.rareProp.title' : `scenes.rareProp.title${kindKey}`;
  const bodyKey = isEme
    ? rare.count > 1
      ? 'scenes.rareProp.bodyEmeMany'
      : 'scenes.rareProp.bodyEme'
    : `scenes.rareProp.body${kindKey}${rare.count > 1 ? 'Many' : 'One'}`;

  drawBackdrop(env, { seed: 81, beaconX: W * 0.78, beaconY: H * 0.45, warmAlpha: 0.12, coolAlpha: 0.1, rings: false, grid: false });
  if (env.backdropOnly) return;
  drawEyebrow(env);

  drawHeading(env, tr(lang, titleKey), M, 200, W - M * 2, {
    baseSize: isZh ? 86 : 68,
    weight: 800,
    family: isZh ? FONT.serif : FONT.display,
    lineHeightRatio: isZh ? 1.24 : 1.1,
  });

  let heroValue: string;
  let heroUnit: string;
  let caption: string;
  if (isEme) {
    const rt = distanceParts(384_400 * 2, lang);
    heroValue = formatInt(lang, countUp(rt.value, p, 0.08, 0.34));
    heroUnit = rt.unit;
    const unitLines = tr(lang, 'scenes.rareProp.unit').split('\n');
    caption = unitLines[unitLines.length - 1];
  } else {
    heroValue = formatInt(lang, countUp(rare.count, p, 0.08, 0.34));
    heroUnit = isZh
      ? tr(lang, 'scenes.rareProp.unitCount')
      : tr(lang, rare.count === 1 ? 'scenes.rareProp.unitContact' : 'scenes.rareProp.unitContacts');
    caption = isZh ? tr(lang, 'scenes.rareProp.captionOther', { kind: kindName }) : kindName;
  }
  const heroSize = fitSize(ctx, heroValue, 640, 146, FONT.display, 800, 96);
  const heroFill = isEme ? amberGradient(ctx, 484, 640) : rareHeroGradient(ctx, kind, 484, 640);
  drawHeroNumber(ctx, heroValue, M - 4, 480, heroSize, { fill: heroFill });
  setFont(ctx, 800, heroSize, FONT.display);
  const hw = ctx.measureText(heroValue).width;
  drawText(ctx, heroUnit, M + hw + 18, 480 + heroSize * 0.56, {
    size: isZh ? 42 : 30,
    family: isZh ? FONT.serif : FONT.mono,
    weight: 600,
    color: isEme ? C.cream : RARE_PALETTE[kind].accent,
    alpha: 0.9 * easeOutCubic(seg(p, 0.12, 0.32)),
  });
  const ce = easeOutCubic(seg(p, 0.14, 0.34));
  const captionSize = fitSize(ctx, caption, W - M * 2, isZh ? 46 : 38, isZh ? FONT.serif : FONT.display, 700, 26);
  drawText(ctx, caption, M, 666, {
    size: captionSize,
    family: isZh ? FONT.serif : FONT.display,
    weight: 700,
    color: C.cream,
    alpha: 0.92 * ce,
  });

  if (isEme) {
    // Earth → Moon → Earth diagram (kept for the Earth–Moon–Earth card).
    const earthC: [number, number] = [232, 1128];
    const nodeR = 126;
    const targetC: [number, number] = [812, 850];
    const targetR = 78;
    const anchorR = targetR;
    const a0: [number, number] = [earthC[0] + nodeR * Math.cos((-56 * Math.PI) / 180), earthC[1] + nodeR * Math.sin((-56 * Math.PI) / 180)];
    const a1: [number, number] = [targetC[0] + anchorR * Math.cos((152 * Math.PI) / 180), targetC[1] + anchorR * Math.sin((152 * Math.PI) / 180)];
    const aC: [number, number] = [528, 610];
    const b0: [number, number] = [targetC[0] + anchorR * Math.cos((108 * Math.PI) / 180), targetC[1] + anchorR * Math.sin((108 * Math.PI) / 180)];
    const b1: [number, number] = [earthC[0] + nodeR * Math.cos((-22 * Math.PI) / 180), earthC[1] + nodeR * Math.sin((-22 * Math.PI) / 180)];
    const bC: [number, number] = [556, 1244];

    // orbit guide
    ctx.save();
    ctx.setLineDash([3, 12]);
    ctx.strokeStyle = 'rgba(15,23,42,0.15)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(110, 1218);
    ctx.quadraticCurveTo(520, 520, 990, 800);
    ctx.stroke();
    ctx.restore();

    const up = easeInOutCubic(seg(p, 0.18, 0.44));
    const down = easeInOutCubic(seg(p, 0.46, 0.72));
    const upTip = drawQuadArc(ctx, a0, aC, a1, up, hexToRgba('#2563EB', 0.95), 4);
    const downTip = drawQuadArc(ctx, b0, bC, b1, down, hexToRgba('#0EA5E9', 0.92), 4);
    if (up > 0 && up < 1 && upTip) drawGlowDot(ctx, upTip[0], upTip[1], 6, C.amber, 1);
    if (down > 0 && down < 1 && downTip) drawGlowDot(ctx, downTip[0], downTip[1], 6, C.cyan, 1);
    if (up >= 1) drawGlowDot(ctx, a1[0], a1[1], 4.5, C.amber, 0.9);
    if (down >= 1) drawGlowDot(ctx, b1[0], b1[1], 4.5, C.cyan, 0.9);

    ctx.save();
    ctx.globalAlpha = easeOutCubic(seg(p, 0.08, 0.3));
    // Earth (orthographic globe)
    const eProj = geoOrthographic().rotate([-108, -22]).translate(earthC).scale(nodeR).clipAngle(90);
    drawGlobeBase(env, eProj, earthC[0], earthC[1], nodeR, p);
    drawPill(ctx, 'EARTH', earthC[0] - 52, earthC[1] + nodeR + 22, {
      size: 17,
      height: 36,
      paddingX: 14,
      bg: 'rgba(255,255,255,0.88)',
      border: 'rgba(14,165,233,0.34)',
      color: C.cyan,
      tracking: 2.4,
    });
    // Moon
    ctx.save();
    const me = easeOutCubic(seg(p, 0.1, 0.32));
    ctx.globalAlpha = me;
    drawGlow(ctx, targetC[0], targetC[1], 180, '#1E293B', 0.2);
    const mg = ctx.createRadialGradient(targetC[0] - 28, targetC[1] - 30, 6, targetC[0], targetC[1], targetR * 1.05);
    mg.addColorStop(0, '#0F172A');
    mg.addColorStop(0.45, '#64748B');
    mg.addColorStop(0.82, '#96918A');
    mg.addColorStop(1, '#5F6069');
    ctx.save();
    ctx.beginPath();
    ctx.arc(targetC[0], targetC[1], targetR, 0, TAU);
    ctx.fillStyle = mg;
    ctx.fill();
    ctx.clip();
    const rnd = mulberry32(77);
    for (let i = 0; i < 11; i++) {
      const a = rnd() * TAU;
      const rr = Math.sqrt(rnd()) * targetR * 0.82;
      const cr = 4 + rnd() * 13;
      const cx = targetC[0] + Math.cos(a) * rr;
      const cy = targetC[1] + Math.sin(a) * rr;
      ctx.beginPath();
      ctx.arc(cx, cy, cr, 0, TAU);
      ctx.fillStyle = `rgba(70,72,84,${0.1 + rnd() * 0.14})`;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx - cr * 0.24, cy - cr * 0.26, cr * 0.68, 0, TAU);
      ctx.fillStyle = 'rgba(255,249,232,0.10)';
      ctx.fill();
    }
    ctx.restore();
    ctx.save();
    ctx.beginPath();
    ctx.arc(targetC[0], targetC[1], targetR, 0, TAU);
    ctx.strokeStyle = 'rgba(255,248,232,0.42)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
    drawPill(ctx, 'MOON', targetC[0] - 44, targetC[1] + targetR + 24, {
      size: 17,
      height: 36,
      paddingX: 14,
      bg: 'rgba(255,255,255,0.88)',
      border: 'rgba(15,23,42,0.3)',
      color: C.cream,
      tracking: 2.4,
    });
    ctx.restore();
    ctx.restore();

    // Route labels
    const le = easeOutCubic(seg(p, 0.3, 0.5));
    spacedText(ctx, RARE_ROUTE[kind], W / 2, 728, {
      size: 17,
      tracking: 3.2,
      color: C.muted,
      alpha: 0.68 * le,
      align: 'center',
      family: FONT.mono,
    });
  } else {
    // Each non-EME propagation kind gets its own full-width illustrated scene.
    drawRareScene(ctx, kind, M, 742, W - M * 2, 590, p);
  }

  // Narrative
  const be = easeOutCubic(seg(p, 0.5, 0.66));
  const body = tr(lang, bodyKey, { count: formatInt(lang, rare.count), distance });
  const after = drawParagraph(ctx, body, M, 1354, 880, {
    size: isZh ? 34 : 29,
    weight: 500,
    family: FONT.serif,
    color: C.cream,
    alpha: 0.92 * be,
    lineHeight: isZh ? 56 : 45,
  });
  const contactLine = rareContactLabel(rare, lang);
  const contactSize = fitSize(ctx, contactLine, 860, 21, FONT.mono, 600, 12);
  drawPill(ctx, contactLine, M, after.y + 22, {
    size: contactSize,
    height: 46,
    bg: 'rgba(37,99,235,0.1)',
    border: 'rgba(37,99,235,0.34)',
    color: C.cream,
    dotColor: C.amber,
    alpha: 0.94 * be,
    family: FONT.mono,
    tracking: 1.2,
  });
  if (totalRare > 1) {
    drawText(ctx, tr(lang, 'scenes.rareProp.count', { count: totalRare }), M, 1652, {
      size: 24,
      family: isZh ? FONT.serif : FONT.mono,
      weight: 500,
      color: C.muted,
      alpha: 0.78 * be,
    });
  }

  drawChrome(env);
}
