import { expect, test, type Browser, type Page } from "@playwright/test";

import { decompressSnapshot } from "../../packages/explorer/src/client/persistence/compressed-url-state";
import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import type { HiddenFilesLook } from "../../packages/explorer/src/client/types";
import { AT_READING_SIZE, EVERY_CARD, localMapSettled, SHELF, SHELF_HUB } from "./still-picture";

/**
 * Hidden Files, a trial of 2026-11-17 behind Tuning → 2D Layout (the owner: "Could those be represented as cute little
 * cells that could be clicked on to expand them into fuller-sized nodes?"), updated 2026-12-01 so small cells are
 * bundled under one generous cluster trigger (>= 24 px) that fans out into an anchored picker popover of spacious
 * (>= 34 px) buttons rather than exposing 7 px micro-buttons. Looks only: every card, box, membrane and handle stands
 * where it stands with the count, at every look. Choosing a file pins it, choosing a subdirectory opens it, and neither
 * opens or closes the handle they sit beside; the trigger is one stop in the tab order, opening a keyboard-navigable
 * picker. Read on this repository's picture of `pathfind.ts`, the owner's picture, with every connected file a card
 * (`EVERY_CARD`): its nineteen connected files are folded by Pin That Many Use since its N became sixteen (2026-12-04),
 * and the handles whose cells these cases read then stand closed and counted.
 */

const SUBJECT = "packages/engine/src/live-docs/pathfind.ts";
const HISTORY = "packages/engine/src/live-docs/history";
const PACKAGES = "packages";

async function still(page: Page): Promise<void> {
  await page.waitForSelector("#map-container .branch-mode", { timeout: 20_000 });
  await localMapSettled(page);
  await page.waitForTimeout(500);
}

/** A fresh visitor with the given Hidden Files choice, at the pathfind picture or another address; every connected file a card unless `folded`. */
async function visit(browser: Browser, hiddenFiles: HiddenFilesLook, address = `/?view=local&node=${SUBJECT}`, folded = false) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await context.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
    key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...AT_READING_SIZE, ...(folded ? {} : EVERY_CARD), searchStarts: 0, hiddenFiles } } })
  });
  const page = await context.newPage();
  await page.goto(address);
  await still(page);
  return { context, page };
}

/** Every card, closed box, membrane and handle of the picture, where the layout put it inside the picture, in the map's units. */
async function placements(page: Page): Promise<Record<string, string>> {
  return page.evaluate(() => {
    const root = document.querySelector<HTMLElement>("#map-container .local-placed")!.getBoundingClientRect();
    const scale = new DOMMatrix(getComputedStyle(document.querySelector("#map-viewport")!).transform).a || 1;
    const selector = "#map-container :is(.local-directory-closed, .node-card, .local-directory-band, .local-directory-label)";
    return Object.fromEntries([...document.querySelectorAll<HTMLElement>(selector)].map(element => {
      const rect = element.getBoundingClientRect();
      return [`${element.className.split(" ")[0]} ${element.dataset.directory ?? element.dataset.id ?? ""}`,
        [rect.x - root.x, rect.y - root.y, rect.width, rect.height].map(value => (value / scale).toFixed(2)).join(" ")];
    }));
  });
}

/** What each encasing handle draws of what it hides: the count's words, or the bundled cell cluster trigger and drawn SVG marks. */
async function handles(page: Page) {
  return page.evaluate(() => Object.fromEntries([...document.querySelectorAll<HTMLElement>("#map-container .local-directory-label")].map(label => {
    const line = label.querySelector<HTMLElement>(".local-directory-cells"), leaf = label.querySelector<HTMLElement>(".local-directory-leaf")!;
    const trigger = line?.querySelector<HTMLButtonElement>(".local-directory-cells-trigger") ?? null;
    const drawn = [...(line?.querySelectorAll(".local-handle-cells [data-mark]") ?? [])];
    return [label.dataset.directory!, {
      count: label.querySelector(".local-directory-more")?.textContent ?? null,
      title: label.querySelector<HTMLElement>(".local-directory-handle")!.title,
      held: trigger ? Number(trigger.dataset.hiddenCount ?? 0) : 0,
      hasTrigger: Boolean(trigger && !trigger.hidden),
      microCells: line?.querySelectorAll(".local-directory-cell").length ?? 0,
      drawn: drawn.length,
      cellSizes: [...new Set([...(line?.querySelectorAll<SVGCircleElement>(".local-handle-cells circle.local-cell") ?? [])].map(circle => circle.r.baseVal.value))],
      nameWhole: leaf.scrollWidth <= leaf.clientWidth + 0.5,
      line: line ? Number(getComputedStyle(line).width.replace("px", "")) : 0
    }];
  })));
}

