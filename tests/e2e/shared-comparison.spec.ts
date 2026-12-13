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

/** Check the names themselves, including their size on screen after the camera's transform. */
async function checkFrame(page: Page, expected = rows) {
  await page.locator(`.symbol-row.symbol-pinned[data-symbol="${expected[0].symbol}"]`).waitFor();
  await localMapStill(page);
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
          x: Math.round(rect.left), y: Math.round(rect.top)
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
    if (waitForSidebar) await localMapStill(page);
    await page.locator("#share-view-btn").click();
    await page.getByLabel("Open shared view").fill(`ld:${comparison}`);
    await page.getByLabel("Open shared view").press("Enter");
    expect.soft(await checkFrame(page)).toEqual(collapsed);
  }
});

test("on a narrow screen the newest row stays readable and the tray takes the reader to an older one", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/samples/estate/?s=${comparison}`);
  await checkFrame(page, [rows[2]]);
  await page.locator(".pin-tray-toggle").click();
  const get = page.locator('.pin-tray-row[data-copy-symbol="Get"]');
  await expect(get.locator(".pin-tray-absent")).toHaveText("Outside the frame");
  await get.locator(".pin-tray-subject").click();
  await checkFrame(page, [rows[0]]);
});
