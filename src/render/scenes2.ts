import { geoOrthographic } from 'd3-geo';
import {
  C,
  FONT,
  clamp01,
  easeInOutCubic,
  easeOutCubic,
  easeOutQuint,
  hexToRgba,
  mulberry32,
  seg,
  type SceneEnv,
} from './core';
import {
  amberGradient,
  creamGradient,
  drawBackdrop,
  drawChrome,
  drawGlow,
  drawGlowDot,
  drawHairline,
  drawHeading,
  drawHeroNumber,
  drawParagraph,
  drawPill,
  drawRadioRings,
  drawSignalMark,
  drawText,
  fillRoundRect,
  fitSize,
  roundRectPath,
  setFont,
  spacedText,
  strokeRoundRect,
  wrapLines,
} from './draw';
import { drawGlobeBase } from './scenes1';
import type { AwardImage } from '../types';
import { tr } from '../lib/i18n';
import {
  distanceParts,
  formatDate,
  formatDistance,
  formatInt,
  formatMonthName,
  formatMonthShort,
  isoToMs,
} from '../lib/format';
import { localizeCountry } from '../lib/countries';
import { contestLabel } from '../lib/contests';
import { awardRowsOf } from '../lib/honors';
import { RARE_PREFIX_MAX_RANK } from '../lib/rarePrefixes';

const M = 84;
const TAU = Math.PI * 2;

function drawEyebrow(env: SceneEnv): void {
  const { ctx, lang, scene, sceneIdx } = env;
  const label = tr(lang, `scenes.${scene.id}.label`);
  spacedText(ctx, env.isZh ? label : label.toUpperCase(), M, 140, {
    size: 21,
    tracking: 3.2,
    color: C.amber,
    alpha: 0.94,
    family: FONT.mono,
    weight: 600,
  });
  void sceneIdx;
}

function countryOf(country: string | undefined, env: SceneEnv): string | undefined {
  return localizeCountry(country, env.lang);
}

function countUp(target: number, p: number, start = 0.06, end = 0.32): number {
  return Math.round(target * easeOutCubic(seg(p, start, end)));
}

/* ------------------------------------------------------------------ */
/* 7 · Rare propagation (EME Earth–Moon–Earth)                        */
/* ------------------------------------------------------------------ */

function quadPoint(p0: [number, number], c: [number, number], p1: [number, number], t: number): [number, number] {
  const mt = 1 - t;
  return [mt * mt * p0[0] + 2 * mt * t * c[0] + t * t * p1[0], mt * mt * p0[1] + 2 * mt * t * c[1] + t * t * p1[1]];
}

