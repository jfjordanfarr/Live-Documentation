import { expect, test, type Page } from "@playwright/test";

import { compressSnapshot, DEFAULT_SNAPSHOT } from "../../packages/explorer/src/client/persistence/compressed-url-state";
import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import { AA_SMALL_TEXT, backdrop, contrastRatio, parseColour } from "./contrast";
import { AT_READING_SIZE, localMapStill } from "./still-picture";

/**
 * A file no reader read is said to be unread wherever the 2D map and the search show it ("The map does not lie ... what
 * was unread, left out or hidden is said"). The engine's one rule answers it (`noReaderHandles`, the rule the generator
 * writes such a doc's note by and the walk of Knowledge Sources lists it as "Not read" by): a file whose kind no reader
 * handles and that is not an image, a font or a recording. Its card says "Not read", Knowledge Sources' own words,
 * where a card of a file read that offers nothing says "No public symbols"; its search row says the same where a file
 * read says its kind; each says on hover and to assistive technology which kind no reader handles yet. A file that was
 * read says neither.
 *
 * How such a card is drawn beyond its words is a trial for the owner's eye (2026-12-03, Tuning's Unread Files), three
 * forms each different at the picture's own size: Said, the words alone; Receding, the whole card standing back, its
 * backing's edges and rims with it, its name and "Not read" still read at 4.5 to 1; and Gathered, a directory's unread
 * files together in one closed place at the foot of its files, in the product's words and counted, which a press lists
 * and from which a pin draws one.
 */
test.use({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });

/** Read by no reader: no extension, and no reader reads it by name. */
const UNREAD = ".gitattributes";
/** Read by the TypeScript parser. */
const READ = "eslint.config.js";

/** This repository's top level at reading size, under one of Tuning's Unread Files choices (Said, its default, when none). */
async function landOnTheTopLevel(page: Page, unreadFiles?: string): Promise<void> {
  await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
    key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...AT_READING_SIZE, searchStarts: 0, ...(unreadFiles ? { unreadFiles } : null) } } })
  });
  await page.goto(`/?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, view: "map", perspective: "2d", openDirectories: new Set([""]) })}`);
  await page.locator(`#map-container .node-card[data-id="${READ}"]`).waitFor();
  await localMapStill(page);
}

/**
 * How strongly an element is drawn: the product of its own and its ancestors' opacity and filter opacity, as the
 * browser composes them; 1 is full strength. A pseudo-element's own opacity counts when one is named.
 */
const strength = (page: Page, selector: string, pseudo?: "::before" | "::after") => page.evaluate(({ selector, pseudo }) => {
  const element = document.querySelector(selector);
  if (!element) return null;
  const own = (style: CSSStyleDeclaration): number => {
    const filtered = /opacity\(([\d.]+)(%?)\)/u.exec(style.filter);
    return Number(style.opacity) * (filtered ? Number(filtered[1]) / (filtered[2] ? 100 : 1) : 1);
  };
  let product = pseudo ? own(getComputedStyle(element, pseudo)) : 1;
  for (let at: Element | null = element; at; at = at.parentElement) product *= own(getComputedStyle(at));
  return product;
}, { selector, pseudo });

test("Tuning's Unread Files offers the words alone, the card receding, and the files gathered", async ({ page }) => {
  await landOnTheTopLevel(page);
  const options = await page.locator("#tuning-unread-files option").evaluateAll(elements => elements.map(element => (element as HTMLOptionElement).value));
  expect(options).toEqual(["said", "receding", "gathered"]);
});

