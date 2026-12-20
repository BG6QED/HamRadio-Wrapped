import { tr } from './i18n';
import { formatInt, formatMonthShort } from './format';
import { canvasToBlob } from './download';
import type { HeatmapData, Lang } from '../types';

/** Violet sequential scale for the light review card (0 = empty day). */
export const HEAT_COLORS = [
  '#EEF2F7',
  '#DBEAFE',
  '#93C5FD',
  '#60A5FA',
  '#3B82F6',
  '#1D4ED8',
];

export function heatLevel(count: number, max: number): number {
  if (count <= 0) return 0;
  const r = count / Math.max(1, max);
  if (r <= 0.18) return 1;
  if (r <= 0.4) return 2;
  if (r <= 0.64) return 3;
  if (r <= 0.85) return 4;
  return 5;
}

export interface HeatmapPngInput {
  heatmap: HeatmapData;
  year: number;
  maxCount: number;
  lang: Lang;
  summary: { total: number; days: number; calls: number; entities: number };
  bands: Array<{ name: string; count: number }>;
  modes: Array<{ name: string; count: number }>;
  months: number[];
  filterNote?: string;
}

export const HEATMAP_PNG_W = 1600;
export const HEATMAP_PNG_H = 1080;

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function setFont(ctx: CanvasRenderingContext2D, weight: number, size: number, family: string): void {
  ctx.font = `${weight} ${size}px ${family}`;
}