function drawQuadArc(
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

export function drawRareProp(env: SceneEnv): void {
  const { ctx, W, H, p, data, lang, isZh } = env;
  const rare = data.rareProps[0];
  if (!rare) return;
  const isEme = rare.kind === 'EME';
  drawBackdrop(env, { seed: 81, beaconX: W * 0.78, beaconY: H * 0.45, warmAlpha: 0.12, coolAlpha: 0.1, rings: false, grid: false });
  if (env.backdropOnly) return;
  drawEyebrow(env);

  drawHeading(env, tr(lang, isEme ? 'scenes.rareProp.title' : 'scenes.rareProp.titleOther'), M, 200, W - M * 2, {
    baseSize: isZh ? 86 : 68,
    weight: 800,
    family: isZh ? FONT.serif : FONT.display,
    lineHeightRatio: isZh ? 1.24 : 1.1,
  });

  const totalRare = data.rareProps.reduce((sum, r) => sum + r.count, 0);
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
    heroValue = formatInt(lang, countUp(totalRare, p, 0.08, 0.34));
    heroUnit = rare.modeLabel;
    caption = tr(lang, 'scenes.rareProp.bodyOther', { mode: rare.modeLabel });
  }
  const heroSize = fitSize(ctx, heroValue, 640, 146, FONT.display, 800, 96);
  drawHeroNumber(ctx, heroValue, M - 4, 480, heroSize, { fill: amberGradient(ctx, 484, 640) });
  setFont(ctx, 800, heroSize, FONT.display);
  const hw = ctx.measureText(heroValue).width;
  drawText(ctx, heroUnit, M + hw + 18, 480 + heroSize * 0.56, {
    size: isZh ? 42 : 30,
    family: isZh ? FONT.serif : FONT.mono,
    weight: 600,
    color: C.cream,
    alpha: 0.86 * easeOutCubic(seg(p, 0.12, 0.32)),
  });
  const ce = easeOutCubic(seg(p, 0.14, 0.34));
  if (isEme) {
    drawText(ctx, caption, M, 666, {
      size: isZh ? 46 : 38,
      family: isZh ? FONT.serif : FONT.display,
      weight: 700,
      color: C.cream,
      alpha: 0.92 * ce,
    });
  } else {
    drawParagraph(ctx, caption, M, 660, 840, {
      size: isZh ? 34 : 29,
      family: FONT.serif,
      weight: 500,
      color: C.cream,
      alpha: 0.9 * ce,
      lineHeight: isZh ? 52 : 44,
      maxLines: 2,
    });
  }

  // Earth → target → Earth
  const earthC: [number, number] = [232, 1128];
  const earthR = 126;
  const targetC: [number, number] = isEme ? [812, 850] : [806, 882];
  const targetR = isEme ? 78 : 44;
  const a0: [number, number] = [earthC[0] + earthR * Math.cos((-56 * Math.PI) / 180), earthC[1] + earthR * Math.sin((-56 * Math.PI) / 180)];
  const a1: [number, number] = [targetC[0] + targetR * Math.cos((152 * Math.PI) / 180), targetC[1] + targetR * Math.sin((152 * Math.PI) / 180)];
  const aC: [number, number] = [528, 610];
  const b0: [number, number] = [targetC[0] + targetR * Math.cos((108 * Math.PI) / 180), targetC[1] + targetR * Math.sin((108 * Math.PI) / 180)];
  const b1: [number, number] = [earthC[0] + earthR * Math.cos((-22 * Math.PI) / 180), earthC[1] + earthR * Math.sin((-22 * Math.PI) / 180)];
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

  // Earth (orthographic globe)
  ctx.save();
  ctx.globalAlpha = easeOutCubic(seg(p, 0.08, 0.3));
  const eProj = geoOrthographic().rotate([-108, -22]).translate(earthC).scale(earthR).clipAngle(90);
  drawGlobeBase(env, eProj, earthC[0], earthC[1], earthR, p);
  drawPill(ctx, 'EARTH', earthC[0] - 52, earthC[1] + earthR + 22, {
    size: 17,
    height: 36,
    paddingX: 14,
    bg: 'rgba(255,255,255,0.88)',
    border: 'rgba(14,165,233,0.34)',
    color: C.cyan,
    tracking: 2.4,
  });
  if (isEme) {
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
  } else {
    const te = easeOutCubic(seg(p, 0.1, 0.32));
    drawGlow(ctx, targetC[0], targetC[1], 150, C.amber, 0.28 * te);
    drawGlowDot(ctx, targetC[0], targetC[1], 16, C.amber, te);
    drawRadioRings(ctx, targetC[0], targetC[1], 62, 3, { color: C.amber, alpha: 0.22 * te, t: p, step: 1.5 });
    drawPill(ctx, rare.modeLabel, targetC[0], targetC[1] + 96, {
      size: 19,
      height: 40,
      paddingX: 18,
      bg: 'rgba(255,255,255,0.9)',
      border: 'rgba(37,99,235,0.5)',
      color: C.amber,
      align: 'center',
      tracking: 2,
    });
  }
  ctx.restore();

  // Route labels
  const le = easeOutCubic(seg(p, 0.3, 0.5));
  spacedText(ctx, isEme ? 'EME  ·  EARTH — MOON — EARTH' : `RARE PATH  ·  ${rare.modeLabel}`, W / 2, 842, {
    size: 17,
    tracking: 3.2,
    color: C.muted,
    alpha: 0.68 * le,
    align: 'center',
    family: FONT.mono,
  });

  // Narrative
  const be = easeOutCubic(seg(p, 0.5, 0.66));
  const body = isEme
    ? tr(lang, 'scenes.rareProp.bodyEme', { distance: formatDistance(384_400 * 2, lang) })
    : tr(lang, 'scenes.rareProp.bodyRare', { mode: rare.modeLabel });
  const after = drawParagraph(ctx, body, M, 1344, 880, {
    size: isZh ? 34 : 29,
    weight: 500,
    family: FONT.serif,
    color: C.cream,
    alpha: 0.92 * be,
    lineHeight: isZh ? 56 : 45,
  });
  const country = countryOf(rare.country, env);
  const rareCalls = rare.calls && rare.calls.length ? rare.calls : [rare.call];
  const dateShort = formatDate(rare.qsoDate, lang, 'monthDay');
  const contactLine =
    rareCalls.length > 1
      ? tr(lang, 'scenes.rareProp.contacts', { calls: rareCalls.join(' · '), date: dateShort })
      : tr(lang, 'scenes.rareProp.contact', {
          call: rareCalls[0],
          country: country || tr(lang, 'common.unknownPlace'),
          date: dateShort,
        });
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

/* ------------------------------------------------------------------ */
/* 8 · Satellites (orbits + Earth)                                     */
/* ------------------------------------------------------------------ */

export function drawSatellites(env: SceneEnv): void {
  const { ctx, W, H, p, data, lang, isZh } = env;
  drawBackdrop(env, { seed: 91, beaconX: W * 0.5, beaconY: H * 0.64, warmAlpha: 0.1, coolAlpha: 0.12, rings: false, grid: false });
  if (env.backdropOnly) return;
  drawEyebrow(env);

  drawHeading(env, tr(lang, 'scenes.satellites.title'), M, 200, W - M * 2, {
    baseSize: isZh ? 86 : 68,
    weight: 800,
    family: isZh ? FONT.serif : FONT.display,
    lineHeightRatio: isZh ? 1.24 : 1.1,
  });

  const satCount = data.satellites.length;
  const count = countUp(satCount, p, 0.06, 0.32);
  drawHeroNumber(ctx, String(count), M - 4, 462, 212, { fill: amberGradient(ctx, 470, 680) });
  setFont(ctx, 800, 212, FONT.display);
  const numW = ctx.measureText(String(satCount)).width;
  drawParagraph(ctx, tr(lang, 'scenes.satellites.unit'), M + numW + 26, 502, 360, {
    size: isZh ? 34 : 28,
    weight: 600,
    family: FONT.serif,
    color: C.cream,
    alpha: 0.92 * easeOutCubic(seg(p, 0.12, 0.32)),
    lineHeight: isZh ? 54 : 40,
    maxLines: 2,
  });

  const topSat = data.satellites[0];
  const bodyText =
    tr(lang, 'scenes.satellites.body', { count: satCount }) +
    (topSat ? `\n${tr(lang, 'scenes.satellites.top', { name: topSat.name, count: topSat.count })}` : '');
  const bodyRes = drawParagraph(ctx, bodyText, M, 704, 890, {
    size: isZh ? 33 : 28,
    weight: 500,
    family: FONT.serif,
    color: C.cream,
    alpha: 0.88 * easeOutCubic(seg(p, 0.18, 0.36)),
    lineHeight: isZh ? 51 : 42,
    maxLines: 3,
  });
  // Callsigns met most often over satellites, in the strip above the pills.
  const topCalls = data.satelliteCalls.slice(0, 3);
  if (topCalls.length) {
    const callsText = topCalls.map((c) => `${c.call} × ${c.count}`).join(' · ');
    drawParagraph(ctx, tr(lang, 'scenes.satellites.topCalls', { calls: callsText }), M, bodyRes.y + 2, 890, {
      size: isZh ? 26 : 23,
      weight: 500,
      family: FONT.serif,
      color: C.cream,
      alpha: 0.84 * easeOutCubic(seg(p, 0.22, 0.38)),
      lineHeight: isZh ? 35 : 30,
      maxLines: 2,
    });
  }

  // Satellite grid count (VUCC-style): a top-line stat for satellite chasers.
  const ge = easeOutCubic(seg(p, 0.34, 0.48));
  if (ge > 0) {
    ctx.save();
    ctx.globalAlpha *= clamp01(ge);
    let sx = M;
    if (data.satelliteGridCount > 0) {
      sx +=
        drawPill(ctx, tr(lang, 'scenes.satellites.grids', { count: formatInt(lang, data.satelliteGridCount) }), sx, 884, {
          size: 19,
          bg: 'rgba(37,99,235,0.10)',
          border: 'rgba(37,99,235,0.30)',
          color: C.amber,
          dotColor: C.amber,
        }) + 12;
    }
    if (data.satelliteDxccCount > 0) {
      drawPill(ctx, tr(lang, 'scenes.satellites.dxcc', { count: formatInt(lang, data.satelliteDxccCount) }), sx, 884, {
        size: 19,
        bg: 'rgba(15,23,42,0.05)',
        border: 'rgba(15,23,42,0.16)',
        color: C.cream,
        dotColor: C.amber,
      });
    }
    ctx.restore();
  }

  // Orbits
  const orbitCx = W / 2;
  const orbitCy = 1122;
  const orbits = [
    { rx: 452, ry: 130, rot: (-13 * Math.PI) / 180, color: 'rgba(37,99,235,0.34)' },
    { rx: 396, ry: 170, rot: (11 * Math.PI) / 180, color: 'rgba(15,23,42,0.2)' },
    { rx: 322, ry: 112, rot: (25 * Math.PI) / 180, color: 'rgba(14,165,233,0.26)' },
  ];
  orbits.forEach((o, i) => {
    const appear = easeOutCubic(seg(p, 0.12 + i * 0.04, 0.34 + i * 0.04));
    ctx.save();
    ctx.translate(orbitCx, orbitCy);
    ctx.rotate(o.rot);
    ctx.beginPath();
    ctx.ellipse(0, 0, o.rx, o.ry, 0, 0, TAU);
    ctx.strokeStyle = hexToRgba(i === 0 ? C.amber : i === 2 ? C.cyan : C.cream, (0.16 + 0.07 * (i === 0 ? 1 : 0)) * appear);
    ctx.lineWidth = 1.7;
    ctx.setLineDash(i === 1 ? [6, 10] : []);
    ctx.stroke();
    ctx.restore();
  });

  // Earth
  const earthCx = orbitCx;
  const earthCy = 1208;
  const earthR = 232;
  const earthIn = easeOutCubic(seg(p, 0.1, 0.34));
  ctx.save();
  ctx.globalAlpha = earthIn;
  const eProj = geoOrthographic().rotate([-106, -18]).translate([earthCx, earthCy]).scale(earthR).clipAngle(90);
  drawGlobeBase(env, eProj, earthCx, earthCy, earthR, p);
  // soft horizon atmospheric rim
  ctx.save();
  ctx.beginPath();
  ctx.arc(earthCx, earthCy, earthR + 6, Math.PI * 1.06, Math.PI * 1.94);
  ctx.strokeStyle = 'rgba(157,211,255,0.42)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.restore();
  ctx.restore();

  // Satellites along the top arcs
  const shownSats = data.satellites.slice(0, 5);
  shownSats.forEach((_, i) => {
    const o = orbits[i % orbits.length];
    const a = -Math.PI * 0.9 + i * 0.52 + Math.sin(p * Math.PI * 2 + i * 1.4) * 0.08;
    const lx = Math.cos(a) * o.rx;
    const ly = Math.sin(a) * o.ry;
    const wx = orbitCx + lx * Math.cos(o.rot) - ly * Math.sin(o.rot);
    const wy = orbitCy + lx * Math.sin(o.rot) + ly * Math.cos(o.rot);
    const appear = easeOutCubic(seg(p, 0.24 + i * 0.06, 0.42 + i * 0.06));
    if (appear <= 0) return;
    ctx.save();
    ctx.globalAlpha = appear;
    drawGlow(ctx, wx, wy, 54, C.amber, 0.28);
    ctx.translate(wx, wy);
    ctx.rotate(o.rot - 0.2);
    // solar panels
    ctx.fillStyle = 'rgba(14,165,233,0.82)';
    fillRoundRect(ctx, -46, -8, 30, 16, 3, ctx.fillStyle as string);
    fillRoundRect(ctx, 16, -8, 30, 16, 3, ctx.fillStyle as string);
    ctx.strokeStyle = 'rgba(15,23,42,0.12)';
    ctx.lineWidth = 1.4;
    for (const px of [-38, -30, -22, 24, 32, 40]) {
      ctx.beginPath();
      ctx.moveTo(px, -7);
      ctx.lineTo(px, 7);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(15,23,42,0.5)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-16, 0);
    ctx.lineTo(-8, 0);
    ctx.moveTo(8, 0);
    ctx.lineTo(16, 0);
    ctx.stroke();
    fillRoundRect(ctx, -9, -12, 18, 24, 4, C.amber);
    fillRoundRect(ctx, -4, -7, 8, 5, 2, 'rgba(15,23,42,0.1)');
    ctx.restore();
  });

  // Satellite list (up to five rows so the whole "satellites" list fits the card)
  const shownList = data.satellites.slice(0, 5);
  const listTop = shownList.length >= 5 ? 1508 : 1518;
  const rowGap = shownList.length >= 5 ? 38 : 42;
  drawHairline(ctx, M, listTop - 24, W - M, listTop - 24, C.line, 1.2, 0.7);
  const le = easeOutCubic(seg(p, 0.42, 0.58));
  shownList.forEach((sat, i) => {
    const y = listTop + i * rowGap;
    const rowIn = easeOutCubic(seg(p, 0.42 + i * 0.05, 0.56 + i * 0.05));
    drawText(ctx, String(i + 1).padStart(2, '0'), M, y + 4, {
      size: 16,
      family: FONT.mono,
      weight: 600,
      color: C.amber,
      alpha: 0.7 * rowIn,
    });
    drawText(ctx, sat.name, M + 46, y, {
      size: 26,
      family: FONT.mono,
      weight: 600,
      color: C.cream,
      alpha: 0.9 * rowIn,
    });
    drawText(ctx, `× ${sat.count}`, W - M, y + 2, {
      size: 23,
      family: FONT.mono,
      weight: 600,
      color: C.amber,
      alpha: 0.9 * rowIn,
      align: 'right',
    });
  });
  const summaryY = listTop + (shownList.length - 1) * rowGap + 58;
  drawText(ctx, tr(lang, 'scenes.satellites.qsoCount', { count: formatInt(lang, data.satelliteQsoCount) }), W - M, summaryY, {
    size: 22,
    family: isZh ? FONT.serif : FONT.mono,
    weight: 500,
    color: C.muted,
    alpha: 0.76 * le,
    align: 'right',
  });

  drawChrome(env);
}

/* ------------------------------------------------------------------ */
/* 9 · Heatmap                                                         */
/* ------------------------------------------------------------------ */

function heatColor(count: number, max: number): string {
  if (count <= 0) return 'rgba(15,23,42,0.055)';
  const ratio = Math.pow(count / max, 0.55);
  const level = 1 + Math.min(3, Math.floor(ratio * 3.2));
  return ['', '#1D4ED8', '#93C5FD', '#60A5FA', '#60A5FA'][level] || '#60A5FA';
}

export function drawHeatmapScene(env: SceneEnv): void {
  const { ctx, W, H, p, data, lang, isZh } = env;
  drawBackdrop(env, { seed: 101, beaconX: W * 0.25, beaconY: H * 0.5, warmAlpha: 0.13, coolAlpha: 0.05, rings: false, grid: true });
  if (env.backdropOnly) return;
  drawEyebrow(env);

  drawHeading(env, tr(lang, 'scenes.heatmap.title'), M, 200, W - M * 2, {
    baseSize: isZh ? 86 : 68,
    weight: 800,
    family: isZh ? FONT.serif : FONT.display,
    lineHeightRatio: isZh ? 1.24 : 1.1,
  });

  drawParagraph(ctx, tr(lang, 'scenes.heatmap.body', { days: formatInt(lang, data.activeDays), count: formatInt(lang, data.totalQso) }), M, 454, 880, {
    size: isZh ? 34 : 29,
    weight: 500,
    family: FONT.serif,
    color: C.cream,
    alpha: 0.84 * easeOutCubic(seg(p, 0.1, 0.28)),
    lineHeight: isZh ? 52 : 43,
  });

  // Hero: active days
  const days = countUp(data.activeDays, p, 0.06, 0.3);
  drawHeroNumber(ctx, formatInt(lang, days), M - 4, 576, 196, { fill: amberGradient(ctx, 580, 760) });
  setFont(ctx, 800, 196, FONT.display);
  const numW = ctx.measureText(formatInt(lang, data.activeDays)).width;
  drawText(ctx, isZh ? tr(lang, 'scenes.heatmap.unitDays') : 'days', M + numW + 24, 606, {
    size: isZh ? 50 : 42,
    family: isZh ? FONT.serif : FONT.display,
    weight: 700,
    color: C.cream,
    alpha: 0.92 * easeOutCubic(seg(p, 0.1, 0.3)),
  });
  spacedText(ctx, tr(lang, 'scenes.heatmap.activeDay').toUpperCase(), M + numW + 26, 684, {
    size: 18,
    tracking: 3,
    color: C.muted,
    alpha: 0.72 * easeOutCubic(seg(p, 0.1, 0.3)),
    family: isZh ? FONT.serif : FONT.mono,
  });

  // Right: busiest day
  const re = easeOutCubic(seg(p, 0.14, 0.32));
  drawText(ctx, tr(lang, 'scenes.heatmap.peak'), W - M, 610, {
    size: 20,
    family: isZh ? FONT.serif : FONT.mono,
    weight: 500,
    color: C.muted,
    alpha: 0.78 * re,
    align: 'right',
  });
  drawText(ctx, formatDate(data.busiestDay.date, lang, 'long'), W - M, 646, {
    size: 27,
    family: isZh ? FONT.serif : FONT.mono,
    weight: 600,
    color: C.cream,
    alpha: 0.92 * re,
    align: 'right',
  });
  drawText(ctx, `+ ${formatInt(lang, data.busiestDay.count)} ${tr(lang, 'common.qso')}`, W - M, 690, {
    size: 24,
    family: FONT.mono,
    weight: 700,
    color: C.amber,
    alpha: re,
    align: 'right',
  });

  // Grid panel
  const panelX = 44;
  const panelY = 890;
  const panelW = W - panelX * 2;
  const panelH = 264;
  const pe = easeOutCubic(seg(p, 0.08, 0.26));
  ctx.save();
  ctx.globalAlpha = pe;
  fillRoundRect(ctx, panelX, panelY, panelW, panelH, 28, 'rgba(255,255,255,0.78)');
  strokeRoundRect(ctx, panelX, panelY, panelW, panelH, 28, 'rgba(15,23,42,0.10)', 1.4);
  ctx.restore();

  const hm = data.heatmap;
  const maxCount = Math.max(1, ...hm.cells.map((c) => c.count));
  const gap = 4.0;
  const available = W - 2 * 62;
  const pitch = Math.min(available / Math.max(1, hm.weekCount), 18.4);
  const cell = Math.max(6, pitch - gap);
  const gridW = hm.weekCount * pitch - gap;
  const startX = (W - gridW) / 2;
  const gridY = 966;

  // Month labels
  let lastLabelWeek = -10;
  hm.monthLabels.forEach((ml, i) => {
    if (i > 0 && ml.week - lastLabelWeek < 3) return;
    lastLabelWeek = ml.week;
    const x = startX + ml.week * pitch;
    drawText(ctx, isZh ? `${ml.month + 1}月` : formatMonthShort(lang, ml.month), x, 924, {
      size: isZh ? 17 : 15,
      family: isZh ? FONT.serif : FONT.mono,
      weight: 500,
      color: C.muted,
      alpha: 0.78 * pe,
    });
  });

  hm.cells.forEach((c) => {
    const delay = 0.1 + c.week * 0.0055 + c.weekday * 0.008;
    const appear = c.count > 0 ? easeOutCubic(seg(p, delay, delay + 0.22)) : easeOutCubic(seg(p, 0.08, 0.24));
    if (appear <= 0) return;
    const x = startX + c.week * pitch;
    const y = gridY + c.weekday * pitch;
    if (c.count > 0) {
      ctx.save();
      ctx.globalAlpha = appear;
      if (c.count === data.busiestDay.count) {
        ctx.shadowColor = 'rgba(37,99,235,0.65)';
        ctx.shadowBlur = 14;
      }
      fillRoundRect(ctx, x, y, cell, cell, 3.6, heatColor(c.count, maxCount));
      ctx.restore();
    } else {
      fillRoundRect(ctx, x, y, cell, cell, 3.6, 'rgba(15,23,42,0.055)');
      // Bump alpha with the shared fade for a calm, unified entrance.
      void appear;
    }
  });

  // Legend
  const legendY = 1118;
  drawText(ctx, tr(lang, 'scenes.heatmap.legendLess'), W - 356, legendY, {
    size: 17,
    family: isZh ? FONT.serif : FONT.mono,
    weight: 500,
    color: C.muted,
    alpha: 0.75 * pe,
  });
  ['rgba(15,23,42,0.08)', '#1D4ED8', '#93C5FD', '#60A5FA', '#60A5FA'].forEach((col, i) => {
    fillRoundRect(ctx, W - 314 + i * 22, legendY + 1, 15, 15, 3.5, col);
  });
  drawText(ctx, tr(lang, 'scenes.heatmap.legendMore'), W - 190, legendY, {
    size: 17,
    family: isZh ? FONT.serif : FONT.mono,
    weight: 500,
    color: C.muted,
    alpha: 0.75 * pe,
  });
  drawText(ctx, `${hm.startDate} — ${hm.endDate}`, W - 62, legendY, {
    size: 15,
    family: FONT.mono,
    weight: 500,
    color: C.dim,
    alpha: 0.8 * pe,
    align: 'right',
  });

  // Monthly rhythm panel
  const rhY = 1192;
  const rhH = 312;
  ctx.save();
  ctx.globalAlpha = pe;
  fillRoundRect(ctx, panelX, rhY, panelW, rhH, 28, 'rgba(255,255,255,0.66)');
  strokeRoundRect(ctx, panelX, rhY, panelW, rhH, 28, 'rgba(15,23,42,0.08)', 1.2);
  ctx.restore();
  spacedText(ctx, tr(lang, 'insights.monthTitle'), M, rhY + 26, {
    size: 19,
    tracking: 2.6,
    color: C.cream,
    alpha: 0.7 * pe,
    family: isZh ? FONT.serif : FONT.mono,
  });
  let peakMonth = 0;
  for (let i = 1; i < 12; i++) if (data.months[i] > data.months[peakMonth]) peakMonth = i;
  drawText(
    ctx,
    tr(lang, 'insights.peakMonthValue', { month: formatMonthName(lang, peakMonth), count: formatInt(lang, data.months[peakMonth]) }),
    W - M,
    rhY + 26,
    {
      size: 19,
      family: isZh ? FONT.serif : FONT.mono,
      weight: 500,
      color: C.amber,
      alpha: 0.85 * pe,
      align: 'right',
    },
  );

  const barBaseY = rhY + 246;
  const barMaxH = 144;
  const barStride = 76;
  const barW = 40;
  const barStartX = M + 2;
  const maxMonth = Math.max(1, ...data.months);
  drawHairline(ctx, barStartX, barBaseY, W - M, barBaseY, 'rgba(15,23,42,0.14)', 1, 0.8);
  data.months.forEach((m, i) => {
    const x = barStartX + i * barStride;
    const grow = easeOutCubic(seg(p, 0.26 + i * 0.022, 0.54 + i * 0.022));
    const ratio = m / maxMonth;
    const h = m > 0 ? Math.max(4, Math.pow(ratio, 0.72) * barMaxH * grow) : 0;
    const isPeak = i === peakMonth;
    if (h > 0) {
      const g = ctx.createLinearGradient(0, barBaseY - h, 0, barBaseY);
      if (isPeak) {
        g.addColorStop(0, '#60A5FA');
        g.addColorStop(1, '#8B5CF6');
      } else {
        g.addColorStop(0, hexToRgba('#2563EB', 0.78));
        g.addColorStop(1, hexToRgba('#8B5CF6', 0.28));
      }
      fillRoundRect(ctx, x, barBaseY - h, barW, h, 7, g);
      if (isPeak) drawGlow(ctx, x + barW / 2, barBaseY - h / 2, 70, C.amber, 0.15 * grow);
      drawText(ctx, formatInt(lang, m), x + barW / 2, barBaseY - h - 24, {
        size: 16,
        family: FONT.mono,
        weight: isPeak ? 700 : 500,
        color: isPeak ? C.amber : C.muted,
        alpha: (isPeak ? 0.95 : 0.7) * grow,
        align: 'center',
      });
    }
    drawText(ctx, isZh ? `${i + 1}月` : formatMonthShort(lang, i), x + barW / 2, barBaseY + 14, {
      size: isZh ? 18 : 15,
      family: isZh ? FONT.serif : FONT.mono,
      weight: isPeak ? 700 : 500,
      color: isPeak ? C.amber : C.muted,
      alpha: (isPeak ? 0.95 : 0.76) * pe,
      align: 'center',
    });
  });

  // Insights call-to-action
  const ctaY = 1590;
  const ctaLabel = tr(lang, 'scenes.heatmap.insight');
  const ce = easeOutCubic(seg(p, 0.46, 0.62));
  const pillW = drawPill(ctx, ctaLabel, M, ctaY, {
    size: 25,
    height: 58,
    paddingX: 28,
    bg: 'rgba(37,99,235,0.12)',
    border: 'rgba(37,99,235,0.48)',
    color: C.amber,
    family: isZh ? FONT.serif : FONT.sans,
    weight: 600,
    tracking: 1.6,
    alpha: ce,
  });
  // arrow
  ctx.save();
  ctx.globalAlpha = ce;
  ctx.strokeStyle = C.amber;
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  const ax = M + pillW + 30;
  const ay = ctaY + 29;
  ctx.beginPath();
  ctx.moveTo(ax - 10, ay + 10);
  ctx.lineTo(ax + 10, ay - 10);
  ctx.moveTo(ax - 2, ay - 10);
  ctx.lineTo(ax + 10, ay - 10);
  ctx.lineTo(ax + 10, ay + 2);
  ctx.stroke();
  ctx.restore();
  spacedText(ctx, 'YEAR IN PIXELS  /  INSIGHTS', W - M, ctaY + 19, {
    size: 16,
    tracking: 2.8,
    color: C.muted,
    alpha: 0.6 * ce,
    align: 'right',
  });

  drawChrome(env);
}

/* ------------------------------------------------------------------ */
/* 10 · Streak / showing up                                            */
/* ------------------------------------------------------------------ */

function smoothPolyline(ctx: CanvasRenderingContext2D, pts: Array<[number, number]>): void {
  if (!pts.length) return;
  if (pts.length === 1) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    ctx.lineTo(pts[0][0] + 0.01, pts[0][1]);
    return;
  }
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) {
    const xc = (pts[i][0] + pts[i + 1][0]) / 2;
    const yc = (pts[i][1] + pts[i + 1][1]) / 2;
    ctx.quadraticCurveTo(pts[i][0], pts[i][1], xc, yc);
  }
  const last = pts[pts.length - 1];
  ctx.lineTo(last[0], last[1]);
}

