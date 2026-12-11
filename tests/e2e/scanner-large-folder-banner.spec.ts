import { expect, test } from "@playwright/test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { SCANNER_HTML } from "./scanner-drop";

/**
 * End-to-end regressions for the Option B large-folder warning banner on the scanning page's leave-out screen:
 * - Ordinary repositories (such as `estate`) never show the warning banner.
 * - Multi-copy / multi-branch folders show the amber-bordered banner with honest phrasing (never contradicting its own
 *   memory ratio) paired with a one-click `"Keep one copy: <name>"` button that adds the extra copies to Your List,
 *   clears the banner, and supports one-click Undo.
 * - Large single-copy folders show the banner without a copy button.
 * - When `performance.memory.jsHeapSizeLimit` is unavailable (non-Chromium browsers), the banner states what the page
 *   knows (file counts and text size) and never invents a tab memory ceiling.
 */

const REPO = path.resolve(__dirname, "..", "..");
const ESTATE_FIXTURE = path.join(REPO, "tests", "integration", "programs", "csharp", "estate");

function writeSyntheticTree(root: string, prefix: string, count: number): void {
  const subdirs = ["Server/Code", "Web/Controls", "Providers/Mail", "Core/Models"];
  for (const sub of subdirs) {
    fs.mkdirSync(path.join(root, prefix, sub), { recursive: true });
  }
  const body = "namespace Sample { public class Item { public int Id { get; set; } } }\n";
  for (let i = 0; i < count; i += 1) {
    const sub = subdirs[i % subdirs.length];
    fs.writeFileSync(path.join(root, prefix, sub, `Item${i}.cs`), body, "utf8");
  }
}

