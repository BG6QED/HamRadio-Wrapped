import {
  geoGraticule10,
  geoInterpolate,
  geoNaturalEarth1,
  geoOrthographic,
  geoPath,
  type GeoProjection,
} from 'd3-geo';
import type { Feature, LineString } from 'geojson';
import {
  C,
  FONT,
  WORLD,
  clamp01,
  easeInOutCubic,
  easeOutCubic,
  easeOutQuint,
  hexToRgba,
  lerp,
  seg,
  type SceneEnv,
} from './core';
import {
  amberGradient,
  drawBackdrop,
  drawChrome,
  drawGlow,
  drawGlowDot,
  drawHairline,
  drawHeading,
  drawHeroNumber,
  drawParagraph,
  drawPill,
  drawRadioRings,
  drawSignalMark,
  drawText,
  fillRoundRect,
  fitSize,
  measureTracked,
  setFont,
  spacedText,
  strokeRoundRect,
} from './draw';
import { tr } from '../lib/i18n';
import {
  distanceParts,
  formatDate,
  formatDistance,
  formatInt,
  formatMonthName,
  formatMonthShort,
  formatPeriod,
  hourPeriodKey,
  isoToMs,
} from '../lib/format';
import { localizePlace } from '../lib/countries';
import { clamp, geoMidpoint } from '../lib/geo';
import { drawDaySpiral } from './wave';

const M = 84;

function drawEyebrow(env: SceneEnv, override?: string): void {
  const { ctx, lang, scene, sceneIdx } = env;
  const label = tr(lang, `scenes.${scene.id}.label`);
  spacedText(ctx, env.isZh ? label : label.toUpperCase(), M, 140, {
    size: 21,
    tracking: 3.2,
    color: C.amber,
    alpha: 0.94,
    family: FONT.mono,
    weight: 600,
  });
  void sceneIdx;
  if (override) void override;
}

function countryOf(country: string | undefined, env: SceneEnv, call?: string): string | undefined {
  return localizePlace(country, call, env.lang);
}

function countUp(target: number, p: number, start = 0.06, end = 0.32): number {
  return Math.round(target * easeOutCubic(seg(p, start, end)));
}

function drawCallLabel(
  env: SceneEnv,
  call: string,
  country: string | undefined,
  x: number,
  y: number,
  opts: { size?: number; align?: CanvasTextAlign; subSize?: number; color?: string; alpha?: number } = {},
): void {
  const { ctx } = env;
  const { size = 34, align = 'left', subSize = 22, color = C.amber, alpha = 1 } = opts;
  const sub = countryOf(country, env, call);
  setFont(ctx, 700, size, FONT.mono);
  const callW = ctx.measureText(call).width;
  let subW = 0;
  if (sub) {
    setFont(ctx, 500, subSize, FONT.serif);
    subW = ctx.measureText(` · ${sub}`).width;
  }
  const total = callW + subW;
  let sx = x;
  if (align === 'center') sx = x - total / 2;
  else if (align === 'right') sx = x - total;
  drawText(ctx, call, sx, y, { size, family: FONT.mono, weight: 700, color, alpha, align: 'left' });
  if (sub) {
    drawText(ctx, ` · ${sub}`, sx + callW, y + (size - subSize) * 0.62, {
      size: subSize,
      family: FONT.serif,
      weight: 500,
      color: C.cream,
      alpha: 0.68 * alpha,
      align: 'left',
    });
  }
}

/* ------------------------------------------------------------------ */
/* 0 · Intro                                                           */
/* ------------------------------------------------------------------ */

