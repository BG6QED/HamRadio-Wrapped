import { TAU, barRow, clipText, panel, themeOf, wideBackdrop } from './shared';
import { C, FONT, type SceneEnv, clamp01, easeOutCubic, hexToRgba, seg } from '../core';
import { drawText, fillRoundRect, fitSize, measureTracked, setFont, spacedText } from '../draw';
import { tr } from '../../lib/i18n';
import { SITE_HOST } from '../../lib/site';
import { drawSiteQr } from '../qr';
import { heatColor } from './heatmap';
import { localizeCountry } from '../../lib/countries';
import { distanceParts, formatDate, formatInt, formatMonthShort, formatPercent, formatPeriod } from '../../lib/format';

/* ------------------------------------------------------------------ */
/* 15 · Summary / share card                                            */
/* A ham's year card: achievements first, then evidence.                */
/* Portrait and landscape share one editorial language — light paper,   */
/* dark ink, a single indigo accent, hairline rules, mono for codes.    */
/* ------------------------------------------------------------------ */

type Box = { x: number; y: number; w: number; h: number };

export function drawSummaryDashboard(env: SceneEnv): void {
  const { ctx, p, data, lang, isZh } = env;
  const CW = env.W;
  const CH = env.H;
  const tall = CH > CW * 1.2;
  const theme = themeOf(env);
  wideBackdrop(env);
  if (env.backdropOnly) return;

  const M = tall ? 56 : 96;
  const aw = CW - M * 2;
  const acc = theme.accent;
  const teal = '#0891B2';
  const ink = C.cream;
  const muted = C.muted;
  const dim = C.dim;
  const callsign = data.operator || data.stationCall || 'HAM';
  const yearText = data.window.kind === 'year' && data.window.year ? String(data.window.year) : formatPeriod(data.window, lang);
  const ease = (a: number, b: number) => easeOutCubic(seg(p, a, b));

  const conf = data.honors.confirmations;
  const hasConf = conf.hasData && conf.totalQso > 0;
  const rate = hasConf ? conf.confirmedQso / conf.totalQso : 0;

  const card = (b: Box, a: number) =>
    panel(ctx, b.x, b.y, b.w, b.h, { alpha: a, radius: 3, fill: 'rgba(255,255,255,0.88)', border: 'rgba(15,23,42,0.10)' });

  const heading = (x: number, y: number, text: string, size: number, a: number) => {
    ctx.save();
    ctx.globalAlpha *= clamp01(a);
    const dot = size * 0.4;
    fillRoundRect(ctx, x, y + size * 0.36, dot, dot, dot, acc);
    drawText(ctx, text, x + dot + size * 0.42, y, { size, family: FONT.sans, weight: 700, color: muted });
    ctx.restore();
  };

  /* ---------------------------------------------------------------- */
  /* Layout boxes — portrait stacks, landscape runs a 4-row grid       */
  /* ---------------------------------------------------------------- */
  // Hero and the trust strip share one card; a hairline splits them.
  const heroH = tall ? 310 : 146;
  const heroBox: Box = tall ? { x: M, y: 150, w: aw, h: heroH + 100 } : { x: M, y: 104, w: 688, h: heroH + 72 };
  const trustBox: Box = tall ? { x: M, y: 150 + heroH, w: aw, h: 100 } : { x: M, y: 104 + heroH, w: 688, h: 72 };
  const mixBox: Box = tall ? { x: M, y: 572, w: aw, h: 268 } : { x: 798, y: 104, w: 1026, h: 218 };
  const objBox: Box = tall ? { x: M, y: 852, w: aw, h: 266 } : { x: M, y: 334, w: 592, h: 206 };
  const hiBox: Box = tall ? { x: M, y: 1130, w: aw, h: 224 } : { x: 702, y: 334, w: 1122, h: 206 };
  const halfW = (aw - 14) / 2;
  const trendBox: Box = tall ? { x: M, y: 1366, w: halfW, h: 252 } : { x: M, y: 550, w: halfW, h: 170 };
  const hourBox: Box = tall ? { x: M + halfW + 14, y: 1366, w: halfW, h: 252 } : { x: M + halfW + 14, y: 550, w: halfW, h: 170 };
  const heatBox: Box = tall ? { x: M, y: 1630, w: aw, h: 222 } : { x: M, y: 730, w: aw, h: 288 };

  /* ---------------------------------------------------------------- */
  /* Masthead                                                          */
  /* ---------------------------------------------------------------- */
  const hIn = ease(0, 0.12);
  // The headline already shows the callsign; only bring in @stationCall when
  // the headline displays a different OPERATOR name, so the call is not lost.
  const callLine = data.stationCall && callsign !== data.stationCall ? `@${data.stationCall} · ` : '';
  const subhead = `${callLine}${yearText} ${tr(lang, 'scenes.outro.reportLabel')}`;
  ctx.save();
  ctx.globalAlpha *= clamp01(hIn);
  if (tall) {
    drawText(ctx, callsign, M, 28, { size: 68, family: FONT.sans, weight: 800, color: ink, tracking: -1.6 });
    drawText(ctx, subhead, M, 102, {
      size: 24,
      family: FONT.mono,
      weight: 700,
      color: acc,
      tracking: 0.8,
    });
  } else {
    drawText(ctx, callsign, M, 16, { size: 48, family: FONT.sans, weight: 800, color: ink, tracking: -1.1 });
    const cw = ctx.measureText(callsign).width;
    drawText(ctx, subhead, M + cw + 22, 40, {
      size: 18,
      family: FONT.mono,
      weight: 700,
      color: acc,
      tracking: 0.8,
    });
  }
  ctx.restore();

  if (!env.hideQr) {
    const qrSize = tall ? 104 : 70;
    drawSiteQr(ctx, CW - M - qrSize, tall ? 38 : 14, qrSize, hIn);
  }

  /* ---------------------------------------------------------------- */
  /* HERO — the one number that defines the year: DXCC entities.       */
  /* Right side holds the confirmation ring, the trust signal.         */
  /* ---------------------------------------------------------------- */
  const hA = ease(0.02, 0.16);
  card(heroBox, hA);

  const heroPadX = tall ? 34 : 26;
  const hx = heroBox.x + heroPadX;
  const kick = tall ? 17 : 12;

  // Confirmation-cluster geometry is resolved up front so the DXCC caption
  // can be fitted to the space between the number and the divider rule.
  const rR = tall ? 78 : 47;
  const rThick = tall ? 16 : 11;
  const rOuter = rR + rThick / 2;
  const rcx = heroBox.x + heroBox.w - heroPadX - rOuter;
  const confW = tall ? 188 : 146;
  const confRow = tall ? 66 : 34;
  const confValSize = tall ? 34 : 22;
  const confLabelSize = tall ? 17 : 12.5;
  const confCX = rcx - rOuter - (tall ? 32 : 24);
  const confX = confCX - confW;
  const confRuleX = confX - (tall ? 34 : 26);

  ctx.save();
  ctx.globalAlpha *= clamp01(hA);

  fillRoundRect(ctx, hx, heroBox.y + (tall ? 54 : 15), kick * 0.55, kick * 0.55, kick, acc);
  drawText(ctx, tr(lang, 'scenes.summary.kicker'), hx + kick * 0.55 + 10, heroBox.y + (tall ? 47 : 10), {
    size: kick,
    family: FONT.sans,
    weight: 700,
    color: acc,
    tracking: 0.6,
  });

  const dxccStr = formatInt(lang, data.dxccCount);
  const numSize = tall ? 150 : 100;
  const numY = heroBox.y + (tall ? 100 : 30);
  const nA = ease(0.04, 0.2);
  let numW = 0;
  ctx.save();
  ctx.globalAlpha *= clamp01(nA);
  ctx.translate(0, (1 - nA) * 10);
  drawText(ctx, dxccStr, hx - 4, numY, {
    size: numSize,
    family: FONT.display,
    weight: 800,
    color: acc,
    tracking: -numSize * 0.03,
  });
  numW = ctx.measureText(dxccStr).width - Math.max(0, dxccStr.length - 1) * numSize * 0.03;
  ctx.restore();

  // Unit and confirmed line sit beside the lower half of the hero number.
  const unitSize = tall ? 32 : 22;
  const dxccSubSize = tall ? 19 : 13.5;
  const unitX = hx - 4 + numW + (tall ? 18 : 12);
  const unitY = numY + numSize * 0.32;
  const dxccSubY = unitY + unitSize + (tall ? 12 : 8);
  const unitMaxW = hasConf ? Math.max(90, confRuleX - unitX - 18) : heroBox.w * 0.56;

  ctx.save();
  ctx.globalAlpha *= clamp01(nA);
  const unitText = tr(lang, 'scenes.outro.statDxcc');
  const uSize = fitSize(ctx, unitText, unitMaxW, unitSize, FONT.sans, 700, 20);
  drawText(ctx, unitText, unitX, unitY + (unitSize - uSize), {
    size: uSize,
    family: FONT.sans,
    weight: 700,
    color: ink,
  });
  if (hasConf) {
    const lineText = tr(lang, 'scenes.summary.confirmedLine', {
      confirmed: formatInt(lang, conf.confirmedDxcc),
      lotw: formatInt(lang, conf.lotwDxcc),
    });
    const lSize = fitSize(ctx, lineText, unitMaxW, dxccSubSize, FONT.mono, 600, 11);
    drawText(ctx, lineText, unitX, dxccSubY + (dxccSubSize - lSize), {
      size: lSize,
      family: FONT.mono,
      weight: 600,
      color: muted,
    });
  }
  ctx.restore();

  // Confirmation ring — share of contacts already confirmed.
  if (hasConf) {
    const capSize = tall ? 17 : 12.5;
    const capGap = tall ? 10 : 7;
    const clusterH = rOuter * 2 + capGap + capSize;
    const rcy = heroBox.y + (heroH - clusterH) / 2 + rOuter;
    ctx.save();
    ctx.lineCap = 'butt';
    ctx.lineWidth = rThick;
    ctx.strokeStyle = 'rgba(15,23,42,0.07)';
    ctx.beginPath();
    ctx.arc(rcx, rcy, rR, 0, TAU);
    ctx.stroke();
    const rIn = ease(0.12, 0.4);
    if (rIn > 0) {
      ctx.strokeStyle = acc;
      ctx.beginPath();
      ctx.arc(rcx, rcy, rR, -Math.PI / 2, -Math.PI / 2 + TAU * clamp01(rate * rIn));
      ctx.stroke();
    }
    ctx.restore();
    const pctText = formatPercent(rate, 1);
    const pctBase = tall ? 36 : 22;
    const pctSize = Math.min(pctBase, fitSize(ctx, pctText, rR * 2 - rThick - 20, pctBase, FONT.display, 800, 13));
    const pctY = rcy - pctSize * 0.8;
    drawText(ctx, pctText, rcx, pctY, {
      size: pctSize,
      family: FONT.display,
      weight: 800,
      color: ink,
      align: 'center',
      tracking: -1,
    });
    const ringLabel = tr(lang, 'scenes.summary.ringLabel');
    const ringLabelBase = tall ? 15.5 : 11.5;
    const ringLabelSize = fitSize(ctx, ringLabel, rR * 2 - rThick - 16, ringLabelBase, FONT.sans, 600, 9);
    drawText(ctx, ringLabel, rcx, pctY + pctSize * 1.02 + (tall ? 2 : 1), {
      size: ringLabelSize,
      family: FONT.sans,
      weight: 600,
      color: muted,
      align: 'center',
    });
    drawText(ctx, `${formatInt(lang, conf.confirmedQso)} / ${formatInt(lang, conf.totalQso)}`, rcx, rcy + rOuter + capGap, {
      size: capSize,
      family: FONT.mono,
      weight: 600,
      color: muted,
      align: 'center',
    });

    // Confirmation breakdown — grouped next to the ring, right of the rule.
    const bRows = [
      { label: 'LoTW', value: conf.lotwQso },
      { label: tr(lang, 'scenes.summary.qslCard'), value: conf.cardQso },
      { label: 'eQSL', value: conf.eqslQso },
    ];
    const blockH = confRow * (bRows.length - 1) + confValSize;
    const bTop = heroBox.y + (heroH - blockH) / 2;
    ctx.save();
    ctx.strokeStyle = 'rgba(15,23,42,0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(confRuleX, heroBox.y + (tall ? 62 : 26));
    ctx.lineTo(confRuleX, heroBox.y + heroH - (tall ? 62 : 26));
    ctx.stroke();
    ctx.restore();
    bRows.forEach((r, i) => {
      const a = ease(0.1 + i * 0.03, 0.26 + i * 0.03);
      const ry = bTop + i * confRow;
      ctx.save();
      ctx.globalAlpha *= clamp01(a);
      drawText(ctx, r.label, confX, ry + (confValSize - confLabelSize) * 0.62, {
        size: confLabelSize,
        family: FONT.sans,
        weight: 600,
        color: muted,
      });
      drawText(ctx, formatInt(lang, r.value), confX + confW, ry, {
        size: confValSize,
        family: FONT.display,
        weight: 700,
        color: ink,
        align: 'right',
        tracking: -0.4,
      });
      ctx.restore();
    });
  } else {
    drawText(ctx, tr(lang, 'scenes.summary.noConfNote'), heroBox.x + heroBox.w * (tall ? 0.7 : 0.66), heroBox.y + (tall ? 150 : 62), {
      size: tall ? 19 : 13.5,
      family: FONT.sans,
      weight: 600,
      color: muted,
      align: 'center',
    });
  }
  ctx.restore();

  /* ---------------------------------------------------------------- */
  /* TRUST STRIP — five numbers any ham checks first, inside the hero  */
  /* card below a hairline rule                                        */
  /* ---------------------------------------------------------------- */
  const tA = ease(0.06, 0.2);
  const trustPadX = tall ? 26 : 18;
  ctx.save();
  ctx.globalAlpha *= clamp01(tA);
  ctx.strokeStyle = 'rgba(15,23,42,0.10)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(trustBox.x + heroPadX, trustBox.y);
  ctx.lineTo(trustBox.x + trustBox.w - heroPadX, trustBox.y);
  ctx.stroke();
  ctx.restore();
  const trustItems: Array<{ label: string; value: string }> = [
    { label: tr(lang, 'scenes.summary.trustQso'), value: formatInt(lang, data.totalQso) },
    { label: tr(lang, 'scenes.summary.trustLotw'), value: hasConf ? formatInt(lang, conf.lotwQso) : '—' },
    { label: tr(lang, 'landing.activeDays'), value: formatInt(lang, data.activeDays) },
    { label: tr(lang, 'landing.uniqueCalls'), value: formatInt(lang, data.uniqueCalls) },
    { label: tr(lang, 'landing.statGrids'), value: formatInt(lang, data.workedGridCount) },
  ];
  const tiW = trustBox.w / trustItems.length;
  trustItems.forEach((it, i) => {
    const a = ease(0.08 + i * 0.015, 0.24 + i * 0.015);
    ctx.save();
    ctx.globalAlpha *= clamp01(a);
    const tx = trustBox.x + i * tiW + trustPadX;
    const tMaxW = tiW - trustPadX - (tall ? 10 : 8);
    const tLabelBase = tall ? 17 : 15.5;
    const tValBase = tall ? 38 : 29;
    const tLabelS = fitSize(ctx, it.label, tMaxW, tLabelBase, FONT.sans, 600, 11);
    const tValS = fitSize(ctx, it.value, tMaxW, tValBase, FONT.display, 800, 18);
    drawText(ctx, it.label, tx, trustBox.y + (tall ? 20 : 11), {
      size: tLabelS,
      family: FONT.sans,
      weight: 600,
      color: muted,
    });
    drawText(ctx, it.value, tx, trustBox.y + (tall ? 48 : 32), {
      size: tValS,
      family: FONT.display,
      weight: 800,
      color: ink,
      tracking: -0.6,
    });
    if (i > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(15,23,42,0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(trustBox.x + i * tiW, trustBox.y + (tall ? 18 : 13));
      ctx.lineTo(trustBox.x + i * tiW, trustBox.y + trustBox.h - (tall ? 16 : 13));
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  });

  /* ---------------------------------------------------------------- */
  /* BANDS × MODES — bars for bands, a ring for the mode mix           */
  /* ---------------------------------------------------------------- */
  const mA = ease(0.08, 0.22);
  card(mixBox, mA);
  heading(mixBox.x + (tall ? 30 : 26), mixBox.y + (tall ? 22 : 16), tr(lang, 'scenes.summary.bandsModes'), tall ? 21 : 14.5, mA);

  const bands = [...data.bands].sort((a, b) => b.count - a.count).slice(0, 5);
  const bandTotal = data.bands.reduce((s, b) => s + b.count, 0) || 1;
  const bandMax = Math.max(1, ...bands.map((b) => b.count));
  const bX = mixBox.x + (tall ? 30 : 26);
  const bW = tall ? 510 : 560;
  const bTop = mixBox.y + (tall ? 68 : 52);
  const bRow = tall ? 39 : 31;
  const nameCol = tall ? 64 : 50;
  const countCol = tall ? 52 : 44;
  const pctCol = tall ? 84 : 74;
  bands.forEach((b, i) => {
    const a = ease(0.12 + i * 0.025, 0.28 + i * 0.025);
    const ry = bTop + i * bRow;
    const midY = ry + bRow / 2;
    const pctStr = formatPercent(b.count, bandTotal);
    ctx.save();
    ctx.globalAlpha *= clamp01(a);
    // One line per band: name | bar | count | percent. Count and percentage
    // live in fixed right-hand columns so every row lines up vertically, and
    // the bar gets the full middle track with no label chasing its tail.
    const nameSize = tall ? 19 : 15;
    const countSize = tall ? 15 : 12.5;
    const pctSize = tall ? 18 : 15.5;
    const barH = tall ? 7 : 6;
    const trackX = bX + nameCol;
    const trackW = bW - nameCol - countCol - pctCol;
    drawText(ctx, b.name.toUpperCase(), bX, midY - nameSize * 0.56, {
      size: nameSize,
      family: FONT.mono,
      weight: 800,
      color: ink,
    });
    barRow(ctx, trackX, midY - barH / 2, trackW, (b.count / bandMax) * a, acc, 'rgba(15,23,42,0.055)', barH);
    drawText(ctx, formatInt(lang, b.count), bX + bW - pctCol, midY - countSize * 0.56, {
      size: countSize,
      family: FONT.mono,
      weight: 600,
      color: '#64748B',
      align: 'right',
    });
    drawText(ctx, pctStr, bX + bW, midY - pctSize * 0.56, {
      size: Math.min(pctSize, fitSize(ctx, pctStr, pctCol, pctSize, FONT.mono, 700, 11)),
      family: FONT.mono,
      weight: 700,
      color: '#334155',
      align: 'right',
    });
    ctx.restore();
  });

  const modes = [...data.modes].sort((a, b) => b.count - a.count);
  const modeTotal = modes.reduce((s, m) => s + m.count, 0) || 1;
  if (modes.length) {
    const topModes = modes.slice(0, 4);
    const otherCount = modes.slice(4).reduce((s, m) => s + m.count, 0);
    const slices = otherCount > 0 ? [...topModes, { name: tr(lang, 'scenes.summary.otherModes'), count: otherCount }] : topModes;
    const modeColors = ['#4F46E5', '#0EA5E9', '#14B8A6', '#F59E0B', '#CBD5E1'];
    const dR = tall ? 65 : 48;
    const dThick = tall ? 23 : 18;
    const dcx = mixBox.x + (tall ? 648 : 690);
    const dcy = mixBox.y + (tall ? 152 : 112);
    let ang = -Math.PI / 2;
    const dA = ease(0.14, 0.4);
    // Animate by revealing a growing share of the whole ring, not by shrinking
    // every slice: each slice keeps its true angle so the drawn order and the
    // legend colors always match, and the ring closes exactly at TAU.
    slices.forEach((s, i) => {
      const full = (s.count / modeTotal) * TAU;
      const sweep = full * dA;
      if (sweep > 0.002) {
        // Gap must stay smaller than half the slice, otherwise a tiny slice
        // (e.g. count 1) makes start > end and arc() wraps a full circle.
        const gap = Math.min(0.018, sweep * 0.3);
        ctx.save();
        ctx.lineWidth = dThick;
        ctx.strokeStyle = modeColors[i % modeColors.length];
        ctx.lineCap = 'butt';
        ctx.beginPath();
        ctx.arc(dcx, dcy, dR, ang + gap, ang + sweep - gap);
        ctx.stroke();
        ctx.restore();
      }
      ang += full;
    });
    const topMode = slices[0];
    const topShare = formatPercent(topMode.count, modeTotal);
    ctx.save();
    ctx.globalAlpha *= clamp01(dA);
    drawText(ctx, topMode.name, dcx, dcy - (tall ? 29 : 22), {
      size: tall ? 18 : 14,
      family: FONT.sans,
      weight: 800,
      color: ink,
      align: 'center',
    });
    drawText(ctx, topShare, dcx, dcy - (tall ? 5 : 4), {
      size: tall ? 27 : 20,
      family: FONT.display,
      weight: 800,
      color: acc,
      align: 'center',
    });
    ctx.restore();

    const lX = dcx + dR + dThick / 2 + (tall ? 28 : 22);
    const lW = tall ? 196 : 202;
    const lRow = tall ? 30 : 26;
    const lTop = dcy - (slices.length * lRow) / 2 + (tall ? 1 : 0);
    const nameSize = tall ? 17 : 14.5;
    const shareSize = tall ? 17 : 14.5;
    const countSize = tall ? 14 : 12.5;
    const pctColW = tall ? 80 : 68;
    const cntColW = tall ? 42 : 38;
    const nameX = lX + (tall ? 20 : 18);
    const nameMaxW = lW - pctColW - cntColW - (tall ? 20 : 18) - 6;
    const cntX = lX + lW - pctColW;
    slices.forEach((s, i) => {
      const a = ease(0.2 + i * 0.03, 0.34 + i * 0.03);
      const ly = lTop + i * lRow;
      const share = formatPercent(s.count, modeTotal);
      ctx.save();
      ctx.globalAlpha *= clamp01(a);
      ctx.beginPath();
      ctx.arc(lX + (tall ? 5.5 : 5), ly + (tall ? 11 : 10), tall ? 5.5 : 4.8, 0, TAU);
      ctx.fillStyle = modeColors[i % modeColors.length];
      ctx.fill();
      setFont(ctx, 700, nameSize, FONT.sans);
      drawText(ctx, clipText(ctx, s.name, nameMaxW), nameX, ly, {
        size: nameSize,
        family: FONT.sans,
        weight: 700,
        color: ink,
      });
      // Count is a quieter aux value; share stays bold so the two read apart.
      drawText(ctx, formatInt(lang, s.count), cntX, ly + (nameSize - countSize) * 0.6, {
        size: countSize,
        family: FONT.mono,
        weight: 500,
        color: '#64748B',
        align: 'right',
      });
      drawText(ctx, share, lX + lW, ly, {
        size: Math.min(shareSize, fitSize(ctx, share, pctColW, shareSize, FONT.mono, 700, 11)),
        family: FONT.mono,
        weight: 700,
        color: '#475569',
        align: 'right',
      });
      ctx.restore();
    });
  }

  /* ---------------------------------------------------------------- */
  /* WHO — top countries, favourite grids, most-met contact           */
  /* ---------------------------------------------------------------- */
  const oA = ease(0.1, 0.24);
  card(objBox, oA);
  const oPad = tall ? 30 : 26;
  const oHeadY = objBox.y + (tall ? 20 : 16);
  heading(objBox.x + oPad, oHeadY, tr(lang, 'scenes.summary.objects'), tall ? 21 : 14.5, oA);

  // Most-met contact is a contact-object fact — it belongs in this heading row,
  // not among the year's records.
  const pal = data.topFriend;
  if (pal) {
    const pLabel = tr(lang, 'scenes.outro.topFriend');
    const pTail = ` · ${formatInt(lang, pal.totalCount)} ${tr(lang, 'scenes.records.unitTimes')}`;
    const pSize = tall ? 14 : 11.5;
    const pCallSize = tall ? 15.5 : 12.5;
    setFont(ctx, 600, pSize, FONT.sans);
    const lblW = ctx.measureText(pLabel).width;
    const tailW = ctx.measureText(pTail).width;
    setFont(ctx, 700, pCallSize, FONT.mono);
    const callW = ctx.measureText(pal.call).width;
    const gapP = tall ? 8 : 6;
    const pX = objBox.x + objBox.w - oPad - (lblW + gapP + callW + tailW);
    const pY = oHeadY + (tall ? 5 : 3);
    const pA = ease(0.14, 0.3);
    ctx.save();
    ctx.globalAlpha *= clamp01(pA);
    drawText(ctx, pLabel, pX, pY, { size: pSize, family: FONT.sans, weight: 600, color: muted });
    drawText(ctx, pal.call, pX + lblW + gapP, pY - (tall ? 2 : 1.5), { size: pCallSize, family: FONT.mono, weight: 700, color: acc });
    drawText(ctx, pTail, pX + lblW + gapP + callW, pY, { size: pSize, family: FONT.sans, weight: 600, color: muted });
    ctx.restore();
  }

  const oX = objBox.x + oPad;
  const colW = tall ? 500 : 266;
  const rX = oX + colW + (tall ? 62 : 30);
  const colW2 = objBox.x + objBox.w - oPad - rX;
  const subSize = tall ? 12.5 : 10.5;
  const subY = objBox.y + (tall ? 60 : 44);
  drawText(ctx, tr(lang, 'scenes.summary.topCountries'), oX, subY, { size: subSize, family: FONT.sans, weight: 600, color: dim, tracking: 0.4 });
  drawText(ctx, tr(lang, 'scenes.summary.topGrids'), rX, subY, { size: subSize, family: FONT.sans, weight: 600, color: dim, tracking: 0.4 });

  type RankRow = { label: string; value: number; mono?: boolean };
  const drawRankRows = (x: number, y: number, w: number, rows: RankRow[], rowH: number, a0: number) => {
    const maxV = Math.max(1, ...rows.map((r) => r.value));
    const barOff = tall ? 24 : 18;
    const barH = tall ? 4.5 : 3.5;
    rows.forEach((r, i) => {
      const a = easeOutCubic(seg(p, a0 + i * 0.02, a0 + 0.16 + i * 0.02));
      const ry = y + i * rowH;
      ctx.save();
      ctx.globalAlpha *= clamp01(a);
      drawText(ctx, clipText(ctx, r.label, w - 54), x, ry, {
        size: tall ? 16.5 : 13,
        family: r.mono ? FONT.mono : FONT.sans,
        weight: 700,
        color: ink,
      });
      drawText(ctx, formatInt(lang, r.value), x + w, ry + (tall ? 2 : 1), {
        size: tall ? 15 : 12,
        family: FONT.mono,
        weight: 600,
        color: muted,
        align: 'right',
      });
      barRow(ctx, x, ry + barOff, w, (r.value / maxV) * a, r.mono ? teal : acc, 'rgba(15,23,42,0.055)', barH);
      ctx.restore();
    });
  };

  const countryRows: RankRow[] = [...data.mapPoints]
    .sort((a, b) => b.count - a.count)
    .slice(0, 5)
    .map((m) => ({ label: localizeCountry(m.country, lang) || m.country || '—', value: m.count }));
  const gridRows: RankRow[] = [...data.workedGrids]
    .sort((a, b) => b.count - a.count)
    .slice(0, 5)
    .map((g) => ({ label: g.grid, value: g.count, mono: true }));
  const oRowH = tall ? 34 : 27;
  const oTop = objBox.y + (tall ? 84 : 64);
  drawRankRows(oX, oTop, colW, countryRows, oRowH, 0.14);
  drawRankRows(rX, oTop, colW2, gridRows, oRowH, 0.18);

  /* ---------------------------------------------------------------- */
  /* HIGHLIGHTS — a records board: three headline records over three   */
  /* supporting counts. Every cell reads left-to-right: a quiet label  */
  /* anchored left, the figure pinned to the column's right edge, so   */
  /* the row spans the full card instead of pooling text on the left.  */
  /* ---------------------------------------------------------------- */
  const hiA = ease(0.12, 0.26);
  card(hiBox, hiA);
  const hiPadX = tall ? 30 : 26;
  heading(hiBox.x + hiPadX, hiBox.y + (tall ? 20 : 16), tr(lang, 'scenes.summary.highlights'), tall ? 21 : 14.5, hiA);

  const far = data.farthest;
  const farParts = far ? distanceParts(far.distanceKm, lang) : null;
  const busiest = data.busiestDay;
  const records = [
    {
      label: tr(lang, 'scenes.farthest.label'),
      value: farParts ? formatInt(lang, farParts.value) : '—',
      unit: farParts ? farParts.unit : '',
      call: far ? far.call : '',
      rest: far
        ? [far.band ? far.band.toUpperCase() : '', far.mode || '', far.grid || ''].filter(Boolean).join(' · ')
        : '',
    },
    {
      // Busiest day leads with the date; the QSO count becomes the caption.
      label: tr(lang, 'scenes.records.busiest'),
      value: busiest ? formatDate(busiest.date, lang, 'compact') : '—',
      unit: '',
      call: '',
      rest: busiest
        ? tr(lang, 'scenes.summary.busiestSub', { count: formatInt(lang, busiest.count) })
        : '',
    },
    {
      label: tr(lang, 'scenes.records.longest'),
      value: formatInt(lang, data.longestStreak),
      unit: tr(lang, 'scenes.records.unitDays'),
      call: '',
      rest: data.longestStreakRange
        ? tr(lang, 'scenes.records.longestRange', {
            start: formatDate(data.longestStreakRange.start, lang, 'compact'),
            end: formatDate(data.longestStreakRange.end, lang, 'compact'),
          })
        : tr(lang, 'scenes.records.longestSub'),
    },
  ];
  const notes = [
    { label: tr(lang, 'scenes.contests.label'), value: formatInt(lang, data.contests.length), unit: tr(lang, 'scenes.summary.unitContest') },
    { label: tr(lang, 'scenes.satellites.label'), value: formatInt(lang, data.satelliteQsoCount), unit: tr(lang, 'scenes.summary.unitSatellite') },
    { label: tr(lang, 'scenes.rarePrefixes.label'), value: formatInt(lang, data.rarePrefixes.length), unit: tr(lang, 'scenes.summary.unitRare') },
  ];

  const recTop = hiBox.y + (tall ? 56 : 44);
  const recSubY = hiBox.y + (tall ? 120 : 100);
  const ruleY = hiBox.y + (tall ? 154 : 134);
  const noteTop = hiBox.y + (tall ? 172 : 151);
  const recBaseVal = tall ? 50 : 46;
  const recBaseUnit = tall ? 21.5 : 19.5;
  const recBaseLabel = tall ? 18.5 : 16.5;
  const recBaseSub = tall ? 18 : 16;
  const noteBaseVal = tall ? 36 : 31;
  const noteBaseUnit = tall ? 17.5 : 16;
  const noteBaseLabel = tall ? 18.5 : 16.5;
  const unitGap = tall ? 9 : 8;
  const callGap = tall ? 9 : 8;
  const labelGap = tall ? 12 : 10;

  const hiLeft = hiBox.x + hiPadX;
  const hiInnerW = hiBox.w - hiPadX * 2;
  const hColGap = tall ? 26 : 30;
  const hColW = (hiInnerW - hColGap * 2) / 3;
  const hColX = (i: number) => hiLeft + i * (hColW + hColGap);

  // clipText() measures with whatever font is currently set, so set it first.
  const clipTo = (text: string, maxW: number, size: number, weight: number, family: string) => {
    setFont(ctx, weight, size, family);
    return clipText(ctx, text, maxW);
  };

  // Glyph metrics relative to the alphabetic baseline. drawText() lays text
  // out from the top of the font box, so glyph tops/bottoms are recovered by
  // shifting with fontBoundingBoxAscent.
  const metrics = (text: string, weight: number, size: number, family: string) => {
    ctx.save();
    ctx.textBaseline = 'alphabetic';
    setFont(ctx, weight, size, family);
    const m = ctx.measureText(text);
    const fontAsc = m.fontBoundingBoxAscent || size * 0.88;
    const asc = m.actualBoundingBoxAscent || size * 0.72;
    const desc = m.actualBoundingBoxDescent || size * 0.18;
    const w = m.width;
    ctx.restore();
    return { w, fontAsc, asc, desc };
  };

  // Top y for a small label so its glyph box is vertically centered on centerY.
  const centerLabelY = (centerY: number, m: { fontAsc: number; asc: number; desc: number }) =>
    centerY - m.fontAsc - (m.desc - m.asc) / 2;

  // Grid rules: column rules in the gutters, one row rule above the notes.
  ctx.save();
  ctx.strokeStyle = 'rgba(15,23,42,0.07)';
  ctx.lineWidth = 1;
  for (let c = 1; c < 3; c++) {
    const lx = hColX(c) - hColGap / 2;
    ctx.beginPath();
    ctx.moveTo(lx, recTop + (tall ? 4 : 2));
    ctx.lineTo(lx, noteTop + noteBaseVal + (tall ? 4 : 2));
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(hiLeft, ruleY);
  ctx.lineTo(hiLeft + hiInnerW, ruleY);
  ctx.stroke();
  ctx.restore();

  // One type scale per row: the tightest cell sets it so all three columns
  // keep the same rhythm across languages.
  const recK = Math.max(
    0.72,
    records.reduce((k, r) => {
      const lm = metrics(r.label, 700, recBaseLabel, FONT.sans);
      const vw = measureTracked(ctx, r.value, recBaseVal, -0.8, 800, FONT.display);
      const uw = r.unit ? unitGap + metrics(r.unit, 600, recBaseUnit, FONT.sans).w : 0;
      const need = lm.w + labelGap + vw + uw;
      return need > hColW ? Math.min(k, (hColW - labelGap) / (need - labelGap)) : k;
    }, 1),
  );
  const recValS = Math.max(24, Math.floor(recBaseVal * recK));
  const recUnitS = Math.max(12, Math.floor(recBaseUnit * recK));
  const recLabelS = recBaseLabel * recK;

  const noteK = Math.max(
    0.72,
    notes.reduce((k, n) => {
      const lm = metrics(n.label, 700, noteBaseLabel, FONT.sans);
      const vw = measureTracked(ctx, n.value, noteBaseVal, -0.5, 700, FONT.display);
      const uw = n.unit ? unitGap + metrics(n.unit, 600, noteBaseUnit, FONT.sans).w : 0;
      const need = lm.w + labelGap + vw + uw;
      return need > hColW ? Math.min(k, (hColW - labelGap) / (need - labelGap)) : k;
    }, 1),
  );
  const noteValS = Math.max(20, Math.floor(noteBaseVal * noteK));
  const noteUnitS = Math.max(11, Math.floor(noteBaseUnit * noteK));
  const noteLabelS = noteBaseLabel * noteK;

  // Headline records: label left, figure right, supporting line right-aligned.
  records.forEach((r, i) => {
    const cx0 = hColX(i);
    const rightX = cx0 + hColW;
    const a = ease(0.16 + i * 0.025, 0.3 + i * 0.025);

    const vW = measureTracked(ctx, r.value, recValS, -0.8, 800, FONT.display);
    const uW = r.unit ? unitGap + metrics(r.unit, 600, recUnitS, FONT.sans).w : 0;
    let label = r.label;
    let lm = metrics(label, 700, recLabelS, FONT.sans);
    if (lm.w + labelGap + vW + uW > hColW) {
      label = clipTo(label, Math.max(24, hColW - labelGap - vW - uW), recLabelS, 700, FONT.sans);
      lm = metrics(label, 700, recLabelS, FONT.sans);
    }

    let sS = recBaseSub;
    const subParts = (s: number) => {
      const cw = r.call ? metrics(r.call, 700, s, FONT.sans).w : 0;
      const rw = r.rest ? metrics(r.rest, 600, s, FONT.sans).w : 0;
      return { cw, rw, total: cw + (r.call && r.rest ? callGap : 0) + rw };
    };
    let sm = subParts(sS);
    if (sm.total > hColW) {
      sS = Math.max(12, Math.floor(sS * (hColW / sm.total) * 0.98));
      sm = subParts(sS);
    }
    const hasSub = !!(r.call || r.rest);

    const mv = metrics(r.value, 800, recValS, FONT.display);
    const topY = recTop + mv.fontAsc - mv.asc;
    let botY: number;
    if (hasSub) {
      const ms = metrics(r.rest || r.call, r.rest ? 600 : 700, sS, FONT.sans);
      botY = recSubY + ms.fontAsc + ms.desc;
    } else {
      botY = recTop + mv.fontAsc + mv.desc;
    }
    const centerY = (topY + botY) / 2;

    ctx.save();
    ctx.globalAlpha *= clamp01(a);
    drawText(ctx, label, cx0, centerLabelY(centerY, lm), {
      size: recLabelS,
      family: FONT.sans,
      weight: 700,
      color: '#475569',
    });
    drawText(ctx, r.value, rightX - uW, recTop, {
      size: recValS,
      family: FONT.display,
      weight: 800,
      color: ink,
      tracking: -0.8,
      align: 'right',
    });
    if (r.unit) {
      drawText(ctx, r.unit, rightX, recTop + recValS - recUnitS - (tall ? 5 : 4), {
        size: recUnitS,
        family: FONT.sans,
        weight: 600,
        color: muted,
        align: 'right',
      });
    }
    if (hasSub) {
      let sx = rightX - sm.total;
      if (r.call) {
        drawText(ctx, r.call, sx, recSubY, { size: sS, family: FONT.sans, weight: 700, color: acc });
        sx += sm.cw + (r.rest ? callGap : 0);
      }
      if (r.rest) {
        drawText(ctx, clipTo(r.rest, rightX - sx + 1, sS, 600, FONT.sans), sx, recSubY, {
          size: sS,
          family: FONT.sans,
          weight: 600,
          color: muted,
        });
      }
    }
    ctx.restore();
  });

  // Supporting counts share the same columns and the same left/right rhythm.
  notes.forEach((n, i) => {
    const cx0 = hColX(i);
    const rightX = cx0 + hColW;
    const a = ease(0.22 + i * 0.025, 0.34 + i * 0.025);

    const vW = measureTracked(ctx, n.value, noteValS, -0.5, 700, FONT.display);
    const uW = n.unit ? unitGap + metrics(n.unit, 600, noteUnitS, FONT.sans).w : 0;
    let label = n.label;
    let lm = metrics(label, 700, noteLabelS, FONT.sans);
    if (lm.w + labelGap + vW + uW > hColW) {
      label = clipTo(label, Math.max(20, hColW - labelGap - vW - uW), noteLabelS, 700, FONT.sans);
      lm = metrics(label, 700, noteLabelS, FONT.sans);
    }

    const mv = metrics(n.value, 700, noteValS, FONT.display);
    const topY = noteTop + mv.fontAsc - mv.asc;
    const botY = noteTop + mv.fontAsc + mv.desc;
    const centerY = (topY + botY) / 2;

    ctx.save();
    ctx.globalAlpha *= clamp01(a);
    drawText(ctx, label, cx0, centerLabelY(centerY, lm), {
      size: noteLabelS,
      family: FONT.sans,
      weight: 700,
      color: '#475569',
    });
    drawText(ctx, n.value, rightX - uW, noteTop, {
      size: noteValS,
      family: FONT.display,
      weight: 700,
      color: ink,
      tracking: -0.5,
      align: 'right',
    });
    if (n.unit) {
      drawText(ctx, n.unit, rightX, noteTop + noteValS - noteUnitS - (tall ? 5 : 4), {
        size: noteUnitS,
        family: FONT.sans,
        weight: 600,
        color: muted,
        align: 'right',
      });
    }
    ctx.restore();
  });

  /* ---------------------------------------------------------------- */
  /* RHYTHM — monthly curve and hours on air                           */
  /* ---------------------------------------------------------------- */
  const drawArea = (
    box: Box,
    values: number[],
    color: string,
    reveal: number,
    labels: Array<{ i: number; text: string }>,
    peak?: number,
  ) => {
    const padL = tall ? 14 : 10;
    const padR = tall ? 14 : 10;
    const padT = tall ? 62 : 46;
    const padB = tall ? 28 : 22;
    const x0 = box.x + padL;
    const x1 = box.x + box.w - padR;
    const yTop = box.y + padT;
    const yBot = box.y + box.h - padB;
    const maxV = Math.max(1, ...values);
    const n = values.length;
    const px = (i: number) => x0 + (n > 1 ? i / (n - 1) : 0) * (x1 - x0);
    const py = (v: number) => yBot - (v / maxV) * (yBot - yTop);

    ctx.save();
    ctx.strokeStyle = 'rgba(15,23,42,0.07)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x0, yBot);
    ctx.lineTo(x1, yBot);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.rect(x0 - 2, yTop - 10, (x1 - x0 + 4) * clamp01(reveal), yBot - yTop + 14);
    ctx.clip();
    ctx.beginPath();
    ctx.moveTo(px(0), yBot);
    ctx.lineTo(px(0), py(values[0]));
    for (let i = 1; i < n; i++) {
      const cx = (px(i - 1) + px(i)) / 2;
      ctx.bezierCurveTo(cx, py(values[i - 1]), cx, py(values[i]), px(i), py(values[i]));
    }
    ctx.lineTo(px(n - 1), yBot);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, yTop, 0, yBot);
    g.addColorStop(0, hexToRgba(color, 0.26));
    g.addColorStop(1, hexToRgba(color, 0));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(px(0), py(values[0]));
    for (let i = 1; i < n; i++) {
      const cx = (px(i - 1) + px(i)) / 2;
      ctx.bezierCurveTo(cx, py(values[i - 1]), cx, py(values[i]), px(i), py(values[i]));
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = tall ? 3 : 2.4;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();

    if (peak !== undefined && reveal > 0.45) {
      const a = clamp01((reveal - 0.45) / 0.3);
      const hx = px(peak);
      const hy = py(values[peak]);
      ctx.save();
      ctx.globalAlpha *= a;
      ctx.strokeStyle = hexToRgba(color, 0.35);
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(hx, yBot);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(hx, hy, tall ? 6 : 5, 0, TAU);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = tall ? 3 : 2.5;
      ctx.stroke();
      ctx.restore();
    }
    labels.forEach((l) => {
      drawText(ctx, l.text, px(l.i), yBot + (tall ? 8 : 6), {
        size: tall ? 13 : 10.5,
        family: FONT.sans,
        weight: 500,
        color: dim,
        align: 'center',
      });
    });
  };

  // Monthly rhythm
  const trA = ease(0.14, 0.28);
  card(trendBox, trA);
  heading(trendBox.x + (tall ? 24 : 18), trendBox.y + (tall ? 22 : 16), tr(lang, 'scenes.outro.trendTitle'), tall ? 21 : 14.5, trA);
  drawText(ctx, `${formatInt(lang, data.totalQso)} ${tr(lang, 'common.qso')}`, trendBox.x + trendBox.w - (tall ? 24 : 18), trendBox.y + (tall ? 25 : 18), {
    size: tall ? 17 : 12.5,
    family: FONT.sans,
    weight: 700,
    color: ink,
    align: 'right',
  });
  const monthLabels = data.months.map((_, i) => ({
    i,
    text: lang === 'en' ? formatMonthShort(lang, i) : `${i + 1}月`,
  }));
  const bestMonth = data.months.reduce((best, v, i, arr) => (v > arr[best] ? i : best), 0);
  drawArea(trendBox, data.months, acc, ease(0.16, 0.42), monthLabels, bestMonth);

  // Hours on air
  const hrA = ease(0.16, 0.3);
  card(hourBox, hrA);
  heading(hourBox.x + (tall ? 24 : 18), hourBox.y + (tall ? 22 : 16), tr(lang, 'scenes.outro.hourTitle'), tall ? 21 : 14.5, hrA);
  drawText(
    ctx,
    `${String(data.peakHour).padStart(2, '0')}:00 · ${formatInt(lang, data.peakHourCount)} ${tr(lang, 'common.qso')}`,
    hourBox.x + hourBox.w - (tall ? 24 : 18),
    hourBox.y + (tall ? 25 : 18),
    { size: tall ? 17 : 12.5, family: FONT.sans, weight: 700, color: teal, align: 'right' },
  );
  const hourLabels = [0, 6, 12, 18, 23].map((i) => ({ i, text: String(i).padStart(2, '0') }));
  drawArea(hourBox, data.hours, teal, ease(0.18, 0.44), hourLabels, data.peakHour);

  /* ---------------------------------------------------------------- */
  /* FOOTPRINT — square-cell activity calendar                         */
  /* ---------------------------------------------------------------- */
  const cA = ease(0.18, 0.32);
  card(heatBox, cA);
  ctx.save();
  ctx.globalAlpha *= clamp01(cA);
  heading(heatBox.x + (tall ? 30 : 26), heatBox.y + (tall ? 20 : 16), tr(lang, 'scenes.outro.calendarTitle'), tall ? 21 : 14.5, 1);
  const yearSize = tall ? 22 : 15;
  drawText(ctx, yearText, heatBox.x + heatBox.w - (tall ? 30 : 26), heatBox.y + (tall ? 24 : 18), {
    size: yearSize,
    family: FONT.display,
    weight: 800,
    color: ink,
    align: 'right',
  });
  const yw = ctx.measureText(yearText).width;
  // legend, right-aligned before the year
  const sw = tall ? 13 : 11;
  const swGap = 3;
  const legendRight = heatBox.x + heatBox.w - (tall ? 30 : 26) - yw - (tall ? 28 : 20);
  const moreTxt = tr(lang, 'scenes.heatmap.legendMore');
  const lessTxt = tr(lang, 'scenes.heatmap.legendLess');
  drawText(ctx, moreTxt, legendRight, heatBox.y + (tall ? 26 : 19), {
    size: tall ? 13 : 10.5,
    family: FONT.sans,
    weight: 500,
    color: muted,
    align: 'right',
  });
  const moreW = ctx.measureText(moreTxt).width;
  const swRight = legendRight - moreW - 8;
  const swStart = swRight - (5 * sw + 4 * swGap);
  for (let i = 0; i < 5; i++) {
    fillRoundRect(ctx, swStart + i * (sw + swGap), heatBox.y + (tall ? 26 : 19), sw, sw, sw * 0.24, i === 0 ? 'rgba(15,23,42,0.05)' : heatColor(i + 1, 5, '#3B82F6'));
  }
  drawText(ctx, lessTxt, swStart - 8, heatBox.y + (tall ? 26 : 19), {
    size: tall ? 13 : 10.5,
    family: FONT.sans,
    weight: 500,
    color: muted,
    align: 'right',
  });

  const hm = data.heatmap;
  const hmMax = Math.max(1, ...hm.cells.map((c) => c.count));
  const hxPad = tall ? 54 : 44;
  const hx0 = heatBox.x + hxPad;
  const availW = heatBox.w - hxPad - (tall ? 24 : 22);
  const pitch = availW / Math.max(1, hm.weekCount);
  const gap = tall ? 3.2 : 3.6;
  const cell = Math.max(4, pitch - gap);
  const gridTop = heatBox.y + (tall ? 92 : 54);

  const wd = lang === 'ja' ? ['月', '水', '金', '日'] : isZh ? ['一', '三', '五', '日'] : ['M', 'W', 'F', 'S'];
  wd.forEach((d, i) => {
    drawText(ctx, d, hx0 - 10, gridTop + i * 2 * pitch + cell * 0.5 - (tall ? 6.5 : 5.5), {
      size: tall ? 13 : 10.5,
      family: FONT.sans,
      weight: 500,
      color: dim,
      align: 'right',
    });
  });
  let lastWk = -10;
  hm.monthLabels.forEach((ml) => {
    if (ml.week - lastWk < 3.2) return;
    lastWk = ml.week;
    drawText(ctx, lang === 'en' ? formatMonthShort(lang, ml.month) : `${ml.month + 1}月`, hx0 + ml.week * pitch, gridTop - (tall ? 20 : 17), {
      size: tall ? 12.5 : 10,
      family: FONT.sans,
      weight: 500,
      color: dim,
    });
  });
  const rad = cell * 0.24;
  hm.cells.forEach((c) => {
    const delay = 0.2 + c.week * 0.004 + c.weekday * 0.004;
    const a = easeOutCubic(seg(p, delay, delay + 0.14));
    const x = hx0 + c.week * pitch;
    const y = gridTop + c.weekday * pitch;
    ctx.save();
    ctx.globalAlpha *= clamp01(a);
    if (c.count > 0) {
      if (c.count === data.busiestDay.count) {
        ctx.shadowColor = hexToRgba(theme.accent, 0.55);
        ctx.shadowBlur = 10;
      }
      fillRoundRect(ctx, x, y, cell, cell, rad, heatColor(c.count, hmMax, '#3B82F6'));
    } else {
      fillRoundRect(ctx, x, y, cell, cell, rad, 'rgba(15,23,42,0.045)');
    }
    ctx.restore();
  });
  ctx.restore();

  /* ---------------------------------------------------------------- */
  /* Footer                                                            */
  /* ---------------------------------------------------------------- */
  const fIn = ease(0.2, 0.34);
  ctx.save();
  ctx.globalAlpha *= clamp01(fIn);
  spacedText(ctx, `HAM RADIO WRAPPED · ${yearText} · ${SITE_HOST}`, CW / 2, tall ? 1880 : 1034, {
    size: tall ? 12 : 13,
    tracking: 2.2,
    color: muted,
    alpha: 0.62,
    family: FONT.mono,
    weight: 500,
    align: 'center',
  });
  ctx.restore();
}
