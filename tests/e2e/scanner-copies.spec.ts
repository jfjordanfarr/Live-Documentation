/** Two exported HTML files in one browser can share storage even when they sit in different folders on disk. */
import { expect, test, type Browser, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { PERSISTED_NAV_PREFIX } from "../../packages/explorer/src/client/persistence/local-storage";
import { copyFixture } from "../../scripts/oracle/fixture";
import { SCANNER_HTML } from "./scanner-drop";
import { currentSnapshot } from "./search-bar";

test.use({ contextOptions: { reducedMotion: "reduce" } });
test.describe.configure({ mode: "default", timeout: 90_000 });

let estate: string;
let workbench: string;
let twin: string;
let snapshot: string;
const address = (file: string): string => pathToFileURL(file).href;

async function choose(page: Page, name: string, first = false): Promise<void> {
  await page.setInputFiles(first ? "#scanner-folder-input" : "#scanner-add-folder-input", path.join(estate, name));
  await expect(page.locator("#scanner-leave-out")).toHaveAttribute("data-walk", "ended");
}

async function scan(page: Page): Promise<void> {
  await page.locator("#scanner-start-scan").click();
  await page.waitForFunction(() => window.__liveDocsScanner?.state === "explorer");
}

async function exportPair(browser: Browser, next: string, file: string, share?: string): Promise<void> {
  const page = await browser.newPage();
  try {
    await page.goto(address(SCANNER_HTML));
    await choose(page, "Portal", true);
    await scan(page);
    await choose(page, next);
    await scan(page);
    fs.writeFileSync(file, await page.evaluate(() => window.__liveDocsScanner!.serializeFilledHtml()));
    if (share) fs.writeFileSync(share, await page.evaluate(() => window.__liveDocsScanner!.serializeReadOnlyShareHtml()!));
  } finally {
    await page.close();
  }
}

// Share the exported files, never the browser profile, between these independent visits.
test.beforeAll(async ({ browser }) => {
  estate = copyFixture(path.resolve(__dirname, "../integration/programs/csharp/estate"), "copies-");
  workbench = path.join(estate, "example.html");
  snapshot = path.join(estate, "share.html");
  twin = path.join(estate, "second", "example.html");
  fs.mkdirSync(path.dirname(twin));
  await exportPair(browser, "Gateway", workbench, snapshot);
  fs.copyFileSync(workbench, twin);
});
test.afterAll(() => { if (estate) fs.rmSync(estate, { recursive: true }); });

async function world(page: Page, file: string): Promise<void> {
  await page.goto(address(file));
  await expect(page.locator("#view-world.active")).toBeVisible();
  await page.waitForFunction(() => window.__worldMap?.ready);
}

const state = (page: Page) => page.evaluate(() => window.__worldMap!.state());

test("two workbenches and a read-only copy keep separate boards and share the sky", async ({ page, context }) => {
  await world(page, workbench);
  const { positions, connections, theme } = await state(page);
  const [x, y] = await page.evaluate(() => window.__worldMap!.screenPointOf("Portal"));
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 74, y + 82, { steps: 8 });
  await page.mouse.up();
  await page.getByRole("button", { name: "Show connections", exact: true }).filter({ visible: true }).click();
  await page.keyboard.press("d");
  const moved = await state(page);
  expect(moved.positions.Portal).not.toEqual(positions.Portal);
  expect(moved.connections).not.toBe(connections);
  expect(moved.theme).not.toBe(theme);
  await expect.poll(() => currentSnapshot(page).worldMap?.connections).toBe(moved.connections);
  const shared = new URL(page.url()).search;
  const copy = await context.newPage();
  for (const file of [twin, snapshot]) {
    await world(copy, file);
    expect.soft(await state(copy), file).toMatchObject({ positions, connections, theme: moved.theme });
    await copy.goto(address(file) + shared);
    await expect.poll(async () => (await state(copy)).connections).toBe(moved.connections);
    await world(copy, file);
    expect.soft((await state(copy)).connections, "a received Show connections toggle stays in its link").toBe(connections);
  }
  await world(page, workbench);
  expect(await state(page)).toMatchObject({ positions: moved.positions, connections: moved.connections });
});

