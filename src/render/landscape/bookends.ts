import { M, countUp, gradientFor, kicker, panel, themeOf, wideBackdrop, wideBody, wideChrome, wideTitle } from './shared';
import { C, FONT, type SceneEnv, clamp01, easeOutCubic, hexToRgba, seg } from '../core';
import { drawHeroNumber, drawText, fillRoundRect, fitSize, strokeRoundRect } from '../draw';
import { tr } from '../../lib/i18n';
import { formatDate, qsoTimestamp } from '../../lib/format';
import type { NormalizedQSO } from '../../types';

function clockText(q: NormalizedQSO, tzMode: 'utc' | 'local'): string {
  const d = new Date(qsoTimestamp(q));
  const hh = tzMode === 'local' ? d.getHours() : d.getUTCHours();
  const mm = tzMode === 'local' ? d.getMinutes() : d.getUTCMinutes();
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function drawBookendsWide(env: SceneEnv): void {
  const { ctx, p, data, lang, isZh, tzMode } = env;
  const first = data.firstQso;
  const last = data.lastQso;
  if (first.id === last.id) return;
  const theme = themeOf(env);
  wideBackdrop(env);
  if (env.backdropOnly) return;
  wideChrome(env);
  kicker(env, tr(lang, 'scenes.bookends.label'));

  const spanDays = Math.max(0, Math.round((Date.parse(last.qsoDate) - Date.parse(first.qsoDate)) / 86400000));
  const titleEnd = wideTitle(env, tr(lang, 'scenes.bookends.title'), M, 190, 600, { base: isZh ? 64 : 56, max: 72 });
  const bodyEnd = wideBody(env, tr(lang, 'scenes.bookends.body', { days: spanDays }), M, titleEnd + 24, 590, {
    alpha: easeOutCubic(seg(p, 0.1, 0.28)),
  });

  const heroY = bodyEnd + 26;
  const de = easeOutCubic(seg(p, 0.14, 0.4));
  ctx.save();
  ctx.globalAlpha *= clamp01(de);
  drawHeroNumber(ctx, countUp(spanDays, p, 0.14, 0.4).toLocaleString('en-US'), M - 4, heroY, 160, {
    fill: gradientFor(ctx, theme, heroY, heroY + 164),
  });
  ctx.restore();
  drawText(ctx, tr(lang, 'scenes.bookends.daysLabel'), M + 2, heroY + 198, {
    size: isZh ? 24 : 20,
    family: isZh ? FONT.serif : FONT.sans,
    weight: 600,
    color: C.muted,
    alpha: 0.9 * easeOutCubic(seg(p, 0.24, 0.42)),
  });

  // Right panel: horizontal timeline with first on the left and last on the right.
  const px = 760;
  const py = 156;
  const pw = 1064;
  const ph = 792;
  const pa = easeOutCubic(seg(p, 0.06, 0.28));
  panel(ctx, px, py, pw, ph, { alpha: pa, radius: 28 });
  ctx.save();
  ctx.globalAlpha *= clamp01(pa);

  const lineY = py + 400;
  const leftX = px + 220;
  const rightX = px + pw - 220;
  const lineE = easeOutCubic(seg(p, 0.16, 0.48));
  ctx.save();
  ctx.strokeStyle = hexToRgba(theme.accent, 0.32);
  ctx.lineWidth = 3;
  ctx.setLineDash([5, 13]);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(leftX, lineY);
  ctx.lineTo(leftX + (rightX - leftX) * lineE, lineY);
  ctx.stroke();
  ctx.restore();

  // Center day badge
  const badgeE = easeOutCubic(seg(p, 0.28, 0.5));
  if (badgeE > 0) {
    ctx.save();
    ctx.globalAlpha *= badgeE;
    const cx = (leftX + rightX) / 2;
    const badgeSize = isZh ? 34 : 28;
    fillRoundRect(ctx, cx - 96, lineY - 42, 192, 84, 42, 'rgba(255,255,255,0.94)');
    strokeRoundRect(ctx, cx - 96, lineY - 42, 192, 84, 42, hexToRgba(theme.accent, 0.3), 1.3);
    // drawText uses a top baseline: centre it inside the 84px-tall badge.
    drawText(ctx, tr(lang, 'scenes.bookends.daysValue', { days: spanDays }), cx, lineY - badgeSize / 2, {
      size: badgeSize,
      family: isZh ? FONT.serif : FONT.sans,
      weight: 800,
      color: theme.accent,
      align: 'center',
    });
    ctx.restore();
  }

  const nodes = [
    { q: first, x: leftX, labelKey: 'scenes.bookends.first', color: '#2563EB', start: 0.12 },
    { q: last, x: rightX, labelKey: 'scenes.bookends.last', color: '#8B5CF6', start: 0.28 },
  ];
  nodes.forEach(({ q, x, labelKey, color, start }) => {
    const e = easeOutCubic(seg(p, start, start + 0.26));
    if (e <= 0) return;
    ctx.save();
    ctx.globalAlpha *= e;
    // Card above/below line alternating heights for symmetry
    const cardW = 360;
    const cardX = x - cardW / 2;
    const cardY = py + 96;
    const cardH = ph - 192;
    fillRoundRect(ctx, cardX, cardY, cardW, cardH, 24, 'rgba(255,255,255,0.66)');
    strokeRoundRect(ctx, cardX, cardY, cardW, cardH, 24, 'rgba(15,23,42,0.07)', 1);
    fillRoundRect(ctx, cardX + 28, cardY + 28, 36, 5, 2.5, color);
    drawText(ctx, tr(lang, labelKey), cardX + 28, cardY + 60, {
      size: isZh ? 21 : 16,
      family: isZh ? FONT.serif : FONT.mono,
      weight: 600,
      color,
      alpha: 0.96,
    });
    const mmdd = `${q.qsoDate.slice(5, 7)}.${q.qsoDate.slice(8, 10)}`;
    drawText(ctx, mmdd, cardX + 28, cardY + 120, {
      size: 78,
      family: FONT.display,
      weight: 800,
      color: C.cream,
    });
    drawText(ctx, clockText(q, tzMode), cardX + 28, cardY + 200, {
      size: 34,
      family: FONT.display,
      weight: 700,
      color,
      alpha: 0.92,
    });
    drawText(ctx, formatDate(q.qsoDate, lang, 'long'), cardX + 28, cardY + 238, {
      size: isZh ? 19 : 16,
      family: isZh ? FONT.serif : FONT.sans,
      weight: 500,
      color: C.muted,
      alpha: 0.85,
    });
    const callSize = fitSize(ctx, q.call, cardW - 56, 36, FONT.mono, 700, 22);
    drawText(ctx, q.call, cardX + 28, cardY + cardH - 92, {
      size: callSize,
      family: FONT.mono,
      weight: 700,
      color: C.cream,
    });
    const bandMode = tr(lang, 'scenes.bookends.bandMode', {
      band: q.band || '—',
      mode: (q.submode || q.mode || '—').toUpperCase(),
    });
    drawText(ctx, bandMode, cardX + 28, cardY + cardH - 48, {
      size: isZh ? 19 : 15,
      family: isZh ? FONT.serif : FONT.mono,
      weight: 500,
      color: C.muted,
      alpha: 0.88,
    });
    // Node dot on the timeline
    ctx.beginPath();
    ctx.arc(x, lineY, 13, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, lineY, 5, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  });

  ctx.restore();
}
