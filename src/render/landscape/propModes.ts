import { M, gradientFor, kicker, panel, pill, themeOf, wideBackdrop, wideBody, wideChrome, wideTitle } from './shared';
import { C, FONT, type SceneEnv, clamp01, easeOutCubic, easeOutQuint, seg } from '../core';
import { drawHeroNumber, drawText, fitSize } from '../draw';
import { drawPropList } from '../propRows';
import { tr } from '../../lib/i18n';
import { formatInt } from '../../lib/format';

export function drawPropModesWide(env: SceneEnv): void {
  const { ctx, p, data, lang, isZh } = env;
  const theme = themeOf(env);
  wideBackdrop(env);
  if (env.backdropOnly) return;
  wideChrome(env);
  kicker(env, tr(lang, 'scenes.propModes.label'));

  const titleEnd = wideTitle(env, tr(lang, 'scenes.propModes.title'), M, 190, 580, { base: isZh ? 62 : 52, max: 70 });
  const pct = data.totalQso > 0 ? Math.round((data.propModeQsoCount / data.totalQso) * 100) : 0;
  const bodyEnd = wideBody(
    env,
    tr(lang, 'scenes.propModes.body', { qso: formatInt(lang, data.propModeQsoCount), pct }),
    M,
    titleEnd + 22,
    560,
    { alpha: easeOutCubic(seg(p, 0.08, 0.26)) },
  );

  const heroStr = formatInt(lang, data.propModes.length);
  const heroSize = fitSize(ctx, heroStr, 300, 140, FONT.display, 800, 78);
  const heroY = bodyEnd + 24;
  const he = easeOutQuint(seg(p, 0.12, 0.36));
  ctx.save();
  ctx.globalAlpha *= clamp01(he);
  ctx.translate(0, (1 - he) * 20);
  drawHeroNumber(ctx, heroStr, M - 4, heroY, heroSize, {
    fill: gradientFor(ctx, theme, heroY, heroY + heroSize + 2),
  });
  ctx.restore();
  const labelY = heroY + heroSize + 14;
  drawText(ctx, tr(lang, 'scenes.propModes.heroLabel'), M + 2, labelY, {
    size: isZh ? 24 : 20,
    family: isZh ? FONT.serif : FONT.sans,
    weight: 600,
    color: C.muted,
    alpha: 0.9 * easeOutCubic(seg(p, 0.22, 0.4)),
  });
  const pillA = easeOutCubic(seg(p, 0.28, 0.46));
  if (pillA > 0) {
    pill(
      ctx,
      tr(lang, 'scenes.propModes.pillCoverage', {
        pct,
        qso: formatInt(lang, data.propModeQsoCount),
        total: formatInt(lang, data.totalQso),
      }),
      M,
      labelY + 42,
      theme,
      { alpha: pillA },
    );
  }

  // Right panel: propagation bars.
  const px = 700;
  const py = 156;
  const pw = 1124;
  const ph = 792;
  const pa = easeOutCubic(seg(p, 0.06, 0.28));
  panel(ctx, px, py, pw, ph, { alpha: pa, radius: 28 });
  drawPropList(env, {
    x: px + 40,
    y: py + 36,
    w: pw - 80,
    h: ph - 120,
    alpha: pa,
    reveal: seg(p, 0.14, 0.78),
    maxRowH: 118,
    tokenW: isZh ? 210 : 190,
  });
  const noteA = easeOutCubic(seg(p, 0.42, 0.6));
  if (noteA > 0) {
    ctx.save();
    ctx.globalAlpha *= noteA * clamp01(pa);
    const msk = data.propModeUnsetMsk144 > 0;
    const noteText = msk
      ? tr(lang, 'scenes.propModes.noteMsk144', { count: formatInt(lang, data.propModeUnsetMsk144) })
      : tr(lang, 'scenes.propModes.note');
    drawText(ctx, noteText, px + pw - 40, py + ph - 40, {
      size: fitSize(ctx, noteText, pw - 80, isZh ? 18 : 14, isZh ? FONT.serif : FONT.mono, 500, 11),
      family: isZh ? FONT.serif : FONT.mono,
      weight: 500,
      color: C.muted,
      alpha: 0.82,
      align: 'right',
    });
    ctx.restore();
  }
}
