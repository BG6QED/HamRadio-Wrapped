import { M, countUp, gradientFor, kicker, panel, themeOf, wideBackdrop, wideBody, wideChrome, wideTitle } from './shared';
import { C, FONT, type SceneEnv, clamp01, easeOutCubic, seg } from '../core';
import { drawHairline, drawHeroNumber, drawText, fillRoundRect, fitSize, setFont } from '../draw';
import { tr } from '../../lib/i18n';
import { splitBandLabel } from '../../lib/band';
import { formatDate, formatInt, percentNumber } from '../../lib/format';

interface Tile {
  key: string;
  label: string;
  value: string;
  unit: string;
  sub: string;
  color: string;
}

/**
 * Secondary record tiles for the 16:9 layout. The busiest day is already the
 * hero on the left, so this returns only the three remaining records.
 */
function buildTiles(env: SceneEnv): Tile[] {
  const { data, lang } = env;
  const tiles: Tile[] = [];
  if (data.bestBand) {
    const parts = splitBandLabel(data.bestBand.name);
    tiles.push({
      key: 'topBand',
      label: tr(lang, 'scenes.records.topBand'),
      value: parts.value,
      unit: parts.unit,
      sub: tr(lang, 'scenes.records.topBandSub', {
        count: formatInt(lang, data.bestBand.count),
        pct: percentNumber(data.bandMode?.topBandShare ?? 0, 1),
      }),
      color: '#F97316',
    });
  }
  tiles.push({
    key: 'reach',
    label: tr(lang, 'scenes.records.reach'),
    value: formatInt(lang, data.uniqueCalls),
    unit: tr(lang, 'scenes.records.unitCalls'),
    sub: tr(lang, 'scenes.records.reachSub', { dxcc: formatInt(lang, data.dxccCount) }),
    color: '#EC4899',
  });
  if (data.activeDays > 0) {
    const avg = data.totalQso / data.activeDays;
    tiles.push({
      key: 'dailyAvg',
      label: tr(lang, 'scenes.records.dailyAvg'),
      value: avg >= 100 ? String(Math.round(avg)) : avg.toFixed(1),
      unit: tr(lang, 'scenes.records.dailyAvgUnit'),
      sub: tr(lang, 'scenes.records.dailyAvgSub', {
        total: formatInt(lang, data.totalQso),
        days: formatInt(lang, data.activeDays),
      }),
      color: '#8B5CF6',
    });
  }
  if (tiles.length < 3 && data.farthest) {
    tiles.push({
      key: 'farthest',
      label: tr(lang, 'scenes.records.farthest'),
      value: data.farthest.call,
      unit: '',
      sub: formatDate(data.farthest.qsoDate, lang, 'long'),
      color: '#F97316',
    });
  }
  if (tiles.length < 3) {
    tiles.push({
      key: 'peakHour',
      label: tr(lang, 'scenes.records.peakHour'),
      value: `${String(data.peakHour).padStart(2, '0')}:00`,
      unit: '',
      sub: tr(lang, 'scenes.records.peakHourSub', { count: formatInt(lang, data.peakHourCount) }),
      color: '#0EA5E9',
    });
  }
  return tiles.slice(0, 3);
}

export function drawRecordsWide(env: SceneEnv): void {
  const { ctx, p, data, lang, isZh } = env;
  const theme = themeOf(env);
  wideBackdrop(env);
  if (env.backdropOnly) return;
  wideChrome(env);
  kicker(env, tr(lang, 'scenes.records.label'));

  const titleEnd = wideTitle(env, tr(lang, 'scenes.records.title'), M, 190, 600, { base: isZh ? 64 : 56, max: 72 });
  const bodyEnd = wideBody(env, tr(lang, 'scenes.records.body'), M, titleEnd + 24, 590, {
    alpha: easeOutCubic(seg(p, 0.1, 0.28)),
  });

  // Left: busiest day is the hero.
  const heroY = bodyEnd + 36;
  const de = easeOutCubic(seg(p, 0.14, 0.4));
  ctx.save();
  ctx.globalAlpha *= clamp01(de);
  drawHeroNumber(ctx, formatInt(lang, countUp(data.busiestDay.count, p, 0.14, 0.4)), M - 4, heroY, 168, {
    fill: gradientFor(ctx, theme, heroY, heroY + 172),
  });
  ctx.restore();
  drawText(ctx, tr(lang, 'scenes.records.heroLabel', { date: formatDate(data.busiestDay.date, lang, 'long') }), M + 2, heroY + 206, {
    size: isZh ? 24 : 20,
    family: isZh ? FONT.serif : FONT.sans,
    weight: 600,
    color: C.muted,
    alpha: 0.9 * easeOutCubic(seg(p, 0.24, 0.42)),
  });

  // Right panel: the three secondary records as roomy rows.
  const px = 760;
  const py = 156;
  const pw = 1064;
  const ph = 792;
  const pa = easeOutCubic(seg(p, 0.06, 0.28));
  panel(ctx, px, py, pw, ph, { alpha: pa, radius: 28 });
  ctx.save();
  ctx.globalAlpha *= clamp01(pa);

  const tiles = buildTiles(env);
  const inner = 40;
  const rowH = (ph - inner * 2) / tiles.length;
  tiles.forEach((tile, i) => {
    const x = px + 48;
    const y = py + inner + i * rowH;
    const start = 0.14 + i * 0.06;
    const e = easeOutCubic(seg(p, start, start + 0.26));
    ctx.save();
    ctx.globalAlpha *= clamp01(e);
    ctx.translate((1 - e) * 18, 0);
    fillRoundRect(ctx, x, y + 32, 34, 5, 2.5, tile.color);
    drawText(ctx, tile.label, x, y + 54, {
      size: isZh ? 22 : 18,
      family: isZh ? FONT.serif : FONT.sans,
      weight: 600,
      color: C.muted,
      alpha: 0.95,
    });
    const vSize = 66;
    const unitSize = isZh ? 24 : 20;
    setFont(ctx, 600, unitSize, isZh ? FONT.serif : FONT.mono);
    const unitW = tile.unit ? ctx.measureText(tile.unit).width + 12 : 0;
    const maxValueW = pw - 96 - 48 - unitW;
    const vFit = fitSize(ctx, tile.value, maxValueW, vSize, FONT.display, 800, 40);
    drawText(ctx, tile.value, x, y + 98, {
      size: vFit,
      family: FONT.display,
      weight: 800,
      color: C.cream,
    });
    if (tile.unit) {
      setFont(ctx, 800, vFit, FONT.display);
      const vw = Math.min(ctx.measureText(tile.value).width, maxValueW);
      drawText(ctx, tile.unit, x + vw + 12, y + 98 + vFit * 0.58, {
        size: unitSize,
        family: isZh ? FONT.serif : FONT.mono,
        weight: 600,
        color: tile.color,
        alpha: 0.92,
      });
    }
    drawText(ctx, tile.sub, x, y + rowH - 58, {
      size: isZh ? 19 : 16,
      family: isZh ? FONT.serif : FONT.sans,
      weight: 500,
      color: C.muted,
      alpha: 0.86,
    });
    if (i < tiles.length - 1) {
      drawHairline(ctx, x, y + rowH - 22, px + pw - 48, y + rowH - 22, 'rgba(15,23,42,0.07)', 1, 0.85);
    }
    ctx.restore();
  });
  ctx.restore();
}
