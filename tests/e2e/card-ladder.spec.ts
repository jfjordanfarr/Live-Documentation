import { expect, test } from "@playwright/test";

import { compressSnapshot, DEFAULT_SNAPSHOT, type UrlStateSnapshot } from "../../packages/explorer/src/client/persistence/compressed-url-state";
import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import { AT_READING_SIZE, localMapStill } from "./still-picture";

const payment = "tests/integration/programs/csharp/estate/PaymentService/PaymentService.cs";
const stillPicture = "tests/e2e/still-picture.ts";
const url = (state: Partial<UrlStateSnapshot>): string => `/?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, view: "map", perspective: "2d", ...state })}`;

test.use({ viewport: { width: 1440, height: 960 } });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
    key: PERSISTED_UI_KEY,
    value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...AT_READING_SIZE, searchStarts: 0 } } })
  });
});

test("the map says when its camera moves, and is a compositor layer only meanwhile, so that it draws crisp at rest", async ({ page }) => {
  await page.goto(url({ selectedNodeId: payment }));
  await page.locator(`.node-card[data-id="${payment}"]`).waitFor();
  await localMapStill(page);
  const camera = () => page.evaluate(() => ({
    camera: document.querySelector<HTMLElement>("#map-container")!.dataset.camera ?? null,
    layer: getComputedStyle(document.querySelector("#map-viewport")!).willChange
  }));
  // At rest: no motion said, no layer (the owner's blur close up and aliasing far out, 2026-11-06, Turn 17).
  expect(await camera()).toEqual({ camera: null, layer: "auto" });

  // A wheel's zoom eases the camera: the map says so from the event on, and promotes the layer meanwhile.
  const during = await page.evaluate(() => {
    const view = document.querySelector<HTMLElement>("#view-map")!, box = view.getBoundingClientRect();
    view.dispatchEvent(new WheelEvent("wheel", { deltaY: 120, clientX: box.left + box.width / 2, clientY: box.top + box.height / 2, bubbles: true, cancelable: true }));
    return { camera: document.querySelector<HTMLElement>("#map-container")!.dataset.camera ?? null, layer: getComputedStyle(document.querySelector("#map-viewport")!).willChange };
  });
  expect(during).toEqual({ camera: "moving", layer: "transform" });
  await localMapStill(page);
  expect(await camera()).toEqual({ camera: null, layer: "auto" });

  // A held drag moves the camera until it is released; a Zoom button's step is an instant jump, no motion.
  // The drag starts on the map's background, where a press takes the camera rather than a card or its controls.
  const free = await page.evaluate(() => {
    const box = document.querySelector("#view-map")!.getBoundingClientRect();
    for (let y = box.top + 30; y < box.bottom - 30; y += 20) for (let x = box.left + 30; x < box.right - 30; x += 20) {
      const hit = document.elementFromPoint(x, y);
      if (hit?.closest("#view-map") && !hit.closest(".node-card, button, .local-directory-label, .local-directory-closed")) return { x, y };
    }
    return null;
  });
  expect(free).not.toBeNull();
  await page.mouse.move(free!.x, free!.y);
  await page.mouse.down();
  await page.mouse.move(free!.x + 50, free!.y + 20, { steps: 4 });
  expect(await camera()).toEqual({ camera: "moving", layer: "transform" });
  await page.mouse.up();
  await localMapStill(page);
  expect(await camera()).toEqual({ camera: null, layer: "auto" });
  await page.getByRole("button", { name: "Zoom Out", exact: true }).click();
  expect(await camera()).toEqual({ camera: null, layer: "auto" });
});

test("in the connections look a row's Pin folds into its More, which a keyboard reaches and which pins and unpins", async ({ page }) => {
  await page.goto(url({ selectedNodeId: stillPicture }));
  const subject = page.locator(`.node-card[data-id="${stillPicture}"]`);
  await subject.waitFor();
  await localMapStill(page);
  const pinned = (await subject.locator(".symbol-row:not(.internals-row):not(.branch-symbol-hidden)").first().getAttribute("data-symbol"))!;
  const row = subject.locator(`.symbol-row[data-symbol="${pinned}"]`);
  await row.locator(".local-symbol-pin").click();
  await localMapStill(page);
  await expect(row).toHaveClass(/symbol-pinned/u);
  for (let press = 0; press < 3; press += 1) {
    await page.getByRole("button", { name: "Zoom Out", exact: true }).click();
    await localMapStill(page);
  }
  await expect(page.locator("#map-container")).toHaveAttribute("data-look", "connections");
  const pin = row.locator(".local-symbol-pin"), more = row.getByRole("button", { name: `More actions for ${pinned} in still-picture.ts` });
  await expect(pin).toBeHidden();
  await expect(more).toBeVisible();
  // The hidden Pin takes no focus; More does, and its menu carries the Pin's action under its own name.
  await pin.evaluate(element => (element as HTMLElement).focus());
  await expect(pin).not.toBeFocused();
  await more.focus();
  await expect(more).toBeFocused();
  await page.keyboard.press("Enter");
  const menu = page.getByRole("menu");
  await expect(menu.getByRole("menuitem", { name: "Unpin symbol" })).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await expect(menu.getByRole("menuitem", { name: "Unpin symbol" })).toBeFocused();
  await page.keyboard.press("Enter");
  // Releasing a file's last symbol pin leaves the file pinned whole (the owner's rule of 2026-10-15, in pressSymbol):
  // every row is pinned, and the same menu narrows the pin to this symbol again.
  const pinnedRows = subject.locator(".symbol-row.symbol-pinned");
  await expect.poll(() => pinnedRows.count()).toBe(await subject.locator(".symbol-row").count());
  await localMapStill(page);
  await expect(page.locator("#map-container")).toHaveAttribute("data-lod", /far|overview/u);
  await more.focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("menu").getByRole("menuitem", { name: "Pin only this symbol" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect.poll(() => pinnedRows.count()).toBe(1);
  await expect(row).toHaveClass(/symbol-pinned/u);
});
