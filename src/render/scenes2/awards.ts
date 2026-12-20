import { M, drawEyebrow } from './shared';
import { C, FONT, type SceneEnv, clamp01, easeOutCubic, seg } from '../core';
import { drawBackdrop, drawChrome, drawGlow, drawHairline, drawHeading, drawParagraph, drawText, fillRoundRect, roundRectPath, setFont, strokeRoundRect, wrapLines } from '../draw';
import { type AwardImage } from '../../types';
import { tr } from '../../lib/i18n';

/* ------------------------------------------------------------------ */
/* 13 · Awards scrapbook                                               */
/* ------------------------------------------------------------------ */

export interface CardPlacement {
  cx: number;
  cy: number;
  maxW: number;
  maxH: number;
  angle: number;
}

export function drawAwardCard(
  env: SceneEnv,
  img: AwardImage,
  p: CardPlacement,
  enter: number,
  delayIndex: number,
  captionSize: number,
  padding: number,
  shadow = true,
): void {
  const { ctx, isZh, lang } = env;
  if (enter <= 0) return;
  const rawCaption = (isZh ? img.captionZh : img.captionEn) || '';
  const caption = rawCaption || tr(lang, 'scenes.awards.polaroidFallback');
  setFont(ctx, 600, captionSize, isZh ? FONT.serif : FONT.sans);
  const capMaxW = p.maxW - 26;
  let lines = wrapLines(ctx, caption, capMaxW);
  if (lines.length > 2) {
    lines = [lines[0], `${lines.slice(1).join(' ').slice(0, Math.max(4, lines[1].length - 1))}…`];
  }
  const lineH = Math.round(captionSize * 1.32);
  const capArea = lines.length * lineH + 12;
  const innerW = p.maxW - padding * 2;
  const innerH = p.maxH - padding * 2 - capArea;
  const scale = Math.min(innerW / img.width, innerH / img.height);
  const iw = img.width * scale;
  const ih = img.height * scale;
  const cardW = iw + padding * 2;
  const cardH = ih + padding * 2 + capArea;

  const e = easeOutCubic(clamp01(enter));
  const dx = (delayIndex % 2 === 0 ? -1 : 1) * (1 - e) * 26;
  const dy = (1 - e) * 56;
  const angle = p.angle * (0.55 + 0.45 * e);

  ctx.save();
  ctx.globalAlpha *= e;
  ctx.translate(p.cx + dx, p.cy + dy);
  ctx.rotate((angle * Math.PI) / 180);

  // soft cast shadow
  if (shadow) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 34;
    ctx.shadowOffsetY = 18;
    ctx.shadowOffsetX = 4;
    fillRoundRect(ctx, -cardW / 2, -cardH / 2, cardW, cardH, 10, '#334155');
    ctx.restore();
  }
  // paper card
  const pg = ctx.createLinearGradient(0, -cardH / 2, 0, cardH / 2);
  pg.addColorStop(0, '#0F172A');
  pg.addColorStop(1, '#475569');
  fillRoundRect(ctx, -cardW / 2, -cardH / 2, cardW, cardH, 10, pg);
  strokeRoundRect(ctx, -cardW / 2, -cardH / 2, cardW, cardH, 10, 'rgba(15,23,42,0.1)', 1.4);

  // image
  const ix = -iw / 2;
  const iy = -cardH / 2 + padding;
  ctx.save();
  roundRectPath(ctx, ix, iy, iw, ih, 3);
  ctx.clip();
  ctx.drawImage(img.bitmap, ix, iy, iw, ih);
  // subtle glossy photo sheen
  const sheen = ctx.createLinearGradient(ix, iy, ix + iw, iy + ih);
  sheen.addColorStop(0, 'rgba(255,255,255,0.16)');
  sheen.addColorStop(0.35, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(15,23,42,0.06)');
  ctx.fillStyle = sheen;
  ctx.fillRect(ix, iy, iw, ih);
  ctx.restore();
  // hairline around photo
  strokeRoundRect(ctx, ix, iy, iw, ih, 3, 'rgba(15,23,42,0.1)', 1.2);

  // caption
  const capTop = iy + ih + 11;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  setFont(ctx, 600, captionSize, isZh ? FONT.serif : FONT.sans);
  ctx.fillStyle = '#DBEAFE';
  ctx.globalAlpha *= 0.92;
  lines.forEach((line, i) => {
    ctx.fillText(line, 0, capTop + i * lineH);
  });
  ctx.globalAlpha /= 0.92;

  // washi tape
  const tapeW = Math.min(112, cardW * 0.34);
  const tapeH = 28;
  ctx.save();
  ctx.translate(-cardW * 0.1, -cardH / 2 - 4);
  ctx.rotate(-0.075);
  ctx.fillStyle = 'rgba(15,23,42,0.72)';
  ctx.fillRect(-tapeW / 2, -tapeH / 2, tapeW, tapeH);
  ctx.fillStyle = 'rgba(255,245,220,0.25)';
  ctx.fillRect(-tapeW / 2 + 4, -tapeH / 2 + 4, tapeW - 8, 5);
  ctx.strokeStyle = 'rgba(15,23,42,0.08)';
  ctx.lineWidth = 1;
  ctx.strokeRect(-tapeW / 2, -tapeH / 2, tapeW, tapeH);
  ctx.restore();
  ctx.restore();
}

