import { M, TAU, barRow, clipText, countUp, gradientFor, kicker, panel, themeOf, wideBackdrop, wideBody, wideChrome, wideTitle } from './shared';
import { C, FONT, type SceneEnv, clamp01, easeOutCubic, hexToRgba, seg } from '../core';
import { drawHeroNumber, drawParagraph, drawText, setFont } from '../draw';
import { tr } from '../../lib/i18n';
import { formatInt, formatMonthShort } from '../../lib/format';
import { localizePlace } from '../../lib/countries';

/* ------------------------------------------------------------------ */
/* 03 · Steady friends                                                 */
/* ------------------------------------------------------------------ */

export function drawSteadyFriendsWide(env: SceneEnv): void {
  const { ctx, p, data, lang, isZh } = env;
  const theme = themeOf(env);
  wideBackdrop(env);
  if (env.backdropOnly) return;
  wideChrome(env);
  kicker(env, tr(lang, 'scenes.steadyFriends.label'));

  const call = data.steadyCompanions[0];
  const profile = call ? data.relation.contacts.get(call) : undefined;
  if (!call || !profile) return;
  const months = profile.monthsActive.length;
  const me = easeOutCubic(seg(p, 0.04, 0.3));
  const numText = formatInt(lang, countUp(months, p, 0.04, 0.3));
  drawHeroNumber(ctx, numText, M - 6, 190, 190, { fill: gradientFor(ctx, theme, 194, 380) });
  setFont(ctx, 800, 190, FONT.sans);
  const nw = ctx.measureText(formatInt(lang, months)).width;
  const unitLines = tr(lang, 'scenes.steadyFriends.unit').split('\n');
  unitLines.forEach((line, i) => {
    drawText(ctx, line, M + nw + 22, 236 + i * 34, {
      size: 22,
      family: FONT.sans,
      weight: 600,
      color: C.cream,
      alpha: (i === 0 ? 0.86 : 0.55) * me,
    });
  });

  const titleEnd = wideTitle(env, tr(lang, 'scenes.steadyFriends.title'), M, 400, 730, { base: isZh ? 66 : 58, max: 74 });
  const be = easeOutCubic(seg(p, 0.14, 0.34));
  const bodyEnd = wideBody(
    env,
    tr(lang, 'scenes.steadyFriends.body', { call, months: formatInt(lang, months) }),
    M,
    titleEnd + 20,
    705,
    { alpha: be },
  );
  // Complete list of friends who stayed at least 6 months (max 10, then an ellipsis).
  const listIn = easeOutCubic(seg(p, 0.26, 0.44));
  const shownCalls = data.steadyCompanions.slice(0, 10);
  const callsLine = shownCalls.join(' · ') + (data.steadyCompanions.length > 10 ? ' …' : '');
  drawText(ctx, tr(lang, 'scenes.steadyFriends.companionsLabel'), M, bodyEnd + 30, {
    size: 18,
    family: FONT.mono,
    weight: 600,
    color: C.muted,
    alpha: 0.85 * listIn,
  });
  drawParagraph(ctx, callsLine, M, bodyEnd + 66, 705, {
    size: isZh ? 23 : 19,
    weight: 600,
    family: FONT.mono,
    color: C.cream,
    alpha: 0.86 * listIn,
    lineHeight: isZh ? 36 : 32,
    maxLines: 4,
  });

  // Right panel: 12-month activity ring + companion list.
  const px = 884;
  const py = 168;
  const pw = 940;
  const ph = 784;
  const pa = easeOutCubic(seg(p, 0.06, 0.3));
  panel(ctx, px, py, pw, ph, { alpha: pa });
  ctx.save();
  ctx.globalAlpha *= clamp01(pa);

  setFont(ctx, 700, 34, FONT.mono);
  drawText(ctx, call, px + 46, py + 38, { size: 34, family: FONT.mono, weight: 700, color: C.cream });
  const callW = ctx.measureText(call).width;
  const country = localizePlace(profile.country, call, lang);
  if (country) {
    drawText(ctx, `· ${country}`, px + 54 + callW, py + 48, { size: 20, family: FONT.sans, weight: 500, color: C.muted });
  }
  drawText(ctx, tr(lang, 'scenes.steadyFriends.monthCount', { count: months }), px + pw - 46, py + 44, {
    size: 22,
    family: FONT.sans,
    weight: 700,
    color: theme.accent,
    align: 'right',
  });

  const cols = 12;
  const gridX = px + 52;
  const gridW = pw - 104;
  const cellW = gridW / cols;
  const cy = py + 224;
  // connecting baseline
  ctx.save();
  ctx.strokeStyle = 'rgba(15,23,42,0.08)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(gridX + cellW / 2, cy);
  ctx.lineTo(gridX + gridW - cellW / 2, cy);
  ctx.stroke();
  ctx.restore();
  for (let m = 0; m < cols; m++) {
    const active = profile.monthsActive.includes(m);
    const a = easeOutCubic(seg(p, 0.1 + m * 0.022, 0.24 + m * 0.022));
    const cx = gridX + cellW * m + cellW / 2;
    const r = active ? 24 : 17;
    ctx.save();
    ctx.globalAlpha *= clamp01(a);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TAU);
    ctx.fillStyle = active ? theme.accent : hexToRgba(theme.tintA, 0.35);
    ctx.fill();
    if (active) {
      ctx.strokeStyle = hexToRgba('#FFFFFF', 0.75);
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
    drawText(ctx, formatMonthShort(lang, m), cx, cy + 42, {
      size: 13,
      family: FONT.sans,
      weight: 500,
      color: active ? C.cream : C.dim,
      alpha: (active ? 0.8 : 0.55) * a,
      align: 'center',
    });
  }

  // Other steady friends list.
  const others = data.steadyCompanions.slice(1, 6);
  const listTop = py + 336;
  if (others.length) {
    ctx.save();
    ctx.strokeStyle = 'rgba(15,23,42,0.07)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px + 46, listTop - 26);
    ctx.lineTo(px + pw - 46, listTop - 26);
    ctx.stroke();
    ctx.restore();
  }
  const maxMonths = Math.max(6, ...others.map((c) => data.relation.contacts.get(c)?.monthsActive.length || 0));
  others.forEach((c, i) => {
    const pf = data.relation.contacts.get(c);
    if (!pf) return;
    const a = easeOutCubic(seg(p, 0.28 + i * 0.05, 0.44 + i * 0.05));
    const y = listTop + i * 72;
    ctx.save();
    ctx.globalAlpha *= clamp01(a);
    drawText(ctx, c, px + 46, y, { size: 24, family: FONT.mono, weight: 700, color: C.cream });
    const cn = localizePlace(pf.country, c, lang);
    if (cn) {
      drawText(ctx, clipText(ctx, cn, 170), px + 46, y + 30, { size: 15, family: FONT.sans, weight: 500, color: C.muted });
    }
    barRow(ctx, px + 360, y + 16, 360, pf.monthsActive.length / maxMonths, hexToRgba(theme.accent, 0.6), 'rgba(15,23,42,0.06)', 9);
    drawText(ctx, tr(lang, 'scenes.steadyFriends.monthCount', { count: pf.monthsActive.length }), px + pw - 46, y + 4, {
      size: 20,
      family: FONT.sans,
      weight: 700,
      color: C.cream,
      align: 'right',
    });
    ctx.restore();
  });
  ctx.restore();
}
