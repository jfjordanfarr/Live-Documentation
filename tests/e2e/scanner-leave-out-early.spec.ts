import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { textOf } from "@live-documentation/stored-form";

import { makeScaleShapedSample } from "./scanner-sample";

/**
 * The leave-out screen used before its walk ends (root, 2026-12-03). The owner's folders hold committed `packages`
 * folders by the tens of thousands of files; on the weak profile at their scale the screen stood 110.6 s under
 * "Listing Files..." with empty columns, though 96 % of the folders need never be entered once `packages`, `bin` and
 * `obj` are left out. Now the screen is drawn while the walk goes, and a suggestion taken then applies to the rest of
 * the walk, which never enters what it leaves out.
 *
 * The case: on a made folder shaped like the owner's, with every folder's listing slowed, the first suggestion taken as
 * soon as it proposes a line ends the walk in a fraction of the folder listings of the walk left alone (counted, not
 * timed), and the screen's final counts are those of the same list entered before the drop, but for what the screen
 * happens to know of folders it listed before the list left them out. Scanned, the two give the same saved scan, byte
 * for byte: what is saved does not depend on what the person did on the way (root, 2026-12-03).
 */

const REPO = path.resolve(__dirname, "..", "..");
const SCANNER_HTML = path.join(REPO, "dist", "scanner", "live-documentation-scanner.html");
const LISTING_WAITS_MS = 40;

const setup = (list: string): string => `(() => {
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
        if (!waited) { waited = true; await new Promise((resolve) => setTimeout(resolve, ${LISTING_WAITS_MS})); }
        return it.next();
      },
      async return(value) { return it.return ? it.return(value) : { done: true, value }; }
    };
  };
})();`;

async function dropOn(page: Page, list: string, folder: string): Promise<void> {
  await page.addInitScript({ content: setup(list) });
  await page.goto(pathToFileURL(SCANNER_HTML).href);
  await expect(page.locator("#scanner-drop-zone")).toBeVisible();
  const cdp = await page.context().newCDPSession(page);
  const box = (await page.locator("#scanner-drop-zone").boundingBox())!;
  const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const data = { items: [], files: [folder], dragOperationsMask: 1 };
  for (const type of ["dragEnter", "dragOver", "drop"] as const) await cdp.send("Input.dispatchDragEvent", { type, ...at, data });
}

/**
 * The walk's end: every folder listing asked of the folder's handles since the drop, by every walk and the listing
 * ahead (`data-timings` counts only the last walk's, and an edit starts a walk anew), and the screen's counts.
 */
async function walkEnd(page: Page): Promise<{ listings: number; totals: string }> {
  const layout = page.locator("#scanner-leave-out");
  await expect(layout).toHaveAttribute("data-walk", "ended", { timeout: 120_000 });
  // The listing ahead may still be answering folders the walk asked of; let it finish before counting.
  await page.waitForTimeout(1000);
  const listings = await page.evaluate(() => (window as unknown as { __listings: number }).__listings);
  return { listings, totals: (await page.locator("#scanner-totals").innerText()).trim() };
}

/** Scan pressed at the walk's end: the saved scan's bytes. */
async function scanBytes(page: Page): Promise<Buffer> {
  await page.locator("#scanner-start-scan").click();
  await page.waitForFunction(() => (window as unknown as { __liveDocsScanner?: { state: string } }).__liveDocsScanner?.state === "explorer", undefined, { timeout: 120_000 });
  return Buffer.from(await page.evaluate(() => {
    const bytes = (window as unknown as { __liveDocsScanner: { getLastScanBytes(): Uint8Array } }).__liveDocsScanner.getLastScanBytes();
    let text = "";
    for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(text);
  }), "base64");
}

/** The totals line said apart: what is kept, and what was left out (files, and folders not looked inside). */
function split(totals: string): [string, { files: number; notLookedInside: number }] {
  const text = totals.replace(/\s+/gu, " ");
  const at = text.search(/ · [\d,]+ files? left out/u);
  const number = (pattern: RegExp): number => Number((pattern.exec(text)?.[1] ?? "0").replace(/,/gu, ""));
  return [text.slice(0, at), { files: number(/([\d,]+) files? left out/u), notLookedInside: number(/([\d,]+) folders? not looked inside/u) }];
}

