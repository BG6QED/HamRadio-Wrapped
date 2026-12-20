import { M, gradientFor, kicker, panel, pill, themeOf, wideBackdrop, wideBody, wideChrome, wideTitle } from './shared';
import { C, FONT, type SceneEnv, clamp01, easeOutCubic, easeOutQuint, seg } from '../core';
import { drawHeroNumber, drawParagraph, drawText, fitSize } from '../draw';
import { careerDeltaText, careerHighlightYear, drawCareerChart, drawCareerLegend } from '../careerChart';
import { tr } from '../../lib/i18n';
import { formatInt } from '../../lib/format';

export function drawCareerWide(env: SceneEnv): void {
  const { ctx, p, data, lang, isZh } = env;
  const career = data.career;
  const theme = themeOf(env);
  wideBackdrop(env);
  if (env.backdropOnly) return;
  wideChrome(env);
  kicker(env, tr(lang, 'scenes.career.label'));

  const titleEnd = wideTitle(env, tr(lang, 'scenes.career.title'), M, 190, 580, { base: isZh ? 62 : 52, max: 70 });
  const bodyEnd = wideBody(
    env,
    tr(lang, 'scenes.career.body', {
      first: career.firstYear ?? '—',
      last: career.lastYear ?? '—',
      years: career.spanYears,
      total: formatInt(lang, career.totalQso),
    }),
    M,
    titleEnd + 22,
    560,
    { alpha: easeOutCubic(seg(p, 0.08, 0.26)) },
  );

  let cursor = bodyEnd;
  const delta = careerDeltaText(env);
  if (delta) {
    const res = drawParagraph(ctx, delta, M, cursor + 14, 560, {
      size: isZh ? 21 : 17,
      family: isZh ? FONT.serif : FONT.sans,
      weight: 500,
      color: C.muted,
      alpha: 0.9 * easeOutCubic(seg(p, 0.14, 0.32)),
      lineHeight: isZh ? 34 : 27,
      maxLines: 3,
    });
    cursor = res.y;
  }

  const heroStr = formatInt(lang, career.totalQso);
  const heroSize = fitSize(ctx, heroStr, 540, 124, FONT.display, 800, 64);
  const heroY = cursor + 22;
  const he = easeOutQuint(seg(p, 0.16, 0.4));
  ctx.save();
  ctx.globalAlpha *= clamp01(he);
  ctx.translate(0, (1 - he) * 20);
  drawHeroNumber(ctx, heroStr, M - 4, heroY, heroSize, {
    fill: gradientFor(ctx, theme, heroY, heroY + heroSize + 2),
  });
  ctx.restore();
  const labelY = heroY + heroSize + 14;
  drawText(ctx, tr(lang, 'scenes.career.totalQso'), M + 2, labelY, {
    size: isZh ? 24 : 20,
    family: isZh ? FONT.serif : FONT.sans,
    weight: 600,
    color: C.muted,
    alpha: 0.9 * easeOutCubic(seg(p, 0.24, 0.42)),
  });
  const pillA = easeOutCubic(seg(p, 0.3, 0.48));
  if (pillA > 0) {
    pill(
      ctx,
      tr(lang, 'scenes.career.pill', {
        dxcc: formatInt(lang, career.totalDxcc),
        year: career.bestYear ? String(career.bestYear.year) : '—',
      }),
      M,
      labelY + 42,
      theme,
      { alpha: pillA },
    );
  }

  // Right panel: yearly bars + cumulative DXCC line.
  const px = 700;
  const py = 156;
  const pw = 1124;
  const ph = 792;
  const pa = easeOutCubic(seg(p, 0.06, 0.28));
  panel(ctx, px, py, pw, ph, { alpha: pa, radius: 28 });
  drawCareerLegend(env, { x: px + 44, y: py + 36, alpha: pa, theme, size: isZh ? 19 : 15 });
  drawCareerChart(env, {
    x: px + 26,
    y: py + 82,
    w: pw - 52,
    h: ph - 114,
    alpha: pa,
    barProgress: seg(p, 0.12, 0.56),
    lineProgress: seg(p, 0.28, 0.7),
    theme,
    highlightYear: careerHighlightYear(env),
  });
}
