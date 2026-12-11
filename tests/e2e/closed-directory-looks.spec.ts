import { expect, test, type Browser, type Page } from "@playwright/test";

import { channels, DEFAULT_PALETTE, PALETTES } from "../../packages/explorer/src/client/palette";
import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import type { DirectoryLayout, MarbleChoice } from "../../packages/explorer/src/client/types";
import { describeFaults, overlapsAmong, textBoxes, truncations } from "./design-audit";
import { AT_READING_SIZE, LOCAL_MAP, localMapSettled } from "./still-picture";

/**
 * A closed directory's looks. The skin with cells is the default since 2026-11-15 (the owner: "Cells is definitely my
 * favorite"), with the plain box and the stack one choice away; the folded membrane of the 2026-11-13 trial is deleted.
 * Looks only: each choice draws, keeps every box and card exactly where the box keeps them under both this machine's
 * font lines and Segoe UI's, opens by pointer and by keyboard, keeps More on the name's line, and is carried by a link
 * only when it is not the default. The skin has three shapes, a folder's tab (the default), the capsule and a card's
 * corners, and its cells take their files' kinds' colours (the default, the owner's choice of 2026-11-16: "I _love_
 * the splash of color those directories provide ... Yeah color for sure!") or one grey, and each says its file's name
 * on hover. A directory inside is a skin around cells of the same size as every other cell (the owner could not read
 * the smaller marks: "likely folders in folders"). In the far looks the box's name is held, the
 * skin's cells are held at the look's scale under it, and a folder is drawn plain, without its tab: the tab is the
 * reading look's, since a held name leaves room for a step in one box and none in its neighbour.
 */

/** Segoe UI's line metrics over this machine's fallback face, as zoom-looks.spec.ts draws the owner's screen. */
const SEGOE_LINES = ["400", "700"].map(weight => `@font-face { font-family: "Segoe UI"; font-weight: ${weight}; src: local("DejaVu Sans${weight === "700" ? " Bold" : ""}"); ascent-override: 107.9%; descent-override: 25.1%; line-gap-override: 0%; }`).join(" ");

const SCRIPTS = "scripts";
const REAL_REPOSITORIES = "scripts/real-repositories";

async function still(page: Page): Promise<void> {
  await page.waitForSelector("#map-container .branch-mode", { timeout: 20_000 });
  await localMapSettled(page);
  await page.waitForTimeout(500);
}

/**
 * How a closed directory is drawn for a visit: its look, and for the skin with cells its shape and its cells' colour;
 * and whether files are marbles (on by default on 2026-11-18 and 19, off again since), for a case that reads a cell's
 * plain colour.
 */
interface Style { marbles?: MarbleChoice; directoryLayout?: DirectoryLayout }

/** A fresh visitor under this machine's lines or Segoe UI's, at a directory opened by address. */
async function visit(browser: Browser, style: Style, lines: "fallback" | "segoe", directory = SCRIPTS) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await context.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
    key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...AT_READING_SIZE, searchStarts: 0,
      ...(style.directoryLayout ? { directoryLayout: style.directoryLayout } : null) },
      ...(style.marbles ? { appearance: { marbles: style.marbles } } : null) } })
  });
  if (lines === "segoe") await context.addInitScript(css => {
    const add = (): void => { const style = document.createElement("style"); style.textContent = css; document.documentElement.appendChild(style); };
    if (document.documentElement) add(); else document.addEventListener("readystatechange", add, { once: true });
  }, SEGOE_LINES);
  const page = await context.newPage();
  await page.goto(directory ? `/?view=local&dir=${directory}` : "/?view=local");
  await still(page);
  return { context, page };
}

const box = (page: Page, directory: string) => page.locator(`#map-container .local-directory-closed[data-directory="${directory}"]`);
const closeOf = (page: Page, directory: string) => page.locator(`#map-container .local-directory-label[data-directory="${directory}"] .local-directory-close`);

