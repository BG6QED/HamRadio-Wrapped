import { M, gradientFor, kicker, panel, pill, themeOf, wideBackdrop, wideBody, wideChrome, wideTitle } from './shared';
import { C, FONT, type SceneEnv, clamp01, easeOutCubic, easeOutQuint, seg } from '../core';
import { drawHeroNumber, drawText, fitSize } from '../draw';
import { drawChipRow, wrapChips } from '../roadChips';
import { roadSummary } from '../roadInfo';
import { tr } from '../../lib/i18n';
import { formatInt } from '../../lib/format';

export function drawOnTheRoadWide(env: SceneEnv): void {
  const { ctx, p, data, lang, isZh } = env;
  const s = roadSummary(env);
  const theme = themeOf(env);
  wideBackdrop(env);
  if (env.backdropOnly) return;
  wideChrome(env);
  kicker(env, tr(lang, 'scenes.onTheRoad.label'));

  const titleEnd = wideTitle(env, tr(lang, 'scenes.onTheRoad.title'), M, 190, 580, { base: isZh ? 62 : 52, max: 70 });
  const bodyEnd = wideBody(env, tr(lang, s.bodyKey, s.bodyParams), M, titleEnd + 22, 560, {
    alpha: easeOutCubic(seg(p, 0.08, 0.26)),
  });

  const heroStr = formatInt(lang, s.heroNum);
  const heroSize = fitSize(ctx, heroStr, 520, 134, FONT.display, 800, 70);
  const heroY = bodyEnd + 24;
  const he = easeOutQuint(seg(p, 0.12, 0.36));
  ctx.save();
  ctx.globalAlpha *= clamp01(he);
  ctx.translate(0, (1 - he) * 20);
  drawHeroNumber(ctx, heroStr, M - 4, heroY, heroSize, {
    fill: gradientFor(ctx, theme, heroY, heroY + heroSize + 2),
  });
  ctx.restore();
  const labelY = heroY + heroSize + 14;
  drawText(ctx, tr(lang, s.heroLabelKey), M + 2, labelY, {
    size: isZh ? 24 : 20,
    family: isZh ? FONT.serif : FONT.sans,
    weight: 600,
    color: C.muted,
    alpha: 0.9 * easeOutCubic(seg(p, 0.22, 0.4)),
  });
  const pillA = easeOutCubic(seg(p, 0.28, 0.46));
  if (pillA > 0) {
    const pct = data.totalQso > 0 ? Math.round((s.portableQso / data.totalQso) * 100) : 0;
    pill(
      ctx,
      s.heroIsParks
        ? tr(lang, 'scenes.onTheRoad.pillParks', { parks: formatInt(lang, s.parkTotal) })
        : tr(lang, 'scenes.onTheRoad.pill', {
            calls: formatInt(lang, s.calls.length),
            grids: formatInt(lang, s.grids.length),
            parks: formatInt(lang, s.parkTotal),
            pct,
          }),
      M,
      labelY + 42,
      theme,
      { alpha: pillA },
    );
  }

  // Right panel: journey log.
  const px = 700;
  const py = 156;
  const pw = 1124;
  const ph = 792;
  const pa = easeOutCubic(seg(p, 0.06, 0.28));
  panel(ctx, px, py, pw, ph, { alpha: pa, radius: 28 });
  ctx.save();
  ctx.globalAlpha *= clamp01(pa);
  const innerX = px + 44;
  const innerY = py + 44;
  const innerW = pw - 88;
  const innerH = ph - 88;
  const chipSize = isZh ? 21 : 17;
  const chipH = 42;
  const chipGap = 10;
  const titleH = 40;
  const drawSectionTitle = (label: string, color: string, x: number, y: number) => {
    drawDot(ctx, x + 6, y + 13, 6, color);
    drawText(ctx, label, x + 24, y, {
      size: isZh ? 22 : 17,
      family: isZh ? FONT.serif : FONT.sans,
      weight: 600,
      color: C.muted,
      alpha: 0.95,
    });
  };

  const hasCalls = s.calls.length > 0;
  const shown = s.calls.slice(0, 4);
  const extraCalls = Math.max(0, s.calls.length - shown.length);
  const callRowH = shown.length
    ? Math.max(88, Math.min(118, (innerH - titleH - (extraCalls ? 28 : 0) - 16) / shown.length))
    : 98;
  const leftW = 450;
  const callsH = hasCalls ? titleH + shown.length * callRowH + (extraCalls ? 28 : 0) : 0;

  const colX = hasCalls ? innerX + 490 : innerX;
  const colW = hasCalls ? innerX + innerW - colX : innerW;
  const bothParkGroups = s.activatedParks.length > 0 && s.workedParks.length > 0;
  const parkMaxRows = bothParkGroups ? 2 : hasCalls ? 3 : 4;
  const parkGroups: Array<{ titleKey: string; rows: ReturnType<typeof wrapChips>; h: number }> = [];
  for (const [titleKey, items] of [
    ['scenes.onTheRoad.activatedParks', s.activatedParks],
    ['scenes.onTheRoad.workedParks', s.workedParks],
  ] as Array<[string, string[]]>) {
    if (!items.length) continue;
    const rows = wrapChips(ctx, items, colW, { size: chipSize, family: FONT.mono, padX: 16, gap: chipGap, maxRows: parkMaxRows });
    if (rows.length) parkGroups.push({ titleKey, rows, h: titleH + rows.length * (chipH + 8) });
  }
  const gridRows = s.grids.length
    ? wrapChips(ctx, s.grids, colW, { size: chipSize, family: FONT.mono, padX: 16, gap: chipGap, maxRows: parkMaxRows })
    : [];
  const gridsH = gridRows.length ? titleH + gridRows.length * (chipH + 8) : 0;
  const multiOpLabels = s.multiOps.map((m) => `${m.call} · ${formatInt(lang, m.count)}`);
  const multiOpRows = multiOpLabels.length
    ? wrapChips(ctx, multiOpLabels, colW, { size: chipSize, family: FONT.mono, padX: 16, gap: chipGap, maxRows: parkMaxRows })
    : [];
  const multiOpH = multiOpRows.length ? titleH + multiOpRows.length * (chipH + 8) : 0;
  const colSections: Array<{ titleKey?: string; color: string; rows: ReturnType<typeof wrapChips>; h: number }> = [
    ...parkGroups.map((g) => ({ titleKey: g.titleKey, color: '#0D9488', rows: g.rows, h: g.h })),
    ...(multiOpH > 0 ? [{ titleKey: 'scenes.onTheRoad.multiOps', color: '#F97316', rows: multiOpRows, h: multiOpH }] : []),
    ...(gridsH > 0 ? [{ titleKey: 'scenes.onTheRoad.activationGrids', color: '#2563EB', rows: gridRows, h: gridsH }] : []),
  ];
  const colGap = 36;
  const rightH = colSections.reduce((a, c) => a + c.h, 0) + colGap * Math.max(0, colSections.length - 1);
  const contentH = Math.max(callsH, rightH);
  const topY = innerY + Math.max(0, (innerH - contentH) / 2 - 18);

  if (hasCalls) {
    drawSectionTitle(tr(lang, 'scenes.onTheRoad.portableCalls'), '#F97316', innerX, topY);
    shown.forEach((c, i) => {
      const ry = topY + titleH + i * callRowH;
      drawText(ctx, tr(lang, 'scenes.onTheRoad.times', { n: formatInt(lang, c.count) }), innerX + leftW, ry + 4, {
        size: isZh ? 21 : 17,
        family: isZh ? FONT.serif : FONT.mono,
        weight: 600,
        color: '#F97316',
        align: 'right',
      });
      const callSize = fitSize(ctx, c.call, leftW - 170, 46, FONT.mono, 700, 28);
      drawText(ctx, c.call, innerX, ry, {
        size: callSize,
        family: FONT.mono,
        weight: 700,
        color: C.cream,
      });
      if (c.grids.length) {
        const gs = c.grids.join('  ·  ');
        drawText(ctx, gs, innerX, ry + 58, {
          size: fitSize(ctx, gs, leftW - 16, isZh ? 19 : 16, FONT.mono, 500, 12),
          family: FONT.mono,
          weight: 500,
          color: C.muted,
          alpha: 0.9,
        });
      }
      if (i < shown.length - 1) {
        ctx.save();
        ctx.strokeStyle = 'rgba(15,23,42,0.08)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(innerX, ry + callRowH - 14);
        ctx.lineTo(innerX + leftW, ry + callRowH - 14);
        ctx.stroke();
        ctx.restore();
      }
    });
    if (extraCalls) {
      drawText(
        ctx,
        tr(lang, 'scenes.onTheRoad.moreCalls', { n: extraCalls }),
        innerX,
        topY + titleH + shown.length * callRowH + 4,
        {
          size: isZh ? 17 : 14,
          family: isZh ? FONT.serif : FONT.mono,
          weight: 500,
          color: C.muted,
          alpha: 0.85,
        },
      );
    }
    drawVLine(ctx, colX - 24, topY + 6, innerY + innerH - 44);
  }

  let cursor = topY;
  colSections.forEach((section) => {
    drawSectionTitle(tr(lang, section.titleKey!), section.color, colX, cursor);
    section.rows.forEach((row, ri) => {
      drawChipRow(ctx, row, colX, cursor + titleH + ri * (chipH + 8), chipH, chipGap, chipSize, FONT.mono, section.color);
    });
    cursor += section.h + colGap;
  });

  drawText(ctx, tr(lang, 'scenes.onTheRoad.note'), innerX + innerW, py + ph - 36, {
    size: isZh ? 18 : 14,
    family: isZh ? FONT.serif : FONT.mono,
    weight: 500,
    color: C.muted,
    alpha: 0.8,
    align: 'right',
  });
  ctx.restore();
}

function drawDot(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawVLine(ctx: CanvasRenderingContext2D, x: number, y0: number, y1: number): void {
  if (y1 <= y0) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(15,23,42,0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, y0);
  ctx.lineTo(x, y1);
  ctx.stroke();
  ctx.restore();
}
