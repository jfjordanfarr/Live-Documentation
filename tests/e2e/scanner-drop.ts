import { expect, type Page } from "@playwright/test";
import path from "node:path";
import { pathToFileURL } from "node:url";

/**
 * The scanning page as built by `npm run live-documentation:scanner` (and so by `npm run e2e:bundles`), or a copy of the page
 * kept elsewhere that `LIVE_DOCUMENTATION_SCANNER_HTML` names: a page as it was before a mend, to see a case fail on it.
 */
export const SCANNER_HTML = process.env.LIVE_DOCUMENTATION_SCANNER_HTML ?? path.join(path.resolve(__dirname, "..", ".."), "dist", "scanner", "live-documentation-scanner.html");

/**
 * Plain JavaScript run before the page's own script: a remembered leave-out list, names matched without case, and
 * every folder listing asked of the dropped folder's handles made to wait `waitMs` before it answers, counted in
 * `window.__listings`. The wait stands in for a slow disk and a slow machine, so that a case can act on the leave-out
 * screen while its walk still goes.
 */
export function slowedListings(list: string, waitMs: number): string {
  return `(() => {
  try {
    localStorage.setItem("live-docs-scanner:leave-out-list", ${JSON.stringify(list)});
    localStorage.setItem("live-docs-scanner:leave-out-ignore-case", "true");
  } catch {}
  const proto = window.FileSystemDirectoryHandle && FileSystemDirectoryHandle.prototype;
  if (!proto) return;
  const original = proto.entries;
  window.__listings = 0;
  proto.entries = function (...args) {
    window.__listings += 1;
    const it = original.apply(this, args);
    let waited = false;
    return {
      [Symbol.asyncIterator]() { return this; },
      async next() {
        if (!waited) { waited = true; await new Promise((resolve) => setTimeout(resolve, ${waitMs})); }
        return it.next();
      },
      async return(value) { return it.return ? it.return(value) : { done: true, value }; }
    };
  };
})();`;
}

/** Opens the scanning page from disk with {@link slowedListings} installed, and waits for its drop zone. */
export async function openSlowed(page: Page, list: string, waitMs: number): Promise<void> {
  await page.addInitScript({ content: slowedListings(list, waitMs) });
  await page.goto(pathToFileURL(SCANNER_HTML).href);
  await expect(page.locator("#scanner-drop-zone")).toBeVisible();
}

/**
 * Drops a folder on disk on the page by the browser's own drag (the DevTools protocol's `Input.dispatchDragEvent`), so
 * that the page's drop is handed a real `FileSystemDirectoryHandle` and walks it lazily, as Pick Folder does and as a
 * person's drag does.
 */
export async function dropFolder(page: Page, folder: string): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  const box = (await page.locator("#scanner-drop-zone").boundingBox())!;
  const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const data = { items: [], files: [folder], dragOperationsMask: 1 };
  for (const type of ["dragEnter", "dragOver", "drop"] as const) await cdp.send("Input.dispatchDragEvent", { type, ...at, data });
}
