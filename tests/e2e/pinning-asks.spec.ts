/**
 * Pinning asks (2026-12-22). In the 2D Local Map an opened folder stands calm, and a pin leaves on the map only what it
 * asks about: itself, what it uses and what uses it, in reading order, with its own lines; files of one folder stand
 * together as that folder's card, named on it. Releasing it gives the folder back as it was. Every press here is a mouse's or a finger's, at the place the thing stood when the person aimed.
 */
import { expect, test, type Page } from "@playwright/test";

import { linkCode, linkOf } from "./link-state";
import { loadGraph, localMapStill, panIntoView } from "./still-picture";

test.use({ viewport: { width: 1440, height: 900 } });

const ESTATE = "/samples/estate/";
const SERVICE = "PaymentService/PaymentService.cs";
const SERVICE_CONFIG = "PaymentService/App.config";
const HUB = "Hub/PaymentHub.cs";
const ROUTING = "Hub/ServiceRouting.cs";
const CLIENT = "packages/explorer/src/client";

type Box = [left: number, top: number, width: number, height: number];

interface Picture {
  /** Which picture stands: structure (the folders alone), things (what is asked), everything or path. */
  kind: string | undefined;
  /** Every card, folder's card and closed folder by its address, on screen; a folder's ends in a slash. */
  boxes: Record<string, Box>;
  /** Every file on the map: those with a card of their own, and those a folder's card names as joined to what is asked. */
  cards: string[];
  /** The folder's card that names a file without a card of its own. */
  homes: Record<string, string>;
  /** The drawn pairs, "user > used", each once, an end being a file's card or a folder's. */
  pairs: string[];
  camera: string;
  scale: number;
  unshown: number;
}

const pictureOf = (page: Page): Promise<Picture> => page.evaluate(() => {
  const map = document.querySelector("#map-container")!, overlay = document.querySelector<HTMLElement>("#map-connections")!;
  const camera = getComputedStyle(document.querySelector("#map-viewport")!).transform;
  const things = [...map.querySelectorAll<HTMLElement>(".node-card, .local-directory-closed, .thing-folder")].map(each => {
    const { left, top, width, height } = each.getBoundingClientRect();
    return [each.dataset.id ?? `${each.dataset.directory}/`, [left, top, width, height] as [number, number, number, number]] as const;
  });
  const homes = Object.fromEntries([...map.querySelectorAll<HTMLElement>(".thing-folder")].flatMap(folder =>
    [...folder.querySelectorAll<HTMLElement>(".thing-row:not(.thing-alone, .thing-open)")].map(row => [row.dataset.key!, `${folder.dataset.directory}/`] as const)));
  const isFolder = new Set(Object.values(homes));
  const end = (id: string | undefined): string => isFolder.has(`${id}/`) ? `${id}/` : id ?? "";
  return {
    kind: map.querySelector<HTMLElement>(".local-layout")?.dataset.picture,
    boxes: Object.fromEntries(things), homes, cards: [...things.map(([id]) => id).filter(id => !id.endsWith("/")), ...Object.keys(homes)].sort(),
    pairs: [...new Set([...overlay.querySelectorAll<SVGElement>(".connection-path:not(.bundle-run):not(.self-loop)")]
      .map(wire => `${end(wire.dataset.sourceId)} > ${end(wire.dataset.targetId)}`))].sort(),
    camera, scale: new DOMMatrix(camera).a, unshown: Number(overlay.dataset.unshownConnections)
  };
});

/** A file's card; of one that stands twice, the whole one and not its twin. */
const card = (page: Page, id: string) => page.locator(`#map-container .node-card[data-id="${id}"]:not(.thing-twin)`);
const pinOf = (page: Page, id: string) => card(page, id).locator(".local-file-pin");
const everything = (page: Page) => page.getByRole("button", { name: "Show connections", exact: true });
const tray = (page: Page) => page.locator(".pin-tray-toggle");

/** The pointer away from every card, on the frame's edge. */
const away = (page: Page): Promise<void> => page.mouse.move(2, 60);

async function open(page: Page, site: string, held: string[], more: Parameters<typeof linkCode>[0] = {}): Promise<void> {
  await page.goto(`${site}?s=${linkCode({ start: "cards", held, ...more })}`);
  await page.locator("#map-container .local-placed").waitFor();
  await localMapStill(page);
}

/** Presses a control of a card with the mouse, as a person does: onto the card, onto the control it then shows, down, up. */
async function press(page: Page, id: string, control = ".local-file-pin"): Promise<void> {
  const target = card(page, id).locator(control).first(), middle = async () => { const box = (await target.boundingBox())!; return { x: box.x + box.width / 2, y: box.y + box.height / 2 }; };
  const rest = await middle();
  await page.mouse.move(rest.x - 24, rest.y + 4);
  // A name's own controls come beside it once its line is pointed at.
  const { x, y } = await middle();
  await page.mouse.move(x, y, { steps: 3 });
  expect(await target.evaluate((element, at) => element.contains(document.elementFromPoint(at.x, at.y)), { x, y }), `${control} of ${id} is under the pointer`).toBe(true);
  await page.mouse.down();
  await page.mouse.up();
}

