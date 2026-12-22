import { M, drawEyebrow } from './shared';
import { C, FONT, type SceneEnv, clamp01, easeOutCubic, easeOutQuint, seg } from '../core';
import {
  drawBackdrop,
  drawChrome,
  drawGlowDot,
  drawHairline,
  drawHeading,
  drawParagraph,
  drawText,
  fillRoundRect,
  fitSize,
  setFont,
  strokeRoundRect,
} from '../draw';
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
 * Records are the "small print" of the year: each tile owns a metric that no
 * other scene leads with (busiest day, top band, reach, daily average).
 * Active days / streak own the heatmap card; peak hour owns its own card.
 */
function buildTiles(env: SceneEnv): Tile[] {
  const { data, lang } = env;
  const tiles: Tile[] = [
    {
      key: 'busiest',
      label: tr(lang, 'scenes.records.busiest'),
      value: formatInt(lang, data.busiestDay.count),
      unit: tr(lang, 'scenes.records.unitTimes'),
      sub: formatDate(data.busiestDay.date, lang, 'long'),
      color: '#2563EB',
    },
  ];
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
  // Sparse logs (no band column): keep the 2×2 grid complete with the farthest
  // contact, then the peak hour, instead of leaving an empty slot.
  if (tiles.length < 4 && data.farthest) {
    tiles.push({
      key: 'farthest',
      label: tr(lang, 'scenes.records.farthest'),
      value: data.farthest.call,
      unit: '',
      sub: formatDate(data.farthest.qsoDate, lang, 'long'),
      color: '#F97316',
    });
  }
  if (tiles.length < 4) {
    tiles.push({
      key: 'peakHour',
      label: tr(lang, 'scenes.records.peakHour'),
      value: `${String(data.peakHour).padStart(2, '0')}:00`,
      unit: '',
      sub: tr(lang, 'scenes.records.peakHourSub', { count: formatInt(lang, data.peakHourCount) }),
      color: '#0EA5E9',
    });
  }
  return tiles.slice(0, 4);
}

export function drawRecords(env: SceneEnv): void {
  const { ctx, W, H, p, lang, isZh } = env;
  drawBackdrop(env, { seed: 151, beaconX: W * 0.78, beaconY: H * 0.22, warmAlpha: 0.16, coolAlpha: 0.08, rings: false, grid: true });
  if (env.backdropOnly) return;
  drawEyebrow(env);

  const head = drawHeading(env, tr(lang, 'scenes.records.title'), M, 194, W - M * 2, {
    baseSize: isZh ? 84 : 64,
    weight: 800,
    family: isZh ? FONT.serif : FONT.display,
    lineHeightRatio: isZh ? 1.24 : 1.12,
  });

  const tiles = buildTiles(env);
  const cols = 2;
  const gap = 22;
  const rows = Math.ceil(tiles.length / cols);
  const tileW = (W - M * 2 - gap) / cols;
  const tileH = rows <= 2 ? 404 : 236;
  const startY = Math.max(head.y + 46, 548);
  const gapY = 24;

  tiles.forEach((tile, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = M + col * (tileW + gap);
    const y = startY + row * (tileH + gapY);
    const start = 0.08 + i * 0.07;
    const e = easeOutQuint(seg(p, start, start + 0.26));
    if (e <= 0) return;
    ctx.save();
    ctx.globalAlpha = clamp01(e);
    ctx.translate(0, (1 - e) * 26);
    fillRoundRect(ctx, x, y, tileW, tileH, 28, 'rgba(255,255,255,0.78)');
    strokeRoundRect(ctx, x, y, tileW, tileH, 28, 'rgba(15,23,42,0.09)', 1.2);
    fillRoundRect(ctx, x + 30, y + 30, 36, 5, 2.5, tile.color);
    drawText(ctx, tile.label, x + 30, y + 56, {
      size: isZh ? 25 : 20,
      family: isZh ? FONT.serif : FONT.mono,
      weight: 600,
      color: C.muted,
      alpha: 0.95,
      tracking: isZh ? 0.5 : 0.8,
    });
    const unitSize = isZh ? 28 : 23;
    setFont(ctx, 600, unitSize, isZh ? FONT.serif : FONT.mono);
    let uSize = unitSize;
    let unitW = tile.unit ? ctx.measureText(tile.unit).width + 14 : 0;
    const unitMaxW = tileW * 0.46;
    if (unitW > unitMaxW) {
      // Long unit labels (e.g. "QSOs / active day") shrink so value + unit fit.
      uSize = Math.max(14, Math.floor((unitSize * unitMaxW) / unitW));
      setFont(ctx, 600, uSize, isZh ? FONT.serif : FONT.mono);
      unitW = ctx.measureText(tile.unit).width + 14;
    }
    const maxValueW = tileW - 60 - unitW;
    const vSize = fitSize(ctx, tile.value, maxValueW, 104, FONT.display, 800, 54);
    drawText(ctx, tile.value, x + 30, y + 122, {
      size: vSize,
      family: FONT.display,
      weight: 800,
      color: C.cream,
    });
    if (tile.unit) {
      setFont(ctx, 800, vSize, FONT.display);
      const vw = Math.min(ctx.measureText(tile.value).width, maxValueW);
      drawText(ctx, tile.unit, x + 30 + vw + 14, y + 122 + vSize * 0.58, {
        size: uSize,
        family: isZh ? FONT.serif : FONT.mono,
        weight: 600,
        color: tile.color,
        alpha: 0.92,
      });
    }
    drawHairline(ctx, x + 30, y + tileH - 100, x + tileW - 30, y + tileH - 100, 'rgba(15,23,42,0.08)', 1.2, 0.9);
    const subSize = Math.min(isZh ? 22 : 19, fitSize(ctx, tile.sub, tileW - 60, isZh ? 22 : 19, isZh ? FONT.serif : FONT.sans, 500, 14));
    drawText(ctx, tile.sub, x + 30, y + tileH - 70, {
      size: subSize,
      family: isZh ? FONT.serif : FONT.sans,
      weight: 500,
      color: C.muted,
      alpha: 0.9,
    });
    drawGlowDot(ctx, x + tileW - 46, y + 46, 5, tile.color, 0.7 * e);
    ctx.restore();
  });

  const footY = startY + rows * (tileH + gapY) + 26;
  drawParagraph(ctx, tr(lang, 'scenes.records.body'), M, footY, W - M * 2, {
    size: isZh ? 27 : 23,
    family: isZh ? FONT.serif : FONT.sans,
    weight: 500,
    color: C.muted,
    alpha: 0.88 * easeOutCubic(seg(p, 0.58, 0.74)),
    lineHeight: isZh ? 42 : 34,
    maxLines: 3,
  });

  drawChrome(env);
}
