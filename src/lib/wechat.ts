/**
 * WeChat's in-app browser (MicroMessenger) blocks anchor downloads, ignores
 * Web Share and refuses popups, but it natively handles long-press on <img>:
 * the user can save the picture to the album or forward it to a friend.
 */

export function isWeChatBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /MicroMessenger/i.test(navigator.userAgent || '');
}

/**
 * WeChat's long-press image pipeline is more reliable with data: URLs than
 * blob: URLs, so the generated PNG is converted before it reaches the <img>.
 */
export function blobToDataUrl(blob: Blob): Promise<string | null> {
  return new Promise((resolve) => {
    try {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    } catch {
      resolve(null);
    }
  });
}
