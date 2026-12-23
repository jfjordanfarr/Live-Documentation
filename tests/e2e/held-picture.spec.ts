import { expect, test, type Locator, type Page } from "@playwright/test";

import { folderAddress, type LinkAsk, linkCode, linkOf, rowAddress } from "./link-state";
import { choose } from "./search-bar";
import { localMapStill } from "./still-picture";

/**
 * The 2D map while something is held (2026-12-22): a name opens into what it is made of as a card of its own, beside
 * what it came out of, as deep as the types go; what a person pressed stays under the pointer; nothing ever overlaps;
 * and the same press again puts everything back where it stood. Each case walks one of those promises on a real scan.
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
const sheet = (page: Page, key: string) => page.locator(`#map-container .thing-sheet[data-sheet="${key}"]`);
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

/** Press where a person would, and say how far the thing pressed then stands from the pointer's own place. */
async function press(page: Page, target: Locator): Promise<{ x: number; y: number }> {
  const before = (await target.boundingBox())!;
  await page.mouse.click(before.x + Math.min(before.width / 2, 24), before.y + before.height / 2);
  await localMapStill(page);
  const after = (await target.boundingBox())!;
  return { x: after.x - before.x, y: after.y - before.y };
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
  const pressed = [nameOn(page, SHARED, "ExplorerGraphPayload"), ...way.map((_, index) => line(page, [root, ...way.slice(0, index + 1)].join("/")))];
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
  await expect(line(page, `${root}/${way.join("/")}/typeName`), "a plain type is a last word, and no button").toHaveJSProperty("tagName", "DIV");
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
  const boxes = Object.values(await standing(page)), bar = (await page.locator("#map-viewport").boundingBox())!;
  expect(Math.min(...boxes.map(([, top]) => top)) - bar.y, "what opens grows down, so an arrival leaves its room below").toBeLessThan(60);
  const before = await standing(page);
  await page.reload();
  await things(page).first().waitFor();
  await localMapStill(page);
  expectSame(await standing(page), before, "after a reload");
});

test("a held file says every name in short columns, a neighbour says the names that matter and keeps the rest as cells", async ({ page }) => {
  const FILE = "packages/engine/src/live-docs/pathfind.ts";
  await open(page, { held: [FILE] });
  const held = card(page, FILE), rows = held.locator(".symbol-row");
  expect(await rows.count(), "a file of many names").toBeGreaterThan(26);
  await expect(held.locator(".thing-cell")).toHaveCount(0);
  const tops = await rows.evaluateAll(all => new Set(all.map(row => Math.round((row as HTMLElement).getBoundingClientRect().top))).size);
  expect(tops, "the names stand in columns, never one tall list").toBeLessThan(await rows.count() / 2);
  const cells = page.locator("#map-container .thing--file:not(.thing--held) .thing-cell, #map-container .thing--folder .thing-cell");
  expect(await cells.count()).toBeGreaterThan(0);
  await expect(cells.first(), "a cell says what it stands for").toHaveAttribute("title", /\S/u);
  // A cell is smaller than a finger: all of a card's cells are one button, which brings every name forward.
  const near = page.locator("#map-container .thing--file:not(.thing--held)").filter({ has: page.locator(".thing-cells") }).first();
  const file = await near.locator(".node-card").getAttribute("data-id");
  await near.locator(".thing-cells").press("Enter");
  await localMapStill(page);
  await expect(card(page, file!).locator(".thing-cell")).toHaveCount(0);
  expect(linkOf(page).pins).toEqual([FILE, file]);
});

