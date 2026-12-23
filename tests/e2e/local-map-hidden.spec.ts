import { expect, test, type Page } from "@playwright/test";

import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import { engineActivity, observeGraph, renderedNodes } from "./force-graph-observation";
import { linkAt, linkOf } from "./link-state";
import { displaySwitch, goToWorldMap, inKey } from "./shell-nav";
import { localMapSettled } from "./still-picture";

/**
 * The Local Map's work stays with the view (the owner's choice, 2026-10-16).
 * The continuing search runs only while the map is the view shown and the page
 * visible; a render asked for while another view is shown is owed, and runs
 * when the map is shown again; a return to an unchanged picture draws nothing
 * and lets the search go on from where it paused. Before, the search went on
 * behind Knowledge Sources and was begun anew on return, and the return drew
 * the unchanged picture again (measured 2026-10-16: 240 ms, and the search from
 * seed one).
 *
 * Since the single frame (2026-12-16) the Knowledge Center stands over the map and puts nothing away, and the way
 * back from the board is Back, which draws the place again as history does. The other view a person leaves an
 * unchanged 2D map for and returns to is the 3D room, by the strip; the board is the other view of the 3D case.
 */

test.use({ viewport: { width: 1600, height: 1000 } });

/** `tried` counts every trial of the search, its seeds, its boundary joins and its cycles' orders: a pause must stop them all (2026-11-18; before, the seeds alone). */
interface Reading { status: string; tried: number; next: number; marked: number; cards: number }

/**
 * The estate sample's folders with every connection drawn: the picture a search arranges, a held file's being arranged by
 * what is held (2026-12-22), and one whose search does not grow with this repository.
 */
const FOLDERS = ["Contracts/", "Gateway/", "Gateway/Controllers/", "Gateway/Wcf/", "Hub/", "PaymentService/", "PaymentService/Data/", "Portal/Services/", "Portal/Controllers/", "Portal/Models/", "Portal/Pages/"];
/** Seeds enough that the search is still running a second after it began, and the time the whole of it is given. */
const STARTS = 160;
const SEARCH_WAIT = 20_000;

/** Opens the folders with a long search, so that a view is switched while it runs. */
async function open(page: Page): Promise<void> {
  await page.addInitScript(({ key, value }) => { window.localStorage.setItem(key, value); }, { key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { orderStarts: 0, searchStarts: STARTS, searchPatience: STARTS, moveMs: 0 } } }) });
  await page.goto(linkAt("/samples/estate/", { held: FOLDERS, connections: true }));
  await page.waitForSelector("#map-container .branch-mode", { timeout: 20_000 });
  await page.waitForSelector("#map-connections .connection-path:not(.bundle-run)", { state: "attached", timeout: 15_000 });
}

const read = (page: Page): Promise<Reading> => page.evaluate(() => {
  const root = document.querySelector<HTMLElement>("#map-container .local-placed")!;
  const cards = [...document.querySelectorAll<HTMLElement>("#map-container .node-card")];
  return { status: root.dataset.searchStatus ?? "", tried: Number(root.dataset.searchTried || 0) + Number(root.dataset.searchAlignmentTried || 0) + Number(root.dataset.searchCycleTried || 0), next: Number(root.dataset.searchNext), marked: cards.filter(card => card.dataset.mark === "kept").length, cards: cards.length };
});

/** Marks every card, so that a card drawn anew is told from one kept. */
const mark = (page: Page): Promise<void> => page.evaluate(() => { document.querySelectorAll<HTMLElement>("#map-container .node-card").forEach(card => { card.dataset.mark = "kept"; }); });

/** Shows the 3D room in the 2D map's place. */
async function showRoom(page: Page): Promise<void> {
  await page.getByRole("button", { name: "3D", exact: true }).click();
  await expect(page.locator("#view-graph")).toHaveClass(/active/);
  await expect(page.locator("#view-map")).not.toHaveClass(/active/);
}

/** Shows the 2D map again. */
async function showCards(page: Page): Promise<void> {
  await page.getByRole("button", { name: "2D", exact: true }).click();
  await expect(page.locator("#view-map")).toHaveClass(/active/);
}

test("the search pauses while another view is shown, and a return to the unchanged picture keeps it and resumes the search", async ({ page }) => {
  await open(page);
  // Midway: the search's first trials are joins of the first picture, so the view is switched once an eighth of the
  // seeds are tried, where a search begun anew from its first seed would be told apart.
  await expect.poll(() => read(page).then(reading => reading.next), { message: "the search tries its seeds", timeout: 10_000 }).toBeGreaterThan(STARTS / 8);
  const started = await read(page);
  expect(started.status, "the search is still running when the view is switched").toBe("running");
  await mark(page);
  await showRoom(page);
  const away = await read(page);
  await page.waitForTimeout(800);
  const later = await read(page);
  expect(later.tried, "no start is tried while the map is not shown").toBe(away.tried);
  expect(later.status).toBe("running");

  await showCards(page);
  const back = await read(page);
  expect(back.marked, "the picture is the one that stood before: every card kept its element").toBe(back.cards);
  expect(back.next, "the search goes on from the seed after the last tried, not from the first").toBeGreaterThanOrEqual(away.next);
  await localMapSettled(page, SEARCH_WAIT);
  const done = await read(page);
  expect(done.tried, "the search tried more starts after the return").toBeGreaterThan(later.tried);
  expect(done.marked, "the search's adoptions move the cards without drawing them anew").toBe(done.cards);
});

