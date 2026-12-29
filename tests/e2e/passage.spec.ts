/**
 * The way between a building of the World Map and its plan where the browser draws no 3D, by the wheel and by a press: one
 * floor all the way, and both always in sight. Where it does, the way leads through the room (passage-room-3d.spec.ts).
 */
import { expect, test, type Page } from "@playwright/test";

import { linkCode } from "./link-state";
import { localMapStill } from "./still-picture";

test.use({ launchOptions: { args: ["--disable-3d-apis"] }, viewport: { width: 1280, height: 800 } });

const CONTROLLER = "Gateway/Controllers/PaymentsController.cs";

interface Moment {
  view: string;
  /** How much of the plan and of its building is seen, and how far back one stands. */
  plan: number;
  building: number;
  back: number;
  /** The corners of the plan's wall and of the building's floor, on the screen. */
  wall: { left: number; right: number; top: number; bottom: number } | null;
  floor: { left: number; right: number; top: number; bottom: number } | null;
}

/** What is seen now. The shadow is the building's outline on the ground; its floor lies half a tile above it, so the walls' feet say where it stands. */
const moment = (page: Page, name = "gateway"): Promise<Moment> => page.evaluate(piece => {
  const box = (element: Element | null): Moment["wall"] => {
    if (!element) return null;
    const { left, right, top, bottom } = element.getBoundingClientRect();
    return { left, right, top, bottom };
  };
  const active = document.querySelector(".view-container.active")!.id, map = document.getElementById("view-map")!, faces = [...document.querySelectorAll<SVGElement>(`#view-world .w-piece[data-piece="${piece}"]`)];
  return {
    view: active, back: Number(getComputedStyle(map).getPropertyValue("--back")),
    plan: map.classList.contains("active") || map.classList.contains("in-passage") ? Number(getComputedStyle(document.getElementById("map-viewport")!).opacity) : 0,
    building: faces.length === 0 || getComputedStyle(faces[0]).visibility === "hidden" ? 0 : Number(faces[0].style.opacity || 1),
    wall: box(map.querySelector(".is-wall > .local-membrane")), floor: box(faces[0] ?? null)
  };
}, name);

async function wheel(page: Page, turns: number): Promise<void> {
  await page.mouse.wheel(0, turns * 120);
  // A turn of the wheel is eased over 180 ms. The frame that ends it may come later where several browsers draw at once.
  await page.waitForTimeout(260);
  await page.evaluate(() => new Promise(resolve => { requestAnimationFrame(() => requestAnimationFrame(resolve)); }));
}

async function visit(page: Page): Promise<void> {
  await page.goto(`/samples/estate/?s=${linkCode({ start: "cards", subject: CONTROLLER })}`);
  await page.locator("#view-map.active .node-card").first().waitFor();
  await localMapStill(page);
}

test("stepping back by the wheel leads out to the board and in again, and every picture between shows the plan or its building", async ({ page }) => {
  await visit(page);
  const inside = await moment(page);
  expect(inside).toMatchObject({ view: "view-map", back: 0, plan: 1, building: 0 });
  const { left, right, top, bottom } = inside.wall!;
  await page.mouse.move((left + right) / 2, (top + bottom) / 2);

  const seen: Moment[] = [];
  for (let i = 0; i < 20 && seen.at(-1)?.view !== "view-world"; i++) { await wheel(page, 1); seen.push(await moment(page)); }
  expect(seen.at(-1)!.view).toBe("view-world");
  const between = seen.filter(({ view, plan }) => view === "view-map" && plan < 1);
  expect(between.length, "a half open building is a picture one can stop at").toBeGreaterThan(0);
  for (const { view, plan, building } of seen) if (view === "view-map") expect(plan + building, "neither is gone before the other is there").toBeGreaterThan(0.95);
  seen.slice(1).forEach(({ back, view }, i) => { if (view === "view-map") expect(back).toBeGreaterThanOrEqual(seen[i].back); });

  // The building stands on the board where its plan lay, and one more turn the other way is inside again.
  const out = await page.evaluate(() => window.__worldMap!.state().k);
  await wheel(page, -1);
  expect(await moment(page)).toMatchObject({ view: "view-map" });
  expect((await moment(page)).back).toBeGreaterThan(0.5);
  expect(out).toBeGreaterThan(0.5);
  for (let i = 0; i < 12; i++) await wheel(page, -1);
  expect(await moment(page)).toMatchObject({ view: "view-map", back: 0, plan: 1, building: 0 });
});

