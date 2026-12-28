import { expect, test, type Locator, type Page } from "@playwright/test";

import { folderAddress, type LinkAsk, linkCode, linkOf, rowAddress } from "./link-state";
import { choose } from "./search-bar";
import { localMapStill } from "./still-picture";

/**
 * The 2D map while something is held: every public name has a line of its own with its two pins, and a line of the map
 * runs from pin to pin; the pin beside a name pins it; the sign beside a name brings out what it is made of, as deep as the
 * types go; every folder of what is here is drawn round all of its own, and a press on its name brings out the rest of
 * it; what a person pressed stays under the pointer; nothing ever overlaps; and the same press again puts everything
 * back where it stood. Each case walks one of those promises on a real scan.
 */
const ESTATE = "/samples/estate/";
const REQUEST = "Contracts/PaymentRequest.cs";
const GATEWAY = "Gateway/Controllers/PaymentsController.cs";
const CLIENT = "Portal/Services/GatewayClient.cs";
const SHARED = "packages/explorer/src/shared/types.ts";
const PATHFIND = "packages/explorer/src/client/pathfind.ts";

test.use({ viewport: { width: 1440, height: 900 } });

const things = (page: Page) => page.locator("#map-container .things > .thing");
const card = (page: Page, file: string) => page.locator(`#map-container .thing .node-card[data-id="${file}"]`);
const nameOn = (page: Page, file: string, symbol: string) => card(page, file).locator(`.symbol-row[data-symbol="${symbol}"] .symbol-label`);
/** The sign at the end of a name's line that brings out what it is made of. It comes with the pointer. */
const signOn = (page: Page, file: string, symbol: string) => card(page, file).locator(`.symbol-row[data-symbol="${symbol}"] .thing-opens`);
/** The pin beside a name. It comes with the pointer. */
const pinOf = (page: Page, file: string, symbol: string) => card(page, file).locator(`.symbol-row[data-symbol="${symbol}"] .local-symbol-pin`);
/** The small panel's Pin, for whatever the light is held on. */
const panelPin = (page: Page) => page.locator("#small-panel .panel-actions button").first();
const sheet = (page: Page, key: string) => page.locator(`#map-container .thing-sheet[data-sheet="${key}"]`);
/** A folder's outline, the name on it, and the list of what it holds beside its cards. */
const outline = (page: Page, folder: string) => page.locator(`#map-container .thing-outline[data-directory="${folder}"]`);
const folderName = (page: Page, folder: string) => outline(page, folder).locator(".local-directory-handle");
const list = (page: Page, folder: string) => page.locator(`#map-container .thing-folder[data-directory="${folder}"]`);
const line = (page: Page, key: string) => page.locator(`#map-container .thing-sheet .thing-row[data-key="${key}"]`);

async function open(page: Page, ask: LinkAsk, base = "/"): Promise<void> {
  await page.goto(`${base}?s=${linkCode({ start: "cards", ...ask })}`);
  await things(page).first().waitFor();
  await localMapStill(page);
}

/** Every thing on the map by what it is, with its box on the screen. */
const standing = (page: Page): Promise<Record<string, [number, number, number, number]>> => things(page).evaluateAll(all => Object.fromEntries(all.map(thing => {
  const inner = thing.firstElementChild as HTMLElement, box = thing.getBoundingClientRect();
  return [inner.dataset.sheet ?? inner.dataset.id ?? inner.dataset.directory ?? "", [box.left, box.top, box.width, box.height].map(value => Math.round(value)) as [number, number, number, number]];
})));

async function expectNoOverlap(page: Page): Promise<void> {
  const all = Object.entries(await standing(page)), over: string[] = [];
  for (const [index, [a, [x, y, w, h]]] of all.entries()) for (const [b, [left, top, width, height]] of all.slice(0, index)) {
    if (x < left + width - 1 && left < x + w - 1 && y < top + height - 1 && top < y + h - 1) over.push(`${a} over ${b}`);
  }
  expect(over, "things that lie on each other").toEqual([]);
}

/** Press where a person would, and say how far the very point pressed then stands from the pointer, the picture having stepped back or not. */
async function press(page: Page, target: Locator): Promise<{ x: number; y: number }> {
  // A sign comes with the pointer: the line it is on is pointed at first.
  const rest = (await target.boundingBox())!;
  await page.mouse.move(rest.x + Math.min(rest.width / 2, 24), rest.y + rest.height / 2);
  const before = (await target.boundingBox())!, into = { x: Math.min(before.width / 2, 24), y: before.height / 2 };
  await page.mouse.click(before.x + into.x, before.y + into.y);
  await localMapStill(page);
  const after = (await target.boundingBox())!, scale = after.height / before.height;
  return { x: after.x + into.x * scale - before.x - into.x, y: after.y + into.y * scale - before.y - into.y };
}

/** Press the pin beside a name, which comes once the name is pointed at. */
async function pressPin(page: Page, file: string, symbol: string): Promise<{ x: number; y: number }> {
  await nameOn(page, file, symbol).hover();
  return press(page, pinOf(page, file, symbol));
}

/** Pin from the panel, or let go again with the same pin. */
async function pinFromPanel(page: Page): Promise<void> {
  await panelPin(page).click();
  await localMapStill(page);
}

function expectSame(now: Awaited<ReturnType<typeof standing>>, before: Awaited<ReturnType<typeof standing>>, message: string): void {
  expect(Object.keys(now).sort(), message).toEqual(Object.keys(before).sort());
  for (const [id, box] of Object.entries(before)) box.forEach((value, index) => expect(Math.abs(now[id][index] - value), `${message}: ${id}`).toBeLessThanOrEqual(1));
}

