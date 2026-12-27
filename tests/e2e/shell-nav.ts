/**
 * How browser tests move about the page's one frame and reach what it keeps one press away: the places in the top
 * bar's breadcrumb, the Knowledge Center behind its counts, the key (appearance, what is shown, the legend), the
 * Tuning sheet and the scan's own actions. Every selector of the frame is written here once, so that a change to
 * the frame changes this file and the tests that call it stay as they are.
 */
import { expect, type Locator, type Page } from "@playwright/test";

import { rootDisplayName, type RootNameBundle } from "../../packages/explorer/src/client/root-name";

// ─── The places ────────────────────────────────────────────────────

/** One of the three places a page shows: the Knowledge Center, the World Map's board, or the Local Map (cards or room). */
export type Place = "sources" | "world" | "map";

/** The breadcrumb's crumbs, outermost first: the World Map, the scanned folder, each folder down, and the subject. */
export const frameCrumbs = (page: Page): Locator => page.locator("#frame-crumbs .frame-crumb");

/** The crumb of the place shown. */
export const currentCrumb = (page: Page): Locator => page.locator('#frame-crumbs .frame-crumb[aria-current="location"]');

/** Each crumb's name as a person or a screen reader meets it, outermost first. */
export function crumbNames(page: Page): Promise<string[]> {
  return frameCrumbs(page).evaluateAll(buttons => buttons.map(button => button.getAttribute("aria-label") ?? button.textContent ?? ""));
}

/**
 * The path of the file or folder the Local Map is about, as its crumb carries it for copying: the scanned folder
 * itself is the empty path. Nothing on the board or in the Knowledge Center, whose crumbs name no path.
 */
export function subjectPath(page: Page): Promise<string | null> {
  return currentCrumb(page).evaluate(crumb => (crumb as HTMLElement).dataset.copyFile ?? (crumb as HTMLElement).dataset.copyDirectory ?? null);
}

/** Waits until the Local Map is about this file or folder. */
export async function expectSubject(page: Page, path: string, message?: string): Promise<void> {
  await expect.poll(() => subjectPath(page), message ? { message } : undefined).toBe(path);
}

/** The place shown now, or nothing while the page has drawn none yet. An open Knowledge Center is the place, whatever stands under it. */
export function activePlace(page: Page): Promise<Place | null> {
  return page.evaluate(() => {
    if (document.getElementById("knowledge-center-btn")?.getAttribute("aria-expanded") === "true") return "sources";
    if (document.querySelector("#view-world.active")) return "world";
    return document.querySelector("#view-map.active, #view-graph.active") ? "map" : null;
  });
}

/** Waits until this place is the one shown. */
export async function expectPlace(page: Page, place: Place, message?: string): Promise<void> {
  await expect.poll(() => activePlace(page), message ? { message } : undefined).toBe(place);
}

/** The button that opens and closes the Knowledge Center, and carries the scan's counts. */
export const knowledgeCenterButton = (page: Page): Locator => page.locator("#knowledge-center-btn");

/** The Knowledge Center itself, over the map. */
export const knowledgeCenter = (page: Page): Locator => page.locator("#view-sources");

/** The scan's counts, always in sight on the Knowledge Center's button. */
export const statsLine = (page: Page): Locator => page.locator("#stats-line");

/** Opens the Knowledge Center; nothing when it stands open. */
export async function openKnowledgeCenter(page: Page): Promise<void> {
  const button = knowledgeCenterButton(page);
  if (await button.getAttribute("aria-expanded") !== "true") await button.click();
  await expect(button).toHaveAttribute("aria-expanded", "true");
}

/** Closes the Knowledge Center back to the map under it; nothing when it stands closed. */
export async function closeKnowledgeCenter(page: Page): Promise<void> {
  const button = knowledgeCenterButton(page);
  if (await button.getAttribute("aria-expanded") === "true") await button.click();
  await expect(button).toHaveAttribute("aria-expanded", "false");
}

/** Goes out to the World Map by the outermost crumb, all the way: until one is there, what one left is still drawn. */
export async function goToWorldMap(page: Page): Promise<void> {
  if (await activePlace(page) !== "world") await page.locator("#frame-crumbs").getByRole("button", { name: "World Map", exact: true }).click();
  await expectPlace(page, "world");
  await expect(page.locator("#views[data-passage]")).toHaveCount(0);
}

/** Opens the pages from here on as a scan without a board gives them: the plan then stands alone, with nowhere to step back to. */
export async function takeBoardAway(page: Page): Promise<void> {
  await page.route("**/explorer-data.json", async route => {
    const response = await route.fetch(), data = await response.json() as Record<string, unknown>;
    delete data.board;
    await route.fulfill({ response, json: data });
  });
}

