import { expect, test, type CDPSession, type Page } from "@playwright/test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { makeScaleShapedSample } from "./scanner-sample";

/**
 * How the scanning page lists a folder dropped on it from disk, the road Pick Folder also takes (a real
 * `FileSystemDirectoryHandle`, walked lazily). A folder is dropped by the browser's own protocol
 * (`Input.dispatchDragEvent` with the folder among its files), which hands the page's drop a real handle on the disk's
 * folder (measured 2026-12-03; a handle made up in script would not be the disk's).
 *
 * Written 2026-12-03, before the mends they hold, from the page's walk at the owner's scale
 * (`AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/scanning-page-journey/README.md`):
 * - pressing Scan listed the whole folder a second time (450 s slowed on 103,534 files, 292 of them at
 *   "Listing Files... (0)");
 * - the leave-out screen's line counted folders under the owner's words for files ("Listing Files... (1,146 folders)");
 * - the screen counted images and files no reader handles among what "will be read";
 * - the page held about 2 GB at the leave-out screen for 103,534 files.
 */

const REPO = path.resolve(__dirname, "..", "..");
const SCANNER_HTML = path.join(REPO, "dist", "scanner", "live-documentation-scanner.html");

/**
 * The most the browser's memory (the PSS of all its processes) may grow, a file of the folder, from the blank page to
 * the leave-out screen ready, after a collection. Measured 2026-12-03 on the made folder of 20,000 files below, with
 * the mend (no handle kept a file, and a folder's only until it is listed), beside other builders' load: 3,283 bytes a
 * file (307 → 369 MiB). Before the mend, on the folder of 103,534 files at the leave-out screen, the browser held about
 * 16 KB a file more than its blank page (2,027 MiB in all), and with no handle kept a file about 10 KB.
 */
const BYTES_A_FILE = 7_000;

// Plain JavaScript, installed before the page's own script: every listing asked of a real directory handle, and every
// "Listing Files..." the page shows, where it shows it.
const RECORDER = `(() => {
  const r = { listings: 0, listingWords: [] };
  window.__listingRecord = r;
  const proto = window.FileSystemDirectoryHandle && FileSystemDirectoryHandle.prototype;
  if (proto) for (const name of ["entries", "values", "keys"]) {
    const original = proto[name];
    if (typeof original === "function") proto[name] = function (...args) { r.listings++; return original.apply(this, args); };
  }
  const watch = () => {
    for (const selector of ["#scanner-totals", "#scanner-progress-heading"]) {
      const text = document.querySelector(selector)?.textContent?.trim() ?? "";
      if (text.startsWith("Listing") && r.listingWords[r.listingWords.length - 1] !== text) r.listingWords.push(text);
    }
  };
  new MutationObserver(watch).observe(document, { childList: true, subtree: true, characterData: true });
})();`;

interface ListingRecord { listings: number; listingWords: string[] }

async function open(page: Page): Promise<CDPSession> {
  const cdp = await page.context().newCDPSession(page);
  await page.addInitScript({ content: RECORDER });
  await page.goto(pathToFileURL(SCANNER_HTML).href);
  await expect(page.locator("#scanner-drop-zone")).toBeVisible();
  return cdp;
}

/** Drops a folder from disk on the page by the browser's own drag, as a person dragging it from a file manager. */
async function drop(page: Page, cdp: CDPSession, folder: string): Promise<void> {
  const box = (await page.locator("#scanner-drop-zone").boundingBox())!;
  const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const data = { items: [], files: [folder], dragOperationsMask: 1 };
  for (const type of ["dragEnter", "dragOver", "drop"] as const) await cdp.send("Input.dispatchDragEvent", { type, ...at, data });
}

const recordOf = (page: Page): Promise<ListingRecord> => page.evaluate(() => (window as unknown as { __listingRecord: ListingRecord }).__listingRecord);