test("a name opens into what it is made of, name after name down to plain types, and the same presses close it exactly as it stood", async ({ page }) => {
  test.setTimeout(90_000);
  await open(page, { held: [SHARED] });
  const root = `${SHARED}#ExplorerGraphPayload`, way = ["nodes", "publicSymbolsExtended", "typeReferences"];
  const pictures = [await standing(page)];
  const pressed = [signOn(page, SHARED, "ExplorerGraphPayload"), ...way.map((_, index) => line(page, [root, ...way.slice(0, index + 1)].join("/")))];
  for (const [index, target] of pressed.entries()) {
    const slid = await press(page, target);
    // The pressed name keeps its place across. It may rise where the only free room is above.
    expect(Math.abs(slid.x), `press ${index + 1} slides nothing sideways`).toBeLessThanOrEqual(1);
    expect(slid.y, `press ${index + 1} never slides down`).toBeLessThanOrEqual(1);
    await expect(sheet(page, [root, ...way.slice(0, index)].join("/"))).toBeInViewport({ ratio: 0.99 });
    await expectNoOverlap(page);
    pictures.push(await standing(page));
  }
  await expect(sheet(page, root).locator(".thing-row", { hasText: "nodes" }), "a field says its type").toContainText("ExplorerNodePayload[]");
  await expect(sheet(page, `${root}/nodes`), "a list stands as a stack").toHaveClass(/thing-sheet--many/u);
  await expect(line(page, `${root}/${way.join("/")}/typeName`), "a plain type is a last word, and opens nothing").not.toHaveAttribute("aria-expanded", /./u);
  expect(linkOf(page).open, "the address carries the way to the last open name, and so every one on it").toEqual([{ of: rowAddress(SHARED, "ExplorerGraphPayload"), way }]);
  for (const [index, target] of [...pressed.entries()].reverse()) {
    await press(page, target);
    expectSame(await standing(page), pictures[index], `after closing press ${index + 1}`);
  }
  expect(linkOf(page).open ?? []).toEqual([]);
});

test("a type inside itself leads back to where it is open, and is not opened twice", async ({ page }) => {
  await open(page, { held: [SHARED], open: [{ of: rowAddress(SHARED, "ExplorerPart") }] });
  const key = `${SHARED}#ExplorerPart`;
  await expect(line(page, `${key}/parts`)).toContainText("ExplorerPart[]");
  await press(page, line(page, `${key}/parts`));
  await expect(page.locator("#map-container .thing-sheet")).toHaveCount(1);
});

test("a link and a reload stand every open name where the sender saw it, high on the page", async ({ page }) => {
  await open(page, { held: [SHARED], open: [
    { of: rowAddress(SHARED, "ExplorerGraphPayload") }, { of: rowAddress(SHARED, "ExplorerGraphPayload"), way: ["nodes"] }
  ] });
  await expect(page.locator("#map-container .thing-sheet")).toHaveCount(2);
  await expectNoOverlap(page);
  const [whole, bar] = [(await page.locator("#map-container .thing-outline").first().locator(".local-membrane-shape").boundingBox())!, (await page.locator("#map-viewport").boundingBox())!];
  expect(whole.y - bar.y, "what opens grows down, so an arrival leaves its room below").toBeLessThan(60);
  const before = await standing(page);
  await page.reload();
  await things(page).first().waitFor();
  await localMapStill(page);
  expectSame(await standing(page), before, "after a reload");
});

test("a held file gives every public name a line of its own between its two pins; a neighbour says the names that are touched and counts the rest", async ({ page }) => {
  const FILE = "packages/engine/src/live-docs/pathfind.ts";
  await open(page, { held: [FILE] });
  const names = await publicNames(page, FILE);
  expect(names.length, "a file of many names").toBeGreaterThan(26);
  const rows = await card(page, FILE).locator(".symbol-row:not(.internals-row)").evaluateAll(all => all.map(row => {
    const [left, right] = [".inbound", ".outbound"].map(side => row.querySelector(`:scope > .symbol-anchor${side}`)!.getBoundingClientRect());
    return { name: (row as HTMLElement).dataset.symbol!, top: Math.round(row.getBoundingClientRect().top), left: Math.round(left.x), right: Math.round(right.x) };
  }));
  expect(rows.map(({ name }) => name).sort(), "every public name, once").toEqual([...names].sort());
  expect(new Set(rows.map(({ top }) => top)).size, "each on a line of its own").toBe(rows.length);
  expect([new Set(rows.map(({ left }) => left)).size, new Set(rows.map(({ right }) => right)).size], "their pins in two straight columns").toEqual([1, 1]);
  const more = page.locator("#map-container .thing--file:not(.thing--held) .thing-more").first(), file = (await more.locator("xpath=ancestor::*[@data-id][1]").getAttribute("data-id"))!;
  const said = await card(page, file).locator(".symbol-row:not(.internals-row)").count(), all = await publicNames(page, file);
  await expect(more).toHaveText(`+${all.length - said} symbol${all.length - said === 1 ? "" : "s"}`);
  await more.press("Enter");
  await localMapStill(page);
  await expect(card(page, file).locator(".symbol-row:not(.internals-row)"), "a press brings every one").toHaveCount(all.length);
  expect(linkOf(page).pins).toEqual([FILE, file]);
});

/** The public names the scan has of a file. */
async function publicNames(page: Page, file: string, base = "/"): Promise<string[]> {
  const { graph } = await (await page.request.get(`${base}explorer-data.json`)).json() as { graph: { files: Record<string, { symbols: Array<{ name: string }> }> } };
  return graph.files[file].symbols.map(({ name }) => name);
}

/** Where each line of the map begins and ends on the screen, and which pins are filled. */
const ends = (page: Page) => page.evaluate(() => {
  const pins = [...document.querySelectorAll<HTMLElement>("#map-container .symbol-anchor")].filter(pin => pin.checkVisibility({ visibilityProperty: true })).map(pin => {
    const box = pin.getBoundingClientRect();
    return { file: pin.closest<HTMLElement>("[data-id], [data-directory]")!.dataset.id ?? pin.closest<HTMLElement>("[data-directory]")!.dataset.directory!, side: pin.classList.contains("inbound") ? "uses" : "offers",
      filled: pin.classList.contains("ends-wire"), x: box.x, y: box.y, w: box.width, h: box.height };
  });
  const lines = [...document.querySelectorAll<SVGPathElement>("#map-connections .thing-line")].map(line => {
    const matrix = line.getScreenCTM()!, at = (length: number) => { const { x, y } = line.getPointAtLength(length).matrixTransform(matrix); return { x, y }; };
    return { key: line.dataset.connectionKey ?? line.getAttribute("d")!, from: line.dataset.targetId!, to: line.dataset.sourceId!, start: at(0), end: at(line.getTotalLength()) };
  });
  return { pins, lines };
});