export function drawStreak(env: SceneEnv): void {
  const { ctx, W, H, p, data, lang, isZh } = env;
  drawBackdrop(env, { seed: 111, beaconX: W * 0.2, beaconY: H * 0.58, warmAlpha: 0.15, coolAlpha: 0.06, rings: false, grid: true });
  if (env.backdropOnly) return;
  drawEyebrow(env);

  drawHeading(env, tr(lang, 'scenes.streak.title'), M, 200, W - M * 2, {
    baseSize: isZh ? 86 : 68,
    weight: 800,
    family: isZh ? FONT.serif : FONT.display,
    lineHeightRatio: isZh ? 1.24 : 1.1,
  });

  const days = countUp(data.activeDays, p, 0.06, 0.32);
  drawHeroNumber(ctx, formatInt(lang, days), M - 4, 466, 222, { fill: amberGradient(ctx, 472, 682) });
  setFont(ctx, 800, 222, FONT.display);
  const numW = ctx.measureText(formatInt(lang, data.activeDays)).width;
  drawParagraph(ctx, tr(lang, 'scenes.streak.unit'), M + numW + 28, 512, 350, {
    size: isZh ? 36 : 30,
    weight: 600,
    family: FONT.serif,
    color: C.cream,
    alpha: 0.92 * easeOutCubic(seg(p, 0.12, 0.32)),
    lineHeight: isZh ? 56 : 42,
  });

  const firstDate = formatDate(data.firstQso.qsoDate, lang, 'monthDay');
  const lastDate = formatDate(data.lastQso.qsoDate, lang, 'monthDay');
  const bodyText =
    data.longestStreak > 1
      ? tr(lang, 'scenes.streak.body', {
          first: firstDate,
          last: lastDate,
          days: formatInt(lang, data.activeDays),
          streak: formatInt(lang, data.longestStreak),
        })
      : tr(lang, 'scenes.streak.bodyNoRun', {
          first: firstDate,
          last: lastDate,
          days: formatInt(lang, data.activeDays),
        });
  drawParagraph(ctx, bodyText, M, 760, 880, {
    size: isZh ? 33 : 28,
    weight: 500,
    family: FONT.serif,
    color: C.cream,
    alpha: 0.9 * easeOutCubic(seg(p, 0.16, 0.34)),
    lineHeight: isZh ? 53 : 43,
    maxLines: 4,
  });

  // Waveform of daily activity
  const panelX = 44;
  const panelY = 982;
  const panelW = W - panelX * 2;
  const panelH = 304;
  const pe = easeOutCubic(seg(p, 0.12, 0.3));
  ctx.save();
  ctx.globalAlpha = pe;
  fillRoundRect(ctx, panelX, panelY, panelW, panelH, 28, 'rgba(255,255,255,0.76)');
  strokeRoundRect(ctx, panelX, panelY, panelW, panelH, 28, 'rgba(15,23,42,0.09)', 1.3);
  ctx.restore();

  const x1 = 98;
  const x2 = W - 98;
  const baseline = 1196;
  const startMs = data.window.startMs;
  const span = Math.max(1, data.window.endMs - startMs - 1);
  const maxDay = Math.max(1, data.busiestDay.count);
  const pts: Array<[number, number]> = data.dailyCounts.map((d) => {
    const x = x1 + ((isoToMs(d.date) - startMs) / span) * (x2 - x1);
    const y = baseline - Math.pow(d.count / maxDay, 0.62) * 160;
    return [x, y];
  });
  // guide lines
  for (const frac of [0.33, 0.66]) {
    const gy = baseline - 160 * frac;
    drawHairline(ctx, x1, gy, x2, gy, 'rgba(15,23,42,0.055)', 1, 1);
  }
  drawHairline(ctx, x1, baseline, x2, baseline, 'rgba(15,23,42,0.16)', 1.2, 1);

  // month ticks
  if (data.window.kind === 'year' && data.window.year) {
    for (let m = 0; m < 12; m++) {
      const tickMs = Date.UTC(data.window.year, m, 1);
      const tx = x1 + ((tickMs - startMs) / (data.window.endMs - startMs)) * (x2 - x1);
      drawText(ctx, isZh ? `${m + 1}月` : formatMonthShort(lang, m), tx + 2, baseline + 16, {
        size: isZh ? 15 : 13,
        family: isZh ? FONT.serif : FONT.mono,
        weight: 500,
        color: C.muted,
        alpha: 0.62 * pe,
      });
    }
  } else {
    for (let i = 0; i < 5; i++) {
      const tx = x1 + ((x2 - x1) * i) / 4;
      const iso = new Date(startMs + span * (i / 4)).toISOString().slice(0, 10);
      drawText(ctx, formatDate(iso, lang, 'compact'), tx + 2, baseline + 16, {
        size: 13,
        family: FONT.mono,
        weight: 500,
        color: C.muted,
        alpha: 0.62 * pe,
      });
    }
  }

  const drawIn = easeInOutCubic(seg(p, 0.2, 0.64));
  const visibleCount = Math.max(1, Math.ceil(pts.length * Math.max(0.02, drawIn)));
  const visible = pts.slice(0, visibleCount);
  if (drawIn > 0) {
    // area fill under curve
    if (visible.length > 1) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(visible[0][0], baseline);
      for (const pt of visible) ctx.lineTo(pt[0], pt[1]);
      ctx.lineTo(visible[visible.length - 1][0], baseline);
      ctx.closePath();
      const ag = ctx.createLinearGradient(0, 1010, 0, baseline);
      ag.addColorStop(0, 'rgba(37,99,235,0.22)');
      ag.addColorStop(1, 'rgba(37,99,235,0.0)');
      ctx.fillStyle = ag;
      ctx.fill();
      ctx.restore();
    }
    ctx.save();
    smoothPolyline(ctx, visible);
    ctx.strokeStyle = amberGradient(ctx, 1010, baseline);
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.shadowColor = 'rgba(37,99,235,0.6)';
    ctx.shadowBlur = 18;
    ctx.stroke();
    ctx.restore();
    // nodes
    visible.forEach(([nx, ny], i) => {
      const nodeR = i === visible.length - 1 && drawIn < 1 ? 6.5 : 3.6;
      if (i % 4 === 0 || i === visible.length - 1) drawGlowDot(ctx, nx, ny, nodeR, C.amber, 0.9);
      else {
        ctx.beginPath();
        ctx.arc(nx, ny, 2.6, 0, TAU);
        ctx.fillStyle = hexToRgba('#60A5FA', 0.85);
        ctx.fill();
      }
    });
  }

  // Stat blocks
  const sy = 1356;
  const se = easeOutCubic(seg(p, 0.48, 0.64));
  drawHairline(ctx, M, sy - 22, W - M, sy - 22, C.line, 1.2, 0.65 * se);
  drawText(ctx, tr(lang, 'scenes.streak.longest').toUpperCase(), M, sy, {
    size: 19,
    family: isZh ? FONT.serif : FONT.mono,
    weight: 500,
    color: C.muted,
    alpha: 0.78 * se,
    tracking: 2,
  });
  drawText(ctx, tr(lang, 'scenes.streak.longestValue', { count: data.longestStreak }), M, sy + 34, {
    size: isZh ? 58 : 50,
    family: FONT.display,
    weight: 800,
    color: C.amber,
    alpha: se,
  });
  drawHairline(ctx, 520, sy - 2, 520, sy + 112, C.line, 1.2, 0.7 * se);
  drawText(ctx, tr(lang, 'scenes.streak.busiest').toUpperCase(), 560, sy, {
    size: 19,
    family: isZh ? FONT.serif : FONT.mono,
    weight: 500,
    color: C.muted,
    alpha: 0.78 * se,
    tracking: 2,
  });
  drawText(
    ctx,
    tr(lang, 'scenes.streak.busiestValue', {
      date: formatDate(data.busiestDay.date, lang, 'monthDay'),
      count: formatInt(lang, data.busiestDay.count),
    }),
    560,
    sy + 44,
    {
      size: isZh ? 36 : 28,
      family: isZh ? FONT.serif : FONT.mono,
      weight: 600,
      color: C.cream,
      alpha: 0.92 * se,
    },
  );
  drawText(ctx, tr(lang, 'scenes.streak.firstLast'), M, 1556, {
    size: isZh ? 28 : 25,
    family: FONT.serif,
    weight: 500,
    color: C.cream,
    alpha: 0.64 * easeOutCubic(seg(p, 0.54, 0.68)),
  });

  drawChrome(env);
}