for (const lines of ["fallback", "segoe"] as const) {
  test(`closed directories draw as tabbed skins with cells, keep More on the name's line, and open by pointer and keyboard (${lines})`, async ({ browser }) => {
    test.setTimeout(180_000);
    const where = `cells, tab (${lines})`;
    const { context, page } = await visit(browser, {}, lines);
    await expect(page.locator("#tuning-closed-directory")).toHaveCount(0);
    await expect(page.locator("#tuning-closed-shape")).toHaveCount(0);
    await expect(page.locator("#tuning-closed-cells")).toHaveCount(0);
    const target = box(page, REAL_REPOSITORIES);
    await expect(target).toHaveClass(/local-closed--cells/u);
    // The design audit over the look: no text of the map collides with another or is cut off.
    const texts = await textBoxes(page, LOCAL_MAP.text), overlaps = overlapsAmong(texts), cut = await truncations(page, LOCAL_MAP.text);
    expect(texts.length, where).toBeGreaterThan(4);
    expect(overlaps.length + cut.length, `${where}: ${describeFaults(overlaps, cut)}`).toBe(0);
    // More stands on the name's line, and no cell stands under it.
    const line = await target.evaluate(element => {
      const name = element.querySelector(".local-directory-closed__name")!.getBoundingClientRect(), more = element.querySelector(".local-directory-actions")!.getBoundingClientRect();
      const under = [...element.querySelectorAll(".local-closed-cells circle")].map(circle => circle.getBoundingClientRect())
        .filter(cell => cell.left < more.right && more.left < cell.right && cell.top < more.bottom && more.top < cell.bottom).length;
      return { apart: Math.abs((more.top + more.bottom) / 2 - (name.top + name.bottom) / 2), after: more.left - name.left, under };
    });
    expect(line.apart, `${where}: More's centre against the name line's`).toBeLessThan(3);
    expect(line.after, `${where}: More after the name's start`).toBeGreaterThan(20);
    expect(line.under, `${where}: cells under More`).toBe(0);
    // A cell for each file directly in it, a small skin for the directory inside; the counts stay in the hover text and the accessibility tree.
    await expect(target.locator(".local-closed-cells circle.local-cell")).not.toHaveCount(0);
    await expect(target.locator(".local-closed-cells > g > .local-cell-nest")).toHaveCount(1);
    await expect(target).toHaveAttribute("title", /scripts\/real-repositories: \d+\sfiles?,\s1\sdirectory/u);
    await expect(target.locator(".local-directory-closed__count")).toHaveText(/files?/u);
    await expect(target).toHaveClass(/local-closed-shape--tab/u);
    const drawn = await target.evaluate(element => {
      const frame = element.getBoundingClientRect(), outline = element.querySelector<SVGPathElement>(".local-closed-outline__look[data-look='reading']");
      const name = element.querySelector(".local-directory-closed__text")!.getBoundingClientRect(), more = element.querySelector(".local-directory-actions")!.getBoundingClientRect();
      const cells = [...element.querySelectorAll(".local-closed-cells circle")].map(circle => circle.getBoundingClientRect());
      const drawnOutline = outline?.getBoundingClientRect();
      return { path: outline?.getAttribute("d") ?? "", tab: Number((element as HTMLElement).dataset.tabReading), rise: Number((element as HTMLElement).dataset.tabRise),
        width: frame.width, nameRight: name.right - frame.left, nameBottom: name.bottom - frame.top, moreRight: more.right - frame.left, cellsTop: Math.min(...cells.map(cell => cell.top)) - frame.top,
        outside: drawnOutline ? Math.max(frame.left - drawnOutline.left, drawnOutline.right - frame.right, frame.top - drawnOutline.top, drawnOutline.bottom - frame.bottom) : 0 };
    });
    // A folder: the outline rises around the name and More as a tab, steps down to the body's top edge beside it
    // (the inner corner turns the other way), stays inside the box, and the cells stand in the body.
    expect(drawn.path, where).toMatch(/A[\d.]+ [\d.]+ 0 0 0 /u);
    expect(drawn.outside, `${where}: the outline inside the box`).toBeLessThanOrEqual(0.5);
    expect(drawn.tab, `${where}: the tab past More`).toBeGreaterThanOrEqual(drawn.moreRight);
    expect(drawn.moreRight, `${where}: More after the name`).toBeGreaterThan(drawn.nameRight);
    expect(drawn.tab, `${where}: the tab narrower than the box`).toBeLessThan(drawn.width - 20);
    expect(drawn.rise, `${where}: the tab down to under the name`).toBeGreaterThanOrEqual(drawn.nameBottom);
    expect(drawn.cellsTop, `${where}: the cells in the body`).toBeGreaterThanOrEqual(drawn.rise);
    // Open keeps its name and its action: by pointer here, by keyboard on a fresh visit.
    await expect(target.getByRole("button", { name: `Open ${REAL_REPOSITORIES}` })).toBeVisible();
    await target.getByRole("button", { name: `Open ${REAL_REPOSITORIES}` }).click();
    await still(page);
    await expect(closeOf(page, REAL_REPOSITORIES)).toBeVisible();
    await context.close();
    const keyboard = await visit(browser, {}, lines);
    await box(keyboard.page, REAL_REPOSITORIES).getByRole("button", { name: `Open ${REAL_REPOSITORIES}` }).focus();
    await keyboard.page.keyboard.press("Enter");
    await still(keyboard.page);
    await expect(closeOf(keyboard.page, REAL_REPOSITORIES)).toBeVisible();
    await keyboard.context.close();
  });
}

