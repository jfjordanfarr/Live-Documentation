/** A colleague comparing what a payment stores and what posting returns needs the same card rows on arrival. */
import { expect, test, type Page } from "@playwright/test";

import { folderAddress, linkCode, linkOf } from "./link-state";
import { localMapStill, showEveryConnection } from "./still-picture";

const directory = "PaymentService/Data";
const folded = linkCode({ held: [folderAddress(directory)] });
const both = linkCode({
  held: [folderAddress(directory)],
  rowsShown: { [`${directory}/Payment.cs`]: "all", [`${directory}/PostPaymentRow.cs`]: "all" }
});
const folder = `/samples/estate/?s=${folded}`;
const card = (page: Page, file: string) => page.locator(`#map-container .node-card[data-id="${directory}/${file}.cs"]`);

test.use({ viewport: { width: 1440, height: 900 } });

async function show(page: Page, file: string, level: "connected" | "all" | "collapsed"): Promise<void> {
  await localMapStill(page);
  await card(page, file).locator(`[data-disclosure-target="${level}"]`).click();
  await localMapStill(page);
}

async function symbols(page: Page, file: string): Promise<string[]> {
  await card(page, file).waitFor();
  await localMapStill(page);
  return card(page, file).locator(".symbol-row:not(.internals-row):visible").evaluateAll(rows =>
    rows.map(row => row.getAttribute("data-symbol")!).sort()
  );
}

async function paste(page: Page, code: string): Promise<void> {
  await page.locator("#share-view-btn").click();
  await page.getByLabel("Open shared view").fill(code);
  await page.getByLabel("Open shared view").press("Enter");
  await expect(page.locator(".share-popover")).toBeHidden();
}

test("both opened cards travel when arrangement is included, and omitting arrangement folds them", async ({ page }) => {
  await page.goto(folder);
  await card(page, "Payment").waitFor();
  const historyLength = await page.evaluate(() => history.length);
  await show(page, "Payment", "all");
  await show(page, "PostPaymentRow", "all");
  expect(await page.evaluate(() => history.length)).toBe(historyLength);

  // The two classes in the estate fixture. Only the second carries a balance.
  const compare = async () => {
    expect(await symbols(page, "Payment")).toEqual(["AccountNumber", "Amount", "Payment", "PaymentId", "PostedAt", "Status"]);
    expect(await symbols(page, "PostPaymentRow")).toEqual(["AccountBalance", "PaymentId", "PostPaymentRow", "Status"]);
    expect(await symbols(page, "PaymentsContext")).toEqual([]);
  };
  await compare();
  await page.locator("#share-view-btn").click();
  const includeArrangement = page.getByLabel("Include how I arranged it");
  await expect(includeArrangement).toBeChecked();
  const link = await page.getByLabel("Share link", { exact: true }).inputValue();
  const code = await page.getByLabel("View code", { exact: true }).inputValue();
  await includeArrangement.uncheck();
  const questionOnly = await page.getByLabel("Share link", { exact: true }).inputValue();
  await page.goto(link);
  await compare();
  await page.goto(questionOnly);
  expect(await symbols(page, "Payment")).toEqual([]);
  expect(await symbols(page, "PostPaymentRow")).toEqual([]);
  await paste(page, `ld:${folded}`);
  expect(await symbols(page, "Payment")).toEqual([]);
  expect(await symbols(page, "PostPaymentRow")).toEqual([]);
  await paste(page, code);
  await compare();
  await show(page, "PostPaymentRow", "collapsed");
  await page.reload();
  expect(await symbols(page, "Payment")).toContain("PostedAt");
  expect(await symbols(page, "PostPaymentRow")).toEqual([]);
});

test("Connected survives reopening in 3D and returning to the card, even after Back", async ({ page }) => {
  await page.goto(folder);
  await card(page, "Payment").waitFor();
  await show(page, "Payment", "connected");
  expect(await symbols(page, "Payment")).toEqual(["Payment"]);
  await page.getByRole("button", { name: "3D", exact: true }).click();
  await expect(page.locator("#view-graph.active")).toBeVisible();
  await page.reload();
  await expect(page.locator("#view-graph.active")).toBeVisible();
  await page.getByRole("button", { name: "2D", exact: true }).click();
  await expect(page.locator("#view-map.active")).toBeVisible();
  await expect(page.locator(".perspective-transition")).toHaveCount(0);
  expect(await symbols(page, "Payment")).toEqual(["Payment"]);
  await page.getByRole("button", { name: `Close ${directory}`, exact: true }).click();
  await expect(card(page, "Payment")).toHaveCount(0);
  expect(linkOf(page).rowsShown?.size ?? 0).toBe(0);
  await page.goBack();
  expect(await symbols(page, "Payment")).toEqual(["Payment"]);
});

test("the two file names and every revealed field fit above the controls on open and paste", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const check = async (how: string) => {
    await card(page, "Payment").locator('.symbol-row[data-symbol="PostedAt"]').waitFor();
    await localMapStill(page);
    const hidden = await page.evaluate(() => {
      const rect = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
      const bottom = Math.min(rect(".perspective-controls").top, rect("#controls").top);
      const top = rect("#view-map").top;
      return [...document.querySelectorAll(".node-card .local-file-name, .symbol-row .symbol-label")].filter(label => {
        const r = label.getBoundingClientRect();
        return r.height && (r.top < top || r.bottom > bottom);
      }).map(label => label.textContent);
    });
    expect.soft(hidden, how).toEqual([]);
  };
  await page.goto(`/samples/estate/?s=${both}`);
  await check("open");
  await page.goto(folder);
  await card(page, "Payment").waitFor();
  await localMapStill(page);
  await paste(page, `ld:${both}`);
  await check("paste");
});

test("a shared comparison under a still pointer waits for movement, even inside the same row", async ({ page }) => {
  // A row under the pointer keeps the wires drawn for it, and a folder draws wires at rest only when everything is asked for.
  await showEveryConnection(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(`/samples/estate/?s=${both}`);
  const map = page.locator("#map-container");
  const row = card(page, "PostPaymentRow").locator('.symbol-row[data-symbol="PostPaymentRow"] .symbol-label');
  await row.waitFor();
  await localMapStill(page);
  const box = (await row.boundingBox())!;
  const x = Math.floor(box.x + box.width / 2), y = Math.floor(box.y + box.height / 2);
  // A real navigation leaves the pointer in place while cards move under it.
  await page.mouse.move(x, y);
  await page.reload();
  await row.waitFor();
  await localMapStill(page);
  expect(await row.evaluate(el => el.matches(":hover"))).toBe(true);
  await expect(map).not.toHaveClass(/flow-hover|symbol-hover-active/u);
  await page.mouse.move(x + 1, y);
  await expect(map).toHaveClass(/flow-hover/u);
  await expect(map).toHaveClass(/symbol-hover-active/u);
  await expect(card(page, "PostPaymentRow")).toHaveClass(/flow-lit/u);
  await expect(card(page, "Payment")).not.toHaveClass(/flow-lit/u);
  await page.mouse.move(10, 10);
  await expect(map).not.toHaveClass(/flow-hover|symbol-hover-active/u);
});