/* ------------------------------------------------------------------ */
/* 11 · Year-over-year resonance (only shown for positive growth)      */
/* ------------------------------------------------------------------ */

function cubicPoint(
  p0: [number, number],
  c1: [number, number],
  c2: [number, number],
  p1: [number, number],
  t: number,
): [number, number] {
  const mt = 1 - t;
  return [
    mt ** 3 * p0[0] + 3 * mt * mt * t * c1[0] + 3 * mt * t * t * c2[0] + t ** 3 * p1[0],
    mt ** 3 * p0[1] + 3 * mt * mt * t * c1[1] + 3 * mt * t * t * c2[1] + t ** 3 * p1[1],
  ];
}

export function drawResonance(env: SceneEnv): void {
  const { ctx, W, H, p, data, lang, isZh } = env;
  const yy = data.yearOverYear;
  if (!yy) return;
  drawBackdrop(env, { seed: 121, beaconX: W * 0.72, beaconY: H * 0.62, warmAlpha: 0.15, coolAlpha: 0.06, rings: false, grid: true });
  if (env.backdropOnly) return;
  drawEyebrow(env);

  drawHeading(env, tr(lang, 'scenes.resonance.title'), M, 200, W - M * 2, {
    baseSize: isZh ? 86 : 68,
    weight: 800,
    family: isZh ? FONT.serif : FONT.display,
    lineHeightRatio: isZh ? 1.24 : 1.1,
  });

  const deltaShown = countUp(yy.delta, p, 0.06, 0.32);
  const deltaText = `+${formatInt(lang, yy.delta)}`;
  const dSize = fitSize(ctx, deltaText, 560, 214, FONT.display, 800, 140);
  drawHeroNumber(ctx, `+${formatInt(lang, deltaShown)}`, M - 4, 466, dSize, { fill: amberGradient(ctx, 470, 680) });
  setFont(ctx, 800, dSize, FONT.display);
  const dw = ctx.measureText(deltaText).width;
  drawParagraph(ctx, tr(lang, 'scenes.resonance.unit'), M + dw + 26, 514, 330, {
    size: isZh ? 34 : 28,
    weight: 600,
    family: FONT.serif,
    color: C.cream,
    alpha: 0.92 * easeOutCubic(seg(p, 0.12, 0.32)),
    lineHeight: isZh ? 54 : 40,
  });

  const be = easeOutCubic(seg(p, 0.16, 0.34));
  const body = tr(lang, 'scenes.resonance.body', {
    prevYear: yy.prevYear,
    delta: formatInt(lang, yy.delta),
  });
  drawParagraph(ctx, body, M, 760, 880, {
    size: isZh ? 34 : 29,
    weight: 500,
    family: FONT.serif,
    color: C.cream,
    alpha: 0.9 * be,
    lineHeight: isZh ? 56 : 45,
  });

  // Slope chart
  const prevP: [number, number] = [258, 1226];
  const currP: [number, number] = [822, 1012];
  const baseY = 1340;
  [1040, 1136, 1226, 1318].forEach((gy) => {
    drawHairline(ctx, 130, gy, W - 130, gy, 'rgba(15,23,42,0.06)', 1, 1);
  });
  drawHairline(ctx, 130, baseY, W - 130, baseY, 'rgba(15,23,42,0.13)', 1.2, 0.8);
  // dashed stems
  ctx.save();
  ctx.setLineDash([4, 8]);
  ctx.strokeStyle = 'rgba(15,23,42,0.2)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(prevP[0], prevP[1] + 78);
  ctx.lineTo(prevP[0], baseY);
  ctx.moveTo(currP[0], currP[1] + 98);
  ctx.lineTo(currP[0], baseY);
  ctx.stroke();
  ctx.restore();

  const c1: [number, number] = [470, prevP[1]];
  const c2: [number, number] = [610, currP[1]];
  const lineIn = easeInOutCubic(seg(p, 0.2, 0.56));
  // soft ribbon
  ctx.save();
  if (lineIn > 0) {
    ctx.beginPath();
    ctx.moveTo(prevP[0], prevP[1]);
    const n = 40;
    for (let i = 1; i <= Math.round(n * lineIn); i++) {
      const pt = cubicPoint(prevP, c1, c2, currP, i / n);
      ctx.lineTo(pt[0], pt[1]);
    }
    ctx.strokeStyle = 'rgba(37,99,235,0.09)';
    ctx.lineWidth = 34;
    ctx.lineCap = 'round';
    ctx.stroke();
    // main curve
    ctx.beginPath();
    ctx.moveTo(prevP[0], prevP[1]);
    for (let i = 1; i <= Math.round(n * lineIn); i++) {
      const pt = cubicPoint(prevP, c1, c2, currP, i / n);
      ctx.lineTo(pt[0], pt[1]);
    }
    const lg = ctx.createLinearGradient(prevP[0], 0, currP[0], 0);
    lg.addColorStop(0, 'rgba(15,23,42,0.6)');
    lg.addColorStop(0.55, '#2563EB');
    lg.addColorStop(1, '#60A5FA');
    ctx.strokeStyle = lg;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.shadowColor = 'rgba(37,99,235,0.55)';
    ctx.shadowBlur = 18;
    ctx.stroke();
    if (lineIn < 1) {
      const tip = cubicPoint(prevP, c1, c2, currP, lineIn);
      drawGlowDot(ctx, tip[0], tip[1], 7, C.amber, 1);
    }
  }
  ctx.restore();

  // Nodes
  const n1 = easeOutCubic(seg(p, 0.12, 0.34));
  const n2 = easeOutCubic(seg(p, 0.48, 0.68));
  ctx.save();
  ctx.globalAlpha = n1;
  ctx.beginPath();
  ctx.arc(prevP[0], prevP[1], 76, 0, TAU);
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(15,23,42,0.38)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();
  const prevText = formatInt(lang, yy.prevTotal);
  drawText(ctx, prevText, prevP[0], prevP[1] - 22, {
    size: fitSize(ctx, prevText, 118, 42, FONT.display, 800, 26),
    family: FONT.display,
    weight: 800,
    color: C.cream,
    alpha: 0.92 * n1,
    align: 'center',
  });
  const prevLabel = `${tr(lang, 'scenes.resonance.prevLabel')} · ${yy.prevYear}`;
  drawText(ctx, prevLabel, prevP[0], prevP[1] - 126, {
    size: isZh ? 24 : 20,
    family: isZh ? FONT.serif : FONT.mono,
    weight: 500,
    color: C.muted,
    alpha: 0.82 * n1,
    align: 'center',
  });

  ctx.save();
  ctx.globalAlpha = n2;
  drawGlow(ctx, currP[0], currP[1], 210, C.amber, 0.22);
  ctx.beginPath();
  ctx.arc(currP[0], currP[1], 96 * (0.92 + 0.08 * n2), 0, TAU);
  ctx.fillStyle = amberGradient(ctx, currP[1] - 96, currP[1] + 96);
  ctx.fill();
  ctx.restore();
  const currText = formatInt(lang, data.totalQso);
  drawText(ctx, currText, currP[0], currP[1] - 28, {
    size: fitSize(ctx, currText, 150, 52, FONT.display, 800, 30),
    family: FONT.display,
    weight: 800,
    color: '#FFFFFF',
    alpha: n2,
    align: 'center',
  });
  drawText(ctx, `${tr(lang, 'scenes.resonance.currLabel')} · ${data.window.year ?? ''}`, currP[0], currP[1] - 146, {
    size: isZh ? 24 : 20,
    family: isZh ? FONT.serif : FONT.mono,
    weight: 600,
    color: C.amber,
    alpha: 0.95 * n2,
    align: 'center',
  });

  drawText(ctx, tr(lang, 'scenes.resonance.foot', { prev: formatInt(lang, yy.prevTotal), curr: formatInt(lang, data.totalQso) }), W / 2, 1402, {
    size: 22,
    family: isZh ? FONT.serif : FONT.mono,
    weight: 500,
    color: C.muted,
    alpha: 0.8 * easeOutCubic(seg(p, 0.5, 0.66)),
    align: 'center',
    tracking: 1.4,
  });

  drawChrome(env);
}

/* ------------------------------------------------------------------ */
/* 12 · Special moment                                                 */
/* ------------------------------------------------------------------ */

