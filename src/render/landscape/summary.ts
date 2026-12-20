import { TAU, barRow, clipText, panel, themeOf, wideBackdrop } from './shared';
import { C, FONT, type SceneEnv, clamp01, easeOutCubic, hexToRgba, seg } from '../core';
import { drawText, fillRoundRect, fitSize, spacedText, strokeRoundRect } from '../draw';
import { langPick, tr } from '../../lib/i18n';
import { SITE_HOST } from '../../lib/site';
import { drawSiteQr } from '../qr';
import { heatColor } from './heatmap';
import { formatDistance, formatInt, formatMonthShort, formatPeriod } from '../../lib/format';

/* ------------------------------------------------------------------ */
/* 15 · Outro / share card                                             */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/* 15 · Summary card (year dashboard)                                  */
/* ------------------------------------------------------------------ */

export interface SummaryTile {
  value: string;
  label: string;
  glyph: string;
  color: string;
}

export function drawSummaryDashboard(env: SceneEnv): void {
  const { ctx, p, data, lang, isZh } = env;
  const CW = env.W;
  const CH = env.H;
  const tall = CH > CW * 1.2;
  const theme = themeOf(env);
  wideBackdrop(env);
  if (env.backdropOnly) return;

  const M = tall ? 56 : 96;
  const aw = CW - M * 2;
  const callsign = data.operator || data.stationCall || 'HAM';
  const yearText = data.window.kind === 'year' && data.window.year ? String(data.window.year) : formatPeriod(data.window, lang);
  const ease = (a: number, b: number) => easeOutCubic(seg(p, a, b));

  // ---- Header: callsign and year report (no avatar) ----
  const hIn = ease(0, 0.14);
  const acx = CW / 2;
  ctx.save();
  ctx.globalAlpha *= clamp01(hIn);
  ctx.translate(0, (1 - hIn) * 14);
  drawText(ctx, callsign, acx, tall ? 82 : 40, {
    size: tall ? 70 : 46,
    family: FONT.sans,
    weight: 800,
    color: C.cream,
    align: 'center',
    tracking: -1.5,
  });
  drawText(ctx, `@${callsign} · ${yearText} ${tr(lang, 'scenes.outro.reportLabel')}`, acx, tall ? 170 : 100, {
    size: tall ? 27 : 16,
    family: FONT.mono,
    weight: 700,
    color: '#7C3AED',
    align: 'center',
    tracking: 1.2,
  });
  ctx.restore();

  // ---- Site QR in the top-right corner ----
  if (!env.hideQr) {
    const qrSize = tall ? 142 : 112;
    drawSiteQr(ctx, CW - M - qrSize, tall ? 38 : 18, qrSize, hIn);
  }

  // ---- 15 headline tiles ----
  const tiles: SummaryTile[] = [
    { value: formatInt(lang, data.totalQso), label: tr(lang, 'landing.statQso'), glyph: langPick(lang, '联', '聯', 'Q', 'Q'), color: '#2563EB' },
    { value: formatInt(lang, data.activeDays), label: tr(lang, 'scenes.heatmap.activeDay'), glyph: langPick(lang, '日', '日', 'D', 'D'), color: '#10B981' },
    { value: formatInt(lang, data.uniqueCalls), label: tr(lang, 'scenes.outro.statFriends'), glyph: langPick(lang, '友', '友', 'F', 'F'), color: '#8B5CF6' },
    { value: formatInt(lang, data.dxccCount), label: tr(lang, 'scenes.outro.statDxcc'), glyph: 'DX', color: '#F97316' },
    { value: formatInt(lang, data.workedGridCount), label: tr(lang, 'scenes.outro.statGrids'), glyph: langPick(lang, '网', '網', 'G', 'G'), color: '#0EA5E9' },
    { value: formatInt(lang, data.bandCount), label: langPick(lang, '波段', '波段', 'バンド', tr(lang, 'insights.bandTitle')), glyph: langPick(lang, '波', '波', 'B', 'B'), color: '#0EA5E9' },
    { value: formatInt(lang, data.modeCount), label: langPick(lang, '模式', '模式', 'モード', tr(lang, 'insights.modeTitle')), glyph: langPick(lang, '模', '模', 'M', 'M'), color: '#EC4899' },
    { value: formatInt(lang, data.contests.length), label: tr(lang, 'scenes.outro.statContests'), glyph: langPick(lang, '赛', '賽', 'C', 'C'), color: '#F59E0B' },
    { value: formatInt(lang, data.satelliteGridCount), label: tr(lang, 'scenes.outro.statSatGrids'), glyph: langPick(lang, '星', '星', 'S', 'S'), color: '#8B5CF6' },
    { value: data.bestBand ? data.bestBand.name.toUpperCase() : '—', label: tr(lang, 'scenes.outro.topBand'), glyph: langPick(lang, '段', '段', '★', '★'), color: '#14B8A6' },
    { value: `${String(data.peakHour).padStart(2, '0')}:00`, label: tr(lang, 'scenes.outro.topHour'), glyph: langPick(lang, '时', '時', 'T', 'T'), color: '#6366F1' },
    { value: `${formatInt(lang, data.longestStreak)}${langPick(lang, ' 天', ' 天', '日', 'd')}`, label: tr(lang, 'scenes.streak.longest'), glyph: langPick(lang, '续', '續', 'S', 'S'), color: '#EF4444' },
    { value: data.farthest ? formatDistance(data.farthest.distanceKm, lang) : '—', label: tr(lang, 'scenes.farthest.label'), glyph: langPick(lang, '远', '遠', 'R', 'R'), color: '#0EA5E9' },
    { value: data.topFriend ? data.topFriend.call : '—', label: tr(lang, 'scenes.outro.topFriend'), glyph: langPick(lang, '遇', '遇', 'H', 'H'), color: '#D946EF' },
    { value: formatInt(lang, data.newFriends.length), label: tr(lang, 'scenes.newFriends.label'), glyph: langPick(lang, '新', '新', 'N', 'N'), color: '#F59E0B' },
  ];

  const cols = tall ? 3 : 5;
  const gapX = tall ? 12 : 14;
  const gapY = tall ? 12 : 12;
  const tileW = (aw - gapX * (cols - 1)) / cols;
  const tileH = tall ? 116 : 78;
  const tileTop = tall ? 228 : 150;
  const iconSize = tall ? 44 : 32;

  const drawTile = (x: number, y: number, t: SummaryTile, alpha: number) => {
    ctx.save();
    ctx.globalAlpha *= clamp01(alpha);
    fillRoundRect(ctx, x, y, tileW, tileH, 2, 'rgba(255,255,255,0.9)');
    strokeRoundRect(ctx, x, y, tileW, tileH, 2, 'rgba(15,23,42,0.11)', 1);
    fillRoundRect(ctx, x, y, 3, tileH, 0, t.color);
    const ix = x + (tall ? 18 : 14);
    const iy = y + (tileH - iconSize) / 2;
    fillRoundRect(ctx, ix, iy, iconSize, iconSize, 1, hexToRgba(t.color, 0.12));
    drawText(ctx, t.glyph, ix + iconSize / 2, iy + iconSize / 2 - (t.glyph.length > 1 ? (tall ? 11 : 7) : (tall ? 14 : 9)), {
      size: tall ? (t.glyph.length > 1 ? 17 : 23) : (t.glyph.length > 1 ? 11 : 14),
      family: FONT.sans,
      weight: 800,
      color: t.color,
      align: 'center',
    });
    const tx = ix + iconSize + (tall ? 13 : 12);
    const tw = x + tileW - tx - 12;
    drawText(ctx, clipText(ctx, t.label, tw), tx, tall ? y + 15 : y + 12, {
      size: tall ? 16.5 : 12,
      family: FONT.sans,
      weight: 600,
      color: C.muted,
      alpha: 0.95,
    });
    const vMax = tall ? 44 : 23;
    const vSize = Math.min(vMax, fitSize(ctx, t.value, tw, vMax, FONT.sans, 800, tall ? 20 : 12));
    drawText(ctx, t.value, tx, y + tileH - vSize - (tall ? 19 : 15), {
      size: vSize,
      family: FONT.sans,
      weight: 800,
      color: t.color,
    });
    ctx.restore();
  };
  tiles.forEach((t, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const a = easeOutCubic(seg(p, 0.04 + i * 0.008, 0.15 + i * 0.008));
    drawTile(M + col * (tileW + gapX), tileTop + row * (tileH + gapY), t, a);
  });

  // ---- Chart card geometry ----
  const gap = 14;
  let trendBox: { x: number; y: number; w: number; h: number };
  let hourBox: { x: number; y: number; w: number; h: number };
  let bandBox: { x: number; y: number; w: number; h: number };
  let heatBox: { x: number; y: number; w: number; h: number };
  if (tall) {
    trendBox = { x: M, y: 874, w: aw, h: 264 };
    const wSmall = (aw - gap) / 2;
    hourBox = { x: M, y: 1154, w: wSmall, h: 256 };
    bandBox = { x: M + wSmall + gap, y: 1154, w: wSmall, h: 256 };
    heatBox = { x: M, y: 1422, w: aw, h: 430 };
  } else {
    const w1 = 560;
    const w2 = 548;
    const w3 = aw - w1 - w2 - gap * 2;
    trendBox = { x: M, y: 424, w: w1, h: 236 };
    hourBox = { x: M + w1 + gap, y: 424, w: w2, h: 236 };
    bandBox = { x: M + w1 + w2 + gap * 2, y: 424, w: w3, h: 236 };
    heatBox = { x: M, y: 676, w: aw, h: 288 };
  }

  const drawCard = (box: { x: number; y: number; w: number; h: number }, alpha: number) => {
    panel(ctx, box.x, box.y, box.w, box.h, { alpha, radius: 3, fill: 'rgba(255,255,255,0.88)', border: 'rgba(15,23,42,0.10)' });
  };

  // ---- Line / area chart helper ----
  const drawLineChart = (
    box: { x: number; y: number; w: number; h: number },
    values: number[],
    color: string,
    reveal: number,
    labels: Array<{ i: number; text: string }>,
    highlight?: number,
    opts: { dots?: boolean; annotateTop?: number } = {},
  ) => {
    const padL = 18;
    const padR = 18;
    const padT = 54;
    const padB = 26;
    const x0 = box.x + padL;
    const x1 = box.x + box.w - padR;
    const yTop = box.y + padT;
    const yBot = box.y + box.h - padB;
    const maxV = Math.max(1, ...values);
    const n = values.length;
    const px = (i: number) => x0 + (i / Math.max(1, n - 1)) * (x1 - x0);
    const py = (v: number) => yBot - (v / maxV) * (yBot - yTop);
    // baseline
    ctx.save();
    ctx.strokeStyle = 'rgba(15,23,42,0.06)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x0, yBot);
    ctx.lineTo(x1, yBot);
    ctx.stroke();
    ctx.restore();

    const traceLine = () => {
      ctx.beginPath();
      ctx.moveTo(px(0), py(values[0]));
      for (let i = 1; i < n; i++) {
        const cx = (px(i - 1) + px(i)) / 2;
        ctx.bezierCurveTo(cx, py(values[i - 1]), cx, py(values[i]), px(i), py(values[i]));
      }
    };
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0 - 2, box.y + 38, (x1 - x0 + 4) * clamp01(reveal), box.h - 38);
    ctx.clip();
    // Area fill
    ctx.beginPath();
    ctx.moveTo(px(0), yBot);
    ctx.lineTo(px(0), py(values[0]));
    for (let i = 1; i < n; i++) {
      const cx = (px(i - 1) + px(i)) / 2;
      ctx.bezierCurveTo(cx, py(values[i - 1]), cx, py(values[i]), px(i), py(values[i]));
    }
    ctx.lineTo(px(n - 1), yBot);
    ctx.closePath();
    const area = ctx.createLinearGradient(0, yTop, 0, yBot);
    area.addColorStop(0, hexToRgba(color, 0.3));
    area.addColorStop(1, hexToRgba(color, 0));
    ctx.fillStyle = area;
    ctx.fill();
    // Line
    traceLine();
    ctx.strokeStyle = color;
    ctx.lineWidth = tall ? 3.4 : 2.6;
    ctx.lineCap = 'round';
    ctx.stroke();
    if (opts.dots) {
      for (let i = 0; i < n; i++) {
        if (values[i] <= 0) {
          ctx.beginPath();
          ctx.arc(px(i), py(0), 1.3, 0, TAU);
          ctx.fillStyle = 'rgba(15,23,42,0.16)';
          ctx.fill();
          continue;
        }
        const ratio = values[i] / maxV;
        ctx.beginPath();
        ctx.arc(px(i), py(values[i]), 2.4 + ratio * 2.4, 0, TAU);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
    }
    ctx.restore();

    // Peak dot
    if (highlight !== undefined && reveal > 0.5) {
      const hx = px(highlight);
      const hy = py(values[highlight]);
      const a = easeOutCubic(seg(reveal, 0.5, 1));
      ctx.save();
      ctx.globalAlpha *= clamp01(a);
      ctx.setLineDash([3, 5]);
      ctx.strokeStyle = hexToRgba(color, 0.35);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(hx, yBot);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(hx, hy, 6, 0, TAU);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }
    // Every active hour sits on the curve; the busiest ones get labels too.
    if (opts.dots && opts.annotateTop && reveal > 0.55) {
      const ranked = values
        .map((v, i) => ({ v, i }))
        .filter((x) => x.v > 0)
        .sort((a, b) => b.v - a.v || a.i - b.i)
        .slice(0, opts.annotateTop);
      const placed: number[] = [];
      const a = easeOutCubic(seg(reveal, 0.55, 1));
      ranked.forEach(({ v, i }) => {
        const x = px(i);
        if (placed.some((p0) => Math.abs(p0 - x) < 46)) return;
        placed.push(x);
        const y = py(v);
        ctx.save();
        ctx.globalAlpha *= clamp01(a);
        ctx.beginPath();
        ctx.arc(x, y, 5.2, 0, TAU);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.stroke();
        const label = `${String(i).padStart(2, '0')}:00`;
        const lx = Math.max(box.x + 26, Math.min(box.x + box.w - 26, x));
        const ly = y - 17 > yTop - 12 ? y - 17 : y + 9;
        drawText(ctx, label, lx, ly, {
          size: tall ? 15 : 10.5,
          family: FONT.mono,
          weight: 700,
          color,
          align: 'center',
        });
        ctx.restore();
      });
    }
    // X labels
    labels.forEach((l) => {
      drawText(ctx, l.text, px(l.i), yBot + 8, {
        size: tall ? 15 : 11,
        family: FONT.sans,
        weight: 500,
        color: C.muted,
        align: 'center',
      });
    });
  };

  const cardReveal = (i: number) => easeOutCubic(seg(p, 0.12 + i * 0.05, 0.3 + i * 0.05));

  // ---- Trend card ----
  const c1 = cardReveal(0);
  drawCard(trendBox, c1);
  ctx.save();
  ctx.globalAlpha *= clamp01(c1);
  drawText(ctx, tr(lang, 'scenes.outro.trendTitle'), trendBox.x + 20, trendBox.y + 18, {
    size: tall ? 23 : 14.5,
    family: FONT.sans,
    weight: 700,
    color: C.muted,
  });
  drawText(ctx, `${formatInt(lang, data.totalQso)} ${tr(lang, 'common.qso')}`, trendBox.x + trendBox.w - 20, trendBox.y + 16, {
    size: tall ? 26 : 16,
    family: FONT.sans,
    weight: 800,
    color: C.cream,
    align: 'right',
  });
  const monthLabels = data.months.map((_, i) => ({ i, text: lang !== 'en' ? `${i + 1}月` : formatMonthShort(lang, i) }));
  drawLineChart(
    trendBox,
    data.months,
    theme.accent,
    ease(0.08, 0.34),
    monthLabels,
    data.months.reduce((best, v, i, arr) => (v > arr[best] ? i : best), 0),
    { dots: true },
  );
  ctx.restore();

  // ---- Hours card ----
  const c2 = cardReveal(1);
  drawCard(hourBox, c2);
  ctx.save();
  ctx.globalAlpha *= clamp01(c2);
  drawText(ctx, tr(lang, 'scenes.outro.hourTitle'), hourBox.x + 20, hourBox.y + 18, {
    size: tall ? 23 : 14.5,
    family: FONT.sans,
    weight: 700,
    color: C.muted,
  });
  drawText(ctx, `${String(data.peakHour).padStart(2, '0')}:00 ${tr(lang, 'scenes.outro.peakLabel')}`, hourBox.x + hourBox.w - 20, hourBox.y + 16, {
    size: tall ? 23 : 15,
    family: FONT.sans,
    weight: 800,
    color: '#0891B2',
    align: 'right',
  });
  const hourLabels = [0, 6, 12, 18, 23].map((i) => ({ i, text: String(i).padStart(2, '0') }));
  drawLineChart(hourBox, data.hours, '#0891B2', ease(0.12, 0.38), hourLabels, data.peakHour, { dots: true, annotateTop: 3 });
  ctx.restore();

  // ---- Band mix card ----
  const c3 = cardReveal(2);
  drawCard(bandBox, c3);
  ctx.save();
  ctx.globalAlpha *= clamp01(c3);
  drawText(ctx, tr(lang, 'scenes.outro.bandTitle'), bandBox.x + 20, bandBox.y + 18, {
    size: tall ? 23 : 14.5,
    family: FONT.sans,
    weight: 700,
    color: C.muted,
  });
  const bandsTop = data.bands.slice(0, 4);
  const bandMax = Math.max(1, ...bandsTop.map((b) => b.count));
  const bandTotal = bandsTop.reduce((s, b) => s + b.count, 0) || 1;
  const bandColors = ['#2563EB', '#10B981', '#8B5CF6', '#F97316'];
  const rowsTop = bandBox.y + 52;
  const rowH = Math.min(46, (bandBox.h - 64) / Math.max(1, bandsTop.length));
  bandsTop.forEach((b, i) => {
    const a = easeOutCubic(seg(p, 0.16 + i * 0.04, 0.3 + i * 0.04));
    const y = rowsTop + i * rowH;
    ctx.save();
    ctx.globalAlpha *= clamp01(a);
    const name = b.name.toUpperCase();
    drawText(ctx, name, bandBox.x + 20, y, {
      size: tall ? 21 : 14,
      family: FONT.mono,
      weight: 700,
      color: C.cream,
    });
    const pct = Math.round((b.count / bandTotal) * 100);
    drawText(ctx, `${formatInt(lang, b.count)} (${pct}%)`, bandBox.x + bandBox.w - 20, y - 1, {
      size: tall ? 20 : 13.5,
      family: FONT.sans,
      weight: 700,
      color: C.cream,
      align: 'right',
    });
    barRow(ctx, bandBox.x + 20, y + 24, bandBox.w - 40, (b.count / bandMax) * a, bandColors[i % bandColors.length], 'rgba(15,23,42,0.06)', 8);
    ctx.restore();
  });
  ctx.restore();

  // ---- Calendar heatmap card ----
  const c4 = cardReveal(3);
  drawCard(heatBox, c4);
  ctx.save();
  ctx.globalAlpha *= clamp01(c4);
  drawText(ctx, tr(lang, 'scenes.outro.calendarTitle'), heatBox.x + 22, heatBox.y + 18, {
    size: tall ? 23 : 15,
    family: FONT.sans,
    weight: 700,
    color: C.muted,
  });
  drawText(ctx, `${yearText}`, heatBox.x + heatBox.w - 22, heatBox.y + 16, {
    size: tall ? 26 : 17,
    family: FONT.sans,
    weight: 800,
    color: C.cream,
    align: 'right',
  });
  const hm = data.heatmap;
  const hmMax = Math.max(1, ...hm.cells.map((c) => c.count));
  const blocks = tall ? 2 : 1;
  const half = Math.ceil(hm.weekCount / blocks);
  const hxPad = tall ? 78 : 48;
  const hx0 = heatBox.x + hxPad;
  const availW = heatBox.w - hxPad - (tall ? 44 : 30);
  const pitchX = Math.min(availW / Math.max(1, half), tall ? 34 : 30);
  const cellW = Math.max(8, pitchX - 5);
  const yPitch = tall ? 22 : 25;
  const cellH = tall ? 17 : 20;
  const gridTop = heatBox.y + (tall ? 64 : 64);
  const blockH = 7 * yPitch;
  const blockGap = tall ? 16 : 0;

  // month labels
  let lastBlock = -1;
  let lastWk = -10;
  hm.monthLabels.forEach((ml) => {
    const block = Math.min(blocks - 1, Math.floor(ml.week / half));
    const wk = ml.week - block * half;
    const prev = block === lastBlock ? lastWk : -10;
    if (block === lastBlock && wk - prev < 3) return;
    lastWk = wk;
    lastBlock = block;
    drawText(ctx, lang !== 'en' ? `${ml.month + 1}月` : formatMonthShort(lang, ml.month), hx0 + wk * pitchX, gridTop + block * (blockH + blockGap) - 20, {
      size: tall ? 16 : 11.5,
      family: FONT.sans,
      weight: 500,
      color: C.muted,
    });
  });
  // weekday labels in the left gutter, right-aligned against the grid
  const wd = lang === 'ja' ? ['月', '水', '金', '日'] : isZh ? ['一', '三', '五', '日'] : ['M', 'W', 'F', 'S'];
  wd.forEach((d, i) => {
    drawText(ctx, d, hx0 - 11, gridTop + i * 2 * yPitch + 3, {
      size: tall ? 15.5 : 11.5,
      family: FONT.sans,
      weight: 500,
      color: C.dim,
      align: 'right',
    });
  });
  hm.cells.forEach((c) => {
    const block = Math.min(blocks - 1, Math.floor(c.week / half));
    const wk = c.week - block * half;
    const delay = 0.06 + c.week * 0.005 + c.weekday * 0.006;
    const a = easeOutCubic(seg(p, delay, delay + 0.16));
    const x = hx0 + wk * pitchX;
    const y = gridTop + block * (blockH + blockGap) + c.weekday * yPitch;
    ctx.save();
    ctx.globalAlpha *= clamp01(a);
    if (c.count > 0) {
      if (c.count === data.busiestDay.count) {
        ctx.shadowColor = hexToRgba(theme.accent, 0.5);
        ctx.shadowBlur = 10;
      }
      fillRoundRect(ctx, x, y, cellW, cellH, 4, heatColor(c.count, hmMax, '#3B82F6'));
    } else {
      fillRoundRect(ctx, x, y, cellW, cellH, 4, 'rgba(15,23,42,0.045)');
    }
    ctx.restore();
  });
  // Legend bottom-right
  const legendY = heatBox.y + heatBox.h - 30;
  const lgW = 14;
  const lgGap = 5;
  const totalLg = lgW * 5 + lgGap * 4;
  const lgX = heatBox.x + heatBox.w - 24 - totalLg - 40;
  drawText(ctx, tr(lang, 'scenes.heatmap.legendLess'), lgX - 26, legendY - 1, {
    size: tall ? 16 : 12,
    family: FONT.sans,
    weight: 500,
    color: C.muted,
    align: 'left',
  });
  for (let i = 0; i < 5; i++) {
    fillRoundRect(ctx, lgX + i * (lgW + lgGap), legendY, lgW, lgW, 3.5, i === 0 ? 'rgba(15,23,42,0.05)' : heatColor(i + 1, 5, '#3B82F6'));
  }
  drawText(ctx, tr(lang, 'scenes.heatmap.legendMore'), lgX + totalLg + 8, legendY - 1, {
    size: tall ? 16 : 12,
    family: FONT.sans,
    weight: 500,
    color: C.muted,
  });
  ctx.restore();

  // ---- Footer ----
  const fIn = ease(0.18, 0.34);
  ctx.save();
  ctx.globalAlpha *= clamp01(fIn);
  const foot = `HAM RADIO WRAPPED · ${yearText} · ${SITE_HOST}`;
  spacedText(ctx, foot, CW / 2, tall ? 1882 : 1024, {
    size: tall ? 12 : 13,
    tracking: 2.2,
    color: C.muted,
    alpha: 0.62,
    family: FONT.mono,
    weight: 500,
    align: 'center',
  });
  ctx.restore();
}
