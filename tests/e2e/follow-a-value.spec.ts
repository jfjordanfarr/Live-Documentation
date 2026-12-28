import { expect, test, type Locator, type Page } from "@playwright/test";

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

/** Shown means seen: each place is inside the map, and none lies under the panel that lists them. */
async function everyPlaceSeen(page: Page, start: Locator): Promise<void> {
  const panel = (await page.locator("#small-panel").boundingBox())!, map = (await page.locator("#view-map").boundingBox())!;
  for (const line of [...await page.locator("#map-container .thing-sheet .thing-lit").all(), start]) {
    const box = (await line.boundingBox())!;
    expect(box.x >= map.x && box.y >= map.y && box.x + box.width <= map.x + map.width && box.y + box.height <= map.y + map.height, "inside the map").toBe(true);
    expect(box.x < panel.x + panel.width && box.x + box.width > panel.x && box.y < panel.y + panel.height && box.y + box.height > panel.y, "under the panel").toBe(false);
  }
}

test("a press on a name shows where the same name goes on, and brings every place out and back", async ({ page }) => {
  await page.goto(`${ESTATE}?s=${linkCode({ start: "cards", held: [REQUEST] })}`);
  await card(page, REQUEST).waitFor();
  await localMapStill(page);
  const before = (await card(page, REQUEST).boundingBox())!, lines = await page.locator(".connections-layer .thing-line").count();

  await card(page, REQUEST).locator('.symbol-row[data-symbol="Amount"] .symbol-label').click();
  await expect(places(page)).toHaveText(["AmountPayment", "Amountdbo.Payment", "amountPostPayment", "@Amountdbo.usp_PostPayment", "AmountPaymentRequestModel", "amountpaymentForm"]);
  // The column is come to from the entity, the procedure's parameter from the argument, and the field of the page from the portal's model: each stands under it.
  expect(await places(page).evaluateAll(all => all.map(each => (each as HTMLElement).style.getPropertyValue("--depth")))).toEqual(["0", "1", "0", "1", "0", "1"]);
  await expect(threads(page), "nothing of it is on the map yet").toHaveCount(0);

  await page.locator("#small-panel .panel-all").click();
  await expect(sheets(page)).toHaveCount(6);
  await localMapStill(page);
  await expect(threads(page)).toHaveCount(6);
  await expect(page.locator("#map-container .thing-sheet .thing-lit")).toHaveCount(6);
  await expect(places(page), "the panel stays with the name").toHaveCount(6);
  await everyPlaceSeen(page, card(page, REQUEST));
  expect(linkOf(page).open?.length, "a link carries what was brought out").toBe(6);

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

test("from the field a person types in, through the portal, the gateway and the service, to the column", async ({ page }) => {
  const FORM = "Portal/Pages/Default.aspx";
  await page.goto(`${ESTATE}?s=${linkCode({ start: "cards", held: [FORM] })}`);
  await card(page, FORM).waitFor();
  await localMapStill(page);
  const form = card(page, FORM).locator('.symbol-row[data-symbol="paymentForm"]');
  await form.hover();
  await form.locator(".thing-opens").click();
  await expect(sheets(page)).toHaveCount(1);
  await localMapStill(page);
  await expect(sheets(page).locator(".thing-row")).toHaveText([/accountNumber\s*text/u, /amount\s*number/u]);
  await sheets(page).getByText("amount", { exact: true }).click();
  await expect(places(page).last()).toHaveText("@Amountdbo.usp_PostPayment");
  await page.locator("#small-panel .panel-all").click();
  await expect(sheets(page)).toHaveCount(7);
  await localMapStill(page);
  await everyPlaceSeen(page, sheets(page).first());
  await expect(threads(page)).toHaveCount(6);
});
