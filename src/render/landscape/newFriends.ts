import { M, TAU, clipText, countUp, drawWorldPanel, gradientFor, kicker, panel, themeOf, wideBackdrop, wideBody, wideChrome, wideTitle } from './shared';
import { C, FONT, type SceneEnv, clamp01, easeOutCubic, hexToRgba, seg } from '../core';
import { drawHeroNumber, drawParagraph, drawText, roundRectPath, setFont } from '../draw';
import { tr } from '../../lib/i18n';
import { formatDate, formatDistance, formatInt } from '../../lib/format';
import { localizePlace } from '../../lib/countries';

/* ------------------------------------------------------------------ */
/* 05 · New friends                                                    */
/* ------------------------------------------------------------------ */

export function drawNewFriendsWide(env: SceneEnv): void {
  const { ctx, p, data, lang, isZh } = env;
  const theme = themeOf(env);
  wideBackdrop(env);
  if (env.backdropOnly) return;
  wideChrome(env);
  kicker(env, tr(lang, 'scenes.newFriends.label'));

  const n = data.newFriends.length;
  const ne = easeOutCubic(seg(p, 0.04, 0.3));
  const numText = formatInt(lang, countUp(n, p, 0.04, 0.3));
  drawHeroNumber(ctx, numText, M - 6, 190, 176, { fill: gradientFor(ctx, theme, 194, 380) });
  setFont(ctx, 800, 176, FONT.sans);
  const nw = ctx.measureText(formatInt(lang, n)).width;
  const unitLines = tr(lang, 'scenes.newFriends.unit').split('\n');
  unitLines.forEach((line, i) => {
    drawText(ctx, line, M + nw + 22, 236 + i * 34, {
      size: 22,
      family: FONT.sans,
      weight: 600,
      color: C.cream,
      alpha: (i === 0 ? 0.86 : 0.55) * ne,
    });
  });

  const titleEnd = wideTitle(env, tr(lang, 'scenes.newFriends.title'), M, 394, 730, { base: isZh ? 62 : 54, max: 70 });
  wideBody(env, tr(lang, 'scenes.newFriends.body', { count: formatInt(lang, n) }), M, titleEnd + 18, 710, {
    alpha: easeOutCubic(seg(p, 0.14, 0.34)),
  });

  const h = data.newFriendHighlight;
  if (h) {
    const fa = easeOutCubic(seg(p, 0.24, 0.44));
    const fx = M;
    const fy = 700;
    const fw = 716;
    const fh = 204;
    panel(ctx, fx, fy, fw, fh, { alpha: fa, radius: 28, fill: 'rgba(255,255,255,0.74)' });
    ctx.save();
    ctx.globalAlpha *= clamp01(fa);
    drawText(ctx, h.call, fx + 34, fy + 30, { size: 38, family: FONT.mono, weight: 700, color: C.cream });
    const cn = localizePlace(h.country, h.call, lang);
    if (cn) {
      drawText(ctx, cn, fx + 34, fy + 80, { size: 22, family: FONT.sans, weight: 600, color: C.muted });
    }
    drawText(ctx, formatDate(h.qsoDate, lang, 'long'), fx + fw - 34, fy + 36, {
      size: 20,
      family: FONT.sans,
      weight: 500,
      color: C.muted,
      align: 'right',
    });
    if (h.distanceKm) {
      drawText(ctx, formatDistance(h.distanceKm, lang), fx + fw - 34, fy + 74, {
        size: 30,
        family: FONT.sans,
        weight: 800,
        color: theme.accent,
        align: 'right',
      });
    }
    const sentence =
      cn && h.distanceKm
        ? tr(lang, 'scenes.newFriends.farthest', { country: cn, call: h.call, date: formatDate(h.qsoDate, lang, 'monthDay') })
        : tr(lang, 'scenes.newFriends.noFarthest', {
            call: h.call,
            country: cn || tr(lang, 'common.unknownPlace'),
            date: formatDate(h.qsoDate, lang, 'monthDay'),
          });
    drawParagraph(ctx, sentence, fx + 34, fy + 128, fw - 68, {
      size: isZh ? 20 : 18,
      family: FONT.sans,
      weight: 500,
      color: C.cream,
      alpha: 0.62,
      lineHeight: isZh ? 30 : 26,
      maxLines: 2,
    });
    ctx.restore();
  }

  const px = 884;
  const py = 168;
  const pw = 940;
  const ph = 784;
  const pa = easeOutCubic(seg(p, 0.06, 0.3));
  panel(ctx, px, py, pw, ph, { alpha: pa });
  const mapA = easeOutCubic(seg(p, 0.12, 0.38));
  const mapH = 400;
  ctx.save();
  ctx.beginPath();
  roundRectPath(ctx, px + 26, py + 26, pw - 52, mapH, 24);
  ctx.clip();
  const { project } = drawWorldPanel(env, px + 26, py + 26, pw - 52, mapH, theme, pa * mapA);
  // dots
  const pts = data.newFriendPoints.slice(0, 60);
  pts.forEach((pt, i) => {
    const a = easeOutCubic(seg(p, 0.24 + i * 0.006, 0.4 + i * 0.006));
    const xy = project([pt.lon, pt.lat]);
    if (!xy) return;
    ctx.save();
    ctx.globalAlpha *= clamp01(pa * a);
    ctx.beginPath();
    ctx.arc(xy[0], xy[1], 6.4, 0, TAU);
    ctx.fillStyle = i === 0 ? theme.accent2 : theme.accent;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(xy[0], xy[1], 10 + 3.5 * Math.sin(p * Math.PI * 6 + i), 0, TAU);
    ctx.strokeStyle = hexToRgba(i === 0 ? theme.accent2 : theme.accent, 0.32);
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  });
  ctx.restore();

  // list of new calls below the map
  const listTop = py + 456;
  ctx.save();
  ctx.globalAlpha *= clamp01(pa);
  drawText(ctx, tr(lang, 'scenes.newFriends.archive'), px + 46, listTop, {
    size: 17,
    family: FONT.sans,
    weight: 600,
    color: C.muted,
  });
  const calls = data.newFriends.slice(0, 6);
  calls.forEach((call, i) => {
    const a = easeOutCubic(seg(p, 0.34 + i * 0.04, 0.48 + i * 0.04));
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = px + 46 + col * 440;
    const y = listTop + 44 + row * 74;
    const pf = data.relation.contacts.get(call);
    ctx.save();
    ctx.globalAlpha *= clamp01(a);
    drawText(ctx, call, x, y, { size: 24, family: FONT.mono, weight: 700, color: C.cream });
    const cn = pf ? localizePlace(pf.country, call, lang) : undefined;
    if (cn) {
      drawText(ctx, clipText(ctx, cn, 170), x + 180, y + 8, { size: 16, family: FONT.sans, weight: 500, color: C.muted });
    }
    if (pf) {
      drawText(ctx, formatDate(pf.firstDate, lang, 'monthDay'), x + 400, y + 8, {
        size: 16,
        family: FONT.sans,
        weight: 500,
        color: C.dim,
        align: 'right',
      });
    }
    ctx.restore();
  });
  ctx.restore();
}