/**
 * Goes into a building of the board as a person does: holds it, then presses its way in. With no name, the first
 * building that has a way in.
 */
export async function enterBuilding(page: Page, building?: string): Promise<void> {
  await page.waitForFunction(() => window.__worldMap?.ready === true);
  const names = building === undefined ? await page.evaluate(() => window.__worldMap!.pieces()) : [building];
  for (const name of names) {
    await page.evaluate(piece => window.__worldMap!.pin("piece", piece), name);
    const wayIn = page.locator("#view-world .world-evidence").locator(`a[data-open=${JSON.stringify(name)}]`);
    if (building === undefined && await wayIn.count() === 0) continue;
    await wayIn.click();
    await expectPlace(page, "map");
    return;
  }
  throw new Error("No building of this board has a way in.");
}

/**
 * Comes to the Local Map from wherever the page stands: closes the Knowledge Center and, when the board is what
 * stands under it, goes into a building. A test that must come back to the map exactly as it left it goes Back.
 */
export async function goToLocalMap(page: Page, building?: string): Promise<void> {
  await closeKnowledgeCenter(page);
  if (await activePlace(page) === "world") await enterBuilding(page, building);
  await expectPlace(page, "map");
}

/** Goes to a place by its name, for a test that visits each in turn. */
export async function goToPlace(page: Page, place: Place, building?: string): Promise<void> {
  if (place === "sources") await openKnowledgeCenter(page);
  else if (place === "world") await goToWorldMap(page);
  else await goToLocalMap(page, building);
}

/**
 * Puts the pointer on the top bar's own edge, where it is over nothing of the map and on no control. A test parks it
 * here so that no card, wire or sphere is under it while the picture is read; with `steps`, the pointer travels there
 * as a hand does, leaving whatever it was on.
 */
export async function parkPointer(page: Page, steps = 1): Promise<void> {
  const bar = await page.locator("#frame-crumbs").boundingBox();
  expect(bar, "the top bar is drawn").not.toBeNull();
  await page.mouse.move(bar!.x + 2, bar!.y + 2, { steps });
}

/**
 * Puts the keyboard on the top bar's last control and hands it back, so that the next Tab leaves the bar for what
 * follows it. A test of that order starts here: what stands in the bar before its end depends on the place shown and
 * on how the page is served (a hosted page offers its blank copy there).
 */
export async function focusEndOfTopBar(page: Page): Promise<Locator> {
  const last = page.locator("#frame-header :is(a[href], button:not([disabled]), input:not([disabled])):visible").last();
  await last.focus();
  await expect(last).toBeFocused();
  return last;
}

// ─── The key and the Tuning sheet ──────────────────────────────────

/** The key: appearance, the file kinds shown, and the legend. On the board and in the Knowledge Center it holds appearance alone. */
export const keyPanel = (page: Page): Locator => page.locator("#frame-key");

/** The Tuning sheet. */
export const tuningSheet = (page: Page): Locator => page.locator("#frame-sheet");

async function setOpen(page: Page, panel: Locator, open: boolean): Promise<Locator> {
  if (await panel.isVisible() !== open) {
    const id = await panel.getAttribute("id");
    // Target the active view's own trigger so a departing World Map dock mid-transition never steals the click.
    const place = id === "frame-key" ? await activePlace(page) : null;
    const trigger = place === "map"
      ? page.locator('.perspective-controls button[aria-controls="frame-key"]')
      : place === "world"
        ? page.locator('#view-world.active .world-tools button[aria-controls="frame-key"], #frame-appearance-btn').locator("visible=true").first()
        : page.locator(`button[aria-controls="${id}"]:visible`).first();
    await trigger.click();
  }
  if (open) await expect(panel).toBeVisible();
  else await expect(panel).toBeHidden();
  return panel;
}

/** Opens the key and hands it back; nothing when it stands open. Opening it closes the Tuning sheet, which stands in the same place. */
export const openKey = (page: Page): Promise<Locator> => setOpen(page, keyPanel(page), true);

/** Closes the key; nothing when it stands closed. */
export async function closeKey(page: Page): Promise<void> {
  await setOpen(page, keyPanel(page), false);
}

/** Opens the Tuning sheet and hands it back; nothing when it stands open. Opening it closes the key. */
export const openTuning = (page: Page): Promise<Locator> => setOpen(page, tuningSheet(page), true);

/** Closes the Tuning sheet; nothing when it stands closed. */
export async function closeTuning(page: Page): Promise<void> {
  await setOpen(page, tuningSheet(page), false);
}

