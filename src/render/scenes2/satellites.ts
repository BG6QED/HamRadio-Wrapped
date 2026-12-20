import { M, TAU, countUp, drawEyebrow } from './shared';
import { geoOrthographic } from 'd3-geo';
import { C, FONT, type SceneEnv, clamp01, easeOutCubic, hexToRgba, seg } from '../core';
import { amberGradient, drawBackdrop, drawChrome, drawGlow, drawHairline, drawHeading, drawHeroNumber, drawParagraph, drawPill, drawText, fillRoundRect, setFont } from '../draw';
import { drawGlobeBase } from '../scenes1';
import { tr } from '../../lib/i18n';
import { formatInt } from '../../lib/format';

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
