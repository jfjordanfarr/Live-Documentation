import { expect, test, type Page } from "@playwright/test";

import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import { inDialog, type LinkAsk, linkCode, linkOf, rowAddress } from "./link-state";
import { setDisplay } from "./shell-nav";
import { AT_READING_SIZE, localMapStill } from "./still-picture";

const payment = "tests/integration/programs/csharp/estate/PaymentService/PaymentService.cs";
const card = (page: Page, id: string) => page.locator(`.node-card[data-id="${id}"]`);
const url = (state: LinkAsk): string => `/?s=${linkCode({ start: "cards", ...state })}`;
const state = (page: Page) => linkOf(page);

const geometry = (page: Page) => page.locator(".node-card").evaluateAll(elements => elements.map(element => {
  const rect = element.getBoundingClientRect();
  return { id: (element as HTMLElement).dataset.id!, box: [rect.x, rect.y, rect.width, rect.height] };
}));
type Picture = Awaited<ReturnType<typeof geometry>>;
function samePicture(before: Picture, after: Picture): void {
  expect(after.map(item => item.id).sort()).toEqual(before.map(item => item.id).sort());
  for (const item of before) {
    const next = after.find(other => other.id === item.id)!;
    item.box.forEach((value, index) => expect(Math.abs(value - next.box[index]), item.id).toBeLessThan(0.1));
  }
}

test.use({ viewport: { width: 1440, height: 960 } });

test("full reading keeps map and pins, traps keyboard focus, and restores the opener on Close and Back", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(url({ subject: payment }));
  const subject = card(page, payment), opener = subject.locator(".local-file-name");
  await opener.waitFor();
  await localMapStill(page);
  await expect(page.locator("#tuning-hold-still")).toHaveCount(0);
  // The phone's fitted card is a single pointer target. Restore separate title and body targets before opening Reader.
  await page.getByRole("button", { name: "Return to reading size", exact: true }).click();
  await localMapStill(page);
  await expect(opener).toBeInViewport();
  const before = await geometry(page);
  await opener.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toHaveAttribute("aria-modal", "true");
  await expect(dialog).toContainText("Download Markdown");
  expect(await dialog.locator(".reader-prose p").first().evaluate(element => parseFloat(getComputedStyle(element).fontSize))).toBeGreaterThanOrEqual(15);
  samePicture(before, await geometry(page));
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press("Tab");
    expect(await dialog.evaluate(element => element.contains(document.activeElement))).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(opener).toBeFocused();
  samePicture(before, await geometry(page));
  await opener.click();
  await page.goBack();
  await expect(page.locator("#detail-panel")).not.toHaveClass(/visible/u);
  expect(state(page).pins).toEqual([]);
  samePicture(before, await geometry(page));
});

test("an explicit fold through More stays folded while More keeps keyboard focus, and cards carry no book buttons", async ({ page }) => {
  await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
    key: PERSISTED_UI_KEY,
    value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...AT_READING_SIZE, searchStarts: 0 } } })
  });
  await page.goto(url({ subject: payment }));
  const subject = card(page, payment), more = subject.locator(".local-file-more");
  await more.waitFor();
  await localMapStill(page);
  await expect(page.locator(".local-file-read, .local-symbol-read")).toHaveCount(0);
  await page.keyboard.press("Tab");
  await more.focus();
  await page.keyboard.press("Enter");
  const hideItem = page.getByRole("menu").getByRole("menuitem", { name: "Hide description", exact: true });
  await expect(hideItem).toBeVisible();
  await hideItem.focus();
  await page.keyboard.press("Enter");
  await expect(more).toBeFocused();
  await expect(subject.locator(".local-reading-purpose")).toBeHidden();
  expect(state(page).described).toEqual([{ of: payment, open: false }]);
  // Reopening More now offers the inverse action.
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menu").getByRole("menuitem", { name: "Show description", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
});

