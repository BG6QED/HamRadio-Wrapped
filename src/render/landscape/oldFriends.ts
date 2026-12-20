import { M, barRow, clipText, countUp, gradientFor, kicker, panel, themeOf, wideBackdrop, wideBody, wideChrome, wideTitle } from './shared';
import { C, FONT, type SceneEnv, clamp01, easeOutCubic, hexToRgba, seg } from '../core';
import { drawHeroNumber, drawParagraph, drawText, setFont } from '../draw';
import { tr } from '../../lib/i18n';
import { formatDate, formatInt } from '../../lib/format';
import { localizeCountry } from '../../lib/countries';

/* ------------------------------------------------------------------ */
/* 02 · Old friends                                                    */
/* ------------------------------------------------------------------ */

export function drawOldFriendsWide(env: SceneEnv): void {
  const { ctx, p, data, lang, isZh } = env;
  const theme = themeOf(env);
  wideBackdrop(env);
  if (env.backdropOnly) return;
  wideChrome(env);
  kicker(env, tr(lang, 'scenes.oldFriends.label'));

  const n = data.oldFriends.length;
  const top = data.topFriend;
  const ne = easeOutCubic(seg(p, 0.04, 0.3));
  const numText = formatInt(lang, countUp(n, p, 0.04, 0.3));
  drawHeroNumber(ctx, numText, M - 6, 196, 176, { fill: gradientFor(ctx, theme, 200, 380) });
  setFont(ctx, 800, 176, FONT.sans);
  const nw = ctx.measureText(formatInt(lang, n)).width;
  const unitLines = tr(lang, 'scenes.oldFriends.unit').split('\n');
  unitLines.forEach((line, i) => {
    drawText(ctx, line, M + nw + 22, 236 + i * 34, {
      size: 22,
      family: FONT.sans,
      weight: 600,
      color: C.cream,
      alpha: (i === 0 ? 0.86 : 0.55) * ne,
    });
  });

  const titleEnd = wideTitle(env, tr(lang, 'scenes.oldFriends.title'), M, 400, 730, { base: isZh ? 66 : 58, max: 74 });
  const be = easeOutCubic(seg(p, 0.14, 0.34));
  wideBody(env, tr(lang, 'scenes.oldFriends.body', { count: formatInt(lang, n) }), M, titleEnd + 20, 710, { alpha: be });

  // Focus friend card.
  if (top) {
    const fa = easeOutCubic(seg(p, 0.24, 0.44));
    const fx = M;
    const fy = 736;
    const fw = 716;
    const fh = 188;
    panel(ctx, fx, fy, fw, fh, { alpha: fa, radius: 28, fill: 'rgba(255,255,255,0.74)' });
    ctx.save();
    ctx.globalAlpha *= clamp01(fa);
    ctx.translate(0, (1 - fa) * 18);
    const call = top.call;
    setFont(ctx, 700, 38, FONT.mono);
    drawText(ctx, call, fx + 34, fy + 30, { size: 38, family: FONT.mono, weight: 700, color: C.cream });
    const callW = ctx.measureText(call).width;
    const country = localizeCountry(top.country, lang);
    if (country) {
      drawText(ctx, `· ${country}`, fx + 42 + callW, fy + 42, {
        size: 20,
        family: FONT.sans,
        weight: 500,
        color: C.muted,
      });
    }
    drawText(ctx, tr(lang, 'scenes.oldFriends.times', { count: formatInt(lang, top.totalCount) }), fx + fw - 34, fy + 28, {
      size: 38,
      family: FONT.sans,
      weight: 800,
      color: theme.accent,
      align: 'right',
    });
    const detail =
      top.firstDate === top.lastDate
        ? tr(lang, 'scenes.oldFriends.focusSameDay', {
            date: formatDate(top.firstDate, lang, 'monthDay'),
            call,
            count: formatInt(lang, top.totalCount),
          })
        : tr(lang, 'scenes.oldFriends.focusRange', {
            call,
            count: formatInt(lang, top.totalCount),
            start: formatDate(top.firstDate, lang, 'monthDay'),
            end: formatDate(top.lastDate, lang, 'monthDay'),
          });
    drawParagraph(ctx, detail, fx + 34, fy + 92, fw - 68, {
      size: isZh ? 21 : 19,
      weight: 500,
      family: FONT.sans,
      color: C.cream,
      alpha: 0.62,
      lineHeight: isZh ? 32 : 28,
      maxLines: 2,
    });
    ctx.restore();
  }

  // Right: ranked list of old friends.
  const px = 884;
  const py = 168;
  const pw = 940;
  const ph = 784;
  const pa = easeOutCubic(seg(p, 0.06, 0.3));
  panel(ctx, px, py, pw, ph, { alpha: pa });
  ctx.save();
  ctx.globalAlpha *= clamp01(pa);
  drawText(ctx, isZh ? '今年相遇至少 3 次的朋友' : 'Friends met at least 3 times this year', px + 44, py + 40, {
    size: 19,
    family: FONT.sans,
    weight: 500,
    color: C.muted,
  });

  const rows = data.oldFriends
    .map((call) => ({ call, profile: data.relation.contacts.get(call) }))
    .filter((r): r is { call: string; profile: NonNullable<ReturnType<typeof data.relation.contacts.get>> } => Boolean(r.profile))
    .sort((a, b) => b.profile.totalCount - a.profile.totalCount)
    .slice(0, 7);
  const maxCount = Math.max(1, ...rows.map((r) => r.profile.totalCount));
  const rowTop = py + 96;
  const rowH = rows.length > 4 ? (ph - 140) / Math.max(rows.length, 1) : 92;
  rows.forEach((row, i) => {
    const a = easeOutCubic(seg(p, 0.12 + i * 0.045, 0.28 + i * 0.045));
    const y = rowTop + i * rowH;
    ctx.save();
    ctx.globalAlpha *= clamp01(a);
    ctx.translate((1 - a) * 18, 0);
    drawText(ctx, String(i + 1).padStart(2, '0'), px + 44, y + 10, {
      size: 16,
      family: FONT.mono,
      weight: 600,
      color: C.dim,
      alpha: 0.9,
    });
    drawText(ctx, row.call, px + 92, y + 2, {
      size: 27,
      family: FONT.mono,
      weight: 700,
      color: C.cream,
    });
    const country = localizeCountry(row.profile.country, lang);
    if (country) {
      drawText(ctx, clipText(ctx, country, 190), px + 92, y + 36, {
        size: 17,
        family: FONT.sans,
        weight: 500,
        color: C.muted,
      });
    }
    barRow(ctx, px + 430, y + 22, 280, row.profile.totalCount / maxCount, i === 0 ? theme.accent : hexToRgba(theme.accent, 0.55), 'rgba(15,23,42,0.06)', 10);
    drawText(ctx, tr(lang, 'scenes.oldFriends.times', { count: formatInt(lang, row.profile.totalCount) }), px + pw - 44, y + 8, {
      size: 26,
      family: FONT.sans,
      weight: 700,
      color: i === 0 ? theme.accent : C.cream,
      align: 'right',
    });
    ctx.restore();
    if (i < rows.length - 1) {
      ctx.save();
      ctx.strokeStyle = 'rgba(15,23,42,0.07)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px + 44, y + rowH - 12);
      ctx.lineTo(px + pw - 44, y + rowH - 12);
      ctx.stroke();
      ctx.restore();
    }
  });
  ctx.restore();
}
