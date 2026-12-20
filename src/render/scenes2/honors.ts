import { M, countUp, drawEyebrow } from './shared';
import { C, FONT, type SceneEnv, clamp01, easeOutCubic, hexToRgba, seg } from '../core';
import { amberGradient, drawBackdrop, drawChrome, drawHairline, drawHeading, drawHeroNumber, drawParagraph, drawText, fillRoundRect, fitSize, setFont, spacedText, strokeRoundRect } from '../draw';
import { tr } from '../../lib/i18n';
import { formatInt } from '../../lib/format';
import { awardRowsOf } from '../../lib/honors';

/* ------------------------------------------------------------------ */
/* 18 · Confirmations, awards & band-points                             */
/* ------------------------------------------------------------------ */

export function drawHonors(env: SceneEnv): void {
  const { ctx, W, H, p, data, lang, isZh } = env;
  const h = data.honors;
  const c = h.confirmations;
  const bp = h.bandPoints;
  const zones = h.zones;
  const act = h.activations;
  drawBackdrop(env, { seed: 161, beaconX: W * 0.82, beaconY: H * 0.16, warmAlpha: 0.14, coolAlpha: 0.05, rings: false, grid: false });
  if (env.backdropOnly) return;
  drawEyebrow(env);

  drawHeading(env, tr(lang, 'scenes.honors.title'), M, 200, W - M * 2, {
    baseSize: isZh ? 86 : 68,
    weight: 800,
    family: isZh ? FONT.serif : FONT.display,
    lineHeightRatio: isZh ? 1.24 : 1.1,
  });

  const hasConf = c.hasData;
  const heroTarget = hasConf ? c.confirmedDxcc : bp.worked;
  const heroStr = formatInt(lang, heroTarget);
  const heroSize = fitSize(ctx, heroStr, 560, 212, FONT.display, 800, 110);
  const he = easeOutCubic(seg(p, 0.04, 0.28));
  drawHeroNumber(ctx, formatInt(lang, countUp(heroTarget, p, 0.06, 0.32)), M - 4, 462, heroSize, {
    fill: amberGradient(ctx, 470, 680),
  });
  setFont(ctx, 800, heroSize, FONT.display);
  const numW = ctx.measureText(heroStr).width;
  drawParagraph(
    ctx,
    tr(lang, hasConf ? 'scenes.honors.unitConfirmedDxcc' : 'scenes.honors.unitBandPoints'),
    M + numW + 24,
    500,
    Math.max(220, W - M - (M + numW + 24)),
    {
      size: isZh ? 34 : 28,
      weight: 600,
      family: FONT.serif,
      color: C.cream,
      alpha: 0.92 * he,
      lineHeight: isZh ? 54 : 40,
      maxLines: 2,
    },
  );

  const body = hasConf
    ? tr(lang, 'scenes.honors.bodyWithConf', {
        total: formatInt(lang, c.totalQso),
        confirmed: formatInt(lang, c.confirmedQso),
        lotw: formatInt(lang, c.lotwQso),
        confirmedDxcc: formatInt(lang, c.confirmedDxcc),
      })
    : tr(lang, 'scenes.honors.bodyNoConf');
  drawParagraph(ctx, body, M, 686, 900, {
    size: isZh ? 30 : 25,
    weight: 500,
    family: FONT.serif,
    color: C.cream,
    alpha: 0.88 * easeOutCubic(seg(p, 0.14, 0.32)),
    lineHeight: isZh ? 46 : 38,
    maxLines: 2,
  });

  // ---- Three summary tiles: band-mode points, zones, portable/expedition ----
  const stripY = 798;
  const stripH = 148;
  const tileGap = 12;
  const tileW = (W - M * 2 - tileGap * 2) / 3;

  const drawTile = (i: number, title: string, drawInner: (x: number, y: number, w: number, h: number, alpha: number) => void) => {
    const a = easeOutCubic(seg(p, 0.18 + i * 0.04, 0.34 + i * 0.04));
    const x = M + i * (tileW + tileGap);
    ctx.save();
    ctx.globalAlpha *= clamp01(a);
    ctx.translate(0, (1 - a) * 14);
    fillRoundRect(ctx, x, stripY, tileW, stripH, 4, 'rgba(255,255,255,0.76)');
    strokeRoundRect(ctx, x, stripY, tileW, stripH, 4, 'rgba(15,23,42,0.08)', 1);
    fillRoundRect(ctx, x + 20, stripY + 22, 24, 3, 0, i === 0 ? C.amber : i === 1 ? '#0284c7' : '#d97706');
    drawText(ctx, title, x + 20, stripY + 36, {
      size: 17,
      family: FONT.sans,
      weight: 600,
      color: C.muted,
    });
    drawInner(x, stripY, tileW, stripH, a);
    ctx.restore();
  };

  drawTile(0, tr(lang, 'scenes.honors.bandPointsTitle'), (x, y, w) => {
    const text = `${formatInt(lang, bp.worked)} ${tr(lang, 'scenes.honors.bandPointsLabel')}`;
    const size = Math.min(30, fitSize(ctx, text, w - 40, 30, FONT.sans, 800, 18));
    drawText(ctx, text, x + 20, y + 70, { size, family: FONT.sans, weight: 800, color: C.cream });
    drawText(ctx, `${formatInt(lang, bp.modeWorked)} ${tr(lang, 'scenes.honors.modePointsLabel')}`, x + 20, y + 112, {
      size: 17,
      family: FONT.sans,
      weight: 500,
      color: C.muted,
    });
  });

  drawTile(1, tr(lang, 'scenes.honors.zonesTitle'), (x, y, w) => {
    const hasCq = zones.cqZones.length > 0;
    const hasItu = zones.ituZones.length > 0;
    const l1 = `${tr(lang, 'scenes.honors.cqZonesLabel')} ${hasCq ? `${formatInt(lang, zones.cqZones.length)}/40` : '—'}`;
    const l2 = `${tr(lang, 'scenes.honors.ituZonesLabel')} ${hasItu ? `${formatInt(lang, zones.ituZones.length)}/90` : '—'}`;
    const s1 = Math.min(25, fitSize(ctx, l1, w - 40, 25, FONT.sans, 700, 15));
    drawText(ctx, l1, x + 20, y + 70, { size: s1, family: FONT.sans, weight: 700, color: C.cream });
    const s2 = Math.min(25, fitSize(ctx, l2, w - 40, 25, FONT.sans, 700, 15));
    drawText(ctx, l2, x + 20, y + 106, { size: s2, family: FONT.sans, weight: 700, color: C.cream });
  });

  drawTile(2, tr(lang, 'scenes.honors.activationsTitle'), (x, y, w) => {
    const hasAct = act.activationCount > 0;
    const value = hasAct ? `${formatInt(lang, act.activationCount)} ${tr(lang, 'scenes.honors.activationsUnit')}` : '—';
    const size = Math.min(28, fitSize(ctx, value, w - 40, 28, FONT.sans, 800, 18));
    drawText(ctx, value, x + 20, y + 70, { size, family: FONT.sans, weight: 800, color: C.cream });
    const sub = hasAct
      ? `${formatInt(lang, act.activationGrids.length)} ${tr(lang, 'scenes.honors.activationGrids')}`
      : act.workedParks.length || act.activatedParks.length
        ? tr(lang, 'scenes.honors.parksSub', {
            worked: formatInt(lang, act.workedParks.length),
            activated: formatInt(lang, act.activatedParks.length),
          })
        : '—';
    drawText(ctx, sub, x + 20, y + 112, {
      size: 16,
      family: FONT.sans,
      weight: 500,
      color: C.muted,
    });
  });

  // ---- Award progress grid (fills the lower half; 1–6 cards) ----
  const rows = awardRowsOf(h.awards);
  const areaX = M;
  const areaY = 992;
  const areaW = W - M * 2;
  const areaH = 660;
  const n = rows.length;
  const cols = n <= 2 ? Math.max(1, n) : 2;
  const rowCount = Math.ceil(n / cols);
  const gap = 14;
  const cardW = (areaW - gap * (cols - 1)) / cols;
  const cardH = Math.min(340, (areaH - gap * (rowCount - 1)) / rowCount);
  const totalH = rowCount * cardH + gap * (rowCount - 1);
  const startY = areaY + Math.max(0, (areaH - totalH) / 2);

  drawHairline(ctx, M, 966, W - M, 966, C.line, 1.2, 0.7);
  spacedText(ctx, isZh ? tr(lang, 'scenes.honors.awardsTitle') : tr(lang, 'scenes.honors.awardsTitle').toUpperCase(), M, 930, {
    size: 18,
    tracking: 3,
    color: C.muted,
    alpha: 0.88,
    family: FONT.mono,
    weight: 600,
  });

  rows.forEach((row, i) => {
    const col = i % cols;
    const r = Math.floor(i / cols);
    const x = areaX + col * (cardW + gap);
    const y = startY + r * (cardH + gap);
    const a = easeOutCubic(seg(p, 0.24 + i * 0.035, 0.42 + i * 0.035));
    const barP = easeOutCubic(seg(p, 0.32 + i * 0.035, 0.58 + i * 0.035));
    const frac = row.target > 0 ? Math.min(1, row.worked / row.target) : 0;
    const pad = cardH > 280 ? 30 : 22;
    ctx.save();
    ctx.globalAlpha *= clamp01(a);
    ctx.translate(0, (1 - a) * 16);
    fillRoundRect(ctx, x, y, cardW, cardH, 4, 'rgba(255,255,255,0.84)');
    strokeRoundRect(ctx, x, y, cardW, cardH, 4, 'rgba(15,23,42,0.08)', 1);
    fillRoundRect(ctx, x + pad, y + pad, 30, 4, 0, i === 0 ? C.amber : '#0EA5E9');

    const label = tr(lang, row.labelKey);
    const labelSize = Math.min(cardH > 280 ? 28 : 22, fitSize(ctx, label, cardW - pad * 2, cardH > 280 ? 28 : 22, FONT.sans, 700, 15));
    drawText(ctx, label, x + pad, y + pad + (cardH > 280 ? 20 : 10), {
      size: labelSize,
      family: FONT.sans,
      weight: 700,
      color: C.cream,
    });

    const barH = 9;
    const barY = y + cardH - (cardH > 280 ? 102 : 72);
    const valStr = formatInt(lang, row.worked);
    const targetStr = `/${formatInt(lang, row.target)}`;
    const vSize = Math.min(cardH > 280 ? 76 : 58, fitSize(ctx, valStr, cardW - pad * 2 - 90, cardH > 280 ? 72 : 56, FONT.display, 800, 30));
    const valueY = barY - vSize - 14;
    drawText(ctx, valStr, x + pad, valueY, {
      size: vSize,
      family: FONT.display,
      weight: 800,
      color: C.cream,
    });
    setFont(ctx, 800, vSize, FONT.display);
    const vw = ctx.measureText(valStr).width;
    drawText(ctx, targetStr, x + pad + vw + 6, valueY + vSize * 0.48, {
      size: Math.max(18, vSize * 0.4),
      family: FONT.mono,
      weight: 600,
      color: C.muted,
    });

    fillRoundRect(ctx, x + pad, barY, cardW - pad * 2, barH, 4, 'rgba(15,23,42,0.07)');
    fillRoundRect(ctx, x + pad, barY, Math.max(8, (cardW - pad * 2) * frac * barP), barH, 4, i === 0 ? hexToRgba(C.amber, 0.95) : 'rgba(14,165,233,0.86)');

    let sub = '';
    if (row.key === 'pota') {
      sub = tr(lang, 'scenes.honors.awardPotaSub', {
        worked: formatInt(lang, row.worked),
        activated: formatInt(lang, row.activated || 0),
      });
    } else if (hasConf) {
      sub = tr(lang, 'scenes.honors.awardConfirmed', {
        confirmed: formatInt(lang, row.confirmed),
        lotw: formatInt(lang, row.lotw),
      });
    }
    if (sub) {
      drawText(ctx, sub, x + pad, barY + 20, {
        size: cardH > 280 ? 18 : 15,
        family: FONT.sans,
        weight: 500,
        color: C.muted,
      });
    }
    ctx.restore();
  });

  drawChrome(env);
}