test.describe("the leave-out screen used before its walk ends", () => {
  let sample: { root: string; files: number; folders: number } | undefined;
  test.beforeAll(() => {
    if (!fs.existsSync(SCANNER_HTML)) throw new Error(`Missing ${SCANNER_HTML}. Run \`npm run e2e:bundles\`.`);
    sample = makeScaleShapedSample();
  });
  test.afterAll(() => {
    if (sample) fs.rmSync(sample.root, { recursive: true, force: true });
  });

  test("the first suggestion, taken as it appears, spares the walk what it leaves out", async ({ context }) => {
    test.setTimeout(270_000);

    // Left alone: every folder is walked.
    const alone = await context.newPage();
    await dropOn(alone, "", sample!.root);
    const whole = await walkEnd(alone);
    await alone.close();

    // The first suggestion taken as soon as it proposes a line, while the walk goes.
    const early = await context.newPage();
    await dropOn(early, "", sample!.root);
    const offer = early.locator("#scanner-offers .scanner-offer-card", { hasText: "What these folders hold" });
    await expect(offer).toContainText(/[1-9][\d,]* lines? ·/u, { timeout: 60_000 });
    await expect(early.locator("#scanner-leave-out"), "taken while the walk goes").toHaveAttribute("data-walk", "going");
    await offer.click();
    const taken = await walkEnd(early);
    const list = await early.locator("#scanner-list").inputValue();
    const takenBytes = await scanBytes(early);
    await early.close();
    expect(list, "the suggestion's lines are in the list").toMatch(/packages\//u);
    expect(taken.listings, `${taken.listings} folder listings with the suggestion taken early, ${whole.listings} left alone`).toBeLessThan(whole.listings / 2);

    // The same list entered before the drop.
    const before = await context.newPage();
    await dropOn(before, list, sample!.root);
    const entered = await walkEnd(before);
    const enteredBytes = await scanBytes(before);
    await before.close();

    // What is saved does not depend on what the person did on the way (root, 2026-12-03): the same folder and the same
    // list, one edited while the walk went and one not, give the same saved scan, byte for byte, its record of what was
    // left out included.
    const recordOf = async (bytes: Buffer): Promise<string[]> => {
      const facts = await textOf(new Uint8Array(bytes));
      return (facts.ok ? facts.value : "").split("\n").filter((line) => line.includes('"left-out"'));
    };
    expect(await recordOf(takenBytes), "the saved scan's record of what was left out").toEqual(await recordOf(enteredBytes));
    expect(takenBytes.equals(enteredBytes), `the saved scans, ${takenBytes.length} and ${enteredBytes.length} bytes, are the same bytes`).toBe(true);
    console.log(`[scanner-leave-out-early] folder listings: left alone ${whole.listings}, suggestion taken early ${taken.listings}, list entered before the drop ${entered.listings}`);
    console.log(`[scanner-leave-out-early] taken early: ${taken.totals.replace(/\s+/gu, " ")} | entered before: ${entered.totals.replace(/\s+/gu, " ")}`);
    // The screen's final counts, as the model's own equivalence holds them (`leaveOutModel.test.ts`): what will be read,
    // the same; what was left out, the same but for folders the walk had listed whole before the suggestion left them
    // out, which it counts where the walk with the list entered first did not look inside them.
    const [keptTaken, outTaken] = split(taken.totals);
    const [keptEntered, outEntered] = split(entered.totals);
    expect(keptTaken, "what will be read").toBe(keptEntered);
    const knownLate = outEntered.notLookedInside - outTaken.notLookedInside;
    expect(knownLate, "folders known late").toBeGreaterThanOrEqual(0);
    if (knownLate === 0) expect(outTaken.files).toBe(outEntered.files);
    else expect(outTaken.files).toBeGreaterThanOrEqual(outEntered.files);
  });
});
