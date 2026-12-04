import { expect, test, type Page } from "@playwright/test";

import { compressSnapshot, decompressSnapshot, DEFAULT_SNAPSHOT, type UrlStateSnapshot } from "../../packages/explorer/src/client/persistence/compressed-url-state";
import { retainedKey } from "../../packages/explorer/src/client/views/retained-state";
import { describeFaults, overlapsAmong, textBoxes, truncations } from "./design-audit";
import { arriveAtReadingSize, askEveryCard, localMapSettled, panIntoView } from "./still-picture";

const ROOT = "tests/integration/programs/typescript/rosetta";
const SRC = `${ROOT}/src`;
const MAIN = `${SRC}/main.ts`;
const PROCESSOR = `${SRC}/processor.ts`;

test.use({ viewport: { width: 1600, height: 1000 } });

const current = (page: Page) => decompressSnapshot(new URL(page.url()).searchParams.get("s")!);
const sharedUrl = (state: Partial<UrlStateSnapshot>) => `/?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, ...state })}`;

async function openTray(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Show pins", exact: true }).click();
}

const state: Partial<UrlStateSnapshot> = {
  selectedNodeId: PROCESSOR,
  pinSet: { entries: [{ nodeId: MAIN, symbol: "*" }, { nodeId: PROCESSOR, symbol: "run" }] },
  openDirectories: new Set([ROOT, SRC]),
  retentionOrder: [
    retainedKey({ kind: "directory", directory: ROOT }),
    retainedKey({ kind: "pin", pin: { nodeId: MAIN, symbol: "*" } }),
    retainedKey({ kind: "directory", directory: SRC }),
    retainedKey({ kind: "pin", pin: { nodeId: PROCESSOR, symbol: "run" } })
  ]
};

test("the newest-first tray releases a parent independently, survives sharing, and clears to an unpinned root", async ({ page }) => {
  await page.goto(sharedUrl(state));
  await localMapSettled(page);
  await openTray(page);
  const keys = () => page.locator(".pin-tray-row").evaluateAll(rows => rows.map(row => (row as HTMLElement).dataset.retainedKey));
  expect(await keys()).toEqual([...state.retentionOrder!].reverse());
  const symbolRow = page.locator(".pin-tray-row").first();
  const identity = await symbolRow.evaluate(element => {
    element.setAttribute("data-identity-check", "kept");
    return element.getAttribute("data-retained-key");
  });
  await page.getByRole("button", { name: `Release directory ${ROOT}`, exact: true }).click();
  await localMapSettled(page);
  expect(current(page).openDirectories).toEqual(new Set([SRC]));
  expect(current(page).pinSet).toEqual(state.pinSet);
  await expect(page.locator('[data-identity-check="kept"]')).toHaveAttribute("data-retained-key", identity!);
  const remaining = await keys();
  await page.reload();
  await localMapSettled(page);
  await openTray(page);
  expect(await keys()).toEqual(remaining);
  await page.getByRole("button", { name: "Clear all pins", exact: true }).click();
  await localMapSettled(page);
  await expect(page.locator(".pin-tray-toggle")).toHaveText("0 pins");
  expect(current(page).openDirectories.size).toBe(0);
  expect(current(page).selectedNodeId).toBeNull();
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
  expect(current(page).pinSet).toEqual(state.pinSet);
  expect(current(page).openDirectories).toEqual(state.openDirectories);
});

test("directory bulk clearing preserves an outside pin and the inside file its reference still needs", async ({ page }) => {
  const directory = "packages/engine/src/live-docs";
  const inside = `${directory}/document.ts`;
  const outside = "packages/explorer/src/shared/staticBuilder.ts";
  // Every connected file a card (EVERY_CARD): staticBuilder.ts joins nineteen files, and with the inside pins cleared,
  // Pin That Many Use (the default since 2026-12-04) stands document.ts among live-docs' counted files, not as a card.
  await askEveryCard(page);
  await page.goto(sharedUrl({ selectedNodeId: outside,
    pinSet: { entries: [{ nodeId: inside, symbol: "*" }, { nodeId: outside, symbol: "*" }] },
    openDirectories: new Set([directory, `${directory}/adapters`])
  }));
  await localMapSettled(page);
  await openTray(page);
  await page.getByRole("button", { name: `Clear pins inside ${directory}`, exact: true }).click();
  await localMapSettled(page);
  expect(current(page).pinSet.entries).toEqual([{ nodeId: outside, symbol: "*" }]);
  expect(current(page).openDirectories.size).toBe(0);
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
  expect(current(page).selectedNodeId).toBe(MAIN);
  expect(current(page).pinSet.entries).toEqual([]);
  expect(current(page).openDirectories.size).toBe(0);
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
  expect(current(page).selectedNodeId).toBe(MAIN);
  expect(current(page).pinSet.entries).toEqual([]);
  await expect(neighbor.locator(".local-file-close")).toHaveCount(0);
  await expect(neighbor.locator("button[data-symbol-disclosure]").last()).toHaveText(/^(?:\+2\u00a0(?:connected|unconnected)|All\u00a0\+2)$/u);
});

test("releasing the last pinned symbol on a card leaves the file pinned whole, the subject in place; the tray releases it", async ({ page }) => {
  // A row's Pin is a control of reading size, and the pins are this case's subject, not the arrival: under a load the
  // press came after the arrival's rest, on a row already easing back to the look that draws no Pin (2026-11-22).
  await arriveAtReadingSize(page);
  await page.goto(sharedUrl({ ...state, openDirectories: new Set() }));
  await localMapSettled(page);
  await page.getByRole("button", { name: "Unpin run in processor.ts", exact: true }).click();
  await localMapSettled(page);
  // The owner's rule of 2026-10-15: a card leaves the picture only by its close or the tray, never by its rows
  expect(current(page).selectedNodeId).toBe(PROCESSOR);
  expect(current(page).pinSet.entries).toEqual([{ nodeId: MAIN, symbol: "*" }, { nodeId: PROCESSOR, symbol: "*" }]);
  await expect(page.locator(`.node-card[data-id="${PROCESSOR}"] .local-file-close`)).toHaveCount(1);
  await openTray(page);
  await page.getByRole("button", { name: `Release ${PROCESSOR}`, exact: true }).click();
  await localMapSettled(page);
  expect(current(page).pinSet.entries).toEqual([{ nodeId: MAIN, symbol: "*" }]);
  expect(current(page).selectedNodeId, "the subject released goes to the newest pinned file").toBe(MAIN);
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
  const button = disclosure.getByRole("button", { name: "Open ancestor Scan root", exact: true });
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
  expect(current(page).openDirectories.has(parent)).toBe(true);
  expect(current(page).pinSet).toEqual(state.pinSet);
  await expect(disclosure).toHaveCount(0);
});
