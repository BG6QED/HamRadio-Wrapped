import QRCode from 'qrcode';
import { SITE_URL } from '../lib/site';

interface QrMatrix {
  size: number;
  data: Uint8Array;
}

let cached: QrMatrix | null = null;

function siteMatrix(): QrMatrix {
  if (!cached) {
    const qr = QRCode.create(SITE_URL, { errorCorrectionLevel: 'M' });
    cached = { size: qr.modules.size, data: qr.modules.data };
  }
  return cached;
}

/**
 * Draws the site QR on a light card. The matrix is generated once and reused
 * for every frame, so video export does not re-encode it 1,500 times.
 */
export function drawSiteQr(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  alpha = 1,
): void {
  const qr = siteMatrix();
  const quiet = 3;
  const total = qr.size + quiet * 2;
  const cell = size / total;

  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(x, y, size, size);
  ctx.strokeStyle = 'rgba(15,23,42,0.10)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, size - 1, size - 1);

  ctx.fillStyle = '#111827';
  for (let row = 0; row < qr.size; row++) {
    for (let col = 0; col < qr.size; col++) {
      if (!qr.data[row * qr.size + col]) continue;
      ctx.fillRect(x + (col + quiet) * cell, y + (row + quiet) * cell, cell + 0.6, cell + 0.6);
    }
  }
  ctx.restore();
}
