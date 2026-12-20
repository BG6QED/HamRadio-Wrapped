import { M, countUp, drawEyebrow } from './shared';
import { C, FONT, type SceneEnv, clamp01, easeOutCubic, hexToRgba, seg } from '../core';
import { amberGradient, drawBackdrop, drawChrome, drawHairline, drawHeading, drawHeroNumber, drawParagraph, drawPill, drawText, fillRoundRect, setFont, spacedText } from '../draw';
import { tr } from '../../lib/i18n';
import { formatInt } from '../../lib/format';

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