test("one line joins two things until a name is pointed at, whose own lines and ends then stand out", async ({ page }) => {
  await open(page, { held: [REQUEST] }, ESTATE);
  const pairs = () => page.locator("#map-connections .thing-line").evaluateAll(all => all.map(path => {
    const { sourceId, targetId } = (path as SVGElement).dataset;
    return JSON.stringify([targetId, sourceId]);
  }));
  const drawn = await pairs();
  expect(drawn.length).toBeGreaterThan(2);
  expect(new Set(drawn).size, "no pair is drawn twice").toBe(drawn.length);
  await expect(page.locator("#map-connections .thing-thread")).toHaveCount(0);
  const name = nameOn(page, GATEWAY, "PaymentsController");
  await name.hover();
  await expect(page.locator("#map-connections .thing-thread").first()).toBeVisible();
  await expect(card(page, REQUEST).locator('.symbol-row[data-symbol="PaymentRequest"]')).toHaveClass(/thing-lit/u);
  await expect(page.locator("#map-connections .thing-line--faint").first(), "what it does not touch steps back").toBeAttached();
});

test("the map names every file that the held one uses or is used by, and no other", async ({ page }) => {
  await open(page, { held: [PATHFIND] });
  const { graph } = await (await page.request.get("/explorer-data.json")).json() as { graph: { files: Record<string, { codePath: string; outbound: string[] }> } };
  const files = Object.values(graph.files), own = files.find(file => file.codePath === PATHFIND)!;
  const touched = new Set([PATHFIND, ...own.outbound, ...files.filter(file => file.outbound.includes(PATHFIND)).map(file => file.codePath)]);
  const named = await things(page).evaluateAll(all => all.flatMap(thing => [
    ...[...thing.querySelectorAll<HTMLElement>(".node-card[data-id]")].map(card => card.dataset.id!),
    ...[...thing.querySelectorAll<HTMLElement>(".thing-folder :is(.thing-row, .thing-cell):not(.thing-alone)")].map(row => row.dataset.key!)
  ]));
  expect([...named].sort()).toEqual([...touched].sort());
});

test("two files that use each other are joined by two lines, one each way, that do not lie on each other", async ({ page }) => {
  const view = "packages/explorer/src/client/views/localView";
  const [one, other] = [`${view}/controller.ts`, `${view}/branch-renderer.ts`];
  await open(page, { held: [one, other] });
  const middles = await page.locator("#map-connections .thing-line").evaluateAll((all, [a, b]) => all.flatMap(path => {
    const { sourceId, targetId } = (path as SVGPathElement).dataset;
    if (!(sourceId === a && targetId === b || sourceId === b && targetId === a)) return [];
    const at = (path as SVGPathElement).getPointAtLength((path as SVGPathElement).getTotalLength() / 2);
    return [{ way: `${targetId} to ${sourceId}`, x: at.x, y: at.y }];
  }), [one, other]);
  expect(new Set(middles.map(({ way }) => way)).size, "one line each way").toBe(2);
  expect(middles).toHaveLength(2);
  expect(Math.hypot(middles[0].x - middles[1].x, middles[0].y - middles[1].y)).toBeGreaterThan(5);
});

test("a class wears the light of the methods it serves, and so does each method once it is open", async ({ page }) => {
  await open(page, { held: [GATEWAY] }, ESTATE);
  const row = card(page, GATEWAY).locator('.symbol-row[data-symbol="PaymentsController"]'), badge = row.locator(".symbol-doorway-badge");
  await expect(row).toHaveClass(/symbol-doorway/u);
  await expect(badge).toContainText("POST api/payments");
  await expect(badge).toContainText("+1 route");
  const [name, beside] = [(await nameOn(page, GATEWAY, "PaymentsController").boundingBox())!, (await badge.boundingBox())!];
  expect(beside.x, "the route stands beside the name, not on it").toBeGreaterThanOrEqual(name.x + name.width);
  await press(page, nameOn(page, GATEWAY, "PaymentsController"));
  for (const method of ["Post", "Get"]) await expect(line(page, `${GATEWAY}#PaymentsController/${method}`)).toHaveClass(/symbol-doorway/u);
  // Each route leads to its own place on the board.
  await badge.click();
  await page.getByRole("menuitem", { name: "GET api/payments/{paymentId}" }).click();
  await expect(page.locator("#view-world.active .world-evidence")).toContainText("GET api/payments/{paymentId}");
});

