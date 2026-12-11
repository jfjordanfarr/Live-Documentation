import { expect, test } from "@playwright/test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { BLOCK_REFUSED } from "../../packages/explorer/src/client/worker-block";
import { SCANNER_HTML } from "./scanner-drop";

/**
 * End-to-end integrity regressions for the scanning page's non-executable code blocks on `file://`:
 * - Modifying or deleting the gzipped base64 worker script block refuses the scan in plain words before any worker runs.
 * - Modifying or deleting any WebAssembly grammar block (runtime or language) refuses the scan in plain words rather
 *   than silently dropping files or opening an empty/partial Explorer.
 * - Self-saving a folder whose name contains `<!--` preserves valid RFC 8259 JSON metadata across reload under the
 *   exact same CSP script hash.
 */

const REPO = path.resolve(__dirname, "..", "..");
const ESTATE_FIXTURE = path.join(REPO, "tests", "integration", "programs", "csharp", "estate");

function flipLastBase64Char(payload: string): string {
  const index = Math.max(0, payload.length - 5);
  const replacement = payload[index] === "A" ? "B" : "A";
  return `${payload.slice(0, index)}${replacement}${payload.slice(index + 1)}`;
}

test.describe("scanning page worker and grammar block integrity on file://", () => {
  let tmpRoot = "";
  let baseHtml = "";

  test.beforeAll(() => {
    if (!fs.existsSync(SCANNER_HTML)) {
      throw new Error(`Missing ${SCANNER_HTML}. Run \`npm run live-documentation:scanner\` or \`npm run e2e:bundles\`.`);
    }
    tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "scanner-integrity-e2e-"));
    baseHtml = fs.readFileSync(SCANNER_HTML, "utf8");
  });

  test.afterAll(() => {
    if (tmpRoot) fs.rmSync(tmpRoot, { recursive: true, force: true });
  });

  test("refuses a tampered worker block on file:// without running it", async ({ page }) => {
    const tampered = baseHtml.replace(
      /(<script id="live-docs-scan-worker" type="application\/octet-stream">)([A-Za-z0-9+/=]+)(<\/script>)/u,
      (_, open: string, payload: string, close: string) => `${open}${flipLastBase64Char(payload)}${close}`
    );
    expect(tampered).not.toBe(baseHtml);
    const htmlPath = path.join(tmpRoot, "tampered-worker.html");
    fs.writeFileSync(htmlPath, tampered, "utf8");

    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto(pathToFileURL(htmlPath).href);
    await page.setInputFiles("#scanner-folder-input", ESTATE_FIXTURE);
    await expect(page.locator("#scanner-leave-out")).toHaveAttribute("data-walk", "ended", { timeout: 15_000 });
    await page.locator("#scanner-start-scan").click();

    await expect(page.locator("#scanner-error")).toBeVisible({ timeout: 15_000 });
    await expect(page.locator("#scanner-error")).toContainText(BLOCK_REFUSED);
    expect(await page.evaluate(() => (window as unknown as { __liveDocsScanner?: { state: string } }).__liveDocsScanner?.state)).toBe("error");
    expect(pageErrors).toEqual([]);
  });

  test("refuses a tampered grammar block on file:// instead of silently dropping files", async ({ page }) => {
    const tampered = baseHtml.replace(
      /(<script type="application\/octet-stream" data-grammar="c-sharp">)([A-Za-z0-9+/=]+)(<\/script>)/u,
      (_, open: string, payload: string, close: string) => `${open}${flipLastBase64Char(payload)}${close}`
    );
    expect(tampered).not.toBe(baseHtml);
    const htmlPath = path.join(tmpRoot, "tampered-grammar.html");
    fs.writeFileSync(htmlPath, tampered, "utf8");

    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto(pathToFileURL(htmlPath).href);
    await page.setInputFiles("#scanner-folder-input", ESTATE_FIXTURE);
    await expect(page.locator("#scanner-leave-out")).toHaveAttribute("data-walk", "ended", { timeout: 15_000 });
    await page.locator("#scanner-start-scan").click();

    await expect(page.locator("#scanner-error")).toBeVisible({ timeout: 15_000 });
    await expect(page.locator("#scanner-error")).toContainText(BLOCK_REFUSED);
    expect(await page.evaluate(() => (window as unknown as { __liveDocsScanner?: { state: string } }).__liveDocsScanner?.state)).toBe("error");
    expect(pageErrors).toEqual([]);
  });

  test("refuses a deleted grammar block on file:// even when scanning a TypeScript-only folder", async ({ page }) => {
    const deleted = baseHtml.replace(
      /<script type="application\/octet-stream" data-grammar="python">[A-Za-z0-9+/=]+<\/script>/u,
      ""
    );
    expect(deleted).not.toBe(baseHtml);
    const htmlPath = path.join(tmpRoot, "deleted-grammar.html");
    fs.writeFileSync(htmlPath, deleted, "utf8");

    const tsFolder = path.join(tmpRoot, "ts-only");
    fs.mkdirSync(tsFolder, { recursive: true });
    fs.writeFileSync(path.join(tsFolder, "index.ts"), "export const answer = 42;\n", "utf8");

    await page.goto(pathToFileURL(htmlPath).href);
    await page.setInputFiles("#scanner-folder-input", tsFolder);
    await expect(page.locator("#scanner-leave-out")).toHaveAttribute("data-walk", "ended", { timeout: 15_000 });
    await page.locator("#scanner-start-scan").click();

    await expect(page.locator("#scanner-error")).toBeVisible({ timeout: 15_000 });
    await expect(page.locator("#scanner-error")).toContainText(BLOCK_REFUSED);
  });

  test("round-trips a folder name containing <!-- through self-saved Filled HTML cleanly", async ({ context }) => {
    test.setTimeout(60_000);
    const folder = path.join(tmpRoot, "demo<!--comment");
    fs.mkdirSync(folder, { recursive: true });
    fs.writeFileSync(path.join(folder, "app.ts"), "export function greet(): string { return 'hi'; }\n", "utf8");

    const page = await context.newPage();
    await page.goto(pathToFileURL(SCANNER_HTML).href);
    await page.setInputFiles("#scanner-folder-input", folder);
    await expect(page.locator("#scanner-leave-out")).toHaveAttribute("data-walk", "ended", { timeout: 15_000 });
    await page.locator("#scanner-start-scan").click();
    await page.waitForFunction(() => (window as unknown as { __liveDocsScanner?: { state: string } }).__liveDocsScanner?.state === "explorer", undefined, { timeout: 45_000 });

    const filledHtml = await page.evaluate(() => (window as unknown as { __liveDocsScanner: { serializeFilledHtml(): string } }).__liveDocsScanner.serializeFilledHtml());
    const filledPath = path.join(tmpRoot, "comment-filled.html");
    fs.writeFileSync(filledPath, filledHtml, "utf8");
    await page.close();

    const reopened = await context.newPage();
    await reopened.goto(pathToFileURL(filledPath).href);
    await reopened.waitForFunction(() => (window as unknown as { __liveDocsScanner?: { state: string } }).__liveDocsScanner?.state === "explorer", undefined, { timeout: 20_000 });
    await expect(reopened.locator(".scanner-bar-folder")).toHaveText("demo<!--comment");
    await reopened.close();
  });
});