test("bottom-dock Descriptions toggle folds and restores summaries globally, persists via URL and localStorage, and leaves a link recipient's preference untouched", async ({ page, browser }) => {
  await page.addInitScript(({ key, seed }) => {
    const existing = JSON.parse(localStorage.getItem(key) ?? "null");
    const merged = existing && typeof existing === "object"
      ? { ...existing, version: seed.version, tuning: { ...(existing.tuning ?? {}), localMap: { ...(existing.tuning?.localMap ?? {}), ...seed.tuning.localMap } } }
      : seed;
    localStorage.setItem(key, JSON.stringify(merged));
  }, {
    key: PERSISTED_UI_KEY,
    seed: { version: PERSISTED_UI_VERSION, tuning: { localMap: { ...AT_READING_SIZE, searchStarts: 0 } } }
  });
  await page.goto(url({ subject: payment, held: [payment] }));
  const subject = card(page, payment);
  const descriptionsButton = page.getByRole("button", { name: "Descriptions", exact: true });
  await subject.waitFor();
  await localMapStill(page);

  await expect(descriptionsButton).toBeVisible();
  await expect(descriptionsButton).toHaveAttribute("aria-pressed", "true");
  await expect(descriptionsButton).toHaveAttribute("title", "Descriptions: show or hide inline summaries on cards");
  await expect(subject.locator(".local-reading-purpose")).toBeVisible();
  const describedRow = subject.locator('.symbol-row[data-symbol="PaymentService"]');
  await expect(describedRow).not.toHaveClass(/local-row-short/u);
  const openHeight = await subject.evaluate(el => (el as HTMLElement).offsetHeight);
  expect(state(page).descriptions).toBeUndefined();

  // Fold descriptions globally via the bottom-dock toggle.
  await descriptionsButton.click();
  await localMapStill(page);
  await expect(descriptionsButton).toHaveAttribute("aria-pressed", "false");
  await expect(subject.locator(".local-reading-purpose")).toBeHidden();
  await expect(describedRow).toHaveClass(/local-row-short/u);
  // The doorway short row: the name track, the doorway badge and the gaps. The badge is a button of the least target
  // height, 24 px, and 12 px type since 2026-12-16 (an 18 px mark before, the row 41 px; 48 px with 17 px name track),
  // and 49 px since 2026-12-18 when the symbol label rose to 13/18 px.
  expect(await describedRow.evaluate(el => (el as HTMLElement).offsetHeight)).toBe(49);
  expect(await subject.evaluate(el => (el as HTMLElement).offsetHeight)).toBeLessThan(openHeight);
  expect(state(page).descriptions).toBe(false);
  expect(state(page).described ?? []).toEqual([]);

  // Saved in localStorage so opening a fresh bare link honors the saved preference.
  await expect.poll(() => page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? "null")?.showDescriptions, PERSISTED_UI_KEY)).toBe(false);

  // Override one symbol back open via More while global Descriptions is OFF.
  await describedRow.locator(".local-symbol-more").click();
  await page.getByRole("menu").getByRole("menuitem", { name: "Show description", exact: true }).click();
  await localMapStill(page);
  await expect(subject.locator(".local-reading-purpose")).toBeHidden();
  await expect(describedRow).not.toHaveClass(/local-row-short/u);
  await expect(describedRow.locator(".local-reading-slot")).toBeVisible();
  expect(state(page).descriptions).toBe(false);
  expect(state(page).described).toEqual([{ of: rowAddress(payment, "PaymentService"), open: true }]);

  const sharedUrl = page.url();

  // Opening the shared link in a fresh recipient context honors D: false + symbol override WITHOUT mutating recipient localStorage.
  const recipientContext = await browser.newContext({ viewport: { width: 1440, height: 960 } });
  try {
    const recipient = await recipientContext.newPage();
    await recipient.goto(sharedUrl);
    const recipientCard = card(recipient, payment);
    await recipientCard.waitFor();
    await localMapStill(recipient);
    await expect(recipient.getByRole("button", { name: "Descriptions", exact: true })).toHaveAttribute("aria-pressed", "false");
    await expect(recipientCard.locator(".local-reading-purpose")).toHaveAttribute("data-reading-open", "false");
    await expect(recipientCard.locator(".local-reading-purpose")).toBeHidden();
    const recipientRow = recipientCard.locator('.symbol-row[data-symbol="PaymentService"]');
    await expect(recipientRow).not.toHaveClass(/local-row-short/u);
    await expect(recipientRow.locator(".local-reading-slot")).toHaveAttribute("data-reading-open", "true");
    // Acting on another control (Display filter) still leaves the recipient's own showDescriptions untouched.
    await setDisplay(recipient, "assets", false);
    await recipient.waitForTimeout(250);
    const recipientUi = await recipient.evaluate(key => JSON.parse(localStorage.getItem(key) ?? "null"), PERSISTED_UI_KEY);
    expect(recipientUi?.showDescriptions).toBeUndefined();
  } finally {
    await recipientContext.close();
  }

  // Flipping the global toggle back ON clears per-item overrides, restores all descriptions, and omits D from URL.
  await descriptionsButton.click();
  await localMapStill(page);
  await expect(descriptionsButton).toHaveAttribute("aria-pressed", "true");
  await expect(subject.locator(".local-reading-purpose")).toBeVisible();
  await expect(describedRow).not.toHaveClass(/local-row-short/u);
  expect(state(page).descriptions).toBeUndefined();
  expect(state(page).described ?? []).toEqual([]);
  await expect.poll(() => page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? "null")?.showDescriptions, PERSISTED_UI_KEY)).toBeUndefined();

  // Hidden in 3D Local Map, just like Mirror.
  await page.getByRole("button", { name: "3D", exact: true }).click();
  await expect(descriptionsButton).toBeHidden();
});

test("restoring a full reader in 3D keeps its evidence out of the discovered neighborhood", async ({ page }) => {
  const selectedNodeId = "Portal/Services/GatewayClient.cs";
  await page.goto(`/samples/estate${url({ start: "room", subject: selectedNodeId, read: inDialog("PaymentService/PaymentService.cs") })}`);
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#detail-panel")).not.toHaveClass(/visible/u);
  expect(state(page)).toMatchObject({ subject: selectedNodeId, pins: [] });
  expect(state(page).found ?? null).toBeNull();
  await page.reload();
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 25_000 });
  expect(state(page).found ?? null).toBeNull();
});
