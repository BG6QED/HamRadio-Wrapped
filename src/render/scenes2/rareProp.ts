import { M, TAU, countUp, drawEyebrow } from './shared';
import { geoOrthographic } from 'd3-geo';
import { C, FONT, type SceneEnv, clamp01, easeInOutCubic, easeOutCubic, seg } from '../core';
import { amberGradient, drawBackdrop, drawChrome, drawHeading, drawHeroNumber, drawParagraph, drawPill, drawText, fitSize, setFont, spacedText } from '../draw';
import { drawGlobeBase } from '../scenes1';
import { type RarePropKind } from '../../types';
import { RARE_PALETTE, RARE_ROUTE, drawMoonSphere, drawRareScene, rareContactLabel, rareHeroGradient } from '../rareArt';
import { drawWavefronts } from '../wave';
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
    // Earth → Moon → Earth: straight radio legs between two stations on Earth.
    const earthC: [number, number] = [232, 1128];
    const nodeR = 126;
    const moonC: [number, number] = [812, 850];
    const moonR = 78;
    const ptA: [number, number] = [
      earthC[0] + nodeR * Math.cos((-70 * Math.PI) / 180),
      earthC[1] + nodeR * Math.sin((-70 * Math.PI) / 180),
    ];
    const ptB: [number, number] = [
      earthC[0] + nodeR * Math.cos((40 * Math.PI) / 180),
      earthC[1] + nodeR * Math.sin((40 * Math.PI) / 180),
    ];
    // One specular reflection point on the lunar limb, facing both stations.
    const midPt: [number, number] = [(ptA[0] + ptB[0]) / 2, (ptA[1] + ptB[1]) / 2];
    const midLen = Math.hypot(midPt[0] - moonC[0], midPt[1] - moonC[1]) || 1;
    const hitP: [number, number] = [
      moonC[0] + ((midPt[0] - moonC[0]) / midLen) * (moonR + 3),
      moonC[1] + ((midPt[1] - moonC[1]) / midLen) * (moonR + 3),
    ];

    const up = easeInOutCubic(seg(p, 0.16, 0.44));
    const down = easeInOutCubic(seg(p, 0.48, 0.74));

    // Earth + Moon first so both straight legs land cleanly on their rims.
    ctx.save();
    ctx.globalAlpha *= easeOutCubic(seg(p, 0.08, 0.3));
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
    ctx.restore();

    ctx.save();
    ctx.globalAlpha *= easeOutCubic(seg(p, 0.1, 0.32));
    drawMoonSphere(ctx, moonC[0], moonC[1], moonR, { ring: 'rgba(15,23,42,0.10)' });
    drawPill(ctx, 'MOON', moonC[0] - 44, moonC[1] + moonR + 24, {
      size: 17,
      height: 36,
      paddingX: 14,
      bg: 'rgba(255,255,255,0.88)',
      border: 'rgba(15,23,42,0.3)',
      color: C.cream,
      tracking: 2.4,
    });
    ctx.restore();

    // Wavefronts meet at the single lunar reflection point:
    // your station → Moon, Moon → their station.
    const flow = p * 2.2;
    drawWavefronts(ctx, ptA, hitP, up, {
      color: '#2563EB',
      gap: 24,
      spread: 0.082,
      width: 3.0,
      alpha: 0.95,
      floor: 0.24,
      glow: 12,
      flow,
      wash: 1.5,
      tip: true,
    });
    drawWavefronts(ctx, hitP, ptB, down, {
      color: '#0EA5E9',
      gap: 24,
      spread: 0.082,
      width: 3.0,
      alpha: 0.95,
      floor: 0.24,
      glow: 12,
      flow,
      wash: 1.5,
      tip: true,
    });

    // Reflection flash on the lunar limb.
    const flash = seg(p, 0.42, 0.58);
    if (flash > 0 && flash < 1) {
      ctx.save();
      for (let k = 0; k < 2; k++) {
        const ph = clamp01(flash - k * 0.16);
        if (ph <= 0 || ph >= 1) continue;
        ctx.globalAlpha = (1 - ph) * 0.55;
        ctx.beginPath();
        ctx.arc(hitP[0], hitP[1], 8 + ph * 30, 0, TAU);
        ctx.strokeStyle = '#60A5FA';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.restore();
    }

    // Station markers on Earth: A = you, B = the other operator.
    const stationDot = (pt: [number, number], color: string, letter: string, badgeDx: number) => {
      ctx.save();
      ctx.globalAlpha *= easeOutCubic(seg(p, 0.16, 0.34));
      ctx.beginPath();
      ctx.arc(pt[0], pt[1], 9, 0, TAU);
      ctx.fillStyle = 'rgba(255,255,255,0.96)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(pt[0], pt[1], 5.2, 0, TAU);
      ctx.fillStyle = color;
      ctx.fill();
      const bx = pt[0] + badgeDx;
      const by = pt[1] + (badgeDx < 0 ? -6 : 6);
      ctx.beginPath();
      ctx.arc(bx, by, 11, 0, TAU);
      ctx.fillStyle = 'rgba(255,255,255,0.94)';
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      drawText(ctx, letter, bx, by - 8, { size: 13, family: FONT.mono, weight: 700, color, align: 'center' });
      ctx.restore();
    };
    stationDot(ptA, '#2563EB', 'A', -26);
    stationDot(ptB, '#0EA5E9', 'B', 28);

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
