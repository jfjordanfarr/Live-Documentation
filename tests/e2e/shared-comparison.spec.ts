/** A reader should see the rows a colleague compared, however they open the shared selection. */
import { expect, test, type Page } from "@playwright/test";

import { compressSnapshot, DEFAULT_SNAPSHOT } from "../../packages/explorer/src/client/persistence/compressed-url-state";
import { localMapStill, READING_PX } from "./still-picture";

const controller = "Portal/Controllers/PaymentsController.cs", globals = "Portal/App_Code/Globals.cs";
const rows = [
  { nodeId: controller, symbol: "Get" },
  { nodeId: globals, symbol: "PaymentsEnabled" },
  { nodeId: "Portal/Web.config", symbol: "Portal.PaymentsEnabled" }
];
const question = compressSnapshot({
  ...DEFAULT_SNAPSHOT, localLayout: "flow", selectedNodeId: controller,
  pinSet: { entries: [{ nodeId: controller, symbol: "*" }] },
  destination: { kind: "file", nodeId: globals },
  expandedCards: new Map([[controller, "all"], [globals, "all"]])
});
const comparison = compressSnapshot({
  ...DEFAULT_SNAPSHOT, localLayout: "flow", selectedNodeId: controller,
  pinSet: { entries: rows }, expandedCards: new Map([[controller, "all"]])
});

/** The cards can stand still for a moment between the sidebar's slide and the layout's last move. */
async function settled(page: Page) {
  await page.locator("#sidebar").evaluate(sidebar => Promise.allSettled(sidebar.getAnimations().map(animation => animation.finished)));
  await localMapStill(page);
}

/** Check the names themselves, including their size on screen after the camera's transform. */
async function checkFrame(page: Page, expected = rows) {
  await page.locator(`.symbol-row.symbol-pinned[data-symbol="${expected[0].symbol}"]`).waitFor();
  await settled(page);
  const picture = await page.evaluate(expected => {
    const layer = document.querySelector<HTMLElement>("#map-viewport")!;
    const view = document.querySelector("#view-map")!.getBoundingClientRect();
    const left = view.left + layer.offsetLeft, top = view.top + layer.offsetTop;
    const bottom = Math.min(top + layer.offsetHeight, ...[...document.querySelectorAll(".perspective-controls, #controls")]
      .map(element => element.getBoundingClientRect()).filter(rect => rect.height && rect.top > top).map(rect => rect.top));
    const scale = new DOMMatrix(getComputedStyle(layer).transform).a;
    return expected.flatMap(({ nodeId, symbol }) => {
      const card = document.querySelector(`.node-card[data-id="${nodeId}"]`)!;
      return [".local-file-name", `.symbol-row[data-symbol="${symbol}"] .symbol-label`].map(selector => {
        const element = card.querySelector(selector)!;
        const rect = element.getBoundingClientRect();
        return {
          name: element.textContent, font: parseFloat(getComputedStyle(element).fontSize) * scale,
          inside: rect.width > 0 && rect.height > 0 && rect.left >= left && rect.right <= left + layer.offsetWidth
            && rect.top >= top && rect.bottom <= bottom,
          x: rect.left, y: rect.top
        };
      });
    });
  }, expected);
  expect.soft(picture.filter(label => !label.inside || label.font < READING_PX)).toEqual([]);
  return picture;
}

test.use({ viewport: { width: 1366, height: 640 } });

test("opening a comparison and pasting it over a path land on the same readable rows through a sidebar resize", async ({ page }) => {
  await page.goto(`/samples/estate/?s=${comparison}`);
  await checkFrame(page);
  await page.locator("#sidebar-toggle").click();
  const collapsed = await checkFrame(page);

  for (const waitForSidebar of [false, true]) {
    await page.goto(`/samples/estate/?s=${question}`);
    await localMapStill(page);
    await page.locator("#sidebar-toggle").click();
    if (waitForSidebar) await settled(page);
    await page.locator("#share-view-btn").click();
    await page.getByLabel("Open shared view").fill(`ld:${comparison}`);
    await page.getByLabel("Open shared view").press("Enter");
    const pasted = await checkFrame(page);
    for (const [i, label] of pasted.entries()) {
      expect.soft(label.font, label.name ?? "").toBeCloseTo(collapsed[i].font, 1);
      expect.soft(Math.hypot(label.x - collapsed[i].x, label.y - collapsed[i].y), label.name ?? "").toBeLessThan(2);
    }
  }
});

test("on a narrow screen the newest row stays readable and the tray takes the reader to an older one", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/samples/estate/?s=${comparison}`);
  await checkFrame(page, [rows[2]]);
  await page.locator(".pin-tray-toggle").click();
  const tray = (await page.locator("#pin-tray-panel").boundingBox())!;
  const map = (await page.locator("#main").boundingBox())!;
  expect(tray.x).toBeGreaterThanOrEqual(map.x);
  const get = page.locator('.pin-tray-row[data-copy-symbol="Get"]');
  const setting = page.locator('.pin-tray-row[data-copy-symbol="Portal.PaymentsEnabled"]');
  await expect(get.locator(".pin-tray-absent")).toHaveText("Outside the frame");
  await get.locator(".pin-tray-subject").click();
  await checkFrame(page, [rows[0]]);
  await expect(get.locator(".pin-tray-absent")).toBeHidden();
  await expect(setting.locator(".pin-tray-absent")).toHaveText("Outside the frame");
  await setting.locator(".pin-tray-subject").click();
  await checkFrame(page, [rows[2]]);
  await expect(setting.locator(".pin-tray-absent")).toBeHidden();
  await expect(get.locator(".pin-tray-absent")).toHaveText("Outside the frame");
});

test("a reader who takes over a comparison keeps their camera when navigation changes width", async ({ page }) => {
  await page.goto(`/samples/estate/?s=${comparison}`);
  await checkFrame(page);
  const camera = () => page.locator("#map-viewport").evaluate(layer => layer.style.transform);
  const start = await camera();
  await page.mouse.move(670, 300);
  await page.mouse.wheel(0, -180);
  await expect.poll(camera).not.toBe(start);
  await localMapStill(page);
  const zoomed = await camera();
  await page.mouse.wheel(120, 0);
  await expect.poll(camera).not.toBe(zoomed);
  const moved = await camera();
  await page.locator("#sidebar-toggle").click();
  await settled(page);
  expect(await camera()).toBe(moved);
});

test("panning can interrupt the move to another pin and Fit still glides to the whole map", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/samples/estate/?s=${comparison}`);
  await checkFrame(page, [rows[2]]);
  await page.locator(".pin-tray-toggle").click();
  // Put the pan on the first frame of the move, even on a slow test machine.
  const afterPan = await page.locator('.pin-tray-row[data-copy-symbol="Get"] .pin-tray-subject').evaluate(async button => {
    const layer = document.querySelector<HTMLElement>("#map-viewport")!;
    (button as HTMLElement).click();
    await new Promise(requestAnimationFrame);
    layer.dispatchEvent(new WheelEvent("wheel", { bubbles: true, deltaX: 120 }));
    return layer.style.transform;
  });
  await settled(page);
  expect.soft(await page.locator("#map-viewport").evaluate(layer => layer.style.transform)).toBe(afterPan);
  await page.keyboard.press("Escape");
  const moving = await page.getByRole("button", { name: "Fit current scope" }).evaluate(button => {
    (button as HTMLElement).click();
    return document.querySelector<HTMLElement>("#map-container")!.dataset.camera;
  });
  expect(moving).toBe("moving");
});
