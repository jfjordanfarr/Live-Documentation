import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { makeScannerSample } from "./scanner-sample";

/**
 * What a person sees while the scanning page works, on a weak machine: the processor slowed four times through the
 * browser's own protocol, as the walk of 2026-12-03 imitated the owner's work VM
 * (`AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/scanning-page-journey/`). That walk found, on DNN
 * Platform, the progress line standing still for two minutes, its count starting again from the beginning under the
 * same words, the page frozen for up to 16 s at a time while it read, and frozen screens after a folder is chosen and
 * after "Saving... (100%)". These cases hold the page to what the owner asked of it: "even if some amount of
 * precomputation time with reasonable progress indicators is required", in their words "Listing Files...
 * ({fileCountSoFar})", "Reading File Text... ({scannedCount}/{listedCount})", "Saving... (% if available)".
 *
 * Each bound is at least twice the most measured on the made sample (`scanner-sample.ts`), alone and beside load, and
 * says where it was measured.
 */

const REPO = path.resolve(__dirname, "..", "..");
const SCANNER_HTML = path.join(REPO, "dist", "scanner", "live-documentation-scanner.html");

/**
 * The longest the page may show the same progress (words, count and bar) while it scans. Measured 2026-12-03 with the
 * mend, beside four other builders' load: 1,414 ms at most (from "Opening Map..." to the first picture), and again
 * beside six builders' load: 937 ms. Idle, in the whole gate run alone on a quiet machine (the root, 2026-12-03):
 * 874 ms. Before the mend: 15,795 ms.
 */
const MOST_STILL_MS = 3_000;
/**
 * The longest single task of the page's main thread from the folder chosen to the first picture. Measured 2026-12-03
 * with the mend, beside the same load: 1,397 ms at most, during "Opening Map...", and again 932 ms. Idle, in
 * the whole gate on a quiet machine: 870 ms. Before the mend: 7,811 ms.
 */
const LONGEST_TASK_MS = 3_000;

// Plain JavaScript, installed before the page's own script: what the page shows of its progress and when, its long
// tasks, and the moment a folder is handed to it.
const RECORDER = `(() => {
  const now = () => performance.timeOrigin + performance.now();
  const r = { shown: [], longTasks: [], chosenAt: null, firstSeen: {} };
  window.__progressRecord = r;
  new PerformanceObserver((list) => { for (const e of list.getEntries()) r.longTasks.push({ start: performance.timeOrigin + e.startTime, ms: e.duration }); }).observe({ type: "longtask", buffered: true });
  document.addEventListener("change", (event) => { if (event.target && event.target.id === "scanner-folder-input" && r.chosenAt === null) r.chosenAt = now(); }, true);
  const seen = (key, selector) => { if (r.firstSeen[key] === undefined && document.querySelector(selector)) r.firstSeen[key] = now(); };
  const watch = () => {
    const heading = document.querySelector("#scanner-progress-heading")?.textContent?.trim() ?? "";
    const bar = document.querySelector(".scanner-progress-fill")?.style?.width ?? "";
    const last = r.shown[r.shown.length - 1];
    if (heading && (!last || last.heading !== heading || last.bar !== bar)) r.shown.push({ at: now(), heading, bar });
    seen("leaveOutReady", "#scanner-start-scan");
    seen("explorer", "#scanner-explorer-bar");
    seen("picture", "#map-container .local-placed, #map-container .empty-hint");
  };
  new MutationObserver(watch).observe(document, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["style"] });
})();`;

interface Shown { at: number; heading: string; bar: string }
interface ProgressRecord { shown: Shown[]; longTasks: Array<{ start: number; ms: number }>; chosenAt: number | null; firstSeen: Record<string, number> }

/** The words of a heading, without its count: "Reading File Text... (3/9)" is "Reading File Text...". */
const wordsOf = (heading: string): string => heading.replace(/\s*\(.*\)\s*$/u, "");
/** The first number a heading counts, or undefined. */
const countOf = (heading: string): number | undefined => {
  const match = /\(([\d,]+)/u.exec(heading);
  return match ? Number(match[1].replace(/,/gu, "")) : undefined;
};

async function scanSlowed(page: Page, folder: string): Promise<{ record: ProgressRecord; scanPressed: number }> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await page.addInitScript({ content: RECORDER });
  await page.goto(pathToFileURL(SCANNER_HTML).href);
  await expect(page.locator("#scanner-shell")).toBeVisible();
  await page.setInputFiles("#scanner-folder-input", folder);
  await expect(page.locator("#scanner-leave-out")).toHaveAttribute("data-walk", "ended", { timeout: 60_000 });
  const scanPressed = await page.evaluate(() => performance.timeOrigin + performance.now());
  await page.locator("#scanner-start-scan").click();
  await page.waitForFunction(() => (window as unknown as { __liveDocsScanner?: { state: string } }).__liveDocsScanner?.state === "explorer", undefined, { timeout: 280_000, polling: 500 });
  await page.waitForFunction(() => !!document.querySelector("#map-container .local-placed, #map-container .empty-hint"), undefined, { timeout: 60_000, polling: 250 });
  const record = await page.evaluate(() => (window as unknown as { __progressRecord: ProgressRecord }).__progressRecord);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  return { record, scanPressed };
}

