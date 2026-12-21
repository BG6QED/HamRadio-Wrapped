import { M, drawEyebrow } from './shared';
import { C, FONT, type SceneEnv, clamp01, easeOutCubic, easeOutQuint, seg } from '../core';
import {
  drawBackdrop,
  drawChrome,
  drawHeading,
  drawParagraph,
  drawText,
  fillRoundRect,
  fitSize,
  strokeRoundRect,
} from '../draw';
import { drawChipRow, wrapChips } from '../roadChips';
import { roadSummary } from '../roadInfo';
import { tr } from '../../lib/i18n';
import { formatInt } from '../../lib/format';

export function drawOnTheRoad(env: SceneEnv): void {
  const { ctx, W, p, data, lang, isZh } = env;
  const s = roadSummary(env);
  drawBackdrop(env, { seed: 277, beaconX: W * 0.82, beaconY: 0.12, warmAlpha: 0.16, coolAlpha: 0.1, rings: false, grid: true });
  if (env.backdropOnly) return;
  drawEyebrow(env);

  drawHeading(env, tr(lang, 'scenes.onTheRoad.title'), M, 194, W - M * 2, {
    baseSize: isZh ? 84 : 62,
    weight: 800,
    family: isZh ? FONT.serif : FONT.display,
    lineHeightRatio: isZh ? 1.24 : 1.12,
  });

  const bodyA = easeOutCubic(seg(p, 0.08, 0.24));
  drawParagraph(ctx, tr(lang, s.bodyKey, s.bodyParams), M, 424, W - M * 2, {
    size: isZh ? 29 : 24,
    family: isZh ? FONT.serif : FONT.sans,
    weight: 500,
    color: C.muted,
    alpha: 0.9 * bodyA,
    lineHeight: isZh ? 45 : 37,
    maxLines: 2,
  });

  // Hero: portable QSOs (or parks when the log only carries POTA activations).
  const he = easeOutQuint(seg(p, 0.1, 0.32));
  if (he > 0) {
    const heroStr = formatInt(lang, s.heroNum);
    const heroSize = fitSize(ctx, heroStr, 520, 134, FONT.display, 800, 72);
    ctx.save();
    ctx.globalAlpha *= clamp01(he);
    ctx.translate(0, (1 - he) * 20);
    drawText(ctx, tr(lang, s.heroLabelKey), M, 558, {
      size: isZh ? 24 : 19,
      family: isZh ? FONT.serif : FONT.mono,
      weight: 600,
      color: C.muted,
      alpha: 0.95,
    });
    drawText(ctx, heroStr, M - 4, 594, {
      size: heroSize,
      family: FONT.display,
      weight: 800,
      color: '#F97316',
    });
    ctx.font = `800 ${heroSize}px ${FONT.display}`;
    const hw = Math.min(ctx.measureText(heroStr).width, 500);
    const pct = data.totalQso > 0 ? Math.round((s.portableQso / data.totalQso) * 100) : 0;
    drawText(
      ctx,
      s.heroIsParks
        ? tr(lang, s.heroSubKey, s.heroSubParams)
        : tr(lang, 'scenes.onTheRoad.heroShare', { pct }),
      M + hw + 16,
      594 + heroSize * 0.58,
      {
        size: isZh ? 28 : 22,
        family: isZh ? FONT.serif : FONT.mono,
        weight: 600,
        color: '#F97316',
        alpha: 0.9,
      },
    );
    ctx.restore();
  }

  // Stat tiles: portable calls / activated grids / activated parks / worked parks.
  const tiles: Array<{ label: string; value: string; color: string }> = [
    { label: tr(lang, 'scenes.onTheRoad.portableCalls'), value: formatInt(lang, s.calls.length), color: '#F97316' },
    { label: tr(lang, 'scenes.onTheRoad.activationGrids'), value: formatInt(lang, s.grids.length), color: '#2563EB' },
  ];
  if (s.activatedParks.length) {
    tiles.push({
      label: tr(lang, 'scenes.onTheRoad.activatedParks'),
      value: formatInt(lang, s.activatedParks.length),
      color: '#0D9488',
    });
  }
  if (s.workedParks.length) {
    tiles.push({
      label: tr(lang, 'scenes.onTheRoad.workedParks'),
      value: formatInt(lang, s.workedParks.length),
      color: '#0D9488',
    });
  }
  const te = easeOutQuint(seg(p, 0.16, 0.36));
  if (te > 0) {
    const gap = 16;
    const tileW = (W - M * 2 - gap * (tiles.length - 1)) / tiles.length;
    const tileY = 760;
    const tileH = 168;
    ctx.save();
    ctx.globalAlpha *= clamp01(te);
    ctx.translate(0, (1 - te) * 22);
    tiles.forEach((tile, i) => {
      const tx = M + i * (tileW + gap);
      fillRoundRect(ctx, tx, tileY, tileW, tileH, 28, 'rgba(255,255,255,0.82)');
      strokeRoundRect(ctx, tx, tileY, tileW, tileH, 28, 'rgba(15,23,42,0.09)', 1.2);
      fillRoundRect(ctx, tx + 24, tileY + 28, 28, 5, 2.5, tile.color);
      drawText(ctx, tile.label, tx + 24, tileY + 46, {
        size: fitSize(ctx, tile.label, tileW - 40, isZh ? 22 : 15, isZh ? FONT.serif : FONT.mono, 600, 11),
        family: isZh ? FONT.serif : FONT.mono,
        weight: 600,
        color: C.muted,
        alpha: 0.95,
      });
      const vs = fitSize(ctx, tile.value, tileW - 48, 56, FONT.display, 800, 28);
      drawText(ctx, tile.value, tx + 24, tileY + 86, {
        size: vs,
        family: FONT.display,
        weight: 800,
        color: C.cream,
      });
    });
    ctx.restore();
  }

  // Journey log panel: portable calls, activated parks, worked parks, activated grids.
  const panelX = M;
  const panelY = 960;
  const pad = 32;
  const innerW = W - M * 2 - pad * 2;
  const chipSize = isZh ? 21 : 17;
  const chipH = 40;
  const chipGap = 10;
  const titleH = 34;
  const rowStep = chipH + 8;
  const callRowH = 80;
  const shownCalls = s.calls.slice(0, 4);
  const callsSecH = s.calls.length
    ? titleH + shownCalls.length * callRowH + (s.calls.length > shownCalls.length ? 28 : 0)
    : 0;
  const multiOpLabels = s.multiOps.map((m) => `${m.call} · ${formatInt(lang, m.count)}`);
  const multiOpRows = multiOpLabels.length
    ? wrapChips(ctx, multiOpLabels, innerW, { size: chipSize, family: FONT.mono, padX: 16, gap: chipGap, maxRows: 2 })
    : [];
  const multiOpSecH = multiOpRows.length ? titleH + multiOpRows.length * rowStep : 0;
  const bothParkGroups = s.activatedParks.length > 0 && s.workedParks.length > 0;
  const parkMaxRows = bothParkGroups ? 1 : 2;
  const parkGroups: Array<{ titleKey: string; rows: ReturnType<typeof wrapChips>; h: number }> = [];
  for (const [titleKey, items] of [
    ['scenes.onTheRoad.activatedParks', s.activatedParks],
    ['scenes.onTheRoad.workedParks', s.workedParks],
  ] as Array<[string, string[]]>) {
    if (!items.length) continue;
    const rows = wrapChips(ctx, items, innerW, { size: chipSize, family: FONT.mono, padX: 16, gap: chipGap, maxRows: parkMaxRows });
    if (rows.length) parkGroups.push({ titleKey, rows, h: titleH + rows.length * rowStep });
  }
  const gridRows = s.grids.length
    ? wrapChips(ctx, s.grids, innerW, { size: chipSize, family: FONT.mono, padX: 16, gap: chipGap, maxRows: 2 })
    : [];
  const gridsSecH = gridRows.length ? titleH + gridRows.length * rowStep : 0;

  const sectionHeights = [callsSecH, multiOpSecH, ...parkGroups.map((g) => g.h), gridsSecH].filter((h) => h > 0);
  const sectionGap = 26;
  const baseH = pad * 2 + sectionHeights.reduce((a, c) => a + c, 0) + sectionGap * Math.max(0, sectionHeights.length - 1);
  const panelH = Math.max(470, baseH);
  const extra = panelH - baseH;
  const nSec = sectionHeights.length;
  const topOffset = nSec <= 1 ? extra * 0.5 : extra * 0.35;
  const between = sectionGap + (nSec > 1 ? (extra * 0.65) / (nSec - 1) : 0);

  const pe = easeOutQuint(seg(p, 0.24, 0.46));
  if (pe > 0 && nSec > 0) {
    ctx.save();
    ctx.globalAlpha *= clamp01(pe);
    ctx.translate(0, (1 - pe) * 22);
    fillRoundRect(ctx, panelX, panelY, W - M * 2, panelH, 28, 'rgba(255,255,255,0.82)');
    strokeRoundRect(ctx, panelX, panelY, W - M * 2, panelH, 28, 'rgba(15,23,42,0.09)', 1.2);
    const innerX = panelX + pad;
    const drawSectionTitle = (label: string, color: string, y: number) => {
      fillRoundRect(ctx, innerX, y + 6, 12, 12, 3, color);
      drawText(ctx, label, innerX + 24, y, {
        size: isZh ? 23 : 18,
        family: isZh ? FONT.serif : FONT.sans,
        weight: 600,
        color: C.muted,
        alpha: 0.95,
      });
    };
    let cursor = panelY + pad + topOffset;
    const advance = () => {
      cursor += between;
    };

    if (callsSecH > 0) {
      drawSectionTitle(tr(lang, 'scenes.onTheRoad.portableCalls'), '#F97316', cursor);
      const rowsY = cursor + titleH;
      shownCalls.forEach((c, i) => {
        const ry = rowsY + i * callRowH;
        drawText(ctx, tr(lang, 'scenes.onTheRoad.times', { n: formatInt(lang, c.count) }), innerX + innerW, ry + 4, {
          size: isZh ? 22 : 18,
          family: isZh ? FONT.serif : FONT.mono,
          weight: 600,
          color: '#F97316',
          align: 'right',
        });
        const callSize = fitSize(ctx, c.call, innerW - 170, 38, FONT.mono, 700, 24);
        drawText(ctx, c.call, innerX, ry, {
          size: callSize,
          family: FONT.mono,
          weight: 700,
          color: C.cream,
        });
        if (c.grids.length) {
          const gs = c.grids.join('  ·  ');
          drawText(ctx, gs, innerX, ry + 46, {
            size: fitSize(ctx, gs, innerW - 20, isZh ? 18 : 16, FONT.mono, 500, 12),
            family: FONT.mono,
            weight: 500,
            color: C.muted,
            alpha: 0.9,
          });
        }
        if (i < shownCalls.length - 1) {
          ctx.save();
          ctx.strokeStyle = 'rgba(15,23,42,0.08)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(innerX, ry + callRowH - 14);
          ctx.lineTo(innerX + innerW, ry + callRowH - 14);
          ctx.stroke();
          ctx.restore();
        }
      });
      if (s.calls.length > shownCalls.length) {
        drawText(
          ctx,
          tr(lang, 'scenes.onTheRoad.moreCalls', { n: s.calls.length - shownCalls.length }),
          innerX,
          rowsY + shownCalls.length * callRowH + 4,
          {
            size: isZh ? 18 : 15,
            family: isZh ? FONT.serif : FONT.mono,
            weight: 500,
            color: C.muted,
            alpha: 0.85,
          },
        );
      }
      cursor += callsSecH;
      advance();
    }
    if (multiOpSecH > 0) {
      drawSectionTitle(tr(lang, 'scenes.onTheRoad.multiOps'), '#F97316', cursor);
      multiOpRows.forEach((row, ri) => {
        drawChipRow(ctx, row, innerX, cursor + titleH + ri * rowStep, chipH, chipGap, chipSize, FONT.mono, '#F97316');
      });
      cursor += multiOpSecH;
      advance();
    }
    parkGroups.forEach((group) => {
      drawSectionTitle(tr(lang, group.titleKey), '#0D9488', cursor);
      group.rows.forEach((row, ri) => {
        drawChipRow(ctx, row, innerX, cursor + titleH + ri * rowStep, chipH, chipGap, chipSize, FONT.mono, '#0D9488');
      });
      cursor += group.h;
      advance();
    });
    if (gridsSecH > 0) {
      drawSectionTitle(tr(lang, 'scenes.onTheRoad.activationGrids'), '#2563EB', cursor);
      gridRows.forEach((row, ri) => {
        drawChipRow(ctx, row, innerX, cursor + titleH + ri * rowStep, chipH, chipGap, chipSize, FONT.mono, '#2563EB');
      });
    }
    ctx.restore();
  }

  drawChrome(env);
}
