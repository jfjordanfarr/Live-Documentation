import { expect, test, type Page } from "@playwright/test";

import { describeFaults, overlapsAmong, textBoxes, truncations } from "./design-audit";
import { folderAddress, heldKey, type LinkAsk, linkCode, linkOf, rowAddress } from "./link-state";
import { rootNameOf } from "./shell-nav";
import { arriveAtReadingSize, askEveryCard, localMapSettled, localMapStill, panIntoView } from "./still-picture";

const ROOT = "tests/integration/programs/typescript/rosetta";
const SRC = `${ROOT}/src`;
const MAIN = `${SRC}/main.ts`;
const PROCESSOR = `${SRC}/processor.ts`;

test.use({ viewport: { width: 1600, height: 1000 } });

const current = (page: Page) => linkOf(page);
const sharedUrl = (state: LinkAsk) => `/?s=${linkCode({ ...state })}`;

async function openTray(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Show pins", exact: true }).click();
}

/** The held file and the held row, apart from the two opened folders. */
const PINS = [MAIN, rowAddress(PROCESSOR, "run")];
const state: LinkAsk = {
  subject: PROCESSOR,
  held: [folderAddress(ROOT), PINS[0], folderAddress(SRC), PINS[1]],
  orderStated: true
};

test("the newest-first tray releases a parent independently, survives sharing, and clears to an unpinned root", async ({ page }) => {
  await page.goto(sharedUrl(state));
  await localMapSettled(page);
  await openTray(page);
  const keys = () => page.locator(".pin-tray-row").evaluateAll(rows => rows.map(row => (row as HTMLElement).dataset.held));
  expect(await keys()).toEqual(state.held!.map(heldKey).reverse());
  const symbolRow = page.locator(".pin-tray-row").first();
  const identity = await symbolRow.evaluate(element => {
    element.setAttribute("data-identity-check", "kept");
    return element.getAttribute("data-held");
  });
  await page.getByRole("button", { name: `Release directory ${ROOT}`, exact: true }).click();
  await localMapSettled(page);
  expect(current(page).openFolders).toEqual([folderAddress(SRC)]);
  expect(current(page).pins).toEqual(PINS);
  await expect(page.locator('[data-identity-check="kept"]')).toHaveAttribute("data-held", identity!);
  const remaining = await keys();
  await page.reload();
  await localMapSettled(page);
  await openTray(page);
  expect(await keys()).toEqual(remaining);
  await page.getByRole("button", { name: "Clear all pins", exact: true }).click();
  await localMapSettled(page);
  await expect(page.locator(".pin-tray-toggle")).toHaveText("0 pins");
  expect(current(page).openFolders.length).toBe(0);
  expect(current(page).subject).toBeNull();
  // No wire between symbols is left; the unpinned scan root stands in Flow, the default since 2026-11-13, its own files'
  // pair lines drawn.
  await expect(page.locator("#map-connections .connection-path:not(.gathered)")).toHaveCount(0);
  const ends = await page.locator("#map-connections .connection-path.gathered").evaluateAll(paths => paths.flatMap(path => [(path as SVGElement).dataset.sourceId ?? "", (path as SVGElement).dataset.targetId ?? ""]));
  expect(ends.filter(id => id.includes("/")), "a line's end at a file not directly at the scan root").toEqual([]);
  const directories = await page.locator(".local-directory-closed").count();
  expect(directories).toBeGreaterThan(0);
  await expect(page.locator(".node-card .local-file-close")).toHaveCount(0);
  await page.reload();
  await localMapSettled(page);
  await expect(page.locator(".local-directory-closed")).toHaveCount(directories);
  await expect(page.locator(".pin-tray-toggle")).toHaveText("0 pins");
});