test.describe("the scanning page's progress on a weak machine @alone", () => {
  let sample = "";
  let result: { record: ProgressRecord; scanPressed: number } | undefined;

  test.beforeAll(() => {
    if (!fs.existsSync(SCANNER_HTML)) throw new Error(`Missing ${SCANNER_HTML}. Run \`npm run e2e:bundles\`.`);
    sample = makeScannerSample();
  });
  test.afterAll(() => {
    if (sample) fs.rmSync(sample, { recursive: true, force: true });
  });

  // One scan, read by every case below; the first case to run makes it.
  const scanned = async (page: Page): Promise<{ record: ProgressRecord; scanPressed: number }> => {
    result ??= await scanSlowed(page, sample);
    return result;
  };

  test("no count the progress line shows goes backwards or starts again under the same words", async ({ page }) => {
    test.setTimeout(360_000);
    const { record, scanPressed } = await scanned(page);
    const during = record.shown.filter((shown) => shown.at >= scanPressed);
    const finished = new Set<string>();
    let current = "";
    let lastCount = -1;
    for (const shown of during) {
      const words = wordsOf(shown.heading);
      if (words !== current) {
        expect(finished.has(words), `"${words}" shown again after other words: ${during.map((s) => s.heading).join(" | ").slice(0, 2000)}`).toBe(false);
        if (current) finished.add(current);
        current = words;
        lastCount = -1;
      }
      const count = countOf(shown.heading);
      if (count === undefined) continue;
      expect(count, `the count under "${words}" went from ${lastCount} to ${count}`).toBeGreaterThanOrEqual(lastCount);
      lastCount = count;
    }
  });

  test("while the page scans, what it shows of its progress changes at least every few seconds", async ({ page }) => {
    test.setTimeout(360_000);
    const { record, scanPressed } = await scanned(page);
    const end = record.firstSeen.picture;
    const during = record.shown.filter((shown) => shown.at >= scanPressed && shown.at <= end);
    let longest = 0;
    let where = "";
    for (let i = 1; i < during.length; i++) {
      const gap = during[i].at - during[i - 1].at;
      if (gap > longest) { longest = gap; where = `${during[i - 1].heading} → ${during[i].heading}`; }
    }
    const tail = end - (during.at(-1)?.at ?? scanPressed);
    if (tail > longest) { longest = tail; where = `${during.at(-1)?.heading} → the first picture`; }
    console.log(`[scanner-progress] longest still stretch ${Math.round(longest)} ms (${where}); ${during.length} changes`);
    expect(longest, `the progress stood still for ${Math.round(longest)} ms at ${where}`).toBeLessThanOrEqual(MOST_STILL_MS);
  });

  test("the page's longest task from the scan pressed to the first picture stays under its bound", async ({ page }) => {
    test.setTimeout(360_000);
    const { record, scanPressed } = await scanned(page);
    const tasks = record.longTasks.filter((task) => task.start >= scanPressed && task.start <= record.firstSeen.picture);
    const longest = tasks.reduce((best, task) => (task.ms > best.ms ? task : best), { start: 0, ms: 0 });
    const shownThen = [...record.shown].reverse().find((shown) => shown.at <= longest.start)?.heading ?? "";
    console.log(`[scanner-progress] longest task in the scan ${Math.round(longest.ms)} ms (during "${shownThen}"); ${tasks.length} long tasks, ${Math.round(tasks.reduce((s, t) => s + t.ms, 0))} ms in all`);
    expect(longest.ms, `a task of ${Math.round(longest.ms)} ms during "${shownThen}"`).toBeLessThanOrEqual(LONGEST_TASK_MS);
  });

  test("from the folder chosen, and from \"Saving... (100%)\" to the first picture, the page shows that it is working", async ({ page }) => {
    test.setTimeout(360_000);
    const { record } = await scanned(page);
    // From the folder chosen to the leave-out screen: the owner's "Listing Files..." is shown, and the page answers.
    expect(record.chosenAt, "the folder's choice was seen").not.toBeNull();
    const listing = record.shown.find((shown) => shown.at >= record.chosenAt! && shown.at < record.firstSeen.leaveOutReady && wordsOf(shown.heading) === "Listing Files...");
    const choiceTasks = record.longTasks.filter((task) => task.start >= record.chosenAt! - 50 && task.start < record.firstSeen.leaveOutReady);
    const choiceLongest = Math.max(0, ...choiceTasks.map((task) => task.ms));
    console.log(`[scanner-progress] folder chosen → leave-out ready ${Math.round(record.firstSeen.leaveOutReady - record.chosenAt!)} ms, longest task ${Math.round(choiceLongest)} ms, "Listing Files..." shown: ${!!listing}`);
    expect(listing, "\"Listing Files...\" shown while the chosen folder is listed").toBeTruthy();
    expect(choiceLongest, "the longest task between the folder chosen and the leave-out screen").toBeLessThanOrEqual(LONGEST_TASK_MS);

    // From "Saving... (100%)" to the first picture: something is shown after it, and the page answers.
    const saved = record.shown.find((shown) => shown.heading === "Saving... (100%)");
    expect(saved, "\"Saving... (100%)\" was shown").toBeTruthy();
    const after = record.shown.filter((shown) => shown.at > saved!.at && shown.at < record.firstSeen.picture);
    const openingTasks = record.longTasks.filter((task) => task.start >= saved!.at && task.start < record.firstSeen.picture);
    const openingLongest = Math.max(0, ...openingTasks.map((task) => task.ms));
    console.log(`[scanner-progress] "Saving... (100%)" → first picture ${Math.round(record.firstSeen.picture - saved!.at)} ms, longest task ${Math.round(openingLongest)} ms, shown after: ${after.map((s) => s.heading).join(" | ")}`);
    expect(after.length, "the page says what it does after \"Saving... (100%)\"").toBeGreaterThan(0);
    expect(openingLongest, "the longest task between \"Saving... (100%)\" and the first picture").toBeLessThanOrEqual(LONGEST_TASK_MS);
  });
});
