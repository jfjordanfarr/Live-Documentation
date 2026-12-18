/** A local scan stays in this tab, including the places a reader visits and returns to with Back. */
import { expect, test, type Page } from "@playwright/test";
import { compressToEncodedURIComponent } from "lz-string";
import fs from "node:fs";
import path from "node:path";

import { linkOf, readLink } from "./link-state";
import { SCANNER_HTML } from "./scanner-drop";
import { choose } from "./search-bar";
import { knowledgeCenter, openKnowledgeCenter, scanAction } from "./shell-nav";

test.use({ contextOptions: { reducedMotion: "reduce", serviceWorkers: "block" } });

const scanner = "https://example.invalid/scan.html?host=keep";

/** Serve a copy solely by interception. No request can reach a server. */
async function intercept(page: Page, body = fs.readFileSync(SCANNER_HTML)): Promise<string[]> {
  const loads: string[] = [];
  await page.route("**/*", async route => {
    const url = route.request().url();
    if (!route.request().isNavigationRequest()) return route.abort();
    loads.push(url);
    await route.fulfill({ contentType: "text/html", body });
  });
  await page.goto(scanner);
  return loads;
}

async function scan(page: Page, folder: string, add = false): Promise<void> {
  const tag = path.basename(folder);
  fs.mkdirSync(path.join(folder, "src"), { recursive: true });
  fs.writeFileSync(path.join(folder, "src/Relay47.ts"), `/** Relay for ${tag}. */\nexport class Relay47 {}`);
  fs.writeFileSync(path.join(folder, "Other52.ts"), 'import { Relay47 } from "./src/Relay47"; export class Other52 extends Relay47 {}');
  await page.setInputFiles(add ? "#scanner-add-folder-input" : "#scanner-folder-input", folder);
  await expect(page.locator("#scanner-leave-out")).toHaveAttribute("data-walk", "ended");
  await page.click("#scanner-start-scan");
  await page.waitForFunction(() => window.__liveDocsScanner?.state === "explorer");
}

async function viewCode(page: Page): Promise<string> {
  await page.click("#share-view-btn");
  await expect(page.getByLabel("Share link", { exact: true })).toHaveCount(0);
  const code = await page.getByRole("textbox", { name: "Copy view code", exact: true }).inputValue();
  await page.keyboard.press("Escape");
  return code;
}

test("Save Copy can be checked and closed by pointer on a narrow map, from the top bar", async ({ page }, info) => {
  await page.setViewportSize({ width: 760, height: 800 });
  await intercept(page);
  await scan(page, info.outputPath("Bundle26"));
  await (await scanAction(page, "#scanner-save-copy-btn")).click();
  await expect(page.locator("#scanner-save-trust")).toBeInViewport({ ratio: 1 });
  await page.click("#scanner-save-close");
  await expect(page.locator("#scanner-save-trust")).toBeHidden();
  await expect(page.locator("#frame-more-btn")).toBeVisible();
  await expect(await scanAction(page, "#scanner-save-copy-btn")).toBeVisible();
});

test("reloading the hosted scanner never sends the name of a pinned local file", async ({ page }, info) => {
  const loads = await intercept(page);
  await scan(page, info.outputPath("Bundle26"));
  expect(page.url()).toBe(scanner);
  await choose(page, "subject", "Relay47.ts", { file: "src/Relay47.ts" });
  const pin = page.locator('.node-card[data-id="src/Relay47.ts"] .local-file-pin');
  await expect(pin).toHaveAttribute("aria-pressed", "true");
  const code = await viewCode(page);
  expect(readLink(code).pins).toEqual(["src/Relay47.ts"]);
  // The default view is a valid destination. Refusing an unreadable code must not take us there.
  await page.click("#share-view-btn");
  const paste = page.getByLabel("Open shared view");
  for (const v of [2, 3, 5]) {
    await paste.fill(`ld:${compressToEncodedURIComponent(JSON.stringify({ v, w: "sources" }))}`);
    await paste.press("Enter");
    await expect(page.locator(".share-popover-error")).toBeVisible();
    await expect(pin).toHaveAttribute("aria-pressed", "true");
  }
  await page.keyboard.press("Escape");
  await openKnowledgeCenter(page);
  const source = knowledgeCenter(page);
  await expect(source.locator("button.sources-seed")).toHaveCount(1);
  await expect(source.locator('a[href*="dir="], a[href*="node="]')).toHaveCount(0);
  await page.click("#history-back");
  await expect(pin).toHaveAttribute("aria-pressed", "true");
  await page.click("#history-forward");
  await source.locator("summary", { hasText: "By directory" }).click();
  await source.getByRole("button", { name: "src", exact: true }).press("Enter");
  await expect(page.locator("#view-map.active")).toBeVisible();
  expect(readLink((await viewCode(page))).openFolders.includes("src/")).toBe(true);
  await page.goBack();
  await expect(source).toBeVisible();
  await page.goForward();
  await expect(page.locator("#view-map.active")).toBeVisible();
  const bytes = await page.evaluate(() => Array.from(window.__liveDocsScanner!.getLastScanBytes()!));
  expect(loads).toEqual([scanner]);
  await page.reload();
  expect(loads).toEqual([scanner, scanner]);

  // Opening the saved bytes and pasting the View code restores the pin without making a new address.
  await page.setInputFiles("#scanner-fpk-input", {
    name: "picked.fpk", mimeType: "application/octet-stream", buffer: Buffer.from(bytes)
  });
  await page.click("#share-view-btn");
  await page.getByLabel("Open shared view").fill(code);
  await page.getByLabel("Open shared view").press("Enter");
  await expect(pin).toHaveAttribute("aria-pressed", "true");
  expect(page.url()).toBe(scanner);
  await page.reload();
  expect(loads).toEqual([scanner, scanner, scanner]);
});

test("adding a folder to an embedded scan leaves its old addresses behind", async ({ page }, info) => {
  await intercept(page);
  await scan(page, info.outputPath("Bundle26"));
  const saved = await page.evaluate(() => window.__liveDocsScanner!.serializeFilledHtml());
  await page.unroute("**/*");
  const loads = await intercept(page, Buffer.from(saved));
  await openKnowledgeCenter(page);
  expect(linkOf(page).place).toBe("sources");
  await scan(page, info.outputPath("Partner19"), true);
  await expect(page.locator("#view-world.active")).toBeVisible();
  await expect(page.locator("#history-back")).toBeDisabled();
  expect(page.url()).toBe(scanner);
  // Browser Back can still reach an entry for the old, single-folder map. It must not load it into this board.
  await page.goBack();
  expect(linkOf(page).place).toBe("map");
  await expect(page.locator("#view-world.active")).toBeVisible();
  await page.goForward();
  await page.locator('.w-focus[data-focus="Partner19"]').press("Enter");
  await page.click(".world-evidence details.files summary");
  const files = page.locator(".world-evidence details.files");
  await expect(files.locator("a[href]")).toHaveCount(0);
  await files.getByRole("button", { name: "src/Relay47.ts" }).click();
  await expect(page.locator("#view-map.active")).toBeVisible();
  await expect(page.locator('.node-card[data-id="Partner19/src/Relay47.ts"]')).toBeVisible();
  expect(page.url()).toBe(scanner);
  expect(loads).toEqual([scanner]);
});