test("a search for a method lands on its line inside its class", async ({ page }) => {
  await open(page, { held: [REQUEST] }, ESTATE);
  await choose(page, "subject", "GetPaymentAsync", { file: CLIENT, symbol: "GetPaymentAsync" });
  await localMapStill(page);
  const found = page.locator('#map-container .thing-sheet .thing-row.thing-pinned', { hasText: "GetPaymentAsync" });
  await expect(found).toHaveCount(1);
  await expect(found).toBeInViewport({ ratio: 0.99 });
  expect(linkOf(page).pins, "what was held stays held").toContain(REQUEST);
});

test("a file in a folder's card comes out beside it, and the same press takes it back; the folder's name shows all of it and folds again", async ({ page }) => {
  await open(page, { held: [PATHFIND] });
  const folder = page.locator("#map-container .thing-folder").first(), row = folder.locator(".thing-row").first();
  const file = (await row.getAttribute("data-key"))!, before = await standing(page);
  await press(page, row);
  await expect(card(page, file)).toBeVisible();
  expect(linkOf(page).pins).toEqual([PATHFIND, file]);
  await expectNoOverlap(page);
  await press(page, page.locator(`#map-container .thing-folder .thing-row[data-key="${file}"]`).first());
  expect(linkOf(page).pins).toEqual([PATHFIND]);
  expectSame(await standing(page), before, "after the same press");
  const name = folder.locator(".thing-name"), rows = await folder.locator(".thing-row").count();
  await press(page, name);
  await expect(name).toHaveAttribute("aria-expanded", "true");
  expect(await folder.locator(".thing-row").count(), "every file by name").toBeGreaterThan(rows);
  await expectNoOverlap(page);
  await press(page, name);
  await expect(folder.locator(".thing-row")).toHaveCount(rows);
  expectSame(await standing(page), before, "after folding the folder");
});

test("every line of a gathered folder holds its file and, pressed again in the same place, lets it go", async ({ page }) => {
  await open(page, { held: [REQUEST] }, ESTATE);
  const before = await standing(page), rows = page.locator("#map-container .thing-folder .thing-row"), count = await rows.count();
  expect(count).toBeGreaterThan(2);
  for (let index = 0; index < count; index++) {
    // Holding one of the four once left too few to gather, and the folder went from under the pointer.
    const file = (await rows.nth(index).getAttribute("data-key"))!, row = page.locator(`#map-container .thing-folder .thing-row[data-key="${file}"]`).first();
    const box = (await row.boundingBox())!, at = { x: box.x + 20, y: box.y + box.height / 2 };
    await page.mouse.click(at.x, at.y);
    await localMapStill(page);
    expect(linkOf(page).pins, file).toHaveLength(2);
    await expect(row, `${file} is still named where it was pressed`).toHaveClass(/thing-open/);
    await expectNoOverlap(page);
    await page.mouse.click(at.x, at.y);
    await localMapStill(page);
    expect(linkOf(page).pins, `${file} let go`).toHaveLength(1);
    expectSame(await standing(page), before, `after ${file}`);
  }
});