test.describe("the scanning page lists a dropped folder", () => {
  let sample: { root: string; files: number; folders: number } | undefined;
  test.beforeAll(() => {
    if (!fs.existsSync(SCANNER_HTML)) throw new Error(`Missing ${SCANNER_HTML}. Run \`npm run e2e:bundles\`.`);
    sample = makeScaleShapedSample();
  });
  test.afterAll(() => {
    if (sample) fs.rmSync(sample.root, { recursive: true, force: true });
  });

  test("once: from the drop to the first picture, no folder is listed twice", async ({ page }) => {
    test.setTimeout(150_000);
    const cdp = await open(page);
    await drop(page, cdp, sample!.root);
    await expect(page.locator("#scanner-leave-out")).toHaveAttribute("data-walk", "ended", { timeout: 60_000 });
    await page.locator("#scanner-start-scan").click();
    await page.waitForFunction(() => !!document.querySelector("#map-container .local-placed, #map-container .empty-hint"), undefined, { timeout: 120_000 });
    const { listings } = await recordOf(page);
    // Every folder of the sample is kept (nothing is left out), so each is listed once, and no more.
    expect(listings, `${listings} listings asked of the folder's handles for ${sample!.folders} folders`).toBeLessThanOrEqual(sample!.folders);
  });

  test("its line counts files, in the owner's words, from the first moment", async ({ page }) => {
    test.setTimeout(120_000);
    const cdp = await open(page);
    await drop(page, cdp, sample!.root);
    await expect(page.locator("#scanner-leave-out")).toHaveAttribute("data-walk", "ended", { timeout: 60_000 });
    const { listingWords } = await recordOf(page);
    expect(listingWords.length, "the screen said something while it listed").toBeGreaterThan(0);
    // While the walk goes, the screen's parts follow the words on the same line ("Listing Files... (n) · 12 files will be
    // read · ..."), since the seventh milestone.
    for (const words of listingWords) expect(words, "the owner's words: Listing Files... ({fileCountSoFar})").toMatch(/^Listing Files\.\.\. \([\d,]+\)(?: · .*)?$/u);
    const counts = listingWords.map((words) => Number(/\(([\d,]+)\)/u.exec(words)![1].replace(/,/gu, "")));
    for (let i = 1; i < counts.length; i++) expect(counts[i], "the count never goes back").toBeGreaterThanOrEqual(counts[i - 1]);
    expect(Math.max(...counts), "it counts files, never more than the folder holds").toBeLessThanOrEqual(sample!.files);
  });

  test("the leave-out screen says apart what a reader will read, what it will not, and what has nothing to read", async ({ page }) => {
    test.setTimeout(120_000);
    const cdp = await open(page);
    await drop(page, cdp, sample!.root);
    const totals = page.locator("#scanner-totals");
    await expect(page.locator("#scanner-leave-out")).toHaveAttribute("data-walk", "ended", { timeout: 60_000 });
    // The sample's 12 images have nothing in them to read; its 8 `.SqlDataProvider` scripts are files no reader reads.
    await expect(totals).toContainText("12 with nothing to read");
    await expect(totals).toContainText("unsupported");
    const readCount = Number(/([\d,]+) files? will be read/u.exec((await totals.textContent()) ?? "")![1].replace(/,/gu, ""));
    expect(readCount, "images and unread kinds are not counted as read").toBeLessThan(sample!.files);
    // By kind: an unread kind and a kind with nothing to read are said so and faded, not the read kinds boosted.
    const willRead = page.locator("#scanner-will-read");
    // The kinds come read first, then unsupported, then nothing to read; the list shows a page of them at a time.
    for (let more = willRead.getByRole("button", { name: /more not shown/u }); await more.count(); ) await more.first().click();
    await expect(willRead.locator('[data-kept-as="nothing"]', { hasText: ".png" })).toHaveClass(/scanner-faded/u);
    await expect(willRead.locator('[data-kept-as="unsupported"]', { hasText: ".sqldataprovider" })).toHaveClass(/scanner-faded/u);
    await expect(willRead.locator('[data-kept-as="read"]', { hasText: ".cs" }).first()).not.toHaveClass(/scanner-faded/u);
    // Under the pointer, the Explorer's own sentence for a file no reader reads: by its kind on the kind's row, and of
    // every such kind at once on the totals.
    await expect(willRead.locator('[data-kept-as="unsupported"]', { hasText: ".sqldataprovider" }).locator(".scanner-quiet")).toHaveAttribute(
      "title",
      "Live Documentation cannot read .sqldataprovider files yet."
    );
    await expect(totals.locator(".scanner-faded", { hasText: "unsupported" })).toHaveAttribute("title", "Live Documentation cannot read these kinds of files yet.");
  });

  test("the page holds little a file at the leave-out screen", async ({ page }) => {
    test.setTimeout(180_000);
    // A tree of packages' shape: 400 folders of 10 folders of 5 files each, 20,000 files in all, nothing to read in them.
    const tree = fs.mkdtempSync(path.join(os.tmpdir(), "scanner-weight-"));
    let files = 0;
    try {
      for (let p = 0; p < 400; p++) {
        for (let f = 0; f < 10; f++) {
          const folder = path.join(tree, "packages", `Contoso.Dependency${p}.1.${p}.0`, "lib", `net4${f}`);
          fs.mkdirSync(folder, { recursive: true });
          for (let n = 0; n < 5; n++, files++) fs.writeFileSync(path.join(folder, `Contoso.Dependency${p}.Part${n}.dll`), "");
        }
      }
      const cdp = await open(page);
      await cdp.send("HeapProfiler.enable");
      // What a folder's handles cost is held mostly outside the page's JS heap: in the browser's own process, which
      // keeps what each handle stands for, and in the tab's native memory. So the measure is the sum of the PSS of
      // every process of the browser (from /proc, on Linux), beside the JS heap.
      const pss = async (): Promise<number> => {
        await cdp.send("HeapProfiler.collectGarbage");
        const { processInfo } = await (await page.context().browser()!.newBrowserCDPSession()).send("SystemInfo.getProcessInfo");
        let sum = 0;
        for (const info of processInfo) {
          try {
            sum += Number(/^Pss:\s+(\d+) kB/mu.exec(fs.readFileSync(`/proc/${info.id}/smaps_rollup`, "utf8"))![1]) * 1024;
          } catch {
            // A process gone, or not this machine's to read.
          }
        }
        return sum;
      };
      const heapBefore = (await cdp.send("Runtime.getHeapUsage")).usedSize;
      const before = await pss();
      await drop(page, cdp, tree);
      await expect(page.locator("#scanner-leave-out")).toHaveAttribute("data-walk", "ended", { timeout: 120_000 });
      await page.waitForTimeout(2000);
      const after = await pss();
      const heapAfter = (await cdp.send("Runtime.getHeapUsage")).usedSize;
      const perFile = (after - before) / files;
      console.log(`[scanner-listing] browser PSS ${Math.round(before / 1048576)} → ${Math.round(after / 1048576)} MiB, JS heap ${Math.round(heapBefore / 1048576)} → ${Math.round(heapAfter / 1048576)} MiB, for ${files} files: ${Math.round(perFile)} bytes a file`);
      expect(perFile, `the browser grew ${Math.round(perFile)} bytes a file`).toBeLessThanOrEqual(BYTES_A_FILE);
    } finally {
      fs.rmSync(tree, { recursive: true, force: true });
    }
  });
});