const zoomTo = async (page: Page, lod: string): Promise<void> => {
  for (let press = 0; press < 12 && (await page.locator("#map-container").getAttribute("data-lod")) !== lod; press += 1) {
    await page.getByRole("button", { name: "Zoom Out", exact: true }).click();
    await still(page);
  }
  await expect(page.locator("#map-container")).toHaveAttribute("data-lod", lod);
};

/** "+23 files, 2 directories" as a number of things. */
const counted = (words: string): number => [...words.matchAll(/(\d+)\s/gu)].reduce((sum, match) => sum + Number(match[1]), 0);

test("Cells moves no card, box, membrane or handle at any look, bundles cells under one trigger with zero micro-buttons, and draws closed-directory marks", async ({ browser }) => {
  test.setTimeout(300_000);
  const count = await visit(browser, "count"), cells = await visit(browser, "cells");
  for (const lod of ["", "far", "overview"]) {
    if (lod) { await zoomTo(count.page, lod); await zoomTo(cells.page, lod); }
    const where = lod || "reading";
    const expected = await placements(count.page);
    expect(Object.keys(expected).length, where).toBeGreaterThan(20);
    expect(await placements(cells.page), `${where}: no rectangle moves`).toEqual(expected);
    const words = await handles(count.page), marks = await handles(cells.page);
    const encasing = Object.entries(words).filter(([, handle]) => handle.count !== null);
    expect(encasing.length, where).toBeGreaterThan(5);
    for (const [directory, handle] of encasing) {
      const drawn = marks[directory];
      // Count draws no mark; Cells draws no count's words, holds the exact count in its bundled trigger, and creates zero tiny cell buttons.
      expect(handle.held, `${where} ${directory}: no mark with Count`).toBe(0);
      expect(drawn.count, `${where} ${directory}: no words with Cells`).toBeNull();
      expect(drawn.microCells, `${where} ${directory}: no tiny per-cell buttons`).toBe(0);
      expect(drawn.held, `${where} ${directory}: count preserved in bundled trigger`).toBe(counted(handle.count!));
      expect(drawn.hasTrigger, `${where} ${directory}: trigger shown iff marks fit`).toBe(drawn.drawn > 0);
      expect(drawn.title, `${where} ${directory}`).toContain(handle.count!);
      // The name is cut last: never while a mark stands beside it.
      if (drawn.drawn) expect(drawn.nameWhole, `${where} ${directory}: the name whole beside the marks`).toBe(true);
      // One kind of mark at one size: a closed directory's cell.
      for (const size of drawn.cellSizes) expect(size, `${where} ${directory}`).toBe(4);
    }
    if (!lod) {
      // At reading size the owner's picture draws marks in most handles, history's among them, in its count's room.
      expect(Object.values(marks).filter(handle => handle.hasTrigger).length).toBeGreaterThan(5);
      expect(marks[HISTORY].hasTrigger).toBe(true);
    }
  }
  await count.context.close();
  await cells.context.close();
});

/**
 * The same, on the folded picture a person meets first (Pin That Many Use, the default since 2026-12-04): the shelf
 * sample's registry, the folder above the pin's (`src/commands`) holding its seventeen joined commands among its cells,
 * told from its other cells and counted on its line, beside the folders closed and counted around it. Until 2026-12-04
 * that folder held the pin's folder alone, was collapsed into it, and drew neither its cells nor its count.
 */