for (const [held, base] of [[PATHFIND, "/"], [SHARED, "/"], [CLIENT, ESTATE], [GATEWAY, ESTATE]] as const) for (const mirrored of [false, true]) {
  test(`every line of ${held.split("/").pop()} begins at a square and ends at a circle, and no other pin is filled${mirrored ? ", mirrored too" : ""}`, async ({ page }) => {
    await open(page, { held: [held] }, base);
    if (mirrored) { await page.getByRole("button", { name: /^Mirror/u }).click(); await localMapStill(page); }
    const { pins, lines } = await ends(page), on = (point: { x: number; y: number }, side: string) => pins.filter(pin => pin.side === side && point.x >= pin.x - 1.5 && point.x <= pin.x + pin.w + 1.5 && point.y >= pin.y - 1.5 && point.y <= pin.y + pin.h + 1.5);
    expect(lines.length).toBeGreaterThan(2);
    const reached = new Set<unknown>();
    for (const { from, to, start, end } of lines) {
      const [offers, uses] = [on(start, "offers"), on(end, "uses")];
      expect([offers.length, uses.length], `a line from ${from} to ${to}`).toEqual([1, 1]);
      reached.add(offers[0]).add(uses[0]);
    }
    expect(pins.filter(pin => pin.filled !== reached.has(pin)), "filled where a line ends, hollow where none does").toEqual([]);
    expect(new Set(lines.map(({ start, end }) => [start.x, start.y, end.x, end.y].map(Math.round).join())).size, "no two names are joined twice").toBe(lines.length);
  });
}

test("pointing at a name lights its own lines and the names at their far ends, and the rest steps back", async ({ page }) => {
  await open(page, { held: [REQUEST] }, ESTATE);
  await expect(page.locator("#map-connections .thing-line--bright")).toHaveCount(0);
  await nameOn(page, GATEWAY, "Post").hover();
  await expect(page.locator("#map-connections .thing-line--bright").first()).toBeVisible();
  await expect(card(page, REQUEST).locator('.symbol-row[data-symbol="PaymentRequest"]')).toHaveClass(/thing-lit/u);
  await expect(page.locator("#map-connections .thing-line--faint").first(), "what it does not touch steps back").toBeAttached();
});

test("a name's pin keeps that name's lines alone, a second name's adds its own, and the same presses put everything back", async ({ page }) => {
  await open(page, { held: [SHARED] });
  const before = await standing(page), stats = pinOf(page, SHARED, "ExplorerGraphStats");
  const from = () => page.locator("#map-connections .thing-line").evaluateAll(all => [...new Set(all.map(line => (line as SVGElement).dataset.targetSymbol))].sort());
  expect((await from()).length).toBeGreaterThan(5);
  const slid = await pressPin(page, SHARED, "ExplorerGraphStats");
  expect(Math.abs(slid.x) + Math.abs(slid.y), "it stays under the hand").toBeLessThanOrEqual(2);
  expect(await from()).toEqual(["ExplorerGraphStats"]);
  expect(linkOf(page).pins).toEqual([rowAddress(SHARED, "ExplorerGraphStats")]);
  await expect(stats).toHaveAttribute("aria-pressed", "true");
  await expect(card(page, SHARED).locator(".symbol-row"), "the held card still says every name").toHaveCount((await publicNames(page, SHARED)).length);
  await pressPin(page, SHARED, "ExplorerLinkKind");
  expect(await from()).toEqual(["ExplorerGraphStats", "ExplorerLinkKind"]);
  await pressPin(page, SHARED, "ExplorerLinkKind");
  await pressPin(page, SHARED, "ExplorerGraphStats");
  expect(linkOf(page).pins, "whole again, as it was").toEqual([SHARED]);
  expectSame(await standing(page), before, "after the same presses");
});

test("a name's pin on a neighbour holds that name alone, and the same press lets it go", async ({ page }) => {
  await open(page, { held: [PATHFIND] });
  const ADDRESS = "packages/engine/src/live-docs/address.ts", before = await standing(page);
  const slid = await pressPin(page, ADDRESS, "resolveAddress");
  expect(Math.abs(slid.x) + Math.abs(slid.y), "it stays under the hand though its card grew").toBeLessThanOrEqual(2);
  expect(linkOf(page).pins).toEqual([PATHFIND, rowAddress(ADDRESS, "resolveAddress")]);
  await pressPin(page, ADDRESS, "resolveAddress");
  expect(linkOf(page).pins).toEqual([PATHFIND]);
  expectSame(await standing(page), before, "after the same press");
});

test("what the scan can give to no name ends at Internals, and is drawn faint once a name of that file is pinned", async ({ page }) => {
  await open(page, { held: [PATHFIND] });
  const inside = card(page, PATHFIND).locator(".internals-row"), maybe = page.locator("#map-connections .thing-line--maybe");
  await expect(inside).toHaveCount(1);
  await expect(maybe).toHaveCount(0);
  await pressPin(page, PATHFIND, "findPath");
  const kept = await page.locator("#map-connections .thing-line").evaluateAll(all => all.map(line => ({ maybe: line.classList.contains("thing-line--maybe"), names: [(line as SVGElement).dataset.sourceSymbol, (line as SVGElement).dataset.targetSymbol] })));
  expect(kept.filter(({ maybe }) => maybe).length).toBeGreaterThan(0);
  for (const { maybe, names } of kept) expect(names.includes("findPath"), names.join(" with ")).toBe(!maybe);
  // Pinned itself, it is as sure as any name.
  await inside.locator(".symbol-label").hover();
  await press(page, inside.locator(".local-symbol-pin"));
  await expect(maybe).toHaveCount(0);
});

test("a name says how it stands to other types, without being pointed at", async ({ page }) => {
  await open(page, { held: [PATHFIND] });
  await page.mouse.move(720, 890);
  const badges = card(page, PATHFIND).locator('.symbol-row[data-symbol="findPath"] .type-badge');
  await expect(badges).toHaveText(["←", "→"]);
  for (const badge of await badges.all()) expect(await badge.evaluate(element => element.checkVisibility({ opacityProperty: true }))).toBe(true);
});