test("the plan lies on the floor of its building, among its neighbours", async ({ page }) => {
  await visit(page);
  await page.mouse.move(640, 330);
  let now = await moment(page);
  for (let i = 0; i < 20 && now.back < 0.55; i++) { await wheel(page, 1); now = await moment(page); }
  const { wall, floor } = now;
  // The plan is seen through the building that closes over it: within its outline, and at the foot of it.
  expect(wall!.left).toBeGreaterThan(floor!.left - 2);
  expect(wall!.right).toBeLessThan(floor!.right + 2);
  expect(wall!.bottom).toBeLessThan(floor!.bottom + 2);
  expect((wall!.top + wall!.bottom) / 2).toBeGreaterThan((floor!.top + floor!.bottom) / 2);
  await expect(page.locator("#view-world .w-piece[data-piece='portal']")).toBeVisible();
  // It is there to be seen: no press and no key reaches the board from in here.
  expect(await page.locator("#view-world").evaluate(view => (view as HTMLElement).inert)).toBe(true);
});

test("a building one comes near opens only once it fills the board, and a press on the board makes it a board again", async ({ page }) => {
  await page.goto("/samples/estate/?view=world");
  await page.waitForFunction(() => window.__worldMap?.ready === true);
  const over = async (): Promise<void> => { const [x, y] = await page.evaluate(() => window.__worldMap!.screenPointOf("gateway")); await page.mouse.move(x, y); };
  await over();
  let turns = 0;
  for (; turns < 30 && (await moment(page)).view === "view-world"; turns++) {
    const width = await page.evaluate(() => 84 * Math.SQRT2 * window.__worldMap!.state().k);
    if (width > 0.95 * 800 * 1.3) break;
    await wheel(page, -1);
    if ((await moment(page)).view === "view-world") expect(width).toBeLessThan(800);
  }
  await expect(page.locator("#view-map")).toHaveClass(/active/u);
  await expect(page.locator("#views[data-passage]")).toHaveCount(0);
  expect(turns, "not at a touch").toBeGreaterThan(4);

  for (let i = 0; i < 24 && (await moment(page)).view === "view-map"; i++) await wheel(page, 1);
  expect((await moment(page)).view).toBe("view-world");
  await page.mouse.move(1240, 120);
  await page.mouse.down();
  await page.mouse.up();
  const [x, y] = await page.evaluate(() => window.__worldMap!.screenPointOf("gateway"));
  await page.mouse.move(x, y);
  await wheel(page, -1);
  expect((await moment(page)).view, "the wheel looks closer at the board now").toBe("view-world");
});

test("out, in and out again: the board's panel stands as it stood, and nothing is said to have stopped", async ({ page }) => {
  // The panel is put away while the board lies round a building. Until December 27 it forgot its height there, took it
  // again as it was shown, and the browser's own notice of that was told as "The Explorer stopped".
  await page.addInitScript(() => {
    const seen: string[] = (window as unknown as { __faults: string[] }).__faults = [];
    window.addEventListener("error", event => { seen.push(event.message); }, true);
  });
  await page.goto("/samples/estate/?view=world");
  await page.waitForFunction(() => window.__worldMap?.ready === true);
  const [x, y] = await page.evaluate(() => window.__worldMap!.screenPointOf("portal")), panel = page.locator("#view-world .world-evidence.pinned");
  await page.mouse.dblclick(x, y);
  await localMapStill(page);
  await expect(page.locator("#views[data-passage]")).toHaveCount(0);
  await page.mouse.move(640, 330);
  const out = async (): Promise<number> => {
    for (let i = 0; i < 20 && (await moment(page)).view === "view-map"; i++) await wheel(page, 1);
    await expect(panel).toBeVisible();
    await page.waitForTimeout(300);
    return (await panel.boundingBox())!.height;
  };
  const first = await out();
  for (let i = 0; i < 20 && (await moment(page)).view === "view-world"; i++) await wheel(page, -1);
  expect((await moment(page)).view).toBe("view-map");
  expect(await out()).toBe(first);
  expect(await page.evaluate(() => (window as unknown as { __faults: string[] }).__faults)).toEqual([]);
  await expect(page.locator("#detail-panel.visible")).toHaveCount(0);
});

