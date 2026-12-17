import { clamp01 } from './core';

/**
 * Shared scene-to-scene transition, used by both the scroll story and the
 * video exporter so the exported film cuts exactly the way the page does.
 *
 * Nothing slides and no decorative graphic is added. The two scenes keep
 * their own layouts while three slow, continuous curves overlap:
 *   · the outgoing card's own elements rewind back into its backdrop;
 *   · the backdrop field crossfades smoothly from the old scene's palette
 *     and artwork to the new scene's (rendered backdrop-only upstream);
 *   · the incoming card's elements rebuild from their opening frames.
 * Every layer is always covered from below, so the frame never dips to white
 * or flashes between steps — colour accumulates continuously.
 */

function smooth(t: number): number {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

export interface TransitionTiming {
  /** 0→1: outgoing card's internal animation has rewound. */
  out: number;
  /** 0→1: incoming card's internal animation has rebuilt. */
  in: number;
  /** Opacity of the full outgoing card over the colour field. */
  alphaA: number;
  /** Opacity of the full incoming card over the colour field. */
  alphaB: number;
  /** 0→1: backdrop field blend from old scene to new scene. */
  bg: number;
}

export function transitionPhases(mix: number): TransitionTiming {
  const m = clamp01(mix);
  return {
    out: smooth(clamp01(m / 0.52)),
    in: smooth(clamp01((m - 0.44) / 0.56)),
    alphaA: 1 - smooth(clamp01((m - 0.18) / 0.46)),
    alphaB: smooth(clamp01((m - 0.5) / 0.4)),
    bg: smooth(m),
  };
}

export function paintCardTransition(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  backA: HTMLCanvasElement,
  backB: HTMLCanvasElement,
  fullA: HTMLCanvasElement,
  fullB: HTMLCanvasElement,
  mixRaw: number,
): void {
  const m = clamp01(mixRaw);
  const { alphaA, alphaB, bg } = transitionPhases(m);

  ctx.save();
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.filter = 'none';

  // 1 · Opaque base: the outgoing scene's own backdrop, so the frame is never
  //     empty or washed out during the colour shift.
  ctx.drawImage(backA, 0, 0, W, H);

  // 2 · The incoming scene's backdrop crossfades over it on one continuous
  //     slow curve across the whole transition.
  if (bg > 0.001) {
    ctx.save();
    ctx.globalAlpha = bg;
    ctx.drawImage(backB, 0, 0, W, H);
    ctx.restore();
  }

  // 3 · Outgoing card elements, rewound upstream, fade away into the field.
  if (alphaA > 0.002) {
    ctx.save();
    ctx.globalAlpha = alphaA;
    ctx.drawImage(fullA, 0, 0, W, H);
    ctx.restore();
  }

  // 4 · Incoming card elements, rebuilt from their first frames upstream,
  //     fade in over the already-shifted field and finish exactly at rest.
  if (alphaB > 0.002) {
    ctx.save();
    ctx.globalAlpha = alphaB;
    ctx.drawImage(fullB, 0, 0, W, H);
    ctx.restore();
  }
  ctx.restore();
}