test("the map names every file that the held one uses or is used by, and no other", async ({ page }) => {
  await open(page, { held: [PATHFIND] });
  const { graph } = await (await page.request.get("/explorer-data.json")).json() as { graph: { files: Record<string, { codePath: string; outbound: string[] }> } };
  const files = Object.values(graph.files), own = files.find(file => file.codePath === PATHFIND)!;
  const touched = new Set([PATHFIND, ...own.outbound, ...files.filter(file => file.outbound.includes(PATHFIND)).map(file => file.codePath)]);
  await expect(page.locator("#map-container .thing-rest"), "none is only counted").toHaveCount(0);
  const named = await things(page).evaluateAll(all => all.flatMap(thing => [
    ...[...thing.querySelectorAll<HTMLElement>(".node-card[data-id]")].map(card => card.dataset.id!),
    ...[...thing.querySelectorAll<HTMLElement>(".thing-folder .thing-row:not(.thing-alone)")].map(row => row.dataset.key!)
  ]));
  expect([...named].sort()).toEqual([...touched].sort());
});

test("with many files of one folder held, its list still says files by name, and as many as any other list", async ({ page }) => {
  test.setTimeout(60_000);
  const view = "packages/explorer/src/client/views/localView/";
  await open(page, { held: ["controller", "branch-renderer", "thing-renderer", "wire-answers", "held-layout", "connections", "branches"].map(name => `${view}${name}.ts`) });
  const lists = await page.locator("#map-container .thing-folder").evaluateAll(all => all.map(element => ({
    folder: (element as HTMLElement).dataset.directory, named: element.querySelectorAll(".thing-row:not(.thing-rest)").length, counted: Number(/\d+/u.exec(element.querySelector(".thing-rest")?.textContent ?? "")?.[0] ?? 0)
  })));
  expect(lists.length).toBeGreaterThan(2);
  const most = Math.max(...lists.filter(({ counted }) => counted > 0).map(({ named }) => named));
  expect(lists.filter(({ named, counted }) => named === 0 || counted > 0 && named < most), JSON.stringify(lists)).toEqual([]);
});

test("two files that use each other are joined both ways, and no line one way lies on a line the other way", async ({ page }) => {
  const view = "packages/explorer/src/client/views/localView";
  const [one, other] = [`${view}/controller.ts`, `${view}/branch-renderer.ts`];
  await open(page, { held: [one, other] });
  const middles = await page.locator("#map-connections .thing-line").evaluateAll((all, [a, b]) => all.flatMap(path => {
    // A file that stands twice is told from its twin by what follows its path.
    const [sourceId, targetId] = ["sourceId", "targetId"].map(end => (path as SVGPathElement).dataset[end]!.split("\u0003")[0]);
    if (!(sourceId === a && targetId === b || sourceId === b && targetId === a)) return [];
    const at = (path as SVGPathElement).getPointAtLength((path as SVGPathElement).getTotalLength() / 2);
    return [{ way: `${targetId} to ${sourceId}`, x: at.x, y: at.y }];
  }), [one, other]);
  const [there, back] = [`${one} to ${other}`, `${other} to ${one}`].map(way => middles.filter(middle => middle.way === way));
  expect([there.length > 0, back.length > 0], "both ways").toEqual([true, true]);
  expect(Math.min(...there.flatMap(a => back.map(b => Math.hypot(a.x - b.x, a.y - b.y))))).toBeGreaterThan(2);
});

test("each method wears the light of the route it serves, beside its own name", async ({ page }) => {
  await open(page, { held: [GATEWAY] }, ESTATE);
  const row = (name: string) => card(page, GATEWAY).locator(`.symbol-row[data-symbol="${name}"]`);
  for (const [method, route] of [["Post", "POST api/payments"], ["Get", "GET api/payments/{paymentId}"]]) {
    await expect(row(method)).toHaveClass(/symbol-doorway/u);
    const badge = row(method).locator(".symbol-doorway-badge");
    // A route longer than the card has room for keeps its two ends, and says all of itself to the pointer.
    const [begin, end = ""] = (await badge.textContent())!.trim().split("\u2026");
    expect([begin.length > 6, route.startsWith(begin), route.endsWith(end)], `${begin} and ${end} of ${route}`).toEqual([true, true, true]);
    await expect(badge).toHaveAttribute("title", new RegExp(route.replace(/[{}/]/gu, "\\$&"), "u"));
    const [name, beside, pin] = [(await nameOn(page, GATEWAY, method).boundingBox())!, (await badge.boundingBox())!, (await row(method).locator(".symbol-anchor.outbound").boundingBox())!];
    expect(beside.x, "the route stands beside the name, not on it").toBeGreaterThanOrEqual(name.x + name.width);
    expect(pin.x, "and the pin stays at the card's edge").toBeGreaterThanOrEqual(beside.x + beside.width);
  }
  // A route leads to its own place on the board.
  await row("Get").locator(".symbol-doorway-badge").click();
  await expect(page.locator("#view-world.active .world-evidence")).toContainText("GET api/payments/{paymentId}");
});

test("a search for a method lands on its own line of the card", async ({ page }) => {
  await open(page, { held: [REQUEST] }, ESTATE);
  await choose(page, "subject", "GetPaymentAsync", { file: CLIENT, symbol: "GetPaymentAsync" });
  await localMapStill(page);
  const found = card(page, CLIENT).locator(".symbol-row.symbol-pinned-named");
  await expect(found.locator(".symbol-label")).toHaveText("GetPaymentAsync");
  await expect(found).toBeInViewport({ ratio: 0.99 });
  expect(linkOf(page).pins, "what was held stays held").toContain(REQUEST);
});