export function drawMoment(env: SceneEnv): void {
  const { ctx, W, H, p, data, lang, isZh } = env;
  const m = data.specialMoment;
  if (!m) return;
  drawBackdrop(env, { seed: 131, beaconX: W * 0.5, beaconY: H * 0.56, warmAlpha: 0.2, coolAlpha: 0.05, rings: false, grid: true });
  if (env.backdropOnly) return;
  drawEyebrow(env);

  const title = tr(lang, `scenes.moment.${m.kind}.title`);
  drawHeading(env, title, M, 200, W - M * 2, {
    baseSize: isZh ? 84 : 64,
    weight: 800,
    family: isZh ? FONT.serif : FONT.display,
    lineHeightRatio: isZh ? 1.24 : 1.12,
  });

  // Date + count hero
  const mmdd = `${m.date.slice(5, 7)}.${m.date.slice(8, 10)}`;
  const de = easeOutQuint(seg(p, 0.06, 0.26));
  ctx.save();
  ctx.translate(0, (1 - de) * 30);
  ctx.globalAlpha = clamp01(0.05 + de);
  drawHeroNumber(ctx, mmdd, M - 6, 482, isZh ? 194 : 186, { fill: amberGradient(ctx, 488, 690) });
  ctx.restore();
  drawText(ctx, formatDate(m.date, lang, 'long'), M + 4, 724, {
    size: isZh ? 34 : 28,
    family: FONT.serif,
    weight: 600,
    color: C.cream,
    alpha: 0.82 * easeOutCubic(seg(p, 0.16, 0.34)),
  });
  const cnt = countUp(m.qsoCount, p, 0.1, 0.34);
  drawHeroNumber(ctx, formatInt(lang, cnt), W - M, 486, 110, {
    fill: creamGradient(ctx, 492, 610),
    align: 'right',
  });
  drawText(ctx, tr(lang, 'scenes.moment.timesAt'), W - M, 622, {
    size: isZh ? 28 : 24,
    family: isZh ? FONT.serif : FONT.mono,
    weight: 500,
    color: C.muted,
    alpha: 0.85 * easeOutCubic(seg(p, 0.16, 0.34)),
    align: 'right',
  });

  // Signal burst
  const cx = W / 2;
  const cy = 1066;
  const bloom = easeOutCubic(seg(p, 0.18, 0.62));
  drawGlow(ctx, cx, cy, 420, C.amber, 0.2 * bloom);
  ctx.save();
  ctx.globalAlpha = 0.55 * bloom;
  ctx.setLineDash([3, 12]);
  ctx.strokeStyle = 'rgba(15,23,42,0.28)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(cx, cy, 330, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 228, 0, TAU);
  ctx.stroke();
  ctx.restore();

  const rnd = mulberry32(300 + m.qsoCount);
  // rays
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * TAU + rnd() * 0.08;
    const r0 = 134 + rnd() * 26;
    const len = (58 + rnd() * 154) * bloom;
    const r1 = r0 + len;
    const alpha = (0.12 + rnd() * 0.26) * bloom;
    ctx.save();
    ctx.strokeStyle = hexToRgba(i % 5 === 0 ? C.cyan : C.amber, alpha);
    ctx.lineWidth = i % 4 === 0 ? 2.6 : 1.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
    ctx.restore();
  }
  // particles (bounded so the visual stays elegant, not cluttered)
  const particleCount = Math.min(84, Math.max(18, m.qsoCount));
  for (let i = 0; i < particleCount; i++) {
    const a = rnd() * TAU;
    const rr = (148 + Math.pow(rnd(), 0.7) * 172) * (0.72 + 0.28 * bloom);
    const px = cx + Math.cos(a) * rr;
    const py = cy + Math.sin(a) * rr * 0.9;
    const tw = 0.55 + 0.45 * Math.sin(p * Math.PI * 10 + i * 1.7);
    const size = 1.6 + rnd() * 3.2;
    const e = easeOutCubic(seg(p, 0.2 + (i / particleCount) * 0.22, 0.4 + (i / particleCount) * 0.22));
    ctx.beginPath();
    ctx.arc(px, py, size * e, 0, TAU);
    ctx.fillStyle = i % 4 === 0 ? hexToRgba(C.cyan, 0.72 * tw * e) : hexToRgba('#60A5FA', 0.86 * tw * e);
    ctx.fill();
  }

  // Center medallion with the first call of that day
  const me = easeOutCubic(seg(p, 0.24, 0.46));
  ctx.save();
  ctx.globalAlpha = me;
  ctx.beginPath();
  ctx.arc(cx, cy, 112, 0, TAU);
  const med = ctx.createRadialGradient(cx, cy - 30, 12, cx, cy, 116);
  med.addColorStop(0, 'rgba(255,255,255,0.96)');
  med.addColorStop(1, 'rgba(226,232,240,0.96)');
  ctx.fillStyle = med;
  ctx.fill();
  ctx.strokeStyle = 'rgba(37,99,235,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  const country = countryOf(m.country, env);
  const callSize = fitSize(ctx, m.call, 180, 36, FONT.mono, 700, 22);
  drawText(ctx, m.call, cx, cy - 34, {
    size: callSize,
    family: FONT.mono,
    weight: 700,
    color: C.amber,
    alpha: me,
    align: 'center',
  });
  drawText(ctx, country || '', cx, cy + 10, {
    size: 24,
    family: FONT.serif,
    weight: 500,
    color: C.cream,
    alpha: 0.72 * me,
    align: 'center',
  });
  // small signal glyph
  drawSignalMark(ctx, cx, cy + 58, 24, C.cream, 0.5 * me);

  // Narrative
  const be = easeOutCubic(seg(p, 0.42, 0.58));
  const body = tr(lang, `scenes.moment.${m.kind}.body`, {
    date: formatDate(m.date, lang, 'long'),
    count: formatInt(lang, m.qsoCount),
    call: m.call,
  });
  const after = drawParagraph(ctx, body, M, 1414, 880, {
    size: isZh ? 34 : 29,
    weight: 500,
    family: FONT.serif,
    color: C.cream,
    alpha: 0.92 * be,
    lineHeight: isZh ? 56 : 45,
    maxLines: 4,
  });
  const note = tr(lang, `scenes.moment.${m.kind}.note`, {
    call: m.call,
    countryPart: country ? tr(lang, 'scenes.moment.countryPart', { country }) : '',
  });
  drawParagraph(ctx, note, M, Math.max(after.y + 16, 1630), 880, {
    size: isZh ? 29 : 25,
    weight: 500,
    family: FONT.serif,
    color: C.amber,
    alpha: 0.86 * easeOutCubic(seg(p, 0.5, 0.66)),
    lineHeight: isZh ? 45 : 38,
  });

  drawChrome(env);
}

/* ------------------------------------------------------------------ */
/* 13 · Awards scrapbook                                               */
/* ------------------------------------------------------------------ */

interface CardPlacement {
  cx: number;
  cy: number;
  maxW: number;
  maxH: number;
  angle: number;
}

function drawAwardCard(
  env: SceneEnv,
  img: AwardImage,
  p: CardPlacement,
  enter: number,
  delayIndex: number,
  captionSize: number,
  padding: number,
  shadow = true,
): void {
  const { ctx, isZh, lang } = env;
  if (enter <= 0) return;
  const rawCaption = (isZh ? img.captionZh : img.captionEn) || '';
  const caption = rawCaption || tr(lang, 'scenes.awards.polaroidFallback');
  setFont(ctx, 600, captionSize, isZh ? FONT.serif : FONT.sans);
  const capMaxW = p.maxW - 26;
  let lines = wrapLines(ctx, caption, capMaxW);
  if (lines.length > 2) {
    lines = [lines[0], `${lines.slice(1).join(' ').slice(0, Math.max(4, lines[1].length - 1))}…`];
  }
  const lineH = Math.round(captionSize * 1.32);
  const capArea = lines.length * lineH + 12;
  const innerW = p.maxW - padding * 2;
  const innerH = p.maxH - padding * 2 - capArea;
  const scale = Math.min(innerW / img.width, innerH / img.height);
  const iw = img.width * scale;
  const ih = img.height * scale;
  const cardW = iw + padding * 2;
  const cardH = ih + padding * 2 + capArea;

  const e = easeOutCubic(clamp01(enter));
  const dx = (delayIndex % 2 === 0 ? -1 : 1) * (1 - e) * 26;
  const dy = (1 - e) * 56;
  const angle = p.angle * (0.55 + 0.45 * e);

  ctx.save();
  ctx.globalAlpha *= e;
  ctx.translate(p.cx + dx, p.cy + dy);
  ctx.rotate((angle * Math.PI) / 180);

  // soft cast shadow
  if (shadow) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 34;
    ctx.shadowOffsetY = 18;
    ctx.shadowOffsetX = 4;
    fillRoundRect(ctx, -cardW / 2, -cardH / 2, cardW, cardH, 10, '#334155');
    ctx.restore();
  }
  // paper card
  const pg = ctx.createLinearGradient(0, -cardH / 2, 0, cardH / 2);
  pg.addColorStop(0, '#0F172A');
  pg.addColorStop(1, '#475569');
  fillRoundRect(ctx, -cardW / 2, -cardH / 2, cardW, cardH, 10, pg);
  strokeRoundRect(ctx, -cardW / 2, -cardH / 2, cardW, cardH, 10, 'rgba(15,23,42,0.1)', 1.4);

  // image
  const ix = -iw / 2;
  const iy = -cardH / 2 + padding;
  ctx.save();
  roundRectPath(ctx, ix, iy, iw, ih, 3);
  ctx.clip();
  ctx.drawImage(img.bitmap, ix, iy, iw, ih);
  // subtle glossy photo sheen
  const sheen = ctx.createLinearGradient(ix, iy, ix + iw, iy + ih);
  sheen.addColorStop(0, 'rgba(255,255,255,0.16)');
  sheen.addColorStop(0.35, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(15,23,42,0.06)');
  ctx.fillStyle = sheen;
  ctx.fillRect(ix, iy, iw, ih);
  ctx.restore();
  // hairline around photo
  strokeRoundRect(ctx, ix, iy, iw, ih, 3, 'rgba(15,23,42,0.1)', 1.2);

  // caption
  const capTop = iy + ih + 11;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  setFont(ctx, 600, captionSize, isZh ? FONT.serif : FONT.sans);
  ctx.fillStyle = '#DBEAFE';
  ctx.globalAlpha *= 0.92;
  lines.forEach((line, i) => {
    ctx.fillText(line, 0, capTop + i * lineH);
  });
  ctx.globalAlpha /= 0.92;

  // washi tape
  const tapeW = Math.min(112, cardW * 0.34);
  const tapeH = 28;
  ctx.save();
  ctx.translate(-cardW * 0.1, -cardH / 2 - 4);
  ctx.rotate(-0.075);
  ctx.fillStyle = 'rgba(15,23,42,0.72)';
  ctx.fillRect(-tapeW / 2, -tapeH / 2, tapeW, tapeH);
  ctx.fillStyle = 'rgba(255,245,220,0.25)';
  ctx.fillRect(-tapeW / 2 + 4, -tapeH / 2 + 4, tapeW - 8, 5);
  ctx.strokeStyle = 'rgba(15,23,42,0.08)';
  ctx.lineWidth = 1;
  ctx.strokeRect(-tapeW / 2, -tapeH / 2, tapeW, tapeH);
  ctx.restore();
  ctx.restore();
}

