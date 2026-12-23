/** A colleague comparing what a payment stores and what posting returns needs both names open on arrival. */
import { expect, test, type Page } from "@playwright/test";

import { linkCode, linkOf, rowAddress } from "./link-state";
import { localMapStill, panIntoView } from "./still-picture";

const PAYMENT = "PaymentService/Data/Payment.cs", ROW = "PaymentService/Data/PostPaymentRow.cs";
const ESTATE = "/samples/estate/";
const held = linkCode({ held: [PAYMENT, ROW] });
const both = linkCode({ held: [PAYMENT, ROW], open: [{ of: rowAddress(PAYMENT, "Payment") }, { of: rowAddress(ROW, "PostPaymentRow") }] });
const name = (page: Page, file: string, symbol: string) => page.locator(`#map-container .node-card[data-id="${file}"] .symbol-row[data-symbol="${symbol}"] .symbol-label`);

test.use({ viewport: { width: 1440, height: 900 } });

/** What an open name says it is made of; nothing while it is closed. */
async function parts(page: Page, file: string, symbol: string): Promise<string[]> {
  await page.locator(`#map-container .node-card[data-id="${file}"]`).waitFor();
  await localMapStill(page);
  return page.locator(`#map-container .thing-sheet[data-sheet="${file}#${symbol}"] .thing-part`).evaluateAll(all => all.map(part => part.textContent!.replace(/\u200b/gu, "")).sort());
}

/** Opens a name into what it is made of, or closes it, by the sign at the end of its line. */
async function press(page: Page, file: string, symbol: string): Promise<void> {
  const line = page.locator(`#map-container .node-card[data-id="${file}"] .symbol-row[data-symbol="${symbol}"]`);
  await panIntoView(page, name(page, file, symbol));
  await line.hover();
  await line.locator(".thing-opens").click();
  await localMapStill(page);
}

async function paste(page: Page, code: string): Promise<void> {
  await page.locator("#share-view-btn").click();
  await page.getByLabel("Open shared view").fill(code);
  await page.getByLabel("Open shared view").press("Enter");
  await expect(page.locator(".share-popover")).toBeHidden();
}

test("both open names travel in a link and in a view code, and one closed again stays closed", async ({ page }) => {
  await page.goto(ESTATE + "?s=" + held);
  // The two classes in the estate fixture. Only the second carries a balance.
  const compare = async () => {
    expect(await parts(page, PAYMENT, "Payment")).toEqual(["AccountNumber", "Amount", "PaymentId", "PostedAt", "Status"]);
    expect(await parts(page, ROW, "PostPaymentRow")).toEqual(["AccountBalance", "PaymentId", "Status"]);
  };
  expect(await parts(page, PAYMENT, "Payment")).toEqual([]);
  await press(page, PAYMENT, "Payment");
  await press(page, ROW, "PostPaymentRow");
  await compare();
  await page.locator("#share-view-btn").click();
  const link = await page.getByLabel("Share link", { exact: true }).inputValue();
  const code = await page.getByLabel("View code", { exact: true }).inputValue();
  await page.goto(link);
  await compare();
  await paste(page, `ld:${held}`);
  expect(await parts(page, PAYMENT, "Payment")).toEqual([]);
  expect(await parts(page, ROW, "PostPaymentRow")).toEqual([]);
  await paste(page, code);
  await compare();
  await press(page, ROW, "PostPaymentRow");
  await page.reload();
  expect(await parts(page, PAYMENT, "Payment")).toContain("PostedAt");
  expect(await parts(page, ROW, "PostPaymentRow")).toEqual([]);
});

test("an open name survives reopening in 3D and returning to the cards, even after Back", async ({ page }) => {
  await page.goto(ESTATE + "?s=" + held);
  expect(await parts(page, PAYMENT, "Payment")).toEqual([]);
  await press(page, PAYMENT, "Payment");
  await page.getByRole("button", { name: "3D", exact: true }).click();
  await expect(page.locator("#view-graph.active")).toBeVisible();
  await page.reload();
  await expect(page.locator("#view-graph.active")).toBeVisible();
  await page.getByRole("button", { name: "2D", exact: true }).click();
  await expect(page.locator("#view-map.active")).toBeVisible();
  await expect(page.locator(".perspective-transition")).toHaveCount(0);
  await expect.poll(() => parts(page, PAYMENT, "Payment")).toContain("PostedAt");
  await press(page, PAYMENT, "Payment");
  expect(await parts(page, PAYMENT, "Payment")).toEqual([]);
  expect(linkOf(page).open ?? []).toEqual([]);
  // Back is the 3D view as it was left, with the name still open in it.
  await page.goBack();
  await expect(page.locator("#view-graph.active")).toBeVisible();
  await page.getByRole("button", { name: "2D", exact: true }).click();
  await expect.poll(() => parts(page, PAYMENT, "Payment")).toContain("PostedAt");
});

test("the two file names and every field fit above the controls on open and paste", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const check = async (how: string) => {
    await page.locator(`#map-container .thing-sheet[data-sheet="${ROW}#PostPaymentRow"]`).waitFor();
    await localMapStill(page);
    const hidden = await page.evaluate(() => {
      const rect = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
      const bottom = Math.min(rect(".perspective-controls").top, rect("#controls").top);
      const top = rect("#view-map").top;
      return [...document.querySelectorAll(".thing-held .local-file-name, .thing-sheet .thing-part")].filter(label => {
        const r = label.getBoundingClientRect();
        return r.height && (r.top < top || r.bottom > bottom);
      }).map(label => label.textContent);
    });
    expect.soft(hidden, how).toEqual([]);
  };
  await page.goto(ESTATE + "?s=" + both);
  await check("open");
  await page.goto(ESTATE + "?s=" + held);
  await parts(page, PAYMENT, "Payment");
  await paste(page, `ld:${both}`);
  await check("paste");
});

test("a shared comparison under a still pointer waits for movement, even inside the same name", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(ESTATE + "?s=" + held);
  const row = name(page, ROW, "PostPaymentRow");
  await row.waitFor();
  await localMapStill(page);
  const threads = page.locator("#map-connections .thing-line--bright");
  const box = (await row.boundingBox())!;
  const x = Math.floor(box.x + box.width / 2), y = Math.floor(box.y + box.height / 2);
  // A real navigation leaves the pointer in place while cards move under it.
  await page.mouse.move(x, y);
  await page.reload();
  await row.waitFor();
  await localMapStill(page);
  expect(await row.evaluate(el => el.matches(":hover"))).toBe(true);
  await expect(threads).toHaveCount(0);
  await page.mouse.move(x + 1, y);
  await expect(threads).not.toHaveCount(0);
  await page.mouse.move(10, 60);
  await expect(threads).toHaveCount(0);
});