test("a file in a folder's list comes out beside it by the panel's pin, and the same pin takes it back; the folder's name shows all of it and folds again", async ({ page }) => {
  await open(page, { held: [SHARED] });
  const folder = list(page, "scripts/layout-lab"), row = folder.locator(".thing-row").first();
  const file = (await row.getAttribute("data-key"))!, before = await standing(page);
  await press(page, row);
  expectSame(await standing(page), before, "a press on its line moves nothing");
  await pinFromPanel(page);
  await expect(card(page, file)).toBeVisible();
  expect(linkOf(page).pins).toEqual([SHARED, file]);
  await expectNoOverlap(page);
  await pinFromPanel(page);
  expect(linkOf(page).pins).toEqual([SHARED]);
  expectSame(await standing(page), before, "after the same pin");
  const name = folderName(page, "scripts/layout-lab"), rows = await folder.locator(".thing-row").count();
  const slid = await press(page, name);
  expect(Math.abs(slid.x) + Math.abs(slid.y), "the pressed name keeps its place").toBeLessThanOrEqual(2);
  await expect(name).toHaveAttribute("aria-expanded", "true");
  expect(await folder.locator(".thing-row").count(), "every file by name").toBeGreaterThan(rows);
  await expectNoOverlap(page);
  await press(page, name);
  await expect(folder.locator(".thing-row")).toHaveCount(rows);
  expectSame(await standing(page), before, "after folding the folder");
});

test("every line of a gathered folder brings its file out by the panel's pin and stays where it is, and the same pin lets it go", async ({ page }) => {
  await open(page, { held: [SHARED] });
  const before = await standing(page), rows = page.locator('#map-container .thing-folder[data-directory="scripts/layout-lab"] .thing-row'), count = await rows.count();
  expect(count).toBeGreaterThan(2);
  for (let index = 0; index < count; index++) {
    // Holding one of the four once left too few to gather, and the folder went from under the pointer.
    const file = (await rows.nth(index).getAttribute("data-key"))!, row = page.locator(`#map-container .thing-folder .thing-row[data-key="${file}"]`).first();
    const box = (await row.boundingBox())!, at = { x: box.x + 20, y: box.y + box.height / 2 };
    await page.mouse.click(at.x, at.y);
    await pinFromPanel(page);
    expect(linkOf(page).pins, file).toHaveLength(2);
    await expect(row, `${file} is still named where it was pressed`).toHaveClass(/thing-open/);
    await expectNoOverlap(page);
    await pinFromPanel(page);
    expect(linkOf(page).pins, `${file} let go`).toHaveLength(1);
    expectSame(await standing(page), before, `after ${file}`);
    await page.keyboard.press("Escape");
  }
});

// Such a line once slid 227 to 618 px from the pointer (2026-12-23), so that the same press fell on something else.
for (const [held, pressed] of [
  [[SHARED], "packages/explorer/src/client/index.ts"],
  [[SHARED], "scripts/layout-lab/spatial.ts"],
  [["packages/engine/src/live-docs/processMark.ts"], "packages/engine/src/tooling/extractionCache.ts"],
  [["packages/engine/src/live-docs/heuristics/dom.ts", "packages/engine/src/tooling/workspaceProbes.ts"], "packages/engine/src/live-docs/adapters/webPaths.ts"]
] as const) test(`${pressed.split("/").pop()}, held beside ${held.map(file => file.split("/").pop()).join(" and ")}, comes out in view and leaves its line under the hand`, async ({ page }) => {
  await open(page, { held: [...held] });
  const before = await standing(page), row = page.locator(`#map-container .thing-folder .thing-row[data-key="${pressed}"]`).first(), box = (await row.boundingBox())!, at = { x: box.x + 20, y: box.y + box.height / 2 };
  await page.mouse.click(at.x, at.y);
  await pinFromPanel(page);
  expect(linkOf(page).pins).toHaveLength(held.length + 1);
  const now = (await row.boundingBox())!, came = (await card(page, pressed).boundingBox())!;
  expect(at.x > now.x && at.x < now.x + now.width && at.y > now.y && at.y < now.y + now.height, "its line is under the hand").toBe(true);
  // All of it, or its title, its author's words and its first names where the rest could only be shown by a slide.
  expect(came.x >= 0 && came.y >= 48 && came.x + came.width <= 1440 && came.y + Math.min(came.height, 180) <= 832, `in view: ${JSON.stringify(came)}`).toBe(true);
  await expectNoOverlap(page);
  await pinFromPanel(page);
  expect(linkOf(page).pins, "the same pin lets it go").toHaveLength(held.length);
  expectSame(await standing(page), before, "after the same pin");
});

test("a file higher than the window comes out with its beginning in view, and its line leaves the hand only where the file held before would leave the window", async ({ page }) => {
  const HIGH = "tests/e2e/still-picture.ts";
  await open(page, { held: [SHARED] });
  const before = await standing(page), row = page.locator(`#map-container .thing-folder .thing-row[data-key="${HIGH}"]`), box = (await row.boundingBox())!, at = { x: box.x + 20, y: box.y + box.height / 2 };
  await page.mouse.click(at.x, at.y);
  await pinFromPanel(page);
  const now = (await row.boundingBox())!, came = (await card(page, HIGH).boundingBox())!;
  expect(came.height, "higher than the window").toBeGreaterThan(784);
  expect(came.y >= 48 && came.y < 700, `its beginning is in view: ${came.y}`).toBe(true);
  const title = (await card(page, SHARED).locator(".node-title").boundingBox())!, slid = { x: now.x - box.x, y: now.y - box.y };
  expect(title.y >= 48 && title.y + title.height <= 832 && title.x + title.width > 0 && title.x < 1440, `the file held before is in view: ${JSON.stringify(title)}`).toBe(true);
  if (Math.hypot(slid.x, slid.y) > 2) expect(title.y - slid.y < 48 || title.y + title.height - slid.y > 816 || title.x + title.width - slid.x < 48 || title.x - slid.x > 1392, `it would not have been without the slide: ${JSON.stringify({ title, slid })}`).toBe(true);
  await pinFromPanel(page);
  expectSame(await standing(page), before, "after the same pin");
});