test("standalone copies honour incoming places and leave the hosted navigation key alone", async ({ page }) => {
  await world(page, workbench);
  await page.locator('.nav-item[data-view="sources"]').click();
  await expect.poll(() => currentSnapshot(page).view).toBe("sources");
  await page.goto(address(snapshot) + new URL(page.url()).search);
  await expect(page.locator("#view-sources.active")).toBeVisible();
  // Navigation away flushes pending writes. A bare opening still starts on the board.
  await world(page, workbench);
  expect(await page.evaluate(prefix => Object.keys(localStorage).filter(key => key.startsWith(prefix)), PERSISTED_NAV_PREFIX)).toEqual([]);
});

async function excludeConfig(page: Page): Promise<void> {
  await page.locator("#scanner-list").fill("App.config");
  await page.locator("#scanner-ignore-case").uncheck();
  await expect(page.locator("#scanner-left-out")).toContainText("App.config");
}

test("an unfinished exclusion in PaymentService cannot remove the Gateway to Hub connection in another copy", async ({ page, context }) => {
  await world(page, workbench);
  const copy = await context.newPage();
  await world(copy, twin);
  await choose(page, "PaymentService");
  await excludeConfig(page);
  await choose(copy, "Hub");
  expect.soft(await copy.locator("#scanner-list").inputValue()).toBe("");
  expect.soft(await copy.locator("#scanner-ignore-case").isChecked()).toBe(true);
  await scan(copy);
  await copy.waitForFunction(() => window.__worldMap?.ready);
  expect(await copy.evaluate(() => window.__worldMap!.roads())).toContain("Gateway>Hub:net.tcp://hub.onprem.example:8731/PaymentHub:configuration");
  await world(page, workbench);
  await choose(page, "PaymentService");
  await expect(page.locator("#scanner-list")).toHaveValue("App.config");
  await expect(page.locator("#scanner-ignore-case")).not.toBeChecked();
});

test("New Scan in one workbench keeps its list out of New Scan in another", async ({ page }) => {
  for (const file of [workbench, twin]) {
    await world(page, file);
    await page.locator("#scanner-new-scan-btn").click();
    await choose(page, "PaymentService", true);
    if (file === workbench) await excludeConfig(page);
    else expect(await page.locator("#scanner-list").inputValue()).toBe("");
  }
});

test("a revised scan keeps the board at the same address, a different board starts clean and unsaved additions stay in their tab", async ({ page, browser }, info) => {
  const file = info.outputPath("review.html");
  fs.copyFileSync(workbench, file);
  await world(page, file);
  const start = (await state(page)).positions.Portal;
  await page.evaluate(() => window.__worldMap!.move("Portal", 2, 5));
  await choose(page, "Hub");
  await scan(page);
  await page.waitForFunction(() => window.__worldMap?.pieces().includes("Hub"));
  await page.evaluate(() => window.__worldMap!.move("Portal", 3, 6));
  await page.locator('.nav-item[data-view="sources"]').click();
  await page.locator('.nav-item[data-view="world"]').click();
  expect((await state(page)).positions.Portal).toEqual([3, 6]);
  await world(page, file);
  expect.soft((await state(page)).positions.Portal, "the saved board after Add Folder").toEqual([2, 5]);
  // Change only the source inside a known root, then replace Gateway with Hub at the same path.
  const settings = path.join(estate, "Gateway", "GatewaySettings.cs");
  fs.writeFileSync(settings, fs.readFileSync(settings, "utf8").replace("GatewaySettings", "NewSettings"));
  await exportPair(browser, "Gateway", file);
  await world(page, file);
  expect.soft((await state(page)).positions.Portal, "the revised Gateway").toEqual([2, 5]);
  await choose(page, "PaymentService");
  await excludeConfig(page);
  await exportPair(browser, "Hub", file);
  await world(page, file);
  expect(await page.evaluate(() => window.__worldMap!.pieces())).toContain("Hub");
  expect.soft((await state(page)).positions.Portal, "the replacement").toEqual(start);
  await choose(page, "PaymentService");
  expect(await page.locator("#scanner-list").inputValue()).toBe("");
});