for (const gesture of ["tap", "pan", "wheel"]) {
  test(`after Fit and a ${gesture}, releasing pins from the tray keeps the chosen camera`, async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    const client = "packages/explorer/src/client";
    const held = [folderAddress(client), `${client}/palette.ts`, `${client}/dom.ts`];
    const url = sharedUrl({
      start: "cards", held, orderStated: true,
      display: { code: true, tests: false, assets: true, docs: true, unsupported: true }
    });
    const pose = async () => {
      await localMapStill(page);
      return page.locator("#map-viewport").evaluate(el => {
        const { a, e, f } = new DOMMatrix(getComputedStyle(el).transform);
        return { k: a, x: e, y: f };
      });
    };
    const fit = page.getByRole("button", { name: "Fit current scope", exact: true });
    await page.goto(url);
    await localMapStill(page);
    await fit.click();
    const start = await pose();
    await page.mouse.move(95, 227);
    if (gesture === "tap") await page.mouse.click(95, 227);
    if (gesture === "pan") {
      await page.mouse.down();
      await page.mouse.move(230, 291, { steps: 8 });
      await page.mouse.up();
    }
    if (gesture === "wheel") await page.mouse.wheel(0, -195);
    const hand = await pose();
    if (gesture === "pan") expect(hand.x).toBeGreaterThan(start.x + 80);
    if (gesture === "wheel") expect(hand.k).toBeGreaterThan(start.k);
    await openTray(page);
    const release = (file: string) => page.getByRole("button", { name: `Release ${file}`, exact: true }).click();
    /** What Fit would show of the picture that stands. */
    const expectWhole = async (shown: Awaited<ReturnType<typeof pose>>): Promise<void> => {
      await fit.click();
      const whole = await pose();
      expect(shown.k).toBeCloseTo(whole.k, 4);
      expect(Math.abs(shown.x - whole.x)).toBeLessThan(1);
      expect(Math.abs(shown.y - whole.y)).toBeLessThan(1);
    };
    await release(held[2]);
    const one = await pose();
    // A tap is no camera gesture, so the picture that stood whole stands whole again; a pan or a wheel took the camera.
    if (gesture === "tap") await expectWhole(one);
    // The farthest zoom follows the picture, so a camera at it comes a little nearer as the picture grows smaller.
    else {
      expect(one.k).toBeGreaterThan(hand.k - 1e-4);
      expect(one.k / hand.k).toBeLessThan(1.1);
    }
    // The last pin gives its place back to the folder, which this page has not shown yet: it is shown whole.
    await release(held[1]);
    expect(current(page).openFolders).toEqual([folderAddress(client)]);
    const folder = await pose();
    expect(folder.k).toBeGreaterThan(start.k * 1.5);
    await expectWhole(folder);
  });
}

test("Escape closes the open tray, after the search field and a menu have taken theirs", async ({ page }) => {
  // The first-visit review of 2026-11-12, finding 15: Escape did not close the open pin tray.
  await page.goto(sharedUrl(state));
  await localMapSettled(page);
  const toggle = page.locator(".pin-tray-toggle"), panel = page.locator("#pin-tray-panel");
  // From the toggle that opened it: the tray closes and the toggle keeps the focus.
  await openTray(page);
  await expect(panel).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(toggle).toBeFocused();
  // From inside the tray: the focus returns to the toggle rather than to nothing.
  await openTray(page);
  await page.getByRole("button", { name: "Clear all pins", exact: true }).focus();
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await expect(toggle).toBeFocused();
  // The search field above the map takes the first Escape; the tray the next, the pins untouched by either.
  await openTray(page);
  await page.locator("#search-subject").focus();
  await page.keyboard.press("Escape");
  await expect(page.locator("#search-subject")).not.toBeFocused();
  await expect(panel).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  // A card's menu, opened while the tray stands open, takes the first Escape; the tray the next. (The reader and the tray
  // never stand open together: each closes the other.)
  await openTray(page);
  await page.locator(`.node-card[data-id="${PROCESSOR}"] .local-file-more`).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menuitem", { name: "Inspect processor.ts", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menuitem", { name: "Inspect processor.ts", exact: true })).toBeHidden();
  await expect(panel).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  expect(current(page).pins).toEqual(PINS);
  expect(current(page).openFolders).toEqual([folderAddress(ROOT), folderAddress(SRC)]);
});

test("directory bulk clearing preserves an outside pin and the inside file its reference still needs", async ({ page }) => {
  const directory = "packages/engine/src/live-docs";
  const inside = `${directory}/graph.ts`;
  const outside = "packages/explorer/src/shared/staticBuilder.ts";
  // Every connected file a card (EVERY_CARD): staticBuilder.ts joins many files, and with the inside pins cleared,
  // Pin That Many Use (the default since 2026-12-04) stands graph.ts among live-docs' counted files, not as a card.
  await askEveryCard(page);
  await page.goto(sharedUrl({ subject: outside, held: [inside, outside, folderAddress(directory), folderAddress(`${directory}/adapters`)]
  }));
  await localMapSettled(page);
  await openTray(page);
  await page.getByRole("button", { name: `Clear pins inside ${directory}`, exact: true }).click();
  await localMapSettled(page);
  expect(current(page).pins).toEqual([outside]);
  expect(current(page).openFolders.length).toBe(0);
  await expect(page.locator(`.node-card[data-id="${inside}"]`)).toHaveCount(1);
  await expect(page.locator(`.node-card[data-id="${inside}"] .local-file-close`)).toHaveCount(0);
  expect(await page.locator(`.connection-path[data-source-id="${outside}"][data-target-id="${inside}"]`).count()).toBeGreaterThan(0);
  await expect(page.locator(".pin-tray-row")).toHaveCount(1);
});

test("releasing a directory preserves the direct-file neighborhood that was already being inspected", async ({ page }) => {
  await page.goto(`/?view=local&node=${MAIN}`);
  await localMapSettled(page);
  await panIntoView(page, page.getByRole("button", { name: `Open ${SRC}`, exact: true }));
  await page.getByRole("button", { name: `Open ${SRC}`, exact: true }).click();
  await localMapSettled(page);
  await openTray(page);
  await page.getByRole("button", { name: `Release directory ${SRC}`, exact: true }).click();
  await localMapSettled(page);
  expect(current(page).subject).toBe(MAIN);
  // Opening the folder pinned the file arrived at, so that the folder stands beside its answer and not in its place.
  expect(current(page).pins).toEqual([MAIN]);
  expect(current(page).openFolders.length).toBe(0);
  await expect(page.locator(`.node-card[data-id="${MAIN}"]`)).toHaveCount(1);
  expect(await page.locator(".connection-path[data-source-id]").count()).toBeGreaterThan(0);
});

