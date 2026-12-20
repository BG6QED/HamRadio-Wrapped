import { M, countUp, drawEyebrow } from './shared';
import { C, FONT, type SceneEnv, clamp01, easeOutCubic, hexToRgba, seg } from '../core';
import { amberGradient, drawBackdrop, drawChrome, drawHairline, drawHeading, drawHeroNumber, drawParagraph, drawPill, drawText, fillRoundRect, fitSize, setFont, spacedText } from '../draw';
import { tr } from '../../lib/i18n';
import { formatDate, formatInt } from '../../lib/format';
import { localizeCountry } from '../../lib/countries';
import { RARE_PREFIX_MAX_RANK } from '../../lib/rarePrefixes';

/* ------------------------------------------------------------------ */
/* 19 · Rare prefixes (DXCC rarity ranking)                            */
/* ------------------------------------------------------------------ */

export function drawRarePrefixes(env: SceneEnv): void {
  const { ctx, W, H, p, data, lang, isZh } = env;
  drawBackdrop(env, { seed: 67, beaconX: W * 0.82, beaconY: H * 0.17, rings: false, grid: false });
  if (env.backdropOnly) return;
  drawEyebrow(env);

  drawHeading(env, tr(lang, 'scenes.rarePrefixes.title'), M, 200, W - M * 2, {
    baseSize: isZh ? 86 : 68,
    weight: 800,
    family: isZh ? FONT.serif : FONT.display,
    lineHeightRatio: isZh ? 1.24 : 1.1,
  });

  const list = data.rarePrefixes;
  const n = list.length;
  const he = easeOutCubic(seg(p, 0.04, 0.28));
  drawHeroNumber(ctx, formatInt(lang, countUp(n, p, 0.06, 0.32)), M - 4, 462, 212, {
    fill: amberGradient(ctx, 470, 680),
  });
  setFont(ctx, 800, 212, FONT.display);
  const numW = ctx.measureText(formatInt(lang, n)).width;
  drawParagraph(ctx, tr(lang, 'scenes.rarePrefixes.unit'), M + numW + 26, 502, 470, {
    size: isZh ? 34 : 28,
    weight: 600,
    family: FONT.serif,
    color: C.cream,
    alpha: 0.92 * he,
    lineHeight: isZh ? 54 : 40,
    maxLines: 2,
  });

  drawParagraph(
    ctx,
    tr(lang, 'scenes.rarePrefixes.body', {
      count: formatInt(lang, n),
      qso: formatInt(lang, data.rarePrefixQsoCount),
    }),
    M,
    704,
    900,
    {
      size: isZh ? 33 : 27,
      weight: 500,
      family: FONT.serif,
      color: C.cream,
      alpha: 0.88 * easeOutCubic(seg(p, 0.16, 0.34)),
      lineHeight: isZh ? 51 : 42,
      maxLines: 3,
    },
  );

  const listIn = easeOutCubic(seg(p, 0.22, 0.36));
  drawHairline(ctx, M, 846, W - M, 846, C.line, 1.2, 0.75 * listIn);
  spacedText(ctx, isZh ? tr(lang, 'scenes.rarePrefixes.topList') : tr(lang, 'scenes.rarePrefixes.topList').toUpperCase(), M, 868, {
    size: 18,
    tracking: 3,
    color: C.muted,
    alpha: 0.85 * listIn,
    family: FONT.mono,
    weight: 600,
  });
  const rows = list.slice(0, 5);
  if (list.length > rows.length) {
    drawText(ctx, tr(lang, 'scenes.rarePrefixes.more', { count: formatInt(lang, list.length - rows.length) }), W - M, 868, {
      size: 16,
      family: FONT.mono,
      weight: 600,
      color: C.muted,
      alpha: 0.8 * listIn,
      align: 'right',
    });
  }

  const rowTop = 924;
  const rowH = rows.length > 4 ? Math.min(96, 540 / rows.length) : 104;
  const barX = M + 78;
  const barW = W - M - barX;
  rows.forEach((r, i) => {
    const a = easeOutCubic(seg(p, 0.26 + i * 0.045, 0.42 + i * 0.045));
    const y = rowTop + i * rowH;
    ctx.save();
    ctx.globalAlpha *= clamp01(a);
    ctx.translate((1 - a) * 20, 0);

    drawText(ctx, `#${String(r.rank).padStart(2, '0')}`, M, y + 5, {
      size: 16,
      family: FONT.mono,
      weight: 700,
      color: C.amber,
      alpha: 0.9,
    });
    drawText(ctx, r.prefix, barX, y - 4, {
      size: 34,
      family: FONT.mono,
      weight: 700,
      color: C.cream,
    });
    setFont(ctx, 700, 34, FONT.mono);
    const pw = ctx.measureText(r.prefix).width;
    const name = localizeCountry(r.entityEn, lang) ?? r.entityEn;
    const nameSize = Math.min(24, fitSize(ctx, name, Math.max(120, W - M - (barX + pw + 18) - 90), 24, FONT.sans, 600, 15));
    drawText(ctx, name, barX + pw + 18, y + 3, {
      size: nameSize,
      family: FONT.sans,
      weight: 600,
      color: C.cream,
      alpha: 0.86,
    });
    // Full worked callsigns sit in the free space beside the entity name.
    setFont(ctx, 600, nameSize, FONT.sans);
    const nameW = ctx.measureText(name).width;
    const callX = barX + pw + 18 + nameW + 16;
    const callMax = W - M - callX - 74;
    const callText = r.calls.join(' · ');
    const dateText = formatDate(r.qsoDate, lang, 'monthDay');
    if (callMax > 60) {
      const callSize = Math.min(isZh ? 23 : 22, fitSize(ctx, callText, callMax, isZh ? 23 : 22, FONT.mono, 700, 11));
      drawText(ctx, callText, callX, y + 5, {
        size: callSize,
        family: FONT.mono,
        weight: 700,
        color: C.cream,
        alpha: 0.9,
      });
      drawText(ctx, dateText, barX, y + 42, {
        size: 15,
        family: FONT.mono,
        weight: 500,
        color: C.muted,
        alpha: 0.82,
      });
    } else {
      const callSize = Math.min(18, fitSize(ctx, callText, W - M - barX - 10, 18, FONT.mono, 700, 11));
      drawText(ctx, callText, barX, y + 38, {
        size: callSize,
        family: FONT.mono,
        weight: 700,
        color: C.cream,
        alpha: 0.9,
      });
    }
    drawText(ctx, tr(lang, 'scenes.rarePrefixes.times', { count: formatInt(lang, r.count) }), W - M, y + 2, {
      size: 24,
      family: FONT.sans,
      weight: 700,
      color: i === 0 ? C.amber : C.cream,
      align: 'right',
    });

    // Rarity bar: rank 1 is the rarest and fills the widest track.
    const trackY = y + Math.min(76, rowH - 20);
    const frac = Math.max(0.06, (RARE_PREFIX_MAX_RANK - r.rank + 1) / RARE_PREFIX_MAX_RANK);
    fillRoundRect(ctx, barX, trackY, barW, 6, 3, 'rgba(15,23,42,0.06)');
    fillRoundRect(ctx, barX, trackY, Math.max(6, barW * frac), 6, 3, hexToRgba(C.amber, i === 0 ? 0.92 : 0.42));
    ctx.restore();
  });

  const fe = easeOutCubic(seg(p, 0.44, 0.62));
  drawHairline(ctx, M, 1520, W - M, 1520, C.line, 1.2, 0.75 * fe);
  drawPill(ctx, tr(lang, 'scenes.rarePrefixes.qsoCount', { count: formatInt(lang, data.rarePrefixQsoCount) }), M, 1540, {
    size: 19,
    bg: 'rgba(37,99,235,0.10)',
    border: 'rgba(37,99,235,0.30)',
    color: C.amber,
    dotColor: C.amber,
    alpha: fe,
  });

  drawChrome(env);
}
