import { expect, test, type Page } from "@playwright/test";

import { compressSnapshot, DEFAULT_SNAPSHOT } from "../../packages/explorer/src/client/persistence/compressed-url-state";
import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import { AT_READING_SIZE, localMapStill } from "./still-picture";

/**
 * A file no reader read is said to be unread wherever the 2D map and the search show it ("The map does not lie ... what
 * was unread, left out or hidden is said"). The engine's one rule answers it (`noReaderHandles`, the rule the generator
 * writes such a doc's note by and the walk of Knowledge Sources lists it as "Not read" by): a file whose kind no reader
 * handles and that is not an image, a font or a recording. Its card says "Not read", Knowledge Sources' own words,
 * where a card of a file read that offers nothing says "No public symbols"; its search row says the same where a file
 * read says its kind; each says on hover and to assistive technology which kind no reader handles yet. A file that was
 * read says neither.
 */
test.use({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });

/** Read by no reader: no extension, and no reader reads it by name. */
const UNREAD = ".gitattributes";
/** Read by the TypeScript parser. */
const READ = "eslint.config.js";

async function landOnTheTopLevel(page: Page): Promise<void> {
  await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
    key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...AT_READING_SIZE, searchStarts: 0 } } })
  });
  await page.goto(`/?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, view: "map", perspective: "2d", openDirectories: new Set([""]) })}`);
  await page.locator(`#map-container .node-card[data-id="${UNREAD}"]`).waitFor();
  await localMapStill(page);
}

test("an unread file's card says Not read where a read file's says what it offers, and names the kind no reader handles", async ({ page }) => {
  await landOnTheTopLevel(page);
  const unread = page.locator(`#map-container .node-card[data-id="${UNREAD}"]`);
  await expect(unread).not.toContainText("No public symbols");
  const said = unread.locator(".local-unread");
  await expect(said).toHaveText("Not read");
  await expect(said).toBeVisible();
  // Its explanation on hover and its name for assistive technology: which kind no reader handles yet.
  expect(await said.getAttribute("title")).toBe(`No reader for files named ${UNREAD} yet: what this file uses is unknown`);
  expect(await said.getAttribute("aria-label")).toBe(`Not read. No reader for files named ${UNREAD} yet: what this file uses is unknown`);
  // A file that was read says nothing of the kind.
  const read = page.locator(`#map-container .node-card[data-id="${READ}"]`);
  await expect(read).toBeVisible();
  await expect(read.locator(".local-unread")).toHaveCount(0);
  await expect(read).not.toContainText("Not read");
});

test("an unread file's search row says Not read where a read file's says its kind", async ({ page }) => {
  await landOnTheTopLevel(page);
  await page.click("#search-subject");
  await page.keyboard.type(UNREAD);
  const unreadRow = page.locator("#search-subject-results .search-row--file").filter({ has: page.locator(".search-row-context", { hasText: new RegExp(`^${UNREAD.replace(".", "\\.")}$`, "u") }) });
  await expect(unreadRow).toHaveCount(1);
  const badge = unreadRow.locator(".search-row-badge");
  await expect(badge).toHaveText("Not read");
  expect(await badge.getAttribute("title")).toBe(`No reader for files named ${UNREAD} yet: what this file uses is unknown`);
  // The row's explanation for a screen reader, which reads the row the keyboard stands on.
  expect(await unreadRow.getAttribute("aria-description")).toBe(`Not read. No reader for files named ${UNREAD} yet: what this file uses is unknown`);
  await page.fill("#search-subject", "");
  await page.keyboard.type(READ);
  const readRow = page.locator("#search-subject-results .search-row--file").filter({ has: page.locator(".search-row-context", { hasText: new RegExp(`^${READ.replace(".", "\\.")}$`, "u") }) });
  await expect(readRow).toHaveCount(1);
  await expect(readRow.locator(".search-row-badge")).toHaveText("implementation");
  expect(await readRow.getAttribute("aria-description")).toBeNull();
});
