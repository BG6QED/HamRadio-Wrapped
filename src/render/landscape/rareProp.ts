import { M, TAU, countUp, gradientFor, kicker, panel, themeOf, wideBackdrop, wideBody, wideChrome, wideTitle } from './shared';
import { geoGraticule10, geoOrthographic, geoPath } from 'd3-geo';
import { C, FONT, type SceneEnv, WORLD, clamp01, easeInOutCubic, easeOutCubic, hexToRgba, mulberry32, seg } from '../core';
import { drawGlow, drawHeroNumber, drawPill, drawText, fitSize, roundRectPath, setFont } from '../draw';
import { tr } from '../../lib/i18n';
import { distanceParts, formatDistance, formatInt } from '../../lib/format';
import { gridToLatLon } from '../../lib/geo';
import { type RarePropKind } from '../../types';
import { RARE_PALETTE, RARE_PANEL_CAPTION, drawMoonSphere, drawRareScene, rareContactLabel, rareHeroGradient } from '../rareArt';
import { drawWavefronts } from '../wave';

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

    // ---- Moon: same vector language as the Earth globe (lit from upper left) ----
    drawMoonSphere(ctx, mc[0], mc[1], mr, { ring: 'rgba(226,232,240,0.32)', glow: '#CBD5E1', glowAlpha: 0.24 });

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

    // ---- Radio path: your station → Moon → their station (straight legs) ----
    const stPt: [number, number] = projE([station.lon, station.lat]) || [ec[0], ec[1]];
    const e2m = Math.atan2(mc[1] - ec[1], mc[0] - ec[0]);
    const peerPt: [number, number] = [
      ec[0] + Math.cos(e2m + 0.66) * er * 0.86,
      ec[1] + Math.sin(e2m + 0.66) * er * 0.86,
    ];
    const toMid = (() => {
      const mx = (stPt[0] + peerPt[0]) / 2 - mc[0];
      const my = (stPt[1] + peerPt[1]) / 2 - mc[1];
      return Math.hypot(mx, my) || 1;
    })();
    // One specular reflection point on the lunar limb, facing both stations.
    const hitP: [number, number] = [
      mc[0] + (((stPt[0] + peerPt[0]) / 2 - mc[0]) / toMid) * (mr + 3),
      mc[1] + (((stPt[1] + peerPt[1]) / 2 - mc[1]) / toMid) * (mr + 3),
    ];

    const up = easeInOutCubic(seg(p, 0.1, 0.38));
    const down = easeInOutCubic(seg(p, 0.44, 0.72));
    const flow = p * 2.4;
    const leg = (color: string) => ({
      color,
      gap: 26,
      spread: 0.1,
      width: 3.2,
      alpha: 0.95,
      floor: 0.22,
      glow: 16,
      flow,
      wash: 1.6,
      glint: true,
      tip: true,
    });
    drawWavefronts(ctx, stPt, hitP, up, leg('#38BDF8'));
    drawWavefronts(ctx, hitP, peerPt, down, leg('#FBBF24'));

    // Reflection flash + ripple rings at the single lunar reflection point.
    const bounce = seg(p, 0.34, 0.48);
    if (bounce > 0) {
      const fade = 1 - Math.max(0, bounce - 0.55) / 0.45;
      ctx.save();
      ctx.globalAlpha = clamp01(fade);
      for (let i = 0; i < 3; i++) {
        const rr = 6 + i * 13 + bounce * 26;
        ctx.beginPath();
        ctx.arc(hitP[0], hitP[1], rr, 0, TAU);
        ctx.strokeStyle = hexToRgba('#FDE68A', 0.65 - i * 0.17);
        ctx.lineWidth = 2.2 - i * 0.4;
        ctx.stroke();
      }
      drawGlow(ctx, hitP[0], hitP[1], 42, '#FDE68A', 0.45 * bounce);
      ctx.restore();
      drawPill(ctx, tr(lang, 'scenes.rareProp.bounce'), mc[0], mc[1] + mr + 32, {
        size: 13,
        height: 28,
        paddingX: 11,
        align: 'center',
        bg: 'rgba(15,23,42,0.72)',
        border: 'rgba(253,230,138,0.55)',
        color: '#FDE68A',
        dotColor: '#F59E0B',
        family: FONT.sans,
        alpha: clamp01(bounce),
      });
    }

    // Station markers: A = you (on the globe), B = the other operator.
    const drawStation = (
      pt: [number, number],
      color: string,
      textColor: string,
      labelKey: string,
      pillX: number,
      pillY: number,
    ) => {
      const pulse = 5 + 3 * Math.sin(p * Math.PI * 8);
      drawGlow(ctx, pt[0], pt[1], 34, color, 0.5);
      ctx.save();
      ctx.beginPath();
      ctx.arc(pt[0], pt[1], 11 + pulse, 0, TAU);
      ctx.strokeStyle = hexToRgba(color, 0.6);
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(pt[0], pt[1], 4.6, 0, TAU);
      ctx.fillStyle = textColor;
      ctx.fill();
      ctx.restore();
      drawPill(ctx, tr(lang, labelKey), pillX, pillY, {
        size: 13,
        height: 28,
        paddingX: 11,
        align: 'center',
        bg: 'rgba(8,15,38,0.8)',
        border: hexToRgba(color, 0.6),
        color: textColor,
        dotColor: color,
        family: FONT.sans,
      });
    };
    drawStation(stPt, '#F59E0B', '#FDE68A', 'scenes.rareProp.station', stPt[0] - 44, stPt[1] + 44);
    drawStation(peerPt, '#0EA5E9', '#BAE6FD', 'scenes.rareProp.peerStation', peerPt[0], peerPt[1] + 42);

    // Path labels.
    const oneWay = formatDistance(384_400, lang);
    const upMid: [number, number] = [(stPt[0] + hitP[0]) / 2, (stPt[1] + hitP[1]) / 2];
    drawPill(ctx, tr(lang, 'scenes.rareProp.outbound', { distance: oneWay }), upMid[0] - 14, upMid[1] - 64, {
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
    const dnMid: [number, number] = [(hitP[0] + peerPt[0]) / 2, (hitP[1] + peerPt[1]) / 2];
    drawPill(ctx, tr(lang, 'scenes.rareProp.inbound', { distance: oneWay }), dnMid[0] - 14, dnMid[1] + 46, {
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
