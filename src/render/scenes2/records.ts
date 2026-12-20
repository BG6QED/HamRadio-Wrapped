import { M, drawEyebrow } from './shared';
import { C, FONT, type SceneEnv, clamp01, easeOutCubic, easeOutQuint, seg } from '../core';
import {
  drawBackdrop,
  drawChrome,
  drawGlowDot,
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
import { distanceParts, formatDate, formatInt } from '../../lib/format';

interface Tile {
  label: string;
  value: string;
  unit: string;
  sub: string;
  color: string;
}

function buildTiles(env: SceneEnv): Tile[] {
  const { data, lang } = env;
  const tiles: Tile[] = [
    {
      label: tr(lang, 'scenes.records.busiest'),
      value: formatInt(lang, data.busiestDay.count),
      unit: tr(lang, 'scenes.records.unitTimes'),
      sub: formatDate(data.busiestDay.date, lang, 'long'),
      color: '#2563EB',
    },
    {
      label: tr(lang, 'scenes.records.longest'),
      value: formatInt(lang, data.longestStreak),
      unit: tr(lang, 'scenes.records.unitDays'),
      sub: tr(lang, 'scenes.records.longestSub'),
      color: '#10B981',
    },
    {
      label: tr(lang, 'scenes.records.peakHour'),
      value: `${String(data.peakHour).padStart(2, '0')}:00`,
      unit: '',
      sub: tr(lang, 'scenes.records.peakHourSub', { count: formatInt(lang, data.peakHourCount) }),
      color: '#0EA5E9',
    },
    {
      label: tr(lang, 'scenes.records.active'),
      value: formatInt(lang, data.activeDays),
      unit: tr(lang, 'scenes.records.unitDays'),
      sub: tr(lang, 'scenes.records.activeSub', { total: formatInt(lang, data.totalQso) }),
      color: '#8B5CF6',
    },
  ];
  if (data.farthest) {
    const d = distanceParts(data.farthest.distanceKm, lang);
    tiles.push({
      label: tr(lang, 'scenes.records.farthest'),
      value: formatInt(lang, d.value),
      unit: d.unit,
      sub: `${data.farthest.call} · ${formatDate(data.farthest.qsoDate, lang, 'monthDay')}`,
      color: '#F97316',
    });
  } else if (data.bestBand) {
    // Logs without grid/location data cannot produce a farthest contact;
    // fall back to the band that carried the most QSOs so the grid stays full.
    const parts = splitBandLabel(data.bestBand.name);
    tiles.push({
      label: tr(lang, 'scenes.records.topBand'),
      value: parts.value,
      unit: parts.unit,
      sub: tr(lang, 'scenes.records.topBandSub', {
        count: formatInt(lang, data.bestBand.count),
        pct: Math.round((data.bandMode?.topBandShare ?? 0) * 100),
      }),
      color: '#F97316',
    });
  }
  tiles.push({
    label: tr(lang, 'scenes.records.reach'),
    value: formatInt(lang, data.uniqueCalls),
    unit: tr(lang, 'scenes.records.unitCalls'),
    sub: tr(lang, 'scenes.records.reachSub', { dxcc: formatInt(lang, data.dxccCount) }),
    color: '#EC4899',
  });
  return tiles;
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
  const gap = 20;
  const tileW = (W - M * 2 - gap) / cols;
  const tileH = 236;
  const startY = Math.max(head.y + 46, 548);
  const gapY = 22;

  tiles.forEach((tile, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = M + col * (tileW + gap);
    const y = startY + row * (tileH + gapY);
    const start = 0.08 + i * 0.055;
    const e = easeOutQuint(seg(p, start, start + 0.24));
    if (e <= 0) return;
    ctx.save();
    ctx.globalAlpha = clamp01(e);
    ctx.translate(0, (1 - e) * 26);
    fillRoundRect(ctx, x, y, tileW, tileH, 26, 'rgba(255,255,255,0.78)');
    strokeRoundRect(ctx, x, y, tileW, tileH, 26, 'rgba(15,23,42,0.09)', 1.2);
    fillRoundRect(ctx, x + 26, y + 26, 34, 5, 2.5, tile.color);
    drawText(ctx, tile.label, x + 26, y + 54, {
      size: isZh ? 24 : 20,
      family: isZh ? FONT.serif : FONT.mono,
      weight: 600,
      color: C.muted,
      alpha: 0.95,
      tracking: isZh ? 0.5 : 0.8,
    });
    const unitSize = isZh ? 27 : 22;
    setFont(ctx, 600, unitSize, isZh ? FONT.serif : FONT.mono);
    const unitW = tile.unit ? Math.min(150, ctx.measureText(tile.unit).width) + 12 : 0;
    const maxValueW = tileW - 52 - unitW;
    const vSize = fitSize(ctx, tile.value, maxValueW, 86, FONT.display, 800, 46);
    drawText(ctx, tile.value, x + 26, y + 96, {
      size: vSize,
      family: FONT.display,
      weight: 800,
      color: C.cream,
    });
    if (tile.unit) {
      setFont(ctx, 800, vSize, FONT.display);
      const vw = Math.min(ctx.measureText(tile.value).width, maxValueW);
      drawText(ctx, tile.unit, x + 26 + vw + 12, y + 96 + vSize * 0.52, {
        size: unitSize,
        family: isZh ? FONT.serif : FONT.mono,
        weight: 600,
        color: tile.color,
        alpha: 0.92,
      });
    }
    drawText(ctx, tile.sub, x + 26, y + tileH - 54, {
      size: isZh ? 21 : 18,
      family: isZh ? FONT.serif : FONT.sans,
      weight: 500,
      color: C.muted,
      alpha: 0.86,
    });
    drawGlowDot(ctx, x + tileW - 42, y + 44, 5, tile.color, 0.7 * e);
    ctx.restore();
  });

  const footY = startY + 3 * (tileH + gapY) + 22;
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