test("closing a neighbor's symbol disclosure preserves the direct-file inspection", async ({ page }) => {
  // A card's Close is drawn in the reading look only; the default arrival ends in the connections look, where it is in
  // the card's menu. The disclosure is the subject here, so the picture stays at reading size.
  await arriveAtReadingSize(page);
  await page.goto(`/?view=local&node=${MAIN}`);
  await localMapSettled(page);
  const neighbor = page.locator(`.node-card[data-id="${SRC}/models.ts"]`);
  await expect(neighbor.locator(".local-file-close")).toHaveCount(0);
  await panIntoView(page, neighbor);
  // models.ts offers four symbols; two are wired to main.ts and shown, two are folded. The reveal counts public
  // symbols only since 2026-10-16; it had read "+3" while it counted the Internals row too.
  await neighbor.locator('button[data-symbol-disclosure][data-disclosure-target="all"], button[data-symbol-disclosure][data-disclosure-target="connected"]').last().click();
  await localMapSettled(page);
  await neighbor.getByRole("button", { name: "Close models.ts", exact: true }).click();
  await localMapSettled(page);
  expect(current(page).subject).toBe(MAIN);
  expect(current(page).pins).toEqual([]);
  await expect(neighbor.locator(".local-file-close")).toHaveCount(0);
  await expect(neighbor.locator("button[data-symbol-disclosure]").last()).toHaveText(/^(?:\+2\u00a0(?:connected|unconnected)|All\u00a0\+2)$/u);
});

test("releasing the last pinned symbol on a card leaves the file pinned whole, the subject in place; the tray releases it", async ({ page }) => {
  // A row's Pin is a control of reading size, and the pins are this case's subject, not the arrival: under a load the
  // press came after the arrival's rest, on a row already easing back to the look that draws no Pin (2026-11-22).
  await arriveAtReadingSize(page);
  await page.goto(sharedUrl({ ...state, held: PINS }));
  await localMapSettled(page);
  await page.getByRole("button", { name: "Pin run in processor.ts", exact: true }).click();
  await localMapSettled(page);
  // The owner's rule of 2026-10-15: a card leaves the picture only by its close or the tray, never by its rows
  expect(current(page).subject).toBe(PROCESSOR);
  expect(current(page).pins).toEqual([MAIN, PROCESSOR]);
  await expect(page.locator(`.node-card[data-id="${PROCESSOR}"] .local-file-close`)).toHaveCount(1);
  await openTray(page);
  await page.getByRole("button", { name: `Release ${PROCESSOR}`, exact: true }).click();
  await localMapSettled(page);
  expect(current(page).pins).toEqual([MAIN]);
  expect(current(page).subject, "the subject released goes to the newest pinned file").toBe(MAIN);
});

test("ancestor disclosure stays readable after zooming and opens an ancestor without changing file pins", async ({ page }) => {
  // Its subject is the disclosure three presses out from reading size, not the arrival, whose pull-back (the default
  // since 2026-11-22) was still easing under the case's presses and moved the button it went to press.
  await arriveAtReadingSize(page);
  await page.goto(sharedUrl(state));
  await localMapSettled(page);
  await openTray(page);
  for (let i = 0; i < 3; i++) await page.getByRole("button", { name: "Zoom Out", exact: true }).click();
  await page.getByRole("button", { name: `Show directory ${SRC}`, exact: true }).click();
  await page.getByRole("button", { name: `Ancestors of ${SRC}`, exact: true }).click();
  const disclosure = page.getByRole("dialog", { name: `Ancestors of ${SRC}`, exact: true });
  await expect(disclosure).toBeVisible();
  const button = disclosure.getByRole("button", { name: `Open ancestor ${await rootNameOf(page)}`, exact: true });
  expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(30);
  expect(await button.evaluate(element => getComputedStyle(element).fontSize)).toBe(
    await page.locator(".pin-tray-toggle").evaluate(element => getComputedStyle(element).fontSize)
  );
  const labels = [".directory-ancestor", ".directory-ancestry strong", ".pin-tray-name", ".pin-tray-context", ".pin-tray-header strong", ".pin-tray-header button"];
  const boxes = await textBoxes(page, labels);
  const overlaps = overlapsAmong(boxes);
  const cut = await truncations(page, labels);
  expect(overlaps.length + cut.length, describeFaults(overlaps, cut)).toBe(0);
  const parent = "tests/integration/programs/typescript";
  await disclosure.getByRole("button", { name: `Open ancestor ${parent}`, exact: true }).click();
  await localMapSettled(page);
  expect(current(page).openFolders.includes(folderAddress(parent))).toBe(true);
  expect(current(page).pins).toEqual(PINS);
  await expect(disclosure).toHaveCount(0);
});
