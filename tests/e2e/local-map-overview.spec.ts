import { expect, test, type Page } from "@playwright/test";

import { LAST_STEP, STEP_RATIO } from "../../packages/explorer/src/client/views/localView/zoom-limits";
import { folderAddress, type LinkAsk, linkCode } from "./link-state";
import { localMapStill } from "./still-picture";

/** How far out a plan goes that has no room: in a browser that draws no 3D. Elsewhere it turns into its room (passage-room-3d.spec.ts). */
test.use({ launchOptions: { args: ["--disable-3d-apis"] } });

/**
 * Farthest zoom limits in the 2D Local Map of a scan without a board: zooming out stops at the last step
 * (`STEP_RATIO ** -LAST_STEP`), or where the whole map stands inside the frame with a margin when that is farther, and
 * the Zoom Out button reflects the limit. Where there is a board, Zoom Out leads out to it.
 */
/** Every card at its own size is the scale of 1, and the last step is ten steps of a fifth out from it. */
const lastStep = STEP_RATIO ** -LAST_STEP;

test.use({ viewport: { width: 1440, height: 960 } });

async function open(page: Page, ask: LinkAsk, base = "/samples/shelf/"): Promise<void> {
  await page.goto(`${base}?s=${linkCode({ start: "cards", ...ask })}`);
  await page.locator("#map-container .node-card").first().waitFor();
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
  // A small window, for which this scan is a large map.
  await page.setViewportSize({ width: 640, height: 420 });
  await open(page, { held: ["src", "src/commands", "src/commands/core", "src/util", "src/plugins/git", "src/plugins/cloud/storageBuckets", "tests/commands"].map(folderAddress), connections: true });
  const farthest = (await walkToFarthest(page)).at(-1)!;
  expect(farthest).toBeLessThan(lastStep);
  const outside = await page.evaluate(() => {
    const view = document.querySelector("#view-map")!.getBoundingClientRect();
    return [...document.querySelectorAll<HTMLElement>("#map-container :is(.node-card, .local-directory-closed)")].filter(card => {
      const box = card.getBoundingClientRect();
      return box.width > 0 && (box.top < view.top - 1 || box.bottom > view.bottom + 1 || box.left < view.left - 1 || box.right > view.right + 1);
    }).map(card => card.dataset.id ?? card.dataset.directory);
  });
  expect(outside, "cards and folders outside the frame").toEqual([]);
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
  await open(page, { held: ["src/audio/mixer.ts"] }, "/samples/tidepool/");
  const scales = await walkToFarthest(page);
  expect(Math.abs(scales.at(-1)! / lastStep - 1)).toBeLessThan(1e-5);
  expect(scales, "no press after the last step does anything").toHaveLength(1 + Math.ceil(Math.log(scales[0] / lastStep) / Math.log(STEP_RATIO) - 1e-6));
});

test("where there is a board and no 3D, Zoom Out leads out to it", async ({ page }) => {
  await open(page, { held: ["PaymentService/PaymentService.cs"] }, "/samples/estate/");
  const zoomOut = page.getByRole("button", { name: "Zoom Out", exact: true }), world = page.locator("#view-world");
  for (let i = 0; i < 20 && !await world.evaluate(view => view.classList.contains("active")); i++) await zoomOut.click();
  await expect(world).toHaveClass(/active/u);
  expect(await page.evaluate(() => window.__worldMap!.state().pinned)).toBeNull();
});
