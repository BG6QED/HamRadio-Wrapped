import { M, TAU, barRow, clipText, countUp, gradientFor, kicker, panel, pill, themeOf, wideBackdrop, wideBody, wideChrome, wideTitle } from './shared';
import { geoGraticule10, geoInterpolate, geoOrthographic, geoPath } from 'd3-geo';
import { type Feature, type LineString } from 'geojson';
import { C, FONT, type SceneEnv, WORLD, clamp01, easeOutCubic, hexToRgba, seg } from '../core';
import { drawGlow, drawGlowDot, drawHeroNumber, drawRadioRings, drawText, fillRoundRect, fitSize, setFont } from '../draw';
import { tr } from '../../lib/i18n';
import { distanceParts, formatDate, formatDistance, formatInt } from '../../lib/format';
import { localizeCountry } from '../../lib/countries';

/* ------------------------------------------------------------------ */
/* 07 · Farthest                                                       */
/* ------------------------------------------------------------------ */

export function drawFarthestWide(env: SceneEnv): void {
  const { ctx, p, data, lang, isZh } = env;
  const theme = themeOf(env);
  wideBackdrop(env);
  if (env.backdropOnly) return;
  wideChrome(env);
  kicker(env, tr(lang, 'scenes.farthest.label'));

  const far = data.farthest;
  if (!far) return;
  const titleEnd = wideTitle(env, tr(lang, 'scenes.farthest.title'), M, 192, 740, { base: isZh ? 62 : 54, max: 70 });
  const dist = distanceParts(far.distanceKm, lang);
  const de = easeOutCubic(seg(p, 0.06, 0.34));
  const valueText = formatInt(lang, countUp(dist.value, p, 0.08, 0.36));
  const valueSize = fitSize(ctx, formatInt(lang, dist.value), 620, 152, FONT.sans, 800, 96);
  ctx.save();
  ctx.globalAlpha *= clamp01(de);
  drawHeroNumber(ctx, valueText, M - 4, titleEnd + 30, valueSize, { fill: gradientFor(ctx, theme, titleEnd + 30, titleEnd + 30 + valueSize) });
  setFont(ctx, 800, valueSize, FONT.sans);
  const vw = ctx.measureText(valueText).width;
  drawText(ctx, dist.unit, M + vw + 18, titleEnd + 30 + valueSize * 0.55, {
    size: isZh ? 40 : 32,
    family: FONT.sans,
    weight: 700,
    color: C.cream,
    alpha: 0.8,
  });
  ctx.restore();

  const bodyY = Math.min(736, titleEnd + 30 + valueSize + 26);
  const country = localizeCountry(far.country, lang);
  const body = country
    ? tr(lang, 'scenes.farthest.body', {
        date: formatDate(far.qsoDate, lang, 'long'),
        distance: formatDistance(far.distanceKm, lang),
        country,
        call: far.call,
      })
    : tr(lang, 'scenes.farthest.bodyNoPlace', {
        date: formatDate(far.qsoDate, lang, 'long'),
        distance: formatDistance(far.distanceKm, lang),
        call: far.call,
      });
  const bodyEnd = wideBody(env, body, M, bodyY, 700, { alpha: easeOutCubic(seg(p, 0.2, 0.38)) });
  const exA = easeOutCubic(seg(p, 0.3, 0.46));
  ctx.save();
  ctx.globalAlpha *= clamp01(exA);
  pill(ctx, tr(lang, 'scenes.farthest.exchange', { band: (far.band || '—').toUpperCase(), mode: (far.mode || '—').toUpperCase() }), M, bodyEnd + 22, theme);
  ctx.restore();

  // Right panel: orthographic globe.
  const px = 884;
  const py = 168;
  const pw = 940;
  const ph = 784;
  const pa = easeOutCubic(seg(p, 0.06, 0.3));
  panel(ctx, px, py, pw, ph, { alpha: pa });
  ctx.save();
  ctx.globalAlpha *= clamp01(pa);
  const gcx = px + 255;
  const gcy = py + ph / 2 - 6;
  const R = 196;

  const from = far.myPoint;
  const to = far.dxPoint;
  if (from && to) {
    const mid = geoInterpolate([from.lon, from.lat], [to.lon, to.lat])(0.55) as [number, number];
    const proj = geoOrthographic().rotate([-mid[0], -mid[1]]).translate([gcx, gcy]).scale(R).clipAngle(90);
    drawGlow(ctx, gcx, gcy, R * 1.5, theme.accent, 0.08);
    const path = geoPath(proj, ctx);
    const sg = ctx.createRadialGradient(gcx - R * 0.3, gcy - R * 0.35, R * 0.1, gcx, gcy, R * 1.05);
    sg.addColorStop(0, hexToRgba('#FFFFFF', 0.95));
    sg.addColorStop(0.6, hexToRgba(theme.tintA, 0.55));
    sg.addColorStop(1, hexToRgba(theme.tintB, 0.55));
    ctx.save();
    ctx.beginPath();
    ctx.arc(gcx, gcy, R, 0, TAU);
    ctx.fillStyle = sg;
    ctx.fill();
    ctx.strokeStyle = hexToRgba(theme.accent, 0.24);
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.clip();
    ctx.beginPath();
    path(geoGraticule10() as never);
    ctx.strokeStyle = 'rgba(15,23,42,0.07)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.beginPath();
    path(WORLD as never);
    ctx.fillStyle = hexToRgba('#FFFFFF', 0.6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(15,23,42,0.16)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.restore();

    // Great-circle arc.
    const arcIn = easeOutCubic(seg(p, 0.26, 0.58));
    if (arcIn > 0) {
      const interp = geoInterpolate([from.lon, from.lat], [to.lon, to.lat]);
      const pts: Array<[number, number]> = [];
      const steps = 50;
      const n = Math.max(2, Math.round(steps * arcIn));
      for (let i = 0; i <= n; i++) pts.push(interp((i / steps) * arcIn) as [number, number]);
      const line: Feature<LineString> = { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: pts } };
      ctx.save();
      ctx.beginPath();
      path(line as never);
      ctx.strokeStyle = theme.accent;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.shadowColor = hexToRgba(theme.accent, 0.6);
      ctx.shadowBlur = 16;
      ctx.stroke();
      ctx.restore();
      if (arcIn < 1) {
        const cur = proj(interp(arcIn) as [number, number]);
        if (cur) drawGlowDot(ctx, cur[0], cur[1], 6, theme.accent2, 0.95);
      }
    }
    const pFrom = proj([from.lon, from.lat]);
    const pTo = proj([to.lon, to.lat]);
    if (pFrom) {
      ctx.beginPath();
      ctx.arc(pFrom[0], pFrom[1], 8, 0, TAU);
      ctx.fillStyle = theme.accent2;
      ctx.fill();
      drawText(ctx, tr(lang, 'scenes.farthest.origin'), pFrom[0], pFrom[1] + 18, {
        size: 15,
        family: FONT.sans,
        weight: 600,
        color: C.cream,
        alpha: 0.7,
        align: 'center',
      });
    }
    if (pTo) {
      const done = easeOutCubic(seg(p, 0.5, 0.62));
      ctx.save();
      ctx.globalAlpha *= clamp01(done);
      drawGlow(ctx, pTo[0], pTo[1], 46, theme.accent, 0.3);
      drawGlowDot(ctx, pTo[0], pTo[1], 9, theme.accent, 1);
      ctx.restore();
      drawText(ctx, `${far.call}${country ? ` · ${country}` : ''}`, pTo[0], pTo[1] + 18, {
        size: 17,
        family: FONT.mono,
        weight: 700,
        color: C.cream,
        alpha: done,
        align: 'center',
      });
    }
  } else {
    drawRadioRings(ctx, gcx, gcy, 120, 5, { color: theme.accent, alpha: 0.2, t: p, dashed: true, step: 1.2 });
    drawGlowDot(ctx, gcx, gcy, 12, theme.accent, 0.9);
    drawText(ctx, far.call, gcx, gcy + 40, {
      size: 30,
      family: FONT.mono,
      weight: 700,
      color: C.cream,
      align: 'center',
    });
  }

  // Farthest contact per band — each band has its own reach.
  const bands = data.farthestByBand.slice(0, 5);
  if (bands.length) {
    const bx = px + 560;
    const by = py + 90;
    const bw = pw - 560 - 46;
    drawText(ctx, isZh ? '各波段最远距离' : 'Farthest by band', bx, by, {
      size: 16,
      family: FONT.sans,
      weight: 700,
      color: theme.accent,
      alpha: 0.95,
    });
    const maxBandDist = Math.max(1, ...bands.map((b) => b.distanceKm));
    const rowH = bands.length > 4 ? 112 : 124;
    bands.forEach((b, i) => {
      const a = easeOutCubic(seg(p, 0.12 + i * 0.045, 0.28 + i * 0.045));
      const y = by + 44 + i * rowH;
      ctx.save();
      ctx.globalAlpha *= clamp01(a);
      ctx.translate((1 - a) * 16, 0);
      fillRoundRect(ctx, bx, y + 2, 62, 28, 8, hexToRgba(theme.accent, 0.12));
      drawText(ctx, b.band.toUpperCase(), bx, y + 6, {
        size: 17,
        family: FONT.mono,
        weight: 700,
        color: theme.accent,
      });
      drawText(ctx, formatDistance(b.distanceKm, lang), bx + bw, y - 2, {
        size: 25,
        family: FONT.sans,
        weight: 800,
        color: i === 0 ? theme.accent : C.cream,
        align: 'right',
      });
      const cn = localizeCountry(b.country, lang);
      drawText(ctx, clipText(ctx, `${b.call}${cn ? ` · ${cn}` : ''} · ${formatDate(b.qsoDate, lang, 'monthDay')}`, bw - 70), bx + 72, y + 8, {
        size: 14,
        family: FONT.sans,
        weight: 500,
        color: C.muted,
      });
      barRow(ctx, bx, y + 42, bw, b.distanceKm / maxBandDist, i === 0 ? theme.accent : hexToRgba(theme.accent, 0.45), 'rgba(15,23,42,0.06)', 8);
      ctx.restore();
    });
  }
  ctx.restore();
}