/** The same press, with the change it brings run to its end and the pointer taken away. */
async function pressAndRest(page: Page, id: string, control?: string): Promise<Picture> {
  await press(page, id, control);
  await localMapStill(page);
  await away(page);
  await localMapStill(page);
  return pictureOf(page);
}

/** Releases files from the tray, opened for it and closed after, and lets the map come to rest. */
async function releaseInTray(page: Page, ...files: string[]): Promise<Picture> {
  await tray(page).click();
  for (const file of files) await page.getByRole("button", { name: `Release ${file}`, exact: true }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Clear all pins", exact: true })).toBeHidden();
  await away(page);
  await localMapStill(page);
  return pictureOf(page);
}

/** Shows the whole of a folder by the name on its outline, brought into the frame first. */
async function openByName(page: Page, directory: string): Promise<Picture> {
  const handle = page.locator(`#map-container .thing-outline[data-directory="${directory}"] .local-directory-handle`);
  await panIntoView(page, handle);
  const box = (await handle.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await away(page);
  await localMapStill(page);
  return pictureOf(page);
}

/** Asserts that two pictures hold the same things at the same places on the screen, within a pixel. */
function expectSamePlaces(now: Picture, before: Picture, when: string): void {
  expect(Object.keys(now.boxes).sort(), `${when}: the same cards and closed folders`).toEqual(Object.keys(before.boxes).sort());
  const moved = Object.entries(before.boxes).filter(([id, box]) => box.some((value, side) => Math.abs(value - now.boxes[id][side]) > 1))
    .map(([id, box]) => `${id}: ${box.join(" ")} -> ${now.boxes[id].join(" ")}`);
  expect(moved, `${when}: every one at its own place on the screen`).toEqual([]);
  expect(now.kind, when).toBe(before.kind);
  expect(now.pairs, when).toEqual(before.pairs);
}

const frameOf = (page: Page): Promise<{ left: number; top: number; right: number; bottom: number }> => page.evaluate(() => {
  const map = document.querySelector("#view-map")!.getBoundingClientRect();
  const dock = Math.min(map.bottom, ...[...document.querySelectorAll(".perspective-controls, #controls")].map(each => each.getBoundingClientRect()).filter(box => box.height > 0).map(box => box.top));
  return { left: map.left, top: map.top, right: map.right, bottom: dock };
});

/** The cards and closed folders of a picture that the frame does not hold whole. */
async function cutOff(page: Page, { boxes }: Picture): Promise<string[]> {
  const frame = await frameOf(page);
  return Object.entries(boxes).filter(([, [left, top, width, height]]) => left < frame.left - 1 || top < frame.top - 1 || left + width > frame.right + 1 || top + height > frame.bottom + 1)
    .map(([id]) => id);
}

/**
 * The pairs of files the bundle's data gives what is asked, "user > used": every reference of a file pinned whole, and of
 * a pinned row its own and those its file cannot give to a named row. An oracle apart from the page.
 */
async function askedPairs(page: Page, site: string, asked: Array<{ file: string; row?: string }>): Promise<string[]> {
  const graph = await loadGraph(page, site), id = (end: unknown): string => typeof end === "string" ? end : (end as { id: string }).id;
  const asks = (file: string, symbol?: string): boolean => asked.some(each => each.file === file && (!each.row || !symbol || symbol === each.row));
  return [...new Set(graph.links.filter(link => id(link.source) !== id(link.target) && (asks(id(link.source), link.sourceSymbol) || asks(id(link.target), link.targetSymbol)))
    .map(link => `${id(link.source)} > ${id(link.target)}`))].sort();
}

/** Pairs of files as a picture draws them: a file that a folder's card names is joined through that card. */
const asDrawn = (pairs: string[], { homes }: Picture): string[] => [...new Set(pairs.map(pair => pair.split(" > ").map(id => homes[id] ?? id).join(" > ")))].sort();

const endsOf = (pairs: string[]): string[] => [...new Set(pairs.flatMap(pair => pair.split(" > ")))].sort();

test("an opened folder stands calm by folder, says how many connections it leaves undrawn, and shows a card's under the pointer", async ({ page }) => {
  await open(page, ESTATE, ["PaymentService/", "Hub/"]);
  const calm = await pictureOf(page);
  expect(calm.kind).toBe("structure");
  expect(calm.pairs, "no wire at rest").toEqual([]);
  // The pairs among the cards shown, from the bundle's data: what the button counts.
  const among = (await askedPairs(page, ESTATE, calm.cards.map(file => ({ file })))).filter(pair => pair.split(" > ").every(end => calm.cards.includes(end)));
  expect(among.length).toBeGreaterThan(1);
  expect(calm.unshown).toBe(among.length);
  await expect(everything(page)).toHaveAttribute("title", `${among.length} connections hidden among shown files. Show connections to draw them.`);
  await expect(everything(page)).toHaveClass(/has-unshown-connections/);

  const [left, top, width] = calm.boxes[SERVICE];
  await page.mouse.move(left + width / 2, top + 12);
  await expect.poll(async () => (await pictureOf(page)).pairs, { message: "the pointer draws the card's own connections" }).toEqual(among.filter(pair => pair.split(" > ").includes(SERVICE)));
  await page.waitForTimeout(250);
  const opacity = (selector: string) => page.locator(`#map-container ${selector}`).evaluate(element => Number(getComputedStyle(element).opacity));
  expect(await opacity(`.node-card[data-id="${SERVICE_CONFIG}"]`), "a file it is joined to stands").toBe(1);
  expect(await opacity('.local-directory-closed[data-directory="PaymentService/Data"]'), "and so does a closed folder that holds one").toBe(1);
  expect(await opacity('.node-card[data-id="Hub/Hub.csproj"]'), "the rest fades").toBeLessThan(0.8);
  await away(page);
  await localMapStill(page);
  expectSamePlaces(await pictureOf(page), calm, "the pointer gone");

  // Another folder opened beside them keeps what stood, and nothing overlaps.
  await page.goto(`${ESTATE}?s=${linkCode({ start: "cards", held: ["."] })}`);
  await localMapStill(page);
  const root = await pictureOf(page);
  await page.locator('#map-container .local-directory-closed[data-directory="Portal"] .local-directory-open').click();
  await away(page);
  await localMapStill(page);
  const beside = await pictureOf(page), entries = Object.entries(beside.boxes);
  expect(Object.keys(root.boxes).filter(id => id !== "Portal/" && !(id in beside.boxes)), "what stood still stands").toEqual([]);
  expect(entries.some(([id]) => id.startsWith("Portal/"))).toBe(true);
  expect(entries.flatMap(([a, one], at) => entries.slice(at + 1)
    .filter(([, other]) => Math.min(one[0] + one[2], other[0] + other[2]) - Math.max(one[0], other[0]) > 1 && Math.min(one[1] + one[3], other[1] + other[3]) - Math.max(one[1], other[1]) > 1)
    .map(([b]) => `${a} over ${b}`))).toEqual([]);
});

test("a dimmed card sheds the marks of what backs it, and a lit wire to a closed folder lights that folder", async ({ page }) => {
  test.setTimeout(60_000);
  const target = `${CLIENT}/palette.ts`;
  await open(page, "/", [`${CLIENT}/`]);
  await page.getByRole("button", { name: "Fit current scope", exact: true }).click();
  await localMapStill(page);
  const title = (await card(page, target).locator(".node-title").boundingBox())!;
  await page.mouse.move(title.x + title.width / 2, title.y + title.height / 2);
  await expect(page.locator("#map-container")).toHaveClass(/flow-hover/u);
  await page.waitForTimeout(250);
  const seen = await page.evaluate(() => {
    const opacity = (element: Element, pseudo?: string): number => Number(getComputedStyle(element, pseudo).opacity);
    return {
      cards: [...document.querySelectorAll<HTMLElement>("#map-container .node-card")].map(each => ({
        id: each.dataset.id!, lit: each.classList.contains("flow-lit"), opacity: opacity(each),
        ring: each.classList.contains("test-backed") ? opacity(each, "::before") : null, edge: each.classList.contains("doc-backed") ? opacity(each, "::after") : null
      })),
      folders: [...document.querySelectorAll<HTMLElement>("#map-container .local-directory-closed")].map(each => ({ directory: each.dataset.directory!, opacity: opacity(each) })),
      wires: document.querySelectorAll("#map-connections .hover-wire").length
    };
  });
  expect(seen.wires).toBeGreaterThan(0);
  const lit = seen.cards.filter(each => each.lit), dim = seen.cards.filter(each => !each.lit);
  expect(lit.map(each => each.id)).toContain(target);
  expect(lit.length).toBeGreaterThan(1);
  expect(lit.filter(each => each.opacity !== 1)).toEqual([]);
  expect(dim.length).toBeGreaterThan(0);
  expect(dim.filter(each => each.opacity >= 0.8 || (each.ring ?? 0) > 0 || (each.edge ?? 0) > 0)).toEqual([]);
  expect(dim.some(each => each.ring !== null), "a tested file among the dimmed").toBe(true);
  expect(dim.some(each => each.edge !== null), "a documented file among the dimmed").toBe(true);
  const reached = ["panels", "persistence", "scene", "views"].map(name => `${CLIENT}/${name}`);
  expect(seen.folders.filter(each => each.opacity === 1).map(each => each.directory).sort()).toEqual(reached);
  expect(seen.folders.filter(each => !reached.includes(each.directory) && each.opacity >= 0.8)).toEqual([]);
});

for (const { name, site, held, file } of [
  { name: "the estate's two folders", site: ESTATE, held: ["PaymentService/", "Hub/"], file: SERVICE },
  { name: "a folder larger than the window", site: "/", held: [`${CLIENT}/`], file: `${CLIENT}/download.ts` },
  { name: "a card at the window's lower edge", site: "/", held: [`${CLIENT}/`], file: `${CLIENT}/pathfind.ts` }
]) test(`a pin leaves its answer alone on the map, its card carried there in sight, and its release gives every place back: ${name}`, async ({ page }) => {
  test.setTimeout(60_000);
  await open(page, site, held);
  await panIntoView(page, pinOf(page, file));
  const before = await pictureOf(page);
  expect(before.kind).toBe("structure");
  // Every frame of the move, read as it is drawn.
  await page.evaluate(id => {
    const log: Array<[number, number, number, number]> = [];
    (window as unknown as { cardLog: typeof log }).cardLog = log;
    const read = (): void => {
      const box = document.querySelector(`#map-container .node-card[data-id="${id}"]`)?.getBoundingClientRect();
      log.push(box ? [box.left, box.top, box.width, box.height] : [NaN, NaN, NaN, NaN]);
      requestAnimationFrame(read);
    };
    requestAnimationFrame(read);
  }, file);
  const asked = await pressAndRest(page, file);
  const frames = await page.evaluate(() => (window as unknown as { cardLog: Array<[number, number, number, number]> }).cardLog);

  // The pin's own connections and their files, and none else, whatever joins those files to each other.
  expect(asked.kind).toBe("things");
  if (site === ESTATE) {
    const pairs = await askedPairs(page, site, [{ file }]);
    expect(asked.pairs).toEqual(asDrawn(pairs, asked));
    expect(asked.cards).toEqual(endsOf(pairs));
    expect(asked.unshown, "what joins the files it brought in is counted and not drawn").toBeGreaterThan(0);
  }
  expect(asked.pairs.length).toBeGreaterThan(0);
  expect(asked.pairs.filter(pair => !pair.split(" > ").includes(file)), "no wire but the pin's").toEqual([]);
  // Reading order: what a file uses stands to its left, what uses it to its right.
  for (const pair of asked.pairs) {
    const [user, used] = pair.split(" > ").map(id => asked.boxes[id]);
    expect(used[0] + used[2], pair).toBeLessThan(user[0]);
  }
  // An answer larger than the window shows the card pressed, whole or by its beginning where the rest of it has no room
  // under the hand, with the nearest of what it asks for. Once a card pressed at the lower edge stayed there, and a blank
  // map stood above it.
  const cut = await cutOff(page, asked), [, top, across, high] = asked.boxes[file], room = await frameOf(page);
  expect(top).toBeGreaterThanOrEqual(room.top);
  expect(top + Math.min(high, 260 * across / 288), "its title, its words and its first names").toBeLessThanOrEqual(room.bottom);
  expect(Object.keys(asked.boxes).filter(id => !cut.includes(id)).length, "what it asks for is in sight").toBeGreaterThan(1);
  // The card pressed goes straight from its old place to its new one, and the frame holds its name all the way.
  const from = before.boxes[file], to = asked.boxes[file], view = await frameOf(page);
  const dx = to[0] - from[0], dy = to[1] - from[1], far = Math.hypot(dx, dy);
  const strays = frames.filter(([x, y]) => {
    if (!(x >= view.left - 1 && x + 40 <= view.right && y >= view.top - 1 && y + 40 <= view.bottom)) return true;
    const along = far ? Math.min(1, Math.max(0, ((x - from[0]) * dx + (y - from[1]) * dy) / (far * far))) : 0;
    return Math.hypot(x - from[0] - along * dx, y - from[1] - along * dy) > 3;
  });
  expect(strays, `on the way from ${from.join(" ")} to ${to.join(" ")}`).toEqual([]);

  expectSamePlaces(await pressAndRest(page, file), before, "released on its card");
});

test("a release in the tray gives the folders back as they were too", async ({ page }) => {
  test.setTimeout(90_000);
  await open(page, ESTATE, ["PaymentService/", "Hub/"]);
  const before = await pictureOf(page);
  const asked = await pressAndRest(page, SERVICE);
  expect(asked.camera, "the answer has a camera of its own").not.toBe(before.camera);
  expectSamePlaces(await releaseInTray(page, SERVICE), before, "released in the tray");

  await pressAndRest(page, SERVICE);
  await pressAndRest(page, SERVICE_CONFIG);
  expect((await releaseInTray(page, SERVICE)).kind, "one of two released: the other still asks").toBe("things");
  expectSamePlaces(await releaseInTray(page, SERVICE_CONFIG), before, "both released in the tray");
});

/** Chooses an item of a card's menu with the mouse. */
async function choose(page: Page, id: string, item: string): Promise<Picture> {
  await panIntoView(page, card(page, id).locator(".node-title"));
  await press(page, id, ".local-file-more");
  await page.getByRole("menuitem", { name: item, exact: true }).click();
  await away(page);
  await localMapStill(page);
  return pictureOf(page);
}

test("Unpin others leaves the kept file's answer in sight, Fold others away leaves an answer as it stands, and Back returns each", async ({ page }) => {
  test.setTimeout(90_000);
  await open(page, ESTATE, ["PaymentService/", "Hub/"]);
  await pressAndRest(page, SERVICE);
  const alone = await pictureOf(page);
  const folded = await choose(page, SERVICE, "Fold others away");
  expect(linkOf(page).openFolders).toEqual([]);
  expectSamePlaces(folded, alone, "the folders stood back already, so nothing moves");
  await page.goBack();
  await localMapStill(page);
  expect([...linkOf(page).openFolders].sort()).toEqual(["Hub/", "PaymentService/"]);
  expect((await pictureOf(page)).cards).toEqual(alone.cards);

  const both = await pressAndRest(page, SERVICE_CONFIG);
  const kept = await choose(page, SERVICE, "Unpin others");
  expect(linkOf(page).pins).toEqual([SERVICE]);
  expect(kept.kind).toBe("things");
  expect(kept.pairs).toEqual(alone.pairs);
  expect(kept.cards).toEqual(alone.cards);
  const view = await frameOf(page), [left, top, width] = kept.boxes[SERVICE];
  expect(left >= view.left && left + width <= view.right && top >= view.top && top + 40 <= view.bottom, `the kept card at ${left} ${top}`).toBe(true);
  await page.goBack();
  await localMapStill(page);
  const back = await pictureOf(page);
  expect(back.pairs).toEqual(both.pairs);
  expect(back.cards).toEqual(both.cards);
});

/** How many lines to closed folders are drawn, and how strongly the card's own pin and more buttons are. */
const attentionOn = (page: Page, id: string) => page.evaluate(id => ({
  lines: document.querySelectorAll("#map-connections .directory-conduit").length,
  buttons: [...document.querySelectorAll(`#map-container .node-card[data-id="${id}"] :is(.local-file-pin, .local-file-more)`)].map(each => getComputedStyle(each).opacity)
}), id);

test("a card that reaches closed folders alone keeps its lines and buttons only while it is pointed at or the keyboard stands on it", async ({ page }) => {
  const CLIENT_FILE = "Portal/Services/GatewayClient.cs", shown = { lines: 2, buttons: ["1", "1"] }, rest = { lines: 0, buttons: ["0", "0"] };
  await open(page, ESTATE, ["Portal/", "Portal/Services/"]);
  await away(page);
  expect(await attentionOn(page, CLIENT_FILE)).toEqual(rest);
  const before = await pictureOf(page), [left, top, width] = before.boxes[CLIENT_FILE];
  const point = async (): Promise<void> => {
    await page.mouse.move(left + width / 2, top + 8);
    await expect.poll(() => attentionOn(page, CLIENT_FILE), { message: "pointed at" }).toEqual(shown);
  };
  await point();
  await away(page);
  await expect.poll(() => attentionOn(page, CLIENT_FILE), { message: "the pointer gone" }).toEqual(rest);

  // A click leaves the browser's focus on the pin, and that is not the keyboard's: pressed twice and left, the card rests.
  for (const steps of [1, 12]) {
    await press(page, CLIENT_FILE);
    await localMapStill(page);
    await expect(pinOf(page, CLIENT_FILE)).toHaveAttribute("aria-pressed", "true");
    await press(page, CLIENT_FILE);
    await localMapStill(page);
    await expect(pinOf(page, CLIENT_FILE)).toHaveAttribute("aria-pressed", "false");
    // The cards moved under a still pointer, and nothing is pointed at until the hand moves again.
    expect((await attentionOn(page, CLIENT_FILE)).lines, "released, the hand still").toBe(0);
    await page.mouse.move(2, 60, { steps });
    await localMapStill(page);
    expect(await attentionOn(page, CLIENT_FILE), `released and left in ${steps} moves`).toEqual(rest);
    expectSamePlaces(await pictureOf(page), before, "released and left");
  }

  // By the keyboard the focus is where the person is, and the card answers it through both presses.
  await card(page, CLIENT_FILE).locator(".local-file-name").focus();
  await page.keyboard.press("Tab");
  await expect(pinOf(page, CLIENT_FILE)).toBeFocused();
  await expect.poll(() => attentionOn(page, CLIENT_FILE), { message: "the keyboard on its pin" }).toEqual(shown);
  for (const pressed of ["true", "false"]) {
    await page.keyboard.press("Enter");
    await localMapStill(page);
    await expect(pinOf(page, CLIENT_FILE)).toHaveAttribute("aria-pressed", pressed);
    await expect(pinOf(page, CLIENT_FILE)).toBeFocused();
  }
  expect(await attentionOn(page, CLIENT_FILE), "released with the keyboard still on it").toEqual(shown);
  await page.keyboard.press("Tab");
  expect((await attentionOn(page, CLIENT_FILE)).buttons, "still in the card").toEqual(["1", "1"]);
  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  await expect.poll(() => attentionOn(page, CLIENT_FILE), { message: "the focus gone" }).toEqual(rest);
});

test("a pinned name asks for its own connections alone, and says that it is what is pinned", async ({ page }) => {
  const MODELS = "tests/integration/programs/typescript/rosetta/src/models.ts";
  await open(page, "/", [MODELS]);
  const pressed = () => card(page, MODELS).locator('.local-symbol-pin[aria-pressed="true"]').evaluateAll(all => all.map(pin => pin.closest<HTMLElement>(".symbol-row")!.dataset.symbol));
  await expect(card(page, MODELS)).toHaveClass(/file-pinned/u);
  expect(await pressed(), "a file pinned whole pins no name").toEqual([]);
  const row = await pressAndRest(page, MODELS, '.symbol-row[data-symbol="validateConfig"] .local-symbol-pin');
  expect(linkOf(page).pins).toEqual([`${MODELS}#validateConfig`]);
  await expect(card(page, MODELS)).not.toHaveClass(/file-pinned/u);
  expect(await pressed()).toEqual(["validateConfig"]);
  await expect(card(page, MODELS).locator('.local-symbol-pin[aria-pressed="true"]'), "a pressed pin is always drawn").toHaveCSS("opacity", "1");
  const own = await askedPairs(page, "/", [{ file: MODELS, row: "validateConfig" }]);
  expect(own.length).toBeGreaterThan(0);
  expect(own.length, "fewer than the file's").toBeLessThan((await askedPairs(page, "/", [{ file: MODELS }])).length);
  expect(row.pairs).toEqual(asDrawn(own, row));
});

test("two pins each keep their own connections, and what joins others is counted and not drawn", async ({ page }) => {
  await open(page, ESTATE, [SERVICE, HUB]);
  const both = await pictureOf(page), pairs = await askedPairs(page, ESTATE, [{ file: SERVICE }, { file: HUB }]);
  expect(both.pairs).toEqual(asDrawn(pairs, both));
  expect(both.cards).toEqual(endsOf(pairs));
  const among = (await askedPairs(page, ESTATE, both.cards.map(file => ({ file })))).filter(pair => pair.split(" > ").every(end => both.cards.includes(end)));
  // What Show connections draws, less what is drawn already; what joins two files of one card has no line to draw.
  const all = asDrawn(among, both).filter(pair => { const [user, used] = pair.split(" > "); return user !== used; });
  expect(both.unshown).toBeGreaterThan(0);
  expect(both.unshown).toBe(all.length - both.pairs.length);
  await expect(everything(page)).toHaveAttribute("title", `${both.unshown} connections hidden among shown files. Show connections to draw them.`);
  await everything(page).click();
  await away(page);
  await localMapStill(page);
  expect((await pictureOf(page)).pairs, "Show connections draws exactly those").toEqual(all);
});

test("what much-used files ask for is about as wide as tall", async ({ page }) => {
  // One column for each step from what is used to what uses it made the first a strip four times as tall as wide.
  for (const held of [["pathfind.ts", "graph-helpers.ts"], ["palette.ts", "dom.ts"]]) {
    await open(page, "/", held.map(file => `${CLIENT}/${file}`), { display: { tests: false } });
    const shape = await page.locator("#map-container .local-placed").evaluate(({ style }) => parseFloat(style.width) / parseFloat(style.height));
    // Two held files stand over one another, each with every name it has, so a picture is as high as their names ask.
    expect(shape, held.join(" and ")).toBeGreaterThan(0.5);
    expect(shape, held.join(" and ")).toBeLessThan(2);
  }
});

test("a folder opened before the newest pin steps back and one opened after it stands whole beside the answer", async ({ page }) => {
  await open(page, ESTATE, ["PaymentService/", SERVICE]);
  const asked = await pictureOf(page);
  expect(asked.cards, "the folder opened before the pin steps back").not.toContain("PaymentService/PaymentService.csproj");
  const rows = page.locator('#map-container .thing-folder[data-directory="Contracts"] .thing-row');
  await expect(rows).toHaveCount(0);
  const beside = await openByName(page, "Contracts");
  const all = (await loadGraph(page, ESTATE)).nodes.map(node => node.codeRelativePath).filter(file => file.startsWith("Contracts/")), cards = beside.cards.filter(file => file.startsWith("Contracts/"));
  expect([...cards, ...await rows.evaluateAll(all => all.map(row => (row as HTMLElement).dataset.key!))].sort(), "the folder opened after the pin says every file it holds, each once, on its card or on a line").toEqual(all.sort());
  expect(beside.pairs, "and draws no line of its own").toEqual(asked.pairs);
  expect(linkOf(page).openFolders).toContain("Contracts/");
  await openByName(page, "Contracts");
  await expect(rows, "the same press folds it again").toHaveCount(0);
});

test("a file arrived at asks without being pinned, and the first folder opened beside it pins it", async ({ page }) => {
  await page.goto(`${ESTATE}?s=${linkCode({ start: "cards", subject: SERVICE, held: ["PaymentService/"] })}`);
  await localMapStill(page);
  const pairs = await askedPairs(page, ESTATE, [{ file: SERVICE }]), arrived = await pictureOf(page);
  expect(arrived.kind).toBe("things");
  expect(arrived.pairs).toEqual(asDrawn(pairs, arrived));
  expect(arrived.cards).toEqual(endsOf(pairs));
  await expect(tray(page)).toHaveText("1 folder");
  await expect(pinOf(page, SERVICE)).toHaveAttribute("aria-pressed", "false");
  const beside = await openByName(page, "Contracts");
  await expect(pinOf(page, SERVICE)).toHaveAttribute("aria-pressed", "true");
  expect(beside.pairs).toEqual(arrived.pairs);
});

test("an answer that fits is shown whole with nothing made smaller, and a size the person chose is kept", async ({ page }) => {
  await open(page, ESTATE, ["Hub/"]);
  const folder = await pictureOf(page);
  const small = await pressAndRest(page, ROUTING);
  expect(small.scale, "nothing made smaller").toBeGreaterThanOrEqual(folder.scale - 1e-6);
  expect(await cutOff(page, small)).toEqual([]);
  const two = await pressAndRest(page, HUB);
  expect(two.cards.length).toBeGreaterThan(small.cards.length);
  expect(await cutOff(page, two)).toEqual([]);
  const [left, top, width, height] = two.boxes[HUB];
  await page.mouse.move(left + width / 2, top + height / 2);
  await page.mouse.wheel(0, 120);
  await localMapStill(page);
  const mine = await pictureOf(page);
  expect(mine.scale).toBeLessThan(two.scale);
  expect((await releaseInTray(page, HUB)).scale, "the size is the person's now").toBeCloseTo(mine.scale, 4);
});

test("Show connections draws every connection of what is opened and pinned, frames it whole, and gives the calm picture back", async ({ page }) => {
  await open(page, ESTATE, ["PaymentService/", "Hub/"]);
  const calm = await pictureOf(page);
  const toggle = async (): Promise<Picture> => {
    await everything(page).click();
    await away(page);
    await localMapStill(page);
    return pictureOf(page);
  };
  await expect(everything(page)).toHaveAttribute("aria-pressed", "false");
  const all = await toggle();
  await expect(everything(page)).toHaveAttribute("aria-pressed", "true");
  expect(all.kind).toBe("everything");
  expect(all.cards).toEqual(calm.cards);
  expect(all.pairs.length, "as many as the button counted").toBe(calm.unshown);
  await expect(everything(page)).not.toHaveClass(/has-unshown-connections/);
  expect(await cutOff(page, all)).toEqual([]);
  const again = await toggle();
  expect(again.kind).toBe("structure");
  expect(again.pairs).toEqual([]);

  // With a pin it draws what joins the shown files to each other too, and turning it off leaves what the pin asks for.
  const asked = await pressAndRest(page, SERVICE);
  const whole = await toggle();
  expect(whole.cards).toEqual(asked.cards);
  expect(whole.pairs).toEqual(expect.arrayContaining(asked.pairs));
  expect(whole.pairs.length).toBeGreaterThan(asked.pairs.length);
  await expect(everything(page)).toHaveAttribute("title", "Show only what your pins connect to");
  const back = await toggle();
  expect(back.kind).toBe("things");
  expect(back.pairs).toEqual(asked.pairs);
  expect(back.cards).toEqual(asked.cards);
});

/** How strongly each quiet thing of the map is drawn, by what it is: the least and the most among those present. */
const quietThings = (page: Page, within = "#map-container") => page.evaluate(within => {
  const drawn = (element: Element): number => {
    let value = 1;
    for (let at: Element | null = element; at && at.id !== "map-container"; at = at.parentElement) value *= Number(getComputedStyle(at).opacity);
    return value;
  };
  const read = (selector: string): [count: number, least: number, most: number] => {
    const values = [...document.querySelectorAll(selector)].filter(each => each.closest(within) && each.getBoundingClientRect().height > 0).map(drawn);
    return [values.length, Math.min(...values), Math.max(...values)];
  };
  return {
    pins: read('.local-file-pin[aria-pressed="false"]'), more: read(".local-file-more"), badges: read(".type-badge"),
    folders: read(".local-directory-actions, .local-directory-controls > button")
  };
}, within);

test("a card at rest is quiet with a mouse, and its buttons come with the pointer or the keyboard, a pressed pin staying", async ({ page }) => {
  await open(page, ESTATE, ["PaymentService/", "Hub/"]);
  await away(page);
  const rest = await quietThings(page);
  for (const [what, [count, , most]] of Object.entries(rest)) if (what !== "badges") {
    expect(count, what).toBeGreaterThan(0);
    expect(most, `${what} at rest`).toBe(0);
  }
  expect(rest.badges[0], "badges of what a name takes, gives, extends or implements").toBeGreaterThan(0);
  expect(rest.badges.slice(1), "stay at rest: a wire does not say them").toEqual([1, 1]);
  const own = `#map-container .node-card[data-id="${SERVICE}"]`;
  const box = (await pictureOf(page)).boxes[SERVICE];
  await page.mouse.move(box[0] + 20, box[1] + box[3] / 2);
  const pointed = await quietThings(page, own);
  for (const what of ["pins", "more"] as const) expect(pointed[what].slice(1), `${what} under the pointer`).toEqual([1, 1]);
  await away(page);
  expect((await quietThings(page, own)).pins[2]).toBe(0);
  await page.locator(own).locator(".local-file-name").focus();
  await page.keyboard.press("Tab");
  await expect(pinOf(page, SERVICE)).toBeFocused();
  const focused = await quietThings(page, own);
  for (const what of ["pins", "more"] as const) expect(focused[what].slice(1), `${what} with the keyboard`).toEqual([1, 1]);
  await page.evaluate(() => (document.activeElement as HTMLElement).blur());

  await pressAndRest(page, SERVICE);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  const pressed = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('#map-container .local-file-pin[aria-pressed="true"]')].map(pin => [pin.closest<HTMLElement>(".node-card")!.dataset.id, getComputedStyle(pin).opacity]));
  expect(pressed, "a pressed pin says what is pinned").toEqual([[SERVICE, "1"]]);
  const asked = await quietThings(page);
  expect(asked.pins[2], "the other cards stay quiet").toBe(0);
});

