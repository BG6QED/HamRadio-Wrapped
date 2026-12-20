import type { AwardImage } from '../types';
import type { PersistedAward } from './persistence';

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

/** Encodes a bitmap as a compact JPEG for the local IndexedDB snapshot. */
export async function bitmapToBlob(bitmap: ImageBitmap): Promise<Blob | null> {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    // JPEG has no alpha channel; paint white so transparent PNGs stay readable.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0);
    return await new Promise<Blob | null>((resolve) => {
      try {
        canvas.toBlob((blob) => resolve(blob), 'image/jpeg', 0.9);
      } catch {
        resolve(null);
      }
    });
  } catch {
    return null;
  }
}

/** Rebuilds an AwardImage (bitmap included) from its stored snapshot. */
export async function restoreAward(record: PersistedAward): Promise<AwardImage> {
  const bitmap = await createImageBitmap(record.blob);
  return {
    id: record.id,
    name: record.name,
    bitmap,
    blob: record.blob,
    width: bitmap.width,
    height: bitmap.height,
    year: record.year,
    captionZh: record.captionZh,
    captionEn: record.captionEn,
  };
}

/**
 * Reads a user image entirely on-device (File → ImageBitmap). Never uploaded;
 * a compact copy is kept in IndexedDB so a refresh does not clear the
 * scrapbook. The bitmap is resized to ≤ 1200px on its longest edge.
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
  const blob = (await bitmapToBlob(bitmap)) ?? undefined;
  return {
    id: `award-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    name: file.name,
    bitmap,
    blob,
    width: bitmap.width,
    height: bitmap.height,
    year: undefined,
    captionZh: undefined,
    captionEn: undefined,
  };
}