export function drawAwards(env: SceneEnv): void {
  const { ctx, W, H, p, lang, isZh, assets } = env;
  const imgs = assets.awardImages;
  if (!imgs.length) return;

  drawBackdrop(env, {
    seed: 141,
    beaconX: W * 0.5,
    beaconY: H * 0.54,
    warmAlpha: 0.24,
    coolAlpha: 0.03,
    rings: false,
    grid: false,
    grain: 0.05,
    vignette: 0.3,
  });
  if (env.backdropOnly) return;
  // warm desk lamp bloom
  drawGlow(ctx, W * 0.5, 1080, 620, '#FDBA74', 0.15);
  drawEyebrow(env);

  drawHeading(env, tr(lang, 'scenes.awards.title'), M, 200, W - M * 2, {
    baseSize: isZh ? 86 : 68,
    weight: 800,
    family: isZh ? FONT.serif : FONT.display,
    lineHeightRatio: isZh ? 1.24 : 1.1,
  });

  drawParagraph(ctx, tr(lang, 'scenes.awards.body'), M, 454, 880, {
    size: isZh ? 33 : 28,
    weight: 500,
    family: FONT.serif,
    color: C.cream,
    alpha: 0.86 * easeOutCubic(seg(p, 0.08, 0.26)),
    lineHeight: isZh ? 52 : 43,
    maxLines: 3,
  });

  const n = imgs.length;
  const items: Array<{ idx: number; place: CardPlacement; cap: number; pad: number }> = [];
  if (n === 1) {
    items.push({ idx: 0, place: { cx: 540, cy: 1090, maxW: 740, maxH: 820, angle: -2 }, cap: 24, pad: 16 });
  } else if (n === 2) {
    items.push({ idx: 0, place: { cx: 296, cy: 1092, maxW: 440, maxH: 720, angle: -4.5 }, cap: 19, pad: 12 });
    items.push({ idx: 1, place: { cx: 786, cy: 1074, maxW: 440, maxH: 720, angle: 4 }, cap: 19, pad: 12 });
  } else if (n === 3) {
    items.push({ idx: 1, place: { cx: 262, cy: 908, maxW: 430, maxH: 560, angle: -6 }, cap: 18, pad: 11 });
    items.push({ idx: 2, place: { cx: 820, cy: 886, maxW: 430, maxH: 560, angle: 5.5 }, cap: 18, pad: 11 });
    items.push({ idx: 0, place: { cx: 540, cy: 1172, maxW: 580, maxH: 748, angle: -1.2 }, cap: 21, pad: 13 });
  } else if (n === 4) {
    const ps: CardPlacement[] = [
      { cx: 300, cy: 858, maxW: 430, maxH: 452, angle: -3.4 },
      { cx: 780, cy: 872, maxW: 430, maxH: 452, angle: 3.2 },
      { cx: 300, cy: 1384, maxW: 430, maxH: 452, angle: 2.8 },
      { cx: 780, cy: 1398, maxW: 430, maxH: 452, angle: -2.8 },
    ];
    [0, 1, 3, 2].forEach((idx) => items.push({ idx, place: ps[idx], cap: 17, pad: 11 }));
  } else if (n === 5) {
    const ps: CardPlacement[] = [
      { cx: 205, cy: 824, maxW: 300, maxH: 420, angle: -4 },
      { cx: 540, cy: 842, maxW: 300, maxH: 432, angle: 1.8 },
      { cx: 875, cy: 824, maxW: 300, maxH: 420, angle: 4.2 },
      { cx: 332, cy: 1352, maxW: 390, maxH: 470, angle: -2.8 },
      { cx: 750, cy: 1364, maxW: 390, maxH: 470, angle: 2.6 },
    ];
    [0, 2, 1, 3, 4].forEach((idx) => items.push({ idx, place: ps[idx], cap: 15, pad: 10 }));
  } else if (n === 6) {
    const ps: CardPlacement[] = [
      { cx: 195, cy: 820, maxW: 298, maxH: 420, angle: -4 },
      { cx: 540, cy: 836, maxW: 304, maxH: 430, angle: 1.8 },
      { cx: 885, cy: 820, maxW: 298, maxH: 420, angle: 4.2 },
      { cx: 195, cy: 1344, maxW: 298, maxH: 442, angle: 3.4 },
      { cx: 540, cy: 1364, maxW: 304, maxH: 450, angle: -1.8 },
      { cx: 885, cy: 1344, maxW: 298, maxH: 442, angle: -3.6 },
    ];
    [0, 2, 1, 3, 5, 4].forEach((idx) => items.push({ idx, place: ps[idx], cap: 14, pad: 9 }));
  } else {
    // Arbitrary number of photos: lay the whole collection out as a grid
    // instead of dropping anything past the sixth image.
    const regionX = 96;
    const regionW = W - 192;
    const regionY = 760;
    const regionH = 800;
    const cols = Math.min(6, Math.ceil(Math.sqrt(n * 1.08)));
    const rows = Math.ceil(n / cols);
    const gap = rows > 2 || cols > 3 ? 12 : 18;
    const cellW = (regionW - gap * (cols - 1)) / cols;
    const cellH = (regionH - gap * (rows - 1)) / rows;
    const cap = Math.max(9, Math.min(14, Math.round(cellH * 0.085)));
    const pad = Math.max(5, Math.min(9, Math.round(Math.min(cellW, cellH) * 0.04)));
    for (let i = 0; i < n; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const cx = regionX + col * (cellW + gap) + cellW / 2;
      const cy = regionY + row * (cellH + gap) + cellH / 2;
      const angle = ((i * 7) % 5 - 2) * 0.8;
      items.push({
        idx: i,
        place: { cx, cy, maxW: cellW - 8, maxH: cellH - 8, angle },
        cap,
        pad,
      });
    }
  }
  const startBase = n > 6 ? 0.1 : 0.16;
  const startStep = n > 6 ? Math.min(0.022, 0.3 / n) : 0.055;
  const span = n > 6 ? 0.16 : 0.24;
  items.forEach((item, order) => {
    const img = imgs[item.idx];
    if (!img) return;
    const start = startBase + order * startStep;
    const enter = seg(p, start, start + span);
    drawAwardCard(env, img, item.place, enter, order, item.cap, item.pad);
  });

  // Note + count
  const fe = easeOutCubic(seg(p, 0.44, 0.62));
  drawHairline(ctx, 320, 1622, 760, 1622, 'rgba(37,99,235,0.28)', 1.2, 0.7 * fe);
  drawParagraph(ctx, tr(lang, 'scenes.awards.note'), 140, 1640, 800, {
    size: isZh ? 31 : 26,
    weight: 600,
    family: FONT.serif,
    color: C.amber,
    alpha: 0.92 * fe,
    align: 'center',
    lineHeight: isZh ? 44 : 38,
  });
  drawText(ctx, tr(lang, 'scenes.awards.count', { count: n }), W / 2, 1700, {
    size: 20,
    family: isZh ? FONT.serif : FONT.mono,
    weight: 500,
    color: C.muted,
    alpha: 0.78 * fe,
    align: 'center',
  });

  drawChrome(env);
}

/* ------------------------------------------------------------------ */
/* 14 · Callsigns & grids (portable / multi-log identities)            */
/* ------------------------------------------------------------------ */

export function drawStation(env: SceneEnv): void {
  const { ctx, W, H, p, data, lang, isZh } = env;
  drawBackdrop(env, { seed: 77, beaconX: W * 0.84, beaconY: H * 0.14, rings: false, grid: true });
  if (env.backdropOnly) return;
  drawEyebrow(env);

  drawHeading(env, tr(lang, 'scenes.station.title'), M, 200, W - M * 2, {
    baseSize: isZh ? 86 : 68,
    weight: 800,
    family: isZh ? FONT.serif : FONT.display,
    lineHeightRatio: isZh ? 1.24 : 1.1,
  });

  const gridCount = data.myGrids.length;
  const callCount = data.stationCalls.length;
  const heroTarget = gridCount > 0 ? gridCount : callCount;
  const he = easeOutCubic(seg(p, 0.04, 0.28));
  drawHeroNumber(ctx, formatInt(lang, countUp(heroTarget, p, 0.06, 0.32)), M - 4, 462, 212, {
    fill: amberGradient(ctx, 470, 680),
  });
  setFont(ctx, 800, 212, FONT.display);
  const numW = ctx.measureText(formatInt(lang, heroTarget)).width;
  drawParagraph(
    ctx,
    tr(lang, gridCount > 0 ? 'scenes.station.unit' : 'scenes.station.unitNoGrid'),
    M + numW + 26,
    502,
    470,
    {
      size: isZh ? 34 : 28,
      weight: 600,
      family: FONT.serif,
      color: C.cream,
      alpha: 0.92 * he,
      lineHeight: isZh ? 54 : 40,
      maxLines: 2,
    },
  );

  const bodyText =
    gridCount > 0
      ? tr(lang, 'scenes.station.body', { calls: formatInt(lang, callCount), grids: formatInt(lang, gridCount) })
      : tr(lang, 'scenes.station.bodyNoGrid', { calls: formatInt(lang, callCount) });
  drawParagraph(ctx, bodyText, M, 704, 890, {
    size: isZh ? 33 : 26,
    weight: 500,
    family: FONT.serif,
    color: C.cream,
    alpha: 0.88 * easeOutCubic(seg(p, 0.16, 0.34)),
    lineHeight: isZh ? 51 : 40,
    maxLines: 3,
  });

  // Callsigns used (portable suffixes and club prefixes stay distinct).
  const calls = data.stationCalls.slice(0, 4);
  const listIn = easeOutCubic(seg(p, 0.22, 0.36));
  drawHairline(ctx, M, 846, W - M, 846, C.line, 1.2, 0.75 * listIn);
  spacedText(ctx, isZh ? tr(lang, 'scenes.station.callsTitle') : tr(lang, 'scenes.station.callsTitle').toUpperCase(), M, 868, {
    size: 18,
    tracking: 3,
    color: C.muted,
    alpha: 0.85 * listIn,
    family: FONT.mono,
    weight: 600,
  });
  if (data.stationCalls.length > calls.length) {
    drawText(ctx, tr(lang, 'scenes.station.more', { count: formatInt(lang, data.stationCalls.length - calls.length) }), W - M, 868, {
      size: 16,
      family: FONT.mono,
      weight: 600,
      color: C.muted,
      alpha: 0.8 * listIn,
      align: 'right',
    });
  }
  calls.forEach((item, i) => {
    const a = easeOutCubic(seg(p, 0.24 + i * 0.04, 0.38 + i * 0.04));
    const y = 918 + i * 56;
    ctx.save();
    ctx.globalAlpha *= clamp01(a);
    ctx.translate((1 - a) * 18, 0);
    drawText(ctx, item.call, M, y, { size: 31, family: FONT.mono, weight: 700, color: C.cream });
    drawText(ctx, tr(lang, 'scenes.station.times', { count: formatInt(lang, item.count) }), W - M, y + 4, {
      size: 23,
      family: FONT.sans,
      weight: 700,
      color: i === 0 ? C.amber : C.muted,
      align: 'right',
    });
    ctx.restore();
  });

  // Operating grids.
  const grids = data.myGrids.slice(0, 6);
  const gLabelY = 1172;
  drawHairline(ctx, M, gLabelY - 22, W - M, gLabelY - 22, C.line, 1.2, 0.75 * listIn);
  spacedText(ctx, isZh ? tr(lang, 'scenes.station.gridsTitle') : tr(lang, 'scenes.station.gridsTitle').toUpperCase(), M, gLabelY, {
    size: 18,
    tracking: 3,
    color: C.muted,
    alpha: 0.85 * listIn,
    family: FONT.mono,
    weight: 600,
  });
  if (data.myGrids.length > grids.length) {
    drawText(ctx, tr(lang, 'scenes.station.more', { count: formatInt(lang, data.myGrids.length - grids.length) }), W - M, gLabelY, {
      size: 16,
      family: FONT.mono,
      weight: 600,
      color: C.muted,
      alpha: 0.8 * listIn,
      align: 'right',
    });
  }
  const colW = (W - M * 2 - 36) / 2;
  grids.forEach((g, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = M + col * (colW + 36);
    const y = gLabelY + 58 + row * 62;
    const a = easeOutCubic(seg(p, 0.3 + i * 0.035, 0.44 + i * 0.035));
    ctx.save();
    ctx.globalAlpha *= clamp01(a);
    ctx.translate(0, (1 - a) * 12);
    fillRoundRect(ctx, x, y + 10, 20, 2.5, 0, hexToRgba(C.amber, 0.9));
    drawText(ctx, g.grid, x + 32, y - 4, { size: 28, family: FONT.mono, weight: 700, color: C.cream });
    drawText(ctx, tr(lang, 'scenes.station.times', { count: formatInt(lang, g.count) }), x + colW, y + 2, {
      size: 19,
      family: FONT.sans,
      weight: 600,
      color: C.muted,
      align: 'right',
    });
    ctx.restore();
  });

  // Worked-grid reach + new DXCC.
  const fe = easeOutCubic(seg(p, 0.44, 0.62));
  drawHairline(ctx, M, 1520, W - M, 1520, C.line, 1.2, 0.75 * fe);
  const summary =
    data.workedGridCount > 0
      ? tr(lang, 'scenes.station.worked', { count: formatInt(lang, data.workedGridCount) })
      : tr(lang, 'scenes.station.workedNone');
  drawText(ctx, summary, M, 1548, {
    size: isZh ? 27 : 22,
    family: isZh ? FONT.serif : FONT.sans,
    weight: 600,
    color: C.cream,
    alpha: 0.86 * fe,
  });
  if (data.newDxccCount > 0) {
    drawPill(ctx, tr(lang, 'scenes.station.newDxcc', { count: formatInt(lang, data.newDxccCount) }), W - M, 1540, {
      size: 19,
      align: 'right',
      bg: 'rgba(37,99,235,0.10)',
      border: 'rgba(37,99,235,0.30)',
      color: C.amber,
      dotColor: C.amber,
      alpha: fe,
    });
  }

  // Grid squares worked across the year.
  if (data.workedGrids.length) {
    const we = easeOutCubic(seg(p, 0.46, 0.64));
    spacedText(
      ctx,
      isZh ? tr(lang, 'scenes.station.workedTitle') : tr(lang, 'scenes.station.workedTitle').toUpperCase(),
      M,
      1614,
      { size: 16, tracking: 2.6, color: C.muted, alpha: 0.82 * we, family: FONT.mono, weight: 600 },
    );
    let gx2 = M;
    let gy2 = 1654;
    data.workedGrids.slice(0, 12).forEach((w) => {
      setFont(ctx, 700, 22, FONT.mono);
      const gw = ctx.measureText(w.grid).width;
      const cnt = formatInt(lang, w.count);
      setFont(ctx, 500, 14, FONT.mono);
      const cw = ctx.measureText(cnt).width;
      const itemW = gw + 6 + cw + 28;
      if (gx2 + itemW > W - M) {
        gx2 = M;
        gy2 += 44;
      }
      drawText(ctx, w.grid, gx2, gy2, { size: 22, family: FONT.mono, weight: 700, color: C.cream, alpha: 0.9 * we });
      drawText(ctx, cnt, gx2 + gw + 6, gy2 + 8, { size: 14, family: FONT.mono, weight: 600, color: C.amber, alpha: 0.85 * we });
      gx2 += itemW;
    });
  }

  drawChrome(env);
}

