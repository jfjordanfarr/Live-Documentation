/**
 * Copy by the keyboard, on what is attended to. With nothing selected, the person's own Ctrl+C (Cmd+C) copies the
 * thing they are on: the map thing that holds the keyboard's focus, if the focus came from the keyboard; else the thing
 * under the pointer; else the thing that holds the focus at all. The page answers the browser's own `copy` event with
 * the thing's text, so no permission is asked and none is needed, on a page served or opened from disk. A selection, or
 * a field with the focus, keeps the browser's own copy: the page adds nothing to it, except that a name which its card had
 * room for only the two ends of is copied whole.
 */

import { showCopied } from "./clipboard";
import { copyText, pieceSubject, subjectOfMarks, type CopySubject } from "./subject";

/** What the page tells the keyboard's copy: how a drawn id and a board name become what they copy. */
export interface SubjectResolvers {
  /** The path of the file a node id stands for, in the picture shown; null for an id that is no file. */
  pathOfNode(id: string): string | null;
  /** The folder of a World Map piece, where it has one. */
  folderOfPiece(name: string): string | undefined;
}

/** A thing found on the page, and the element it was found at. */
export interface FoundSubject {
  subject: CopySubject;
  element: Element;
}

/** The thing an element lies in, walking out from it to the first element whose marks name one; null when none does. */
export function subjectOfElement(start: Element, resolve: SubjectResolvers): FoundSubject | null {
  for (let at: Element | null = start; at; at = at.parentElement) {
    const element = at;
    const marked = subjectOfMarks({ attribute: name => element.getAttribute(name), hasClass: name => element.classList.contains(name) });
    if (!marked) continue;
    if (marked.kind === "none") return null;
    if (marked.kind === "subject") return { subject: marked.subject, element };
    if (marked.kind === "piece") return { subject: pieceSubject(marked.name, resolve.folderOfPiece(marked.name)), element };
    const path = resolve.pathOfNode(marked.id);
    if (path === null) return null;
    return { subject: marked.symbol ? { kind: "symbol", path, symbol: marked.symbol } : { kind: "file", path }, element };
  }
  return null;
}

const EDITABLE = "input, textarea, select, [contenteditable]:not([contenteditable='false'])";

const editable = (target: EventTarget | null): boolean =>
  target instanceof Element && (!!target.closest(EDITABLE) || (target instanceof HTMLElement && target.isContentEditable));

/** Listen for the page's copy; the returned function stops listening. */
export function installCopyByKeyboard(options: SubjectResolvers): () => void {
  const lifetime = new AbortController();
  const { signal } = lifetime;
  let pointer: { x: number; y: number } | null = null;
  const track = (event: PointerEvent): void => { pointer = { x: event.clientX, y: event.clientY }; };
  document.addEventListener("pointermove", track, { capture: true, passive: true, signal });
  document.addEventListener("pointerdown", track, { capture: true, passive: true, signal });
  document.documentElement.addEventListener("pointerleave", () => { pointer = null; }, { signal });

  const focused = (): Element | null => {
    const active = document.activeElement;
    return active && active !== document.body && active !== document.documentElement ? active : null;
  };

  /** The thing attended to: by the keyboard's focus, by the pointer, then by any focus. */
  const attended = (): FoundSubject | null => {
    const active = focused();
    if (active?.matches(":focus-visible")) {
      const found = subjectOfElement(active, options);
      if (found) return found;
    }
    if (pointer) {
      const under = document.elementFromPoint(pointer.x, pointer.y);
      const found = under ? subjectOfElement(under, options) : null;
      if (found) return found;
    }
    return active ? subjectOfElement(active, options) : null;
  };

  document.addEventListener("copy", event => {
    if (event.defaultPrevented || !event.clipboardData) return;
    const selection = document.getSelection();
    if (selection && selection.rangeCount > 0 && !selection.isCollapsed) {
      const written = selection.toString(), whole = wholeOf(written, document.querySelectorAll<HTMLElement>("[data-whole]"));
      if (whole !== written) { event.clipboardData.setData("text/plain", whole); event.preventDefault(); }
      return;
    }
    if (editable(event.target) || editable(document.activeElement)) return;
    const found = attended();
    if (!found) return;
    const text = copyText(found.subject);
    event.clipboardData.setData("text/plain", text);
    event.preventDefault();
    showCopied(text, signPlace(found.element, pointer));
  }, { signal });

  return () => lifetime.abort();
}

/** What was selected, with each name that was cut in its middle written out where all that is shown of it was selected. */
export function wholeOf(written: string, cut: Iterable<Pick<HTMLElement, "textContent" | "dataset">>): string {
  let whole = written;
  for (const { textContent, dataset } of cut) if (textContent?.includes("\u2026") && dataset.whole) whole = whole.replace(textContent, () => dataset.whole!);
  return whole;
}

/**
 * Where the sign stands: above the thing, at its left, within the window; a thing larger than the window (an open
 * directory seen from inside) has its sign at the pointer.
 */
function signPlace(element: Element, pointer: { x: number; y: number } | null): { left: number; top: number; right: number; bottom: number } {
  const box = element.getBoundingClientRect();
  const left = Math.max(box.left, 0), right = Math.min(box.right, window.innerWidth);
  const top = Math.max(box.top, 0), bottom = Math.min(box.bottom, window.innerHeight);
  if (pointer && (box.width > window.innerWidth * 0.6 || box.height > window.innerHeight * 0.6 || right <= left || bottom <= top)) {
    return { left: pointer.x, top: pointer.y - 4, right: pointer.x, bottom: pointer.y + 20 };
  }
  return { left, top, right, bottom };
}