// Each of these once slid 227 to 618 px from the pointer (2026-12-23), so that the same press fell on something else.
for (const [held, pressed] of [
  [["packages/engine/src/tooling/nodeGrammars.ts"], "packages/engine/src/tooling/cliBundle.ts"],
  [["packages/engine/src/live-docs/processMark.ts"], "packages/engine/src/tooling/extractionCache.ts"],
  [["packages/explorer/src/shared/template.html"], "packages/explorer/src/client/index.ts"],
  [["packages/engine/src/live-docs/heuristics/dom.ts", "packages/engine/src/tooling/workspaceProbes.ts"], "packages/engine/src/tooling/pathUtils.ts"]
] as const) test(`${pressed.split("/").pop()}, held beside ${held.map(file => file.split("/").pop()).join(" and ")}, comes out in view and leaves its line under the hand`, async ({ page }) => {
  await open(page, { held: [...held] });
  const before = await standing(page), row = page.locator(`#map-container .thing-folder .thing-row[data-key="${pressed}"]`).first(), box = (await row.boundingBox())!, at = { x: box.x + 20, y: box.y + box.height / 2 };
  await page.mouse.click(at.x, at.y);
  await localMapStill(page);
  expect(linkOf(page).pins).toHaveLength(held.length + 1);
  const now = (await row.boundingBox())!, came = (await card(page, pressed).boundingBox())!;
  expect(at.x > now.x && at.x < now.x + now.width && at.y > now.y && at.y < now.y + now.height, "its line is under the hand").toBe(true);
  expect(came.x >= 0 && came.y >= 48 && came.x + came.width <= 1440 && came.y + came.height <= 832, `in view: ${JSON.stringify(came)}`).toBe(true);
  await expectNoOverlap(page);
  await page.mouse.click(at.x, at.y);
  await localMapStill(page);
  expect(linkOf(page).pins, "the same press lets it go").toHaveLength(held.length);
  expectSame(await standing(page), before, "after the same press");
});