test("on the folded picture, a folder's joined files stand among its cells and are counted on its line beside the closed boxes, and Cells moves nothing at any look", async ({ browser }) => {
  test.setTimeout(240_000);
  const address = `${SHELF}?view=local&node=${encodeURIComponent(SHELF_HUB)}`;
  const count = await visit(browser, "count", address, true), cells = await visit(browser, "cells", address, true);
  const commands = "src/commands";
  /** The folder's line: its count of joined files, and under Cells the joined cells told from the rest. */
  const line = (page: Page) => page.evaluate(directory => {
    const label = document.querySelector<HTMLElement>(`#map-container .local-directory-label[data-directory="${directory}"]`);
    if (!label) return null;
    const joined = label.querySelector<HTMLElement>(".local-directory-joined");
    const marks = label.querySelector<SVGElement>(".local-handle-cells");
    return {
      joined: joined ? [...joined.children].map(count => count.textContent) : [],
      shown: joined ? joined.checkVisibility({ opacityProperty: true }) : false,
      told: marks ? { field: marks.hasAttribute("data-joined"), joined: marks.querySelectorAll(".local-cell[data-joined]").length, cells: marks.querySelectorAll(".local-cell").length } : null
    };
  }, commands);
  for (const lod of ["", "far", "overview"]) {
    if (lod) { await zoomTo(count.page, lod); await zoomTo(cells.page, lod); }
    const where = lod || "reading";
    await expect(count.page.locator("#tuning-hub-pins"), "the product's default picture, folded").toHaveValue("folders");
    expect(await count.page.locator("#map-container .local-directory-closed").count(), `${where}: the closed boxes beside the pin's path`).toBe(6);
    const expected = await placements(count.page);
    expect(await placements(cells.page), `${where}: no rectangle moves`).toEqual(expected);
    for (const [look, page] of [["Count", count.page], ["Cells", cells.page]] as const) {
      const drawn = await line(page);
      expect(drawn, `${where}, ${look}: ${commands} drawn, its line its own`).not.toBeNull();
      expect(drawn!.joined, `${where}, ${look}: its seventeen joined commands counted on its line`).toEqual(["+17"]);
    }
    if (!lod) {
      // At reading size Cells draws the folder's cells, the joined seventeen told from the rest, under one trigger.
      const drawn = (await line(cells.page))!;
      expect(drawn.shown, "the count drawn").toBe(true);
      expect(drawn.told?.field, "the field marks its joined cells").toBe(true);
      expect(drawn.told?.joined, "joined cells drawn").toBeGreaterThan(0);
      expect((await handles(cells.page))[commands]?.hasTrigger, "one trigger for the cells").toBe(true);
    }
  }
  await count.context.close();
  await cells.context.close();
});

/**
 * The marks stand in the count's room (the root's rule of 2026-11-17): the parent's path is the reader's own words and
 * their orientation, and three directories of the pathfind picture are named `live-docs`. So wherever Count draws its
 * words, the path is drawn at least as wide with Cells, to a pixel; where Count has no room for its words the marks may
 * take the path's room, and this case does not look there. On the estate the picture of `PaymentsContext.cs` is read,
 * since it draws `Database/SqlServer`, an encasing directory with a parent path and a count at reading size; the estate's
 * other pictures encase top-level directories only, which have no path to cost.
 */
for (const [where, address] of [["pathfind", `/?view=local&node=${SUBJECT}`], ["estate", "/samples/estate/?view=local&node=PaymentService/Data/PaymentsContext.cs"]] as const) {
  test(`the marks cost the parent's path no more than the count's words do, at every look (${where})`, async ({ browser }) => {
    test.setTimeout(240_000);
    const paths = (page: Page) => page.evaluate(() => Object.fromEntries([...document.querySelectorAll<HTMLElement>("#map-container .local-directory-label")].map(label => {
      const count = label.querySelector<HTMLElement>(".local-directory-more"), caption = label.querySelector<HTMLElement>(".local-directory-caption")!;
      const shown = count ? Number(getComputedStyle(count).opacity) > 0.5 && count.getBoundingClientRect().top < caption.getBoundingClientRect().bottom : false;
      return [label.dataset.directory!, { counted: shown, path: label.querySelector(".local-directory-parent")?.getBoundingClientRect().width ?? 0 }];
    })));
    const count = await visit(browser, "count", address), cells = await visit(browser, "cells", address);
    let compared = 0;
    for (const lod of ["", "far", "overview"]) {
      if (lod) { await zoomTo(count.page, lod); await zoomTo(cells.page, lod); }
      const before = await paths(count.page), after = await paths(cells.page);
      for (const [directory, { counted, path }] of Object.entries(before)) {
        if (!counted) continue;
        compared += 1;
        expect(after[directory].path, `${where} ${lod || "reading"} ${directory}: the path with Cells against Count's ${path.toFixed(1)} px`).toBeGreaterThanOrEqual(path - 1);
      }
    }
    expect(compared, `${where}: handles whose count Count draws`).toBeGreaterThan(where === "pathfind" ? 10 : 2);
    await count.context.close();
    await cells.context.close();
  });
}