/** Draws the standalone shareable heatmap poster (1600×1080 logical @ 2x = 3200×2160). */
export async function renderHeatmapPng(input: HeatmapPngInput): Promise<Blob> {
  const { heatmap, year, maxCount, lang, summary, bands, modes, months, filterNote } = input;
  const zh = lang.startsWith('zh');
  const cjk = lang !== 'en';
  const SANS = '"Inter Variable", "Noto Sans SC Variable", "Microsoft YaHei", sans-serif';
  const SERIF = '"Inter Variable", "Noto Sans SC Variable", "Microsoft YaHei", sans-serif';
  const MONO = '"JetBrains Mono Variable", monospace';
  const DISPLAY = '"Inter Variable", "Noto Sans SC Variable", "Microsoft YaHei", sans-serif';
  const AMBER = '#2563EB';
  const CREAM = '#0F172A';
  const DIM = '#94A3B8';

  const scale = 2;
  const W = HEATMAP_PNG_W;
  const H = HEATMAP_PNG_H;
  const canvas = document.createElement('canvas');
  canvas.width = W * scale;
  canvas.height = H * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas 2d unavailable');
  ctx.setTransform(scale, 0, 0, scale, 0, 0);

  // ---- Backdrop ----
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#F8FAFC');
  bg.addColorStop(0.52, '#EEF2FF');
  bg.addColorStop(1, '#F5F3FF');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const glowA = ctx.createRadialGradient(1340, 60, 20, 1340, 60, 760);
  glowA.addColorStop(0, 'rgba(99,102,241,0.10)');
  glowA.addColorStop(0.5, 'rgba(99,102,241,0.03)');
  glowA.addColorStop(1, 'rgba(99,102,241,0)');
  ctx.fillStyle = glowA;
  ctx.fillRect(0, 0, W, H);

  const glowB = ctx.createRadialGradient(140, 980, 20, 140, 980, 620);
  glowB.addColorStop(0, 'rgba(14,165,233,0.08)');
  glowB.addColorStop(1, 'rgba(14,165,233,0)');
  ctx.fillStyle = glowB;
  ctx.fillRect(0, 0, W, H);

  // faint grid texture
  ctx.save();
  ctx.strokeStyle = 'rgba(15,23,42,0.025)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= W; x += 80) {
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, H);
    ctx.stroke();
  }
  for (let y = 0; y <= H; y += 80) {
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(W, y + 0.5);
    ctx.stroke();
  }
  ctx.restore();

  const M = 96;

  // ---- Header ----
  ctx.save();
  ctx.fillStyle = 'rgba(37,99,235,0.95)';
  ctx.beginPath();
  ctx.arc(M + 7, 80, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(37,99,235,0.9)';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  setFont(ctx, 500, 17, MONO);
  ctx.fillText('H A M  R A D I O  W R A P P E D   ·   S I G N A L  A R C H I V E', M + 28, 81);

  ctx.fillStyle = CREAM;
  ctx.textBaseline = 'alphabetic';
  setFont(ctx, 800, 64, SERIF);
  ctx.fillText(tr(lang, 'insights.pngTitle', { year }), M - 2, 186);

  ctx.fillStyle = 'rgba(100,116,139,0.95)';
  setFont(ctx, 400, 21, cjk ? SERIF : SANS);
  const sub = `${tr(lang, 'insights.heatmapHint')}${filterNote ? `  ·  ${filterNote}` : ''}`;
  ctx.fillText(sub, M, 228, W - M * 2);

  // ---- Summary row ----
  const stats: Array<{ value: string; label: string }> = [
    { value: formatInt(lang, summary.total), label: tr(lang, 'insights.summaryQso') },
    { value: formatInt(lang, summary.days), label: tr(lang, 'insights.summaryDays') },
    { value: formatInt(lang, summary.calls), label: tr(lang, 'insights.summaryCalls') },
    { value: formatInt(lang, summary.entities), label: tr(lang, 'insights.summaryEntities') },
  ];
  const statX = [M, M + 300, M + 600, M + 900];
  stats.forEach((s, i) => {
    ctx.fillStyle = i === 0 ? AMBER : CREAM;
    setFont(ctx, 700, 46, DISPLAY);
    ctx.fillText(s.value, statX[i], 312);
    ctx.fillStyle = 'rgba(100,116,139,0.95)';
    setFont(ctx, 400, 18, cjk ? SERIF : SANS);
    ctx.fillText(s.label, statX[i], 342);
  });

  // hairline under summary
  const hair = ctx.createLinearGradient(M, 0, W - M, 0);
  hair.addColorStop(0, 'rgba(15,23,42,0)');
  hair.addColorStop(0.18, 'rgba(15,23,42,0.16)');
  hair.addColorStop(0.82, 'rgba(15,23,42,0.16)');
  hair.addColorStop(1, 'rgba(15,23,42,0)');
  ctx.strokeStyle = hair;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(M, 372.5);
  ctx.lineTo(W - M, 372.5);
  ctx.stroke();

  // ---- Heatmap grid ----
  const cols = Math.max(1, heatmap.weekCount);
  const gridLeft = 156;
  const gridRight = W - M;
  const gap = 5;
  const cell = Math.floor((gridRight - gridLeft - gap * (cols - 1)) / cols);
  const gridTop = 438;
  const cellH = cell;

  // month labels
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  let lastLabelX = -999;
  for (const ml of heatmap.monthLabels) {
    const x = gridLeft + ml.week * (cell + gap);
    if (x - lastLabelX < 42) continue;
    lastLabelX = x;
    ctx.fillStyle = 'rgba(100,116,139,0.95)';
    setFont(ctx, 500, 15, cjk ? SERIF : MONO);
    ctx.fillText(zh ? `${ml.month + 1}月` : formatMonthShort(lang, ml.month), x, gridTop - 14);
  }

  // weekday labels (Mon / Wed / Fri)
  const weekdays = tr(lang, 'insights.weekdays').split(',');
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(100,116,139,0.92)';
  setFont(ctx, 500, 15, cjk ? SERIF : MONO);
  [0, 2, 4].forEach((row) => {
    const label = (weekdays[row] || '').trim();
    ctx.fillText(label, gridLeft - 16, gridTop + row * (cellH + gap) + cellH / 2 + 1);
  });
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  // cells
  for (const c of heatmap.cells) {
    const x = gridLeft + c.week * (cell + gap);
    const y = gridTop + c.weekday * (cellH + gap);
    const level = heatLevel(c.count, maxCount);
    roundedRect(ctx, x, y, cell, cellH, Math.min(5, cell * 0.24));
    ctx.fillStyle = HEAT_COLORS[level];
    ctx.fill();
    if (level >= 4) {
      ctx.save();
      ctx.globalAlpha = 0.22;
      ctx.shadowColor = AMBER;
      ctx.shadowBlur = 10;
      ctx.fill();
      ctx.restore();
    }
  }

  const gridBottom = gridTop + 7 * cellH + 6 * gap;

  // ---- Legend strip below the grid ----
  const legendY = gridBottom + 34;
  setFont(ctx, 500, 15, cjk ? SERIF : MONO);
  ctx.textBaseline = 'middle';
  const moreLabel = tr(lang, 'insights.legendMore');
  const lessLabel = tr(lang, 'insights.legendLess');
  const sw = 17;
  const gapSw = 6;
  let lx = gridLeft;
  ctx.fillStyle = 'rgba(100,116,139,0.92)';
  ctx.textAlign = 'left';
  ctx.fillText(lessLabel, lx, legendY);
  lx += ctx.measureText(lessLabel).width + 12;
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = HEAT_COLORS[i];
    roundedRect(ctx, lx, legendY - sw / 2, sw, sw, 4);
    ctx.fill();
    lx += sw + gapSw;
  }
  ctx.fillStyle = 'rgba(100,116,139,0.92)';
  ctx.fillText(moreLabel, lx - gapSw + 12, legendY);
  // Day-count note right aligned with the grid.
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(100,116,139,0.88)';
  setFont(ctx, 400, 15, cjk ? SERIF : SANS);
  ctx.fillText(
    `${tr(lang, 'insights.summaryDays')} · ${formatInt(lang, summary.days)}  /  ${heatmap.weekCount} × 7`,
    gridRight,
    legendY,
  );
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  // ---- Lower panels: bands / modes / months ----
  const panelTop = gridBottom + 104;
  const divider = ctx.createLinearGradient(M, 0, W - M, 0);
  divider.addColorStop(0, 'rgba(15,23,42,0.15)');
  divider.addColorStop(1, 'rgba(15,23,42,0.04)');
  ctx.strokeStyle = divider;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(M, gridBottom + 66.5);
  ctx.lineTo(W - M, gridBottom + 66.5);
  ctx.stroke();

  const drawTitle = (text: string, x: number): void => {
    ctx.fillStyle = 'rgba(51,65,85,0.9)';
    setFont(ctx, 500, 16, cjk ? SERIF : MONO);
    ctx.fillText(text, x, panelTop);
  };

  // bands panel
  const bandsX = M;
  drawTitle(tr(lang, 'insights.bandTitle'), bandsX);
  const topBands = bands.slice(0, 4);
  const bandMax = Math.max(1, ...topBands.map((b) => b.count));
  topBands.forEach((b, i) => {
    const y = panelTop + 38 + i * 38;
    ctx.fillStyle = '#F1F5F9';
    roundedRect(ctx, bandsX, y - 10, 360, 26, 8);
    ctx.fill();
    const w = Math.max(80, (b.count / bandMax) * 360);
    const g = ctx.createLinearGradient(bandsX, 0, bandsX + w, 0);
    g.addColorStop(0, 'rgba(37,99,235,0.95)');
    g.addColorStop(1, 'rgba(124,58,237,0.88)');
    ctx.fillStyle = g;
    roundedRect(ctx, bandsX, y - 10, w, 26, 8);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    setFont(ctx, 700, 15, MONO);
    ctx.textBaseline = 'middle';
    ctx.fillText(b.name, bandsX + 12, y + 4);
    ctx.fillStyle = 'rgba(15,23,42,0.86)';
    ctx.textAlign = 'right';
    ctx.fillText(formatInt(lang, b.count), bandsX + 420, y + 4);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  });
  if (!topBands.length) {
    ctx.fillStyle = DIM;
    setFont(ctx, 400, 18, cjk ? SERIF : SANS);
    ctx.fillText('—', bandsX, panelTop + 44);
  }

  // modes panel
  const modesX = M + 490;
  drawTitle(tr(lang, 'insights.modeTitle'), modesX);
  const topModes = modes.slice(0, 4);
  const modeMax = Math.max(1, ...topModes.map((m) => m.count));
  topModes.forEach((m, i) => {
    const y = panelTop + 38 + i * 38;
    ctx.fillStyle = '#F1F5F9';
    roundedRect(ctx, modesX, y - 10, 360, 26, 8);
    ctx.fill();
    const w = Math.max(80, (m.count / modeMax) * 360);
    const g = ctx.createLinearGradient(modesX, 0, modesX + w, 0);
    g.addColorStop(0, 'rgba(37,99,235,0.95)');
    g.addColorStop(1, 'rgba(139,92,246,0.88)');
    ctx.fillStyle = g;
    roundedRect(ctx, modesX, y - 10, w, 26, 8);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    setFont(ctx, 700, 15, MONO);
    ctx.textBaseline = 'middle';
    ctx.fillText(m.name, modesX + 12, y + 4);
    ctx.fillStyle = 'rgba(15,23,42,0.86)';
    ctx.textAlign = 'right';
    ctx.fillText(formatInt(lang, m.count), modesX + 420, y + 4);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  });
  if (!topModes.length) {
    ctx.fillStyle = DIM;
    setFont(ctx, 400, 18, cjk ? SERIF : SANS);
    ctx.fillText('—', modesX, panelTop + 44);
  }

  // months mini bar chart
  const monthsX = M + 1000;
  drawTitle(tr(lang, 'insights.monthTitle'), monthsX);
  const chartW = W - M - monthsX;
  const baseY = panelTop + 160;
  const maxMonthVal = Math.max(1, ...months);
  const maxH = 108;
  const stride = chartW / 12;
  const bw = Math.min(26, stride * 0.56);
  ctx.strokeStyle = 'rgba(15,23,42,0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(monthsX, baseY + 0.5);
  ctx.lineTo(monthsX + chartW, baseY + 0.5);
  ctx.stroke();
  let peakMonth = 0;
  for (let i = 1; i < 12; i++) if (months[i] > months[peakMonth]) peakMonth = i;
  months.forEach((v, i) => {
    const x = monthsX + i * stride + (stride - bw) / 2;
    const h = v > 0 ? Math.max(4, Math.pow(v / maxMonthVal, 0.72) * maxH) : 0;
    if (h > 0) {
      const isPeak = i === peakMonth;
      const g = ctx.createLinearGradient(0, baseY - h, 0, baseY);
      g.addColorStop(0, isPeak ? '#2563EB' : 'rgba(147,197,253,0.85)');
      g.addColorStop(1, isPeak ? '#7C3AED' : 'rgba(219,234,254,0.5)');
      ctx.fillStyle = g;
      roundedRect(ctx, x, baseY - h, bw, h, 5);
      ctx.fill();
    }
    if (i % 2 === 0) {
      ctx.fillStyle = 'rgba(100,116,139,0.88)';
      ctx.textAlign = 'center';
      setFont(ctx, 500, 13, cjk ? SERIF : MONO);
      ctx.fillText(zh ? `${i + 1}月` : formatMonthShort(lang, i), x + bw / 2, baseY + 22);
      ctx.textAlign = 'left';
    }
  });

  // ---- Footer ----
  ctx.fillStyle = 'rgba(37,99,235,0.95)';
  ctx.beginPath();
  ctx.arc(M + 6, H - 52, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(51,65,85,0.9)';
  setFont(ctx, 500, 16, MONO);
  ctx.fillText(tr(lang, 'insights.pngFooter'), M + 24, H - 46);
  ctx.fillStyle = 'rgba(100,116,139,0.88)';
  setFont(ctx, 400, 16, cjk ? SERIF : SANS);
  ctx.textAlign = 'right';
  ctx.fillText(`${heatmap.startDate}  —  ${heatmap.endDate}`, W - M, H - 46);
  ctx.textAlign = 'left';

  // subtle inner frame
  ctx.strokeStyle = 'rgba(15,23,42,0.08)';
  ctx.lineWidth = 1;
  ctx.strokeRect(28.5, 28.5, W - 57, H - 57);

  return canvasToBlob(canvas, 'image/png');
}
