/**
 * Putting text on the clipboard from a press of the page's own (a menu's Copy, a panel's copy button), and the brief
 * "Copied" that says it was done, at the thing. The page's one helper for both, so that each place that copies does not
 * carry its own (2026-12-02; the Knowledge Sources panel and the scanner page had each written theirs).
 */

import { announce } from "../announce";

/**
 * Write `text` to the clipboard; true when it was written. The asynchronous Clipboard API first; where it is missing or
 * refused, the editing command `copy`, which the page answers itself with the text. A page opened from disk or from a
 * plain address may have one and not the other; both need the press that asked, so call this from the press.
 */
export async function writeClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Refused: the command below asks again in the browser's older way.
    }
  }
  return copyByCommand(text);
}

/** The editing command, answered by a listener that stands before every other the page has, for this one copy. */
function copyByCommand(text: string): boolean {
  let written = false;
  // With nothing selected the command is refused unless `beforecopy` is answered, as a page's own copy answers it.
  const before = (event: Event): void => { event.preventDefault(); };
  const fill = (event: ClipboardEvent): void => {
    if (!event.clipboardData) return;
    event.clipboardData.setData("text/plain", text);
    event.preventDefault();
    event.stopImmediatePropagation();
    written = true;
  };
  window.addEventListener("beforecopy", before, { capture: true });
  window.addEventListener("copy", fill, { capture: true });
  try {
    document.execCommand("copy");
  } catch {
    written = false;
  } finally {
    window.removeEventListener("beforecopy", before, { capture: true });
    window.removeEventListener("copy", fill, { capture: true });
  }
  return written;
}

/** How long "Copied" stands, before it goes. */
export const COPIED_MS = 1500;

let sign: { element: HTMLElement; timer: ReturnType<typeof setTimeout> } | null = null;

/**
 * Say "Copied" and what was copied, at `near` (the thing's box on the screen), for about a second and a half, and in
 * the page's status region for a screen reader. It never takes the focus and never stands in the pointer's way. `copied`
 * false says "Not copied" instead, for a clipboard that refused.
 */
export function showCopied(text: string, near: DOMRectReadOnly | { left: number; top: number; right: number; bottom: number }, copied = true): void {
  const words = copied ? "Copied" : "Not copied";
  if (sign) {
    clearTimeout(sign.timer);
    sign.element.remove();
  }
  const element = document.createElement("div");
  element.className = "copied-sign";
  // The status region says it; the sign is for the eye.
  element.setAttribute("aria-hidden", "true");
  const word = document.createElement("span");
  word.className = "copied-sign-word";
  word.textContent = words;
  const copiedText = document.createElement("span");
  copiedText.className = "copied-sign-text";
  // A long path wraps after a slash or before a symbol's #, never inside a name (seen on 2026-12-02: "processor.t" and "s").
  text.split(/(?<=\/)|(?=#)/u).forEach((part, index) => {
    if (index > 0) copiedText.append(document.createElement("wbr"));
    copiedText.append(part);
  });
  element.append(word, copiedText);
  document.body.append(element);
  const box = element.getBoundingClientRect();
  const gap = 6;
  const top = near.top - box.height - gap >= 8 ? near.top - box.height - gap : Math.min(near.bottom + gap, window.innerHeight - box.height - 8);
  const left = Math.max(8, Math.min(near.left, window.innerWidth - box.width - 8));
  element.style.left = `${left}px`;
  element.style.top = `${Math.max(8, top)}px`;
  announce(`${words} ${text}`);
  sign = {
    element,
    timer: setTimeout(() => {
      element.classList.add("is-going");
      const gone = (): void => {
        element.remove();
        if (sign?.element === element) sign = null;
      };
      // Under reduced motion the sign goes at once; else it fades, and goes when the fade ends.
      if (getComputedStyle(element).transitionDuration.split(",").every(duration => parseFloat(duration) === 0)) gone();
      else {
        element.addEventListener("transitionend", gone, { once: true });
        setTimeout(gone, 400);
      }
    }, COPIED_MS)
  };
}
