import { expect, test, type Page } from "@playwright/test";

import { PERSISTED_UI_KEY } from "../../packages/explorer/src/client/persistence/local-storage";
import type { StaticExplorerData } from "../../packages/explorer/src/shared/staticExplorerData";
import { inDialog, type LinkAsk, linkCode, linkOf, rowAddress } from "./link-state";
import { setDisplay } from "./shell-nav";
import { localMapStill } from "./still-picture";

/**
 * What a card on the 2D map says of itself, and the reader that holds the whole of it. A card shows its file's purpose in
 * a few lines and never grows with what is read: pressing the file's name and then the panel's book opens the
 * full text in the reader, and the map, its pins and its camera stand as they stood once the reader is closed.
 */
const payment = "tests/integration/programs/csharp/estate/PaymentService/PaymentService.cs";
const pathfind = "packages/engine/src/live-docs/pathfind.ts";
const logging = "tests/integration/programs/powershell/rollout/lib/Logging.ps1";
const card = (page: Page, id: string) => page.locator(`#map-container .node-card[data-id="${id}"]`);
const row = (page: Page, id: string, symbol: string) => card(page, id).locator(`.symbol-row[data-symbol="${symbol}"]`);
const reader = (page: Page) => page.locator("#detail-panel");
const url = (state: LinkAsk): string => `/?s=${linkCode({ start: "cards", ...state })}`;
const state = (page: Page) => linkOf(page);

async function open(page: Page, ask: LinkAsk, file: string, base = ""): Promise<void> {
  await page.goto(`${base}${url(ask)}`);
  await card(page, file).waitFor();
  await localMapStill(page);
}

/** The small panel's book. */
const readFromPanel = (page: Page): Promise<void> => page.locator("#small-panel").getByRole("button", { name: "Read", exact: true }).click();

