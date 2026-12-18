import { expect, test, type Browser, type Page } from "@playwright/test";

import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import { AT_READING_SIZE, EVERY_CARD, localMapSettled, panIntoView, SHELF, SHELF_HUB } from "./still-picture";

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

/** A fresh visitor at the pathfind picture or another address; every connected file a card unless `folded`. */
async function visit(browser: Browser, address = `/?view=local&node=${SUBJECT}`, folded = false) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await context.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
    key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...AT_READING_SIZE, ...(folded ? {} : EVERY_CARD), searchStarts: 0 } } })
  });
  const page = await context.newPage();
  await page.goto(address);
  await still(page);
  return { context, page };
}

interface HandleInfo {
  count: string | null;
  title: string;
  held: number;
  hasTrigger: boolean;
  microCells: number;
  drawn: number;
  cellSizes: number[];
  nameWhole: boolean;
  line: number;
}

/** What each encasing handle draws of what it hides: the bundled cell cluster trigger and drawn SVG marks. */
async function handles(page: Page): Promise<Record<string, HandleInfo>> {
  return page.evaluate(() => Object.fromEntries([...document.querySelectorAll<HTMLElement>("#map-container .local-directory-label")].map(label => {
    const line = label.querySelector<HTMLElement>(".local-directory-cells"), field = label.querySelector<HTMLElement>(".local-directory-field");
    const active = field && field.getClientRects().length ? field : line;
    const leaf = label.querySelector<HTMLElement>(".local-directory-leaf")!;
    const trigger = active?.querySelector<HTMLButtonElement>(".local-directory-cells-trigger") ?? null;
    const drawn = [...(active?.querySelectorAll(".local-handle-cells [data-mark]") ?? [])];
    return [label.dataset.directory!, {
      count: label.querySelector(".local-directory-more")?.textContent ?? null,
      title: label.querySelector<HTMLElement>(".local-directory-handle")!.title,
      held: trigger ? Number(trigger.dataset.hiddenCount ?? 0) : 0,
      hasTrigger: Boolean(trigger && !trigger.hidden),
      microCells: active?.querySelectorAll(".local-directory-cell").length ?? 0,
      drawn: drawn.length,
      cellSizes: [...new Set([...(active?.querySelectorAll<SVGCircleElement>(".local-handle-cells circle.local-cell") ?? [])].map(circle => circle.r.baseVal.value))],
      nameWhole: leaf.scrollWidth <= leaf.clientWidth + 0.5,
      line: line ? Number(getComputedStyle(line).width.replace("px", "")) : 0
    }];
  })));
}

const zoomStepsOut = async (page: Page, steps: number): Promise<void> => {
  for (let press = 0; press < steps; press += 1) {
    await page.getByRole("button", { name: "Zoom Out", exact: true }).click();
    await still(page);
  }
};

