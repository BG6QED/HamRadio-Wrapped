/**
 * HamMoe / Mastodon Web Intent sharing.
 * Deliberately contains no token input, no OAuth flow and no Authorization
 * header. The only share-related network action is opening the compose URL.
 */
export const HAMMOE_BASE = 'https://ham.moe';
export const HAMMOE_SHARE_PATH = '/share';

export function buildHamMoeShareUrl(text: string): string {
  return `${HAMMOE_BASE}${HAMMOE_SHARE_PATH}?text=${encodeURIComponent(text)}`;
}

/** Puts a PNG on the clipboard so it can be pasted straight into the post. */
export async function copyImageToClipboard(blob: Blob): Promise<boolean> {
  try {
    const ClipItem = (globalThis as unknown as { ClipboardItem?: typeof ClipboardItem }).ClipboardItem;
    if (!ClipItem || !navigator.clipboard || typeof navigator.clipboard.write !== 'function') return false;
    await navigator.clipboard.write([new ClipItem({ 'image/png': blob })]);
    return true;
  } catch {
    return false;
  }
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to legacy path
  }
  try {
    const el = document.createElement('textarea');
    el.value = text;
    el.setAttribute('readonly', 'true');
    el.style.position = 'fixed';
    el.style.left = '-9999px';
    el.style.top = '0';
    document.body.appendChild(el);
    el.focus();
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

/**
 * Reserves a new tab synchronously inside the click gesture. Safari and mobile
 * browsers block window.open() once an await has yielded the activation, so the
 * caller opens the tab first and navigates it after the async image work.
 */
export function reserveShareTab(): Window | null {
  try {
    const win = window.open('about:blank', '_blank');
    if (win) {
      try {
        win.opener = null;
      } catch {
        // ignore
      }
    }
    return win;
  } catch {
    return null;
  }
}

/** Navigates a tab reserved by reserveShareTab() to the HamMoe composer. */
export function openReservedComposer(win: Window, text: string): boolean {
  try {
    win.location.href = buildHamMoeShareUrl(text);
    return true;
  } catch {
    try {
      win.close();
    } catch {
      // ignore
    }
    return false;
  }
}

/**
 * Opens the Web Intent compose page in a new tab. If the popup is blocked,
 * copies the text so the user can paste it manually and returns false.
 */
export async function openHamMoeComposer(text: string): Promise<boolean> {
  const url = buildHamMoeShareUrl(text);
  let win: Window | null = null;
  try {
    win = window.open(url, '_blank');
    if (win) {
      try {
        win.opener = null;
      } catch {
        // ignore
      }
      return true;
    }
  } catch {
    win = null;
  }
  await copyToClipboard(text);
  return false;
}
