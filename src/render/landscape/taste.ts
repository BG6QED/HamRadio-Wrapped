import { M, gradientFor, kicker, panel, pill, themeOf, wideBackdrop, wideBody, wideChrome, wideTitle } from './shared';
import { C, FONT, type SceneEnv, clamp01, easeOutCubic, seg } from '../core';
import { drawHeroNumber, drawText, fillRoundRect, fitSize } from '../draw';
import { drawTasteMatrix, tasteCopy } from '../tasteMatrix';
import { percentNumber } from '../../lib/format';
import { tr } from '../../lib/i18n';

export function drawTasteWide(env: SceneEnv): void {
  const { ctx, p, data, lang, isZh } = env;
  const theme = themeOf(env);
  wideBackdrop(env);
  if (env.backdropOnly) return;
  wideChrome(env);
  kicker(env, tr(lang, 'scenes.taste.label'));

  const titleEnd = wideTitle(env, tr(lang, 'scenes.taste.title'), M, 190, 560, { base: isZh ? 62 : 52, max: 70 });
  const bodyEnd = wideBody(env, tr(lang, 'scenes.taste.body'), M, titleEnd + 22, 530, {
    alpha: easeOutCubic(seg(p, 0.08, 0.26)),
  });

  const copy = tasteCopy(env);
  const de = easeOutCubic(seg(p, 0.12, 0.32));
  const labelY = bodyEnd + 20;
  ctx.save();
  ctx.globalAlpha *= clamp01(de);
  fillRoundRect(ctx, M, labelY, 34, 5, 2.5, '#F97316');
  drawText(ctx, tr(lang, 'scenes.taste.traitLabel'), M, labelY + 14, {
    size: isZh ? 20 : 16,
    family: isZh ? FONT.serif : FONT.mono,
    weight: 600,
    color: C.muted,
    alpha: 0.95,
  });
  ctx.restore();

  const nameY = labelY + 42;
  const nameSize = fitSize(ctx, copy.name, 570, 92, isZh ? FONT.serif : FONT.display, 800, 44);
  ctx.save();
  ctx.globalAlpha *= clamp01(de);
  drawHeroNumber(ctx, copy.name, M - 4, nameY, nameSize, {
    fill: gradientFor(ctx, theme, nameY, nameY + nameSize + 2),
    family: isZh ? FONT.serif : FONT.display,
    weight: 800,
  });
  ctx.restore();
  const subY = nameY + nameSize + 14;
  const subEnd = wideBody(env, copy.sub, M, subY, 530, { alpha: easeOutCubic(seg(p, 0.2, 0.36)) });

  const m = data.bandMode;
  const pillA = easeOutCubic(seg(p, 0.26, 0.44));
  if (pillA > 0 && m.topBand && m.topMode) {
    pill(
      ctx,
      tr(lang, 'scenes.taste.shares', {
        band: m.topBand,
        bandPct: percentNumber(m.topBandShare, 1),
        mode: m.topMode,
        modePct: percentNumber(m.topModeShare, 1),
      }),
      M,
      subEnd + 12,
      theme,
      { alpha: pillA },
    );
  }

  // Right panel: band x mode heat table.
  const px = 700;
  const py = 156;
  const pw = 1124;
  const ph = 792;
  const pa = easeOutCubic(seg(p, 0.06, 0.28));
  panel(ctx, px, py, pw, ph, { alpha: pa, radius: 28 });
  drawTasteMatrix(env, {
    x: px + 48,
    y: py + 48,
    w: pw - 96,
    h: 664,
    alpha: pa,
    reveal: seg(p, 0.14, 0.74),
    labelW: 150,
    headerH: 68,
    rowGap: 10,
    colGap: 12,
    maxRowH: 104,
    theme,
  });

  const noteA = easeOutCubic(seg(p, 0.4, 0.58));
  if (noteA > 0) {
    ctx.save();
    ctx.globalAlpha *= noteA * clamp01(pa);
    drawText(ctx, tr(lang, 'scenes.taste.matrixNote'), px + 48, py + ph - 44, {
      size: isZh ? 19 : 15,
      family: isZh ? FONT.serif : FONT.mono,
      weight: 500,
      color: C.muted,
      alpha: 0.88,
    });
    if (m.topBand && m.topMode) {
      drawText(ctx, tr(lang, 'scenes.taste.topPair', { band: m.topBand, mode: m.topMode }), px + pw - 48, py + ph - 44, {
        size: isZh ? 19 : 15,
        family: isZh ? FONT.serif : FONT.mono,
        weight: 500,
        color: C.muted,
        alpha: 0.88,
        align: 'right',
      });
    }
    ctx.restore();
  }
}
