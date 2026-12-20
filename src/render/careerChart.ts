import { C, FONT, type SceneEnv, clamp01, easeOutCubic } from './core';
import { type PosterTheme, drawText, fillRoundRect } from './draw';
import { tr } from '../lib/i18n';
import { formatInt } from '../lib/format';

export interface CareerChartOpts {
  x: number;
  y: number;
  w: number;
  h: number;
  alpha: number;
  /** 0..1 staggered bar growth. */
  barProgress: number;
  /** 0..1 cumulative line sweep. */
  lineProgress: number;
  theme: Pick<PosterTheme, 'accent' | 'accent2'>;
  highlightYear?: number;
}

/** Bars: QSOs per calendar year. Line: cumulative DXCC entities. Declines stay visible in blue. */
export function drawCareerChart(env: SceneEnv, opts: CareerChartOpts): void {
  const { ctx, data, lang, isZh } = env;
  const years = data.career.years;
  const n = years.length;
  if (!n) return;
  const alpha = clamp01(opts.alpha);
  if (alpha <= 0) return;
  const { x, y, w, h, theme } = opts;
  const padL = 54;
  const padR = 18;
  const padT = 24;
  const padB = 40;
  const plotX = x + padL;
  const plotY = y + padT;
  const plotW = w - padL - padR;
  const plotH = Math.max(60, h - padT - padB);
  const maxQso = Math.max(1, ...years.map((yr) => yr.qso));
  const maxCum = Math.max(1, ...years.map((yr) => yr.cumulativeDxcc));
  const slot = plotW / n;
  const barW = Math.max(5, Math.min(92, slot * 0.46));

  ctx.save();
  ctx.globalAlpha *= alpha;

  // Horizontal grid and QSO axis labels.
  for (let i = 0; i <= 3; i++) {
    const gy = plotY + plotH - (plotH * i) / 3;
    ctx.beginPath();
    ctx.moveTo(plotX, gy);
    ctx.lineTo(plotX + plotW, gy);
    ctx.strokeStyle = i === 0 ? 'rgba(15,23,42,0.18)' : 'rgba(15,23,42,0.07)';
    ctx.lineWidth = i === 0 ? 1.4 : 1;
    ctx.stroke();
    drawText(ctx, formatInt(lang, Math.round((maxQso * i) / 3)), plotX - 10, gy - 9, {
      size: isZh ? 16 : 14,
      family: FONT.mono,
      weight: 500,
      color: C.muted,
      align: 'right',
      alpha: 0.85,
    });
  }

  // Highlighted year backdrop (current selected year).
  if (opts.highlightYear !== undefined) {
    const hi = years.findIndex((yr) => yr.year === opts.highlightYear);
    if (hi >= 0) {
      fillRoundRect(ctx, plotX + hi * slot + 3, plotY - 6, Math.max(8, slot - 6), plotH + 8, 12, 'rgba(37,99,235,0.05)');
    }
  }

  // Bars.
  const baseY = plotY + plotH;
  const barP = clamp01(opts.barProgress);
  for (let i = 0; i < n; i++) {
    const yr = years[i];
    const prev = i > 0 ? years[i - 1] : undefined;
    const decline = Boolean(prev && yr.qso < prev.qso);
    const cx = plotX + i * slot + slot / 2;
    const bx = cx - barW / 2;
    const prog = easeOutCubic(clamp01((barP - (i / Math.max(1, n)) * 0.36) / 0.64));
    if (yr.qso <= 0) {
      fillRoundRect(ctx, bx, baseY - 2, barW, 2, 1, 'rgba(15,23,42,0.18)');
      continue;
    }
    const bh = Math.max(1.5, (yr.qso / maxQso) * plotH * prog);
    const grad = ctx.createLinearGradient(0, baseY - bh, 0, baseY);
    if (decline) {
      grad.addColorStop(0, '#60A5FA');
      grad.addColorStop(1, '#93C5FD');
    } else {
      grad.addColorStop(0, '#F97316');
      grad.addColorStop(1, '#FDBA74');
    }
    fillRoundRect(ctx, bx, baseY - bh, barW, bh, Math.min(6, barW / 2), grad);
  }

  // Cumulative DXCC line.
  const pts = years.map(
    (yr, i) =>
      [plotX + i * slot + slot / 2, plotY + plotH - (yr.cumulativeDxcc / maxCum) * plotH * 0.88] as [number, number],
  );
  const lp = clamp01(opts.lineProgress);
  if (n > 1 && lp > 0) {
    const segFloat = lp * (n - 1);
    const full = Math.floor(segFloat);
    const frac = segFloat - full;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i <= full; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    if (full < n - 1) {
      const a = pts[full];
      const b = pts[full + 1];
      ctx.lineTo(a[0] + (b[0] - a[0]) * frac, a[1] + (b[1] - a[1]) * frac);
    }
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 3.2;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
    for (let i = 0; i <= full && i < n; i++) {
      ctx.beginPath();
      ctx.arc(pts[i][0], pts[i][1], 6, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(pts[i][0], pts[i][1], 4, 0, Math.PI * 2);
      ctx.fillStyle = theme.accent;
      ctx.fill();
    }
    ctx.restore();
  }

  // Year labels evenly sampled, always including the last year.
  const labelCount = Math.min(n, Math.max(2, Math.floor(plotW / 58)));
  const used = new Set<number>();
  for (let k = 0; k < labelCount; k++) {
    const idx = labelCount <= 1 ? 0 : Math.round((k * (n - 1)) / (labelCount - 1));
    if (used.has(idx)) continue;
    used.add(idx);
    const yr = years[idx];
    const hi = yr.year === opts.highlightYear;
    drawText(ctx, String(yr.year), plotX + idx * slot + slot / 2, plotY + plotH + 14, {
      size: isZh ? 17 : 15,
      family: FONT.mono,
      weight: hi ? 700 : 500,
      color: hi ? theme.accent : C.muted,
      align: 'center',
      alpha: hi ? 1 : 0.85,
    });
  }

  ctx.restore();
}

/** Legend: orange bars, blue cumulative line, light-blue declining bars. */
export function drawCareerLegend(
  env: SceneEnv,
  opts: { x: number; y: number; alpha: number; theme: Pick<PosterTheme, 'accent'>; size?: number },
): void {
  const { ctx, lang, isZh } = env;
  const alpha = clamp01(opts.alpha);
  if (alpha <= 0) return;
  const size = opts.size ?? (isZh ? 20 : 16);
  const family = isZh ? FONT.serif : FONT.sans;
  const items: Array<{ label: string; draw: (x: number) => void }> = [
    {
      label: tr(lang, 'scenes.career.qsoBars'),
      draw: (sx) => fillRoundRect(ctx, sx, opts.y + 4, 20, 12, 3, '#F97316'),
    },
    {
      label: tr(lang, 'scenes.career.cumLine'),
      draw: (sx) => fillRoundRect(ctx, sx, opts.y + size / 2 - 1, 24, 3, 1.5, opts.theme.accent),
    },
    {
      label: tr(lang, 'scenes.career.declineLegend'),
      draw: (sx) => fillRoundRect(ctx, sx, opts.y + 4, 20, 12, 3, '#60A5FA'),
    },
  ];
  ctx.save();
  ctx.globalAlpha *= alpha;
  let cx = opts.x;
  for (const item of items) {
    item.draw(cx);
    drawText(ctx, item.label, cx + 30, opts.y, {
      size,
      family,
      weight: 500,
      color: C.muted,
      alpha: 0.9,
    });
    ctx.font = `${isZh ? 500 : 500} ${size}px ${family}`;
    cx += 30 + ctx.measureText(item.label).width + 26;
  }
  ctx.restore();
}

export function careerDeltaText(env: SceneEnv): string | undefined {
  const { lang, data } = env;
  const years = data.career.years;
  if (years.length < 2) return undefined;
  const last = years[years.length - 1];
  const prev = years[years.length - 2];
  if (last.delta < 0) {
    return tr(lang, 'scenes.career.deltaDown', { year: last.year, prev: prev.year, n: formatInt(lang, -last.delta) });
  }
  if (last.delta > 0) {
    return tr(lang, 'scenes.career.deltaUp', { year: last.year, prev: prev.year, n: formatInt(lang, last.delta) });
  }
  return tr(lang, 'scenes.career.deltaFlat', { year: last.year, prev: prev.year });
}

export function careerHighlightYear(env: SceneEnv): number | undefined {
  const w = env.data.window;
  return w.kind === 'year' ? w.year : undefined;
}
