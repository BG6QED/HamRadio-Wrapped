import { M, TAU, gradientFor, kicker, panel, pill, themeOf, wideBackdrop, wideBody, wideChrome, wideTitle } from './shared';
import { C, FONT, type SceneEnv, clamp01, easeOutCubic, hexToRgba, seg } from '../core';
import { drawHeroNumber, drawPill, drawText, measureTracked, setFont } from '../draw';
import { tr } from '../../lib/i18n';
import { formatDate, formatInt } from '../../lib/format';
import { localizePlace } from '../../lib/countries';

/* ------------------------------------------------------------------ */
/* 13 · Special moment                                                 */
/* ------------------------------------------------------------------ */

export function drawMomentWide(env: SceneEnv): void {
  const { ctx, p, data, lang, isZh } = env;
  const theme = themeOf(env);
  wideBackdrop(env);
  if (env.backdropOnly) return;
  wideChrome(env);
  kicker(env, tr(lang, 'scenes.moment.label'));

  const m = data.specialMoment;
  if (!m) return;
  const titleEnd = wideTitle(env, tr(lang, `scenes.moment.${m.kind}.title`), M, 190, 740, { base: isZh ? 60 : 52, max: 68 });
  const dateLong = formatDate(m.date, lang, 'long');
  const country = localizePlace(m.country, m.call, lang);
  const bodyEnd = wideBody(
    env,
    tr(lang, `scenes.moment.${m.kind}.body`, {
      date: dateLong,
      count: formatInt(lang, m.qsoCount),
      call: m.call,
    }),
    M,
    titleEnd + 22,
    710,
    { alpha: easeOutCubic(seg(p, 0.12, 0.32)) },
  );
  const noteA = easeOutCubic(seg(p, 0.28, 0.44));
  wideBody(
    env,
    tr(lang, `scenes.moment.${m.kind}.note`, {
      call: m.call,
      countryPart: country ? tr(lang, 'scenes.moment.countryPart', { country }) : '',
    }),
    M,
    bodyEnd + 28,
    700,
    { alpha: noteA, color: theme.accent, size: isZh ? 23 : 20 },
  );
  // call pill
  ctx.save();
  ctx.globalAlpha *= clamp01(noteA);
  pill(ctx, `${m.call}${country ? ` · ${country}` : ''}`, M, 862, theme);
  ctx.restore();

  // Right panel: calendar card with big day.
  const px = 884;
  const py = 168;
  const pw = 940;
  const ph = 784;
  const pa = easeOutCubic(seg(p, 0.06, 0.3));
  panel(ctx, px, py, pw, ph, { alpha: pa });
  ctx.save();
  ctx.globalAlpha *= clamp01(pa);

  const [yy, , dd] = m.date.split('-').map(Number);
  const monthLabel = formatDate(m.date, lang, 'month');
  const cx = px + pw / 2;
  // Decorative rings
  ctx.save();
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(cx, py + 380, 200 + i * 58, 0, TAU);
    ctx.strokeStyle = hexToRgba(theme.accent, 0.12 - i * 0.03);
    ctx.lineWidth = i === 0 ? 1.5 : 1;
    ctx.stroke();
  }
  ctx.restore();

  drawText(ctx, `${yy}`, cx, py + 46, { size: 22, family: FONT.mono, weight: 600, color: C.muted, align: 'center', tracking: 2 });
  drawText(ctx, monthLabel.toUpperCase(), cx, py + 82, {
    size: 26,
    family: FONT.sans,
    weight: 700,
    color: theme.accent,
    align: 'center',
    tracking: isZh ? 4 : 2.5,
  });
  const de = easeOutCubic(seg(p, 0.08, 0.34));
  const dayText = String(dd).padStart(2, '0');
  ctx.save();
  ctx.globalAlpha *= clamp01(de);
  ctx.translate(0, (1 - de) * 26);
  drawHeroNumber(ctx, dayText, cx, py + 142, 300, { fill: gradientFor(ctx, theme, py + 142, py + 442), align: 'center' });
  ctx.restore();

  // count badge
  const be = easeOutCubic(seg(p, 0.26, 0.42));
  ctx.save();
  ctx.globalAlpha *= clamp01(be);
  const badge = `${formatInt(lang, m.qsoCount)}  ${tr(lang, 'scenes.moment.timesAt')}`;
  const bw = measureTracked(ctx, badge, 22, 0.8, 700, FONT.sans) + 58;
  drawPill(ctx, badge, cx, py + ph - 126, {
    size: 22,
    height: 54,
    paddingX: 26,
    bg: hexToRgba(theme.accent, 0.12),
    border: hexToRgba(theme.accent, 0.34),
    color: theme.accent,
    dotColor: theme.accent,
    align: 'center',
    family: FONT.sans,
    weight: 700,
  });
  void bw;
  const callTxt = m.call;
  const tailTxt = country ? ` · ${country}` : '';
  setFont(ctx, 700, 23, FONT.mono);
  const callW = ctx.measureText(callTxt).width;
  setFont(ctx, 500, 20, FONT.sans);
  const tailW = ctx.measureText(tailTxt).width;
  const lineStart = cx - (callW + tailW) / 2;
  drawText(ctx, callTxt, lineStart, py + ph - 54, {
    size: 23,
    family: FONT.mono,
    weight: 700,
    color: theme.accent,
  });
  if (tailTxt) {
    drawText(ctx, tailTxt, lineStart + callW, py + ph - 54, {
      size: 20,
      family: FONT.sans,
      weight: 500,
      color: C.muted,
    });
  }
  ctx.restore();
  ctx.restore();
}