test("leaving a path puts back every thing and open name exactly where it stood", async ({ page }) => {
  await open(page, { held: [REQUEST] }, ESTATE);
  await press(page, nameOn(page, REQUEST, "PaymentRequest"));
  await press(page, nameOn(page, GATEWAY, "PaymentsController"));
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
  const middle = (await card(page, PATHFIND).boundingBox())!, left = await things(page).evaluateAll((all, before) => all.map(thing => ({ id: (thing.firstElementChild as HTMLElement).dataset.id, box: thing.getBoundingClientRect(), names: thing.querySelectorAll(".thing-cell").length }))
    .filter(({ id, box, names }) => id && box.right < before && names > 3).map(({ id }) => id!), middle.x);
  expect(left.length, "a file on the left that keeps names back").toBeGreaterThan(0);
  const file = left[0], before = (await card(page, file).boundingBox())!;
  await page.evaluate(id => {
    const seen: number[] = [];
    (window as unknown as { empty: number[] }).empty = seen;
    // How much of the card's title lies in the part of the card that is uncovered, on every frame.
    const look = (): void => {
      const card = document.querySelector<HTMLElement>(`#map-container .thing .node-card[data-id="${id}"]`), name = card?.querySelector(".local-file-name");
      if (card && name) {
        const [, , , inset = "0"] = /inset\(([^ ]+) ([^ ]+) ([^ ]+) ([^ )]+)/.exec(getComputedStyle(card).clipPath)?.slice(1) ?? [], box = card.getBoundingClientRect(), text = name.getBoundingClientRect();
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
  expect((await card(page, file).boundingBox())!.width, "it grew").toBeGreaterThan(before.width * 1.1);
  const shown = await page.evaluate(() => (window as unknown as { empty: number[] }).empty);
  expect(shown.length).toBeGreaterThan(10);
  expect(Math.min(...shown), "the least of its name in sight on any frame").toBeGreaterThan(0.95);
});

test("mirrored, a pin stays under the hand though its card grows away from it, and the same press lets it go", async ({ page }) => {
  const STORED = "packages/stored-form/src/storedForm.ts";
  await open(page, { held: ["tests/e2e/blank-scanner-download.spec.ts"] });
  await page.getByRole("button", { name: /^Mirror/u }).click();
  await localMapStill(page);
  const before = await standing(page), pin = card(page, STORED).locator(".local-file-pin"), box = (await pin.boundingBox())!, at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await page.mouse.click(at.x, at.y);
  await localMapStill(page);
  const now = (await pin.boundingBox())!;
  expect(linkOf(page).pins).toHaveLength(2);
  expect((await standing(page))[STORED][2], "a card that grew").toBeGreaterThan(before[STORED][2] + 100);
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
  const slid = await press(page, nameOn(page, GATEWAY, "PaymentsController"));
  expect(Math.abs(slid.x)).toBeLessThanOrEqual(1);
  await expect(sheet(page, `${GATEWAY}#PaymentsController`)).toBeInViewport({ ratio: 0.99 });
  await expectNoOverlap(page);
});

test("by keyboard a name opens and closes, and the focus stays on it", async ({ page }) => {
  await open(page, { held: [REQUEST] }, ESTATE);
  const name = nameOn(page, REQUEST, "PaymentRequest"), opened = sheet(page, `${REQUEST}#PaymentRequest`);
  await name.focus();
  await expect(name).toHaveAttribute("aria-expanded", "false");
  await page.keyboard.press("Enter");
  await expect(opened).toBeVisible();
  await localMapStill(page);
  await expect(name).toBeFocused();
  await expect(name).toHaveAttribute("aria-expanded", "true");
  await opened.locator(".thing-name").focus();
  await page.keyboard.press("Enter");
  await expect(opened).toHaveCount(0);
  await expect(name, "closing a sheet gives the focus back to its name").toBeFocused();
});

test("the picture never makes a name too small to read by itself, and far out a name is text or nothing", async ({ page }) => {
  await open(page, { held: [SHARED, PATHFIND, "packages/explorer/src/client/graph-helpers.ts"] });
  const size = (selector: string) => page.locator(selector).first().evaluate(element =>
    parseFloat(getComputedStyle(element).fontSize) * new DOMMatrix(getComputedStyle(document.querySelector("#map-viewport")!).transform).a);
  expect(await size("#map-container .thing--held .symbol-label"), "three held files").toBeGreaterThanOrEqual(9);
  await page.mouse.move(720, 450);
  for (let index = 0; index < 30; index++) { await page.mouse.wheel(0, 120); await page.waitForTimeout(20); }
  await localMapStill(page);
  await expect(page.locator("#map-container .symbol-row").first()).toBeHidden();
  await expect(card(page, SHARED).locator(".local-file-name")).toBeVisible();
  expect(await size("#map-container .thing--held .local-file-name"), "the titles stay").toBeGreaterThanOrEqual(8);
});

test("the folder beside a card's title comes out below it, and stays while a file in it is held; the same press puts both back as they stood", async ({ page }) => {
  await open(page, { held: [REQUEST] }, ESTATE);
  const above = card(page, REQUEST).locator(".thing-above"), folder = page.locator('#map-container .thing-folder[data-directory="Contracts"]');
  const before = await standing(page);
  await expect(above).toHaveAttribute("aria-expanded", "false");
  const slid = await press(page, above);
  expect(Math.abs(slid.x) + Math.abs(slid.y), "the pressed name keeps its place").toBeLessThanOrEqual(2);
  await expect(folder).toBeInViewport({ ratio: 0.99 });
  await expect(above).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator("#map-connections .thing-tie--folder"), "tied to the name it came out of").toHaveCount(1);
  await expectNoOverlap(page);
  await press(page, folder.locator('.thing-row[data-key="Contracts/PaymentQuery.cs"]'));
  expect(linkOf(page).pins).toEqual([REQUEST, "Contracts/PaymentQuery.cs"]);
  await expect(folder, "what was asked for stays as more is held").toBeVisible();
  await press(page, folder.locator('.thing-row[data-key="Contracts/PaymentQuery.cs"]'));
  await press(page, above);
  await expect(folder).toHaveCount(0);
  expectSame(await standing(page), before, "after the same presses");
});

test("the folder beside a card's title, where it stands already among what the file touches, opens there, and the same press puts it back", async ({ page }) => {
  await open(page, { held: [PATHFIND] });
  const above = card(page, PATHFIND).locator(".thing-above"), folder = page.locator('#map-container .thing-folder[data-directory="packages/explorer/src/client"]');
  const before = await standing(page), few = await folder.locator(".thing-row").count();
  await press(page, above);
  expect(await folder.locator(".thing-row").count(), "all that is in it").toBeGreaterThan(few);
  await expect(above).toHaveAttribute("aria-expanded", "true");
  await press(page, above);
  await expect(folder.locator(".thing-row")).toHaveCount(few);
  await expect(above).toHaveAttribute("aria-expanded", "false");
  expectSame(await standing(page), before, "after the same press");
});

test("a folder of many files comes out as a table, whole in view with the card it came out of", async ({ page }) => {
  const FEW = "tests/e2e/browser-launch.ts";
  await open(page, { held: [FEW] });
  await press(page, card(page, FEW).locator(".thing-above"));
  const folder = page.locator('#map-container .thing-folder[data-directory="tests/e2e"]'), all = (await folder.boundingBox())!, from = (await card(page, FEW).boundingBox())!;
  expect(await folder.locator(".thing-row").count()).toBeGreaterThan(100);
  expect(all.width, "wider than it is high").toBeGreaterThan(all.height);
  for (const box of [all, from]) expect(box.x >= 0 && box.y >= 48 && box.x + box.width <= 1440 && box.y + box.height <= 832, JSON.stringify(box)).toBe(true);
});

test("a folder in a folder comes out in view, tied to its line, and goes back in with the one it came out of", async ({ page }) => {
  await open(page, { held: [PATHFIND] });
  const CLIENT_FOLDER = "packages/explorer/src/client", INNER = `${CLIENT_FOLDER}/bootstrap`;
  const folder = page.locator(`#map-container .thing-folder[data-directory="${CLIENT_FOLDER}"]`), inner = page.locator(`#map-container .thing-folder[data-directory="${INNER}"]`);
  const before = await standing(page);
  await press(page, folder.locator(".thing-name"));
  await press(page, folder.locator(`.thing-row[data-key="${INNER}"]`));
  await expect(inner).toBeInViewport({ ratio: 0.99 });
  await expect(page.locator("#map-connections .thing-tie--folder")).toHaveCount(1);
  await expectNoOverlap(page);
  await inner.hover();
  await inner.locator(".local-file-close").click();
  await localMapStill(page);
  await expect(inner).toHaveCount(0);
  await press(page, folder.locator(`.thing-row[data-key="${INNER}"]`));
  await press(page, folder.locator(".thing-name"));
  await expect(inner, "what came out of a folder goes back in with it").toHaveCount(0);
  expect(Object.keys(await standing(page)).sort()).toEqual(Object.keys(before).sort());
});

test("an open name says how it closes: a sign beside its title and where it was pressed, and a cross at its corner", async ({ page }) => {
  await open(page, { held: [REQUEST] }, ESTATE);
  const name = nameOn(page, REQUEST, "PaymentRequest"), opened = sheet(page, `${REQUEST}#PaymentRequest`), row = card(page, REQUEST).locator('.symbol-row[data-symbol="PaymentRequest"]');
  await expect(row.locator(".thing-holds"), "closed, it says how much it holds").toBeVisible();
  await press(page, name);
  await expect(row.locator(".thing-sign")).toBeVisible();
  await expect(row.locator(".thing-holds")).toHaveCount(0);
  await expect(opened.locator(".thing-name .thing-sign")).toBeVisible();
  await opened.hover();
  await opened.getByRole("button", { name: "Close PaymentRequest", exact: true }).last().click();
  await expect(opened).toHaveCount(0);
});

test("a folder opened beside what is held shows its files without letting go of it", async ({ page }) => {
  const FOLDER = "PaymentService", SERVICE = "PaymentService/PaymentService.cs";
  await open(page, { held: [SERVICE, folderAddress(FOLDER)] }, ESTATE);
  const folder = page.locator(`#map-container .thing-folder[data-directory="${FOLDER}"]`);
  await expect(folder.locator(`.thing-row[data-key="${SERVICE}"]`)).toHaveClass(/thing-open/u);
  await folder.locator('.thing-row[data-key="PaymentService/App.config"]').click();
  await localMapStill(page);
  expect(linkOf(page).pins, "another file of the same folder, by mouse alone").toEqual([SERVICE, "PaymentService/App.config"]);
  await expect(card(page, SERVICE)).toBeVisible();
  await expectNoOverlap(page);
});
