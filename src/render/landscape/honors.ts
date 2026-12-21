import { M, barRow, countUp, gradientFor, kicker, panel, themeOf, wideBackdrop, wideBody, wideChrome, wideTitle } from './shared';
import { C, FONT, type SceneEnv, clamp01, easeOutCubic, hexToRgba, seg } from '../core';
import { drawHairline, drawHeroNumber, drawText, fitSize, setFont } from '../draw';
import { tr } from '../../lib/i18n';
import { formatInt } from '../../lib/format';
import { awardRowsOf } from '../../lib/honors';

export function drawHonorsWide(env: SceneEnv): void {
  const { ctx, p, data, lang, isZh } = env;
  const theme = themeOf(env);
  wideBackdrop(env);
  if (env.backdropOnly) return;
  wideChrome(env);
  kicker(env, tr(lang, 'scenes.honors.label'));

  const h = data.honors;
  const c = h.confirmations;
  const bp = h.bandPoints;
  const zones = h.zones;
  const hasConf = c.hasData;
  const heroTarget = hasConf ? c.confirmedDxcc : bp.worked;
  const heroStr = formatInt(lang, heroTarget);
  const heroSize = Math.min(176, fitSize(ctx, heroStr, 520, 176, FONT.sans, 800, 110));
  const he = easeOutCubic(seg(p, 0.04, 0.3));
  drawHeroNumber(ctx, formatInt(lang, countUp(heroTarget, p, 0.04, 0.3)), M - 6, 190, heroSize, {
    fill: gradientFor(ctx, theme, 194, 380),
  });
  setFont(ctx, 800, heroSize, FONT.sans);
  const nw = ctx.measureText(heroStr).width;
  const unitLines = tr(lang, hasConf ? 'scenes.honors.unitConfirmedDxcc' : 'scenes.honors.unitBandPoints').split('\n');
  unitLines.forEach((line, i) => {
    drawText(ctx, line, M + nw + 22, 236 + i * 34, {
      size: isZh ? 22 : 20,
      family: FONT.sans,
      weight: 600,
      color: C.cream,
      alpha: (i === 0 ? 0.86 : 0.55) * he,
    });
  });

  const titleEnd = wideTitle(env, tr(lang, 'scenes.honors.title'), M, 396, 730, {
    base: isZh ? 62 : 54,
    max: 70,
  });
  const body = hasConf
    ? tr(lang, 'scenes.honors.bodyWithConf', {
        total: formatInt(lang, c.totalQso),
        confirmed: formatInt(lang, c.confirmedQso),
        lotw: formatInt(lang, c.lotwQso),
        confirmedDxcc: formatInt(lang, c.confirmedDxcc),
      })
    : tr(lang, 'scenes.honors.bodyNoConf');
  let cursorY = wideBody(env, body, M, titleEnd + 18, 710, {
    alpha: easeOutCubic(seg(p, 0.14, 0.34)),
  });

  const lines: string[] = [];
  lines.push(
    `${formatInt(lang, bp.worked)} ${tr(lang, 'scenes.honors.bandPointsLabel')}  ·  ${formatInt(lang, bp.modeWorked)} ${tr(lang, 'scenes.honors.modePointsLabel')}`,
  );
  const cqPart = `${tr(lang, 'scenes.honors.cqZonesLabel')} ${zones.cqZones.length ? `${formatInt(lang, zones.cqZones.length)}/40` : '—'}`;
  const ituPart = `${tr(lang, 'scenes.honors.ituZonesLabel')} ${zones.ituZones.length ? `${formatInt(lang, zones.ituZones.length)}/90` : '—'}`;
  lines.push(`${cqPart}  ·  ${ituPart}`);
  // Portable / POTA activations live on the `onTheRoad` card only.
  if (hasConf) {
    lines.push(
      tr(lang, 'scenes.honors.confirmLine', {
        total: formatInt(lang, c.totalQso),
        confirmed: formatInt(lang, c.confirmedQso),
        lotw: formatInt(lang, c.lotwQso),
        card: formatInt(lang, c.cardQso),
        eqsl: formatInt(lang, c.eqslQso),
      }),
    );
  }
  cursorY += 18;
  lines.slice(0, 4).forEach((line, i) => {
    const a = easeOutCubic(seg(p, 0.24 + i * 0.04, 0.4 + i * 0.04));
    if (cursorY > 900) return;
    const size = isZh ? 21 : 18;
    const fitted = Math.min(size, fitSize(ctx, line, 700, size, FONT.sans, 500, 13));
    drawText(ctx, line, M, cursorY, {
      size: fitted,
      family: FONT.sans,
      weight: 500,
      color: i === 0 ? C.cream : C.muted,
      alpha: (i === 0 ? 0.88 : 0.8) * a,
    });
    cursorY += 38;
  });

  // Right panel: award progress list.
  const px = 884;
  const py = 168;
  const pw = 940;
  const ph = 784;
  const pa = easeOutCubic(seg(p, 0.06, 0.3));
  panel(ctx, px, py, pw, ph, { alpha: pa });
  ctx.save();
  ctx.globalAlpha *= clamp01(pa);
  drawText(ctx, tr(lang, 'scenes.honors.awardsTitle'), px + 44, py + 40, {
    size: 19,
    family: FONT.sans,
    weight: 600,
    color: C.muted,
  });
  drawText(ctx, tr(lang, 'scenes.honors.awardDisclaimer'), px + pw - 44, py + 42, {
    size: 15,
    family: FONT.sans,
    weight: 500,
    color: C.muted,
    alpha: 0.72,
    align: 'right',
  });

  const rows = awardRowsOf(h.awards);
  const rowTop = py + 98;
  const rowH = rows.length > 5 ? 98 : rows.length === 5 ? 108 : 116;
  rows.forEach((row, i) => {
    const a = easeOutCubic(seg(p, 0.16 + i * 0.04, 0.32 + i * 0.04));
    const barP = easeOutCubic(seg(p, 0.22 + i * 0.04, 0.5 + i * 0.04));
    const y = rowTop + i * rowH;
    const frac = row.target > 0 ? Math.min(1, row.worked / row.target) : 0;
    ctx.save();
    ctx.globalAlpha *= clamp01(a);
    ctx.translate((1 - a) * 20, 0);
    const label = tr(lang, row.labelKey);
    const labelSize = Math.min(27, fitSize(ctx, label, pw - 310, 27, FONT.sans, 700, 17));
    drawText(ctx, label, px + 44, y, {
      size: labelSize,
      family: FONT.sans,
      weight: 700,
      color: C.cream,
    });
    const valText = `${formatInt(lang, row.worked)}/${formatInt(lang, row.target)}`;
    drawText(ctx, valText, px + pw - 44, y + 1, {
      size: 24,
      family: FONT.sans,
      weight: 800,
      color: i === 0 ? theme.accent : C.cream,
      align: 'right',
    });
    const barY = y + 42;
    barRow(ctx, px + 44, barY, pw - 88, frac * barP, i === 0 ? theme.accent : hexToRgba(theme.accent2, 0.7), 'rgba(15,23,42,0.06)', 8);
    const parts: string[] = [];
    if (row.band && row.band !== 'vhf' && row.band !== 'sat') parts.push(row.band);
    if (row.thisYear !== undefined) {
      parts.push(tr(lang, 'scenes.honors.awardThisYear', { count: formatInt(lang, row.thisYear) }));
    }
    if (row.achieved > 0) {
      parts.push(
        tr(lang, 'scenes.honors.awardNext', {
          achieved: formatInt(lang, row.achieved),
          next: formatInt(lang, row.target),
        }),
      );
    }
    if (row.key === 'pota') {
      parts.push(
        tr(lang, 'scenes.honors.awardPotaSub', {
          worked: formatInt(lang, row.worked),
          activated: formatInt(lang, row.activated || 0),
        }),
      );
    } else if (hasConf) {
      parts.push(
        tr(lang, 'scenes.honors.awardConfirmed', {
          confirmed: formatInt(lang, row.confirmed),
          lotw: formatInt(lang, row.lotw),
        }),
      );
    }
    const sub = parts.join(' · ');
    if (sub) {
      drawText(ctx, sub, px + 44, barY + 16, {
        size: Math.min(16, fitSize(ctx, sub, pw - 88, 16, FONT.sans, 500, 11)),
        family: FONT.sans,
        weight: 500,
        color: C.muted,
        alpha: 0.9,
      });
    }
    if (i < rows.length - 1) {
      drawHairline(ctx, px + 44, y + rowH - 10, px + pw - 44, y + rowH - 10, 'rgba(15,23,42,0.07)', 1, 0.8);
    }
    ctx.restore();
  });
  ctx.restore();
}
