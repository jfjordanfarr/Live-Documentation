import { expect, test, type Page } from "@playwright/test";

import { compressSnapshot, DEFAULT_SNAPSHOT } from "../../packages/explorer/src/client/persistence/compressed-url-state";
import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import { LAST_STEP, STEP_RATIO } from "../../packages/explorer/src/client/views/localView/zoom-limits";
import { AT_READING_SIZE, EVERY_CARD, localMapStill } from "./still-picture";

/**
 * Farthest zoom limits in the 2D Local Map: zooming out stops at the last step (`STEP_RATIO ** -LAST_STEP`), or where
 * the whole map stands inside the frame with a margin when that is farther, and the Zoom Out button reflects the limit.
 */
const stillPicture = "tests/e2e/still-picture.ts";
const payment = "tests/integration/programs/csharp/estate/PaymentService/PaymentService.cs";
const url = (subject: string): string => `/?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, view: "map", perspective: "2d", selectedNodeId: subject })}`;

test.use({ viewport: { width: 1440, height: 960 } });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
    key: PERSISTED_UI_KEY,
    value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...AT_READING_SIZE, ...EVERY_CARD, searchStarts: 0 } } })
  });
});

async function open(page: Page, subject: string): Promise<void> {
  await page.goto(url(subject));
  await page.locator(`.node-card[data-id="${subject}"]`).waitFor();
  await localMapStill(page);
}

/** Zoom out until the Zoom Out button says it can do no more; the scales on the way. */
async function walkToFarthest(page: Page): Promise<number[]> {
  const zoomOut = page.getByRole("button", { name: "Zoom Out", exact: true });
  const scale = () => page.evaluate(() => new DOMMatrix(getComputedStyle(document.querySelector("#map-viewport")!).transform).a);
  const scales = [await scale()];
  for (let index = 0; index < 30 && await zoomOut.isEnabled(); index += 1) {
    await zoomOut.click();
    await localMapStill(page);
    scales.push(await scale());
  }
  await expect(zoomOut).toBeDisabled();
  return scales;
}

test("zooming out stops where the whole of a large map stands in the frame, beyond the last step, and Zoom Out says so", async ({ page }) => {
  test.setTimeout(120_000);
  await open(page, stillPicture);
  const scales = await walkToFarthest(page);
  const farthest = scales.at(-1)!, lastStep = scales[0] * STEP_RATIO ** -LAST_STEP;
  expect(farthest).toBeLessThan(lastStep);
  const inFrame = await page.evaluate(() => {
    const picture = document.querySelector("#map-container .local-placed")!.getBoundingClientRect(), view = document.querySelector("#view-map")!.getBoundingClientRect();
    return picture.top >= view.top && picture.bottom <= view.bottom && picture.left >= view.left && picture.right <= view.right;
  });
  expect(inFrame).toBe(true);
  const view = (await page.locator("#view-map").boundingBox())!;
  await page.mouse.move(view.x + view.width / 2, view.y + view.height / 2);
  for (let index = 0; index < 5; index += 1) await page.mouse.wheel(0, 400);
  await localMapStill(page);
  const after = await page.evaluate(() => new DOMMatrix(getComputedStyle(document.querySelector("#map-viewport")!).transform).a);
  expect(after).toBeGreaterThanOrEqual(farthest * (1 - 1e-6));
  await page.getByRole("button", { name: "Zoom In", exact: true }).click();
  await localMapStill(page);
  await expect(page.getByRole("button", { name: "Zoom Out", exact: true })).toBeEnabled();
});

test("zooming out a small map stops cleanly at the last zoom step", async ({ page }) => {
  test.setTimeout(120_000);
  await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
    key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...AT_READING_SIZE, searchStarts: 0 } } })
  });
  await open(page, payment);
  const scales = await walkToFarthest(page);
  expect(Math.abs(scales.at(-1)! / (scales[0] * STEP_RATIO ** -LAST_STEP) - 1)).toBeLessThan(1e-5);
  expect(scales).toHaveLength(LAST_STEP + 1);
});