test("the hand that stepped out far leads back in to where it left, and one that has moved on looks at the board", async ({ page }) => {
  await visit(page);
  const before = (await moment(page)).wall!, hand = { x: 900, y: 200 };
  // Beside the building, not over it.
  await page.mouse.move(hand.x, hand.y);
  const out = async (): Promise<void> => {
    for (let i = 0; i < 20 && (await moment(page)).view === "view-map"; i++) await wheel(page, 1);
    for (let i = 0; i < 4; i++) await wheel(page, 1);
    expect((await moment(page)).view).toBe("view-world");
  };
  await out();
  for (let i = 0; i < 24 && ((await moment(page)).view === "view-world" || (await moment(page)).back > 0); i++) await wheel(page, -1);
  const again = await moment(page);
  expect(again).toMatchObject({ view: "view-map", back: 0 });
  // The wheel looks closer about the pointer, so a plan that is not yet as large as it was stands that much nearer to it.
  const now = again.wall!, share = (now.right - now.left) / (before.right - before.left), away = (at: "x" | "y", from: number, to: number, first: number, last: number): number => (from + to) / 2 - hand[at] - share * ((first + last) / 2 - hand[at]);
  expect(Math.hypot(away("x", now.left, now.right, before.left, before.right), away("y", now.top, now.bottom, before.top, before.bottom)), "the plan stands where it stood").toBeLessThan(12);

  await out();
  await page.mouse.move(1200, 120, { steps: 4 });
  for (let i = 0; i < 6; i++) await wheel(page, -1);
  expect((await moment(page)).view).toBe("view-world");
});

test("a plan one has stepped back from takes no press in its parts: a press brings it back whole and opens nothing", async ({ page }) => {
  // Until December 28 a folder under the pointer opened as well, since the folders take the pointer for themselves.
  await visit(page);
  const { left, right, top, bottom } = (await moment(page)).wall!, held = page.locator("#map-viewport .node-card"), cards = await held.count(), crumbs = await page.locator("#frame-crumbs").innerText();
  await page.mouse.move((left + right) / 2, (top + bottom) / 2);
  for (let i = 0; i < 12 && (await moment(page)).back < 0.3; i++) await wheel(page, 1);
  const taken = await page.evaluate(() => {
    const wall = document.querySelector("#view-map .is-wall > .local-membrane")!.getBoundingClientRect(), layer = document.getElementById("map-viewport")!;
    return Array.from({ length: 400 }, (_, i) => document.elementFromPoint(wall.left + (i % 20 + 0.5) / 20 * wall.width, wall.top + (Math.floor(i / 20) + 0.5) / 20 * wall.height)).filter(element => layer.contains(element)).length;
  });
  expect(taken, "nothing in it is under the hand").toBe(0);
  const now = (await moment(page)).wall!;
  await page.mouse.click((now.left + now.right) / 2, (now.top + now.bottom) / 2);
  await expect.poll(async () => (await moment(page)).back).toBe(0);
  await localMapStill(page);
  expect(await held.count()).toBe(cards);
  expect(await page.locator("#frame-crumbs").innerText()).toBe(crumbs);
});

