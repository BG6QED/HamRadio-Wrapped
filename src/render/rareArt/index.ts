import type { RarePropKind } from '../../types';
import { hexToRgba } from '../core';
import { drawMeteorScene } from './meteor';
import { drawAircraftScene } from './aircraft';
import { drawAuroraScene } from './aurora';

export {
  RARE_ROUTE,
  RARE_PANEL_CAPTION,
  RARE_START_LABEL,
  RARE_NODE_LABEL,
  RARE_PALETTE,
  rareContactLabel,
  rareHeroGradient,
  drawMoonSphere,
} from './shared';

/**
 * Draws the complete art panel for one non-EME rare propagation kind inside
 * the given rectangle. Everything is driven by progress `p` so stills and
 * video frames stay deterministic.
 */
export function drawRareScene(
  ctx: CanvasRenderingContext2D,
  kind: RarePropKind,
  x: number,
  y: number,
  w: number,
  h: number,
  p: number,
): void {
  if (kind === 'EME') return;
  const S = Math.min(w / 912, h / 588);
  ctx.save();
  const r = 26 * S;
  ctx.beginPath();
  const rr = Math.min(r, w / 2, h / 2);
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
  ctx.clip();
  if (kind === 'MS') drawMeteorScene(ctx, x, y, w, h, p);
  else if (kind === 'AS') drawAircraftScene(ctx, x, y, w, h, p);
  else if (kind === 'AUR') drawAuroraScene(ctx, x, y, w, h, p);
  ctx.restore();
  // Crisp outer hairline so the panel sits cleanly on the cream card.
  ctx.save();
  const strokeR = Math.min(26 * S, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + strokeR, y);
  ctx.arcTo(x + w, y, x + w, y + h, strokeR);
  ctx.arcTo(x + w, y + h, x, y + h, strokeR);
  ctx.arcTo(x, y + h, x, y, strokeR);
  ctx.arcTo(x, y, x + w, y, strokeR);
  ctx.closePath();
  ctx.strokeStyle = hexToRgba('#0F172A', 0.14);
  ctx.lineWidth = Math.max(1.2, 1.5 * S);
  ctx.stroke();
  ctx.restore();
}