test("Receding: an unread card stands back whole, its documentation's edge with it, and its name and Not read stay readable", async ({ page }) => {
  await landOnTheTopLevel(page, "receding");
  const card = `#map-container .node-card[data-id="${UNREAD}"]`, read = `#map-container .node-card[data-id="${READ}"]`;
  // The unread card is documented, as the read one beside it is: its edge recedes with it, and the read card's does not.
  await expect(page.locator(card)).toHaveClass(/doc-backed/u);
  expect(await strength(page, card, "::after")).toBeLessThanOrEqual(0.5);
  expect(await strength(page, read, "::after")).toBe(1);
  // Everything else on it: its description, its path, its controls.
  for (const part of [".node-path", ".local-reading-purpose", ".local-card-actions"]) {
    const drawn = await strength(page, `${card} ${part}`);
    if (drawn !== null) expect(drawn, part).toBeLessThanOrEqual(0.5);
    expect(await strength(page, `${read} ${part}`) ?? 1, `the read card's ${part}`).toBe(1);
  }
  // The name recedes less, so that it is still read at 4.5 to 1 against the card; Not read is drawn whole.
  const name = await strength(page, `${card} .local-file-name-text`);
  expect(name).toBeLessThan(1);
  const said = await page.locator(`${card} .local-unread`).evaluate(element => {
    const card = element.closest<HTMLElement>(".node-card")!;
    return { colour: getComputedStyle(element).color, name: getComputedStyle(card.querySelector(".local-file-name-text")!).color, layers: [...(function* up(at: Element | null): Generator<string> { for (; at; at = at.parentElement) yield getComputedStyle(at).backgroundColor; })(card)].reverse() };
  });
  expect(await strength(page, `${card} .local-unread`)).toBe(1);
  const behind = backdrop(said.layers);
  const nameColour = parseColour(said.name);
  expect(contrastRatio([nameColour[0], nameColour[1], nameColour[2], nameColour[3] * name!], behind), "the name").toBeGreaterThanOrEqual(AA_SMALL_TEXT);
  expect(contrastRatio(parseColour(said.colour), behind), "Not read").toBeGreaterThanOrEqual(AA_SMALL_TEXT);
});

test("Gathered: a directory's unread files stand together in one closed place, counted, which a press lists and a pin draws from", async ({ page }) => {
  await landOnTheTopLevel(page, "gathered");
  // Neither unread file of the top level is drawn as a card; one closed place in their own words counts them.
  await expect(page.locator(`#map-container .node-card[data-id="${UNREAD}"]`)).toHaveCount(0);
  await expect(page.locator("#map-container .node-card[data-id=\".nvmrc\"]")).toHaveCount(0);
  const place = page.locator("#map-container .local-directory-closed.local-gathered-unread");
  await expect(place).toHaveCount(1);
  await expect(place.locator(".local-directory-closed__text")).toHaveText("Not read");
  await expect(place.locator(".local-directory-closed__count")).toHaveText("2 files");
  // It stands at the foot of where they would have stood: below every card and box in its column.
  const below = await page.evaluate(() => {
    const place = document.querySelector<HTMLElement>("#map-container .local-gathered-unread")!.getBoundingClientRect();
    return [...document.querySelectorAll<HTMLElement>("#map-container :is(.node-card, .local-directory-closed):not(.local-gathered-unread)")]
      .map(element => element.getBoundingClientRect())
      .filter(rect => Math.abs(rect.left - place.left) < 2)
      .filter(rect => rect.top > place.top).length;
  });
  expect(below, "nothing of its column stands below the place").toBe(0);
  // A press lists them; pinning one draws it as a card, which says it was not read.
  await place.click();
  const picker = page.locator(".local-cells-picker");
  await expect(picker).toBeVisible();
  await expect(picker.locator(".local-cells-picker__item")).toHaveText([/\.gitattributes/u, /\.nvmrc/u]);
  await picker.locator(".local-cells-picker__item", { hasText: UNREAD }).click();
  await localMapStill(page);
  const drawn = page.locator(`#map-container .node-card[data-id="${UNREAD}"]`);
  await expect(drawn).toHaveCount(1);
  await expect(drawn.locator(".local-unread")).toHaveText("Not read");
  await expect(place.locator(".local-directory-closed__count")).toHaveText("1 file");
});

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
