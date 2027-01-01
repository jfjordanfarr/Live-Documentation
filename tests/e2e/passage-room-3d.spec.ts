/**
 * The way from the 2D plan of a building to the World Map leads through its 3D room, and the way in as well (the owner,
 * 2026-12-28: "I hope to always pass through 3D local map on my traversals which go from 2D local map to world map"):
 * one wheel all the way, a picture of both at every stop, and the same hand back to where it came from.
 */
import { expect, test, type Page } from "@playwright/test";

import { observeGraph, renderedNodes } from "./force-graph-observation";
import { linkCode } from "./link-state";
import { roomReady } from "./plan-zoom";
import { localMapStill } from "./still-picture";

test.use({ viewport: { width: 1280, height: 800 } });

const CONTROLLER = "Gateway/Controllers/PaymentsController.cs";

const moment = (page: Page) => page.evaluate(() => {
  const layer = document.querySelector<HTMLElement>(".perspective-transition"), map = document.getElementById("view-map")!;
  return {
    view: document.querySelector(".view-container.active")!.id, turned: layer ? Number(layer.dataset.progress) : null,
    round: document.getElementById("view-world")!.classList.contains("lies-round"), left: map.className, lies: document.getElementById("map-viewport")!.style.transform,
    cards: [...map.querySelectorAll<HTMLElement>(".node-card")].map(card => card.dataset.id!).sort(),
    asked: `${document.querySelector(".pin-tray-toggle")?.textContent} ${document.querySelector<HTMLInputElement>("#search-subject")!.value} ${location.search}`
  };
});
type Moment = Awaited<ReturnType<typeof moment>>;

const wheel = async (page: Page, pixels: number): Promise<void> => { await page.mouse.wheel(0, pixels); await page.waitForTimeout(300); };

/** The plan as a link opens it, whole, and its room made ready behind it. */
async function visit(page: Page): Promise<void> {
  await observeGraph(page);
  await page.goto(`/samples/estate/?s=${linkCode({ start: "cards", subject: CONTROLLER })}`);
  await page.locator("#view-map.active .node-card").first().waitFor();
  await localMapStill(page);
  await roomReady(page);
}

/** Turns the wheel until this is so, and tells every moment on the way. */
async function until(page: Page, pixels: number, done: (now: Moment) => boolean, most = 40): Promise<Moment[]> {
  const seen = [await moment(page)];
  for (let i = 0; i < most && !done(seen.at(-1)!); i++) { await wheel(page, pixels); seen.push(await moment(page)); }
  expect(done(seen.at(-1)!), JSON.stringify(seen.map(({ view, turned }) => [view, turned]))).toBe(true);
  return seen;
}
const inRoom = ({ view, turned }: Moment): boolean => view === "view-graph" && turned === null;

/** Turns the plan and the room into each other as far as this, and lets go. */
async function turnTo(page: Page, wanted: number): Promise<void> {
  for (let i = 0; i < 12; i++) {
    const { turned } = await moment(page);
    if (turned !== null && Math.abs(turned - wanted) < 0.02) return;
    await wheel(page, turned === null ? 60 : (wanted - turned) * 500);
  }
  expect((await moment(page)).turned).toBeCloseTo(wanted, 1);
}

test("one hand leads from the plan through its room out to the board, and the same way back into the same plan", async ({ page }) => {
  await visit(page);
  const start = await moment(page);
  await page.mouse.move(640, 330);
  const out = await until(page, 100, ({ view }) => view === "view-world"), views = out.map(({ view, turned }) => view === "view-graph" ? turned === null ? "room" : "turning" : view);
  expect(views.filter((view, i) => view !== views[i - 1]), "never from the plan straight to the board").toEqual(["view-map", "turning", "room", "view-world"]);
  expect(out.filter(({ view }) => view !== "view-world").every(({ round }) => round), "the board lies round each").toBe(true);
  const back = await until(page, -100, ({ view, turned }) => view === "view-map" && turned === null);
  expect(back.some(inRoom)).toBe(true);
  await localMapStill(page);
  const end = await moment(page);
  expect(end.cards).toEqual(start.cards);
  expect(end.left).not.toContain("perspective-");
});