/* ------------------------------------------------------------------ */
/* 15 · Contests (ADIF CONTEST_ID / Cabrillo header)                   */
/* ------------------------------------------------------------------ */

export function drawContests(env: SceneEnv): void {
  const { ctx, W, H, p, data, lang, isZh } = env;
  drawBackdrop(env, { seed: 87, beaconX: W * 0.8, beaconY: H * 0.16, rings: false, grid: false });
  if (env.backdropOnly) return;
  drawEyebrow(env);

  drawHeading(env, tr(lang, 'scenes.contests.title'), M, 200, W - M * 2, {
    baseSize: isZh ? 86 : 68,
    weight: 800,
    family: isZh ? FONT.serif : FONT.display,
    lineHeightRatio: isZh ? 1.24 : 1.1,
  });

  const n = data.contests.length;
  const he = easeOutCubic(seg(p, 0.04, 0.28));
  drawHeroNumber(ctx, formatInt(lang, countUp(n, p, 0.06, 0.32)), M - 4, 462, 212, {
    fill: amberGradient(ctx, 470, 680),
  });
  setFont(ctx, 800, 212, FONT.display);
  const numW = ctx.measureText(formatInt(lang, n)).width;
  drawParagraph(ctx, tr(lang, 'scenes.contests.unit'), M + numW + 26, 502, 440, {
    size: isZh ? 34 : 28,
    weight: 600,
    family: FONT.serif,
    color: C.cream,
    alpha: 0.92 * he,
    lineHeight: isZh ? 54 : 40,
    maxLines: 2,
  });

  drawParagraph(
    ctx,
    tr(lang, 'scenes.contests.body', {
      count: formatInt(lang, n),
      qso: formatInt(lang, data.contestQsoCount),
    }),
    M,
    704,
    890,
    {
      size: isZh ? 33 : 27,
      weight: 500,
      family: FONT.serif,
      color: C.cream,
      alpha: 0.88 * easeOutCubic(seg(p, 0.16, 0.34)),
      lineHeight: isZh ? 51 : 42,
      maxLines: 3,
    },
  );

  const listIn = easeOutCubic(seg(p, 0.22, 0.36));
  drawHairline(ctx, M, 846, W - M, 846, C.line, 1.2, 0.75 * listIn);
  spacedText(ctx, isZh ? tr(lang, 'scenes.contests.topList') : tr(lang, 'scenes.contests.topList').toUpperCase(), M, 868, {
    size: 18,
    tracking: 3,
    color: C.muted,
    alpha: 0.85 * listIn,
    family: FONT.mono,
    weight: 600,
  });

  const rows = data.contests.slice(0, 6);
  const maxCount = Math.max(1, ...rows.map((r) => r.count));
  const rowTop = 924;
  const rowH = rows.length > 4 ? Math.min(96, 540 / rows.length) : 104;
  const barX = M + 54;
  const barW = W - M * 2 - 54;
  rows.forEach((c, i) => {
    const a = easeOutCubic(seg(p, 0.26 + i * 0.045, 0.42 + i * 0.045));
    const y = rowTop + i * rowH;
    const label = contestLabel(c.id, lang);
    ctx.save();
    ctx.globalAlpha *= clamp01(a);
    ctx.translate((1 - a) * 20, 0);
    drawText(ctx, String(i + 1).padStart(2, '0'), M, y + 5, {
      size: 16,
      family: FONT.mono,
      weight: 600,
      color: C.amber,
      alpha: 0.8,
    });
    const labelSize = Math.min(30, fitSize(ctx, label, barW - 130, 30, FONT.sans, 700, 16));
    drawText(ctx, label, barX, y, { size: labelSize, family: FONT.sans, weight: 700, color: C.cream });
    const range =
      c.firstDate === c.lastDate
        ? formatDate(c.firstDate, lang, 'monthDay')
        : tr(lang, 'scenes.contests.range', {
            start: formatDate(c.firstDate, lang, 'monthDay'),
            end: formatDate(c.lastDate, lang, 'monthDay'),
          });
    drawText(ctx, range, barX, y + labelSize + 6, {
      size: isZh ? 16 : 14,
      family: isZh ? FONT.sans : FONT.mono,
      weight: 500,
      color: C.muted,
      alpha: 0.82,
    });
    drawText(ctx, tr(lang, 'scenes.contests.times', { count: formatInt(lang, c.count) }), W - M, y + 2, {
      size: 26,
      family: FONT.sans,
      weight: 700,
      color: i === 0 ? C.amber : C.cream,
      align: 'right',
    });
    const trackY = y + Math.min(72, rowH - 22);
    fillRoundRect(ctx, barX, trackY, barW, 6, 3, 'rgba(15,23,42,0.06)');
    fillRoundRect(ctx, barX, trackY, Math.max(6, barW * (c.count / maxCount)), 6, 3, hexToRgba(C.amber, i === 0 ? 0.92 : 0.42));
    ctx.restore();
  });

  const fe = easeOutCubic(seg(p, 0.44, 0.62));
  drawHairline(ctx, M, 1520, W - M, 1520, C.line, 1.2, 0.75 * fe);
  drawPill(ctx, tr(lang, 'scenes.contests.qsoCount', { count: formatInt(lang, data.contestQsoCount) }), M, 1540, {
    size: 19,
    bg: 'rgba(37,99,235,0.10)',
    border: 'rgba(37,99,235,0.30)',
    color: C.amber,
    dotColor: C.amber,
    alpha: fe,
  });
  if (data.contests.length > rows.length) {
    drawText(ctx, tr(lang, 'scenes.contests.other', { count: formatInt(lang, data.contests.length - rows.length) }), W - M, 1552, {
      size: 19,
      family: FONT.sans,
      weight: 600,
      color: C.muted,
      alpha: 0.85 * fe,
      align: 'right',
    });
  }

  drawChrome(env);
}

/* ------------------------------------------------------------------ */
/* 18 · Confirmations, awards & band-points                             */
/* ------------------------------------------------------------------ */

export function drawHonors(env: SceneEnv): void {
  const { ctx, W, H, p, data, lang, isZh } = env;
  const h = data.honors;
  const c = h.confirmations;
  const bp = h.bandPoints;
  const zones = h.zones;
  const act = h.activations;
  drawBackdrop(env, { seed: 161, beaconX: W * 0.82, beaconY: H * 0.16, warmAlpha: 0.14, coolAlpha: 0.05, rings: false, grid: false });
  if (env.backdropOnly) return;
  drawEyebrow(env);

  drawHeading(env, tr(lang, 'scenes.honors.title'), M, 200, W - M * 2, {
    baseSize: isZh ? 86 : 68,
    weight: 800,
    family: isZh ? FONT.serif : FONT.display,
    lineHeightRatio: isZh ? 1.24 : 1.1,
  });

  const hasConf = c.hasData;
  const heroTarget = hasConf ? c.confirmedDxcc : bp.worked;
  const heroStr = formatInt(lang, heroTarget);
  const heroSize = fitSize(ctx, heroStr, 560, 212, FONT.display, 800, 110);
  const he = easeOutCubic(seg(p, 0.04, 0.28));
  drawHeroNumber(ctx, formatInt(lang, countUp(heroTarget, p, 0.06, 0.32)), M - 4, 462, heroSize, {
    fill: amberGradient(ctx, 470, 680),
  });
  setFont(ctx, 800, heroSize, FONT.display);
  const numW = ctx.measureText(heroStr).width;
  drawParagraph(
    ctx,
    tr(lang, hasConf ? 'scenes.honors.unitConfirmedDxcc' : 'scenes.honors.unitBandPoints'),
    M + numW + 24,
    500,
    Math.max(220, W - M - (M + numW + 24)),
    {
      size: isZh ? 34 : 28,
      weight: 600,
      family: FONT.serif,
      color: C.cream,
      alpha: 0.92 * he,
      lineHeight: isZh ? 54 : 40,
      maxLines: 2,
    },
  );

  const body = hasConf
    ? tr(lang, 'scenes.honors.bodyWithConf', {
        total: formatInt(lang, c.totalQso),
        confirmed: formatInt(lang, c.confirmedQso),
        lotw: formatInt(lang, c.lotwQso),
        confirmedDxcc: formatInt(lang, c.confirmedDxcc),
      })
    : tr(lang, 'scenes.honors.bodyNoConf');
  drawParagraph(ctx, body, M, 686, 900, {
    size: isZh ? 30 : 25,
    weight: 500,
    family: FONT.serif,
    color: C.cream,
    alpha: 0.88 * easeOutCubic(seg(p, 0.14, 0.32)),
    lineHeight: isZh ? 46 : 38,
    maxLines: 2,
  });

  // ---- Three summary tiles: band-mode points, zones, portable/expedition ----
  const stripY = 798;
  const stripH = 148;
  const tileGap = 12;
  const tileW = (W - M * 2 - tileGap * 2) / 3;

  const drawTile = (i: number, title: string, drawInner: (x: number, y: number, w: number, h: number, alpha: number) => void) => {
    const a = easeOutCubic(seg(p, 0.18 + i * 0.04, 0.34 + i * 0.04));
    const x = M + i * (tileW + tileGap);
    ctx.save();
    ctx.globalAlpha *= clamp01(a);
    ctx.translate(0, (1 - a) * 14);
    fillRoundRect(ctx, x, stripY, tileW, stripH, 4, 'rgba(255,255,255,0.76)');
    strokeRoundRect(ctx, x, stripY, tileW, stripH, 4, 'rgba(15,23,42,0.08)', 1);
    fillRoundRect(ctx, x + 20, stripY + 22, 24, 3, 0, i === 0 ? C.amber : i === 1 ? '#0284c7' : '#d97706');
    drawText(ctx, title, x + 20, stripY + 36, {
      size: 17,
      family: FONT.sans,
      weight: 600,
      color: C.muted,
    });
    drawInner(x, stripY, tileW, stripH, a);
    ctx.restore();
  };

  drawTile(0, tr(lang, 'scenes.honors.bandPointsTitle'), (x, y, w) => {
    const text = `${formatInt(lang, bp.worked)} ${tr(lang, 'scenes.honors.bandPointsLabel')}`;
    const size = Math.min(30, fitSize(ctx, text, w - 40, 30, FONT.sans, 800, 18));
    drawText(ctx, text, x + 20, y + 70, { size, family: FONT.sans, weight: 800, color: C.cream });
    drawText(ctx, `${formatInt(lang, bp.modeWorked)} ${tr(lang, 'scenes.honors.modePointsLabel')}`, x + 20, y + 112, {
      size: 17,
      family: FONT.sans,
      weight: 500,
      color: C.muted,
    });
  });

  drawTile(1, tr(lang, 'scenes.honors.zonesTitle'), (x, y, w) => {
    const hasCq = zones.cqZones.length > 0;
    const hasItu = zones.ituZones.length > 0;
    const l1 = `${tr(lang, 'scenes.honors.cqZonesLabel')} ${hasCq ? `${formatInt(lang, zones.cqZones.length)}/40` : '—'}`;
    const l2 = `${tr(lang, 'scenes.honors.ituZonesLabel')} ${hasItu ? `${formatInt(lang, zones.ituZones.length)}/90` : '—'}`;
    const s1 = Math.min(25, fitSize(ctx, l1, w - 40, 25, FONT.sans, 700, 15));
    drawText(ctx, l1, x + 20, y + 70, { size: s1, family: FONT.sans, weight: 700, color: C.cream });
    const s2 = Math.min(25, fitSize(ctx, l2, w - 40, 25, FONT.sans, 700, 15));
    drawText(ctx, l2, x + 20, y + 106, { size: s2, family: FONT.sans, weight: 700, color: C.cream });
  });

  drawTile(2, tr(lang, 'scenes.honors.activationsTitle'), (x, y, w) => {
    const hasAct = act.activationCount > 0;
    const value = hasAct ? `${formatInt(lang, act.activationCount)} ${tr(lang, 'scenes.honors.activationsUnit')}` : '—';
    const size = Math.min(28, fitSize(ctx, value, w - 40, 28, FONT.sans, 800, 18));
    drawText(ctx, value, x + 20, y + 70, { size, family: FONT.sans, weight: 800, color: C.cream });
    const sub = hasAct
      ? `${formatInt(lang, act.activationGrids.length)} ${tr(lang, 'scenes.honors.activationGrids')}`
      : act.workedParks.length || act.activatedParks.length
        ? tr(lang, 'scenes.honors.parksSub', {
            worked: formatInt(lang, act.workedParks.length),
            activated: formatInt(lang, act.activatedParks.length),
          })
        : '—';
    drawText(ctx, sub, x + 20, y + 112, {
      size: 16,
      family: FONT.sans,
      weight: 500,
      color: C.muted,
    });
  });

  // ---- Award progress grid (fills the lower half; 1–6 cards) ----
  const rows = awardRowsOf(h.awards);
  const areaX = M;
  const areaY = 992;
  const areaW = W - M * 2;
  const areaH = 660;
  const n = rows.length;
  const cols = n <= 2 ? Math.max(1, n) : 2;
  const rowCount = Math.ceil(n / cols);
  const gap = 14;
  const cardW = (areaW - gap * (cols - 1)) / cols;
  const cardH = Math.min(340, (areaH - gap * (rowCount - 1)) / rowCount);
  const totalH = rowCount * cardH + gap * (rowCount - 1);
  const startY = areaY + Math.max(0, (areaH - totalH) / 2);

  drawHairline(ctx, M, 966, W - M, 966, C.line, 1.2, 0.7);
  spacedText(ctx, isZh ? tr(lang, 'scenes.honors.awardsTitle') : tr(lang, 'scenes.honors.awardsTitle').toUpperCase(), M, 930, {
    size: 18,
    tracking: 3,
    color: C.muted,
    alpha: 0.88,
    family: FONT.mono,
    weight: 600,
  });

  rows.forEach((row, i) => {
    const col = i % cols;
    const r = Math.floor(i / cols);
    const x = areaX + col * (cardW + gap);
    const y = startY + r * (cardH + gap);
    const a = easeOutCubic(seg(p, 0.24 + i * 0.035, 0.42 + i * 0.035));
    const barP = easeOutCubic(seg(p, 0.32 + i * 0.035, 0.58 + i * 0.035));
    const frac = row.target > 0 ? Math.min(1, row.worked / row.target) : 0;
    const pad = cardH > 280 ? 30 : 22;
    ctx.save();
    ctx.globalAlpha *= clamp01(a);
    ctx.translate(0, (1 - a) * 16);
    fillRoundRect(ctx, x, y, cardW, cardH, 4, 'rgba(255,255,255,0.84)');
    strokeRoundRect(ctx, x, y, cardW, cardH, 4, 'rgba(15,23,42,0.08)', 1);
    fillRoundRect(ctx, x + pad, y + pad, 30, 4, 0, i === 0 ? C.amber : '#0EA5E9');

    const label = tr(lang, row.labelKey);
    const labelSize = Math.min(cardH > 280 ? 28 : 22, fitSize(ctx, label, cardW - pad * 2, cardH > 280 ? 28 : 22, FONT.sans, 700, 15));
    drawText(ctx, label, x + pad, y + pad + (cardH > 280 ? 20 : 10), {
      size: labelSize,
      family: FONT.sans,
      weight: 700,
      color: C.cream,
    });

    const barH = 9;
    const barY = y + cardH - (cardH > 280 ? 102 : 72);
    const valStr = formatInt(lang, row.worked);
    const targetStr = `/${formatInt(lang, row.target)}`;
    const vSize = Math.min(cardH > 280 ? 76 : 58, fitSize(ctx, valStr, cardW - pad * 2 - 90, cardH > 280 ? 72 : 56, FONT.display, 800, 30));
    const valueY = barY - vSize - 14;
    drawText(ctx, valStr, x + pad, valueY, {
      size: vSize,
      family: FONT.display,
      weight: 800,
      color: C.cream,
    });
    setFont(ctx, 800, vSize, FONT.display);
    const vw = ctx.measureText(valStr).width;
    drawText(ctx, targetStr, x + pad + vw + 6, valueY + vSize * 0.48, {
      size: Math.max(18, vSize * 0.4),
      family: FONT.mono,
      weight: 600,
      color: C.muted,
    });

    fillRoundRect(ctx, x + pad, barY, cardW - pad * 2, barH, 4, 'rgba(15,23,42,0.07)');
    fillRoundRect(ctx, x + pad, barY, Math.max(8, (cardW - pad * 2) * frac * barP), barH, 4, i === 0 ? hexToRgba(C.amber, 0.95) : 'rgba(14,165,233,0.86)');

    let sub = '';
    if (row.key === 'pota') {
      sub = tr(lang, 'scenes.honors.awardPotaSub', {
        worked: formatInt(lang, row.worked),
        activated: formatInt(lang, row.activated || 0),
      });
    } else if (hasConf) {
      sub = tr(lang, 'scenes.honors.awardConfirmed', {
        confirmed: formatInt(lang, row.confirmed),
        lotw: formatInt(lang, row.lotw),
      });
    }
    if (sub) {
      drawText(ctx, sub, x + pad, barY + 20, {
        size: cardH > 280 ? 18 : 15,
        family: FONT.sans,
        weight: 500,
        color: C.muted,
      });
    }
    ctx.restore();
  });

  drawChrome(env);
}

