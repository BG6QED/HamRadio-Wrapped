import { C, FONT, type SceneEnv, clamp01, easeOutCubic, hexToRgba } from './core';
import { drawText, fillRoundRect, fitSize } from './draw';
import { tr } from '../lib/i18n';
import { formatInt } from '../lib/format';
import type { WrappedData } from '../types';

export interface PropEntry {
  mode: string;
  count: number;
  other?: boolean;
}

/** Top six tokens plus a single OTHER row when a log carries many exotic tokens. */
export function propEntries(data: WrappedData): PropEntry[] {
  const all = data.propModes;
  if (all.length <= 7) return all.map((m) => ({ ...m }));
  const top: PropEntry[] = all.slice(0, 6).map((m) => ({ ...m }));
  const rest = all.slice(6).reduce((a, m) => a + m.count, 0);
  if (rest > 0) top.push({ mode: 'OTHER', count: rest, other: true });
  return top;
}

const KNOWN = new Set(['EME', 'MS', 'AS', 'AUR', 'SAT', 'ES', 'TR', 'TEP', 'AUE', 'FAI', 'RS']);

export function propColor(mode: string): string {
  if (mode === 'EME' || mode === 'MS' || mode === 'AS' || mode === 'AUR') return '#F97316';
  if (mode === 'SAT') return '#2563EB';
  if (mode === 'ES') return '#0D9488';
  if (mode === 'TR') return '#0891B2';
  if (mode === 'TEP') return '#7C3AED';
  if (mode === 'OTHER') return '#94A3B8';
  return '#6366F1';
}

export function propModeName(env: SceneEnv, mode: string): string {
  const { lang } = env;
  if (mode === 'OTHER') return tr(lang, 'scenes.propModes.other');
  if (KNOWN.has(mode)) return tr(lang, `scenes.propModes.modeNames.${mode}`);
  return tr(lang, 'scenes.propModes.modeNames.unknown');
}

export interface PropListOpts {
  x: number;
  y: number;
  w: number;
  h: number;
  alpha: number;
  /** 0..1 staggered row reveal. */
  reveal: number;
  maxRowH?: number;
  tokenW?: number;
}

/** Horizontal bar list for PROP_MODE tokens. */
export function drawPropList(env: SceneEnv, opts: PropListOpts): void {
  const { ctx, data, lang, isZh } = env;
  const entries = propEntries(data);
  const n = entries.length;
  if (!n) return;
  const alpha = clamp01(opts.alpha);
  if (alpha <= 0) return;
  const totalTokens = entries.reduce((a, e) => a + e.count, 0) || 1;
  const maxCount = Math.max(1, ...entries.map((e) => e.count));
  const tokenW = opts.tokenW ?? (isZh ? 196 : 180);
  const rightW = isZh ? 150 : 138;
  const barX = opts.x + tokenW;
  const barW = Math.max(60, opts.w - tokenW - rightW);
  const rowH = Math.min(opts.maxRowH ?? 112, opts.h / n);
  const top = opts.y + Math.max(0, (opts.h - rowH * n) / 2);
  const rev = clamp01(opts.reveal);

  ctx.save();
  ctx.globalAlpha *= alpha;
  entries.forEach((e, i) => {
    const order = n > 1 ? i / (n - 1) : 0;
    const era = easeOutCubic(clamp01((rev - order * 0.38) / 0.62));
    if (era <= 0) return;
    const ry = top + i * rowH;
    const cy = ry + rowH / 2;
    const color = propColor(e.mode);
    const tokenLabel = e.mode === 'OTHER' ? tr(lang, 'scenes.propModes.otherToken') : e.mode;
    const tokenSize = fitSize(ctx, tokenLabel, tokenW - 16, isZh ? 36 : 32, FONT.mono, 700, 20);
    const nameSize = isZh ? 18 : 15;
    const name = propModeName(env, e.mode);
    ctx.save();
    ctx.globalAlpha *= clamp01(era);
    drawText(ctx, tokenLabel, opts.x, cy - 42, {
      size: tokenSize,
      family: FONT.mono,
      weight: 700,
      color: C.cream,
    });
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(opts.x + 5, cy + 17, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    drawText(ctx, name, opts.x + 18, cy + 8, {
      size: fitSize(ctx, name, tokenW - 26, nameSize, isZh ? FONT.serif : FONT.sans, 500, 11),
      family: isZh ? FONT.serif : FONT.sans,
      weight: 500,
      color: C.muted,
      alpha: 0.92,
    });

    fillRoundRect(ctx, barX, cy - 10, barW, 20, 10, 'rgba(15,23,42,0.05)');
    const bw = Math.max(4, barW * (e.count / maxCount) * era);
    const grad = ctx.createLinearGradient(barX, cy - 10, barX, cy + 10);
    grad.addColorStop(0, color);
    grad.addColorStop(1, hexToRgba(color, 0.72));
    fillRoundRect(ctx, barX, cy - 10, bw, 20, 10, grad);

    drawText(ctx, formatInt(lang, e.count), opts.x + opts.w, cy - 32, {
      size: isZh ? 30 : 26,
      family: FONT.display,
      weight: 800,
      color: C.cream,
      align: 'right',
    });
    drawText(ctx, `${Math.round((e.count / totalTokens) * 100)}%`, opts.x + opts.w, cy + 8, {
      size: isZh ? 17 : 14,
      family: FONT.mono,
      weight: 500,
      color: C.muted,
      align: 'right',
      alpha: 0.85,
    });
    ctx.restore();
  });
  ctx.restore();
}