test("a room with many closed folders is made ready behind its plan, and stands still there", async ({ page }) => {
  await page.goto(`/?s=${linkCode({ start: "cards", held: ["packages/explorer/src/client/"] })}`);
  await page.locator("#view-map.active .node-card").first().waitFor();
  await roomReady(page);
  // Its bodies are packed on the way. A room that took itself for the picture shown went on drawing behind the plan and held up every key and every drag.
  await page.waitForTimeout(800);
  expect(await page.locator("#graph-svg").evaluate(room => ({ steps: room.dataset.motionSubsteps, drawn: room.dataset.motionUndrawn, balls: room.querySelectorAll("canvas").length }))).toEqual({ steps: undefined, drawn: undefined, balls: 1 });
  await expect(page.locator("#view-map")).toHaveClass(/active/);
});

test("the plan can be stopped anywhere on its way, and nothing of the way is left on it when it is back", async ({ page }) => {
  await visit(page);
  await page.mouse.move(640, 330);
  await until(page, 60, ({ turned }) => turned !== null);
  await turnTo(page, 0.4);
  // The picture comes after the hand within some frames, and then waits for it.
  let held = -1;
  await expect.poll(async () => { const now = (await moment(page)).turned!, stands = now === held; held = now; return stands; }, { intervals: [250] }).toBe(true);
  expect(held).toBeCloseTo(0.4, 1);
  await page.waitForTimeout(700);
  expect((await moment(page)).turned, "it stays where the hand left it").toBe(held);
  // Half a card, half a ball: the card itself has shrunk toward its name on a plan that leans.
  const card = await page.locator(`#map-viewport .node-card[data-id="${CONTROLLER}"]`).evaluate(element => ({ scale: Number(getComputedStyle(element).scale), seen: Number(getComputedStyle(element.closest(".local-column")!).opacity) }));
  expect(card.scale).toBeGreaterThan(0.2);
  expect(card.scale).toBeLessThan(0.8);
  expect(card.seen).toBeCloseTo(card.scale, 2);
  expect(await page.locator("#map-viewport").evaluate(sheet => new DOMMatrix(getComputedStyle(sheet).transform).b)).not.toBe(0);
  await until(page, -100, ({ view, turned }) => view === "view-map" && turned === null);
  expect(await page.locator("#view-map").evaluate(view => [...view.querySelectorAll<HTMLElement>(".local-column, .node-card, .thing-row, .local-membrane, .local-directory-label, #map-connections")]
    .filter(({ style }) => style.scale || style.opacity || style.transformOrigin || style.boxShadow).length)).toBe(0);
  expect((await moment(page)).lies).toMatch(/^translate3d/u);
  await expect(page.locator(".perspective-behind, .perspective-transition, .perspective-ground, .perspective-hold-cover")).toHaveCount(0);
});

test("a press leads on to the nearer end, and the 2D and 3D buttons to theirs", async ({ page }) => {
  await visit(page);
  await page.mouse.move(640, 330);
  for (const [turned, press, ends] of [[0.3, null, "view-map"], [0.7, null, "view-graph"], [0.7, "2D", "view-map"], [0.3, "3D", "view-graph"]] as const) {
    if ((await moment(page)).view === "view-graph") { await page.getByRole("button", { name: "2D", exact: true }).click(); await expect.poll(async () => { const now = await moment(page); return now.view === "view-map" && now.turned === null; }).toBe(true); await localMapStill(page); await page.mouse.move(640, 330); }
    await until(page, 60, now => now.turned !== null);
    await turnTo(page, turned);
    if (press) await page.getByRole("button", { name: press, exact: true }).click(); else await page.mouse.click(640, 330);
    await expect.poll(async () => { const now = await moment(page); return now.turned === null ? now.view : "turning"; }, { timeout: 10_000 }).toBe(ends);
    await page.mouse.move(640, 330);
  }
});