/* ------------------------------------------------------------------ */
/* 19 · Rare prefixes (DXCC rarity ranking)                            */
/* ------------------------------------------------------------------ */

export function drawRarePrefixes(env: SceneEnv): void {
  const { ctx, W, H, p, data, lang, isZh } = env;
  drawBackdrop(env, { seed: 67, beaconX: W * 0.82, beaconY: H * 0.17, rings: false, grid: false });
  if (env.backdropOnly) return;
  drawEyebrow(env);

  drawHeading(env, tr(lang, 'scenes.rarePrefixes.title'), M, 200, W - M * 2, {
    baseSize: isZh ? 86 : 68,
    weight: 800,
    family: isZh ? FONT.serif : FONT.display,
    lineHeightRatio: isZh ? 1.24 : 1.1,
  });

  const list = data.rarePrefixes;
  const n = list.length;
  const he = easeOutCubic(seg(p, 0.04, 0.28));
  drawHeroNumber(ctx, formatInt(lang, countUp(n, p, 0.06, 0.32)), M - 4, 462, 212, {
    fill: amberGradient(ctx, 470, 680),
  });
  setFont(ctx, 800, 212, FONT.display);
  const numW = ctx.measureText(formatInt(lang, n)).width;
  drawParagraph(ctx, tr(lang, 'scenes.rarePrefixes.unit'), M + numW + 26, 502, 470, {
    size: isZh ? 34 : 28,
    weight: 600,
    family: FONT.serif,
    color: C.cream,
    alpha: 0.92 * he,
    lineHeight: isZh ? 54 : 40,
    maxLines: 2,
  });

  drawParagraph(
    ctx,
    tr(lang, 'scenes.rarePrefixes.body', {
      count: formatInt(lang, n),
      qso: formatInt(lang, data.rarePrefixQsoCount),
    }),
    M,
    704,
    900,
    {
      size: isZh ? 33 : 27,
      weight: 500,
      family: FONT.serif,
      color: C.cream,
      alpha: 0.88 * easeOutCubic(seg(p, 0.16, 0.34)),
      lineHeight: isZh ? 51 : 42,
      maxLines: 3,
    },
  );

  const listIn = easeOutCubic(seg(p, 0.22, 0.36));
  drawHairline(ctx, M, 846, W - M, 846, C.line, 1.2, 0.75 * listIn);
  spacedText(ctx, isZh ? tr(lang, 'scenes.rarePrefixes.topList') : tr(lang, 'scenes.rarePrefixes.topList').toUpperCase(), M, 868, {
    size: 18,
    tracking: 3,
    color: C.muted,
    alpha: 0.85 * listIn,
    family: FONT.mono,
    weight: 600,
  });
  const rows = list.slice(0, 5);
  if (list.length > rows.length) {
    drawText(ctx, tr(lang, 'scenes.rarePrefixes.more', { count: formatInt(lang, list.length - rows.length) }), W - M, 868, {
      size: 16,
      family: FONT.mono,
      weight: 600,
      color: C.muted,
      alpha: 0.8 * listIn,
      align: 'right',
    });
  }

  const rowTop = 924;
  const rowH = rows.length > 4 ? Math.min(96, 540 / rows.length) : 104;
  const barX = M + 78;
  const barW = W - M - barX;
  rows.forEach((r, i) => {
    const a = easeOutCubic(seg(p, 0.26 + i * 0.045, 0.42 + i * 0.045));
    const y = rowTop + i * rowH;
    ctx.save();
    ctx.globalAlpha *= clamp01(a);
    ctx.translate((1 - a) * 20, 0);

    drawText(ctx, `#${String(r.rank).padStart(2, '0')}`, M, y + 5, {
      size: 16,
      family: FONT.mono,
      weight: 700,
      color: C.amber,
      alpha: 0.9,
    });
    drawText(ctx, r.prefix, barX, y - 4, {
      size: 34,
      family: FONT.mono,
      weight: 700,
      color: C.cream,
    });
    setFont(ctx, 700, 34, FONT.mono);
    const pw = ctx.measureText(r.prefix).width;
    const name = localizeCountry(r.entityEn, lang) ?? r.entityEn;
    const nameSize = Math.min(24, fitSize(ctx, name, Math.max(120, W - M - (barX + pw + 18) - 90), 24, FONT.sans, 600, 15));
    drawText(ctx, name, barX + pw + 18, y + 3, {
      size: nameSize,
      family: FONT.sans,
      weight: 600,
      color: C.cream,
      alpha: 0.86,
    });
    // Full worked callsigns sit in the free space beside the entity name.
    setFont(ctx, 600, nameSize, FONT.sans);
    const nameW = ctx.measureText(name).width;
    const callX = barX + pw + 18 + nameW + 16;
    const callMax = W - M - callX - 74;
    const callText = r.calls.join(' · ');
    const dateText = formatDate(r.qsoDate, lang, 'monthDay');
    if (callMax > 60) {
      const callSize = Math.min(isZh ? 23 : 22, fitSize(ctx, callText, callMax, isZh ? 23 : 22, FONT.mono, 700, 11));
      drawText(ctx, callText, callX, y + 5, {
        size: callSize,
        family: FONT.mono,
        weight: 700,
        color: C.cream,
        alpha: 0.9,
      });
      drawText(ctx, dateText, barX, y + 42, {
        size: 15,
        family: FONT.mono,
        weight: 500,
        color: C.muted,
        alpha: 0.82,
      });
    } else {
      const callSize = Math.min(18, fitSize(ctx, callText, W - M - barX - 10, 18, FONT.mono, 700, 11));
      drawText(ctx, callText, barX, y + 38, {
        size: callSize,
        family: FONT.mono,
        weight: 700,
        color: C.cream,
        alpha: 0.9,
      });
    }
    drawText(ctx, tr(lang, 'scenes.rarePrefixes.times', { count: formatInt(lang, r.count) }), W - M, y + 2, {
      size: 24,
      family: FONT.sans,
      weight: 700,
      color: i === 0 ? C.amber : C.cream,
      align: 'right',
    });

    // Rarity bar: rank 1 is the rarest and fills the widest track.
    const trackY = y + Math.min(76, rowH - 20);
    const frac = Math.max(0.06, (RARE_PREFIX_MAX_RANK - r.rank + 1) / RARE_PREFIX_MAX_RANK);
    fillRoundRect(ctx, barX, trackY, barW, 6, 3, 'rgba(15,23,42,0.06)');
    fillRoundRect(ctx, barX, trackY, Math.max(6, barW * frac), 6, 3, hexToRgba(C.amber, i === 0 ? 0.92 : 0.42));
    ctx.restore();
  });

  const fe = easeOutCubic(seg(p, 0.44, 0.62));
  drawHairline(ctx, M, 1520, W - M, 1520, C.line, 1.2, 0.75 * fe);
  drawPill(ctx, tr(lang, 'scenes.rarePrefixes.qsoCount', { count: formatInt(lang, data.rarePrefixQsoCount) }), M, 1540, {
    size: 19,
    bg: 'rgba(37,99,235,0.10)',
    border: 'rgba(37,99,235,0.30)',
    color: C.amber,
    dotColor: C.amber,
    alpha: fe,
  });

  drawChrome(env);
}
