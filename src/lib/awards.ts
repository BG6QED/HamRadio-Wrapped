import type { AwardImage } from '../types';

export const MAX_AWARD_EDGE = 1200;
const ACCEPTED_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/jpg'];

/** Downscales a bitmap so its longest edge is ≤ maxEdge (prevents janky exports). */
export async function downscaleBitmap(bitmap: ImageBitmap, maxEdge = MAX_AWARD_EDGE): Promise<ImageBitmap> {
  const longest = Math.max(bitmap.width, bitmap.height);
  if (longest <= maxEdge) return bitmap;
  const ratio = maxEdge / longest;
  const w = Math.max(1, Math.round(bitmap.width * ratio));
  const h = Math.max(1, Math.round(bitmap.height * ratio));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return bitmap;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, w, h);
  const scaled = await createImageBitmap(canvas);
  try {
    bitmap.close();
  } catch {
    // older engines may not expose close
  }
  return scaled;
}

/**
 * Reads a user image entirely on-device (File → ImageBitmap). Never uploaded,
 * never persisted; the bitmap is resized to ≤ 1200px on its longest edge.
 */
export async function awardFromFile(file: File): Promise<AwardImage> {
  if (!ACCEPTED_TYPES.includes(file.type.toLowerCase())) {
    throw new Error('awardsErrorType');
  }
  let raw: ImageBitmap;
  try {
    raw = await createImageBitmap(file);
  } catch {
    throw new Error('awardsErrorRead');
  }
  const bitmap = await downscaleBitmap(raw);
  return {
    id: `award-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    name: file.name,
    bitmap,
    width: bitmap.width,
    height: bitmap.height,
    year: undefined,
    captionZh: undefined,
    captionEn: undefined,
  };
}