/**
 * One kind of mark at one size (2026-11-15): a directory inside a closed one is a small skin around cells as large as
 * every other cell, which says its name and what it holds on hover; a directory inside that is a skin within it, around
 * cells of that size still. Read on `scripts` (real-repositories holds expectations) and on the scan root, whose `packages` holds
 * directories that hold directories. A cell's colour is its file's kind's, as the 3D map colours a file: the default,
 * by the owner's choice of 2026-11-16; or one grey for every cell where that is chosen, which a link then carries.
 */
test("a directory inside a closed one is a skin around cells of the same size as every other cell, named on hover, and a cell takes its file's kind's colour", async ({ browser }) => {
  test.setTimeout(180_000);
  const read = (page: Page, directory: string) => box(page, directory).evaluate(element => {
    const size = (circle: Element): number => Number(circle.getBoundingClientRect().width.toFixed(2));
    const field = element.querySelector(".local-closed-cells")!;
    const nests = [...field.querySelectorAll(":scope > g > .local-cell-nest, :scope > .local-cell-nest")];
    return {
      loose: [...field.querySelectorAll("circle.local-cell")].filter(circle => !circle.closest(".local-cell-nest")).map(size),
      // A skin's own cells and the skins directly inside it: those whose nearest skin is this one.
      nested: nests.map(nest => ({ title: nest.querySelector(":scope > title")?.textContent ?? "", cells: [...nest.querySelectorAll("circle.local-cell")].filter(circle => circle.closest(".local-cell-nest") === nest).map(size),
        skin: nest.querySelector(".local-cell-skin")!.getBoundingClientRect().height, deeper: [...nest.querySelectorAll(".local-cell-nest")].filter(inner => inner.parentElement!.closest(".local-cell-nest") === nest).map(inner => ({
          title: inner.querySelector(":scope > title")?.textContent ?? "", cells: [...inner.querySelectorAll("circle.local-cell")].map(size) })) })),
      fills: [...new Set([...field.querySelectorAll("circle.local-cell")].map(circle => getComputedStyle(circle).fill))]
    };
  });
  const scripts = await visit(browser, {}, "fallback");
  const realRepos = await read(scripts.page, REAL_REPOSITORIES);
  expect(realRepos.loose.length).toBeGreaterThan(0);
  expect(realRepos.nested.map(nest => nest.title)).toEqual([expect.stringMatching(/^expectations: \d+\sfiles?(, \d+\sdirector(y|ies))?$/u)]);
  const sizes = new Set([...realRepos.loose, ...realRepos.nested.flatMap(nest => [...nest.cells, ...nest.deeper.flatMap(inner => inner.cells)])]);
  expect([...sizes], "every cell of real-repositories one size").toHaveLength(1);
  // expectations holds its files inside a skin around cells of the one size.
  const held = [...realRepos.nested[0].cells, ...realRepos.nested[0].deeper.flatMap(inner => inner.cells)];
  expect(held.length).toBeGreaterThan(0);
  // The skin is taller than the cells it holds: it is drawn around them.
  expect(realRepos.nested[0].skin).toBeGreaterThan(held[0]);
  await scripts.context.close();
  // The scan root's `packages` holds packages that hold directories: a skin inside a skin, around cells of that size still.
  const root = await visit(browser, {}, "fallback", "");
  const packages = await read(root.page, "packages");
  expect(packages.nested.length).toBeGreaterThan(0);
  expect(packages.nested.some(nest => nest.deeper.length > 0), "a directory inside a directory inside packages").toBe(true);
  const deepest = packages.nested.flatMap(nest => nest.deeper.flatMap(inner => inner.cells));
  expect(deepest.length, "cells in the skins inside the skins").toBeGreaterThan(0);
  expect([...new Set([...realRepos.loose, ...deepest, ...packages.nested.flatMap(nest => nest.cells)])], "every cell of packages the size of a loose cell").toHaveLength(1);
  await root.context.close();
  // Cells are always coloured by kind (the owner's choice of 2026-11-16): real-repositories' cells take more
  // than one colour (it holds tests beside its sources), each the colour the 3D map gives that kind.
  const kinds = await visit(browser, { marbles: "off" }, "fallback");
  await expect(box(kinds.page, REAL_REPOSITORIES)).toHaveClass(/local-closed-cells--kind/u);
  const coloured = (await read(kinds.page, REAL_REPOSITORIES)).fills;
  expect(coloured.length).toBeGreaterThan(1);
  const defaults = PALETTES[DEFAULT_PALETTE];
  const rgb = (hex: string): string => `rgb(${channels(hex).join(", ")})`;
  expect(coloured).toContain(rgb(defaults.kind.test));
  expect(coloured).toContain(rgb(defaults.kind.implementation));
  await kinds.context.close();
});

