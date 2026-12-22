import { C, FONT, type SceneEnv, easeOutCubic, seg } from '../core';
import { spacedText } from '../draw';
import { tr } from '../../lib/i18n';
import { localizePlace } from '../../lib/countries';

export const M = 84;
export const TAU = Math.PI * 2;

export function drawEyebrow(env: SceneEnv): void {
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
}

export function countryOf(country: string | undefined, env: SceneEnv, call?: string): string | undefined {
  return localizePlace(country, call, env.lang);
}

export function countUp(target: number, p: number, start = 0.06, end = 0.32): number {
  return Math.round(target * easeOutCubic(seg(p, start, end)));
}