test.describe("by touch", () => {
  test.use({ hasTouch: true, isMobile: true });

  test("where nothing hovers a card's buttons are always drawn, and a finger's pin asks and is taken back", async ({ page }) => {
    await open(page, ESTATE, ["PaymentService/", "Hub/"]);
    const before = await pictureOf(page);
    for (const [what, [count, least]] of Object.entries(await quietThings(page))) if (count) expect(least, what).toBe(1);
    await pinOf(page, SERVICE).tap();
    await localMapStill(page);
    const asked = await pictureOf(page);
    expect(asked.pairs).toEqual(asDrawn(await askedPairs(page, ESTATE, [{ file: SERVICE }]), asked));
    await pinOf(page, SERVICE).tap();
    await localMapStill(page);
    expectSamePlaces(await pictureOf(page), before, "taken back by a second tap");
  });
});

test("an opened folder is a folder in the tray's words, and the pins are counted beside it", async ({ page }) => {
  await open(page, ESTATE, ["PaymentService/"]);
  await expect(tray(page)).toHaveText("1 folder");
  await open(page, ESTATE, ["PaymentService/", "Hub/"]);
  await expect(tray(page)).toHaveText("2 folders");
  await pressAndRest(page, SERVICE);
  await expect(tray(page)).toHaveText("1 pin");
  await pressAndRest(page, SERVICE);
  await expect(tray(page)).toHaveText("2 folders");
  await page.getByRole("button", { name: "Show pins", exact: true }).click();
  await page.getByRole("button", { name: "Clear all pins", exact: true }).click();
  await expect(tray(page)).toHaveText("0 pins");
});