test("hidden-file cells bundle under one trigger with zero micro-buttons, draw under the line at reading size and beside it farther out", async ({ browser }) => {
  test.setTimeout(240_000);
  const { context, page } = await visit(browser);
  await expect(page.locator("#tuning-hidden-files")).toHaveCount(0);
  const read = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll<HTMLElement>("#map-container .local-directory-label")].map(label => {
    const field = label.querySelector<HTMLElement>(".local-directory-field"), line = label.querySelector<HTMLElement>(".local-directory-cells");
    const drawnIn = (element: HTMLElement | null): number | null => element && element.getClientRects().length ? element.querySelectorAll(".local-handle-cells [data-mark]").length : null;
    const triggerIn = (element: HTMLElement | null): HTMLButtonElement | null => element && element.getClientRects().length ? element.querySelector<HTMLButtonElement>(".local-directory-cells-trigger:not([hidden])") : null;
    const fieldTrigger = field?.querySelector<HTMLButtonElement>(".local-directory-cells-trigger");
    return [label.dataset.directory!, {
      held: fieldTrigger ? Number(fieldTrigger.dataset.hiddenCount ?? 0) : 0,
      field: drawnIn(field), line: drawnIn(line),
      fieldTrigger: Boolean(triggerIn(field)), lineTrigger: Boolean(triggerIn(line)),
      farChrome: label.getAttribute("data-far-handles") === "true",
      fieldInside: field?.getClientRects().length ? (() => { const box = field.getBoundingClientRect(), strip = label.getBoundingClientRect(); return box.top >= strip.top - 0.5 && box.bottom <= strip.bottom + 0.5; })() : true
    }];
  })));
  for (const phase of ["reading", "far"] as const) {
    if (phase === "far") await zoomStepsOut(page, 5);
    const marks = await handles(page);
    const split = await read();
    const encasing = Object.entries(marks).filter(([, handle]) => handle.held > 0);
    expect(encasing.length, phase).toBeGreaterThan(5);
    for (const [directory, drawn] of encasing) {
      expect(drawn.count, `${phase} ${directory}: no count words`).toBeNull();
      expect(drawn.microCells, `${phase} ${directory}: no tiny per-cell buttons`).toBe(0);
      expect(drawn.hasTrigger, `${phase} ${directory}: trigger shown iff marks fit`).toBe(drawn.drawn > 0);
      if (drawn.drawn) expect(drawn.nameWhole, `${phase} ${directory}: the name whole beside the marks`).toBe(true);
      for (const size of drawn.cellSizes) expect(size, `${phase} ${directory}`).toBe(4);
      const entry = split[directory];
      expect(entry.fieldInside, `${phase} ${directory}: the field inside the strip`).toBe(true);
      if (phase === "reading") {
        expect(entry.line, `${phase} ${directory}: no mark in the line at reading`).toBeNull();
        expect(entry.field, `${phase} ${directory}: marks under the line at reading`).toBeGreaterThan(0);
        expect(entry.fieldTrigger, `${phase} ${directory}: field trigger shown`).toBe(true);
      } else {
        expect(entry.farChrome, `${phase} ${directory}: far handle chrome active`).toBe(true);
        expect(entry.field, `${phase} ${directory}: no field farther out`).toBeNull();
      }
    }
    if (phase === "reading") {
      expect(Object.values(marks).filter(handle => handle.hasTrigger).length).toBeGreaterThan(5);
      expect(marks[HISTORY].hasTrigger).toBe(true);
    }
  }
  await context.close();
});

/**
 * The same, on the folded picture a person meets first (Pin That Many Use, the default since 2026-12-04): the shelf
 * sample's registry, the folder above the pin's (`src/commands`) holding its seventeen joined commands among its cells,
 * told from its other cells and counted on its line, beside the folders closed and counted around it.
 */
test("on the folded picture, a folder's joined files stand among its cells and are counted on its line beside the closed boxes", async ({ browser }) => {
  test.setTimeout(180_000);
  const address = `${SHELF}?view=local&node=${encodeURIComponent(SHELF_HUB)}`;
  const { context, page } = await visit(browser, address, true);
  const commands = "src/commands";
  const line = () => page.evaluate(directory => {
    const label = document.querySelector<HTMLElement>(`#map-container .local-directory-label[data-directory="${directory}"]`);
    if (!label) return null;
    const joined = label.querySelector<HTMLElement>(".local-directory-joined");
    const toggle = joined?.querySelector<HTMLButtonElement>("button.local-directory-joined__toggle") ?? null;
    const field = label.querySelector<HTMLElement>(".local-directory-field");
    const marks = (field && field.getClientRects().length ? field : label.querySelector<HTMLElement>(".local-handle-cells"))?.querySelector<SVGElement>(".local-handle-cells") ?? null;
    return {
      verb: toggle?.querySelector<HTMLElement>(".local-directory-joined__verb")?.textContent ?? null,
      users: toggle?.querySelector<HTMLElement>(".local-directory-joined__users")?.textContent ?? null,
      ariaLabel: toggle?.getAttribute("aria-label") ?? null,
      shown: joined ? joined.checkVisibility({ opacityProperty: true }) : false,
      told: marks ? { field: marks.hasAttribute("data-joined"), joined: marks.querySelectorAll(".local-cell[data-joined]").length, cells: marks.querySelectorAll(".local-cell").length } : null
    };
  }, commands);
  for (const [where, steps] of [["reading", 0], ["far", 4], ["overview", 4]] as const) {
    if (steps) await zoomStepsOut(page, steps);
    await expect(page.locator("#tuning-hub-pins"), "the product's default picture, folded").toHaveValue("folders");
    expect(await page.locator("#map-container .local-directory-closed").count(), `${where}: the closed boxes beside the pin's path`).toBe(6);
    const drawn = await line();
    expect(drawn, `${where}: ${commands} drawn, its line its own`).not.toBeNull();
    expect(drawn!.verb, `${where}: working Show verb`).toBe("Show");
    expect(drawn!.users, `${where}: its forty-nine joined commands counted on its line`).toBe("49");
    expect(drawn!.ariaLabel, `${where}: accessible label names the folder and count`).toContain("Show 49 connected");
    if (where === "reading") {
      expect(drawn!.shown, "the count drawn").toBe(true);
      expect(drawn!.told?.field, "the field marks its joined cells").toBe(true);
      expect(drawn!.told?.joined, "joined cells drawn").toBeGreaterThan(0);
      expect((await handles(page))[commands]?.hasTrigger, "one trigger for the cells").toBe(true);
    }
  }
  await context.close();
});

