import { expect, test, type CDPSession, type Page } from "@playwright/test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { textOf } from "@live-documentation/stored-form";

import { DECLARED_NAMES, LEAVE_OUT_LIST, PLANTED_PATH_NAMES, STILL_NAMED, writeLeftOutFixture } from "../integration/live-docs/left-out-fixture";
import { goToLocalMap, openKnowledgeCenter, scanAction } from "./shell-nav";

/**
 * The scanning page's side of the owner's decision of 2026-12-03 that a file a person left out of a scan is never named,
 * only counted: "if it was deliberately excluded, we shouldn't even include its name. We could include the _number_ of
 * excluded files". The engine's own case (`tests/integration/live-docs/left-out-names.test.ts`) holds what a scan
 * writes; this one holds what the page shows and saves, on the same made folder (`left-out-fixture.ts`).
 *
 * The folder is dropped on the page by the browser's own drag, given the fixture's leave-out list on the leave-out
 * screen, and scanned. Then every planted name is searched for, without regard to case, in the text of every view (the
 * 2D map with a kept file pinned, the file's reader, Knowledge Sources, the search's rows for a planted name typed in,
 * the 3D map), in the bytes of a saved copy and of the saved scan and its text form, and in the saved copy opened again;
 * and the list's own lines are searched for in those saved bytes. The leave-out screen itself, where the person chose,
 * goes on naming what it leaves out, and is not searched.
 */

const REPO = path.resolve(__dirname, "..", "..");
const SCANNER_HTML = path.join(REPO, "dist", "scanner", "live-documentation-scanner.html");
/** Where a run keeps its stills of the reader and Knowledge Sources, when asked (`LEFT_OUT_STILLS=<folder>`). */
const STILLS = process.env.LEFT_OUT_STILLS;

test.use({ viewport: { width: 1280, height: 800 } });

/** The list's own lines that leave something out or keep it back: never in anything saved or handed on. */
const LIST_LINES = LEAVE_OUT_LIST.split("\n").map((line) => line.trim()).filter((line) => line && !line.startsWith("#"));

/** Every planted name found in `text`, without regard to case. */
const plantedIn = (text: string): string[] => PLANTED_PATH_NAMES.filter((name) => text.toLowerCase().includes(name.toLowerCase()));

async function drop(page: Page, cdp: CDPSession, folder: string): Promise<void> {
  const box = (await page.locator("#scanner-drop-zone").boundingBox())!;
  const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const data = { items: [], files: [folder], dragOperationsMask: 1 };
  for (const type of ["dragEnter", "dragOver", "drop"] as const) await cdp.send("Input.dispatchDragEvent", { type, ...at, data });
}

/** The page's whole markup and its visible text, the scanning page's own hidden shell set aside. */
const viewText = (page: Page): Promise<string> => page.evaluate(() => {
  const clone = document.body.cloneNode(true) as HTMLElement;
  clone.querySelector("#scanner-shell")?.remove();
  for (const data of clone.querySelectorAll('script[type="application/octet-stream"], script[type="application/json"]')) data.remove();
  return `${clone.outerHTML}\n${document.body.innerText}`;
});