const geometry = (page: Page) => page.locator("#map-container .node-card").evaluateAll(elements => elements.map(element => {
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

/** Every card's box in the map's own pixels, which no zoom changes. */
const layoutBoxes = (page: Page) => page.locator("#map-container .node-card").evaluateAll(elements => elements.map(element => ({
  id: (element as HTMLElement).dataset.id!, width: (element as HTMLElement).offsetWidth, height: (element as HTMLElement).offsetHeight
})).sort((a, b) => a.id.localeCompare(b.id)));

test.use({ viewport: { width: 1440, height: 960 } });

test("full reading keeps map and pins, traps keyboard focus, and restores the opener on Close and Back", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, { subject: payment }, payment);
  const name = card(page, payment).locator(".local-file-name"), opener = page.locator("#small-panel").getByRole("button", { name: "Read", exact: true });
  await expect(name).toBeInViewport();
  await name.click();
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
  await expect(reader(page)).not.toHaveClass(/visible/u);
  expect(state(page).pins).toEqual([]);
  samePicture(before, await geometry(page));
});

test("a file's name raises the panel, whose book opens the whole of its purpose, which the card cuts at a few lines, and nothing moves", async ({ page }) => {
  await open(page, { held: [payment] }, payment);
  // The scan is asked for again, by a request of the test's own: the body of the page's own response can be gone from
  // the browser's inspector by the time it is read ("evicted from inspector cache", the gate of 2026-12-16).
  const { graph } = await (await page.request.get("/explorer-data.json")).json() as StaticExplorerData;
  const description = graph.files[payment].description?.trim() ?? "";
  expect(description.length, "the scan has a long purpose for the file").toBeGreaterThan(160);
  const about = card(page, payment).locator(".thing-about");
  await expect(about).toHaveText(description);
  expect(await about.evaluate(element => element.scrollHeight > element.clientHeight + 1), "the card cuts it").toBe(true);
  const before = await geometry(page);
  await card(page, payment).locator(".local-file-name").click();
  await expect(reader(page), "a press holds the light and opens nothing").not.toHaveClass(/visible/u);
  samePicture(before, await geometry(page));
  await readFromPanel(page);
  await expect(reader(page)).toHaveClass(/reading-dialog/u);
  const title = reader(page).locator("#detail-title");
  await expect(title).toHaveAttribute("data-copy-file", payment);
  await expect(title).not.toHaveAttribute("data-copy-symbol");
  await expect(reader(page).locator('[data-reader-section="description"]')).toHaveText(`Description ${description}`, { useInnerText: true });
  samePicture(before, await geometry(page));
});

test("a name's own menu opens the reader at its words, by mouse and by keyboard, and moves nothing", async ({ page }) => {
  await open(page, { held: [logging] }, logging);
  const line = row(page, logging, "script:Get-LogPrefix"), more = line.locator(".local-symbol-more");
  await expect(line.locator(".thing-opens"), "a name made of nothing more has no sign that it opens").toHaveCount(0);
  const before = await geometry(page), inspected = reader(page).locator("[data-reader-symbol].is-inspected a.reader-symbol-name");
  for (const press of [async () => { await line.hover(); await more.click(); }, async () => { await more.focus(); await page.keyboard.press("Enter"); }]) {
    await press();
    await page.getByRole("menuitem", { name: /^Inspect /u }).press("Enter");
    await expect(inspected).toHaveText("script:Get-LogPrefix");
    samePicture(before, await geometry(page));
    await page.keyboard.press("Escape");
    await expect(reader(page)).not.toHaveClass(/visible/u);
  }
  expect(state(page).pins).toEqual([logging]);
});

test("zooming changes no card's box, and what a card's name opens is the same at any size", async ({ page }) => {
  await open(page, { held: [payment] }, payment);
  const layout = await layoutBoxes(page), button = (name: string) => page.getByRole("button", { name, exact: true });
  // Two presses out: from the third on one steps back from the plan, which is then looked at and not read (passage.spec.ts).
  for (const presses of [["Zoom Out", 2], ["Zoom In", 4]] as const) {
    for (let press = 0; press < presses[1]; press += 1) await button(presses[0]).click();
    await localMapStill(page);
    expect(await layoutBoxes(page), `after ${presses[0]}`).toEqual(layout);
    const before = await geometry(page), name = card(page, payment).locator(".local-file-name-text");
    const box = (await name.boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await readFromPanel(page);
    await expect(reader(page)).toContainText("Posting goes through a stored procedure");
    samePicture(before, await geometry(page));
    await page.keyboard.press("Escape");
    await expect(reader(page)).not.toHaveClass(/visible/u);
    await page.keyboard.press("Escape");
    await expect(page.locator("#small-panel"), "the reader first, then the panel under it").toBeHidden();
  }
});

test("the Descriptions button hides and shows every purpose at once, is kept, travels in the link, and leaves a recipient's own choice alone", async ({ page, browser }) => {
  await open(page, { held: [payment] }, payment);
  const button = page.getByRole("button", { name: "Descriptions", exact: true }), purposes = page.locator("#map-container .thing-about");
  const kept = (on: Page) => on.evaluate(key => JSON.parse(localStorage.getItem(key) ?? "null")?.showDescriptions, PERSISTED_UI_KEY);
  await expect(button).toHaveAttribute("aria-pressed", "true");
  const shown = await purposes.count(), height = await card(page, payment).evaluate(element => (element as HTMLElement).offsetHeight);
  expect(shown).toBeGreaterThan(0);
  expect(state(page).descriptions).toBeUndefined();

  await button.click();
  await localMapStill(page);
  await expect(button).toHaveAttribute("aria-pressed", "false");
  await expect(purposes.filter({ visible: true })).toHaveCount(0);
  expect(await card(page, payment).evaluate(element => (element as HTMLElement).offsetHeight), "the card gives the room back").toBeLessThan(height);
  expect(state(page).descriptions).toBe(false);
  await expect.poll(() => kept(page)).toBe(false);

  const context = await browser.newContext({ viewport: { width: 1440, height: 960 } });
  try {
    const recipient = await context.newPage();
    await recipient.goto(page.url());
    await card(recipient, payment).waitFor();
    await localMapStill(recipient);
    await expect(recipient.getByRole("button", { name: "Descriptions", exact: true })).toHaveAttribute("aria-pressed", "false");
    await expect(recipient.locator("#map-container .thing-about").filter({ visible: true })).toHaveCount(0);
    // Another control's own choice is stored, and the link's is still not taken for the recipient's.
    await setDisplay(recipient, "assets", false);
    await recipient.waitForTimeout(250);
    expect(await kept(recipient)).toBeUndefined();
  } finally {
    await context.close();
  }

  await button.click();
  await localMapStill(page);
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await expect(purposes.filter({ visible: true })).toHaveCount(shown);
  expect(await card(page, payment).evaluate(element => (element as HTMLElement).offsetHeight)).toBe(height);
  expect(state(page).descriptions).toBeUndefined();
  await expect.poll(() => kept(page)).toBeUndefined();
  await page.getByRole("button", { name: "3D", exact: true }).click();
  await expect(button, "the 3D map has no card to say a purpose on").toBeHidden();
});

test("a file with no purpose has no empty place for one", async ({ page }) => {
  const context = "PaymentService/Data/PaymentsContext.cs";
  await open(page, { held: [context] }, context, "/samples/estate");
  await expect(card(page, context).locator(".thing-about")).toHaveCount(0);
  const gap = await card(page, context).evaluate(element => element.querySelector(".symbol-row")!.getBoundingClientRect().top - element.querySelector(".node-title")!.getBoundingClientRect().bottom);
  expect(gap).toBeLessThan(12);
});

test("a symbol opened in the reader stands at its heading, an intentional scroll survives a pin, and Back and Forward return to it", async ({ page }) => {
  test.setTimeout(90_000);
  await open(page, { subject: pathfind }, pathfind);
  const body = page.locator("#detail-body");
  const inspect = async (symbol: string): Promise<void> => {
    const at = row(page, pathfind, symbol);
    await at.hover();
    await at.locator(".local-symbol-more").click();
    await page.getByRole("menuitem", { name: `Inspect ${symbol}`, exact: true }).click();
  };
  const atHeading = async (symbol: string): Promise<void> => {
    const entry = body.locator("[data-reader-symbol].is-inspected");
    const heading = entry.locator("a.reader-symbol-name");
    await expect(reader(page)).toHaveClass(/visible/u);
    await expect(entry).toHaveAttribute("aria-current", "true");
    await expect(heading).toHaveText(symbol);
    await expect(heading).toBeInViewport({ ratio: 1 });
    // A short document may reach its end before the entry can reach the visible top (directly below sticky `.reader-jumps`).
    await expect.poll(() => entry.evaluate(element => {
      const scroller = document.querySelector<HTMLElement>("#detail-body")!;
      const jumps = scroller.querySelector<HTMLElement>(".reader-jumps:not([hidden])");
      const visibleTop = jumps ? jumps.getBoundingClientRect().bottom : scroller.getBoundingClientRect().top;
      const top = Math.max(0, element.getBoundingClientRect().top - visibleTop + scroller.scrollTop);
      return Math.abs(scroller.scrollTop - Math.min(top, scroller.scrollHeight - scroller.clientHeight));
    }), `${symbol} stands below the section jumps`).toBeLessThan(2);
  };
  await inspect("reachability (function)");
  await atHeading("reachability (function)");
  await body.evaluate(element => { element.scrollTop = 200; });
  const scroll = await body.evaluate(element => element.scrollTop);
  expect(scroll).toBeGreaterThan(0);
  await reader(page).getByRole("button", { name: "Pin symbol", exact: true }).click();
  await expect(reader(page).getByRole("button", { name: "Unpin symbol", exact: true })).toBeVisible();
  await expect.poll(() => state(page).pins).toContain(rowAddress(pathfind, "reachability"));
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  expect(await body.evaluate(element => element.scrollTop)).toBe(scroll);
  const pins = state(page).pins;

  // Another symbol of the same file, chosen inside the reader, moves no pin.
  await body.locator('[data-reader-symbol="Walk (interface)"] a.reader-symbol-name').click();
  await atHeading("Walk (interface)");
  expect(state(page).pins).toEqual(pins);
  await page.keyboard.press("Escape");
  await expect(reader(page)).not.toHaveClass(/visible/u);
  await localMapStill(page);
  await inspect("walk (function)");
  await atHeading("walk (function)");
  expect(state(page).pins).toEqual(pins);
  await page.goBack();
  await expect(reader(page)).not.toHaveClass(/visible/u);
  await page.goForward();
  await atHeading("walk (function)");
});

test("restoring a full reader in 3D keeps its evidence out of the discovered neighborhood", async ({ page }) => {
  const selectedNodeId = "Portal/Services/GatewayClient.cs";
  await page.goto(`/samples/estate${url({ start: "room", subject: selectedNodeId, read: inDialog("PaymentService/PaymentService.cs") })}`);
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(reader(page)).not.toHaveClass(/visible/u);
  expect(state(page)).toMatchObject({ subject: selectedNodeId, pins: [] });
  expect(state(page).found ?? null).toBeNull();
  await page.reload();
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 25_000 });
  expect(state(page).found ?? null).toBeNull();
});