test("leaving a path puts back every thing and open name exactly where it stood", async ({ page }) => {
  await open(page, { held: [REQUEST] }, ESTATE);
  await press(page, signOn(page, REQUEST, "PaymentRequest"));
  await pressPin(page, GATEWAY, "Post");
  const before = await standing(page);
  await choose(page, "destination", "GatewayClient", { file: CLIENT });
  await expect(page.locator("#map-container .local-layout")).toHaveAttribute("data-picture", "path");
  await localMapStill(page);
  await page.locator("#search-destination-clear").click();
  await things(page).first().waitFor();
  await localMapStill(page);
  expectSame(await standing(page), before, "after the path");
});

for (const flipped of [false, true]) test(`a neighbour pinned on the left never shows an empty card while it grows${flipped ? ", mirrored too" : ""}`, async ({ page }) => {
  await open(page, { held: [PATHFIND] });
  if (flipped) { await page.getByRole("button", { name: /^Mirror/u }).click(); await localMapStill(page); }
  const middle = (await card(page, PATHFIND).boundingBox())!, left = await things(page).evaluateAll((all, before) => all.map(thing => ({ id: (thing.firstElementChild as HTMLElement).dataset.id, box: thing.getBoundingClientRect(), names: parseInt(thing.querySelector(".thing-more")?.textContent ?? "0", 10) }))
    .filter(({ id, box, names }) => id && box.right < before && box.top > 60 && box.bottom < 800 && names > 3).map(({ id }) => id!), middle.x);
  expect(left.length, "a file on the left that keeps names back").toBeGreaterThan(0);
  const file = left[0], before = (await card(page, file).boundingBox())!;
  await page.evaluate(id => {
    const seen: number[] = [];
    (window as unknown as { empty: number[] }).empty = seen;
    // How much of the card's title lies in the part of the card that is uncovered, on every frame.
    const look = (): void => {
      const card = document.querySelector<HTMLElement>(`#map-container .thing .node-card[data-id="${id}"]`), name = card?.querySelector(".local-file-name");
      if (card && name) {
        // A browser says no more of an inset's four sides than it must: the left one is the right one where it is left out.
        const sides = /inset\(([^)]*?)(?: round|\))/u.exec(getComputedStyle(card).clipPath)?.[1].split(" ") ?? ["0"], inset = sides[3] ?? sides[1] ?? sides[0], box = card.getBoundingClientRect(), text = name.getBoundingClientRect();
        const open = { left: box.left + parseFloat(inset) * box.width / card.offsetWidth, right: box.right };
        seen.push((Math.min(text.right, open.right) - Math.max(text.left, open.left)) / text.width);
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  }, file);
  await card(page, file).hover();
  await card(page, file).locator(".local-card-actions .pin-toggle, .local-card-actions button[aria-pressed]").first().click();
  await localMapStill(page);
  const after = (await card(page, file).boundingBox())!;
  expect(after.height / after.width, "it grew").toBeGreaterThan(before.height / before.width * 1.1);
  const shown = await page.evaluate(() => (window as unknown as { empty: number[] }).empty);
  expect(shown.length).toBeGreaterThan(10);
  expect(Math.min(...shown), "the least of its name in sight on any frame").toBeGreaterThan(0.95);
});

test("mirrored, a pin stays under the hand though its card grows, and the same press lets it go", async ({ page }) => {
  const ROUTES = "packages/engine/src/live-docs/pathfind.ts";
  await open(page, { held: [PATHFIND] });
  await page.getByRole("button", { name: /^Mirror/u }).click();
  await localMapStill(page);
  const before = await standing(page), pin = card(page, ROUTES).locator(".local-file-pin"), box = (await pin.boundingBox())!, at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await page.mouse.click(at.x, at.y);
  await localMapStill(page);
  const now = (await pin.boundingBox())!;
  expect(linkOf(page).pins).toHaveLength(2);
  expect((await standing(page))[ROUTES][3], "a card that grew").toBeGreaterThan(before[ROUTES][3] + 80);
  expect(at.x > now.x && at.x < now.x + now.width && at.y > now.y && at.y < now.y + now.height, "its pin is under the hand").toBe(true);
  await page.mouse.click(at.x, at.y);
  await localMapStill(page);
  expect(linkOf(page).pins).toHaveLength(1);
  expectSame(await standing(page), before, "after the same press");
});

test("mirrored, uses and users change sides, and a pressed name still keeps its place", async ({ page }) => {
  await open(page, { held: [GATEWAY] }, ESTATE);
  const sides = async () => { const all = await standing(page), at = (id: string) => all[id][0]; return at(REQUEST) < at(GATEWAY); };
  expect(await sides(), "what it uses stands on the left").toBe(true);
  await page.getByRole("button", { name: /^Mirror/u }).click();
  await localMapStill(page);
  expect(await sides()).toBe(false);
  const slid = await press(page, signOn(page, GATEWAY, "PaymentsController"));
  expect(Math.abs(slid.x)).toBeLessThanOrEqual(1);
  await expect(sheet(page, `${GATEWAY}#PaymentsController`)).toBeInViewport({ ratio: 0.99 });
  await expectNoOverlap(page);
});

test("by keyboard a name holds its light and the focus goes into the panel, where it is pinned and let go; Escape goes back to the name; its sign opens and closes it", async ({ page }) => {
  await open(page, { held: [REQUEST] }, ESTATE);
  const name = nameOn(page, REQUEST, "PaymentRequest"), sign = signOn(page, REQUEST, "PaymentRequest"), opened = sheet(page, `${REQUEST}#PaymentRequest`), before = await standing(page);
  // The keyboard comes to the name as a person's does, so that its focus shows.
  await sign.focus();
  await page.keyboard.press("Shift+Tab");
  while (!await name.evaluate(element => element === document.activeElement)) await page.keyboard.press("Shift+Tab");
  await expect(name).toHaveAttribute("aria-pressed", "false");
  await page.keyboard.press("Enter");
  await expect(page.locator("#small-panel")).toBeFocused();
  await expect(name).toHaveAttribute("aria-pressed", "true");
  expectSame(await standing(page), before, "a held light moves nothing");
  await page.keyboard.press("Tab");
  await expect(panelPin(page)).toBeFocused();
  for (const pin of [rowAddress(REQUEST, "PaymentRequest"), REQUEST]) {
    await page.keyboard.press("Enter");
    await localMapStill(page);
    expect(linkOf(page).pins).toEqual([pin]);
    await expect(panelPin(page), "the focus stays on the pin").toBeFocused();
  }
  await page.keyboard.press("Escape");
  await expect(page.locator("#small-panel")).toBeHidden();
  await expect(name).toBeFocused();
  await sign.focus();
  await expect(sign).toHaveAttribute("aria-expanded", "false");
  await page.keyboard.press("Enter");
  await expect(opened).toBeVisible();
  await localMapStill(page);
  await expect(sign).toHaveAttribute("aria-expanded", "true");
  await opened.locator(".thing-name").focus();
  await page.keyboard.press("Enter");
  await expect(opened).toHaveCount(0);
  await expect(sign, "closing a sheet gives the focus back to the sign that opened it").toBeFocused();
});

test("the picture never makes a name too small to read by itself, and far out a name is text or nothing", async ({ page }) => {
  await open(page, { held: [SHARED, PATHFIND, "packages/explorer/src/client/graph-helpers.ts"] });
  const size = (selector: string) => page.locator(selector).first().evaluate(element =>
    parseFloat(getComputedStyle(element).fontSize) * new DOMMatrix(getComputedStyle(document.querySelector("#map-viewport")!).transform).a);
  expect(await size("#map-container .thing--held .symbol-label"), "three held files").toBeGreaterThanOrEqual(9);
  await page.mouse.move(720, 450);
  // As far as the picture is still read: from there on one steps back from it, out to the board (passage.spec.ts).
  const map = page.locator("#view-map");
  for (let index = 0; index < 30 && !await map.evaluate(view => view.hasAttribute("data-stepped-back")); index++) { await page.mouse.wheel(0, 120); await page.waitForTimeout(220); }
  await page.mouse.wheel(0, -120);
  await localMapStill(page);
  await expect(map).not.toHaveAttribute("data-stepped-back");
  await expect(page.locator("#map-container .symbol-row").first()).toBeHidden();
  await expect(card(page, SHARED).locator(".local-file-name")).toBeVisible();
  expect(await size("#map-container .thing--held .local-file-name"), "the titles stay").toBeGreaterThanOrEqual(8);
});

test("every folder of what is here is drawn round all of it and nothing else, from the one everything has in common", async ({ page }) => {
  for (const [held, base] of [[SHARED, "/"], [GATEWAY, ESTATE]] as const) for (const flipped of [false, true]) {
    await open(page, { held: [held] }, base);
    if (flipped) { await page.getByRole("button", { name: /^Mirror/u }).click(); await localMapStill(page); }
    const found = await page.evaluate(() => {
      const cards = [...document.querySelectorAll<HTMLElement>("#map-container .things > .thing > *")].map(card => ({ folder: card.dataset.directory ?? card.dataset.id!.split("/").slice(0, -1).join("/"), box: card.getBoundingClientRect() }));
      return [...document.querySelectorAll<HTMLElement>("#map-container .thing-outline")].map(outline => {
        const shape = outline.querySelector<SVGPathElement>(".local-membrane-shape")!, matrix = shape.getScreenCTM()!.inverse(), folder = outline.dataset.directory!;
        const corners = ({ box }: typeof cards[number]) => [box.left + 1, box.right - 1].flatMap(x => [box.top + 1, box.bottom - 1].map(y => shape.isPointInFill(new DOMPoint(x, y).matrixTransform(matrix))));
        const own = cards.filter(card => folder === "" || card.folder === folder || card.folder.startsWith(`${folder}/`)), others = cards.filter(card => !own.includes(card));
        return { folder, name: outline.querySelector(".local-directory-handle")!.textContent, all: own.length === cards.length, own: own.length, out: own.filter(card => corners(card).includes(false)).map(card => card.folder), in: others.filter(card => corners(card).includes(true)).map(card => card.folder) };
      });
    });
    expect(found.length, "folders in folders").toBeGreaterThan(3);
    expect(found[0].all, "the first goes round everything here").toBe(true);
    for (const { folder, name, own, out, in: strangers } of found) {
      expect({ out, strangers }, folder).toEqual({ out: [], strangers: [] });
      expect(own, folder).toBeGreaterThan(0);
      if (folder) expect(folder.endsWith(name!), `${name} is the way to ${folder}`).toBe(true);
    }
  }
});

test("a line that pointing at a name brings stays in the folder of both its files, between the two cards, and leaves the card's buttons to be pressed", async ({ page }) => {
  await open(page, { held: ["PaymentService/PaymentService.cs"] }, ESTATE);
  await nameOn(page, REQUEST, "PaymentRequest").hover();
  const brought = page.locator(`.thing-line[data-target-id="${REQUEST}"][data-source-id="Contracts/IPaymentService.cs"]`);
  await expect(brought).toHaveCount(1);
  // The owner's "odd loop" of 2026-12-24: it ran over the top of the folder that holds both files.
  const [home, upper, lower] = [(await outline(page, "Contracts").locator(".local-membrane-shape").boundingBox())!, (await card(page, "Contracts/IPaymentService.cs").boundingBox())!, (await card(page, REQUEST).boundingBox())!];
  const points = await brought.evaluate((path: SVGPathElement) => { const matrix = path.getScreenCTM()!; return Array.from({ length: 200 }, (_, step) => { const { x, y } = path.getPointAtLength(step / 199 * path.getTotalLength()).matrixTransform(matrix); return [x, y] as const; }); });
  expect(points.filter(([x, y]) => x < home.x || x > home.x + home.width || y < home.y || y > home.y + home.height)).toEqual([]);
  const middle = points.filter(([x]) => Math.abs(x - upper.x - upper.width / 2) < 20).map(([, y]) => y);
  expect(middle.length).toBeGreaterThan(0);
  expect(middle.every(y => y > upper.y + upper.height && y < lower.y), "it passes between the two cards").toBe(true);
  await card(page, REQUEST).locator(".local-file-pin").click();
  await expect(card(page, REQUEST).locator(".local-file-pin")).toHaveAttribute("aria-pressed", "true");
});

test("a press on a folder's name brings out the rest of it, which stays while a file in it is held; the same presses put everything back as it stood", async ({ page }) => {
  await open(page, { held: [REQUEST] }, ESTATE);
  const name = folderName(page, "Contracts"), folder = list(page, "Contracts"), before = await standing(page);
  await expect(name).toHaveAttribute("aria-expanded", "false");
  const slid = await press(page, name);
  expect(Math.abs(slid.x) + Math.abs(slid.y), "the pressed name keeps its place").toBeLessThanOrEqual(2);
  await expect(folder).toBeInViewport({ ratio: 0.99 });
  await expect(name).toHaveAttribute("aria-expanded", "true");
  await expectNoOverlap(page);
  await press(page, folder.locator('.thing-row[data-key="Contracts/PaymentQuery.cs"]'));
  await pinFromPanel(page);
  expect(linkOf(page).pins).toEqual([REQUEST, "Contracts/PaymentQuery.cs"]);
  await expect(folder, "what was asked for stays as more is held").toBeVisible();
  await pinFromPanel(page);
  await press(page, name);
  await expect(folder).toHaveCount(0);
  expectSame(await standing(page), before, "after the same presses");
});

// The Explorer stopped here on 2026-12-24, where the first trial of the outlines was on show.
test("a file held out of its folder's list while a service of that folder is held stands in the same outline", async ({ page }) => {
  const SERVICE = "PaymentService/PaymentService.cs", PROJECT = "PaymentService/PaymentService.csproj";
  await open(page, { held: [SERVICE] }, ESTATE);
  await press(page, folderName(page, "PaymentService"));
  await press(page, list(page, "PaymentService").locator(`.thing-row[data-key="${PROJECT}"]`));
  await pinFromPanel(page);
  await expect(card(page, PROJECT)).toBeVisible();
  const round = (await outline(page, "PaymentService").locator(".local-membrane-shape").boundingBox())!;
  for (const file of [SERVICE, PROJECT]) {
    const box = (await card(page, file).boundingBox())!;
    expect(box.x > round.x && box.y > round.y && box.x + box.width < round.x + round.width && box.y + box.height < round.y + round.height, file).toBe(true);
  }
  await expectNoOverlap(page);
});

test("a folder of many files comes out as a table beside the card it holds, with its first names in view", async ({ page }) => {
  const FEW = "tests/e2e/link-state.ts";
  await open(page, { held: [FEW] });
  await press(page, folderName(page, "tests/e2e"));
  const all = (await list(page, "tests/e2e").boundingBox())!, from = (await card(page, FEW).boundingBox())!;
  const names = await list(page, "tests/e2e").locator(".thing-row").evaluateAll(rows => rows.map(row => { const { left, top } = row.getBoundingClientRect(); return `${Math.round(left)} ${Math.round(top)}`; }));
  expect(names.length).toBeGreaterThan(100);
  expect(new Set(names).size, "each name in a place of its own").toBe(names.length);
  expect(new Set(names.map(name => name.split(" ")[0])).size, "in columns, never a pillar").toBeGreaterThanOrEqual(3);
  expect(all.x + all.width, "every column in view").toBeLessThanOrEqual(1440);
  expect(all.y, "from its first line").toBeGreaterThanOrEqual(48);
  expect(from.x >= 0 && from.y >= 48 && from.y + from.height <= 832, "and the card beside it").toBe(true);
  await expectNoOverlap(page);
});

test("a folder in a folder opens out of its line, and goes back in by its own name", async ({ page }) => {
  await open(page, { held: [SHARED] });
  const CLIENT_FOLDER = "packages/explorer/src/client", before = await standing(page);
  await press(page, folderName(page, CLIENT_FOLDER));
  const line = list(page, CLIENT_FOLDER).locator(".thing-row[data-copy-directory]").first(), INNER = (await line.getAttribute("data-key"))!;
  await press(page, line);
  await expect(list(page, INNER)).toBeInViewport({ ratio: 0.99 });
  await expect(outline(page, INNER), "with an outline of its own").toBeVisible();
  await expectNoOverlap(page);
  // It goes with its name, so there is nothing left under the hand to measure.
  await folderName(page, INNER).click();
  await expect(outline(page, INNER)).toHaveCount(0);
  await localMapStill(page);
  await press(page, folderName(page, CLIENT_FOLDER));
  expect(Object.keys(await standing(page)).sort()).toEqual(Object.keys(before).sort());
});

test("an open name says how it closes: a sign beside its title and where it was pressed, and a cross at its corner", async ({ page }) => {
  await open(page, { held: [REQUEST] }, ESTATE);
  const sign = signOn(page, REQUEST, "PaymentRequest"), opened = sheet(page, `${REQUEST}#PaymentRequest`);
  await expect(sign, "it says what it will do").toHaveAttribute("title", "What PaymentRequest is made of");
  await press(page, sign);
  await page.mouse.move(720, 890);
  await expect(sign, "and stays while it is open").toHaveCSS("opacity", "1");
  await expect(sign).toHaveAttribute("title", "Close PaymentRequest");
  await expect(opened.locator(".thing-name .thing-sign")).toBeVisible();
  await opened.hover();
  await opened.getByRole("button", { name: "Close PaymentRequest", exact: true }).last().click();
  await expect(opened).toHaveCount(0);
});

test("a folder opened beside what is held shows its files without letting go of it", async ({ page }) => {
  const FOLDER = "PaymentService", SERVICE = "PaymentService/PaymentService.cs";
  await open(page, { held: [SERVICE, folderAddress(FOLDER)] }, ESTATE);
  const folder = list(page, FOLDER);
  await expect(folderName(page, FOLDER)).toHaveAttribute("aria-expanded", "true");
  await expect(folder.locator(`.thing-row[data-key="${SERVICE}"]`), "what stands as a card is not said twice").toHaveCount(0);
  await folder.locator('.thing-row[data-key="PaymentService/PaymentService.csproj"]').click();
  await pinFromPanel(page);
  expect(linkOf(page).pins, "another file of the same folder, by mouse alone").toEqual([SERVICE, "PaymentService/PaymentService.csproj"]);
  await expect(card(page, SERVICE)).toBeVisible();
  await expectNoOverlap(page);
});
