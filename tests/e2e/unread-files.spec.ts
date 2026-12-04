import { expect, test, type Page } from "@playwright/test";

import { compressSnapshot, decompressSnapshot, DEFAULT_SNAPSHOT } from "../../packages/explorer/src/client/persistence/compressed-url-state";
import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import { AA_SMALL_TEXT, backdrop, contrastRatio, parseColour } from "./contrast";
import { AT_READING_SIZE, localMapStill } from "./still-picture";

/**
 * A file no reader reads is said to be unsupported wherever the 2D map and the search show it ("The map does not lie
 * ... what was unread, left out or hidden is said"), in the owner's word of 2026-12-03 (Turn 14), which keeps it apart
 * from a file left out. The engine's one rule answers it (`noReaderHandles`, the rule the generator writes such a doc's
 * note by and the walk of Knowledge Sources lists it as "Unsupported" by): a file whose kind no reader handles and that
 * is not an image, a font or a recording. Its card says "Not supported yet" where a card of a file read that offers
 * nothing says "No public symbols"; its search row says "Unsupported" where a file read says its kind; each says on
 * hover and to assistive technology which kind no reader handles yet. A file that was read says neither.
 *
 * Beyond its words the card stands back whole (the owner's choice of 2026-12-03 among three forms on trial that day):
 * its backing's edges and rims with it, its name and "Not supported yet" still read at 4.5 to 1.
 */
test.use({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });

/** Read by no reader: no extension, and no reader reads it by name. */
const UNREAD = ".gitattributes";
/** Read by the TypeScript parser. */
const READ = "eslint.config.js";
/** What the unread file says of itself on hover. */
const REASON = `Live Documentation cannot read files named ${UNREAD} yet.`;

/** This repository's top level at reading size, with Show Unread Files as given (ticked unless said). */
async function landOnTheTopLevel(page: Page, showUnread = true): Promise<void> {
  await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
    key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...AT_READING_SIZE, searchStarts: 0 } } })
  });
  const filters = { ...DEFAULT_SNAPSHOT.filters, showUnread };
  await page.goto(`/?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, view: "map", perspective: "2d", openDirectories: new Set([""]), filters })}`);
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

test("an unread card stands back whole, its documentation's edge with it, and its name and Not supported yet stay readable", async ({ page }) => {
  await landOnTheTopLevel(page);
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
  // The name recedes less, so that it is still read at 4.5 to 1 against the card; Not supported yet is drawn whole.
  const name = await strength(page, `${card} .local-file-name-text`);
  expect(name).toBeLessThan(1);
  const said = await page.locator(`${card} .local-unread`).evaluate(element => {
    const card = element.closest<HTMLElement>(".node-card")!;
    // A colour mixed by the stylesheet computes as `color(srgb r g b / a)`, written here as the rgba the contrast reads.
    const rgb = (css: string): string => {
      const mixed = /^color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)(?: \/ ([\d.]+))?\)$/u.exec(css);
      return mixed ? `rgba(${Number(mixed[1]) * 255}, ${Number(mixed[2]) * 255}, ${Number(mixed[3]) * 255}, ${mixed[4] ?? 1})` : css;
    };
    const layers: string[] = [];
    for (let at: Element | null = card; at; at = at.parentElement) layers.unshift(rgb(getComputedStyle(at).backgroundColor));
    return { colour: rgb(getComputedStyle(element).color), name: rgb(getComputedStyle(card.querySelector(".local-file-name-text")!).color), layers };
  });
  expect(await strength(page, `${card} .local-unread`)).toBe(1);
  const behind = backdrop(said.layers);
  const nameColour = parseColour(said.name);
  expect(contrastRatio([nameColour[0], nameColour[1], nameColour[2], nameColour[3] * name!], behind), "the name").toBeGreaterThanOrEqual(AA_SMALL_TEXT);
  expect(contrastRatio(parseColour(said.colour), behind), "Not supported yet").toBeGreaterThanOrEqual(AA_SMALL_TEXT);
});

test("an unread file's card says Not supported yet where a read file's says what it offers, and names the kind no reader handles", async ({ page }) => {
  await landOnTheTopLevel(page);
  const unread = page.locator(`#map-container .node-card[data-id="${UNREAD}"]`);
  await expect(unread).not.toContainText("No public symbols");
  const said = unread.locator(".local-unread");
  await expect(said).toHaveText("Not supported yet");
  await expect(said).toBeVisible();
  // Its explanation on hover and its name for assistive technology: which kind no reader handles yet.
  expect(await said.getAttribute("title")).toBe(REASON);
  expect(await said.getAttribute("aria-label")).toBe(`Not supported yet. ${REASON}`);
  // A file that was read says nothing of the kind.
  const read = page.locator(`#map-container .node-card[data-id="${READ}"]`);
  await expect(read).toBeVisible();
  await expect(read.locator(".local-unread")).toHaveCount(0);
  await expect(read).not.toContainText("Not supported yet");
});

test("an unread file's search row says Unsupported where a read file's says its kind", async ({ page }) => {
  await landOnTheTopLevel(page);
  await page.click("#search-subject");
  await page.keyboard.type(UNREAD);
  const unreadRow = page.locator("#search-subject-results .search-row--file").filter({ has: page.locator(".search-row-context", { hasText: new RegExp(`^${UNREAD.replace(".", "\\.")}$`, "u") }) });
  await expect(unreadRow).toHaveCount(1);
  const badge = unreadRow.locator(".search-row-badge");
  await expect(badge).toHaveText("Unsupported");
  expect(await badge.getAttribute("title")).toBe(REASON);
  // The row's explanation for a screen reader, which reads the row the keyboard stands on.
  expect(await unreadRow.getAttribute("aria-description")).toBe(REASON);
  await page.fill("#search-subject", "");
  await page.keyboard.type(READ);
  const readRow = page.locator("#search-subject-results .search-row--file").filter({ has: page.locator(".search-row-context", { hasText: new RegExp(`^${READ.replace(".", "\\.")}$`, "u") }) });
  await expect(readRow).toHaveCount(1);
  await expect(readRow.locator(".search-row-badge")).toHaveText("implementation");
  expect(await readRow.getAttribute("aria-description")).toBeNull();
});

