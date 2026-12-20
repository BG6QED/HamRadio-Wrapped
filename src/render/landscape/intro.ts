import { M, TAU, gradientFor, kicker, panel, pill, statTile, themeOf, wideBackdrop, wideBody, wideChrome, wideTitle } from './shared';
import { FONT, type SceneEnv, clamp01, easeOutCubic, easeOutQuint, hexToRgba, seg } from '../core';
import { drawGlowDot, drawHeroNumber, fillRoundRect, fitSize, roundRectPath } from '../draw';
import { tr } from '../../lib/i18n';
import { formatInt, formatPeriod } from '../../lib/format';

/* ------------------------------------------------------------------ */
/* 01 · Intro                                                          */
/* ------------------------------------------------------------------ */

export function drawIntroWide(env: SceneEnv): void {
  const { ctx, p, data, lang, isZh } = env;
  const theme = themeOf(env);
  wideBackdrop(env);
  if (env.backdropOnly) return;
  wideChrome(env);
  kicker(env, tr(lang, 'scenes.intro.kicker'));

  const win = data.window;
  const yearText = win.kind === 'year' && win.year ? String(win.year) : String(win.anchorYear);
  const ye = easeOutQuint(seg(p, 0.02, 0.26));
  ctx.save();
  ctx.globalAlpha = clamp01(0.15 + ye);
  ctx.translate(0, (1 - ye) * 34);
  const yearSize = fitSize(ctx, yearText, 760, isZh ? 290 : 280, FONT.sans, 800, 130);
  drawHeroNumber(ctx, yearText, M - 8, 186, yearSize, { fill: gradientFor(ctx, theme, 190, 190 + yearSize) });
  ctx.restore();
  fillRoundRect(ctx, M + 4, 186 + 260, 60, 5, 2.5, hexToRgba(theme.accent, 0.85 * ye));
  if (win.kind === 'custom') {
    pill(ctx, formatPeriod(win, lang), M + 84, 286, theme, { alpha: easeOutCubic(seg(p, 0.08, 0.22)) });
  }

  const te = easeOutCubic(seg(p, 0.12, 0.32));
  ctx.save();
  ctx.globalAlpha = clamp01(te);
  ctx.translate(0, (1 - te) * 22);
  const titleEnd = wideTitle(env, tr(lang, data.lowVolume ? 'scenes.intro.lowTitle' : 'scenes.intro.title'), M, 468, 740, { base: isZh ? 70 : 60, max: 78 });
  const be = easeOutCubic(seg(p, 0.2, 0.4));
  const period = formatPeriod(win, lang);
  wideBody(
    env,
    tr(lang, data.lowVolume ? 'scenes.intro.lowBody' : 'scenes.intro.body', { period, count: formatInt(lang, data.totalQso) }),
    M,
    titleEnd + 26,
    730,
    { alpha: be, size: isZh ? 25 : 22 },
  );
  ctx.restore();

  // Operator + period pills along the bottom of the left column.
  const pe = easeOutCubic(seg(p, 0.3, 0.46));
  ctx.save();
  ctx.globalAlpha = clamp01(pe);
  if (data.operator || data.stationCall) {
    pill(ctx, `${tr(lang, 'scenes.intro.operator')}  ${data.operator || data.stationCall}`, M, 850, theme);
  }
  pill(ctx, formatPeriod(win, lang), M + (data.operator || data.stationCall ? 278 : 0), 850, theme, { filled: true });
  ctx.restore();

  // Right: one white data panel with a live signal and four headline numbers.
  const px = 884;
  const py = 168;
  const pw = 940;
  const ph = 784;
  const pa = easeOutCubic(seg(p, 0.06, 0.3));
  panel(ctx, px, py, pw, ph, { alpha: pa });
  ctx.save();
  ctx.globalAlpha *= clamp01(pa);
  ctx.translate(0, (1 - pa) * 26);
  ctx.beginPath();
  roundRectPath(ctx, px + 26, py + 26, pw - 52, 274, 26);
  ctx.clip();
  const cy = py + 168;
  for (let i = 0; i < 5; i++) {
    const isMain = i === 2;
    const baseY = cy + (i - 2) * 34;
    const amp = isMain ? 54 : 28 - Math.abs(i - 2) * 5;
    const phase = p * TAU * 0.9 + i * 1.15;
    const grad = ctx.createLinearGradient(px + 26, 0, px + pw - 26, 0);
    grad.addColorStop(0, hexToRgba(theme.accent, 0));
    grad.addColorStop(0.18, hexToRgba(isMain ? theme.accent : theme.tintA, isMain ? 0.75 : 0.5));
    grad.addColorStop(0.5, hexToRgba(isMain ? theme.accent : theme.tintA, isMain ? 0.95 : 0.65));
    grad.addColorStop(0.82, hexToRgba(isMain ? theme.accent2 : theme.tintA, isMain ? 0.75 : 0.5));
    grad.addColorStop(1, hexToRgba(theme.accent2, 0));
    ctx.strokeStyle = grad;
    ctx.lineWidth = isMain ? 3.5 : 1.6;
    ctx.beginPath();
    for (let s = 0; s <= 90; s++) {
      const x = px + 26 + (s / 90) * (pw - 52);
      const y =
        baseY +
        Math.sin((s / 90) * 9.5 + phase) * amp * (0.55 + 0.45 * Math.sin(p * Math.PI)) +
        Math.sin((s / 90) * 23 - phase * 0.6) * (isMain ? 10 : 4);
      if (s === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  const dotX = px + 26 + ((p * 0.85 + 0.12) % 1) * (pw - 52);
  const dotY = cy + Math.sin((dotX - px - 26) * 0.018 + p * TAU * 0.9 + 2 * 1.15) * 54;
  drawGlowDot(ctx, dotX, dotY, 7, theme.accent, 0.95);
  ctx.restore();

  // Four stat tiles.
  const tiles: Array<[string, string, string]> = [
    [formatInt(lang, data.totalQso), tr(lang, 'landing.statQso'), theme.accent],
    [formatInt(lang, data.uniqueCalls), tr(lang, 'common.calls'), theme.accent2],
    [formatInt(lang, data.dxccCount), 'DXCC', '#0EA5E9'],
    [formatInt(lang, data.activeDays), tr(lang, 'scenes.heatmap.activeDay'), '#10B981'],
  ];
  const gap = 20;
  const tw = (pw - 88 - gap) / 2;
  const th = 168;
  const ty0 = py + 330;
  tiles.forEach(([value, label, color], i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const a = easeOutCubic(seg(p, 0.04 + i * 0.035, 0.2 + i * 0.035));
    statTile(ctx, px + 44 + col * (tw + gap), ty0 + row * (th + gap), tw, th, value, label, color, pa * a);
  });
}