/** From the World Map into a building's room by the wheel. */
async function intoRoom(page: Page, building: string): Promise<void> {
  await observeGraph(page);
  await page.goto("/samples/estate/?view=world");
  await page.waitForFunction(() => window.__worldMap?.ready === true);
  const [x, y] = await page.evaluate(name => window.__worldMap!.screenPointOf(name), building);
  await page.mouse.move(x, y);
  const nearer = (await until(page, -100, inRoom)).filter(({ view }) => view === "view-world");
  expect(new Set(nearer.map(({ asked }) => asked)).size, "coming nearer holds nothing and says nothing of the room that is made ready").toBe(1);
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 20_000 });
  await page.waitForTimeout(600);
}

/** Notes in every frame of a turn where a file's name stands, its card's own name, and how far the turn has come. */
const follow = (page: Page, file: string) => page.evaluateHandle(id => {
  const seen = { names: [] as number[][], titles: [] as number[][], shares: [] as number[] };
  const look = (): void => {
    const layer = document.querySelector<HTMLElement>(".perspective-transition"), name = layer?.querySelector<HTMLElement>(`.perspective-file-name[data-node-id="${CSS.escape(id)}"]`);
    const title = document.querySelector(`#map-viewport .node-card[data-id="${CSS.escape(id)}"] .local-file-name`)?.getBoundingClientRect();
    if (layer && name && title) {
      seen.names.push([parseFloat(name.style.left), parseFloat(name.style.top)]);
      seen.titles.push([title.x + title.width / 2, title.y + title.height / 2]);
      seen.shares.push(Number(layer.dataset.progress));
    }
    requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
  return seen;
}, file);
const spread = (points: number[][]): number => Math.max(...points.map(([x, y]) => Math.hypot(x - points[0][0], y - points[0][1])));

test("the wheel on a building opens its room, which holds only its own files, and on a ball there that file's card, under the pointer", async ({ page }) => {
  await intoRoom(page, "gateway");
  const nodes = await renderedNodes(page), files = nodes.filter(({ directory }) => directory === undefined);
  expect(files.length).toBeGreaterThan(0);
  expect(files.filter(({ id }) => !id.startsWith("Gateway/")).map(({ id }) => id)).toEqual([]);

  const room = page.locator("#graph-svg"), ball = files.find(({ id }) => id === CONTROLLER) ?? files.sort((a, b) => b.screenRadius - a.screenRadius)[0];
  await page.mouse.move(ball.x, ball.y, { steps: 4 });
  await expect(room).toBeVisible();
  // On the way everything moves round it, and it stays: its name in one place, and its card's own name in one place.
  const stood = await follow(page, ball.id);
  await until(page, -60, ({ view, turned }) => view === "view-map" && turned === null);
  const { names, titles, shares } = await stood.jsonValue();
  expect(shares.filter(share => share > 0.1 && share < 0.9).length, "pictures taken on the way").toBeGreaterThan(5);
  // A name moves up or down a little where a neighbour's comes near.
  expect(spread(names.map(([x]) => [x, 0]))).toBeLessThan(2);
  expect(spread(names)).toBeLessThan(12);
  expect(spread(titles)).toBeLessThan(2);
  await localMapStill(page);
  const box = await page.locator(`#map-viewport .node-card[data-id="${ball.id}"] .node-title, #map-viewport .node-card[data-id="${ball.id}"] .thing-head`).first().boundingBox();
  expect(Math.hypot(box!.x + box!.width / 2 - ball.x, box!.y + box!.height / 2 - ball.y), "the card's name stands where the ball was").toBeLessThan(140);

  // The same hand turns back out of it, and nothing more is held than before.
  await until(page, 60, inRoom);
  await expect(page.getByRole("button", { name: /pins?$/u }).first()).toBeVisible();
});

test("a ball goes the straight way to its card, though the card is higher than the window or has no room there, and another file is held", async ({ page }) => {
  test.setTimeout(90_000);
  const VIEWS = "packages/explorer/src/client/views";
  await page.setViewportSize({ width: 1280, height: 620 });
  await observeGraph(page);
  await page.goto(`/?s=${linkCode({ start: "cards", held: [`${VIEWS}/passageStage.ts`] })}`);
  await page.locator("#view-map.active .node-card").first().waitFor();
  await localMapStill(page);
  await roomReady(page);
  await page.mouse.move(640, 300);
  for (const file of [`${VIEWS}/forceGraphView.ts`, `${VIEWS}/perspectiveTransition.ts`]) {
    await until(page, 100, inRoom);
    await page.waitForTimeout(1500);
    const ball = (await renderedNodes(page)).find(({ id }) => id === file)!;
    await page.mouse.move(ball.x, ball.y, { steps: 4 });
    const went = await follow(page, file);
    await until(page, -60, ({ view, turned }) => view === "view-map" && turned === null);
    const { titles, shares } = await went.jsonValue(), from = titles[0], to = titles.at(-1)!, far = Math.hypot(to[0] - from[0], to[1] - from[1]);
    expect(shares.filter(share => share > 0.1 && share < 0.9).length, "pictures taken on the way").toBeGreaterThan(5);
    // The way so far and the way still to go are together as long as the straight way: nothing leads round.
    expect(Math.max(...titles.map(([x, y]) => Math.hypot(x - from[0], y - from[1]) + Math.hypot(to[0] - x, to[1] - y))), file).toBeLessThan(far + 4);
    if (file.endsWith("forceGraphView.ts")) expect(far, "the beginning of a high card is enough, and it has room").toBeLessThan(12);
  }
});

test("a pressed ball stays where it is under the hand, and a second press there lets go of it", async ({ page }) => {
  await intoRoom(page, "portal");
  const still = async (): Promise<void> => {
    await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 20_000 });
    let last = "";
    await expect.poll(async () => { const now = JSON.stringify((await renderedNodes(page)).map(({ x, y }) => [Math.round(x), Math.round(y)])), same = now === last; last = now; return same; }, { intervals: [200], timeout: 20_000 }).toBe(true);
  };
  await still();
  const before = await renderedNodes(page), pins = page.locator(".pin-tray-toggle"), said = await pins.innerText();
  const ball = before.filter(({ directory, x, y, screenRadius, opacity }) => directory === undefined && opacity > 0.3 && screenRadius > 5 && x > 150 && x < 1100 && y > 150 && y < 600)
    .filter(one => before.every(other => other === one || Math.hypot(other.x - one.x, other.y - one.y) > other.screenRadius + one.screenRadius)).sort((a, b) => b.screenRadius - a.screenRadius)[0];
  expect(ball, JSON.stringify(before.map(({ id, x, y, screenRadius, opacity }) => [id, Math.round(x), Math.round(y), Math.round(screenRadius), opacity]))).toBeTruthy();
  await page.mouse.move(ball.x, ball.y, { steps: 4 });
  await page.mouse.down();
  await page.mouse.up();
  await still();
  const after = (await renderedNodes(page)).find(({ id }) => id === ball.id)!;
  expect(Math.hypot(after.x - ball.x, after.y - ball.y)).toBeLessThan(6);
  await expect(pins).not.toHaveText(said);
  await page.waitForTimeout(400);
  await page.mouse.down();
  await page.mouse.up();
  await expect(pins).toHaveText(said);
});

