import { M, barRow, countUp, gradientFor, kicker, panel, pill, themeOf, wideBackdrop, wideBody, wideChrome, wideTitle } from './shared';
import { C, FONT, type SceneEnv, clamp01, easeOutCubic, hexToRgba, seg } from '../core';
import { drawHeroNumber, drawText, fitSize, setFont } from '../draw';
import { tr } from '../../lib/i18n';
import { formatDate, formatInt } from '../../lib/format';
import { localizeCountry } from '../../lib/countries';
import { RARE_PREFIX_MAX_RANK } from '../../lib/rarePrefixes';

export function drawRarePrefixesWide(env: SceneEnv): void {
  const { ctx, p, data, lang, isZh } = env;
  const theme = themeOf(env);
  wideBackdrop(env);
  if (env.backdropOnly) return;
  wideChrome(env);
  kicker(env, tr(lang, 'scenes.rarePrefixes.label'));

  const list = data.rarePrefixes;
  const n = list.length;
  const he = easeOutCubic(seg(p, 0.04, 0.3));
  drawHeroNumber(ctx, formatInt(lang, countUp(n, p, 0.04, 0.3)), M - 6, 190, 176, {
    fill: gradientFor(ctx, theme, 194, 380),
  });
  setFont(ctx, 800, 176, FONT.sans);
  const nw = ctx.measureText(formatInt(lang, n)).width;
  const unitLines = tr(lang, 'scenes.rarePrefixes.unit').split('\n');
  unitLines.forEach((line, i) => {
    drawText(ctx, line, M + nw + 22, 236 + i * 34, {
      size: isZh ? 22 : 20,
      family: FONT.sans,
      weight: 600,
      color: C.cream,
      alpha: (i === 0 ? 0.86 : 0.55) * he,
    });
  });

  const titleEnd = wideTitle(env, tr(lang, 'scenes.rarePrefixes.title'), M, 396, 730, {
    base: isZh ? 62 : 54,
    max: 70,
  });
  const bodyEnd = wideBody(
    env,
    tr(lang, 'scenes.rarePrefixes.body', {
      count: formatInt(lang, n),
      qso: formatInt(lang, data.rarePrefixQsoCount),
    }),
    M,
    titleEnd + 20,
    710,
    { alpha: easeOutCubic(seg(p, 0.14, 0.34)) },
  );
  void bodyEnd;
  const qa = easeOutCubic(seg(p, 0.36, 0.5));
  ctx.save();
  ctx.globalAlpha *= clamp01(qa);
  pill(ctx, tr(lang, 'scenes.rarePrefixes.qsoCount', { count: formatInt(lang, data.rarePrefixQsoCount) }), M, 850, theme);
  ctx.restore();

  // Right panel: rarest prefixes with rarity bars.
  const px = 884;
  const py = 168;
  const pw = 940;
  const ph = 784;
  const pa = easeOutCubic(seg(p, 0.06, 0.3));
  panel(ctx, px, py, pw, ph, { alpha: pa });
  ctx.save();
  ctx.globalAlpha *= clamp01(pa);
  drawText(ctx, tr(lang, 'scenes.rarePrefixes.topList'), px + 44, py + 40, {
    size: 19,
    family: FONT.sans,
    weight: 600,
    color: C.muted,
  });
  const rows = list.slice(0, 6);
  if (list.length > rows.length) {
    drawText(ctx, tr(lang, 'scenes.rarePrefixes.more', { count: formatInt(lang, list.length - rows.length) }), px + pw - 44, py + 40, {
      size: 16,
      family: FONT.mono,
      weight: 600,
      color: C.muted,
      align: 'right',
    });
  }
  const rowTop = py + 104;
  const rowH = rows.length > 4 ? (ph - 140) / rows.length : 108;
  const prefixX = px + 112;
  const barX = px + 148;
  const barW = pw - 148 - 150;
  rows.forEach((r, i) => {
    const a = easeOutCubic(seg(p, 0.16 + i * 0.045, 0.32 + i * 0.045));
    const y = rowTop + i * rowH;
    ctx.save();
    ctx.globalAlpha *= clamp01(a);
    ctx.translate((1 - a) * 20, 0);
    drawText(ctx, `#${String(r.rank).padStart(2, '0')}`, px + 44, y + 8, {
      size: 16,
      family: FONT.mono,
      weight: 700,
      color: i === 0 ? theme.accent : C.dim,
    });
    drawText(ctx, r.prefix, prefixX, y - 2, {
      size: 28,
      family: FONT.mono,
      weight: 700,
      color: C.cream,
    });
    setFont(ctx, 700, 28, FONT.mono);
    const prefixW = ctx.measureText(r.prefix).width;
    const nameX = prefixX + prefixW + 14;
    const name = localizeCountry(r.entityEn, lang) ?? r.entityEn;
    const nameSize = Math.min(isZh ? 20 : 17, fitSize(ctx, name, Math.max(120, px + pw - 44 - nameX - 110), isZh ? 20 : 17, FONT.sans, 600, 13));
    drawText(ctx, name, nameX, y + 1, {
      size: nameSize,
      family: FONT.sans,
      weight: 600,
      color: C.cream,
      alpha: 0.86,
    });
    // Full worked callsigns sit beside the entity name, with the date at the far right.
    const callsText = r.calls.join(' · ');
    const callsMax = Math.max(80, px + pw - 44 - nameX - 84);
    const callsSize = Math.min(isZh ? 19 : 18, fitSize(ctx, callsText, callsMax, isZh ? 19 : 18, FONT.mono, 700, 11));
    drawText(ctx, callsText, nameX, y + 28, {
      size: callsSize,
      family: FONT.mono,
      weight: 700,
      color: C.cream,
      alpha: 0.9,
    });
    drawText(ctx, formatDate(r.qsoDate, lang, 'monthDay'), px + pw - 44, y + 34, {
      size: 13,
      family: FONT.mono,
      weight: 500,
      color: C.muted,
      alpha: 0.78,
      align: 'right',
    });
    drawText(ctx, tr(lang, 'scenes.rarePrefixes.times', { count: formatInt(lang, r.count) }), px + pw - 44, y + 4, {
      size: 22,
      family: FONT.sans,
      weight: 700,
      color: i === 0 ? theme.accent : C.cream,
      align: 'right',
    });
    const frac = Math.max(0.06, (RARE_PREFIX_MAX_RANK - r.rank + 1) / RARE_PREFIX_MAX_RANK);
    barRow(ctx, barX, y + 60, barW, frac, i === 0 ? theme.accent : hexToRgba(theme.accent, 0.5), 'rgba(15,23,42,0.06)', 6);
    ctx.restore();
  });
  ctx.restore();
}
