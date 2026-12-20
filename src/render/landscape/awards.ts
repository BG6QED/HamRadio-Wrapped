import { M, clipText, kicker, panel, themeOf, wideBackdrop, wideBody, wideChrome, wideTitle } from './shared';
import { C, FONT, type SceneEnv, clamp01, easeOutCubic, seg } from '../core';
import { drawText, fillRoundRect, roundRectPath } from '../draw';
import { tr } from '../../lib/i18n';
import { formatInt } from '../../lib/format';

/* ------------------------------------------------------------------ */
/* 14 · Awards                                                         */
/* ------------------------------------------------------------------ */

export function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: ImageBitmap,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
): void {
  if (!img.width || !img.height) return;
  const scale = Math.max(w / img.width, h / img.height);
  const sw = w / scale;
  const sh = h / scale;
  const sx = (img.width - sw) / 2;
  const sy = (img.height - sh) / 2;
  ctx.save();
  ctx.beginPath();
  roundRectPath(ctx, x, y, w, h, radius);
  ctx.clip();
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  ctx.restore();
}

export function drawAwardsWide(env: SceneEnv): void {
  const { ctx, p, data, lang, isZh } = env;
  const theme = themeOf(env);
  wideBackdrop(env);
  if (env.backdropOnly) return;
  wideChrome(env);
  kicker(env, tr(lang, 'scenes.awards.label'));

  const imgs = env.assets.awardImages;
  const titleEnd = wideTitle(env, tr(lang, 'scenes.awards.title'), M, 190, 740, { base: isZh ? 62 : 54, max: 70 });
  const bodyEnd = wideBody(env, tr(lang, 'scenes.awards.body'), M, titleEnd + 22, 710, {
    alpha: easeOutCubic(seg(p, 0.12, 0.32)),
  });
  const countA = easeOutCubic(seg(p, 0.24, 0.42));
  wideBody(env, tr(lang, 'scenes.awards.count', { count: formatInt(lang, imgs.length) }), M, bodyEnd + 26, 710, {
    alpha: countA,
    color: theme.accent,
    size: isZh ? 24 : 21,
  });
  wideBody(env, tr(lang, 'scenes.awards.note'), M, 830, 690, {
    alpha: easeOutCubic(seg(p, 0.34, 0.48)),
    size: isZh ? 22 : 19,
  });
  void data;

  // Right panel: award image cards.
  const px = 884;
  const py = 168;
  const pw = 940;
  const ph = 784;
  const pa = easeOutCubic(seg(p, 0.06, 0.3));
  panel(ctx, px, py, pw, ph, { alpha: pa });
  ctx.save();
  ctx.globalAlpha *= clamp01(pa);
  const shown = imgs;
  const n = shown.length;
  const innerX = px + 40;
  const innerY = py + 40;
  const innerW = pw - 80;
  const innerH = ph - 80;

  if (n === 1) {
    const cw = Math.min(520, innerW);
    const ch = Math.min(660, innerH);
    const cx = px + (pw - cw) / 2;
    const cy = py + (ph - ch) / 2;
    const a = easeOutCubic(seg(p, 0.12, 0.36));
    ctx.save();
    ctx.globalAlpha *= clamp01(a);
    ctx.shadowColor = 'rgba(15,23,42,0.18)';
    ctx.shadowBlur = 36;
    ctx.shadowOffsetY = 16;
    fillRoundRect(ctx, cx, cy, cw, ch, 24, '#FFFFFF');
    ctx.restore();
    drawImageCover(ctx, shown[0].bitmap, cx + 16, cy + 16, cw - 32, ch - 94, 16);
    drawText(ctx, clipText(ctx, shown[0].captionZh || shown[0].name, cw - 44), cx + 22, cy + ch - 58, {
      size: 19,
      family: FONT.sans,
      weight: 600,
      color: C.cream,
      alpha: a,
    });
  } else {
    const cols = n <= 2 ? 2 : n <= 6 ? 3 : Math.min(5, Math.ceil(Math.sqrt(n * 1.25)));
    const rows = Math.ceil(n / cols);
    const gapX = rows > 2 || cols > 3 ? 14 : 22;
    const gapY = rows > 2 ? 14 : 22;
    const cw = (innerW - gapX * (cols - 1)) / cols;
    const ch = (innerH - gapY * (rows - 1)) / rows;
    const showCaption = ch >= 96 && cw >= 120;
    const capH = showCaption ? (rows > 2 || cols > 3 ? 28 : 44) : 0;
    const capSize = rows > 2 || cols > 3 ? 12 : 15;
    const step = Math.min(0.04, 0.26 / n);
    shown.forEach((img, i) => {
      const a = easeOutCubic(seg(p, 0.08 + i * step, 0.24 + i * step));
      const col = i % cols;
      const row = Math.floor(i / cols);
      const cx = innerX + col * (cw + gapX);
      const cy = innerY + row * (ch + gapY);
      ctx.save();
      ctx.globalAlpha *= clamp01(a);
      ctx.translate(0, (1 - a) * 18);
      ctx.shadowColor = 'rgba(15,23,42,0.14)';
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 10;
      fillRoundRect(ctx, cx, cy, cw, ch, 20, '#FFFFFF');
      ctx.restore();
      const pad = cw < 170 ? 8 : 12;
      drawImageCover(ctx, img.bitmap, cx + pad, cy + pad, cw - pad * 2, ch - capH - pad * 2, 14);
      if (showCaption) {
        drawText(ctx, clipText(ctx, img.captionZh || img.name, cw - 36), cx + 18, cy + ch - capH + 4, {
          size: capSize,
          family: FONT.sans,
          weight: 600,
          color: C.cream,
          alpha: 0.88 * a,
        });
      }
    });
  }
  ctx.restore();
}