test("whoever steps out of one building and goes into another sees that other one", async ({ page }) => {
  // Until December 28 the plan of the first stood there again, under the name of the second.
  await page.goto("/samples/estate/?view=world");
  await page.waitForFunction(() => window.__worldMap?.ready === true);
  const into = async (name: string): Promise<string[]> => {
    const [x, y] = await page.evaluate(piece => window.__worldMap!.screenPointOf(piece), name);
    await page.mouse.dblclick(x, y);
    await expect(page.locator("#view-map")).toHaveClass(/active/u);
    await expect(page.locator("#views[data-passage]")).toHaveCount(0);
    await localMapStill(page);
    return page.locator("#map-viewport .node-card").evaluateAll(cards => cards.map(card => (card as HTMLElement).dataset.id!));
  };
  const first = await into("portal");
  expect(first.some(id => id.startsWith("Portal/"))).toBe(true);
  await page.mouse.move(640, 330);
  for (let i = 0; i < 20 && (await moment(page)).view === "view-map"; i++) await wheel(page, 1);
  // On, until the whole board is in the window.
  for (let i = 0; i < 6; i++) await wheel(page, 1);
  expect((await moment(page)).view).toBe("view-world");
  const second = await into("hub");
  expect(second.some(id => id.startsWith("Hub/")), second.join(", ")).toBe(true);
  expect(second).not.toEqual(first);
});

test("a fling comes close to a building and no further, and the other way ends with the whole board in the window", async ({ page }) => {
  await page.goto("/samples/estate/?view=world");
  await page.waitForFunction(() => window.__worldMap?.ready === true);
  const [x, y] = await page.evaluate(() => window.__worldMap!.screenPointOf("gateway")), fit = await page.evaluate(() => window.__worldMap!.state().k);
  await page.mouse.move(x, y);
  await page.evaluate(([x, y]) => { for (let i = 0; i < 30; i++) document.elementFromPoint(x, y)!.dispatchEvent(new WheelEvent("wheel", { deltaY: -120, clientX: x, clientY: y, bubbles: true, cancelable: true })); }, [x, y] as const);
  await page.waitForTimeout(300);
  expect((await moment(page)).view).toBe("view-world");
  await page.evaluate(([x, y]) => { for (let i = 0; i < 60; i++) document.querySelector("#view-world .world-svg")!.dispatchEvent(new WheelEvent("wheel", { deltaY: 120, clientX: x, clientY: y, bubbles: true, cancelable: true })); }, [x, y] as const);
  await page.waitForTimeout(300);
  const { k, off } = await page.evaluate(() => {
    const names = window.__worldMap!.pieces().map(name => window.__worldMap!.screenPointOf(name)), across = names.map(point => point[0]), down = names.map(point => point[1]);
    return { k: window.__worldMap!.state().k, off: Math.hypot((Math.min(...across) + Math.max(...across)) / 2 - innerWidth / 2, (Math.min(...down) + Math.max(...down)) / 2 - innerHeight / 2) };
  });
  expect(k).toBeGreaterThan(0.5 * fit);
  expect(off, "the board stands about the middle").toBeLessThan(90);
});

test("the plan goes on under the buttons to the edge of the window, and the hand reaches it there", async ({ page }) => {
  await visit(page);
  const { left, right, top, bottom } = (await moment(page)).wall!;
  await page.mouse.move((left + right) / 2, (top + bottom) / 2);
  for (let i = 0; i < 4; i++) await wheel(page, -1);
  await localMapStill(page);
  const strip = await page.evaluate(() => {
    const view = document.getElementById("view-map")!, foot = view.getBoundingClientRect().bottom, tools = document.querySelector(".perspective-controls")!.getBoundingClientRect(), x = tools.right + 60;
    const at = (y: number): boolean => view.contains(document.elementFromPoint(x, y));
    return { floats: tools.top > foot, plan: document.querySelector("#view-map .is-wall > .local-membrane")!.getBoundingClientRect().bottom > innerHeight, reached: [foot + 4, innerHeight - 4].map(at) };
  });
  expect(strip).toEqual({ floats: true, plan: true, reached: [true, true] });
  // Where the plan ends above it, the wheel still turns this map there and not nothing.
  const scale = () => page.locator("#map-viewport").evaluate(layer => new DOMMatrix(layer.style.transform).a), before = await scale();
  await page.mouse.move(1000, 795);
  await wheel(page, 1);
  expect(await scale()).toBeLessThan(before);
});

