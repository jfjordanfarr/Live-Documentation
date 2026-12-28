import { expect, test, type Page } from "@playwright/test";

import { linkCode, linkOf } from "./link-state";
import { localMapStill } from "./still-picture";

/**
 * One value followed by its name, from the contract to the column of the table: a press on the name lists every place
 * where the same name stands along the uses between files, one press shows them all with a thread through them, and the
 * same press puts them back. "Locate its original true plain string value all the way back" (the owner, November 17,
 * 2025). It is a likeness of names, so no line of the map may stand for it.
 */
const ESTATE = "/samples/estate/", REQUEST = "Contracts/PaymentRequest.cs";
test.use({ viewport: { width: 1600, height: 900 } });

const card = (page: Page, file: string) => page.locator(`#map-container .thing .node-card[data-id="${file}"]`);
const places = (page: Page) => page.locator("#small-panel .panel-end--alike");
const sheets = (page: Page) => page.locator("#map-container .thing-sheet");
const threads = (page: Page) => page.locator(".connections-layer .thing-alike");

test("a press on a name shows where the same name goes on, and brings every place out and back", async ({ page }) => {
  await page.goto(`${ESTATE}?s=${linkCode({ start: "cards", held: [REQUEST] })}`);
  await card(page, REQUEST).waitFor();
  await localMapStill(page);
  const before = (await card(page, REQUEST).boundingBox())!, lines = await page.locator(".connections-layer .thing-line").count();

  await card(page, REQUEST).locator('.symbol-row[data-symbol="Amount"] .symbol-label').click();
  await expect(places(page)).toHaveText(["AmountPayment", "Amountdbo.Payment", "amountPostPayment", "@Amountdbo.usp_PostPayment", "AmountPaymentRequestModel"]);
  // The column is come to from the entity, and the procedure's parameter from the argument: each stands under it.
  expect(await places(page).evaluateAll(all => all.map(each => (each as HTMLElement).style.getPropertyValue("--depth")))).toEqual(["0", "1", "0", "1", "0"]);
  await expect(threads(page), "nothing of it is on the map yet").toHaveCount(0);

  await page.locator("#small-panel .panel-all").click();
  await expect(sheets(page)).toHaveCount(5);
  await localMapStill(page);
  await expect(threads(page)).toHaveCount(5);
  await expect(page.locator("#map-container .thing-sheet .thing-lit")).toHaveCount(5);
  await expect(places(page), "the panel stays with the name").toHaveCount(5);
  expect(linkOf(page).open?.length, "a link carries what was brought out").toBe(5);

  await page.locator("#small-panel .panel-all").click();
  await expect(sheets(page)).toHaveCount(0);
  await localMapStill(page);
  await expect(page.locator(".connections-layer .thing-line")).toHaveCount(lines);
  const after = (await card(page, REQUEST).boundingBox())!;
  expect(Math.hypot(after.x - before.x, after.y - before.y), "everything stands where it stood").toBeLessThan(2);
});

test("one place after another, from the panel, with the thread between them", async ({ page }) => {
  await page.goto(`${ESTATE}?s=${linkCode({ start: "cards", held: [REQUEST] })}`);
  await card(page, REQUEST).waitFor();
  await localMapStill(page);
  await card(page, REQUEST).locator('.symbol-row[data-symbol="Amount"] .symbol-label').click();
  await places(page).filter({ hasText: "@Amount" }).click();
  await expect(sheets(page)).toHaveCount(1);
  await localMapStill(page);
  await expect(page.locator("#small-panel h2")).toContainText("@Amount");
  await expect(page.locator("#small-panel .panel-type")).toHaveText("DECIMAL(18,2)");
  // From here the amount of the request is one of the places, and its card is on the map.
  await expect(places(page).filter({ hasText: "PaymentRequest" }).first()).toBeVisible();
  await expect(threads(page)).not.toHaveCount(0);
  // The same line pressed again lets go, and the thread goes with the light.
  await sheets(page).locator(".thing-row.thing-holding").click();
  await expect(threads(page)).toHaveCount(0);
  await expect(page.locator("#small-panel")).toBeHidden();
});
