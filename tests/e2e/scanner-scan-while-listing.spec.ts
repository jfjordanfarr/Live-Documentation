import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";

import { textOf } from "@live-documentation/stored-form";

import { dropFolder, openSlowed, SCANNER_HTML } from "./scanner-drop";
import { makeScaleShapedSample } from "./scanner-sample";
import { openKnowledgeCenter } from "./shell-nav";

/**
 * Scan pressed while the dropped folder is still being listed. Found 2026-12-03 by walking the page: with lines in a
 * remembered list, Scan pressed during the listing scanned at once with what it had, so the scan left files out and its
 * record said nothing was. Ruled by root the same day, as the builder proposed: the press is kept, Scan waits for the
 * listing's end and then scans, the button standing pressed and the screen saying, in its words for listing, what it
 * waits for; there is one walk, and the record is true.
 *
 * The case: a remembered list with lines, the listing slowed (every folder's listing waits before it answers), Scan
 * pressed as soon as the leave-out screen shows; then the saved scan's record of what was left out and Knowledge
 * Sources' row for it are those of the same list scanned after the listing has ended.
 */

/** The remembered list: lines that leave out the sample's packages, build output and its scripts' folder. */
const LIST = "packages/\nbin/\nobj/\n";

/** How long each folder's listing waits before it answers, in milliseconds: enough that Scan is pressed mid-listing. */
const LISTING_WAITS_MS = 40;

/** The saved scan's own record of what it left out (its text form's `left-out` rows), and Knowledge Sources' row. */
async function whatWasLeftOut(page: Page): Promise<{ record: string[]; row: string }> {
  await page.waitForFunction(() => (window as unknown as { __liveDocsScanner?: { state: string } }).__liveDocsScanner?.state === "explorer", undefined, { timeout: 120_000 });
  const fpk = Buffer.from(await page.evaluate(() => {
    const bytes = (window as unknown as { __liveDocsScanner: { getLastScanBytes(): Uint8Array } }).__liveDocsScanner.getLastScanBytes();
    let text = "";
    for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(text);
  }), "base64");
  const facts = await textOf(new Uint8Array(fpk));
  expect(facts.ok).toBe(true);
  const record = (facts.ok ? facts.value : "").split("\n").filter((line) => line.includes('"left-out"'));
  await page.waitForFunction(() => !!document.querySelector("#map-container .local-placed, #map-container .empty-hint"), undefined, { timeout: 60_000 });
  await openKnowledgeCenter(page);
  // The list's rows: its files left out, and its folders left out whole without being looked inside.
  const rows = page.locator('#view-sources [data-row^="left-out-by-list"]');
  await expect(rows.first()).toBeVisible({ timeout: 15_000 });
  return { record, row: (await rows.allInnerTexts()).map((text) => text.trim()).join("\n") };
}

test.describe("Scan pressed while the folder is listed", () => {
  let sample: { root: string; files: number; folders: number } | undefined;
  test.beforeAll(() => {
    if (!fs.existsSync(SCANNER_HTML)) throw new Error(`Missing ${SCANNER_HTML}. Run \`npm run e2e:bundles\`.`);
    sample = makeScaleShapedSample();
  });
  test.afterAll(() => {
    if (sample) fs.rmSync(sample.root, { recursive: true, force: true });
  });

  test("waits for the listing's end, and the scan's record says what the list left out", async ({ context }) => {
    test.setTimeout(240_000);

    // After the listing has ended: the record to equal.
    const after = await context.newPage();
    await openSlowed(after, LIST, LISTING_WAITS_MS);
    await dropFolder(after, sample!.root);
    await expect(after.locator("#scanner-totals")).toContainText("will be read", { timeout: 90_000 });
    await expect(after.locator("#scanner-list")).toHaveValue(LIST);
    await after.locator("#scanner-start-scan").click();
    const expected = await whatWasLeftOut(after);
    expect(expected.record.length, "the list left something out, and the record says so").toBeGreaterThan(0);
    await after.close();

    // Pressed while listing.
    const during = await context.newPage();
    await openSlowed(during, LIST, LISTING_WAITS_MS);
    await dropFolder(during, sample!.root);
    const totals = during.locator("#scanner-totals");
    const scan = during.locator("#scanner-start-scan");
    await expect(scan).toBeVisible({ timeout: 30_000 });
    await expect(totals).toContainText("Listing Files...");
    await scan.click();
    // The press is kept: the button stands pressed, and the screen says what it waits for, in its words for listing.
    await expect(scan).toHaveAttribute("aria-pressed", "true");
    await expect(totals).toContainText("Listing Files...");
    expect(await during.evaluate(() => (window as unknown as { __liveDocsScanner?: { state: string } }).__liveDocsScanner?.state)).toBe("leave-out");
    const got = await whatWasLeftOut(during);
    expect(got.record, "the scan's record of what was left out").toEqual(expected.record);
    expect(got.row, "Knowledge Sources' row for what the scan left out").toBe(expected.row);
  });
});