function drawWaveField(env: SceneEnv, centerY: number): void {
  const { ctx, W, p } = env;
  const t = p * Math.PI * 2;
  const lines = 5;
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < lines; i++) {
    const isMain = i === 2;
    const baseY = centerY + (i - 2) * 44;
    const amp = isMain ? 72 : 42 - Math.abs(i - 2) * 8;
    const freq = isMain ? 0.0082 : 0.0058 + i * 0.0011;
    const phase = t * (0.8 + i * 0.07) + i * 1.18;
    const grad = ctx.createLinearGradient(0, 0, W, 0);
    grad.addColorStop(0, 'rgba(37,99,235,0)');
    grad.addColorStop(0.16, hexToRgba(isMain ? '#2563EB' : '#93C5FD', isMain ? 0.22 : 0.12));
    grad.addColorStop(0.5, hexToRgba(isMain ? '#3B82F6' : '#BFDBFE', isMain ? 0.95 : 0.26));
    grad.addColorStop(0.84, hexToRgba(isMain ? '#2563EB' : '#93C5FD', isMain ? 0.22 : 0.12));
    grad.addColorStop(1, 'rgba(37,99,235,0)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = isMain ? 4 : 1.7;
    ctx.shadowColor = 'rgba(37,99,235,0.55)';
    ctx.shadowBlur = isMain ? 22 : 0;
    ctx.beginPath();
    const steps = 96;
    for (let s = 0; s <= steps; s++) {
      const x = (s / steps) * W;
      const envY = 0.55 + 0.45 * Math.sin(p * Math.PI + i * 0.3);
      const y =
        baseY +
        Math.sin(x * freq + phase) * amp * envY +
        Math.sin(x * freq * 2.37 - phase * 0.6 + i) * (isMain ? 15 : 8);
      if (s === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.shadowBlur = 0;
  // A travelling packet of light along the main wave.
  const px = ((p * 1.35 + 0.12) % 1) * W;
  const py =
    centerY +
    Math.sin(px * 0.0082 + t * 0.8 + 2 * 1.18) * 72 * (0.55 + 0.45 * Math.sin(p * Math.PI + 2 * 0.3)) +
    Math.sin(px * 0.0082 * 2.37 - t * 0.8 * 0.6 + 2) * 15;
  drawGlowDot(ctx, px, py, 7, C.amber, 0.95);
  ctx.restore();
}

export function drawIntro(env: SceneEnv): void {
  const { ctx, W, H, p, data, lang, isZh } = env;
  drawBackdrop(env, {
    seed: 11,
    beaconX: W * 0.86,
    beaconY: H * 0.18,
    warmAlpha: 0.2,
    coolAlpha: 0.07,
    rings: true,
    ringBase: 150,
    ringCount: 5,
    grid: false,
    grain: 0.075,
  });
  if (env.backdropOnly) return;

  // Drifting callsigns, like distant stations passing through the band.
  const calls = [...data.relation.contacts.keys()].slice(0, 32);
  const rnd = (i: number) => {
    const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
  ctx.save();
  calls.forEach((call, i) => {
    const speed = 28 + rnd(i + 3) * 55;
    const baseX = rnd(i) * (W + 260) - 130;
    const x = ((baseX + p * speed + 130) % (W + 260)) - 130;
    const y = 190 + rnd(i + 9) * (H - 420);
    const alpha = 0.065 + rnd(i + 21) * 0.075;
    drawText(ctx, call, x, y, { size: 22 + Math.floor(rnd(i + 5) * 3) * 4, family: FONT.mono, weight: 600, color: C.cream, alpha });
  });
  ctx.restore();

  // Top bar
  drawSignalMark(ctx, M + 14, 86, 34, C.amber, 0.95);
  spacedText(ctx, 'HAM RADIO WRAPPED', M + 46, 74, { size: 20, tracking: 3.6, color: C.cream, alpha: 0.78, weight: 600 });
  if (data.operator) {
    drawPill(ctx, data.operator, W - M, 64, {
      size: 20,
      align: 'right',
      dotColor: C.amber,
      bg: 'rgba(15,23,42,0.055)',
      tracking: 2,
    });
  }

  // Kicker
  const k = easeOutCubic(seg(p, 0.02, 0.14));
  spacedText(ctx, tr(lang, 'scenes.intro.kicker'), M, 158, {
    size: 22,
    tracking: 4.6,
    color: C.amber,
    alpha: 0.94 * k,
    family: FONT.mono,
  });

  // Giant year
  const window = data.window;
  const yearText = window.kind === 'year' && window.year ? String(window.year) : String(window.anchorYear);
  const ye = easeOutQuint(seg(p, 0.04, 0.24));
  ctx.save();
  ctx.translate(0, (1 - ye) * 44);
  ctx.globalAlpha = clamp01(0.1 + ye);
  const yearSize = fitSize(ctx, yearText, W - M * 2 + 10, isZh ? 306 : 300, FONT.display, 800, 120);
  drawHeroNumber(ctx, yearText, M - 10, 198, yearSize, {
    fill: amberGradient(ctx, 200, 200 + yearSize),
  });
  ctx.restore();

  fillRoundRect(ctx, M + 4, 538, 64, 6, 3, hexToRgba(C.amber, 0.9 * ye));
  if (window.kind === 'custom') {
    drawPill(ctx, formatPeriod(window, lang), M + 88, 522, {
      size: 21,
      height: 42,
      bg: 'rgba(37,99,235,0.12)',
      border: 'rgba(37,99,235,0.35)',
      color: C.amber,
    });
  }

  // Headline
  const titleTop = window.kind === 'custom' ? 565 : 548;
  const te = easeOutCubic(seg(p, 0.12, 0.3));
  ctx.save();
  ctx.globalAlpha = clamp01(te);
  ctx.translate(0, (1 - te) * 28);
  drawHeading(env, tr(lang, data.lowVolume ? 'scenes.intro.lowTitle' : 'scenes.intro.title'), M, titleTop, W - M * 2, {
    baseSize: isZh ? 86 : 70,
    minSize: 46,
    weight: 800,
    family: isZh ? FONT.serif : FONT.display,
    lineHeightRatio: isZh ? 1.24 : 1.12,
  });
  ctx.restore();

  // Flowing waveforms
  drawWaveField(env, 962);

  // Narrative copy
  const be = easeOutCubic(seg(p, 0.24, 0.42));
  const period = formatPeriod(window, lang);
  const bodyText = tr(lang, data.lowVolume ? 'scenes.intro.lowBody' : 'scenes.intro.body', {
    period,
    count: formatInt(lang, data.totalQso),
  });
  drawParagraph(ctx, bodyText, M, 1128, 880, {
    size: isZh ? 37 : 30,
    weight: 500,
    family: FONT.serif,
    color: C.cream,
    alpha: 0.9 * be,
    lineHeight: isZh ? 61 : 48,
  });

  // Operator line
  const oe = easeOutCubic(seg(p, 0.36, 0.52));
  drawHairline(ctx, M, 1448, W - M, 1448, C.line, 1.2, 0.8 * oe);
  spacedText(ctx, tr(lang, 'scenes.intro.operator').toUpperCase(), M, 1474, {
    size: 18,
    tracking: 3,
    color: C.muted,
    alpha: 0.8 * oe,
    family: FONT.mono,
  });
  drawText(ctx, data.operator || '—', M, 1504, {
    size: 42,
    family: FONT.mono,
    weight: 700,
    color: C.cream,
    alpha: oe,
  });
  if (data.myGrid) {
    spacedText(ctx, data.myGrid, W - M, 1516, { size: 24, tracking: 4, color: C.amber, alpha: 0.85 * oe, align: 'right' });
  }

  // Play cue
  const ce = easeOutCubic(seg(p, 0.44, 0.62));
  const pulse = 0.5 + 0.5 * Math.sin(p * Math.PI * 6);
  drawGlow(ctx, M + 34, 1668, 70, C.amber, 0.18 * ce);
  ctx.save();
  ctx.globalAlpha = clamp01(ce);
  ctx.beginPath();
  ctx.arc(M + 34, 1668, 32, 0, Math.PI * 2);
  ctx.fillStyle = C.amber;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(M + 34, 1668, 32 + 14 * pulse, 0, Math.PI * 2);
  ctx.strokeStyle = hexToRgba(C.amber, 0.3 * (1 - pulse));
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(M + 26, 1651);
  ctx.lineTo(M + 46, 1668);
  ctx.lineTo(M + 26, 1685);
  ctx.closePath();
  ctx.fillStyle = C.ink;
  ctx.fill();
  drawText(ctx, tr(lang, 'scenes.intro.scroll'), M + 86, 1652, {
    size: isZh ? 30 : 27,
    family: FONT.serif,
    weight: 600,
    color: C.cream,
    alpha: 0.9,
  });
  ctx.restore();

  // Bottom sign-off
  drawHairline(ctx, M, 1818, W - M, 1818, C.line, 1, 0.7);
  spacedText(ctx, 'A YEAR ON THE AIR', M, 1838, { size: 16, tracking: 3.4, color: C.muted, alpha: 0.75, family: FONT.mono });
  spacedText(ctx, `${window.kind === 'year' ? window.year : window.label} · LOCAL EDITION`, W - M, 1838, {
    size: 16,
    tracking: 3.4,
    color: C.muted,
    alpha: 0.75,
    family: FONT.mono,
    align: 'right',
  });
}

/* ------------------------------------------------------------------ */
/* 1 · Old friends                                                     */
/* ------------------------------------------------------------------ */

export function drawOldFriends(env: SceneEnv): void {
  const { ctx, W, H, p, data, lang, isZh } = env;
  const top = data.topFriend;
  if (!top) return;
  drawBackdrop(env, { seed: 21, beaconX: W * 0.85, beaconY: H * 0.12, warmAlpha: 0.16 });
  if (env.backdropOnly) return;
  drawEyebrow(env);

  drawHeading(env, tr(lang, 'scenes.oldFriends.title'), M, 200, W - M * 2, {
    baseSize: isZh ? 88 : 72,
    weight: 800,
    family: isZh ? FONT.serif : FONT.display,
    lineHeightRatio: isZh ? 1.24 : 1.12,
  });

  // Hero count
  const count = countUp(data.oldFriends.length, p, 0.08, 0.34);
  drawHeroNumber(ctx, String(count), M - 4, 482, 230, { fill: amberGradient(ctx, 490, 720) });
  setFont(ctx, 800, 230, FONT.display);
  const numW = ctx.measureText(String(data.oldFriends.length)).width;
  drawParagraph(ctx, tr(lang, 'scenes.oldFriends.unit'), M + numW + 26, 524, 340, {
    size: isZh ? 36 : 30,
    weight: 600,
    family: FONT.serif,
    color: C.cream,
    alpha: 0.92 * easeOutCubic(seg(p, 0.14, 0.34)),
    lineHeight: isZh ? 56 : 42,
  });

  drawParagraph(ctx, tr(lang, 'scenes.oldFriends.body', { count: formatInt(lang, data.oldFriends.length) }), M, 772, 860, {
    size: isZh ? 34 : 29,
    weight: 500,
    family: FONT.serif,
    color: C.cream,
    alpha: 0.82 * easeOutCubic(seg(p, 0.16, 0.34)),
    lineHeight: isZh ? 52 : 44,
  });

  // Echo field: every friend gets a row of twelve months. Any month you
  // met in answers with concentric ripples, sized by how often you met.
  const rows = Math.min(5, data.oldFriends.length);
  const panelX = M - 12;
  const panelW = W - (M - 12) * 2;
  const panelY = 884;
  const rowH = 58;
  const innerL = panelX + 34;
  const innerR = panelX + panelW - 34;
  const chartX1 = 306;
  const chartX2 = innerR - 70;
  const colW = (chartX2 - chartX1) / 12;
  const axisTop = panelY + 80;
  const panelH = 80 + rows * rowH + 24;
  const panelIn = easeOutCubic(seg(p, 0.12, 0.32));

  ctx.save();
  ctx.globalAlpha *= panelIn;
  ctx.shadowColor = 'rgba(15,23,42,0.10)';
  ctx.shadowBlur = 36;
  ctx.shadowOffsetY = 14;
  fillRoundRect(ctx, panelX, panelY, panelW, panelH, 24, 'rgba(255,255,255,0.78)');
  ctx.restore();
  ctx.save();
  ctx.globalAlpha *= panelIn;
  strokeRoundRect(ctx, panelX, panelY, panelW, panelH, 24, 'rgba(255,255,255,0.9)', 1.6);
  strokeRoundRect(ctx, panelX + 1, panelY + 1, panelW - 2, panelH - 2, 23, 'rgba(15,23,42,0.06)', 1);
  ctx.restore();

  const startMs = data.window.startMs;
  const span = Math.max(1, data.window.endMs - startMs - 1);
  const colOf = (iso: string) => Math.max(0, Math.min(11, Math.floor(((isoToMs(iso) - startMs) / span) * 12)));

  // Header + month axis. Columns light up as the echo sweep passes them.
  const sweep = easeInOutCubic(seg(p, 0.2, 0.64));
  const sweepCols = sweep * 12;
  ctx.save();
  ctx.globalAlpha *= panelIn;
  spacedText(ctx, tr(lang, 'scenes.oldFriends.timeline').toUpperCase(), innerL, panelY + 26, {
    size: 17,
    tracking: 2.8,
    color: C.muted,
    alpha: 0.9,
  });
  if (data.window.kind === 'year' && data.window.year) {
    for (let m = 0; m < 12; m++) {
      const mx = chartX1 + (m + 0.5) * colW;
      const passed = easeOutCubic(clamp01((sweepCols - m) / 1.3));
      drawText(ctx, lang !== 'en' ? `${m + 1}月` : formatMonthShort(lang, m), mx, axisTop - 22, {
        size: 15,
        family: FONT.mono,
        weight: 600,
        color: passed > 0.5 ? C.cream : C.muted,
        alpha: 0.45 + 0.5 * passed,
        align: 'center',
      });
    }
  } else {
    for (const m of [0, 3, 6, 9, 11]) {
      const mx = chartX1 + (m + 0.5) * colW;
      const tickMs = startMs + (span * (m + 0.5)) / 12;
      const passed = easeOutCubic(clamp01((sweepCols - m) / 1.3));
      drawText(ctx, formatDate(new Date(tickMs).toISOString().slice(0, 10), lang, 'compact'), mx, axisTop - 22, {
        size: 14,
        family: FONT.mono,
        weight: 600,
        color: passed > 0.5 ? C.cream : C.muted,
        alpha: 0.45 + 0.5 * passed,
        align: 'center',
      });
    }
  }
  ctx.restore();

  // Rows of echoes
  for (let r = 0; r < rows; r++) {
    const call = data.oldFriends[r];
    const profile = data.relation.contacts.get(call);
    if (!profile) continue;
    const rowTop = axisTop + r * rowH;
    const cy = rowTop + rowH / 2 + 2;
    const isTop = r === 0;
    const rowIn = easeOutCubic(seg(p, 0.16 + r * 0.025, 0.32 + r * 0.025));
    if (rowIn <= 0) continue;
    const accent = isTop ? C.amber : C.honey;

    // Soft band behind the hero row.
    if (isTop) {
      ctx.save();
      ctx.globalAlpha *= rowIn;
      fillRoundRect(ctx, innerL - 12, rowTop + 4, innerR - innerL + 24, rowH - 8, 14, 'rgba(37,99,235,0.05)');
      ctx.restore();
    }

    // Labels
    ctx.save();
    ctx.globalAlpha *= rowIn;
    const slide = (1 - rowIn) * 12;
    drawText(ctx, call, innerL - slide, cy + (isTop ? -2 : 7), {
      size: isTop ? 27 : 21,
      family: FONT.mono,
      weight: 700,
      color: isTop ? C.amber : C.cream,
      alpha: isTop ? 1 : 0.82,
    });
    const c = countryOf(profile.country, env, profile.call);
    if (c && isTop) {
      drawText(ctx, c, innerL, cy + 22, {
        size: 16,
        family: FONT.serif,
        weight: 500,
        color: C.muted,
        alpha: 0.9,
      });
    }
    drawText(ctx, tr(lang, 'scenes.oldFriends.times', { count: profile.totalCount }), innerR, cy + (isTop ? 8 : 7), {
      size: isTop ? 23 : 19,
      family: FONT.mono,
      weight: isTop ? 700 : 600,
      color: isTop ? C.amber : C.muted,
      alpha: isTop ? 1 : 0.88,
      align: 'right',
    });
    ctx.restore();

    // Monthly echoes
    const perCol = new Array<number>(12).fill(0);
    for (const [date, cnt] of Object.entries(profile.dateCounts)) perCol[colOf(date)] += cnt;
    for (let m = 0; m < 12; m++) {
      const mx = chartX1 + (m + 0.5) * colW;
      const cnt = perCol[m];
      ctx.save();
      ctx.globalAlpha *= rowIn;
      if (cnt <= 0) {
        ctx.beginPath();
        ctx.arc(mx, cy, 1.7, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(100,116,139,0.28)';
        ctx.fill();
        ctx.restore();
        continue;
      }
      const appear = easeOutCubic(clamp01((sweepCols - m) / 1.3));
      if (appear <= 0.01) {
        ctx.restore();
        continue;
      }
      const R = (4.6 + Math.min(5, cnt) * 2.55) * (0.35 + 0.65 * appear);
      ctx.globalAlpha *= appear;

      // Soft halo
      const haloR = R + (isTop ? 9 : 6);
      const hg = ctx.createRadialGradient(mx, cy, 0, mx, cy, haloR);
      hg.addColorStop(0, hexToRgba(accent, isTop ? 0.16 : 0.1));
      hg.addColorStop(1, hexToRgba(accent, 0));
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.arc(mx, cy, haloR, 0, Math.PI * 2);
      ctx.fill();

      // Outer echo ring
      ctx.beginPath();
      ctx.arc(mx, cy, R, 0, Math.PI * 2);
      ctx.strokeStyle = hexToRgba(accent, isTop ? 0.95 : 0.82);
      ctx.lineWidth = isTop ? 2.5 : 2.1;
      if (isTop) {
        ctx.shadowColor = hexToRgba(accent, 0.5);
        ctx.shadowBlur = 8;
      }
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Inner echo ring
      ctx.beginPath();
      ctx.arc(mx, cy, R * 0.56, 0, Math.PI * 2);
      ctx.strokeStyle = hexToRgba(accent, 0.36);
      ctx.lineWidth = 1.3;
      ctx.stroke();

      // Core bead
      ctx.beginPath();
      ctx.arc(mx, cy, 4.6, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.96)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(mx, cy, 3.1, 0, Math.PI * 2);
      ctx.fillStyle = accent;
      ctx.fill();

      // Quiet sonar ping on the hero row once the sweep has settled.
      if (isTop && sweep >= 0.998) {
        const ph = (p * 1.3 + m * 0.17) % 1;
        ctx.globalAlpha = rowIn * (1 - ph) * 0.34;
        ctx.beginPath();
        ctx.arc(mx, cy, R + ph * 9, 0, Math.PI * 2);
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // Focus callout (anchored low so sparse years don't leave the poster half empty).
  const fe = easeOutCubic(seg(p, 0.5, 0.64));
  const blockY = 1372;
  fillRoundRect(ctx, M, blockY + 4, 5, 150, 2.5, hexToRgba(C.amber, 0.9 * fe));
  let callY = blockY;
  const profile = top;
  const monthStart = Number(profile.firstDate.slice(5, 7)) - 1;
  const monthEnd = Number(profile.lastDate.slice(5, 7)) - 1;
  let focus: string;
  if (profile.firstDate === profile.lastDate) {
    focus = tr(lang, 'scenes.oldFriends.focusSameDay', {
      date: formatDate(profile.firstDate, lang, 'monthDay'),
      call: profile.call,
      count: formatInt(lang, profile.totalCount),
    });
  } else if (monthStart === monthEnd) {
    focus = tr(lang, 'scenes.oldFriends.focusSameMonth', {
      month: formatMonthName(lang, monthStart),
      call: profile.call,
      count: formatInt(lang, profile.totalCount),
    });
  } else {
    focus = tr(lang, 'scenes.oldFriends.focusRange', {
      call: profile.call,
      count: formatInt(lang, profile.totalCount),
      start: formatDate(profile.firstDate, lang, 'monthDay'),
      end: formatDate(profile.lastDate, lang, 'monthDay'),
    });
  }
  void callY;
  drawParagraph(ctx, focus, M + 32, blockY, 850, {
    size: isZh ? 34 : 28,
    weight: 600,
    family: FONT.serif,
    color: C.cream,
    alpha: 0.94 * fe,
    lineHeight: isZh ? 54 : 44,
  });
  if (data.oldFriends.length > 5) {
    drawText(
      ctx,
      tr(lang, 'scenes.oldFriends.also', { count: data.oldFriends.length - 5 }),
      M + 32,
      blockY + 148,
      { size: 22, family: FONT.mono, weight: 500, color: C.muted, alpha: 0.75 * fe },
    );
  }

  drawChrome(env);
}

/* ------------------------------------------------------------------ */
/* 2 · Steady companions (four seasons)                                */
/* ------------------------------------------------------------------ */

export function drawSteadyFriends(env: SceneEnv): void {
  const { ctx, W, H, p, data, lang, isZh } = env;
  const call = data.steadyCompanions[0];
  const profile = call ? data.relation.contacts.get(call) : undefined;
  if (!profile) return;
  drawBackdrop(env, { seed: 33, beaconX: W * 0.5, beaconY: H * 0.56, warmAlpha: 0.14, coolAlpha: 0.09, rings: false });
  if (env.backdropOnly) return;
  drawEyebrow(env);

  drawHeading(env, tr(lang, 'scenes.steadyFriends.title'), M, 200, W - M * 2, {
    baseSize: isZh ? 88 : 72,
    weight: 800,
    family: isZh ? FONT.serif : FONT.display,
    lineHeightRatio: isZh ? 1.24 : 1.12,
  });

  const months = profile.monthsActive.length;
  const count = countUp(months, p, 0.08, 0.34);
  drawHeroNumber(ctx, String(count), M - 4, 482, 230, { fill: amberGradient(ctx, 490, 720) });
  setFont(ctx, 800, 230, FONT.display);
  const numW = ctx.measureText(String(months)).width;
  drawParagraph(ctx, tr(lang, 'scenes.steadyFriends.unit'), M + numW + 26, 524, 350, {
    size: isZh ? 36 : 30,
    weight: 600,
    family: FONT.serif,
    color: C.cream,
    alpha: 0.92 * easeOutCubic(seg(p, 0.14, 0.34)),
    lineHeight: isZh ? 56 : 42,
  });

  // Four-season dial. Spring starts at the top, following the year's arc.
  const cx = W / 2;
  const cy = 1052;
  const baseR = 250;
  const order = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 0, 1];
  const activeSet = new Set(profile.monthsActive);
  const seasonDefs = [
    { key: 'spring', start: 0, color: '#FFC56E' },
    { key: 'summer', start: 3, color: '#7C3AED' },
    { key: 'autumn', start: 6, color: '#F97316' },
    { key: 'winter', start: 9, color: '#9AC7E8' },
  ];
  const deg = (d: number) => (d * Math.PI) / 180;

  // faint halo
  drawGlow(ctx, cx, cy, 430, C.amber, 0.09);

  // Season arcs
  seasonDefs.forEach((s, si) => {
    const a0 = -90 + s.start * 30 + 3;
    const a1 = -90 + (s.start + 3) * 30 - 3;
    const arcIn = easeOutCubic(seg(p, 0.16 + si * 0.05, 0.42 + si * 0.05));
    ctx.save();
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy, baseR, deg(a0), deg(lerp(a0, a1, arcIn)));
    ctx.strokeStyle = hexToRgba(s.color, 0.22);
    ctx.lineWidth = 16;
    ctx.stroke();
    ctx.restore();
    // season label outside
    const mid = deg((a0 + a1) / 2);
    const lr = baseR + 86;
    drawText(ctx, tr(lang, `scenes.steadyFriends.${s.key}`), cx + Math.cos(mid) * lr, cy + Math.sin(mid) * lr - 14, {
      size: isZh ? 28 : 22,
      family: isZh ? FONT.serif : FONT.mono,
      weight: 600,
      color: s.color,
      alpha: 0.85 * arcIn,
      align: 'center',
    });
  });

  // Month nodes
  order.forEach((month, idx) => {
    const ang = deg(-90 + idx * 30 + 15);
    const x = cx + Math.cos(ang) * baseR;
    const y = cy + Math.sin(ang) * baseR;
    const active = activeSet.has(month);
    const appear = easeOutCubic(seg(p, 0.24 + idx * 0.025, 0.4 + idx * 0.025));
    if (active) {
      ctx.beginPath();
      ctx.arc(x, y, 10 * appear, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x, y, 6.5 * appear, 0, Math.PI * 2);
      ctx.fillStyle = C.amber;
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(x, y, 4 * appear, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(15,23,42,0.2)';
      ctx.fill();
    }
    // tick label inside the ring
    const tx = cx + Math.cos(ang) * (baseR - 52);
    const ty = cy + Math.sin(ang) * (baseR - 52) - 10;
    drawText(ctx, isZh ? `${month + 1}` : formatMonthShort(lang, month), tx, ty, {
      size: 16,
      family: FONT.mono,
      weight: 500,
      color: active ? C.cream : C.muted,
      alpha: active ? 0.85 * appear : 0.45 * appear,
      align: 'center',
    });
  });

  // Center identity
  const centerIn = easeOutCubic(seg(p, 0.14, 0.36));
  ctx.save();
  ctx.globalAlpha = centerIn;
  const pg = ctx.createRadialGradient(cx, cy - 30, 20, cx, cy, 180);
  pg.addColorStop(0, 'rgba(255,255,255,0.86)');
  pg.addColorStop(1, 'rgba(255,255,255,0.9)');
  ctx.beginPath();
  ctx.arc(cx, cy, 166, 0, Math.PI * 2);
  ctx.fillStyle = pg;
  ctx.fill();
  ctx.strokeStyle = 'rgba(15,23,42,0.16)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();

  const callSize = fitSize(ctx, call, 280, 46, FONT.mono, 700, 24);
  drawText(ctx, call, cx, cy - 46, {
    size: callSize,
    family: FONT.mono,
    weight: 700,
    color: C.amber,
    align: 'center',
    alpha: centerIn,
  });
  drawText(ctx, countryOf(profile.country, env, profile.call) || '', cx, cy + 16, {
    size: 25,
    family: FONT.serif,
    weight: 500,
    color: C.cream,
    alpha: 0.7 * centerIn,
    align: 'center',
  });
  drawText(ctx, tr(lang, 'scenes.steadyFriends.monthCount', { count: profile.monthsActive.length }), cx, cy + 64, {
    size: 19,
    family: FONT.mono,
    weight: 500,
    color: C.muted,
    alpha: 0.85 * centerIn,
    align: 'center',
    tracking: 1.6,
  });

  // Story copy
  const be = easeOutCubic(seg(p, 0.42, 0.58));
  const body = tr(lang, 'scenes.steadyFriends.body', {
    call,
    months: profile.monthsActive.length,
  });
  const bodyRes = drawParagraph(ctx, body, M, 1442, 870, {
    size: isZh ? 34 : 28,
    weight: 500,
    family: FONT.serif,
    color: C.cream,
    alpha: 0.9 * be,
    lineHeight: isZh ? 55 : 44,
  });

  // Complete list of friends who stayed at least 6 months (max 10, then an ellipsis).
  const listIn = easeOutCubic(seg(p, 0.46, 0.62));
  const shownCalls = data.steadyCompanions.slice(0, 10);
  const callsLine = shownCalls.join(' · ') + (data.steadyCompanions.length > 10 ? ' …' : '');
  const labelY = Math.min(1670, Math.max(1594, bodyRes.y + 24));
  drawText(ctx, tr(lang, 'scenes.steadyFriends.companionsLabel'), M, labelY, {
    size: 18,
    family: FONT.mono,
    weight: 600,
    color: C.muted,
    alpha: 0.85 * listIn,
  });
  drawParagraph(ctx, callsLine, M, labelY + 34, W - M * 2, {
    size: isZh ? 23 : 20,
    weight: 600,
    family: FONT.mono,
    color: C.cream,
    alpha: 0.86 * listIn,
    lineHeight: isZh ? 36 : 32,
    maxLines: 2,
  });

  drawChrome(env);
}

/* ------------------------------------------------------------------ */
/* 3 · Reunion                                                         */
/* ------------------------------------------------------------------ */

export function drawReunion(env: SceneEnv): void {
  const { ctx, W, H, p, data, lang, isZh } = env;
  const reunion = data.reunions[0];
  if (!reunion) return;
  drawBackdrop(env, { seed: 41, beaconX: W * 0.5, beaconY: H * 0.5, warmAlpha: 0.15, rings: false });
  if (env.backdropOnly) return;
  drawEyebrow(env);

  drawHeading(env, tr(lang, 'scenes.reunion.title'), M, 200, W - M * 2, {
    baseSize: isZh ? 86 : 68,
    weight: 800,
    family: isZh ? FONT.serif : FONT.display,
    lineHeightRatio: isZh ? 1.24 : 1.1,
  });

  const days = countUp(reunion.gapDays, p, 0.08, 0.36);
  drawHeroNumber(ctx, formatInt(lang, days), M - 4, 492, 226, { fill: amberGradient(ctx, 500, 720) });
  setFont(ctx, 800, 226, FONT.display);
  const numW = ctx.measureText(formatInt(lang, reunion.gapDays)).width;
  drawParagraph(ctx, tr(lang, 'scenes.reunion.unit'), M + numW + 26, 534, 340, {
    size: isZh ? 36 : 30,
    weight: 600,
    family: FONT.serif,
    color: C.cream,
    alpha: 0.92 * easeOutCubic(seg(p, 0.12, 0.32)),
    lineHeight: isZh ? 56 : 42,
  });

  // The wait as an orbit: one bead per day, wound inward from the last
  // contact to the reunion. Time is counted here, not ruled with a line.
  const cx = W / 2;
  const cy = 1068;
  const orbR = 188;
  const seamIn = easeOutCubic(seg(p, 0.14, 0.34));

  drawCallLabel(env, reunion.call, reunion.country, cx, 792, { size: 40, align: 'center', subSize: 24 });

  // Centre seal — what the orbit is counting.
  ctx.save();
  ctx.globalAlpha *= seamIn;
  ctx.setLineDash([3, 9]);
  ctx.strokeStyle = 'rgba(15,23,42,0.16)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(cx, cy, 52, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(15,23,42,0.06)';
  ctx.beginPath();
  ctx.arc(cx, cy, 34, 0, Math.PI * 2);
  ctx.stroke();
  const waiting = tr(lang, 'scenes.reunion.waiting');
  spacedText(ctx, env.isZh ? waiting : waiting.toUpperCase(), cx, cy - 9, {
    size: 19,
    tracking: 5,
    color: C.muted,
    alpha: 0.85,
    align: 'center',
    family: FONT.mono,
    weight: 600,
  });
  ctx.restore();

  const dayFlow = easeInOutCubic(seg(p, 0.2, 0.64));
  const spiral = drawDaySpiral(ctx, {
    cx,
    cy,
    rOuter: orbR,
    rInner: 72,
    turns: 2.5,
    days: reunion.gapDays,
    progress: dayFlow,
    color: C.amber,
    dot: 1,
    alpha: seamIn,
  });

  // Previous contact — the bead where the wait began.
  const arrive = easeOutCubic(seg(p, 0.62, 0.76));
  const nodeIn = (i: number) => easeOutCubic(seg(p, 0.16 + i * 0.08, 0.3 + i * 0.08));
  const startStrength = nodeIn(0);
  if (startStrength > 0.01) {
    const [sx, sy] = spiral.start;
    ctx.save();
    ctx.globalAlpha *= startStrength;
    ctx.shadowColor = 'rgba(15,23,42,0.16)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 4;
    ctx.beginPath();
    ctx.arc(sx, sy, 12, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.97)';
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.globalAlpha *= startStrength;
    ctx.beginPath();
    ctx.arc(sx, sy, 12, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(15,23,42,0.16)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(sx, sy, 6.4, 0, Math.PI * 2);
    ctx.fillStyle = '#64748B';
    ctx.fill();
    ctx.restore();
  }

  // Reunion — the last bead of the orbit, lit with returning ripples.
  const endStrength = nodeIn(1) * (0.5 + 0.5 * arrive);
  if (endStrength > 0.01) {
    const [ex, ey] = spiral.end;
    if (arrive > 0) {
      const gg = ctx.createRadialGradient(ex, ey, 0, ex, ey, 58);
      gg.addColorStop(0, `rgba(37,99,235,${(0.18 * arrive).toFixed(3)})`);
      gg.addColorStop(1, 'rgba(37,99,235,0)');
      ctx.fillStyle = gg;
      ctx.beginPath();
      ctx.arc(ex, ey, 58, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.save();
    ctx.globalAlpha *= endStrength;
    ctx.shadowColor = 'rgba(15,23,42,0.16)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 4;
    ctx.beginPath();
    ctx.arc(ex, ey, 14, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.98)';
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.globalAlpha *= endStrength;
    ctx.beginPath();
    ctx.arc(ex, ey, 14, 0, Math.PI * 2);
    ctx.strokeStyle = hexToRgba(C.amber, 0.38);
    ctx.lineWidth = 1.6;
    ctx.stroke();
    const ng = ctx.createRadialGradient(ex - 2.5, ey - 3, 0, ex, ey, 8.5);
    ng.addColorStop(0, '#7DA9FF');
    ng.addColorStop(1, C.amber);
    ctx.beginPath();
    ctx.arc(ex, ey, 8.2, 0, Math.PI * 2);
    ctx.fillStyle = ng;
    ctx.fill();
    ctx.restore();
    if (arrive > 0) {
      const rt = (seg(p, 0.64, 1) * 2.4) % 1;
      for (let k = 0; k < 2; k++) {
        const ph = (rt + k * 0.5) % 1;
        ctx.save();
        ctx.globalAlpha *= (1 - ph) * 0.42 * arrive;
        ctx.beginPath();
        ctx.arc(ex, ey, 18 + ph * 34, 0, Math.PI * 2);
        ctx.strokeStyle = C.amber;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  // Date callouts, sitting outside the orbit on either side.
  const labelY = cy - 12;
  const dateY = cy + 24;
  const edgeL = cx - orbR - 28;
  const edgeR = cx + orbR + 28;
  drawText(ctx, tr(lang, 'scenes.reunion.previous'), edgeL, labelY, {
    size: isZh ? 22 : 19,
    family: FONT.mono,
    weight: 500,
    color: C.muted,
    alpha: 0.95 * seamIn,
    align: 'right',
  });
  drawText(ctx, formatDate(reunion.previousDate, lang, 'monthDay'), edgeL, dateY, {
    size: 30,
    family: FONT.mono,
    weight: 700,
    color: C.cream,
    alpha: seamIn,
    align: 'right',
  });
  drawText(ctx, tr(lang, 'scenes.reunion.now'), edgeR, labelY, {
    size: isZh ? 22 : 19,
    family: FONT.mono,
    weight: 500,
    color: C.amber,
    alpha: 0.95 * seamIn,
  });
  drawText(ctx, formatDate(reunion.date, lang, 'monthDay'), edgeR, dateY, {
    size: 30,
    family: FONT.mono,
    weight: 700,
    color: C.amber,
    alpha: seamIn,
  });

  // Narrative
  const be = easeOutCubic(seg(p, 0.46, 0.62));
  const body = tr(lang, 'scenes.reunion.body', {
    date: formatDate(reunion.date, lang, 'long'),
    call: reunion.call,
    days: formatInt(lang, reunion.gapDays),
  });
  drawParagraph(ctx, body, M, 1330, 880, {
    size: isZh ? 34 : 29,
    weight: 500,
    family: FONT.serif,
    color: C.cream,
    alpha: 0.92 * be,
    lineHeight: isZh ? 56 : 46,
  });
  drawHairline(ctx, M, 1524, M + 64, 1524, C.amber, 2, 0.75 * be);
  drawParagraph(ctx, tr(lang, 'scenes.reunion.note'), M, 1548, 820, {
    size: isZh ? 30 : 26,
    family: isZh ? FONT.serif : FONT.serif,
    weight: 500,
    color: C.cream,
    alpha: 0.66 * be,
    lineHeight: isZh ? 48 : 40,
  });

  drawChrome(env);
}

/* ------------------------------------------------------------------ */
/* 4 · New friends (world map)                                         */
/* ------------------------------------------------------------------ */

export function drawNewFriends(env: SceneEnv): void {
  const { ctx, W, H, p, data, lang, isZh } = env;
  const highlight = data.newFriendHighlight;
  drawBackdrop(env, { seed: 51, beaconX: W * 0.7, beaconY: H * 0.42, warmAlpha: 0.13, rings: false, grid: false });
  if (env.backdropOnly) return;
  drawEyebrow(env);

  drawHeading(env, tr(lang, 'scenes.newFriends.title'), M, 200, W - M * 2, {
    baseSize: isZh ? 86 : 68,
    weight: 800,
    family: isZh ? FONT.serif : FONT.display,
    lineHeightRatio: isZh ? 1.24 : 1.1,
  });

  const count = countUp(data.newFriends.length, p, 0.06, 0.34);
  drawHeroNumber(ctx, formatInt(lang, count), M - 4, 462, 214, { fill: amberGradient(ctx, 470, 680) });
  setFont(ctx, 800, 214, FONT.display);
  const numW = ctx.measureText(formatInt(lang, data.newFriends.length)).width;
  drawParagraph(ctx, tr(lang, 'scenes.newFriends.unit'), M + numW + 26, 504, 370, {
    size: isZh ? 35 : 29,
    weight: 600,
    family: FONT.serif,
    color: C.cream,
    alpha: 0.92 * easeOutCubic(seg(p, 0.12, 0.32)),
    lineHeight: isZh ? 55 : 42,
    maxLines: 2,
  });

  // Map panel
  const mapX0 = M - 8;
  const mapY0 = 696;
  const mapW = W - (M - 8) * 2;
  const mapH = 500;
  const projection = geoNaturalEarth1().fitExtent(
    [
      [mapX0, mapY0],
      [mapX0 + mapW, mapY0 + mapH],
    ],
    { type: 'Sphere' } as never,
  );
  const path = geoPath(projection, ctx);

  // panel glow border
  ctx.save();
  const panelGrad = ctx.createLinearGradient(0, mapY0, 0, mapY0 + mapH);
  panelGrad.addColorStop(0, 'rgba(255,255,255,0.72)');
  panelGrad.addColorStop(1, 'rgba(255,255,255,0.86)');
  fillRoundRect(ctx, mapX0, mapY0, mapW, mapH, 28, panelGrad);
  strokeRoundRect(ctx, mapX0, mapY0, mapW, mapH, 28, 'rgba(15,23,42,0.10)', 1.4);
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  path({ type: 'Sphere' } as never);
  ctx.fillStyle = 'rgba(219,234,254,0.55)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(15,23,42,0.16)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // graticule
  ctx.beginPath();
  path(geoGraticule10() as never);
  ctx.strokeStyle = 'rgba(15,23,42,0.05)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // land
  ctx.beginPath();
  path(WORLD as never);
  ctx.fillStyle = 'rgba(15,23,42,0.085)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(15,23,42,0.2)';
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.restore();

  // Arcs from my grid to new friends
  // The farthest contact carries both endpoints; its origin is the station grid
  // used for the map arcs (all demo QSOs share OM70DQ).
  const from = data.farthest?.myPoint;
  const points = data.newFriendPoints;
  if (from && points.length) {
    const maxArcs = Math.min(points.length, 34);
    const step = Math.max(1, Math.floor(points.length / maxArcs));
    const chosen = [];
    for (let i = 0; i < points.length && chosen.length < maxArcs; i += step) chosen.push(points[i]);
    const hiCall = highlight?.call;
    const isHi = (call: string) => hiCall && call === hiCall;

    // Regular arcs first
    chosen.forEach((pt, idx) => {
      if (isHi(pt.call)) return;
      const appear = easeOutCubic(seg(p, 0.18 + (idx / chosen.length) * 0.2, 0.5 + (idx / chosen.length) * 0.16));
      if (appear <= 0) return;
      const interp = geoInterpolate([from.lon, from.lat], [pt.lon, pt.lat]);
      const steps = 28;
      const n = Math.max(2, Math.round(steps * appear));
      const coords: Array<[number, number]> = [];
      for (let s = 0; s <= n; s++) coords.push(interp(s / steps));
      const line: Feature<LineString> = { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: coords } };
      ctx.save();
      ctx.beginPath();
      path(line as never);
      ctx.strokeStyle = hexToRgba(C.amber, 0.2 * appear + 0.08);
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
      const end = projection([pt.lon, pt.lat]);
      if (end) drawGlowDot(ctx, end[0], end[1], 3.2, C.amber, 0.75 * appear);
    });

    // Highlighted arc
    const hp = points.find((pt) => isHi(pt.call));
    if (hp) {
      const arcIn = easeOutCubic(seg(p, 0.32, 0.6));
      const interp = geoInterpolate([from.lon, from.lat], [hp.lon, hp.lat]);
      const steps = 40;
      const n = Math.max(2, Math.round(steps * arcIn));
      const coords: Array<[number, number]> = [];
      for (let s = 0; s <= n; s++) coords.push(interp(s / steps));
      const line: Feature<LineString> = { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: coords } };
      ctx.save();
      ctx.beginPath();
      path(line as never);
      ctx.strokeStyle = hexToRgba('#FFC56E', 0.95);
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.shadowColor = 'rgba(37,99,235,0.7)';
      ctx.shadowBlur = 16;
      ctx.stroke();
      ctx.restore();
      const end = projection([hp.lon, hp.lat]);
      if (end) {
        const pulse = 0.5 + 0.5 * Math.sin(p * Math.PI * 12);
        drawGlow(ctx, end[0], end[1], 50 + pulse * 14, C.amber, 0.34);
        drawGlowDot(ctx, end[0], end[1], 8.5, C.amber, 1);
        if (highlight) {
          const label = countryOf(highlight.country, env, highlight.call)
            ? `${highlight.call} · ${countryOf(highlight.country, env, highlight.call)}`
            : highlight.call;
          const lw = Math.ceil(measureTracked(ctx, label, 20, 1.2, 600, FONT.mono)) + 42;
          const lx = clamp(end[0], mapX0 + lw / 2 + 14, mapX0 + mapW - lw / 2 - 14);
          const ly = clamp(end[1] - 70, mapY0 + 22, mapY0 + mapH - 78);
          drawHairline(ctx, end[0], end[1], lx, ly + 44, hexToRgba(C.amber, 0.55), 1.4, arcIn);
          drawPill(ctx, label, lx, ly, {
            size: 20,
            height: 42,
            bg: 'rgba(255,255,255,0.9)',
            border: 'rgba(37,99,235,0.55)',
            color: C.cream,
            dotColor: C.amber,
            align: 'center',
            alpha: arcIn,
          });
        }
      }
      // origin dot
      const o = projection([from.lon, from.lat]);
      if (o) {
        ctx.beginPath();
        ctx.arc(o[0], o[1], 7, 0, Math.PI * 2);
        ctx.fillStyle = C.cyan;
        ctx.fill();
        ctx.strokeStyle = hexToRgba(C.cyan, 0.45);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(o[0], o[1], 15 + 5 * Math.sin(p * Math.PI * 8), 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  } else if (highlight) {
    // No mappable coordinates (e.g. Cabrillo): show a dignified call tag in the map panel.
    const label = `${highlight.call}${countryOf(highlight.country, env, highlight.call) ? ` · ${countryOf(highlight.country, env, highlight.call)}` : ''}`;
    drawPill(ctx, label, W / 2, mapY0 + mapH / 2 - 24, {
      size: 26,
      height: 54,
      bg: 'rgba(37,99,235,0.12)',
      border: 'rgba(37,99,235,0.45)',
      color: C.amber,
      dotColor: C.amber,
      align: 'center',
    });
  }

  // Corner microcopy on map
  spacedText(ctx, 'NEW VOICES / WORLD MAP', mapX0 + 26, mapY0 + 22, {
    size: 15,
    tracking: 3,
    color: C.muted,
    alpha: 0.58,
    family: FONT.mono,
  });
  if (data.myGrid) {
    drawText(ctx, data.myGrid, mapX0 + mapW - 26, mapY0 + 20, {
      size: 16,
      family: FONT.mono,
      weight: 600,
      color: C.cyan,
      alpha: 0.72,
      align: 'right',
      tracking: 1.6,
    });
  }

  // Narrative
  const be = easeOutCubic(seg(p, 0.36, 0.54));
  let y = 1242;
  const body = tr(lang, 'scenes.newFriends.body', { count: formatInt(lang, data.newFriends.length) });
  y = drawParagraph(ctx, body, M, y, 880, {
    size: isZh ? 35 : 29,
    weight: 500,
    family: FONT.serif,
    color: C.cream,
    alpha: 0.92 * be,
    lineHeight: isZh ? 55 : 44,
  }).y;

  if (highlight) {
    const country = countryOf(highlight.country, env, highlight.call) || tr(lang, 'common.unknownPlace');
    const line = highlight.distanceKm
      ? tr(lang, 'scenes.newFriends.farthest', {
          country,
          call: highlight.call,
          date: formatDate(highlight.qsoDate, lang, 'monthDay'),
        })
      : tr(lang, 'scenes.newFriends.noFarthest', {
          call: highlight.call,
          country,
          date: formatDate(highlight.qsoDate, lang, 'monthDay'),
        });
    y = drawParagraph(ctx, line, M, y + 16, 880, {
      size: isZh ? 35 : 29,
      weight: 600,
      family: FONT.serif,
      color: C.amber,
      alpha: 0.96 * easeOutCubic(seg(p, 0.46, 0.62)),
      lineHeight: isZh ? 56 : 45,
    }).y;
  }

  if (data.newFriends.length > 1) {
    drawText(ctx, tr(lang, 'scenes.newFriends.more', { count: formatInt(lang, data.newFriends.length - 1) }), M, 1608, {
      size: 22,
      family: isZh ? FONT.serif : FONT.mono,
      weight: 500,
      color: C.muted,
      alpha: 0.75 * be,
    });
  }

  drawChrome(env);
}

/* ------------------------------------------------------------------ */
/* 5 · The hour (24h clock)                                            */
/* ------------------------------------------------------------------ */

export function drawPeakHour(env: SceneEnv): void {
  const { ctx, W, H, p, data, lang, isZh } = env;
  drawBackdrop(env, { seed: 61, beaconX: W * 0.5, beaconY: H * 0.5, warmAlpha: 0.12, rings: false, grid: true });
  if (env.backdropOnly) return;
  drawEyebrow(env);

  drawHeading(env, tr(lang, 'scenes.peakHour.title'), M, 200, W - M * 2, {
    baseSize: isZh ? 84 : 66,
    weight: 800,
    family: isZh ? FONT.serif : FONT.display,
    lineHeightRatio: isZh ? 1.24 : 1.1,
  });

  const cx = W / 2;
  const cy = 1004;
  const ringR = 282;
  const maxCount = Math.max(1, ...data.hours);
  const peak = data.peakHour;
  const active = data.hours[peak];

  drawGlow(ctx, cx, cy, 470, C.amber, 0.1);

  // faint orbit & ticks
  ctx.save();
  ctx.strokeStyle = 'rgba(15,23,42,0.09)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, ringR + 116, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([4, 10]);
  ctx.strokeStyle = 'rgba(15,23,42,0.09)';
  ctx.beginPath();
  ctx.arc(cx, cy, ringR - 90, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Peak highlight wedge
  const peakA = -90 + (peak + 0.5) * 15;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx + Math.cos(((peakA - 8) * Math.PI) / 180) * (ringR - 74), cy + Math.sin(((peakA - 8) * Math.PI) / 180) * (ringR - 74));
  ctx.arc(cx, cy, ringR + 116, ((peakA - 8) * Math.PI) / 180, ((peakA + 8) * Math.PI) / 180);
  ctx.lineTo(cx, cy);
  ctx.closePath();
  const wedge = ctx.createRadialGradient(cx, cy, 90, cx, cy, ringR + 100);
  wedge.addColorStop(0, 'rgba(37,99,235,0.02)');
  wedge.addColorStop(0.6, 'rgba(37,99,235,0.10)');
  wedge.addColorStop(1, 'rgba(37,99,235,0)');
  ctx.fillStyle = wedge;
  ctx.fill();
  ctx.restore();

  // Bars
  for (let h = 0; h < 24; h++) {
    const count = data.hours[h];
    const ang = ((-90 + (h + 0.5) * 15) * Math.PI) / 180;
    const grow = easeOutCubic(seg(p, 0.12 + h * 0.008, 0.46 + h * 0.008));
    const ratio = Math.pow(count / maxCount, 0.72);
    const barLen = 18 + ratio * 88 * grow;
    const isPeak = h === peak;
    const r0 = ringR;
    const r1 = ringR + barLen;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineWidth = isPeak ? 17 : count > 0 ? 12 : 7;
    ctx.strokeStyle = isPeak
      ? C.amber
      : count > 0
        ? hexToRgba(C.amber, 0.28 + (count / maxCount) * 0.35)
        : 'rgba(15,23,42,0.10)';
    if (isPeak) {
      ctx.shadowColor = 'rgba(37,99,235,0.7)';
      ctx.shadowBlur = 20;
    }
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0);
    ctx.lineTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
    ctx.stroke();
    ctx.restore();

    // tick + label every 3h
    if (h % 3 === 0) {
      const la = ((-90 + h * 15) * Math.PI) / 180;
      const tx = cx + Math.cos(la) * (ringR + 142);
      const ty = cy + Math.sin(la) * (ringR + 142) - 12;
      drawText(ctx, String(h).padStart(2, '0'), tx, ty, {
        size: 19,
        family: FONT.mono,
        weight: h === peak ? 700 : 500,
        color: h === peak ? C.amber : C.muted,
        alpha: 0.86 * grow,
        align: 'center',
      });
    }
  }

  // Inner circle
  const ig = ctx.createRadialGradient(cx, cy - 60, 30, cx, cy, 196);
  ig.addColorStop(0, 'rgba(255,255,255,0.92)');
  ig.addColorStop(1, 'rgba(255,255,255,0.92)');
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, 194, 0, Math.PI * 2);
  ctx.fillStyle = ig;
  ctx.fill();
  ctx.strokeStyle = 'rgba(15,23,42,0.16)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();

  const centerIn = easeOutCubic(seg(p, 0.14, 0.38));
  spacedText(ctx, 'YOUR HOUR', cx, cy - 148, {
    size: 17,
    tracking: 4,
    color: C.muted,
    alpha: 0.8 * centerIn,
    family: FONT.mono,
    align: 'center',
  });
  const hourStr = String(peak).padStart(2, '0');
  setFont(ctx, 800, 172, FONT.display);
  const hw = ctx.measureText(hourStr).width;
  const hg = amberGradient(ctx, cy - 106, cy + 76);
  ctx.save();
  ctx.globalAlpha = centerIn;
  ctx.fillStyle = hg;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = `800 172px ${FONT.display}`;
  ctx.fillText(hourStr, cx - hw / 2 - 20, cy - 112);
  ctx.font = `600 36px ${FONT.mono}`;
  ctx.fillStyle = C.amber;
  ctx.fillText(':00', cx - hw / 2 - 20 + hw + 6, cy + 2);
  ctx.restore();

  drawText(ctx, data.tzMode === 'local' ? tr(lang, 'scenes.peakHour.local') : tr(lang, 'scenes.peakHour.utc'), cx, cy + 82, {
    size: 20,
    family: FONT.mono,
    weight: 600,
    color: C.cream,
    alpha: 0.74 * centerIn,
    align: 'center',
    tracking: 2.4,
  });
  const shownCount = countUp(active, p, 0.24, 0.52);
  drawText(ctx, `${formatInt(lang, shownCount)} ${tr(lang, 'scenes.moment.timesAt')}`, cx, cy + 122, {
    size: isZh ? 24 : 22,
    family: FONT.serif,
    weight: 600,
    color: C.cream,
    alpha: 0.82 * centerIn,
    align: 'center',
  });

  // Narrative
  const be = easeOutCubic(seg(p, 0.44, 0.6));
  const peakPeriodKey = hourPeriodKey(peak);
  const period = tr(lang, `scenes.peakHour.periods.${peakPeriodKey}`);
  const hourText = isZh ? String(peak).padStart(2, '0') : String(peak);
  const body = tr(lang, `scenes.peakHour.bodies.${peakPeriodKey}`, { period, hour: hourText });
  const after = drawParagraph(ctx, body, M, 1466, 880, {
    size: isZh ? 36 : 30,
    weight: 500,
    family: FONT.serif,
    color: C.cream,
    alpha: 0.92 * be,
    lineHeight: isZh ? 59 : 47,
  });
  drawText(ctx, tr(lang, 'scenes.peakHour.clockHint'), M, after.y + 14, {
    size: 20,
    family: isZh ? FONT.serif : FONT.mono,
    weight: 500,
    color: C.muted,
    alpha: 0.68 * be,
  });

  drawChrome(env);
}

/* ------------------------------------------------------------------ */
/* 6 · Farthest contact (orthographic globe)                           */
/* ------------------------------------------------------------------ */

function projectGlobe(cx: number, cy: number, R: number, rotate: [number, number]) {
  return geoOrthographic()
    .rotate(rotate)
    .translate([cx, cy])
    .scale(R)
    .clipAngle(90);
}

export function drawGlobeBase(env: SceneEnv, proj: GeoProjection, cx: number, cy: number, R: number, t: number): void {
  const { ctx } = env;
  const path = geoPath(proj, ctx);

  // Atmosphere — layered, airy glow so the globe sits softly on light backdrops
  drawGlow(ctx, cx, cy, R * 1.62, '#60A5FA', 0.26);
  drawGlow(ctx, cx, cy, R * 1.2, '#38BDF8', 0.14);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R + 11, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(96,165,250,0.38)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();

  // Sphere fill — bright ocean blue with depth, matching the landscape renderer
  const sg = ctx.createRadialGradient(cx - R * 0.34, cy - R * 0.4, R * 0.08, cx, cy, R * 1.06);
  sg.addColorStop(0, '#93C5FD');
  sg.addColorStop(0.38, '#3B82F6');
  sg.addColorStop(0.74, '#1D4ED8');
  sg.addColorStop(1, '#0B1E4B');
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fillStyle = sg;
  ctx.fill();
  ctx.restore();

  // Clip to sphere
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.clip();
  ctx.beginPath();
  path(geoGraticule10() as never);
  ctx.strokeStyle = 'rgba(191,219,254,0.18)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.beginPath();
  path(WORLD as never);
  ctx.fillStyle = 'rgba(110,231,183,0.6)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(220,252,231,0.42)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Terminator shade — keep the lit side bright, soften only the far edge
  const shade = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
  shade.addColorStop(0, 'rgba(255,255,255,0.06)');
  shade.addColorStop(0.38, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(2,6,23,0.5)');
  ctx.fillStyle = shade;
  ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
  ctx.restore();

  // Rim light
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R, Math.PI * 0.82, Math.PI * 1.68);
  ctx.strokeStyle = 'rgba(191,219,254,0.72)';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.restore();
  void t;
}

function drawGreatCircle(
  env: SceneEnv,
  proj: GeoProjection,
  a: [number, number],
  b: [number, number],
  progress: number,
  opts: { color?: string; width?: number; glow?: number; steps?: number },
): void {
  const { ctx } = env;
  const { color = C.amber, width = 4, glow = 18, steps = 44 } = opts;
  if (progress <= 0) return;
  const interp = geoInterpolate(a, b);
  const n = Math.max(2, Math.round(steps * progress));
  const coords: Array<[number, number]> = [];
  for (let i = 0; i <= n; i++) coords.push(interp((i / steps) * progress));
  const line: Feature<LineString> = { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: coords } };
  const path = geoPath(proj, ctx);
  ctx.save();
  ctx.beginPath();
  path(line as never);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.shadowColor = hexToRgba(color, 0.8);
  ctx.shadowBlur = glow;
  ctx.stroke();
  ctx.restore();
}

export function drawFarthest(env: SceneEnv): void {
  const { ctx, W, H, p, data, lang, isZh } = env;
  const far = data.farthest;
  if (!far) return;
  drawBackdrop(env, { seed: 71, beaconX: W * 0.5, beaconY: H * 0.56, warmAlpha: 0.11, coolAlpha: 0.1, rings: false, grid: false });
  if (env.backdropOnly) return;
  drawEyebrow(env);

  drawHeading(env, tr(lang, 'scenes.farthest.title'), M, 200, W - M * 2, {
    baseSize: isZh ? 86 : 68,
    weight: 800,
    family: isZh ? FONT.serif : FONT.display,
    lineHeightRatio: isZh ? 1.24 : 1.1,
  });

  const dist = distanceParts(far.distanceKm, lang);
  const shown = countUp(dist.value, p, 0.08, 0.34);
  const valueText = formatInt(lang, shown);
  const valueSize = fitSize(ctx, formatInt(lang, dist.value), 660, 154, FONT.display, 800, 100);
  drawHeroNumber(ctx, valueText, M - 4, 476, valueSize, { fill: amberGradient(ctx, 480, 640) });
  setFont(ctx, 800, valueSize, FONT.display);
  const vw = ctx.measureText(valueText).width;
  drawText(ctx, dist.unit, M + vw + 18, 476 + valueSize * 0.52, {
    size: isZh ? 42 : 34,
    family: isZh ? FONT.serif : FONT.mono,
    weight: 600,
    color: C.cream,
    alpha: 0.86 * easeOutCubic(seg(p, 0.12, 0.32)),
  });

  const unitLines = tr(lang, 'scenes.farthest.unit').split('\n');
  const ue = easeOutCubic(seg(p, 0.16, 0.36));
  unitLines.forEach((line, i) => {
    drawText(ctx, line, M, 664 + i * (isZh ? 58 : 48), {
      size: isZh ? 46 : 40,
      family: isZh ? FONT.serif : FONT.display,
      weight: 700,
      color: C.cream,
      alpha: (i === 0 ? 0.92 : 0.72) * ue,
    });
  });

  // Globe
  const gcx = W / 2;
  const gcy = 1092;
  const R = 268;
  const from = far.myPoint;
  const to = far.dxPoint;
  if (from && to) {
    const mid = geoMidpoint(from, to);
    const gIn = easeOutCubic(seg(p, 0.1, 0.36));
    ctx.save();
    ctx.globalAlpha = gIn;
    ctx.translate(0, (1 - gIn) * 30);
    const proj = projectGlobe(gcx, gcy, R, [-mid.lon, -mid.lat]);
    drawGlobeBase(env, proj, gcx, gcy, R, p);
    // orbit guide
    ctx.beginPath();
    ctx.arc(gcx, gcy, R + 28, 0, Math.PI * 2);
    ctx.setLineDash([3, 12]);
    ctx.strokeStyle = 'rgba(15,23,42,0.16)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.setLineDash([]);

    // great-circle arc
    const arcIn = easeOutCubic(seg(p, 0.28, 0.6));
    drawGreatCircle(env, proj, [from.lon, from.lat], [to.lon, to.lat], arcIn, { width: 4.2, glow: 20 });
    if (arcIn > 0 && arcIn < 1) {
      const cur = geoInterpolate([from.lon, from.lat], [to.lon, to.lat])(arcIn);
      const projCur = proj(cur as [number, number]);
      if (projCur) drawGlowDot(ctx, projCur[0], projCur[1], 6, '#60A5FA', 0.95);
    }

    const pFrom = proj([from.lon, from.lat]);
    const pTo = proj([to.lon, to.lat]);
    if (pFrom) {
      ctx.beginPath();
      ctx.arc(pFrom[0], pFrom[1], 8, 0, Math.PI * 2);
      ctx.fillStyle = C.cyan;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(pFrom[0], pFrom[1], 15 + 4 * Math.sin(p * Math.PI * 8), 0, Math.PI * 2);
      ctx.strokeStyle = hexToRgba(C.cyan, 0.5);
      ctx.lineWidth = 2;
      ctx.stroke();
      drawPill(ctx, tr(lang, 'scenes.farthest.origin'), pFrom[0] + 18, pFrom[1] + 16, {
        size: 17,
        height: 36,
        paddingX: 14,
        bg: 'rgba(255,255,255,0.9)',
        border: 'rgba(14,165,233,0.4)',
        color: C.cyan,
        alpha: 0.9,
      });
    }
    if (pTo) {
      const done = seg(p, 0.56, 0.66);
      if (done > 0) {
        const pulse = 0.5 + 0.5 * Math.sin(p * Math.PI * 12);
        drawGlow(ctx, pTo[0], pTo[1], 62 + pulse * 14, C.amber, 0.34 * done);
        drawGlowDot(ctx, pTo[0], pTo[1], 10.5, C.amber, done);
        const label = `${far.call} · ${countryOf(far.country, env, far.call) || tr(lang, 'common.unknownPlace')}`;
        const labelSize = 21;
        const lw = Math.ceil(measureTracked(ctx, label, labelSize, 1.4, 700, FONT.mono)) + 46;
        const lx = clamp(pTo[0], M + lw / 2, W - M - lw / 2);
        const ly = clamp(pTo[1] + 46, gcy - R + 14, gcy + R - 62);
        drawHairline(ctx, pTo[0], pTo[1] + 8, lx, ly, hexToRgba(C.amber, 0.6), 1.5, done);
        drawPill(ctx, label, lx, ly, {
          size: labelSize,
          height: 44,
          bg: 'rgba(255,255,255,0.92)',
          border: 'rgba(37,99,235,0.6)',
          color: C.cream,
          dotColor: C.amber,
          align: 'center',
          alpha: done,
        });
      }
    }
    ctx.restore();
  } else {
    // No coordinates: a large stylised horizon/arc as backdrop, never fabricated endpoints.
    ctx.save();
    ctx.globalAlpha = easeOutCubic(seg(p, 0.12, 0.36));
    drawRadioRings(ctx, gcx, gcy + 80, 150, 4, { color: C.amber, alpha: 0.16, t: p, dashed: true, step: 1.35 });
    drawGlowDot(ctx, gcx, gcy + 80, 14, C.amber, 0.9);
    ctx.restore();
  }

  // Narrative
  const be = easeOutCubic(seg(p, 0.48, 0.64));
  const country = countryOf(far.country, env, far.call);
  const body = country
    ? tr(lang, 'scenes.farthest.body', {
        date: formatDate(far.qsoDate, lang, 'long'),
        distance: formatDistance(far.distanceKm, lang),
        country,
        call: far.call,
      })
    : tr(lang, 'scenes.farthest.bodyNoPlace', {
        date: formatDate(far.qsoDate, lang, 'long'),
        distance: formatDistance(far.distanceKm, lang),
        call: far.call,
      });
  const after = drawParagraph(ctx, body, M, 1424, 880, {
    size: isZh ? 35 : 29,
    weight: 500,
    family: FONT.serif,
    color: C.cream,
    alpha: 0.92 * be,
    lineHeight: isZh ? 56 : 45,
  });
  const bandMode = far.band && far.mode ? `${far.band.toUpperCase()}  ·  ${far.mode.toUpperCase()}` : far.mode || '';
  drawPill(
    ctx,
    tr(lang, 'scenes.farthest.exchange', { band: far.band || '—', mode: far.mode || '—' }),
    M,
    after.y + 24,
    {
      size: 21,
      height: 44,
      bg: 'rgba(37,99,235,0.1)',
      border: 'rgba(37,99,235,0.3)',
      color: C.amber,
      dotColor: C.amber,
      alpha: 0.92 * be,
      family: isZh ? FONT.sans : FONT.mono,
      tracking: 1.2,
    },
  );
  void bandMode;

  drawChrome(env);
}
