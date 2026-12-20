import { M, countUp, gradientFor, kicker, panel, themeOf, wideBackdrop, wideBody, wideChrome, wideTitle } from './shared';
import { C, FONT, type SceneEnv, clamp01, easeOutCubic, hexToRgba, seg } from '../core';
import { drawHeroNumber, drawText, fillRoundRect, setFont } from '../draw';
import { tr } from '../../lib/i18n';
import { formatInt } from '../../lib/format';

/* ------------------------------------------------------------------ */
/* Callsigns & operating grids (wide)                                  */
/* ------------------------------------------------------------------ */

export function drawStationWide(env: SceneEnv): void {
  const { ctx, p, data, lang, isZh } = env;
  const theme = themeOf(env);
  wideBackdrop(env);
  if (env.backdropOnly) return;
  wideChrome(env);
  kicker(env, tr(lang, 'scenes.station.label'));

  const gridCount = data.myGrids.length;
  const callCount = data.stationCalls.length;
  const heroTarget = gridCount > 0 ? gridCount : callCount;
  const he = easeOutCubic(seg(p, 0.04, 0.3));
  drawHeroNumber(ctx, formatInt(lang, countUp(heroTarget, p, 0.04, 0.3)), M - 6, 190, 176, {
    fill: gradientFor(ctx, theme, 194, 380),
  });
  setFont(ctx, 800, 176, FONT.sans);
  const nw = ctx.measureText(formatInt(lang, heroTarget)).width;
  const unitLines = tr(lang, gridCount > 0 ? 'scenes.station.unit' : 'scenes.station.unitNoGrid').split('\n');
  unitLines.forEach((line, i) => {
    drawText(ctx, line, M + nw + 22, 236 + i * 34, {
      size: isZh ? 22 : 20,
      family: FONT.sans,
      weight: 600,
      color: C.cream,
      alpha: (i === 0 ? 0.86 : 0.55) * he,
    });
  });

  const titleEnd = wideTitle(env, tr(lang, 'scenes.station.title'), M, 396, 730, {
    base: isZh ? 62 : 54,
    max: 70,
  });
  const body = gridCount > 0
    ? tr(lang, 'scenes.station.body', { calls: formatInt(lang, callCount), grids: formatInt(lang, gridCount) })
    : tr(lang, 'scenes.station.bodyNoGrid', { calls: formatInt(lang, callCount) });
  const bodyEnd = wideBody(env, body, M, titleEnd + 20, 710, {
    alpha: easeOutCubic(seg(p, 0.14, 0.34)),
  });
  const summaryParts: string[] = [];
  summaryParts.push(
    data.workedGridCount > 0
      ? tr(lang, 'scenes.station.worked', { count: formatInt(lang, data.workedGridCount) })
      : tr(lang, 'scenes.station.workedNone'),
  );
  if (data.newDxccCount > 0) {
    summaryParts.push(tr(lang, 'scenes.station.newDxcc', { count: formatInt(lang, data.newDxccCount) }));
  }
  wideBody(env, summaryParts.join('  ·  '), M, bodyEnd + 26, 710, {
    alpha: easeOutCubic(seg(p, 0.26, 0.42)),
    color: theme.accent,
    size: isZh ? 23 : 20,
  });

  // Right panel: callsigns on the left, operating grids on the right.
  const px = 884;
  const py = 168;
  const pw = 940;
  const ph = 784;
  const pa = easeOutCubic(seg(p, 0.06, 0.3));
  panel(ctx, px, py, pw, ph, { alpha: pa });
  ctx.save();
  ctx.globalAlpha *= clamp01(pa);

  const splitX = px + 470;
  ctx.save();
  ctx.strokeStyle = 'rgba(15,23,42,0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(splitX, py + 42);
  ctx.lineTo(splitX, py + ph - 42);
  ctx.stroke();
  ctx.restore();

  drawText(ctx, tr(lang, 'scenes.station.callsTitle'), px + 44, py + 40, {
    size: 19,
    family: FONT.sans,
    weight: 600,
    color: C.muted,
  });
  if (data.stationCalls.length > 5) {
    drawText(ctx, tr(lang, 'scenes.station.more', { count: formatInt(lang, data.stationCalls.length - 5) }), splitX - 26, py + 40, {
      size: 16,
      family: FONT.mono,
      weight: 600,
      color: C.muted,
      align: 'right',
    });
  }
  data.stationCalls.slice(0, 5).forEach((item, i) => {
    const a = easeOutCubic(seg(p, 0.16 + i * 0.045, 0.32 + i * 0.045));
    const y = py + 104 + i * 92;
    ctx.save();
    ctx.globalAlpha *= clamp01(a);
    ctx.translate((1 - a) * 18, 0);
    drawText(ctx, item.call, px + 44, y, { size: 28, family: FONT.mono, weight: 700, color: C.cream });
    if (item.grids.length) {
      drawText(ctx, item.grids.slice(0, 5).join(' · '), px + 44, y + 38, {
        size: 15,
        family: FONT.mono,
        weight: 500,
        color: C.muted,
        alpha: 0.72,
      });
    }
    drawText(ctx, tr(lang, 'scenes.station.times', { count: formatInt(lang, item.count) }), splitX - 26, y + 5, {
      size: 22,
      family: FONT.sans,
      weight: 700,
      color: i === 0 ? theme.accent : C.muted,
      align: 'right',
    });
    if (i < Math.min(4, data.stationCalls.length - 1)) {
      ctx.strokeStyle = 'rgba(15,23,42,0.07)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px + 44, y + 68);
      ctx.lineTo(splitX - 26, y + 68);
      ctx.stroke();
    }
    ctx.restore();
  });

  const gx = splitX + 40;
  drawText(ctx, tr(lang, 'scenes.station.gridsTitle'), gx, py + 40, {
    size: 19,
    family: FONT.sans,
    weight: 600,
    color: C.muted,
  });
  if (data.myGrids.length > 8) {
    drawText(ctx, tr(lang, 'scenes.station.more', { count: formatInt(lang, data.myGrids.length - 8) }), px + pw - 44, py + 40, {
      size: 16,
      family: FONT.mono,
      weight: 600,
      color: C.muted,
      align: 'right',
    });
  }
  data.myGrids.slice(0, 8).forEach((g, i) => {
    const a = easeOutCubic(seg(p, 0.2 + i * 0.035, 0.36 + i * 0.035));
    const y = py + 104 + i * 74;
    ctx.save();
    ctx.globalAlpha *= clamp01(a);
    ctx.translate(0, (1 - a) * 12);
    fillRoundRect(ctx, gx, y + 13, 18, 2.5, 0, hexToRgba(theme.accent, 0.9));
    drawText(ctx, g.grid, gx + 30, y, { size: 26, family: FONT.mono, weight: 700, color: C.cream });
    drawText(ctx, tr(lang, 'scenes.station.times', { count: formatInt(lang, g.count) }), px + pw - 44, y + 4, {
      size: 20,
      family: FONT.sans,
      weight: 600,
      color: C.muted,
      align: 'right',
    });
    ctx.restore();
  });

  // Bottom strip: grid squares worked this year.
  if (data.workedGrids.length) {
    const wgy = py + ph - 206;
    ctx.save();
    ctx.strokeStyle = 'rgba(15,23,42,0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px + 44, wgy);
    ctx.lineTo(px + pw - 44, wgy);
    ctx.stroke();
    ctx.restore();
    drawText(ctx, tr(lang, 'scenes.station.workedTitle'), px + 44, wgy + 20, {
      size: 19,
      family: FONT.sans,
      weight: 600,
      color: C.muted,
    });
    let x2 = px + 44;
    let y2 = wgy + 68;
    const we = easeOutCubic(seg(p, 0.36, 0.54));
    data.workedGrids.slice(0, 14).forEach((w) => {
      setFont(ctx, 700, 22, FONT.mono);
      const gw = ctx.measureText(w.grid).width;
      const cnt = formatInt(lang, w.count);
      setFont(ctx, 500, 14, FONT.mono);
      const cw = ctx.measureText(cnt).width;
      const itemW = gw + 6 + cw + 30;
      if (x2 + itemW > px + pw - 44) {
        x2 = px + 44;
        y2 += 42;
      }
      drawText(ctx, w.grid, x2, y2, { size: 22, family: FONT.mono, weight: 700, color: C.cream, alpha: 0.9 * we });
      drawText(ctx, cnt, x2 + gw + 6, y2 + 8, { size: 14, family: FONT.mono, weight: 600, color: theme.accent, alpha: 0.85 * we });
      x2 += itemW;
    });
  }
  ctx.restore();
}