test("clicking the bundled cell cluster fans out a spacious picker; picking a file pins it, unpinning restores it, and picking a directory opens it", async ({ browser }) => {
  test.setTimeout(240_000);
  const { context, page } = await visit(browser);
  // Keep reading scale (k = 1.0): four zoom-out presses land at k ≈ 0.48, inside the 0.62 schematic LOD that suppresses
  // hidden-file cell triggers on directory handles.
  await panIntoView(page, page.locator(`.local-directory-label[data-directory="${HISTORY}"]`));
  const trigger = page.locator(`.local-directory-label[data-directory="${HISTORY}"] .local-directory-field .local-directory-cells-trigger:not([hidden])`).first();
  await expect(trigger).toBeVisible();
  await expect(trigger).toHaveAttribute("aria-label", new RegExp(`hidden in ${HISTORY}$`, "u"));
  // The bundled cluster trigger is comfortably sized on screen rather than a 7 px dot.
  const reach = (await trigger.boundingBox())!;
  expect(reach.width).toBeGreaterThanOrEqual(24);
  expect(reach.height).toBeGreaterThanOrEqual(20);
  // Under the pointer all marks in the cluster brighten together.
  await trigger.hover();
  const strengths = () => page.locator(`.local-directory-label[data-directory="${HISTORY}"] .local-directory-field .local-handle-cells [data-mark]`).evaluateAll(marks => marks.map(mark => Number(getComputedStyle(mark).opacity)));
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
  // Unpinned, the card shrinks back and returns to the cluster picker.
  await page.locator(`#map-container .node-card[data-id="${path}"] .local-file-pin`).dispatchEvent("click");
  await still(page);
  await expect(page.locator(`#map-container .node-card[data-id="${path}"]`)).toHaveCount(0);
  await page.locator(`.local-directory-label[data-directory="${HISTORY}"] .local-directory-field .local-directory-cells-trigger`).dispatchEvent("click");
  await expect(page.locator(`.local-cells-picker .local-cells-picker__item[data-path="${path}"]`)).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(page.locator(".local-cells-picker")).toHaveCount(0);
  // A directory not drawn appears at the top of the picker; clicking it opens that directory.
  await page.locator(`.local-directory-label[data-directory="${PACKAGES}"] .local-directory-field .local-directory-cells-trigger`).dispatchEvent("click");
  const dirItem = page.locator(`.local-cells-picker[data-directory="${PACKAGES}"] .local-cells-picker__item--directory`).first();
  const directory = (await dirItem.getAttribute("data-path"))!;
  await expect(dirItem).toHaveAccessibleName(`Open ${directory}`);
  await dirItem.click();
  await still(page);
  await expect(page.locator(`#map-container .local-directory-label[data-directory="${directory}"] .local-directory-close`)).toHaveCount(1);
  await context.close();
});

test("the bundled cell cluster is one stop in the tab order; Enter opens the picker, arrows navigate, Escape restores focus, and Enter pins", async ({ browser }) => {
  test.setTimeout(180_000);
  const { context, page } = await visit(browser);
  const label = page.locator(`.local-directory-label[data-directory="${HISTORY}"]`);
  const trigger = label.locator(".local-directory-field .local-directory-cells-trigger");
  const lastControl = label.locator(".local-directory-controls button:visible").last();
  await lastControl.focus();
  await page.keyboard.press("Tab");
  await expect(trigger).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(lastControl).toBeFocused();
  await page.keyboard.press("Tab");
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

test("under the name the bundled field trigger is >= 24 px, fans out to pin a file into view, and open air in the field still opens the directory", async ({ browser }) => {
  test.setTimeout(240_000);
  let { context, page } = await visit(browser);
  const label = page.locator(`.local-directory-label[data-directory="${HISTORY}"]`);
  await panIntoView(page, label);
  const field = label.locator(".local-directory-field");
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
  ({ context, page } = await visit(browser));
  await panIntoView(page, page.locator(`.local-directory-label[data-directory="${HISTORY}"]`));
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