test("a change made while another view is shown is drawn when the map is shown again", async ({ page }) => {
  await open(page);
  await mark(page);
  await showRoom(page);
  // The tests filter is a picture input: the map is told, and owes the render until it is shown.
  await inKey(page, () => displaySwitch(page, "tests").click());
  await page.waitForTimeout(300);
  expect((await read(page)).marked, "nothing is drawn while the map is hidden").toBeGreaterThan(0);
  await showCards(page);
  const back = await read(page);
  expect(back.marked, "the owed render drew the cards anew").toBe(0);
  expect(back.cards).toBeGreaterThan(0);
});

test("the search pauses while the page is hidden and resumes when it is visible again", async ({ page }) => {
  await open(page);
  expect((await read(page)).status).toBe("running");
  const setVisibility = (state: "hidden" | "visible"): Promise<void> => page.evaluate(value => {
    Object.defineProperty(document, "visibilityState", { value, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  }, state);
  await setVisibility("hidden");
  await page.waitForTimeout(100);
  const hidden = await read(page);
  await page.waitForTimeout(600);
  const stillHidden = await read(page);
  expect(stillHidden.tried, "no start is tried while the page is hidden").toBe(hidden.tried);
  await setVisibility("visible");
  const tried = (): Promise<number> => read(page).then(reading => reading.tried);
  await expect.poll(tried, { message: "the search went on once the page was visible", timeout: 15_000 }).toBeGreaterThan(hidden.tried);
});

test("pinning from the reader on the board keeps the hidden 3D paused, and the pin appears when the map returns", async ({ page }) => {
  const subject = "Portal/Services/GatewayClient.cs";
  await observeGraph(page);
  await page.goto(`/samples/estate/?view=local&mode=3d&node=${encodeURIComponent(subject)}`);
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 25_000 });
  const nodeIds = (await renderedNodes(page)).map(node => node.id).sort();
  const focus = page.locator(".force-graph-focus");
  await expect(focus).toHaveAttribute("data-node-id", subject);
  await focus.focus();
  await page.getByRole("button", { name: "More actions for GatewayClient.cs", exact: true }).click();
  await page.getByRole("menuitem", { name: "Inspect GatewayClient.cs", exact: true }).click();
  await expect(page.locator("#detail-panel.visible")).toContainText(subject);
  await goToWorldMap(page);
  await expect(page.locator("#detail-panel.visible"), "the reader stays open over the board").toContainText(subject);
  expect(linkOf(page)).toMatchObject({ place: "world", picture: "room", pins: [] });

  // Let a frame already queued when the view changed finish, then establish a paused baseline.
  await page.evaluate(async () => { await new Promise(requestAnimationFrame); await new Promise(requestAnimationFrame); });
  const paused = await engineActivity(page);
  expect(paused.frames, "the observation saw the real graph render before it was hidden").toBeGreaterThan(0);
  await page.waitForTimeout(250);
  expect((await engineActivity(page)).frames, "the hidden renderer is already paused").toBe(paused.frames);

  await page.locator("#detail-panel").getByRole("button", { name: "Pin file", exact: true }).click();
  const pins = [subject];
  expect(linkOf(page)).toMatchObject({ place: "world", picture: "room", subject, pins });
  await page.evaluate(async () => { await new Promise(requestAnimationFrame); await new Promise(requestAnimationFrame); });
  const afterPin = await engineActivity(page);
  await page.waitForTimeout(400);
  expect((await engineActivity(page)).frames, "reader retention must not resume hidden WebGL rendering").toBe(afterPin.frames);
  expect(afterPin.frames, "the hidden picture needs no render for the pin").toBe(paused.frames);

  // The way from the board to the map with what is held: the reader's own Centre on the file it shows. (Back would
  // return to the entry before the pin, and the pin tray stands on the Local Map alone.)
  await page.locator("#detail-panel").getByRole("button", { name: "Centre on GatewayClient.cs", exact: true }).click();
  await expect(page.locator("#view-graph")).toHaveClass(/active/);
  await expect.poll(async () => (await engineActivity(page)).frames).toBeGreaterThan(afterPin.frames);
  expect(linkOf(page)).toMatchObject({ place: "map", picture: "room", subject, pins });
  await expect(page.locator(".pin-tray-toggle")).toHaveText("1 pin");
  await expect.poll(async () => (await renderedNodes(page)).find(node => node.id === subject)?.opacity ?? 0).toBeGreaterThan(.7);
  // The pinned subject's picture is its own two hops; the frontier's spheres are present and dimmed (.3), the rest full (2026-10-31).
  await expect.poll(async () => (await renderedNodes(page)).filter(node => node.opacity < .35).length,
    "returning draws the pin's attention while other native nodes remain present").toBeGreaterThan(0);
  expect((await renderedNodes(page)).map(node => node.id).sort()).toEqual(nodeIds);
});
