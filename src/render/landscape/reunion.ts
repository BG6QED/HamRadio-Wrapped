import { M, TAU, countUp, gradientFor, kicker, panel, themeOf, wideBackdrop, wideBody, wideChrome, wideTitle } from './shared';
import { C, FONT, type SceneEnv, clamp01, easeOutCubic, hexToRgba, seg } from '../core';
import { drawHeroNumber, drawText, fitSize } from '../draw';
import { tr } from '../../lib/i18n';
import { formatDate, formatInt } from '../../lib/format';
import { localizePlace } from '../../lib/countries';
import { drawDaySpiral } from '../wave';

/* ------------------------------------------------------------------ */
/* 04 · Reunion                                                        */
/* ------------------------------------------------------------------ */

export function drawReunionWide(env: SceneEnv): void {
  const { ctx, p, data, lang, isZh } = env;
  const theme = themeOf(env);
  wideBackdrop(env);
  if (env.backdropOnly) return;
  wideChrome(env);
  kicker(env, tr(lang, 'scenes.reunion.label'));

  const r = data.reunions[0];
  if (!r) return;
  const titleEnd = wideTitle(env, tr(lang, 'scenes.reunion.title'), M, 196, 730, { base: isZh ? 64 : 56, max: 72 });
  const be = easeOutCubic(seg(p, 0.12, 0.32));
  const bodyEnd = wideBody(
    env,
    tr(lang, 'scenes.reunion.body', {
      date: formatDate(r.date, lang, 'long'),
      call: r.call,
      days: formatInt(lang, r.gapDays),
    }),
    M,
    titleEnd + 24,
    710,
    { alpha: be },
  );
  wideBody(env, tr(lang, 'scenes.reunion.note'), M, bodyEnd + 30, 690, {
    alpha: easeOutCubic(seg(p, 0.26, 0.42)),
    color: theme.accent,
    size: isZh ? 23 : 20,
  });

  const px = 884;
  const py = 168;
  const pw = 940;
  const ph = 784;
  const pa = easeOutCubic(seg(p, 0.06, 0.3));
  panel(ctx, px, py, pw, ph, { alpha: pa });
  ctx.save();
  ctx.globalAlpha *= clamp01(pa);

  // ---- Left column: the number, then the two dates as a short ledger ----
  const x0 = px + 58;
  const ge = easeOutCubic(seg(p, 0.2, 0.46));
  const gapText = formatInt(lang, countUp(r.gapDays, p, 0.2, 0.46));
  const gapSize = fitSize(ctx, formatInt(lang, r.gapDays), 360, 162, FONT.sans, 800, 96);
  const numY = py + 74;
  ctx.save();
  ctx.globalAlpha *= clamp01(ge);
  drawHeroNumber(ctx, gapText, x0, numY, gapSize, { fill: gradientFor(ctx, theme, numY, numY + gapSize + 2) });
  drawText(ctx, tr(lang, 'scenes.reunion.unit').split('\n')[0], x0, numY + gapSize + 6, {
    size: 24,
    family: FONT.sans,
    weight: 700,
    color: C.cream,
    alpha: 0.82,
  });
  ctx.restore();

  const dateRows: Array<{ y: number; label: string; date: string; color: string; sub: string }> = [
    {
      y: py + 344,
      label: tr(lang, 'scenes.reunion.previous'),
      date: formatDate(r.previousDate, lang, 'monthDay'),
      color: '#64748B',
      sub: 'rgba(100,116,139,0.55)',
    },
    {
      y: py + 420,
      label: tr(lang, 'scenes.reunion.now'),
      date: formatDate(r.date, lang, 'monthDay'),
      color: theme.accent,
      sub: theme.accent,
    },
  ];
  dateRows.forEach((row, i) => {
    const a = easeOutCubic(seg(p, 0.14 + i * 0.1, 0.3 + i * 0.1));
    if (a <= 0.01) return;
    ctx.save();
    ctx.globalAlpha *= clamp01(a);
    ctx.beginPath();
    ctx.arc(x0 + 7, row.y + 2, 6.2, 0, TAU);
    ctx.fillStyle = row.sub;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x0 + 7, row.y + 2, 2.6, 0, TAU);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fill();
    drawText(ctx, row.label, x0 + 26, row.y, {
      size: isZh ? 18 : 15,
      family: FONT.mono,
      weight: 600,
      color: i === 1 ? theme.accent : C.muted,
      alpha: 0.95,
      tracking: 1.2,
    });
    drawText(ctx, row.date, x0 + 26, row.y + 32, {
      size: 28,
      family: FONT.mono,
      weight: 700,
      color: i === 1 ? theme.accent : C.cream,
    });
    ctx.restore();
  });

  // ---- Right: the waiting orbit ----
  const cxS = px + 660;
  const cyS = py + 322;
  const orbR = 172;
  const seamIn = easeOutCubic(seg(p, 0.1, 0.3));

  // Centre seal
  ctx.save();
  ctx.globalAlpha *= seamIn;
  ctx.setLineDash([3, 8]);
  ctx.strokeStyle = 'rgba(15,23,42,0.16)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(cxS, cyS, 46, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
  const waiting = tr(lang, 'scenes.reunion.waiting');
  drawText(ctx, isZh ? waiting : waiting.toUpperCase(), cxS, cyS + 1, {
    size: 15,
    family: FONT.mono,
    weight: 600,
    color: C.muted,
    alpha: 0.9,
    align: 'center',
    tracking: 3.6,
  });
  ctx.restore();

  const dayFlow = easeOutCubic(seg(p, 0.16, 0.56));
  const spiral = drawDaySpiral(ctx, {
    cx: cxS,
    cy: cyS,
    rOuter: orbR,
    rInner: 66,
    turns: 2.5,
    days: r.gapDays,
    progress: dayFlow,
    color: theme.accent,
    dot: 0.95,
    alpha: seamIn,
  });

  // Start bead
  const nodeIn = (i: number) => easeOutCubic(seg(p, 0.1 + i * 0.08, 0.26 + i * 0.08));
  const startStrength = nodeIn(0);
  if (startStrength > 0.01) {
    const [sx, sy] = spiral.start;
    ctx.save();
    ctx.globalAlpha *= startStrength;
    ctx.shadowColor = 'rgba(15,23,42,0.14)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 3;
    ctx.beginPath();
    ctx.arc(sx, sy, 10.5, 0, TAU);
    ctx.fillStyle = 'rgba(255,255,255,0.97)';
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.globalAlpha *= startStrength;
    ctx.beginPath();
    ctx.arc(sx, sy, 10.5, 0, TAU);
    ctx.strokeStyle = 'rgba(15,23,42,0.16)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(sx, sy, 5.6, 0, TAU);
    ctx.fillStyle = '#64748B';
    ctx.fill();
    ctx.restore();
  }

  // Reunion bead + arrival ripples
  const arrive = easeOutCubic(seg(p, 0.54, 0.68));
  const endStrength = nodeIn(1) * (0.5 + 0.5 * arrive);
  if (endStrength > 0.01) {
    const [ex, ey] = spiral.end;
    if (arrive > 0) {
      const gg = ctx.createRadialGradient(ex, ey, 0, ex, ey, 50);
      gg.addColorStop(0, hexToRgba(theme.accent, 0.17 * arrive));
      gg.addColorStop(1, hexToRgba(theme.accent, 0));
      ctx.fillStyle = gg;
      ctx.beginPath();
      ctx.arc(ex, ey, 50, 0, TAU);
      ctx.fill();
    }
    ctx.save();
    ctx.globalAlpha *= endStrength;
    ctx.shadowColor = 'rgba(15,23,42,0.14)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 3;
    ctx.beginPath();
    ctx.arc(ex, ey, 12.5, 0, TAU);
    ctx.fillStyle = 'rgba(255,255,255,0.98)';
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.globalAlpha *= endStrength;
    ctx.beginPath();
    ctx.arc(ex, ey, 12.5, 0, TAU);
    ctx.strokeStyle = hexToRgba(theme.accent, 0.4);
    ctx.lineWidth = 1.5;
    ctx.stroke();
    const ng = ctx.createRadialGradient(ex - 2, ey - 3, 0, ex, ey, 7.6);
    ng.addColorStop(0, '#7DA9FF');
    ng.addColorStop(1, theme.accent);
    ctx.beginPath();
    ctx.arc(ex, ey, 7.2, 0, TAU);
    ctx.fillStyle = ng;
    ctx.fill();
    ctx.restore();
    if (arrive > 0) {
      const rt = (seg(p, 0.56, 1) * 2.2) % 1;
      for (let k = 0; k < 2; k++) {
        const ph = (rt + k * 0.5) % 1;
        ctx.save();
        ctx.globalAlpha *= (1 - ph) * 0.4 * arrive;
        ctx.beginPath();
        ctx.arc(ex, ey, 16 + ph * 30, 0, TAU);
        ctx.strokeStyle = theme.accent;
        ctx.lineWidth = 1.9;
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  // ---- Other reunions, listed under a hairline ----
  const more = data.reunions.slice(1, 4);
  if (more.length) {
    const listY = py + 524;
    ctx.save();
    ctx.strokeStyle = 'rgba(15,23,42,0.07)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px + 46, listY);
    ctx.lineTo(px + pw - 46, listY);
    ctx.stroke();
    ctx.restore();
    more.forEach((item, i) => {
      const a = easeOutCubic(seg(p, 0.36 + i * 0.06, 0.5 + i * 0.06));
      const y = listY + 26 + i * 70;
      ctx.save();
      ctx.globalAlpha *= clamp01(a);
      drawText(ctx, item.call, px + 46, y, { size: 26, family: FONT.mono, weight: 700, color: C.cream });
      const cn = localizePlace(item.country, item.call, lang);
      if (cn) {
        drawText(ctx, cn, px + 46, y + 30, { size: 16, family: FONT.sans, weight: 500, color: C.muted });
      }
      drawText(ctx, `${formatDate(item.previousDate, lang, 'monthDay')}  →  ${formatDate(item.date, lang, 'monthDay')}`, px + 330, y + 4, {
        size: 20,
        family: FONT.sans,
        weight: 500,
        color: C.muted,
      });
      drawText(ctx, `${formatInt(lang, item.gapDays)} ${tr(lang, 'scenes.reunion.daysUnit')}`, px + pw - 46, y + 2, {
        size: 24,
        family: FONT.sans,
        weight: 700,
        color: theme.accent,
        align: 'right',
      });
      ctx.restore();
    });
  }
  ctx.restore();
}