export function drawAwards(env: SceneEnv): void {
  const { ctx, W, H, p, lang, isZh, assets } = env;
  const imgs = assets.awardImages;
  if (!imgs.length) return;

  drawBackdrop(env, {
    seed: 141,
    beaconX: W * 0.5,
    beaconY: H * 0.54,
    warmAlpha: 0.24,
    coolAlpha: 0.03,
    rings: false,
    grid: false,
    grain: 0.05,
    vignette: 0.3,
  });
  if (env.backdropOnly) return;
  // warm desk lamp bloom
  drawGlow(ctx, W * 0.5, 1080, 620, '#FDBA74', 0.15);
  drawEyebrow(env);

  drawHeading(env, tr(lang, 'scenes.awards.title'), M, 200, W - M * 2, {
    baseSize: isZh ? 86 : 68,
    weight: 800,
    family: isZh ? FONT.serif : FONT.display,
    lineHeightRatio: isZh ? 1.24 : 1.1,
  });

  drawParagraph(ctx, tr(lang, 'scenes.awards.body'), M, 454, 880, {
    size: isZh ? 33 : 28,
    weight: 500,
    family: FONT.serif,
    color: C.cream,
    alpha: 0.86 * easeOutCubic(seg(p, 0.08, 0.26)),
    lineHeight: isZh ? 52 : 43,
    maxLines: 3,
  });

  const n = imgs.length;
  const items: Array<{ idx: number; place: CardPlacement; cap: number; pad: number }> = [];
  if (n === 1) {
    items.push({ idx: 0, place: { cx: 540, cy: 1090, maxW: 740, maxH: 820, angle: -2 }, cap: 24, pad: 16 });
  } else if (n === 2) {
    items.push({ idx: 0, place: { cx: 296, cy: 1092, maxW: 440, maxH: 720, angle: -4.5 }, cap: 19, pad: 12 });
    items.push({ idx: 1, place: { cx: 786, cy: 1074, maxW: 440, maxH: 720, angle: 4 }, cap: 19, pad: 12 });
  } else if (n === 3) {
    items.push({ idx: 1, place: { cx: 262, cy: 908, maxW: 430, maxH: 560, angle: -6 }, cap: 18, pad: 11 });
    items.push({ idx: 2, place: { cx: 820, cy: 886, maxW: 430, maxH: 560, angle: 5.5 }, cap: 18, pad: 11 });
    items.push({ idx: 0, place: { cx: 540, cy: 1172, maxW: 580, maxH: 748, angle: -1.2 }, cap: 21, pad: 13 });
  } else if (n === 4) {
    const ps: CardPlacement[] = [
      { cx: 300, cy: 858, maxW: 430, maxH: 452, angle: -3.4 },
      { cx: 780, cy: 872, maxW: 430, maxH: 452, angle: 3.2 },
      { cx: 300, cy: 1384, maxW: 430, maxH: 452, angle: 2.8 },
      { cx: 780, cy: 1398, maxW: 430, maxH: 452, angle: -2.8 },
    ];
    [0, 1, 3, 2].forEach((idx) => items.push({ idx, place: ps[idx], cap: 17, pad: 11 }));
  } else if (n === 5) {
    const ps: CardPlacement[] = [
      { cx: 205, cy: 824, maxW: 300, maxH: 420, angle: -4 },
      { cx: 540, cy: 842, maxW: 300, maxH: 432, angle: 1.8 },
      { cx: 875, cy: 824, maxW: 300, maxH: 420, angle: 4.2 },
      { cx: 332, cy: 1352, maxW: 390, maxH: 470, angle: -2.8 },
      { cx: 750, cy: 1364, maxW: 390, maxH: 470, angle: 2.6 },
    ];
    [0, 2, 1, 3, 4].forEach((idx) => items.push({ idx, place: ps[idx], cap: 15, pad: 10 }));
  } else if (n === 6) {
    const ps: CardPlacement[] = [
      { cx: 195, cy: 820, maxW: 298, maxH: 420, angle: -4 },
      { cx: 540, cy: 836, maxW: 304, maxH: 430, angle: 1.8 },
      { cx: 885, cy: 820, maxW: 298, maxH: 420, angle: 4.2 },
      { cx: 195, cy: 1344, maxW: 298, maxH: 442, angle: 3.4 },
      { cx: 540, cy: 1364, maxW: 304, maxH: 450, angle: -1.8 },
      { cx: 885, cy: 1344, maxW: 298, maxH: 442, angle: -3.6 },
    ];
    [0, 2, 1, 3, 5, 4].forEach((idx) => items.push({ idx, place: ps[idx], cap: 14, pad: 9 }));
  } else {
    // Arbitrary number of photos: lay the whole collection out as a grid
    // instead of dropping anything past the sixth image.
    const regionX = 96;
    const regionW = W - 192;
    const regionY = 760;
    const regionH = 800;
    const cols = Math.min(6, Math.ceil(Math.sqrt(n * 1.08)));
    const rows = Math.ceil(n / cols);
    const gap = rows > 2 || cols > 3 ? 12 : 18;
    const cellW = (regionW - gap * (cols - 1)) / cols;
    const cellH = (regionH - gap * (rows - 1)) / rows;
    const cap = Math.max(9, Math.min(14, Math.round(cellH * 0.085)));
    const pad = Math.max(5, Math.min(9, Math.round(Math.min(cellW, cellH) * 0.04)));
    for (let i = 0; i < n; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const cx = regionX + col * (cellW + gap) + cellW / 2;
      const cy = regionY + row * (cellH + gap) + cellH / 2;
      const angle = ((i * 7) % 5 - 2) * 0.8;
      items.push({
        idx: i,
        place: { cx, cy, maxW: cellW - 8, maxH: cellH - 8, angle },
        cap,
        pad,
      });
    }
  }
  const startBase = n > 6 ? 0.1 : 0.16;
  const startStep = n > 6 ? Math.min(0.022, 0.3 / n) : 0.055;
  const span = n > 6 ? 0.16 : 0.24;
  items.forEach((item, order) => {
    const img = imgs[item.idx];
    if (!img) return;
    const start = startBase + order * startStep;
    const enter = seg(p, start, start + span);
    drawAwardCard(env, img, item.place, enter, order, item.cap, item.pad);
  });

  // Note + count
  const fe = easeOutCubic(seg(p, 0.44, 0.62));
  drawHairline(ctx, 320, 1622, 760, 1622, 'rgba(37,99,235,0.28)', 1.2, 0.7 * fe);
  drawParagraph(ctx, tr(lang, 'scenes.awards.note'), 140, 1640, 800, {
    size: isZh ? 31 : 26,
    weight: 600,
    family: FONT.serif,
    color: C.amber,
    alpha: 0.92 * fe,
    align: 'center',
    lineHeight: isZh ? 44 : 38,
  });
  drawText(ctx, tr(lang, 'scenes.awards.count', { count: n }), W / 2, 1700, {
    size: 20,
    family: isZh ? FONT.serif : FONT.mono,
    weight: 500,
    color: C.muted,
    alpha: 0.78 * fe,
    align: 'center',
  });

  drawChrome(env);
}