test("a scan in the page never names what its list left out, in any view or anything it saves @alone", async ({ context }) => {
  test.setTimeout(240_000);
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "scanner-left-out-"));
  const saved = fs.mkdtempSync(path.join(os.tmpdir(), "scanner-left-out-saved-"));
  try {
    writeLeftOutFixture(folder);
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await page.goto(pathToFileURL(SCANNER_HTML).href);
    await expect(page.locator("#scanner-drop-zone")).toBeVisible();
    await drop(page, cdp, folder);
    const totals = page.locator("#scanner-totals");
    await expect(page.locator("#scanner-leave-out")).toHaveAttribute("data-walk", "ended", { timeout: 60_000 });
    await page.locator("#scanner-list").fill(LEAVE_OUT_LIST);
    await expect(totals).not.toContainText(/\b0 files left out/u, { timeout: 30_000 });
    await expect(totals).toContainText("left out");
    await page.locator("#scanner-start-scan").click();
    await page.waitForFunction(() => (window as unknown as { __liveDocsScanner?: { state: string } }).__liveDocsScanner?.state === "explorer", undefined, { timeout: 120_000 });
    await page.waitForFunction(() => !!document.querySelector("#map-container .local-placed, #map-container .empty-hint"), undefined, { timeout: 60_000 });

    const seen: Record<string, string> = {};
    seen["2D map, the scan's top"] = await viewText(page);

    // A kept file that leans on left-out ones, pinned by the search, then its reader.
    await page.click("#search-subject");
    await page.keyboard.type("main.ts", { delay: 20 });
    await page.locator("#search-subject-results .search-row--file").first().waitFor({ timeout: 30_000 });
    await page.keyboard.press("Enter");
    await page.locator('#map-container .node-card[data-id="App/main.ts"]').first().waitFor({ timeout: 30_000 });
    await page.waitForTimeout(1500);
    seen["2D map, App/main.ts pinned"] = await viewText(page);
    await page.locator('#map-container .node-card[data-id="App/main.ts"]').first().getByRole("button", { name: "More actions for main.ts" }).first().click();
    await page.getByText("Inspect main.ts", { exact: true }).click();
    const reader = page.locator("#detail-panel.visible");
    await expect(reader).toContainText("App/main.ts", { timeout: 15_000 });
    // The file's own connections to files left out, counted where they stand (the engine's count for this file).
    await expect(reader).toContainText("4 connections to files left out");
    seen["the reader of App/main.ts"] = await viewText(page);
    if (STILLS) await page.screenshot({ path: path.join(STILLS, "m6-reader-main-ts.jpg"), type: "jpeg", quality: 90 });

    // The search's rows for a planted name typed in.
    await page.locator("#search-subject").fill("");
    await page.click("#search-subject");
    await page.keyboard.type("CanaryAlpha", { delay: 20 });
    await page.waitForTimeout(1500);
    seen["the search's rows for CanaryAlpha"] = (await page.locator("#search-subject-results").innerText().catch(() => "")) ?? "";
    await page.keyboard.press("Escape");

    // Knowledge Sources: the connections to files left out, and what the scan left out, counted from its own record.
    await page.locator("#detail-close").click();
    await openKnowledgeCenter(page);
    const sources = page.locator("#view-sources");
    await expect(sources).toContainText("15 connections to files left out, from 8 files", { timeout: 15_000 });
    await expect(sources.locator('[data-row="scan"]')).toHaveCount(0);
    await expect.soft(sources.locator('[data-row="left-out-by-list"]'), "what the scan left out, counted in Knowledge Sources").toContainText(/\d+ files? left out/u);
    seen["Knowledge Sources"] = await viewText(page);
    if (STILLS) await page.screenshot({ path: path.join(STILLS, "m6-knowledge-sources.jpg"), type: "jpeg", quality: 90 });

    // The 3D map.
    await goToLocalMap(page);
    await page.getByRole("button", { name: "3D", exact: true }).click();
    await expect(page.locator("#graph-svg canvas")).toHaveCount(1, { timeout: 30_000 });
    await page.waitForTimeout(2000);
    seen["3D map"] = await viewText(page);

    for (const [view, text] of Object.entries(seen)) expect(plantedIn(text), `left-out names in ${view}`).toEqual([]);

    // What is saved and handed on: a filled copy, and the scan itself, with its text form.
    const html = await page.evaluate(() => (window as unknown as { __liveDocsScanner: { serializeFilledHtml(): string } }).__liveDocsScanner.serializeFilledHtml());
    const fpk = Buffer.from(await page.evaluate(() => {
      const bytes = (window as unknown as { __liveDocsScanner: { getLastScanBytes(): Uint8Array } }).__liveDocsScanner.getLastScanBytes();
      let text = "";
      for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      return btoa(text);
    }), "base64");
    const factText = await textOf(new Uint8Array(fpk));
    expect(factText.ok).toBe(true);
    const facts = factText.ok ? factText.value : "";
    for (const [what, text] of [["the saved copy", html], ["the saved scan's bytes", fpk.toString("latin1")], ["the saved scan's text form", facts]] as const) {
      expect(plantedIn(text), `left-out names in ${what}`).toEqual([]);
      expect(LIST_LINES.filter((line) => text.includes(line)), `the list's lines in ${what}`).toEqual([]);
    }
    // What must still be found: the names left-out files declare where kept code uses them, and a broken reference.
    for (const { name } of DECLARED_NAMES) expect(facts, name).toContain(name);
    expect(facts).toContain(STILL_NAMED);

    // The saved copy opened again.
    const savedFile = path.join(saved, "left-out-filled.html");
    fs.writeFileSync(savedFile, html, "utf8");
    const again = await context.newPage();
    await again.goto(pathToFileURL(savedFile).href);
    await again.waitForFunction(() => (window as unknown as { __liveDocsScanner?: { state: string } }).__liveDocsScanner?.state === "explorer", undefined, { timeout: 60_000 });
    await again.waitForFunction(() => !!document.querySelector("#map-container .local-placed, #map-container .empty-hint"), undefined, { timeout: 60_000 });
    await openKnowledgeCenter(again);
    await expect(again.locator("#view-sources")).toContainText("15 connections to files left out, from 8 files", { timeout: 15_000 });
    expect(plantedIn(await viewText(again)), "left-out names in the saved copy opened again").toEqual([]);
    // A saved copy does not know the list: it offers no "Save Leave-Out List".
    await (await scanAction(again, "#scanner-save-copy-btn")).click();
    await expect(again.locator("#scanner-save-dialog")).toBeVisible();
    await expect(again.locator("#scanner-save-gitignore")).toHaveCount(0);
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
    fs.rmSync(saved, { recursive: true, force: true });
  }
});
