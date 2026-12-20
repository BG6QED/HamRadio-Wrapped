import { M, countUp, gradientFor, kicker, panel, themeOf, wideBackdrop, wideBody, wideChrome, wideTitle } from './shared';
import { C, FONT, type SceneEnv, clamp01, easeOutCubic, seg } from '../core';
import { drawHeroNumber, drawText, fillRoundRect, setFont, strokeRoundRect } from '../draw';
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

  const px = 760;
  const py = 156;
  const pw = 1064;
  const ph = 792;
  const pa = easeOutCubic(seg(p, 0.06, 0.28));
  panel(ctx, px, py, pw, ph, { alpha: pa, radius: 28 });
  ctx.save();
  ctx.globalAlpha *= clamp01(pa);

  const tiles = buildTiles(env);
  const cols = 3;
  const gapX = 22;
  const gapY = 22;
  const inner = 34;
  const tileW = (pw - inner * 2 - gapX * (cols - 1)) / cols;
  const tileH = (ph - inner * 2 - gapY) / 2;
  tiles.slice(0, 6).forEach((tile, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = px + inner + col * (tileW + gapX);
    const y = py + inner + row * (tileH + gapY);
    const start = 0.14 + i * 0.05;
    const e = easeOutCubic(seg(p, start, start + 0.24));
    ctx.save();
    ctx.globalAlpha *= e;
    fillRoundRect(ctx, x, y, tileW, tileH, 20, 'rgba(255,255,255,0.66)');
    strokeRoundRect(ctx, x, y, tileW, tileH, 20, 'rgba(15,23,42,0.07)', 1);
    fillRoundRect(ctx, x + 22, y + 22, 30, 4, 2, tile.color);
    drawText(ctx, tile.label, x + 22, y + 46, {
      size: isZh ? 19 : 15,
      family: isZh ? FONT.serif : FONT.sans,
      weight: 600,
      color: C.muted,
      alpha: 0.95,
    });
    const vSize = 58;
    drawText(ctx, tile.value, x + 22, y + tileH - 112, {
      size: vSize,
      family: FONT.display,
      weight: 800,
      color: C.cream,
    });
    if (tile.unit) {
      setFont(ctx, 800, vSize, FONT.display);
      const vw = Math.min(ctx.measureText(tile.value).width, tileW - 44);
      drawText(ctx, tile.unit, x + 22 + vw + 10, y + tileH - 112 + 34, {
        size: isZh ? 22 : 18,
        family: isZh ? FONT.serif : FONT.mono,
        weight: 600,
        color: tile.color,
        alpha: 0.92,
      });
    }
    drawText(ctx, tile.sub, x + 22, y + tileH - 42, {
      size: isZh ? 17 : 14,
      family: isZh ? FONT.serif : FONT.sans,
      weight: 500,
      color: C.muted,
      alpha: 0.84,
    });
    ctx.restore();
  });
  ctx.restore();
}