/** Opens the Tuning sheet and one of its groups by the group's heading, and hands the group back. */
export async function openTuningGroup(page: Page, heading: string | RegExp): Promise<Locator> {
  const sheet = await openTuning(page);
  const group = sheet.locator("details").filter({ has: page.locator(":scope > summary", { hasText: heading }) }).first();
  if (await group.getAttribute("open") === null) await group.locator(":scope > summary").click();
  await expect(group).toHaveAttribute("open", "");
  return group;
}

/** A kind of file the key can show or hide. */
export type FileKind = "code" | "tests" | "assets" | "docs" | "unsupported";

/** One of the key's switches for a kind of file. Its state can be read at any time; the key must stand open for a press to reach it. */
export const displaySwitch = (page: Page, kind: FileKind): Locator => page.locator(`#filter-toggle-${kind}`);

/**
 * Does something in the open key and hands back what it gives: a reading of the legend, a press on a switch, a choice
 * of palette. The key is closed again afterwards unless it stood open before, so that it does not lie over the map
 * for whatever the test does next.
 */
export async function inKey<T>(page: Page, act: (panel: Locator) => Promise<T>): Promise<T> {
  const stoodOpen = await keyPanel(page).isVisible();
  const result = await act(await openKey(page));
  if (!stoodOpen) await closeKey(page);
  return result;
}

/** The same for the Tuning sheet. */
export async function inTuning<T>(page: Page, act: (sheet: Locator) => Promise<T>): Promise<T> {
  const stoodOpen = await tuningSheet(page).isVisible();
  const result = await act(await openTuning(page));
  if (!stoodOpen) await closeTuning(page);
  return result;
}

/** Holds that something the key holds is drawn once the key stands open: a row of the legend, a switch. */
export async function expectShownInKey(page: Page, target: Locator, message?: string): Promise<void> {
  await inKey(page, () => expect(target, message).toBeVisible());
}

/** Holds that something the key holds is not drawn even with the key open. */
export async function expectHiddenInKey(page: Page, target: Locator, message?: string): Promise<void> {
  await inKey(page, () => expect(target, message).toBeHidden());
}

/** Shows or hides a kind of file by its switch in the key. */
export async function setDisplay(page: Page, kind: FileKind, shown: boolean): Promise<void> {
  await inKey(page, () => displaySwitch(page, kind).setChecked(shown));
}

/** Chooses a palette in the key's Appearance, which every place offers. */
export async function choosePalette(page: Page, palette: string): Promise<void> {
  await inKey(page, panel => panel.locator("#tuning-palette").selectOption(palette).then(() => undefined));
}

/**
 * A control of the Tuning sheet, made ready for a press: the sheet is opened, and every group the control sits in.
 * The sheet stays open; a test that goes on to press the map closes it.
 */
export async function tuningControl(page: Page, selector: string): Promise<Locator> {
  const control = (await openTuning(page)).locator(selector);
  await control.evaluate((element) => {
    for (let group = element.closest("details"); group; group = group.parentElement?.closest("details") ?? null) group.open = true;
  });
  return control;
}

// ─── The scan's own actions and name ───────────────────────────────

/** Where the scan's own actions stand, at the top right: Save Copy and Scan on a scanned page, the blank copy on a hosted one. */
export const scanActions = (page: Page): Locator => page.locator("#scan-actions-slot");

/**
 * One of the scan's actions by its id, made ready for a press. Looks across `#frame-actions` (both `#scan-actions-slot`
 * and the header `More` overflow menu `#frame-more-menu`), opening the enclosing menu when folded.
 */
export async function scanAction(page: Page, selector: string): Promise<Locator> {
  const actions = page.locator("#frame-actions");
  const action = actions.locator(selector);
  if (await action.count() > 0 && !(await action.isVisible())) {
    const inMore = await page.locator(`#frame-more-menu ${selector}`).count() > 0;
    if (inMore) {
      const moreBtn = page.locator("#frame-more-btn");
      if (await moreBtn.getAttribute("aria-expanded") !== "true") await moreBtn.click();
    } else {
      await scanActions(page).locator("button[aria-expanded]:not(#scanner-save-copy-btn)").first().click();
    }
  }
  return action;
}

/**
 * The name a built site shows for its scanned folder, read from the site's own data by the rule the page reads it
 * with. `base` is the site's path, such as `/` or `/samples/estate/`; left out, it is the site the page stands on.
 */
export async function rootNameOf(page: Page, base = new URL(page.url()).pathname.replace(/[^/]*$/u, "")): Promise<string> {
  const response = await page.request.get(`${base}explorer-data.json`);
  expect(response.ok(), `${base}explorer-data.json is reachable`).toBe(true);
  return rootDisplayName(await response.json() as RootNameBundle);
}