test("a press flies the same way, and leaves nothing of it behind", async ({ page }) => {
  await page.clock.install();
  await page.goto("/samples/estate/?view=world");
  await page.waitForFunction(() => window.__worldMap?.ready === true);
  await page.evaluate(() => window.__worldMap!.instant(true));
  const [x, y] = await page.evaluate(() => window.__worldMap!.screenPointOf("gateway"));
  await page.clock.pauseAt(await page.evaluate(() => Date.now()) + 1000);
  await page.mouse.dblclick(x, y);
  const start = await moment(page);
  expect(start.plan, "at first the building stands closed, as it stood on the board").toBeLessThan(0.02);
  expect(start.building).toBeGreaterThan(0.98);
  await page.clock.runFor(420);
  const midway = await moment(page);
  expect(midway.plan).toBeGreaterThan(0.05);
  expect(midway.wall!.right - midway.wall!.left).toBeGreaterThan(start.wall!.right - start.wall!.left);
  await page.clock.runFor(900);
  await expect(page.locator("#views[data-passage], .door-mark, .in-passage, .passage-still, [data-stepped-back]"), "a press on the plan is a press on the plan again").toHaveCount(0);
  expect(await moment(page)).toMatchObject({ view: "view-map", back: 0, plan: 1, building: 0 });
  expect(await page.locator("#map-viewport").evaluate(layer => layer.style.transform)).toMatch(/^translate3d/u);
});

test("a door's mark goes along from the wall to the pin of the row that serves it", async ({ page }) => {
  await page.clock.install();
  await page.goto("/samples/estate/?view=world");
  await page.waitForFunction(() => window.__worldMap?.ready === true);
  await page.evaluate(() => { window.__worldMap!.instant(true); window.__worldMap!.pin("door", "offers:gateway:POST api/payments"); });
  const mark = (): Promise<{ x: number; y: number }> => page.locator(".door-mark polygon").evaluate(shape => {
    const { left, right, top, bottom } = shape.getBoundingClientRect();
    return { x: (left + right) / 2, y: (top + bottom) / 2 };
  });
  const door = await page.evaluate(() => window.__worldMap!.doorPointOf("offers:gateway:POST api/payments"));
  await page.clock.pauseAt(await page.evaluate(() => Date.now()) + 1000);
  await page.locator('#view-world .world-evidence [data-open-door="offers:gateway:POST api/payments"]').click();
  const first = await mark();
  expect(Math.hypot(first.x - door![0], first.y - door![1]), "it begins on the wall").toBeLessThan(4);
  await page.clock.runFor(930);
  const pin = await page.locator(`.node-card[data-id="${CONTROLLER}"] [data-key="Post"] .symbol-anchor.dot.outbound`).evaluate(dot => {
    const { left, right, top, bottom } = dot.getBoundingClientRect();
    return { x: (left + right) / 2, y: (top + bottom) / 2 };
  });
  const last = await mark();
  expect(Math.hypot(last.x - pin.x, last.y - pin.y), "and ends on its row").toBeLessThan(3);
});

test("with less motion asked for, a press shows the inside at once, and the wheel still leads out", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/samples/estate/?view=world");
  await page.waitForFunction(() => window.__worldMap?.ready === true);
  const [x, y] = await page.evaluate(() => window.__worldMap!.screenPointOf("gateway"));
  await page.mouse.dblclick(x, y);
  await expect(page.locator("#view-map")).toHaveClass(/active/u);
  expect(await moment(page)).toMatchObject({ back: 0, plan: 1, building: 0 });
  await page.mouse.move(640, 330);
  for (let i = 0; i < 20 && (await moment(page)).view === "view-map"; i++) await wheel(page, 1);
  expect((await moment(page)).view).toBe("view-world");
});