test.describe("large-folder warning banner (Option B) on the leave-out screen", () => {
  let tmpRoot = "";
  let multiCopyDir = "";
  let largeSingleDir = "";

  test.beforeAll(() => {
    if (!fs.existsSync(SCANNER_HTML)) {
      throw new Error(`Missing ${SCANNER_HTML}. Run \`npm run live-documentation:scanner\` or \`npm run e2e:bundles\`.`);
    }
    tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "scanner-large-banner-e2e-"));

    // 4 copies x 1,400 = 5,600 readable files across nested subdirectories.
    multiCopyDir = path.join(tmpRoot, "MultiCopyExport");
    writeSyntheticTree(multiCopyDir, "App/Trunk", 1400);
    writeSyntheticTree(multiCopyDir, "App/Branches/1.0", 1400);
    writeSyntheticTree(multiCopyDir, "App/Branches/2.0", 1400);
    writeSyntheticTree(multiCopyDir, "App/Releases/1.0", 1400);

    // 12,200 distinct readable files with no repeated folder copies.
    largeSingleDir = path.join(tmpRoot, "LargeSingleTree");
    writeSyntheticTree(largeSingleDir, "Monolith", 12200);
  });

  test.afterAll(() => {
    if (tmpRoot) fs.rmSync(tmpRoot, { recursive: true, force: true });
  });

  test("stays hidden on an ordinary repository (estate)", async ({ page }) => {
    await page.goto(pathToFileURL(SCANNER_HTML).href);
    await page.setInputFiles("#scanner-folder-input", ESTATE_FIXTURE);
    await expect(page.locator("#scanner-leave-out")).toBeVisible({ timeout: 15_000 });
    await expect(page.locator("#scanner-leave-out")).toHaveAttribute("data-walk", "ended");
    await expect(page.locator("#scanner-size-banner")).toBeHidden();
  });

  test("shows Option B with Keep one copy on a multi-copy export, hides after clicking it, and restores on Undo", async ({ page }) => {
    test.setTimeout(90_000);
    await page.goto(pathToFileURL(SCANNER_HTML).href);
    await page.setInputFiles("#scanner-folder-input", multiCopyDir);
    await expect(page.locator("#scanner-leave-out")).toBeVisible({ timeout: 30_000 });
    await expect(page.locator("#scanner-leave-out")).toHaveAttribute("data-walk", "ended", { timeout: 60_000 });

    const banner = page.locator("#scanner-size-banner");
    const keepBtn = page.locator("#scanner-size-keep-one");
    await expect(banner).toBeVisible();
    await expect(banner).toContainText("5,600 files to read");
    await expect(banner).toContainText("3 other copies of App/Trunk");
    // Must not contradict itself when the estimate (~370 MB) is far below Chromium's tab limit.
    await expect(banner).not.toContainText("more than");
    await expect(banner).not.toContainText("run out of memory");
    await expect(keepBtn).toBeVisible();
    await expect(keepBtn).toHaveText("Keep one copy: App/Trunk");

    // Clicking "Keep one copy" adds the 3 extra copies to Your List and clears the warning banner.
    await keepBtn.click();
    await expect(page.locator("#scanner-leave-out")).toHaveAttribute("data-walk", "ended", { timeout: 30_000 });
    await expect(banner).toBeHidden();
    await expect(page.locator("#scanner-totals")).toContainText("1,400 files will be read");
    const listValue = await page.locator("#scanner-list").inputValue();
    expect(listValue).toContain("### Other copies of App/Trunk");
    expect(listValue).toContain("/App/Branches/1.0/");
    expect(listValue).toContain("/App/Branches/2.0/");
    expect(listValue).toContain("/App/Releases/1.0/");

    // Undo removes the block and brings the warning banner back cleanly.
    await page.locator("#scanner-undo").click();
    await expect(page.locator("#scanner-leave-out")).toHaveAttribute("data-walk", "ended", { timeout: 30_000 });
    await expect(banner).toBeVisible();
    await expect(keepBtn).toHaveText("Keep one copy: App/Trunk");
  });

  test("warns on a large single-copy folder without a copy button, and falls back honestly without jsHeapSizeLimit", async ({ context }) => {
    test.setTimeout(90_000);

    // 1. Standard Chromium (jsHeapSizeLimit present)
    const chromiumPage = await context.newPage();
    await chromiumPage.goto(pathToFileURL(SCANNER_HTML).href);
    await chromiumPage.setInputFiles("#scanner-folder-input", largeSingleDir);
    await expect(chromiumPage.locator("#scanner-leave-out")).toHaveAttribute("data-walk", "ended", { timeout: 60_000 });
    await expect(chromiumPage.locator("#scanner-size-banner")).toBeVisible();
    await expect(chromiumPage.locator("#scanner-size-banner")).toContainText("12,200 files to read");
    await expect(chromiumPage.locator("#scanner-size-banner")).toContainText("limit");
    await expect(chromiumPage.locator("#scanner-size-keep-one")).toBeHidden();
    await chromiumPage.close();

    // 2. Non-Chromium fallback (performance.memory absent): never invents a browser RAM ceiling
    const fallbackPage = await context.newPage();
    await fallbackPage.addInitScript(() => {
      Object.defineProperty(performance, "memory", { value: undefined, configurable: true });
    });
    await fallbackPage.goto(pathToFileURL(SCANNER_HTML).href);
    await fallbackPage.setInputFiles("#scanner-folder-input", largeSingleDir);
    await expect(fallbackPage.locator("#scanner-leave-out")).toHaveAttribute("data-walk", "ended", { timeout: 60_000 });
    const fallbackBanner = fallbackPage.locator("#scanner-size-banner");
    await expect(fallbackBanner).toBeVisible();
    await expect(fallbackBanner).toContainText("12,200 files to read");
    await expect(fallbackBanner).toContainText("of text");
    await expect(fallbackBanner).not.toContainText("limit");
    await expect(fallbackBanner).not.toContainText("tab's");
    await expect(fallbackPage.locator("#scanner-size-keep-one")).toBeHidden();
    await fallbackPage.close();
  });
});