test("a group pressed among all the others comes near where it is, and a second press on it goes back as far", async ({ page }) => {
  test.setTimeout(90_000);
  await observeGraph(page);
  await page.goto(`/?s=${linkCode({ start: "room", room: "flow" })}`);
  const rests = (): Promise<void> => expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
  await rests();
  // A body named for one file stands for a group that nothing outside it uses. One of the largest is pressed: how much is left
  // in the window after that hangs on how many it is joined to, and of a small one that may be next to nothing.
  const wrapped = await page.locator(".force-graph-label[data-node-id]:visible").evaluateAll(labels => labels.filter(label => / · \d\d/u.test(label.textContent!) && !/^(?:sub)?community:|^shell:/u.test((label as HTMLElement).dataset.nodeId!)).sort((a, b) => Number(/ · (\d+)/u.exec(b.textContent!)![1]) - Number(/ · (\d+)/u.exec(a.textContent!)![1])).map(label => (label as HTMLElement).dataset.nodeId!));
  expect(wrapped.length).toBeGreaterThan(0);
  // Such a body is clear as glass, and a press goes to a file that is seen through it. So the one pressed has none behind its middle.
  const all = await renderedNodes(page), group = wrapped.map(id => all.find(node => node.id === id)!).find(body => all.every(node => node === body || Math.hypot(node.x - body.x, node.y - body.y) > node.screenRadius + 4))!;
  const across = (nodes: readonly { x: number; y: number }[]): number => Math.hypot(...(["x", "y"] as const).map(axis => Math.max(...nodes.map(node => node[axis])) - Math.min(...nodes.map(node => node[axis]))));
  const reach = async (): Promise<number> => across(await renderedNodes(page));
  await page.mouse.move(group.x, group.y, { steps: 4 });
  await page.mouse.click(group.x, group.y);
  await expect.poll(async () => (await renderedNodes(page)).length).toBeLessThan(all.length / 4);
  await rests();
  await expect.poll(reach, { message: "what is left fills a fair part of the window" }).toBeGreaterThan(200);
  let near = group;
  await expect.poll(async () => { const now = (await renderedNodes(page)).find(({ id }) => id === group.id)!, moved = Math.hypot(now.x - near.x, now.y - near.y); near = now; return moved; }, { intervals: [250] }).toBeLessThan(0.1);
  // It leaves the hand for one thing: what it is joined to would lie under the panel that tells of it.
  const panel = (await page.locator("#small-panel").boundingBox())!;
  for (const { id, x, y } of await renderedNodes(page)) expect(id === group.id || x > panel.x + panel.width || y < panel.y, `${id} is in sight`).toBe(true);
  expect(Math.min(Math.abs(near.x - group.x), Math.abs(near.y - group.y)), "it slides one way alone, if at all").toBeLessThan(3);
  await page.mouse.click(near.x, near.y);
  await expect.poll(async () => (await renderedNodes(page)).length).toBe(all.length);
  await rests();
  const share = async (): Promise<number> => await reach() / across(all);
  await expect.poll(async () => { const now = await share(); await page.waitForTimeout(250); return Math.abs(await share() - now); }, { intervals: [0] }).toBeLessThan(0.002);
  expect(await share(), "all of them, as large as before").toBeGreaterThan(0.75);
  expect(await share()).toBeLessThan(1.3);
});

