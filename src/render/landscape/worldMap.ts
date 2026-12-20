import { M, countUp, gradientFor, kicker, panel, pill, themeOf, wideBackdrop, wideBody, wideChrome, wideTitle } from './shared';
import { C, FONT, type SceneEnv, clamp01, easeOutCubic, seg } from '../core';
import { drawHeroNumber, drawText } from '../draw';
import { drawWorkedGlobe } from '../globe';
import { tr } from '../../lib/i18n';
import { formatInt } from '../../lib/format';

export function drawWorldMapWide(env: SceneEnv): void {
  const { ctx, p, data, lang, isZh } = env;
  const theme = themeOf(env);
  wideBackdrop(env);
  if (env.backdropOnly) return;
  wideChrome(env);
  kicker(env, tr(lang, 'scenes.worldMap.label'));

  const titleEnd = wideTitle(env, tr(lang, 'scenes.worldMap.title'), M, 190, 620, { base: isZh ? 62 : 54, max: 70 });
  const bodyEnd = wideBody(env, tr(lang, 'scenes.worldMap.body', { count: data.mapPoints.length }), M, titleEnd + 24, 580, {
    alpha: easeOutCubic(seg(p, 0.1, 0.28)),
  });

  const heroSize = 160;
  const heroY = bodyEnd + 22;
  const de = easeOutCubic(seg(p, 0.14, 0.4));
  ctx.save();
  ctx.globalAlpha *= clamp01(de);
  const shown = countUp(data.mapPoints.length, p, 0.14, 0.4);
  drawHeroNumber(ctx, formatInt(lang, shown), M - 4, heroY, heroSize, {
    fill: gradientFor(ctx, theme, heroY, heroY + heroSize + 2),
  });
  ctx.restore();
  const labelY = heroY + heroSize + 16;
  drawText(ctx, tr(lang, 'scenes.worldMap.regions'), M + 2, labelY, {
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
      tr(lang, 'scenes.worldMap.legend', {
        count: data.mapPoints.length,
        arcs: Math.min(data.mapPoints.length, 36),
      }),
      M,
      labelY + 44,
      theme,
      { alpha: pillA },
    );
  }

  // Right panel: orthographic globe.
  const px = 760;
  const py = 156;
  const pw = 1064;
  const ph = 792;
  const pa = easeOutCubic(seg(p, 0.06, 0.28));
  panel(ctx, px, py, pw, ph, { alpha: pa, radius: 28 });
  const cx = px + pw / 2;
  const cy = py + ph / 2 - 20;
  drawWorkedGlobe(env, {
    cx,
    cy,
    R: 296,
    alpha: pa,
    litProgress: seg(p, 0.14, 0.46),
    arcProgress: seg(p, 0.2, 0.84),
    theme,
    youLabelSize: isZh ? 21 : 16,
  });
  const noteA = easeOutCubic(seg(p, 0.34, 0.52));
  if (noteA > 0) {
    ctx.save();
    ctx.globalAlpha *= noteA * clamp01(pa);
    drawText(ctx, tr(lang, 'scenes.worldMap.arcNote'), cx, py + ph - 48, {
      size: isZh ? 20 : 16,
      family: isZh ? FONT.serif : FONT.mono,
      weight: 500,
      color: C.muted,
      alpha: 0.92,
      align: 'center',
    });
    ctx.restore();
  }
}
