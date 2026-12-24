/**
 * Which acts Back takes back, recorded from the page before the held list and link format 4 replace what the address
 * holds (2026-12-16), so that both land without changing it. A move to another place is a step of the browser's
 * history; a change within a place rewrites the step it is made in; and an act that releases much in one press is a
 * step of its own. Each act is its own case, on the estate sample, which does not grow with this repository: the case
 * counts the browser's history entries before and after the act, and for a step goes Back and reads the address.
 * The last two cases hold the owner's defect of 2026-11-18: after Clear all pins, Back restores what was held, the
 * names standing open and the shells popped.
 *
 * Not recorded here: choosing one reference among several, and popping a shell by a press on the canvas.
 */
import { expect, test, type Page } from "@playwright/test";

import { folderAddress, type LinkAsk, linkCode, linkOf, type LinkRead, rowAddress } from "./link-state";
import { choose } from "./search-bar";
import { closeKnowledgeCenter, goToWorldMap, openKnowledgeCenter, setDisplay } from "./shell-nav";
import { localMapSettled, panIntoView } from "./still-picture";

const ESTATE = "/samples/estate/";
const FOLDER = "PaymentService";
const INNER = "Contracts";
const SERVICE = "PaymentService/PaymentService.cs";
const CONFIG = "PaymentService/App.config";
const GATEWAY = "Portal/Services/GatewayClient.cs";

test.use({ viewport: { width: 1440, height: 900 } });

/** The cards, about the service, with it held and its folder open: a closed folder inside, other cards beside. */
const CARDS: LinkAsk = { start: "cards", subject: SERVICE, held: [SERVICE, folderAddress(FOLDER)], orderStated: true };
/** The same with a second file held. */
const TWO_HELD: LinkAsk = { ...CARDS, held: [SERVICE, CONFIG, folderAddress(FOLDER)] };
/** The room, about the service, with it held. */
const ROOM: LinkAsk = { start: "room", room: "structure", subject: SERVICE, held: [SERVICE] };

const card = (page: Page, file: string) => page.locator(`#map-container .node-card[data-id="${file}"]`);
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

/** Presses the name on a folder's outline, brought into the frame first. */
async function pressFolder(page: Page, folder: string): Promise<void> {
  const control = page.locator(`#map-container .thing-outline[data-directory="${folder}"] .local-directory-handle`);
  await panIntoView(page, control);
  await control.click();
}

/** Presses something on a card, brought into the frame first. */
async function pressOnCard(page: Page, file: string, selector: string): Promise<void> {
  const control = card(page, file).locator(selector);
  await panIntoView(page, control);
  await control.click();
}

interface Act {
  name: string;
  /** Whether the act is a step of its own, which Back takes back. */
  step: boolean;
  from: LinkAsk;
  act(page: Page): Promise<void>;
  /** Whether the address shows the act, given the address before it. */
  done(now: LinkRead, before: LinkRead): boolean;
}

const ACTS: readonly Act[] = [
  // A move to another place.
  { name: "opening a folder", step: true, from: CARDS,
    act: page => pressFolder(page, INNER),
    done: now => now.openFolders.includes(folderAddress(INNER)) },
  { name: "closing a folder", step: true, from: CARDS,
    act: page => pressFolder(page, FOLDER),
    done: now => !now.openFolders.includes(folderAddress(FOLDER)) },
  { name: "centring on another file", step: true, from: CARDS,
    act: page => pressOnCard(page, CONFIG, '[aria-label="Centre on App.config"]'),
    done: now => now.subject === CONFIG },
  { name: "asking for a path", step: true, from: CARDS,
    act: page => choose(page, "destination", "GatewayClient", { file: GATEWAY }),
    done: now => now.to === GATEWAY },
  { name: "opening the reader", step: true, from: CARDS,
    act: async page => {
      await pressOnCard(page, SERVICE, ".local-file-more");
      await page.getByRole("menuitem", { name: "Inspect PaymentService.cs", exact: true }).click();
    },
    done: now => now.read !== null },
  { name: "closing the reader", step: true, from: { ...CARDS, read: SERVICE },
    act: page => button(page, "Close details").click(),
    done: now => now.read === null },
  { name: "going from the cards to the room", step: true, from: CARDS,
    act: page => button(page, "3D").click(),
    done: now => now.picture === "room" },
  { name: "going from the room to the cards", step: true, from: ROOM,
    act: page => button(page, "2D").click(),
    done: now => now.picture === "cards" },
  { name: "arranging the room by Flow", step: true, from: ROOM,
    act: page => button(page, "Flow").click(),
    done: now => now.room === "flow" },
  { name: "going out to the board", step: true, from: CARDS,
    act: page => goToWorldMap(page),
    done: now => now.place === "world" },
  { name: "opening the Knowledge Center", step: true, from: CARDS,
    act: page => openKnowledgeCenter(page),
    done: now => now.place === "sources" },
  { name: "closing the Knowledge Center", step: true, from: { ...CARDS, start: "sources", picture: "cards" },
    act: page => closeKnowledgeCenter(page),
    done: now => now.place === "map" },
  // Much released in one press.
  { name: "Unpin others", step: true, from: TWO_HELD,
    act: async page => {
      await pressOnCard(page, CONFIG, ".local-file-more");
      await page.getByRole("menuitem", { name: "Unpin others", exact: true }).click();
    },
    done: now => now.pins.length === 1 && now.pins[0] === CONFIG },
  { name: "Clear all pins", step: true, from: CARDS,
    act: async page => {
      await button(page, "Show pins").click();
      await button(page, "Clear all pins").click();
    },
    done: now => now.pins.length === 0 && now.openFolders.length === 0 },
  // A change within the place.
  { name: "pinning a file", step: false, from: CARDS,
    act: page => pressOnCard(page, CONFIG, ".local-file-pin"),
    done: now => now.pins.includes(CONFIG) },
  { name: "unpinning a file that is not the subject", step: false, from: TWO_HELD,
    act: page => pressOnCard(page, CONFIG, ".local-file-pin"),
    done: now => !now.pins.includes(CONFIG) },
  { name: "opening a name into what it is made of", step: false, from: CARDS,
    act: async page => {
      // The sign comes beside its name once the name's line is pointed at.
      await card(page, SERVICE).locator('.symbol-row[data-symbol="PaymentService"]').hover();
      await pressOnCard(page, SERVICE, '.symbol-row[data-symbol="PaymentService"] .thing-opens');
    },
    done: now => now.open?.length === 1 },
  { name: "folding the descriptions", step: false, from: CARDS,
    act: page => button(page, "Descriptions").click(),
    done: now => now.descriptions === false },
  { name: "hiding a kind of file", step: false, from: CARDS,
    act: page => setDisplay(page, "tests", false),
    done: now => !now.display.tests },
  { name: "showing or hiding the resting connections", step: false, from: CARDS,
    act: page => button(page, "Show connections").click(),
    done: (now, before) => now.connections !== before.connections },
  { name: "zooming out", step: false, from: CARDS,
    act: page => button(page, "Zoom Out").click(),
    done: () => true }
];