/** The top level's unread cards drawn now: their files, by path. */
const topLevelUnreadCards = (page: Page) => page.locator("#map-container .node-card.local-file-unread").evaluateAll(cards =>
  cards.map(card => card.getAttribute("data-id") ?? "").filter(id => !id.includes("/")).sort());

/** Show Unread Files as the address carries it now. */
const unreadInAddress = (page: Page) => {
  const carried = new URL(page.url()).searchParams.get("s");
  return carried ? decompressSnapshot(carried).filters.showUnread : undefined;
};

test("Show Unsupported Files unticked counts the top level's unsupported files on the scan root's line at the head, never a box, and a pick draws one standing back", async ({ page }) => {
  await landOnTheTopLevel(page);
  const switched = page.locator("#filter-toggle-unread");
  await expect(switched).toBeChecked();
  await expect(page.locator("label", { has: switched })).toHaveText("Show Unsupported Files");
  await expect(page.locator(".local-unread-place")).toHaveCount(0);
  const ticked = await topLevelUnreadCards(page);
  expect(ticked).toContain(UNREAD);

  await switched.uncheck();
  await expect(page.locator(`#map-container .node-card[data-id="${UNREAD}"]`)).toHaveCount(0);
  await expect.poll(() => unreadInAddress(page), "the address carries the switch unticked").toBe(false);
  // What stays drawn is what a link joins to a file drawn; every other one is counted at the place, by its own cell.
  const kept = await topLevelUnreadCards(page);
  const counted = ticked.filter(file => !kept.includes(file));
  const place = page.locator("#map-container .local-unread-place");
  await expect(place).toHaveCount(1);
  await expect(place).toBeVisible();
  await expect(place.locator(".local-unread-place__count")).toHaveText(`${counted.length} unsupported`);
  await expect(place.locator(".local-cell")).toHaveCount(counted.length);
  await expect(place.locator(`.local-cell:not([data-kind="unread"])`)).toHaveCount(0);
  // The scan root's own line, named as the top bar names the root (the owner, 2026-12-04: "Agreed that at the head of
  // the local map is preferable"): above every card and folder, at the picture's left edge, with room below it. At the
  // foot, until that day, a stranger took it for the card above it.
  await expect(place.locator(".local-unread-place__name")).toHaveText("Scan root");
  const where = await page.evaluate(() => {
    const place = document.querySelector("#map-container .local-unread-place")!.getBoundingClientRect();
    const others = [...document.querySelectorAll("#map-container .node-card, #map-container .local-membrane, #map-container .local-directory-closed")]
      .map(element => element.getBoundingClientRect()).filter(rect => rect.width > 0);
    return { bottom: place.bottom, left: place.left, highest: Math.min(...others.map(rect => rect.top)), leftmost: Math.min(...others.map(rect => rect.left)) };
  });
  expect(where.highest - where.bottom, "room below the line").toBeGreaterThanOrEqual(12);
  expect(Math.abs(where.left - where.leftmost), "the line at the picture's left edge").toBeLessThanOrEqual(2);
  // The key explains the hollow mark, in the card's own word.
  const keyed = page.locator("#local-legend-kinds .legend-mark", { has: page.locator(".spatial-legend-sample--unread") });
  await expect(keyed).toHaveText("Unsupported");
  await expect(keyed).toBeVisible();
  // Not a folder: no box, no tab, no name of our making.
  await expect(place.locator(".local-directory-closed, .local-directory-handle")).toHaveCount(0);
  await expect(page.locator("#map-container .local-directory-closed__name").filter({ hasText: /unread|not read|unsupported/iu })).toHaveCount(0);

  // The one trigger opens the picker the folders' cells open; its rows say why on hover; a pick draws the file, standing back.
  await place.locator(".local-directory-cells-trigger").click();
  const picker = page.locator(".local-cells-picker");
  await expect(picker).toBeVisible();
  await expect(picker.locator(".local-cells-picker__item--file")).toHaveCount(counted.length);
  const row = picker.locator(`.local-cells-picker__item--file[data-path="${UNREAD}"]`);
  await expect(row).toHaveAttribute("title", REASON);
  await row.click();
  const drawn = page.locator(`#map-container .node-card[data-id="${UNREAD}"]`);
  await expect(drawn).toBeVisible();
  await expect(drawn).toHaveClass(/local-file-unread/u);
  if (counted.length > 1) await expect(place.locator(".local-cell")).toHaveCount(counted.length - 1);
  else await expect(place).toHaveCount(0);

  // Ticked again: every one drawn, the place gone, the address back to its two entries.
  await switched.check();
  await expect(page.locator("#map-container .local-unread-place")).toHaveCount(0);
  await expect.poll(() => topLevelUnreadCards(page)).toEqual(ticked);
  await expect.poll(() => unreadInAddress(page)).toBe(true);
});

test("a link that carries Show Unsupported Files unticked lands with it unticked", async ({ page }) => {
  await landOnTheTopLevel(page, false);
  await expect(page.locator("#filter-toggle-unread")).not.toBeChecked();
  await expect(page.locator(`#map-container .node-card[data-id="${UNREAD}"]`)).toHaveCount(0);
  await expect(page.locator("#map-container .local-unread-place")).toBeVisible();
});