test("clicking the bundled cell cluster fans out a spacious picker; picking a file pins it, unpinning restores it, and picking a directory opens it", async ({ browser }) => {
  test.setTimeout(240_000);
  const { context, page } = await visit(browser, "cells");
  await zoomTo(page, "far");
  const trigger = page.locator(`.local-directory-label[data-directory="${HISTORY}"] .local-directory-cells .local-directory-cells-trigger:not([hidden])`).first();
  await expect(trigger).toBeVisible();
  await expect(trigger).toHaveAttribute("aria-label", new RegExp(`hidden in ${HISTORY}$`, "u"));
  // The bundled cluster trigger is comfortably sized on screen rather than a 7 px dot.
  const reach = (await trigger.boundingBox())!;
  expect(reach.width).toBeGreaterThanOrEqual(24);
  expect(reach.height).toBeGreaterThanOrEqual(20);
  // Under the pointer all marks in the cluster brighten together.
  await trigger.hover();
  const strengths = () => page.locator(`.local-directory-label[data-directory="${HISTORY}"] .local-handle-cells [data-mark]`).evaluateAll(marks => marks.map(mark => Number(getComputedStyle(mark).opacity)));
  await expect.poll(async () => Math.min(...await strengths())).toBe(1);
  // Clicking the trigger opens the anchored fan-out picker without opening the directory itself.
  await trigger.click();
  const picker = page.locator(`.local-cells-picker[data-directory="${HISTORY}"]`);
  await expect(picker).toBeVisible();
  const fileItem = picker.locator(".local-cells-picker__item--file").first();
  const itemBox = (await fileItem.boundingBox())!;
  expect(itemBox.height, "picker rows are comfortably clickable/tappable").toBeGreaterThanOrEqual(32);
  const path = (await fileItem.getAttribute("data-path"))!;
  expect(path.startsWith(`${HISTORY}/`)).toBe(true);
  await expect(fileItem).toHaveAccessibleName(`Pin ${path}`);
  await fileItem.click();
  await still(page);
  await expect(picker).toHaveCount(0);
  await expect(page.locator(`#map-container .node-card[data-id="${path}"]`)).toHaveCount(1);
  // The press holds still what a press on the handle holds: the handle stays in view, and so does the new card under it.
  const inView = (selector: string) => page.evaluate(selector => {
    const map = document.querySelector("#view-map")!.getBoundingClientRect(), rect = document.querySelector(selector)!.getBoundingClientRect();
    return rect.right > map.left && rect.left < map.right && rect.bottom > map.top && rect.top < map.bottom;
  }, selector);
  expect(await inView(`.local-directory-label[data-directory="${HISTORY}"] .local-directory-handle`), "the handle in view").toBe(true);
  expect(await inView(`#map-container .node-card[data-id="${path}"]`), "the new card in view").toBe(true);
  await expect(page.locator(`#map-container .local-directory-label[data-directory="${HISTORY}"] .local-directory-close`)).toHaveCount(0);
  // A link carries the choice, which is not the default.
  expect(decompressSnapshot(new URL(page.url()).searchParams.get("s")!).layout?.localMap?.hiddenFiles).toBe("cells");
  // Unpinned, the card shrinks back and returns to the cluster picker.
  await page.locator(`#map-container .node-card[data-id="${path}"] .local-file-pin`).dispatchEvent("click");
  await still(page);
  await expect(page.locator(`#map-container .node-card[data-id="${path}"]`)).toHaveCount(0);
  await page.locator(`.local-directory-label[data-directory="${HISTORY}"] .local-directory-cells .local-directory-cells-trigger`).dispatchEvent("click");
  await expect(page.locator(`.local-cells-picker .local-cells-picker__item[data-path="${path}"]`)).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(page.locator(".local-cells-picker")).toHaveCount(0);
  // A directory not drawn appears at the top of the picker; clicking it opens that directory.
  await page.locator(`.local-directory-label[data-directory="${PACKAGES}"] .local-directory-cells .local-directory-cells-trigger`).dispatchEvent("click");
  const dirItem = page.locator(`.local-cells-picker[data-directory="${PACKAGES}"] .local-cells-picker__item--directory`).first();
  const directory = (await dirItem.getAttribute("data-path"))!;
  await expect(dirItem).toHaveAccessibleName(`Open ${directory}`);
  await dirItem.click();
  await still(page);
  await expect(page.locator(`#map-container .local-directory-label[data-directory="${directory}"] .local-directory-close`)).toHaveCount(1);
  await context.close();
});