/** Waits for the picture shown to come to rest, and two frames more for a write that follows it. */
async function rested(page: Page): Promise<void> {
  const picture = await page.evaluate(() =>
    document.querySelector("#view-sources.active") ? "other"
      : document.querySelector("#view-map.active") ? "cards"
        : document.querySelector("#view-graph.active") ? "room" : "other"
  );
  if (picture === "cards") await localMapSettled(page);
  if (picture === "room") await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 60_000 });
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
}

/** The browser's own count of this tab's history entries. */
const entries = (page: Page): Promise<number> => page.evaluate(() => window.history.length);

/** What Back must bring back: the place, what the map is about, what is held and asked, and what was opened on it. */
const kept = (link: LinkRead) => ({
  place: link.place, picture: link.picture, subject: link.subject, pins: link.pins, openFolders: [...link.openFolders].sort(),
  to: link.to, read: link.readTarget, open: link.open ?? [], popped: [...link.popped ?? []].sort()
});

async function open(page: Page, from: LinkAsk): Promise<LinkRead> {
  await page.goto(`${ESTATE}?s=${linkCode(from)}`);
  await rested(page);
  return linkOf(page);
}

for (const { name, step, from, act, done } of ACTS) {
  test(`${name} is ${step ? "a step that Back takes back" : "no step of its own"}`, async ({ page }) => {
    test.setTimeout(90_000);
    // What a card holds is pressed at reading size: farther out a press means the card, and the card's name covers it.
    const before = await open(page, from);
    const count = await entries(page);
    await act(page);
    await expect.poll(() => done(linkOf(page), before), { message: `${name} shows in the address` }).toBe(true);
    await rested(page);
    const added = await entries(page) - count;
    // The count as observed is kept with the case's result, so that a run records the page as it is even where it differs.
    test.info().annotations.push({ type: "history entries added", description: `${name}: ${added}` });
    expect(added, `${name} adds ${step ? "one entry" : "no entry"} to the browser's history`).toBe(step ? 1 : 0);
    if (!step) return;
    await page.goBack();
    await expect.poll(() => kept(linkOf(page)), { message: `Back takes ${name} back` }).toEqual(kept(before));
  });
}

/** Clears every pin through the pin tray. */
async function clearAll(page: Page): Promise<void> {
  await button(page, "Show pins").click();
  await button(page, "Clear all pins").click();
  await expect.poll(() => linkOf(page).pins.length + linkOf(page).openFolders.length, { message: "nothing is held" }).toBe(0);
  await rested(page);
}

test("after Clear all pins, Back restores what was held and the name standing open", async ({ page }) => {
  test.setTimeout(90_000);
  const before = await open(page, { ...CARDS, open: [{ of: rowAddress(SERVICE, "PaymentService") }] });
  expect(before.open, "the service's name stands open before the press").toHaveLength(1);
  await clearAll(page);
  await page.goBack();
  await expect.poll(() => kept(linkOf(page)), { message: "Back restores the pins, the folder and the open name" }).toEqual(kept(before));
  await rested(page);
  await expect(card(page, SERVICE), "the service's card stands again").toBeVisible();
  await expect(page.locator("#map-container .thing-sheet"), "with its name open").toHaveCount(1);
});

test("after Clear all pins in the room, Back restores what was held and the shells popped", async ({ page }) => {
  test.setTimeout(120_000);
  const before = await open(page, { start: "room", room: "flow", held: [folderAddress("Gateway")], popped: [folderAddress("Gateway")] });
  expect(before.popped, "Gateway's shell stands popped before the press").toEqual([folderAddress("Gateway")]);
  await clearAll(page);
  await page.goBack();
  await expect.poll(() => kept(linkOf(page)), { message: "Back restores the folder and its popped shell" }).toEqual(kept(before));
});