test("the World Map button leads through the room as well, and Back to the plan", async ({ page }) => {
  await visit(page);
  const { cards } = await moment(page);
  await page.evaluate(() => {
    const views: string[] = (window as unknown as { __views: string[] }).__views = [];
    const say = (): void => {
      const now = document.querySelector(".perspective-transition") ? "turning" : document.querySelector(".view-container.active")!.id + (document.querySelector("#view-graph.in-passage") ? " from the room" : "");
      if (views.at(-1) !== now) views.push(now);
      requestAnimationFrame(say);
    };
    say();
  });
  await page.locator('[aria-label="World Map"]').first().click();
  const views = (): Promise<string[]> => page.evaluate(() => (window as unknown as { __views: string[] }).__views);
  await expect.poll(async () => (await views()).at(-1), { timeout: 10_000 }).toBe("view-world");
  const seen = await views();
  expect(seen.filter(view => view !== "view-graph")).toEqual(["view-map", "turning", "view-world from the room", "view-world"]);
  await page.goBack();
  await expect.poll(async () => { const now = await moment(page); return now.turned === null ? now.view : "turning"; }, { timeout: 10_000 }).toBe("view-map");
  await localMapStill(page);
  expect((await moment(page)).cards).toEqual(cards);
});

test("where less motion is asked for, a press goes at once and the wheel still leads through the room", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visit(page);
  await page.mouse.move(640, 330);
  const out = await until(page, 100, ({ view }) => view === "view-world");
  expect(out.some(inRoom)).toBe(true);
  await page.goto(`/samples/estate/?s=${linkCode({ start: "cards", subject: CONTROLLER })}`);
  await page.locator("#view-map.active .node-card").first().waitFor();
  await roomReady(page);
  await page.locator('[aria-label="World Map"]').first().click();
  await expect(page.locator("#view-world")).toHaveClass(/active/u);
  await expect(page.locator(".perspective-transition")).toHaveCount(0);
});