test("a press on a card's body holds its connections without pinning or opening it, by the mouse and by the keyboard", async ({ page }) => {
  const file = "packages/engine/src/live-docs/history/sequence.ts";
  await open(page, "/", ["packages/engine/src/live-docs/history/"]);
  const calm = await pictureOf(page), subject = card(page, file), reader = page.locator("#detail-panel");
  expect(calm.pairs).toEqual([]);
  const [left, top, width, height] = calm.boxes[file];
  await page.mouse.click(left + width - 6, top + height - 6);
  await away(page);
  await expect(subject).toHaveClass(/hop-focused/u);
  const held = (await pictureOf(page)).pairs;
  expect(held.length).toBeGreaterThan(0);
  expect(held.filter(pair => !pair.split(" > ").includes(file))).toEqual([]);
  expect(linkOf(page).pins, "nothing is pinned").toEqual([]);
  await subject.focus();
  await page.keyboard.press("Enter");
  await expect(subject).not.toHaveClass(/hop-focused/u);
  await page.keyboard.press("Space");
  await expect(subject).toHaveClass(/hop-focused/u);
  await expect(reader).not.toHaveClass(/visible/u);
  // A press on its title is the same press: it lets go, and holds it again. The panel opens the reader.
  await subject.locator(".local-file-name").focus();
  await page.keyboard.press("Enter");
  await expect(subject).not.toHaveClass(/hop-focused/u);
  await page.keyboard.press("Enter");
  await expect(subject).toHaveClass(/hop-focused/u);
  await page.locator("#small-panel").getByRole("button", { name: "Read", exact: true }).press("Enter");
  await expect(reader).toHaveClass(/visible/u);
});