/**
 * The reader's own words say what a cell is (2026-11-16; the owner: "A scan of one's software -- their own words,
 * should do essentially all of the talking if possible"). A cell says its file's name on hover, the name alone, as a
 * skin inside says its directory's; a cell that fades under a veil or stands for what the room left out says nothing.
 * A cell is drawn, not a control: no keyboard stop, and a press on it opens the box as a press anywhere on it does.
 */
test("a cell says its file's name on hover, a veiled cell says nothing, and a press on a cell opens the directory", async ({ browser }) => {
  test.setTimeout(180_000);
  const { context, page } = await visit(browser, {}, "fallback");
  const target = box(page, REAL_REPOSITORIES);
  const seen = await target.evaluate(element => {
    const loose = [...element.querySelectorAll<SVGCircleElement>(".local-closed-cells circle.local-cell")].filter(circle => !circle.closest(".local-cell-nest"));
    const first = loose.find(circle => circle.querySelector("title"))!, rect = first.getBoundingClientRect();
    const at = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
    return { titles: loose.map(circle => circle.querySelector(":scope > title")?.textContent ?? null), stops: loose.filter(circle => circle.tabIndex >= 0 || circle.hasAttribute("tabindex")).length,
      inside: [...element.querySelectorAll(".local-cell-nest circle.local-cell > title")].map(title => title.textContent), at, hit: document.elementFromPoint(at.x, at.y) === first, first: first.querySelector("title")!.textContent };
  });
  const named = seen.titles.filter((title): title is string => title !== null);
  expect(named.length).toBeGreaterThan(0);
  expect(new Set(named).size, "each cell its own file").toBe(named.length);
  // The name only: the box already says the directory.
  for (const title of [...named, ...seen.inside]) expect(title).toMatch(/^[^/]+\.[a-z]+$/u);
  expect(seen.stops, "no cell is a keyboard stop").toBe(0);
  expect(seen.hit, "a pointer over the cell is on the cell, so its name is what a hover says").toBe(true);
  // A press on the cell opens the directory, and each name a cell said is a file directly in it.
  await page.mouse.click(seen.at.x, seen.at.y);
  await still(page);
  await expect(closeOf(page, REAL_REPOSITORIES)).toBeVisible();
  const files = await page.locator(`#map-container .node-card[data-id^="${REAL_REPOSITORIES}/"]`).evaluateAll((cards, prefix) => cards.map(card => (card as HTMLElement).dataset.id!.slice(prefix.length)).filter(name => !name.includes("/")), `${REAL_REPOSITORIES}/`);
  expect(files).toEqual(expect.arrayContaining(named));
  expect(files, "the first cell's own file among them").toContain(seen.first);
  await context.close();
  // The scan root's boxes hold nested skins under veils, and `tests`'s `e2e` box holds dozens of direct loose files
  // overflowing under a veil outside any skin: a cell under a veil is drawn and says nothing of its own, and every
  // cell that says a name is one the pointer can find. A veiled cell outside any skin leaves the pointer to the box,
  // which says the directory; inside a skin the pointer is the skin's, which says the directory inside.
  const readCells = async (dir: string) => {
    const view = await visit(browser, {}, "fallback", dir);
    const cells = await view.page.evaluate(() => [...document.querySelectorAll<SVGCircleElement>("#map-container .local-closed-cells circle.local-cell")]
      .map(circle => ({ named: circle.classList.contains("local-cell--named"), title: circle.querySelector(":scope > title")?.textContent ?? null, events: getComputedStyle(circle).pointerEvents,
        skin: circle.closest(".local-cell-nest")?.querySelector(":scope > title")?.textContent ?? null })));
    await view.context.close();
    return cells;
  };
  const rootCells = await readCells("");
  const testsCells = await readCells("tests");
  expect(rootCells.filter(cell => !cell.named).length, "cells under a veil on the scan root").toBeGreaterThan(0);
  expect(testsCells.filter(cell => !cell.named && cell.skin === null).length, "veiled cells outside any skin on tests").toBeGreaterThan(0);
  for (const cell of [...rootCells, ...testsCells]) {
    expect(cell.title !== null, "a title exactly where the cell names a file").toBe(cell.named);
    if (cell.named) expect(cell.events, "a named cell takes the pointer").toBe("auto");
    else if (cell.skin === null) expect(cell.events, "a veiled cell outside any skin leaves the pointer to the box").toBe("none");
    else expect(cell.skin, "a veiled cell in a skin is under the skin's own words").toMatch(/^[^/]+: /u);
  }
});