test("the bundled cell cluster is one stop in the tab order, after the handle and before More; Enter opens the picker, arrows navigate, Escape restores focus, and Enter pins", async ({ browser }) => {
  test.setTimeout(180_000);
  const { context, page } = await visit(browser, "cells");
  const label = page.locator(`.local-directory-label[data-directory="${HISTORY}"]`);
  const trigger = label.locator(".local-directory-cells .local-directory-cells-trigger");
  await label.locator(".local-directory-handle").focus();
  await page.keyboard.press("Tab");
  await expect(trigger).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(label.locator(".local-directory-actions")).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(trigger).toBeFocused();
  await page.keyboard.press("Enter");
  const picker = page.locator(`.local-cells-picker[data-directory="${HISTORY}"]`);
  await expect(picker).toBeVisible();
  const first = picker.locator(".local-cells-picker__item").nth(0), second = picker.locator(".local-cells-picker__item").nth(1);
  await expect(first).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(second).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(picker).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(picker).toBeVisible();
  await page.keyboard.press("ArrowDown");
  const path = (await second.getAttribute("data-path"))!;
  await page.keyboard.press("Enter");
  await still(page);
  await expect(page.locator(`#map-container .node-card[data-id="${path}"]`)).toHaveCount(1);
  await context.close();
});

/**
 * Cells under name (2026-11-17, on the root's review: with the path kept, the line at reading size held three marks of
 * history's twenty-three). At the reading look the marks stand under the handle's line as a closed directory's field, in
 * the strip's free height, and the line holds no marks and no count; from the connections look out the marks stand
 * beside the name exactly as with Cells beside name. No rectangle moves, the path is never narrower than with Count, a
 * press on the bundled cluster opens the picker without touching the handle, and a press on the field's air still does
 * what the handle's strip does.
 */
test("Cells under name draws the marks under the line at the reading look and beside it farther out, moving no rectangle and costing the path nothing", async ({ browser }) => {
  test.setTimeout(300_000);
  const count = await visit(browser, "count"), beside = await visit(browser, "cells"), under = await visit(browser, "under");
  const read = (page: Page) => page.evaluate(() => Object.fromEntries([...document.querySelectorAll<HTMLElement>("#map-container .local-directory-label")].map(label => {
    const field = label.querySelector<HTMLElement>(".local-directory-field"), line = label.querySelector<HTMLElement>(".local-directory-cells");
    const drawnIn = (element: HTMLElement | null): number | null => element && element.getClientRects().length ? element.querySelectorAll(".local-handle-cells [data-mark]").length : null;
    const triggerIn = (element: HTMLElement | null): HTMLButtonElement | null => element && element.getClientRects().length ? element.querySelector<HTMLButtonElement>(".local-directory-cells-trigger:not([hidden])") : null;
    const countWords = label.querySelector<HTMLElement>(".local-directory-more"), caption = label.querySelector<HTMLElement>(".local-directory-caption")!;
    const fieldTrigger = field?.querySelector<HTMLButtonElement>(".local-directory-cells-trigger");
    return [label.dataset.directory!, {
      counted: countWords ? Number(getComputedStyle(countWords).opacity) > 0.5 && countWords.getBoundingClientRect().top < caption.getBoundingClientRect().bottom : false,
      words: countWords?.textContent ?? null,
      held: fieldTrigger ? Number(fieldTrigger.dataset.hiddenCount ?? 0) : 0,
      field: drawnIn(field), line: drawnIn(line),
      fieldTrigger: Boolean(triggerIn(field)), lineTrigger: Boolean(triggerIn(line)),
      path: label.querySelector(".local-directory-parent")?.getBoundingClientRect().width ?? 0,
      fieldInside: field?.getClientRects().length ? (() => { const box = field.getBoundingClientRect(), strip = label.getBoundingClientRect(); return box.top >= strip.top - 0.5 && box.bottom <= strip.bottom + 0.5; })() : true
    }];
  })));
  for (const lod of ["", "far", "overview"]) {
    for (const page of [count.page, beside.page, under.page]) if (lod) await zoomTo(page, lod);
    const where = lod || "reading";
    expect(await placements(under.page), `${where}: no rectangle moves`).toEqual(await placements(count.page));
    const words = await read(count.page), sideways = await read(beside.page), marks = await read(under.page);
    let compared = 0;
    for (const [directory, handle] of Object.entries(words)) {
      if (handle.words === null) continue;
      const drawn = marks[directory];
      // The trigger carries the full hidden count.
      expect(drawn.held, `${where} ${directory}: full count held`).toBe(counted(handle.words));
      expect(drawn.fieldInside, `${where} ${directory}: the field inside the strip`).toBe(true);
      if (!lod) {
        // At the reading look the field draws and the line holds no mark.
        expect(drawn.line, `${where} ${directory}: no mark in the line`).toBeNull();
        expect(drawn.field, `${where} ${directory}: marks under the line`).toBeGreaterThan(0);
        expect(drawn.fieldTrigger, `${where} ${directory}: field trigger shown`).toBe(true);
        expect(drawn.field!, `${where} ${directory}`).toBeLessThanOrEqual(drawn.held);
      } else {
        // Farther out it is Cells beside name exactly.
        expect(drawn.field, `${where} ${directory}: no field`).toBeNull();
        expect(drawn.line, `${where} ${directory}: the line's marks as beside`).toBe(sideways[directory].line);
      }
      if (handle.counted) {
        compared += 1;
        expect(drawn.path, `${where} ${directory}: the path against Count's ${handle.path.toFixed(1)} px`).toBeGreaterThanOrEqual(handle.path - 1);
      }
    }
    if (!lod) {
      expect(compared, "handles whose count Count draws at reading").toBeGreaterThan(8);
      // The owner's complaint: under the line history shows far more of its twenty-three than beside the name.
      expect(marks[HISTORY].field!).toBeGreaterThan(sideways[HISTORY].line! * 2);
    }
  }
  for (const each of [count, beside, under]) await each.context.close();
});

