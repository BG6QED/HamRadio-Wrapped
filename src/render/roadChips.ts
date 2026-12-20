import { C, clamp01, hexToRgba } from './core';
import { drawText, fillRoundRect, strokeRoundRect } from './draw';

export interface Chip {
  label: string;
  w: number;
  muted?: boolean;
}

/** Greedy wrap chips into rows; optionally truncate to maxRows with a "+N" chip. */
export function wrapChips(
  ctx: CanvasRenderingContext2D,
  items: string[],
  maxW: number,
  opts: { size: number; family: string; padX?: number; gap?: number; maxRows?: number },
): Chip[][] {
  const padX = opts.padX ?? 16;
  const gap = opts.gap ?? 10;
  if (!items.length) return [];
  ctx.save();
  ctx.font = `600 ${opts.size}px ${opts.family}`;
  const rows: Chip[][] = [];
  let cur: Chip[] = [];
  let curW = 0;
  for (const label of items) {
    const w = Math.max(44, Math.ceil(ctx.measureText(label).width) + padX * 2);
    if (cur.length && curW + gap + w > maxW) {
      rows.push(cur);
      cur = [];
      curW = 0;
    }
    if (cur.length) curW += gap;
    cur.push({ label, w });
    curW += w;
  }
  if (cur.length) rows.push(cur);
  let omitted = 0;
  if (opts.maxRows && rows.length > opts.maxRows) {
    omitted = rows.splice(opts.maxRows).reduce((a, r) => a + r.length, 0);
    const last = rows[rows.length - 1];
    let moreLabel = `+${omitted}`;
    const measureMore = () => Math.max(44, Math.ceil(ctx.measureText(moreLabel).width) + padX * 2);
    let moreW = measureMore();
    const rowW = (row: Chip[]) => row.reduce((a, c) => a + c.w, 0) + gap * Math.max(0, row.length - 1);
    if (rowW(last) + gap + moreW > maxW) {
      const dropped = last.pop();
      if (dropped) omitted += 1;
      moreLabel = `+${omitted}`;
      moreW = measureMore();
    }
    last.push({ label: moreLabel, w: moreW, muted: true });
  }
  ctx.restore();
  return rows;
}

export function drawChipRow(
  ctx: CanvasRenderingContext2D,
  row: Chip[],
  x: number,
  y: number,
  h: number,
  gap: number,
  size: number,
  family: string,
  color: string,
  alpha = 1,
): void {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha *= clamp01(alpha);
  let cx = x;
  for (const chip of row) {
    const bg = chip.muted ? 'rgba(15,23,42,0.05)' : hexToRgba(color, 0.1);
    const border = chip.muted ? 'rgba(15,23,42,0.12)' : hexToRgba(color, 0.28);
    fillRoundRect(ctx, cx, y, chip.w, h, 10, bg);
    strokeRoundRect(ctx, cx, y, chip.w, h, 10, border, 1);
    drawText(ctx, chip.label, cx + chip.w / 2, y + h / 2 - size * 0.4, {
      size,
      family,
      weight: 600,
      color: chip.muted ? C.muted : C.cream,
      align: 'center',
    });
    cx += chip.w + gap;
  }
  ctx.restore();
}
