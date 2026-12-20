import { M, drawEyebrow } from './shared';
import { C, FONT, type SceneEnv, clamp01, easeOutCubic, easeOutQuint, hexToRgba, seg } from '../core';
import {
  drawBackdrop,
  drawChrome,
  drawGlowDot,
  drawHeading,
  drawParagraph,
  drawText,
  fillRoundRect,
  fitSize,
  strokeRoundRect,
} from '../draw';
import { tr } from '../../lib/i18n';
import { qsoTimestamp } from '../../lib/format';
import type { NormalizedQSO } from '../../types';

function clockText(q: NormalizedQSO, tzMode: 'utc' | 'local'): string {
  const d = new Date(qsoTimestamp(q));
  const hh = tzMode === 'local' ? d.getHours() : d.getUTCHours();
  const mm = tzMode === 'local' ? d.getMinutes() : d.getUTCMinutes();
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function yearOf(q: NormalizedQSO): string {
  return q.qsoDate.slice(0, 4);
}

export function drawBookends(env: SceneEnv): void {
  const { ctx, W, H, p, data, lang, isZh, tzMode } = env;
  const first = data.firstQso;
  const last = data.lastQso;
  if (first.id === last.id) return;
  drawBackdrop(env, { seed: 161, beaconX: W * 0.2, beaconY: H * 0.36, warmAlpha: 0.14, coolAlpha: 0.12, rings: false, grid: true });
  if (env.backdropOnly) return;
  drawEyebrow(env);

  const spanDays = Math.max(0, Math.round((Date.parse(last.qsoDate) - Date.parse(first.qsoDate)) / 86400000));
  const head = drawHeading(env, tr(lang, 'scenes.bookends.title'), M, 194, W - M * 2, {
    baseSize: isZh ? 84 : 64,
    weight: 800,
    family: isZh ? FONT.serif : FONT.display,
    lineHeightRatio: isZh ? 1.24 : 1.12,
  });
  drawParagraph(ctx, tr(lang, 'scenes.bookends.body', { days: spanDays }), M, head.y + 14, W - M * 2, {
    size: isZh ? 31 : 26,
    family: isZh ? FONT.serif : FONT.sans,
    weight: 500,
    color: C.muted,
    alpha: 0.9 * easeOutCubic(seg(p, 0.12, 0.28)),
    lineHeight: isZh ? 48 : 38,
    maxLines: 2,
  });

  const cardW = W - M * 2;
  const cardH = 330;
  const firstY = 590;
  const lastY = 1282;
  const lineX = M + 38;

  // Vertical timeline
  const lineA = easeOutCubic(seg(p, 0.24, 0.56));
  if (lineA > 0) {
    ctx.save();
    ctx.strokeStyle = hexToRgba('#6366F1', 0.34);
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.setLineDash([4, 12]);
    ctx.beginPath();
    ctx.moveTo(lineX, firstY + 150);
    ctx.lineTo(lineX, firstY + 150 + (lastY - firstY) * lineA);
    ctx.stroke();
    ctx.restore();
  }

  // Midpoint pill with span days
  const pe = easeOutCubic(seg(p, 0.42, 0.6));
  if (pe > 0) {
    ctx.save();
    ctx.globalAlpha = pe;
    const midY = firstY + cardH + (lastY - firstY - cardH) / 2;
    const label = tr(lang, 'scenes.bookends.daysLabel');
    ctx.font = `700 ${isZh ? 28 : 22}px ${isZh ? FONT.serif : FONT.sans}`;
    const value = tr(lang, 'scenes.bookends.daysValue', { days: spanDays });
    const lw = ctx.measureText(label).width;
    ctx.font = `700 ${isZh ? 30 : 24}px ${isZh ? FONT.serif : FONT.sans}`;
    const vw = ctx.measureText(value).width;
    const pillW = Math.max(lw, vw) + 68;
    const pillX = lineX + 48;
    const labelSize = isZh ? 21 : 17;
    const valueSize = isZh ? 28 : 23;
    const lineGap = 6;
    // drawText uses a top baseline: centre the two-line block inside the 112px pill.
    const labelY = midY - (labelSize + lineGap + valueSize) / 2;
    const valueY = labelY + labelSize + lineGap;
    fillRoundRect(ctx, pillX, midY - 56, pillW, 112, 56, 'rgba(255,255,255,0.86)');
    strokeRoundRect(ctx, pillX, midY - 56, pillW, 112, 56, 'rgba(99,102,241,0.34)', 1.4);
    drawText(ctx, label, pillX + pillW / 2, labelY, {
      size: labelSize,
      family: isZh ? FONT.serif : FONT.mono,
      weight: 600,
      color: C.muted,
      align: 'center',
    });
    drawText(ctx, value, pillX + pillW / 2, valueY, {
      size: valueSize,
      family: isZh ? FONT.serif : FONT.sans,
      weight: 800,
      color: '#6366F1',
      align: 'center',
    });
    ctx.restore();
  }

  const cards: Array<{ q: NormalizedQSO; y: number; labelKey: string; color: string; start: number }> = [
    { q: first, y: firstY, labelKey: 'scenes.bookends.first', color: '#2563EB', start: 0.1 },
    { q: last, y: lastY, labelKey: 'scenes.bookends.last', color: '#8B5CF6', start: 0.32 },
  ];

  cards.forEach(({ q, y, labelKey, color, start }) => {
    const e = easeOutQuint(seg(p, start, start + 0.26));
    if (e <= 0) return;
    ctx.save();
    ctx.globalAlpha = clamp01(e);
    ctx.translate(0, (1 - e) * 30);
    // Card
    fillRoundRect(ctx, M, y, cardW, cardH, 30, 'rgba(255,255,255,0.8)');
    strokeRoundRect(ctx, M, y, cardW, cardH, 30, 'rgba(15,23,42,0.09)', 1.2);
    fillRoundRect(ctx, M + 30, y + 30, 42, 6, 3, color);
    drawText(ctx, tr(lang, labelKey), M + 30, y + 68, {
      size: isZh ? 25 : 20,
      family: isZh ? FONT.serif : FONT.mono,
      weight: 600,
      color,
      alpha: 0.95,
      tracking: 1.2,
    });
    // Big date
    const mmdd = `${q.qsoDate.slice(5, 7)}.${q.qsoDate.slice(8, 10)}`;
    const dateSize = isZh ? 104 : 96;
    drawText(ctx, mmdd, M + 30, y + 108, {
      size: dateSize,
      family: FONT.display,
      weight: 800,
      color: C.cream,
    });
    // Time + year to the right of the date
    ctx.save();
    ctx.font = `800 ${dateSize}px ${FONT.display}`;
    const dw = Math.min(ctx.measureText(mmdd).width, cardW - 60);
    ctx.restore();
    const timeX = M + 30 + Math.min(dw, cardW * 0.5) + 24;
    drawText(ctx, clockText(q, tzMode), timeX, y + 140, {
      size: isZh ? 42 : 38,
      family: FONT.display,
      weight: 700,
      color,
      alpha: 0.92,
    });
    drawText(ctx, yearOf(q), timeX + 2, y + 178, {
      size: isZh ? 22 : 18,
      family: FONT.mono,
      weight: 600,
      color: C.muted,
      alpha: 0.8,
    });

    // Call, country, band/mode row
    const callSize = fitSize(ctx, q.call, cardW * 0.46, 52, FONT.mono, 700, 30);
    drawText(ctx, q.call, M + 30, y + 246, {
      size: callSize,
      family: FONT.mono,
      weight: 700,
      color: C.cream,
    });
    ctx.font = `700 ${callSize}px ${FONT.mono}`;
    const cw = Math.min(ctx.measureText(q.call).width, cardW * 0.46);
    const country = q.country ? tr(lang, 'scenes.bookends.countryPart', { country: q.country }) : '';
    const bandMode = tr(lang, 'scenes.bookends.bandMode', {
      band: q.band || '—',
      mode: (q.submode || q.mode || '—').toUpperCase(),
    });
    drawText(ctx, `${country}  ·  ${bandMode}`, M + 30 + cw + 18, y + 246, {
      size: isZh ? 23 : 19,
      family: isZh ? FONT.serif : FONT.sans,
      weight: 500,
      color: C.muted,
      alpha: 0.9,
    });
    drawGlowDot(ctx, lineX, y + 150, 9, color, 0.95);
    drawGlowDot(ctx, lineX, y + 150, 18, color, 0.22);
    ctx.restore();
  });

  drawChrome(env);
}