test("under the name the bundled field trigger is >= 24 px, fans out to pin a file into view, and open air in the field still opens the directory", async ({ browser }) => {
  test.setTimeout(240_000);
  let { context, page } = await visit(browser, "under");
  const field = page.locator(`.local-directory-label[data-directory="${HISTORY}"] .local-directory-field`);
  const trigger = field.locator(".local-directory-cells-trigger:not([hidden])");
  await expect(trigger).toBeVisible();
  const triggerBox = (await trigger.boundingBox())!;
  expect(triggerBox.width).toBeGreaterThanOrEqual(24);
  expect(triggerBox.height).toBeGreaterThanOrEqual(24);
  await trigger.click();
  const picker = page.locator(`.local-cells-picker[data-directory="${HISTORY}"]`);
  await expect(picker).toBeVisible();
  const fileItem = picker.locator(".local-cells-picker__item--file").first();
  const path = (await fileItem.getAttribute("data-path"))!;
  await expect(fileItem).toHaveAccessibleName(`Pin ${path}`);
  await fileItem.click();
  await still(page);
  await expect(page.locator(`#map-container .node-card[data-id="${path}"]`)).toHaveCount(1);
  await expect(page.locator(`#map-container .local-directory-label[data-directory="${HISTORY}"] .local-directory-close`), "the press did not open the directory").toHaveCount(0);
  const inView = (selector: string) => page.evaluate(selector => {
    const map = document.querySelector("#view-map")!.getBoundingClientRect(), rect = document.querySelector(selector)!.getBoundingClientRect();
    return rect.right > map.left && rect.left < map.right && rect.bottom > map.top && rect.top < map.bottom;
  }, selector);
  expect(await inView(`#map-container .node-card[data-id="${path}"]`), "the new card in view").toBe(true);
  await context.close();
  // The field's air outside the cluster trigger is still the handle's strip: a press there opens the directory.
  ({ context, page } = await visit(browser, "under"));
  const air = await page.evaluate(directory => {
    const label = document.querySelector<HTMLElement>(`.local-directory-label[data-directory="${directory}"]`)!;
    const handle = label.querySelector(".local-directory-handle")!.getBoundingClientRect(), box = label.querySelector(".local-directory-field")!.getBoundingClientRect();
    for (let y = box.bottom - 2; y > box.top; y -= 2) for (let x = handle.left + 4; x < handle.right - 4; x += 3) {
      const hit = document.elementFromPoint(x, y);
      if (hit && hit.closest(".local-directory-handle") && !hit.closest(".local-directory-cells-trigger")) return { x, y };
    }
    return null;
  }, HISTORY);
  expect(air, "a point of the field's air on the handle's strip").not.toBeNull();
  await page.mouse.click(air!.x, air!.y);
  await still(page);
  await expect(page.locator(`#map-container .local-directory-label[data-directory="${HISTORY}"] .local-directory-close`)).toHaveCount(1);
  await context.close();
});
