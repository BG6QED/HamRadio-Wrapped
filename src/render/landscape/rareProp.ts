import { M, TAU, countUp, gradientFor, kicker, panel, themeOf, wideBackdrop, wideBody, wideChrome, wideTitle } from './shared';
import { geoGraticule10, geoOrthographic, geoPath } from 'd3-geo';
import { C, FONT, type SceneEnv, WORLD, clamp01, easeInOutCubic, easeOutCubic, hexToRgba, mulberry32, seg } from '../core';
import { drawGlow, drawGlowDot, drawHeroNumber, drawPill, drawText, fitSize, roundRectPath, setFont } from '../draw';
import { tr } from '../../lib/i18n';
import { distanceParts, formatDistance, formatInt } from '../../lib/format';
import { gridToLatLon } from '../../lib/geo';
import { type RarePropKind } from '../../types';
import { RARE_PALETTE, RARE_PANEL_CAPTION, drawRareScene, rareContactLabel, rareHeroGradient } from '../rareArt';

/* ------------------------------------------------------------------ */
/* 08 · Rare propagation                                               */
/* ------------------------------------------------------------------ */

export function drawRarePropWide(env: SceneEnv, kind: RarePropKind = 'EME'): void {
  const { ctx, p, data, lang, isZh } = env;
  const theme = themeOf(env);
  wideBackdrop(env);
  if (env.backdropOnly) return;
  wideChrome(env);
  kicker(env, tr(lang, 'scenes.rareProp.label'));

  const rare = data.rareProps.find((r) => r.kind === kind);
  if (!rare) return;
  const isEme = kind === 'EME';
  const kindKey = kind.charAt(0) + kind.slice(1).toLowerCase();
  const distance = formatDistance(384_400 * 2, lang);
  const titleKey = isEme ? 'scenes.rareProp.title' : `scenes.rareProp.title${kindKey}`;
  const bodyKey = isEme
    ? rare.count > 1
      ? 'scenes.rareProp.bodyEmeMany'
      : 'scenes.rareProp.bodyEme'
    : `scenes.rareProp.body${kindKey}${rare.count > 1 ? 'Many' : 'One'}`;
  const titleEnd = wideTitle(env, tr(lang, titleKey), M, 190, 740, {
    base: isZh ? 60 : 52,
    max: 68,
  });

  if (isEme) {
    const rt = distanceParts(384_400 * 2, lang);
    const de = easeOutCubic(seg(p, 0.06, 0.32));
    const valueText = formatInt(lang, countUp(rt.value, p, 0.08, 0.34));
    const vs = fitSize(ctx, formatInt(lang, rt.value), 600, 148, FONT.sans, 800, 92);
    ctx.save();
    ctx.globalAlpha *= clamp01(de);
    drawHeroNumber(ctx, valueText, M - 4, titleEnd + 26, vs, { fill: gradientFor(ctx, theme, titleEnd + 26, titleEnd + 26 + vs) });
    drawText(ctx, rt.unit, M, titleEnd + 26 + vs + 6, { size: 22, family: FONT.sans, weight: 700, color: theme.accent });
    ctx.restore();
    const bodyY = Math.min(700, titleEnd + 26 + vs + 54);
    wideBody(env, tr(lang, bodyKey, { count: formatInt(lang, rare.count), distance }), M, bodyY, 700, {
      alpha: easeOutCubic(seg(p, 0.18, 0.36)),
    });
  } else {
    const de = easeOutCubic(seg(p, 0.06, 0.32));
    const valueText = formatInt(lang, countUp(rare.count, p, 0.08, 0.34));
    const countText = formatInt(lang, rare.count);
    const vs = fitSize(ctx, countText, 600, 148, FONT.display, 800, 92);
    ctx.save();
    ctx.globalAlpha *= clamp01(de);
    drawHeroNumber(ctx, valueText, M - 4, titleEnd + 26, vs, {
      fill: rareHeroGradient(ctx, kind, titleEnd + 26, titleEnd + 26 + vs),
    });
    setFont(ctx, 800, vs, FONT.display);
    const nw = ctx.measureText(countText).width;
    drawText(
      ctx,
      isZh
        ? tr(lang, 'scenes.rareProp.unitCount')
        : tr(lang, rare.count === 1 ? 'scenes.rareProp.unitContact' : 'scenes.rareProp.unitContacts'),
      M + nw + 18,
      titleEnd + 26 + vs * 0.72,
      { size: 26, family: isZh ? FONT.serif : FONT.mono, weight: 600, color: RARE_PALETTE[kind].accent },
    );
    ctx.restore();
    const bodyY = titleEnd + 26 + vs + 36;
    wideBody(env, tr(lang, bodyKey, { count: countText, distance }), M, bodyY, 700, {
      alpha: easeOutCubic(seg(p, 0.18, 0.36)),
    });
  }

  // Right panel.
  const px = 884;
  const py = 168;
  const pw = 940;
  const ph = 784;
  const pa = easeOutCubic(seg(p, 0.06, 0.3));
  panel(ctx, px, py, pw, ph, { alpha: pa });
  ctx.save();
  ctx.globalAlpha *= clamp01(pa);

  if (isEme) {
    // Deep-space viewport inside the white panel: Earth, Moon, and the radio
    // wave round trip with visible wavefronts and a lunar reflection flash.
    drawText(ctx, RARE_PANEL_CAPTION[kind], px + pw / 2, py + 34, {
      size: 17,
      family: FONT.mono,
      weight: 600,
      color: C.muted,
      align: 'center',
      tracking: 2.6,
    });
    const ax = px + 28;
    const ay = py + 72;
    const aw = pw - 56;
    const ah = ph - 176;
    ctx.save();
    roundRectPath(ctx, ax, ay, aw, ah, 26);
    ctx.clip();
    const space = ctx.createLinearGradient(ax, ay, ax + aw, ay + ah);
    space.addColorStop(0, '#070B1C');
    space.addColorStop(0.55, '#0F1735');
    space.addColorStop(1, '#1A1338');
    ctx.fillStyle = space;
    ctx.fillRect(ax, ay, aw, ah);
    drawGlow(ctx, ax + 250, ay + ah * 0.62, 460, '#2563EB', 0.26);
    drawGlow(ctx, ax + aw - 150, ay + 150, 300, '#7C3AED', 0.2);

    // Star field with a few brighter twinkles.
    const rndS = mulberry32(2024);
    for (let i = 0; i < 110; i++) {
      const sx = ax + rndS() * aw;
      const sy = ay + rndS() * ah;
      const sr = 0.6 + rndS() * 1.5;
      const tw = 0.35 + 0.4 * (0.5 + 0.5 * Math.sin(p * Math.PI * 4 + i * 1.7));
      ctx.save();
      ctx.globalAlpha = clamp01(0.35 + rndS() * 0.55) * tw;
      ctx.fillStyle = i % 9 === 0 ? '#FDE68A' : '#E2E8F0';
      ctx.beginPath();
      ctx.arc(sx, sy, i % 13 === 0 ? sr * 1.7 : sr, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    // Orbit guide
    ctx.save();
    ctx.setLineDash([4, 12]);
    ctx.strokeStyle = 'rgba(148,163,184,0.25)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(ax + 250, ay + ah - 210, 540, 270, -0.2, 0, TAU);
    ctx.stroke();
    ctx.restore();

    const ec: [number, number] = [ax + 250, ay + ah - 210];
    const er = 116;
    const mc: [number, number] = [ax + aw - 198, ay + 162];
    const mr = 64;

    // ---- Earth (orthographic globe centred on the operator's station) ----
    const station = gridToLatLon(data.myGrid) || { lat: 39.9, lon: 116.4 };
    drawGlow(ctx, ec[0], ec[1], er * 1.7, '#3B82F6', 0.42);
    ctx.save();
    ctx.beginPath();
    ctx.arc(ec[0], ec[1], er + 8, 0, TAU);
    ctx.strokeStyle = 'rgba(96,165,250,0.38)';
    ctx.lineWidth = 3;
    ctx.stroke();
    const eg = ctx.createRadialGradient(ec[0] - er * 0.36, ec[1] - er * 0.4, er * 0.08, ec[0], ec[1], er * 1.04);
    eg.addColorStop(0, '#93C5FD');
    eg.addColorStop(0.38, '#3B82F6');
    eg.addColorStop(0.74, '#1D4ED8');
    eg.addColorStop(1, '#0B1E4B');
    ctx.beginPath();
    ctx.arc(ec[0], ec[1], er, 0, TAU);
    ctx.fillStyle = eg;
    ctx.fill();
    ctx.clip();
    const projE = geoOrthographic()
      .rotate([-station.lon, -station.lat])
      .translate([ec[0], ec[1]])
      .scale(er)
      .clipAngle(90);
    const pathE = geoPath(projE, ctx);
    ctx.beginPath();
    pathE(geoGraticule10() as never);
    ctx.strokeStyle = 'rgba(191,219,254,0.14)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.beginPath();
    pathE(WORLD as never);
    ctx.fillStyle = 'rgba(110,231,183,0.62)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(220,252,231,0.4)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    // A few soft cloud bands.
    const rndC = mulberry32(77);
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.ellipse(
        ec[0] - er * 0.6 + rndC() * er * 1.2,
        ec[1] - er * 0.6 + rndC() * er * 1.2,
        er * (0.16 + rndC() * 0.22),
        er * (0.04 + rndC() * 0.05),
        rndC() * Math.PI,
        0,
        TAU,
      );
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fill();
    }
    // Terminator shade + rim light.
    const term = ctx.createLinearGradient(ec[0] - er, ec[1] - er, ec[0] + er, ec[1] + er);
    term.addColorStop(0.35, 'rgba(2,6,23,0)');
    term.addColorStop(1, 'rgba(2,6,23,0.62)');
    ctx.fillStyle = term;
    ctx.fillRect(ec[0] - er, ec[1] - er, er * 2, er * 2);
    ctx.restore();
    ctx.save();
    ctx.beginPath();
    ctx.arc(ec[0], ec[1], er, Math.PI * 0.78, Math.PI * 1.68);
    ctx.strokeStyle = 'rgba(191,219,254,0.72)';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();

    // Station marker on the globe.
    const stPt = projE([station.lon, station.lat]) || [ec[0], ec[1]];
    const stPulse = 5 + 3 * Math.sin(p * Math.PI * 8);
    drawGlow(ctx, stPt[0], stPt[1], 34, '#F59E0B', 0.5);
    ctx.save();
    ctx.beginPath();
    ctx.arc(stPt[0], stPt[1], 11 + stPulse, 0, TAU);
    ctx.strokeStyle = 'rgba(253,230,138,0.6)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(stPt[0], stPt[1], 4.2, 0, TAU);
    ctx.fillStyle = '#FDE68A';
    ctx.fill();
    ctx.restore();
    drawPill(ctx, tr(lang, 'scenes.rareProp.station'), stPt[0], stPt[1] - 44, {
      size: 13,
      height: 28,
      paddingX: 11,
      align: 'center',
      bg: 'rgba(15,23,42,0.72)',
      border: 'rgba(253,230,138,0.55)',
      color: '#FDE68A',
      dotColor: '#F59E0B',
      family: FONT.sans,
    });

    // ---- Moon with maria, craters and phase shading ----
    drawGlow(ctx, mc[0], mc[1], mr * 2.1, '#E2E8F0', 0.24);
    const mg = ctx.createRadialGradient(mc[0] - mr * 0.42, mc[1] - mr * 0.46, mr * 0.08, mc[0], mc[1], mr * 1.06);
    mg.addColorStop(0, '#FFFFFF');
    mg.addColorStop(0.34, '#F1F5F9');
    mg.addColorStop(0.62, '#CBD5E1');
    mg.addColorStop(0.86, '#7C8798');
    mg.addColorStop(1, '#1E293B');
    ctx.beginPath();
    ctx.arc(mc[0], mc[1], mr, 0, TAU);
    ctx.fillStyle = mg;
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.arc(mc[0], mc[1], mr, 0, TAU);
    ctx.clip();
    // maria (dark basaltic plains)
    const maria: Array<[number, number, number, number]> = [
      [-0.28, -0.22, 0.34, 0.22],
      [0.14, -0.34, 0.26, 0.16],
      [-0.06, 0.06, 0.3, 0.2],
      [0.34, 0.14, 0.2, 0.15],
      [-0.36, 0.26, 0.18, 0.14],
    ];
    maria.forEach(([mx, my, rx, ry]) => {
      const gg = ctx.createRadialGradient(mc[0] + mx * mr, mc[1] + my * mr, 2, mc[0] + mx * mr, mc[1] + my * mr, Math.max(rx, ry) * mr);
      gg.addColorStop(0, 'rgba(71,85,105,0.42)');
      gg.addColorStop(1, 'rgba(71,85,105,0)');
      ctx.save();
      ctx.translate(mc[0] + mx * mr, mc[1] + my * mr);
      ctx.scale(rx, ry);
      ctx.beginPath();
      ctx.arc(0, 0, mr, 0, TAU);
      ctx.fillStyle = gg;
      ctx.fill();
      ctx.restore();
    });
    // craters with rim light
    const rndM = mulberry32(9);
    for (let i = 0; i < 11; i++) {
      const a = rndM() * TAU;
      const rr = Math.sqrt(rndM()) * mr * 0.8;
      const cr = 2.5 + rndM() * 8;
      const cx = mc[0] + Math.cos(a) * rr;
      const cy = mc[1] + Math.sin(a) * rr;
      ctx.beginPath();
      ctx.arc(cx, cy, cr, 0, TAU);
      ctx.fillStyle = `rgba(71,85,105,${0.18 + rndM() * 0.18})`;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx - cr * 0.18, cy - cr * 0.2, cr * 0.7, Math.PI * 0.9, Math.PI * 1.75);
      ctx.strokeStyle = 'rgba(255,255,255,0.42)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    // phase shadow from lower right
    const mShadow = ctx.createLinearGradient(mc[0] - mr, mc[1] - mr, mc[0] + mr, mc[1] + mr);
    mShadow.addColorStop(0.42, 'rgba(2,6,23,0)');
    mShadow.addColorStop(1, 'rgba(2,6,23,0.62)');
    ctx.fillStyle = mShadow;
    ctx.fillRect(mc[0] - mr, mc[1] - mr, mr * 2, mr * 2);
    ctx.restore();
    ctx.save();
    ctx.beginPath();
    ctx.arc(mc[0], mc[1], mr, Math.PI * 0.72, Math.PI * 1.62);
    ctx.strokeStyle = 'rgba(255,255,255,0.72)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();

    drawText(ctx, 'EARTH', ec[0], ec[1] + er + 22, {
      size: 14,
      family: FONT.mono,
      weight: 700,
      color: '#E2E8F0',
      alpha: 0.72,
      align: 'center',
      tracking: 3,
    });
    drawText(ctx, 'MOON', mc[0], mc[1] - mr - 34, {
      size: 14,
      family: FONT.mono,
      weight: 700,
      color: '#E2E8F0',
      alpha: 0.72,
      align: 'center',
      tracking: 3,
    });

    // ---- Radio path: station → Moon → station ----
    const mNear: [number, number] = [
      mc[0] + ((ec[0] - mc[0]) / Math.hypot(ec[0] - mc[0], ec[1] - mc[1])) * (mr + 3),
      mc[1] + ((ec[1] - mc[1]) / Math.hypot(ec[0] - mc[0], ec[1] - mc[1])) * (mr + 3),
    ];
    const outP0: [number, number] = [stPt[0] + 4, stPt[1] - 4];
    const outP1: [number, number] = mNear;
    const outC: [number, number] = [(outP0[0] + outP1[0]) / 2 - 30, Math.min(outP0[1], outP1[1]) - 210];
    const inP0: [number, number] = [mNear[0] + 10, mNear[1] + 14];
    const inP1: [number, number] = [stPt[0] + 14, stPt[1] + 12];
    const inC: [number, number] = [(inP0[0] + inP1[0]) / 2 + 10, Math.max(inP0[1], inP1[1]) + 118];

    const quadAt = (a: [number, number], c: [number, number], b: [number, number], t: number): [number, number] => {
      const mt = 1 - t;
      return [mt * mt * a[0] + 2 * mt * t * c[0] + t * t * b[0], mt * mt * a[1] + 2 * mt * t * c[1] + t * t * b[1]];
    };

    const drawBeam = (
      a: [number, number],
      c: [number, number],
      b: [number, number],
      prog: number,
      color: string,
      dashedGuide: boolean,
    ): [number, number] => {
      if (dashedGuide) {
        ctx.save();
        ctx.setLineDash([5, 10]);
        ctx.strokeStyle = 'rgba(203,213,225,0.26)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(a[0], a[1]);
        ctx.quadraticCurveTo(c[0], c[1], b[0], b[1]);
        ctx.stroke();
        ctx.restore();
      }
      if (prog <= 0.002) return a;
      const steps = 54;
      const maxI = Math.max(1, Math.round(steps * prog));
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.shadowColor = color;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      for (let i = 0; i <= maxI; i++) {
        const pt = quadAt(a, c, b, (i / steps) * prog);
        if (i === 0) ctx.moveTo(pt[0], pt[1]);
        else ctx.lineTo(pt[0], pt[1]);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
      // Travelling wavefront arcs behind the packet.
      for (let k = 1; k <= 4; k++) {
        const t = prog - k * 0.085;
        if (t <= 0.02 || t >= 0.99) continue;
        const pt = quadAt(a, c, b, t);
        const pt2 = quadAt(a, c, b, Math.min(1, t + 0.015));
        const ang = Math.atan2(pt2[1] - pt[1], pt2[0] - pt[0]);
        ctx.save();
        ctx.translate(pt[0], pt[1]);
        ctx.rotate(ang);
        ctx.globalAlpha = 0.55 - k * 0.1;
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(-22, 0, 30, -0.72, 0.72);
        ctx.stroke();
        ctx.restore();
      }
      const tip = quadAt(a, c, b, prog);
      // Arrowhead at the leading edge.
      const tipPrev = quadAt(a, c, b, Math.max(0, prog - 0.02));
      const tipAng = Math.atan2(tip[1] - tipPrev[1], tip[0] - tipPrev[0]);
      ctx.save();
      ctx.translate(tip[0], tip[1]);
      ctx.rotate(tipAng);
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(-4, 6);
      ctx.lineTo(-4, -6);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.restore();
      drawGlowDot(ctx, tip[0], tip[1], 5.5, color, 0.95);
      ctx.restore();
      return tip;
    };

    const up = easeInOutCubic(seg(p, 0.08, 0.38));
    const down = easeInOutCubic(seg(p, 0.42, 0.74));
    drawBeam(outP0, outC, outP1, up, '#38BDF8', true);
    drawBeam(inP0, inC, inP1, down, '#FBBF24', true);

    // Reflection flash + ripple rings at the lunar surface.
    const bounce = seg(p, 0.34, 0.48);
    if (bounce > 0) {
      const fade = 1 - Math.max(0, bounce - 0.55) / 0.45;
      ctx.save();
      ctx.globalAlpha = clamp01(fade);
      for (let i = 0; i < 3; i++) {
        const rr = 6 + i * 13 + bounce * 26;
        ctx.beginPath();
        ctx.arc(mNear[0], mNear[1], rr, 0, TAU);
        ctx.strokeStyle = hexToRgba('#FDE68A', 0.65 - i * 0.17);
        ctx.lineWidth = 2.2 - i * 0.4;
        ctx.stroke();
      }
      drawGlow(ctx, mNear[0], mNear[1], 42, '#FDE68A', 0.45 * bounce);
      drawGlowDot(ctx, mNear[0], mNear[1], 6, '#FEF3C7', 1);
      ctx.restore();
      drawPill(ctx, tr(lang, 'scenes.rareProp.bounce'), mNear[0] + 20, mNear[1] + 24, {
        size: 13,
        height: 28,
        paddingX: 11,
        bg: 'rgba(15,23,42,0.72)',
        border: 'rgba(253,230,138,0.55)',
        color: '#FDE68A',
        dotColor: '#F59E0B',
        family: FONT.sans,
        alpha: clamp01(bounce),
      });
    }

    // Path labels.
    const oneWay = formatDistance(384_400, lang);
    const upLbl = quadAt(outP0, outC, outP1, 0.46);
    drawPill(ctx, tr(lang, 'scenes.rareProp.outbound', { distance: oneWay }), upLbl[0], upLbl[1] - 44, {
      size: 13,
      height: 28,
      paddingX: 12,
      align: 'center',
      bg: 'rgba(8,15,38,0.72)',
      border: 'rgba(56,189,248,0.55)',
      color: '#BAE6FD',
      dotColor: '#38BDF8',
      family: FONT.sans,
      alpha: clamp01(up * 1.5),
    });
    const dnLbl = quadAt(inP0, inC, inP1, 0.46);
    drawPill(ctx, tr(lang, 'scenes.rareProp.inbound', { distance: oneWay }), dnLbl[0], dnLbl[1] + 14, {
      size: 13,
      height: 28,
      paddingX: 12,
      align: 'center',
      bg: 'rgba(8,15,38,0.72)',
      border: 'rgba(251,191,36,0.55)',
      color: '#FDE68A',
      dotColor: '#FBBF24',
      family: FONT.sans,
      alpha: clamp01(down * 1.5 + 0.15),
    });
    ctx.restore();

    const contactLine = rareContactLabel(rare, lang, 'long');
    const contactSize = fitSize(ctx, contactLine, pw - 110, 19, FONT.sans, 500, 12);
    drawText(ctx, contactLine, px + pw / 2, py + ph - 58, {
      size: contactSize,
      family: FONT.sans,
      weight: 500,
      color: C.muted,
      align: 'center',
    });
  } else {
    // Each non-EME propagation kind gets its own bespoke full-panel scene.
    const ax = px + 28;
    const ay = py + 72;
    const aw = pw - 56;
    const ah = ph - 176;
    drawRareScene(ctx, kind, ax, ay, aw, ah, p);
    const contactLine = rareContactLabel(rare, lang, 'long');
    const contactSize = fitSize(ctx, contactLine, pw - 110, 19, FONT.sans, 500, 12);
    drawText(ctx, contactLine, px + pw / 2, py + ph - 58, {
      size: contactSize,
      family: FONT.sans,
      weight: 500,
      color: C.muted,
      align: 'center',
    });
  }
  ctx.restore();
}