test("the Reader drawer keeps the zoom controls and the pins clear of it, in the bottom bar when wide and lifted above it when narrow", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const file = "packages/engine/src/live-docs/archetype.ts";
  await page.goto(url({ subject: file, read: file }));
  await page.locator("#detail-panel.visible").waitFor();
  await localMapStill(page);
  const boxes = () => page.evaluate(() => {
    const box = (selector: string) => { const { left, right, top, bottom } = document.querySelector(selector)!.getBoundingClientRect(); return { left, right, top, bottom }; };
    return { controls: box("#controls"), toolbar: box(".perspective-controls"), tray: box(".pin-tray-toggle"), reader: box("#detail-panel") };
  });
  const wide = await boxes();
  expect(Math.abs(wide.controls.bottom - wide.toolbar.bottom), "controls align on the bottom bar").toBeLessThanOrEqual(6);
  expect(wide.controls.right, "controls clear of toolbar").toBeLessThan(wide.toolbar.left - 8);
  expect(wide.toolbar.right, "toolbar clear of pin tray").toBeLessThan(wide.tray.left - 8);
  expect(wide.tray.right, "pin tray clear of reader").toBeLessThan(wide.reader.left - 4);
  await page.setViewportSize({ width: 1024, height: 900 });
  const narrow = await boxes();
  expect(narrow.controls.bottom, "controls lifted above toolbar when narrow").toBeLessThan(narrow.toolbar.top);
  expect(narrow.tray.bottom, "pin tray lifted above toolbar when narrow").toBeLessThan(narrow.toolbar.top);
});
