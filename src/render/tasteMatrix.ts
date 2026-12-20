import { C, FONT, type SceneEnv, clamp01, easeOutCubic, hexToRgba } from './core';
import { type PosterTheme, drawText, fillRoundRect, fitSize } from './draw';
import { tr } from '../lib/i18n';
import { formatInt } from '../lib/format';

export function tasteCopy(env: SceneEnv): { name: string; sub: string } {
  const { lang, data } = env;
  const m = data.bandMode;
  const params = { band: m.topBand || '—' };
  const base = `scenes.taste.traits.${m.trait}`;
  return {
    name: tr(lang, `${base}.name`, params),
    sub: tr(lang, `${base}.sub`, params),
  };
}

export interface TasteMatrixOpts {
  x: number;
  y: number;
  w: number;
  h: number;
  alpha: number;
  /** 0..1 staggered cell reveal. */
  reveal: number;
  labelW?: number;
  headerH?: number;
  rowGap?: number;
  maxRowH?: number;
  colGap?: number;
  theme: Pick<PosterTheme, 'accent' | 'accent2' | 'tintA' | 'tintB'>;
}

/** Heat table of top bands (rows) x top modes (columns). */
export function drawTasteMatrix(env: SceneEnv, opts: TasteMatrixOpts): number {
  const { ctx, data, lang, isZh } = env;
  const m = data.bandMode;
  const bands = m.bands;
  const modes = m.modes;
  if (!bands.length || !modes.length) return 0;
  const { x, y, w, h, theme } = opts;
  const alpha = clamp01(opts.alpha);
  if (alpha <= 0) return 0;
  const labelW = opts.labelW ?? 128;
  const headerH = opts.headerH ?? 64;
  const rowGap = opts.rowGap ?? 10;
  const colGap = opts.colGap ?? 10;
  const colX0 = x + labelW + 12;
  const gridW = w - labelW - 12;
  const cellW = (gridW - (modes.length - 1) * colGap) / modes.length;
  const rows = bands.length;
  const rowH = Math.max(28, Math.min(opts.maxRowH ?? 999, (h - headerH - (rows - 1) * rowGap) / rows));
  let maxCell = 1;
  for (const row of m.cells) for (const c of row) if (c > maxCell) maxCell = c;

  ctx.save();
  ctx.globalAlpha *= alpha;

  // Column headers: mode name + total.
  const headA = easeOutCubic(clamp01(opts.reveal / 0.3));
  for (let mi = 0; mi < modes.length; mi++) {
    const mode = modes[mi];
    const cx = colX0 + mi * (cellW + colGap) + cellW / 2;
    const isTop = mode === m.topMode;
    const size = fitSize(ctx, mode, cellW - 10, isZh ? 24 : 21, FONT.mono, 700, 13);
    ctx.save();
    ctx.globalAlpha *= headA;
    drawText(ctx, mode, cx, y + 2, {
      size,
      family: FONT.mono,
      weight: 700,
      color: isTop ? theme.accent : C.muted,
      align: 'center',
    });
    if (isTop) {
      fillRoundRect(ctx, cx - 14, y + 2 + size + 5, 28, 3, 1.5, theme.accent);
    }
    const subY = y + 2 + Math.max(size, 22) + 12;
    drawText(ctx, tr(lang, 'scenes.taste.times', { n: formatInt(lang, m.modeTotals[mi]) }), cx, subY, {
      size: isZh ? 15 : 13,
      family: isZh ? FONT.serif : FONT.mono,
      weight: 500,
      color: C.muted,
      alpha: 0.85,
      align: 'center',
    });
    ctx.restore();
  }

  const rowY0 = y + headerH;
  const totalCells = rows * modes.length;
  for (let bi = 0; bi < rows; bi++) {
    const ry = rowY0 + bi * (rowH + rowGap);
    const band = bands[bi];
    const isTopBand = band === m.topBand;
    // Row label: band + total.
    ctx.save();
    ctx.globalAlpha *= headA;
    drawText(ctx, band, x + 2, ry + rowH / 2 - (isZh ? 30 : 27), {
      size: isZh ? 30 : 27,
      family: FONT.display,
      weight: 800,
      color: isTopBand ? theme.accent : C.cream,
    });
    drawText(ctx, tr(lang, 'scenes.taste.times', { n: formatInt(lang, m.bandTotals[bi]) }), x + 2, ry + rowH / 2 + 6, {
      size: isZh ? 16 : 13,
      family: isZh ? FONT.serif : FONT.mono,
      weight: 500,
      color: C.muted,
      alpha: 0.85,
    });
    ctx.restore();

    for (let mi = 0; mi < modes.length; mi++) {
      const count = m.cells[bi][mi];
      const cx = colX0 + mi * (cellW + colGap);
      const order = totalCells > 1 ? (bi * modes.length + mi) / (totalCells - 1) : 0;
      const era = easeOutCubic(clamp01((opts.reveal - order * 0.42) / 0.58));
      ctx.save();
      ctx.globalAlpha *= clamp01(era);
      const dy = (1 - era) * 10;
      const t = count / maxCell;
      const bgAlpha = count > 0 ? 0.1 + 0.74 * Math.pow(t, 0.75) : 0.035;
      const bg = count > 0 ? hexToRgba('#F97316', bgAlpha) : 'rgba(15,23,42,0.035)';
      fillRoundRect(ctx, cx, ry + dy, cellW, rowH, 12, bg);
      if (count > 0) {
        const str = formatInt(lang, count);
        const ns = fitSize(ctx, str, cellW - 14, Math.max(24, Math.min(42, rowH * 0.4)), FONT.display, 800, 14);
        drawText(ctx, str, cx + cellW / 2, ry + dy + rowH / 2 - ns * 0.38, {
          size: ns,
          family: FONT.display,
          weight: 800,
          color: bgAlpha > 0.6 ? '#FFFFFF' : C.cream,
          align: 'center',
        });
      }
      ctx.restore();
    }
  }
  ctx.restore();
  return y + headerH + rows * rowH + (rows - 1) * rowGap;
}
