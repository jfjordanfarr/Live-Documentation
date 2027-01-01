/** The one scene in the Explorer: shown and put away by its button, down to a file's 2D map and out again, its past and its sound, all of it with the page's own dock, panel, story and bar of time. */
import { expect, test, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { choose } from "./search-bar";

const ESTATE = "/samples/estate/index.html", PAST = "/samples/history/index.html", FILE = "Portal/Services/GatewayClient.cs";
/** What the scene answers when it is asked. */
interface Asked { state(): { flat: number; held?: string }; eye: { span: number }; systems: { name: string; open: number }[] }
const asked = (page: Page) => page.evaluate(() => { const scene = (window as unknown as { __scene: Asked }).__scene; return { ...scene.state(), span: scene.eye.span, inside: scene.systems.filter(({ open }) => open > 0.5).map(({ name }) => name) }; });
const button = (page: Page) => page.locator(".frame-scene"), stage = (page: Page) => page.locator("#view-scene #stage"), dock = (page: Page, name: string) => page.locator(".perspective-controls").getByRole("button", { name, exact: true });
/** The bar of time, and the day it stands at. */
const track = (page: Page) => page.locator(".scene-time .history-track"), dayShown = async (page: Page) => Number(await track(page).getAttribute("aria-valuenow")), toDay = (page: Page, day: number) => page.evaluate(day => { (window as unknown as { __scene: { toSlice(day: number): void } }).__scene.toSlice(day); }, day);
/** What an address says of the scene. */
const standsAt = (page: Page) => new URL(page.url()).searchParams.get("scene"), ready = (page: Page) => page.waitForFunction(() => "__scene" in window && document.body.classList.contains("scene-on"), undefined, { timeout: 20_000 });

async function open(page: Page, where: string): Promise<string[]> {
  const errors: string[] = []; page.on("pageerror", error => errors.push(error.message));
  await page.goto(where); await expect(button(page)).toBeVisible({ timeout: 20_000 }); return errors;
}
async function turnOn(page: Page): Promise<void> {
  await button(page).click(); await expect(page.locator("body")).toHaveClass(/\bscene-on\b/u, { timeout: 20_000 }); await page.waitForFunction(() => "__scene" in window);
}

/** Whether one goes down to functions, as the key has it. */
async function below(page: Page, on: boolean): Promise<void> { await dock(page, "Key").click(); const own = page.locator("#scene-below"); if ((await own.getAttribute("aria-checked")) !== String(on)) await own.click(); await expect(own).toHaveAttribute("aria-checked", String(on)); await page.keyboard.press("Escape"); }

test("goes from the board into a file's own 2D map and out again, and leaves the page as it was", async ({ page }) => {
  const errors = await open(page, `${ESTATE}?view=world`); await turnOn(page);
  await expect(page.locator("body"), "out on the board the bars are the World Map's").toHaveClass(/\bworld-active\b/u);
  expect((await asked(page)).inside).toEqual([]); const whole = (await asked(page)).span;
  await choose(page, "subject", "GatewayClient.cs", { file: FILE }); await expect.poll(async () => (await asked(page)).flat, { timeout: 20_000 }).toBe(1);
  expect((await asked(page)).held).toBe(FILE); await expect(page.locator("body")).not.toHaveClass(/\bworld-active\b/u);
  await expect(page.locator("#view-scene #view-map .node-card.selected, #view-scene #view-map .node-card").first()).toBeVisible();
  await expect(page.locator("#scene-crumbs .frame-crumb").last()).toHaveText("GatewayClient.cs"); expect((await asked(page)).inside).toEqual(["portal"]);
  // Out the way one came: by the wheel, out of the map and out of the building.
  await page.mouse.move(640, 420); for (let i = 0; i < 40 && (await asked(page)).inside.length; i++) { await page.mouse.wheel(0, 240); await page.waitForTimeout(80); }
  expect((await asked(page)).inside).toEqual([]); expect((await asked(page)).span).toBeGreaterThan(whole * 0.2);
  await button(page).click(); await expect(page.locator("body")).not.toHaveClass(/\bscene-on\b/u); await expect(page.locator("#view-scene #view-map"), "the 2D map is where it was").toHaveCount(0);
  await expect(page.locator("#view-map .node-card").first()).toBeVisible(); expect(errors).toEqual([]);
});

test("leads by the wheel alone from the board into a file, puts its card under the hand, and leads out again", async ({ page }) => {
  // On December 31 a stranger was stuck here: the 2D map stood ready before the picture, too faint to be seen, and took the mouse.
  test.setTimeout(60_000); const errors = await open(page, `${ESTATE}?view=world&scene`); await page.waitForFunction(() => "__scene" in window, undefined, { timeout: 20_000 });
  await ready(page); await expect(page.locator("body"), "the bars are as light as the board").toHaveClass(/\bworld-active\b/u); await expect(page.locator(".frame-board-book"), "what the board's author wrote can be read, though no World Map was ever shown").toBeVisible();
  const spot = await page.evaluate(() => { const { systems, screenOf } = (window as unknown as { __scene: { systems: { name: string; at: { x: number; y: number; z: number } }[]; screenOf(x: number, y: number, z: number): { x: number; y: number } } }).__scene, { x, y, z } = systems.find(({ name }) => name === "portal")!.at, area = document.querySelector("#view-scene")!.getBoundingClientRect(), on = screenOf(x, y, z); return { x: area.x + on.x, y: area.y + on.y }; });
  const under = () => page.evaluate(({ x, y }) => Boolean(document.elementFromPoint(x, y)?.closest("#view-map")), spot);
  await page.mouse.move(spot.x, spot.y, { steps: 4 }); for (let i = 0; i < 120 && (await asked(page)).flat < 1; i++) { if ((await asked(page)).flat === 0) expect(await under(), "what is not seen takes no mouse").toBe(false); await page.mouse.wheel(0, -100); await page.waitForTimeout(90); }
  const { flat, held } = await asked(page); expect(flat).toBe(1); expect(held).toMatch(/^Portal\//u); await expect.poll(under).toBe(true);
  for (let i = 0; i < 80 && (await asked(page)).inside.length; i++) { await page.mouse.wheel(0, 200); await page.waitForTimeout(80); } expect(await asked(page)).toMatchObject({ flat: 0, inside: [] }); expect(errors).toEqual([]);
});

test("a name is what it names: it stays where the hand goes to it, and a press on it leads there", async ({ page }) => {
  await open(page, `${ESTATE}?view=world&scene=/`); await page.waitForFunction(() => "__scene" in window, undefined, { timeout: 20_000 }); await ready(page); await page.waitForTimeout(1500);
  await page.evaluate(() => { const { systems, around, fly } = (window as unknown as { __scene: { systems: { name: string }[]; around(of: unknown): unknown; fly(to: unknown): void } }).__scene; fly(around(systems.find(({ name }) => name === "portal"))); }); await expect.poll(async () => (await asked(page)).inside, { timeout: 10_000 }).toEqual(["portal"]); await page.waitForTimeout(1500);
  const names = stage(page).locator("#labels .name.folder"), name = names.first(), words = (await name.textContent())!, was = (await name.boundingBox())!, span = (await asked(page)).span;
  await page.mouse.move(was.x + was.width / 2, was.y + was.height / 2, { steps: 10 }); await page.waitForTimeout(400); const now = (await names.filter({ hasText: words }).boundingBox())!; expect(Math.hypot(now.x - was.x, now.y - was.y), "it has not gone away from the hand").toBeLessThan(6);
  await page.mouse.down(); await page.mouse.up(); await expect.poll(async () => (await asked(page)).span, { timeout: 10_000 }).toBeLessThan(span * 0.9); expect((await asked(page)).held, "and holds no file behind it").toBeUndefined();
});

test("a file's name stands on its ball or beside it, where it can be taken for no other ball's, and stays there when the hand comes to it", async ({ page }) => {
  await open(page, `${ESTATE}?scene=Portal`); await ready(page); await expect.poll(async () => (await asked(page)).inside, { timeout: 15_000 }).toEqual(["portal"]); await page.waitForTimeout(2500);
  const standing = () => page.evaluate(() => {
    interface File { name: string; folder: unknown; there: boolean; px: number; light: number; at: { x: number; y: number; z: number } } const { files, screenOf } = (window as unknown as { __scene: { files: File[]; screenOf(x: number, y: number, z: number): { x: number; y: number } } }).__scene, area = document.querySelector("#view-scene")!.getBoundingClientRect(), root = document.querySelector("#view-scene")!.shadowRoot ?? document;
    const balls = files.filter(file => file.there && file.light > 0.5 && file.px > 4).map(({ name, folder, px, at }) => { const on = screenOf(at.x, at.y, at.z); return { name, folder, px, x: area.x + on.x, y: area.y + on.y }; });
    return [...root.querySelectorAll<HTMLElement>("#labels .name.file")].filter(each => Number(each.style.opacity) > 0.95).map(each => { const { left, top, right, bottom } = each.getBoundingClientRect(), far = ({ x, y, px }: { x: number; y: number; px: number }): number => Math.hypot(Math.max(left - x, 0, x - right), Math.max(top - y, 0, y - bottom)) - px, near = balls.map(ball => ({ ball, far: far(ball) })).sort((one, other) => one.far - other.far);
      const own = near.find(({ ball }) => ball.name === each.textContent)!; return { name: each.textContent!, x: (left + right) / 2, y: (top + bottom) / 2, on: own.ball.x > left && own.ball.x < right && own.ball.y > top && own.ball.y < bottom, own: own.far, next: near.find(({ ball }) => ball.name !== each.textContent && ball.folder === own.ball.folder)?.far ?? Infinity }; });
  });
  const names = await standing(), beside = names.filter(({ on }) => !on); expect(names.length).toBeGreaterThan(3); expect(beside.length).toBeGreaterThan(0);
  for (const { name, own, next } of beside) expect(own, `${name} is nearest to its own ball`).toBeLessThanOrEqual(Math.max(0, next) + 1);
  const { name, x, y } = beside[0]; await page.mouse.move(x, y, { steps: 8 }); await page.waitForTimeout(500);
  const now = (await standing()).find(each => each.name === name)!; expect(Math.hypot(now.x - x, now.y - y), "it has not gone away from the hand").toBeLessThan(6);
});

test("a file that is searched for on a day it was not there yet is shown as it is today", async ({ page }) => {
  const errors = await open(page, PAST); await turnOn(page); const last = Number(await track(page).getAttribute("aria-valuemax"));
  const there = () => page.evaluate(() => (window as unknown as { __scene: { files: { path: string; there: boolean }[] } }).__scene.files.filter(file => file.there).map(({ path }) => path));
  const today = await there(); await toDay(page, 0); await expect.poll(there).not.toEqual(today); const first = new Set(await there()), later = today.find(path => path.endsWith(".ts") && !first.has(path))!;
  await choose(page, "subject", later.split("/").at(-1)!, { file: later }); await expect.poll(async () => (await asked(page)).held, { timeout: 15_000 }).toBe(later); expect(await dayShown(page)).toBe(last); expect(errors).toEqual([]);
});

test("whoever is in a folder stays in it while the days pass, by the keys and buttons of the page's own bar of time", async ({ page }) => {
  await open(page, PAST); await turnOn(page); const last = Number(await track(page).getAttribute("aria-valuemax")); expect(await dayShown(page)).toBe(last); await expect(page.locator(".history-scrubber:visible"), "there is one bar of time").toHaveCount(1);
  type Folders = { folders: { path: string; parent: unknown; count: number; r: number; at: { x: number; y: number; z: number } }[]; eye: { at: { distanceTo(to: unknown): number } } };
  const off = (path: string) => page.evaluate(path => { const { folders, eye } = (window as unknown as { __scene: Folders }).__scene, folder = folders.find(each => each.path === path)!; return eye.at.distanceTo(folder.at) / folder.r; }, path);
  const counts = () => page.evaluate(() => (window as unknown as { __scene: Folders }).__scene.folders.filter(({ parent, count }) => parent && count > 1).map(({ path }) => path));
  await track(page).focus(); await page.keyboard.press("Home"); await expect.poll(() => dayShown(page)).toBe(0); await page.keyboard.press("ArrowRight"); await expect.poll(() => dayShown(page)).toBe(1); const then = new Set(await counts());
  expect(new URL(page.url()).searchParams.get("day"), "the address says the day").toMatch(/^\d{4}-\d\d-\d\d$/u);
  await page.keyboard.press("End"); await expect.poll(() => dayShown(page)).toBe(last); const path = (await counts()).find(each => then.has(each))!;
  await page.evaluate(path => { const { folders, fly, around } = (window as unknown as { __scene: Folders & { fly(to: unknown): void; around(of: unknown): { span: number } } }).__scene, stand = around(folders.find(each => each.path === path)); fly({ ...stand, span: stand.span * 0.75 }); }, path);
  await expect.poll(() => off(path), { timeout: 10_000 }).toBeLessThan(0.05); await page.waitForTimeout(1500); for (const day of [1, 2, 3, last]) { await toDay(page, day); await page.waitForTimeout(700); expect(await off(path), `on day ${day}`).toBeLessThan(0.5); }
});

test("a mark stands as tall as its day is large, the coarse buttons go from landmark to landmark, and the largest changes are told as a story", async ({ page }) => {
  await open(page, PAST); await turnOn(page); const scene = () => page.evaluate(() => { const { much, landmarks, step } = (window as unknown as { __scene: { much(): { much: number[] }; landmarks(): number[]; step(): number } }).__scene; return { much: much().much, landmarks: landmarks(), step: step() }; });
  // The marks are those of the place one is in, and the story is told of all of it: so one stands before all of it.
  await page.locator("#scene-crumbs .frame-crumb").first().click(); await expect.poll(async () => (await asked(page)).inside, { timeout: 15_000 }).toEqual([]); await page.waitForTimeout(500);
  const { much, landmarks } = await scene(), tall = await page.locator(".scene-time .history-tick").evaluateAll(ticks => ticks.map(tick => [Number((tick as HTMLElement).dataset.step), Number((tick as HTMLElement).style.getPropertyValue("--tall"))]));
  expect(tall.sort((a, b) => b[1] - a[1])[0][0]).toBe(much.indexOf(Math.max(...much))); expect(landmarks[0]).toBe(0);
  await page.locator(".scene-time").getByRole("button", { name: "Previous marked day" }).click(); await expect.poll(async () => (await scene()).step).toBe(landmarks.filter(day => day < much.length - 1).at(-1));
  await page.locator(".frame-story").click(); await expect(page.locator(".story-card")).toBeVisible(); await expect(page.locator(".story-card h2")).toHaveText("Its largest changes"); await expect.poll(async () => (await scene()).step, { timeout: 10_000 }).toBe(0);
  await page.locator(".story-card").getByRole("button", { name: "Next" }).click(); await expect.poll(async () => (await scene()).step, { timeout: 10_000 }).toBe(landmarks[1]); await expect(page.locator(".story-words")).toContainText(/came|went|changed/u);
});

test("a story of the board is told with the one card there is, down into a file and out along a connection", async ({ page }) => {
  test.setTimeout(90_000); const errors = await open(page, `${ESTATE}?scene=/`); await ready(page); await page.locator(".frame-story").click(); const first = page.locator(".item-menu:visible button").first(); if (await first.count()) await first.click();
  const card = page.locator(".story-card"), next = card.getByRole("button", { name: "Next" }), steps = Number((await card.locator(".story-count").textContent())!.split("/")[1]); await expect(card).toBeVisible(); expect(steps).toBeGreaterThan(2); let flat = 0;
  for (let step = 1; step < steps; step++) { await next.click(); await expect(card.locator(".story-count")).toHaveText(`${step + 1} / ${steps}`); await expect(page.locator("body"), `step ${step + 1} is where it says`).not.toHaveClass(/story-away/u); await page.waitForTimeout(3200); if ((await asked(page)).flat === 1) flat++; }
  expect(flat, "some of it is told in 2D maps").toBeGreaterThan(0); await expect(page.locator(".story-card:visible")).toHaveCount(1); await card.getByRole("button", { name: "End the story" }).click(); await expect(card).toBeHidden(); expect(errors).toEqual([]);
});

test("whatever is searched for next is gone to as well, a file or a folder", async ({ page }) => {
  await open(page, `${ESTATE}?view=world&scene`); await page.waitForFunction(() => "__scene" in window, undefined, { timeout: 20_000 }); await below(page, false);
  await choose(page, "subject", "GatewayClient.cs", { file: FILE }); await expect.poll(async () => (await asked(page)).held, { timeout: 15_000 }).toBe(FILE); await page.waitForTimeout(3000);
  await page.locator("#search-subject").fill(""); await choose(page, "subject", "HubProxy.cs", { file: "Gateway/Wcf/HubProxy.cs" }); await expect.poll(async () => [(await asked(page)).held, (await asked(page)).inside], { timeout: 15_000 }).toEqual(["Gateway/Wcf/HubProxy.cs", ["gateway"]]);
  await page.locator("#search-subject").fill(""); await choose(page, "subject", "Portal/Models", { directory: "Portal/Models" }); await expect.poll(async () => [(await asked(page)).held, (await asked(page)).inside], { timeout: 15_000 }).toEqual([undefined, ["portal"]]);
});

test("what is held is said by the page's own panel, 2D and 3D lead to and fro, and one Escape does one thing", async ({ page }) => {
  await open(page, `${ESTATE}?scene=portal`); await ready(page); await expect.poll(async () => (await asked(page)).inside, { timeout: 10_000 }).toEqual(["portal"]); await expect(page.locator(".perspective-controls:visible"), "there is one dock").toHaveCount(1);
  await expect(dock(page, "3D")).toHaveAttribute("aria-pressed", "true"); await dock(page, "2D").click(); await expect.poll(async () => (await asked(page)).flat, { timeout: 15_000 }).toBe(1); const { held } = await asked(page); expect(held).toMatch(/^Portal\//u); await expect(dock(page, "2D")).toHaveAttribute("aria-pressed", "true");
  // The key is closed by the first Escape, and nothing else happens; the second leads out of the 2D map.
  await dock(page, "Key").click(); await expect(page.locator("#frame-key")).toBeVisible(); await page.keyboard.press("Escape"); await expect(page.locator("#frame-key")).toBeHidden(); await page.waitForTimeout(500); expect((await asked(page)).flat).toBe(1);
  await page.keyboard.press("Escape"); await expect.poll(async () => (await asked(page)).flat, { timeout: 10_000 }).toBe(0); expect((await asked(page)).held).toBe(held); await expect(page.locator("#small-panel h2")).toHaveText(held!.split("/").at(-1)!); await expect(dock(page, "3D")).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape"); await expect(page.locator("#small-panel")).toBeHidden(); expect((await asked(page)).inside).toEqual(["portal"]);
  await dock(page, "Flow").click(); await expect(dock(page, "Structure")).toHaveAttribute("aria-pressed", "false");
});

test("a building that is pressed says what it is, and between the buildings only what is asked for is drawn", async ({ page }) => {
  await open(page, `${ESTATE}?scene=/`); await ready(page); await page.waitForTimeout(1200); const drawn = () => page.evaluate(() => { const { wires, scene } = (window as unknown as { __scene: { wires(): { wire: { seen: number } }[]; scene: unknown } }).__scene; void scene; return wires().filter(({ wire }) => wire.seen > 0.5).length; });
  expect(await drawn(), "at first there is no line on the board").toBe(0); await expect(dock(page, "Show connections")).toHaveAttribute("aria-pressed", "false"); await expect(dock(page, "2D"), "no button that does nothing here").toBeHidden();
  await dock(page, "Show connections").click(); await expect.poll(drawn).toBeGreaterThan(2); await dock(page, "Show connections").click(); await expect.poll(drawn).toBe(0);
  const name = stage(page).locator("#labels .name.system", { hasText: "gateway" }), at = (await name.boundingBox())!; await page.mouse.move(at.x + at.width / 2, at.y + 8, { steps: 5 }); await expect.poll(drawn, "pointed at it shows its own").toBeGreaterThan(0);
  await page.mouse.down(); await page.mouse.up(); const card = page.locator(".scene-card"); await expect(card.locator("h2")).toHaveText("gateway"); await expect(card).toContainText("Uses"); await page.waitForTimeout(900); expect((await asked(page)).inside, "a press shows, and does not go in").toEqual([]); await card.getByRole("button", { name: "Close" }).click(); await expect(card).toBeHidden(); await page.mouse.move(8, 400); await expect.poll(drawn, "what was pressed stays when its card is closed").toBeGreaterThan(0);
});

test("one goes from building to building: each press keeps what it shows, the address says so, Escape lets go, and a double press goes in", async ({ page }) => {
  const errors = await open(page, `${ESTATE}?scene=/`); await ready(page); await page.waitForTimeout(1200); const card = page.locator(".scene-card"), kept = () => new URL(page.url()).searchParams.getAll("with");
  const over = async (name: string) => { const box = (await stage(page).locator("#labels .name.system", { hasText: new RegExp(`^${name}`, "u") }).first().boundingBox())!; return [box.x + box.width / 2, box.y + 8] as const; };
  await page.mouse.click(...await over("gateway")); await expect(card.locator("h2")).toHaveText("gateway"); await expect.poll(kept).toEqual(["gateway"]); await page.waitForTimeout(1200);
  await page.mouse.click(...await over("portal")); await expect(card.locator("h2")).toHaveText("portal"); await expect.poll(kept).toEqual(["gateway", "portal"]); expect((await asked(page)).inside).toEqual([]);
  // Whoever gets the address sees the same: both pressed, the last of them open.
  await page.reload(); await ready(page); await expect(card.locator("h2")).toHaveText("portal"); await expect.poll(kept).toEqual(["gateway", "portal"]); await page.waitForTimeout(1500);
  for (let i = 0; i < 4 && kept().length; i++) { await page.keyboard.press("Escape"); await page.waitForTimeout(400); } expect(kept()).toEqual([]); await expect(card).toBeHidden(); await page.waitForTimeout(1200);
  await page.mouse.dblclick(...await over("gateway")); await expect.poll(async () => (await asked(page)).inside, { timeout: 10_000 }).toEqual(["gateway"]); expect(errors).toEqual([]);
});

test("the keyboard goes the same ways: to a building, to the next that way, a press, and in", async ({ page }) => {
  const errors = await open(page, `${ESTATE}?scene=/`); await ready(page); await page.waitForTimeout(1200); const at = () => stage(page).locator("#stops button:focus").getAttribute("aria-label", { timeout: 500 }).catch(() => null), card = page.locator(".scene-card");
  let first: string | null = null; for (let i = 0; i < 40 && !first; i++) { await page.keyboard.press("Tab"); first = await at(); } expect(first, "Tab comes to a building").not.toBeNull();
  let next = first; for (const key of ["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"]) { await page.keyboard.press(key); next = await at(); if (next !== first) break; } expect(next, "an arrow goes to another").not.toBe(first); expect(next).not.toBeNull();
  await page.keyboard.press("Space"); await expect(card).toBeVisible(); const name = (await card.locator("h2").textContent())!; expect(next).toContain(name); expect((await asked(page)).inside).toEqual([]);
  await page.keyboard.press("Enter"); await expect.poll(async () => (await asked(page)).inside, { timeout: 10_000 }).toEqual([name]); expect(errors).toEqual([]);
});

test("the board stands there in clear glass while the scene is made, and no other map before it", async ({ page }) => {
  await page.addInitScript(() => { const seen: string[] = []; Object.assign(window, { __seen: seen }); const look = (): void => { const body = document.body; if (body) { const world = document.querySelector<HTMLElement>("#view-world"); if (body.classList.contains("scene-coming") && !seen.includes("glass") && document.querySelector("#view-scene canvas")) seen.push("glass"); if (world && world.checkVisibility({ visibilityProperty: true }) && world.querySelector("g") && !body.classList.contains("scene-on") && !seen.includes("world")) seen.push("world"); if (body.classList.contains("scene-on") && !seen.includes("scene")) seen.push("scene"); } requestAnimationFrame(look); }; requestAnimationFrame(look); });
  const errors: string[] = []; page.on("pageerror", error => errors.push(error.message)); const comes = async (): Promise<string[]> => { await page.goto(`${PAST}?scene=/`); await ready(page); await expect(page.locator("body")).not.toHaveClass(/\bscene-coming\b/u); return page.evaluate(() => (window as unknown as { __seen: string[] }).__seen); };
  expect(await comes(), "one building with a history is entered at once").toEqual(["scene"]);
  await page.route("**/explorer-scene.json", async route => { const answer = await route.fetch(), { days: _days, ...today } = await answer.json() as Record<string, unknown>; void _days; await route.fulfill({ json: today }); }); expect(await comes()).toEqual(["glass", "scene"]); expect(errors).toEqual([]);
});

test("how finely it is drawn is chosen in the key, says what it costs, and is remembered", async ({ page }) => {
  const errors = await open(page, `${ESTATE}?scene=/`); await ready(page); await dock(page, "Key").click(); const levels = page.locator("#scene-graphics"), level = (name: string) => levels.getByRole("button", { name, exact: true }), wide = async () => Number(/(\d+) \u00d7/u.exec(await levels.locator(".graphics-says").textContent() ?? "")?.[1]);
  await expect(level("Automatic")).toHaveAttribute("aria-pressed", "true"); const size = page.viewportSize()!.width;
  await level("Low").click(); await expect(level("Low")).toHaveAttribute("aria-pressed", "true"); await expect.poll(wide).toBeLessThan(size); await level("Ultra").click(); await expect.poll(wide).toBeGreaterThan(size);
  await level("Medium").click(); await page.reload(); await ready(page); await dock(page, "Key").click(); await expect(level("Medium")).toHaveAttribute("aria-pressed", "true");
  // A level sets every thing by itself back, also the one that was turned last.
  const glow = levels.locator(".tuning-slider", { hasText: "Glow" }).locator("input"); await level("High").click(); await levels.locator("summary").click(); await expect(glow).toHaveValue("0.5"); await glow.focus(); await page.keyboard.press("Home"); await expect(glow).toHaveValue("0"); await expect(level("High")).toHaveAttribute("aria-pressed", "false"); await level("High").click(); await expect(glow).toHaveValue("0.5");
  // At rest it is put together of as many pictures as the level says, however long it stood there while something on it changed.
  await level("Medium").click(); await dock(page, "Key").click(); for (let i = 0; i < 40; i++) { await page.mouse.move(500 + 8 * i, 420); await page.waitForTimeout(30); } const made = () => page.evaluate(() => { const { graphics } = (window as unknown as { __scene: { graphics: { together: number; look: { rest: number } } } }).__scene; return [graphics.together, graphics.look.rest]; }); await expect.poll(made, { timeout: 15_000 }).toEqual([16, 16]); expect(errors).toEqual([]);
});

test("the address says where one stands, a reload stands there again, and Back goes back", async ({ page }) => {
  test.setTimeout(90_000);
  await open(page, `${ESTATE}?scene=/`); await ready(page); await expect.poll(() => standsAt(page)).toBe("/");
  await choose(page, "subject", "GatewayClient.cs", { file: FILE }); await expect.poll(async () => (await asked(page)).flat, { timeout: 20_000 }).toBe(1); await expect.poll(() => standsAt(page)).toBe(FILE); const deep = page.url();
  await page.locator("#scene-crumbs .frame-crumb").first().click(); await expect.poll(() => standsAt(page), { timeout: 15_000 }).toBe("/"); await page.reload(); await ready(page); await page.waitForTimeout(1500); expect((await asked(page)).inside, "whoever left it on the board finds the board").toEqual([]);
  await page.goto(deep); await ready(page); await expect.poll(async () => (await asked(page)).held, { timeout: 15_000 }).toBe(FILE);
  await page.locator("#scene-crumbs .frame-crumb").first().click(); await expect.poll(() => standsAt(page), { timeout: 15_000 }).toBe("/"); await page.locator("#history-back").click(); await expect.poll(async () => (await asked(page)).held, { timeout: 15_000 }).toBe(FILE);
});

test("begins where one was", async ({ page }) => {
  await open(page, `${ESTATE}?view=world`); await choose(page, "subject", "GatewayClient.cs", { file: FILE }); await expect(page.locator("#view-map.active .node-card").first()).toBeVisible();
  await turnOn(page); await expect.poll(async () => (await asked(page)).held).toBe(FILE); expect((await asked(page)).inside).toEqual(["portal"]);
});

test("stays above the 2D map for whoever turns that off", async ({ page }) => {
  await open(page, `${ESTATE}?view=world&scene`); await page.waitForFunction(() => "__scene" in window, undefined, { timeout: 20_000 });
  await below(page, false); await choose(page, "subject", "GatewayClient.cs", { file: FILE });
  await expect.poll(async () => (await asked(page)).span < 60 && (await asked(page)).held === FILE, { timeout: 20_000 }).toBe(true); await page.waitForTimeout(1200); expect((await asked(page)).flat).toBe(0);
});

test("a file that was read only in part wears the amber of the sign before its building, and the sign leads to it", async ({ page }) => {
  // Every sample of ours is read whole, so one line of one file is said to be unread on the way to the page.
  await page.route("**/explorer-data.json", async route => { const answer = await route.fetch(), data = await answer.json() as { graph: { files: Record<string, { unreadLines?: number[] }> } }; data.graph.files[FILE].unreadLines = [12]; await route.fulfill({ response: answer, json: data }); });
  const errors = await open(page, `${ESTATE}?scene=/`); await ready(page); await page.waitForTimeout(1500);
  const sign = await page.evaluate(() => {
    const { systems, screenOf } = (window as unknown as { __scene: { systems: { name: string; painted: { mesh: { position: { x: number; y: number; z: number }; rotation: { y: number } }; wide: number; signs: { sign: { key: string }; from: number; to: number }[] } | null }[]; screenOf(x: number, y: number, z: number): { x: number; y: number } } }).__scene, { mesh: { position: at, rotation: { y: turn } }, wide, signs } = systems.find(({ name }) => name === "portal")!.painted!;
    const { from, to } = signs.find(({ sign: { key } }) => key === "doubt")!, along = ((from + to) / 2 - 0.5) * wide, area = document.querySelector("#view-scene")!.getBoundingClientRect(), on = screenOf(at.x + along * Math.cos(turn), at.y, at.z - along * Math.sin(turn)); return { x: area.x + on.x, y: area.y + on.y };
  });
  await page.mouse.move(sign.x, sign.y, { steps: 4 }); await page.mouse.down(); await page.mouse.up(); const entry = page.locator(".small-panel:visible").getByText("GatewayClient.cs").first(); await expect(entry).toBeVisible(); await entry.click(); await expect.poll(async () => (await asked(page)).held, { timeout: 10_000 }).toBe(FILE); await page.waitForTimeout(600);
  // In the building its name has the triangle, and no other has.
  await page.evaluate(() => { const { systems, around, fly, hold } = (window as unknown as { __scene: { systems: { name: string; root: unknown }[]; around(of: unknown): unknown; fly(to: unknown): void; hold(file: null): void } }).__scene; hold(null); fly(around(systems.find(({ name }) => name === "portal")!.root)); }); await expect(stage(page).locator("#labels .name.partly")).toHaveText(["GatewayClient.cs"], { timeout: 10_000 }); // And its ball has the broken ring, which no other has.
  expect(await page.evaluate(() => { interface Drawn { geometry?: { attributes: Record<string, { array: ArrayLike<number> }> } } const { scene, files } = (window as unknown as { __scene: { scene: { traverse(see: (each: Drawn) => void): void }; files: { path: string }[] } }).__scene, ringed = new Set<string>(); scene.traverse(({ geometry }) => { const ring = geometry?.attributes.partly; if (ring) Array.from(ring.array).forEach((much, i) => { if (much && files[i]) ringed.add(files[i].path); }); }); return [...ringed]; })).toEqual([FILE]); expect(errors).toEqual([]);
});

test("one can look up from below, where the ground is gone and its parts have only their edges, and comes back over it", async ({ page }) => {
  const errors = await open(page, `${ESTATE}?scene=/`); await ready(page); await page.waitForTimeout(1200); const look = () => page.evaluate(() => { const { eye: { lift }, camera: { position: { y } } } = (window as unknown as { __scene: { eye: { lift: number }; camera: { position: { y: number } } } }).__scene; return { lift, y }; }), drag = async (by: number): Promise<void> => { await page.mouse.move(640, 400); await page.mouse.down({ button: "right" }); for (let i = 1; i <= 10; i++) await page.mouse.move(640, 400 + by * i / 10); await page.mouse.up({ button: "right" }); await page.waitForTimeout(250); };
  const above = await look(); expect(above.y).toBeGreaterThan(0); for (let i = 0; i < 8 && (await look()).lift > -0.59; i++) await drag(-300); const below_ = await look(); expect(below_.lift).toBeCloseTo(-0.6, 2); expect(below_.y).toBeLessThan(0);
  await expect(stage(page).locator("#labels .name.system").first(), "buildings are called by their names from there as well").toBeVisible(); for (let i = 0; i < 8 && (await look()).lift < 0.5; i++) await drag(300); expect((await look()).y).toBeGreaterThan(0); expect(errors).toEqual([]);
});

test("plays the past it was given, and makes no sound before it is asked to", async ({ page }) => {
  await page.addInitScript(() => { const Real = window.AudioContext; (window as unknown as { ears: number }).ears = 0; window.AudioContext = class extends Real { constructor(options?: AudioContextOptions) { super(options); (window as unknown as { ears: number }).ears++; } }; });
  const errors = await open(page, PAST); await turnOn(page); const last = await dayShown(page), ears = () => page.evaluate(() => (window as unknown as { ears: number }).ears), bar = page.locator(".scene-time");
  expect(last).toBeGreaterThan(0); await expect(dock(page, "Sound")).toHaveAttribute("aria-pressed", "false");
  await bar.getByRole("button", { name: "Play" }).click(); await expect.poll(() => dayShown(page), { timeout: 10_000 }).toBeLessThan(last); expect(await ears()).toBe(0);
  await bar.getByRole("button", { name: "Pause" }).click(); await dock(page, "Sound").click(); await expect(dock(page, "Sound")).toHaveAttribute("aria-pressed", "true"); await expect.poll(ears).toBeGreaterThan(0);
  // A letter that is typed is a letter.
  await dock(page, "Layout tuning").click(); await page.locator("#scene-desk").getByRole("button", { name: "Paste" }).click(); await page.locator("#scene-desk textarea").pressSequentially("m"); await expect(dock(page, "Sound")).toHaveAttribute("aria-pressed", "true"); expect(errors).toEqual([]);
});

test("the whole history is saved as a song, and it is the same file to the byte that the command line writes", async ({ page }, info) => {
  const errors = await open(page, `${PAST}?scene=/`); await ready(page); const keep = page.locator(".scene-time .scene-keep"); await expect(keep).toHaveAttribute("aria-label", /^Save it as a song \(MP3/u); const [file] = await Promise.all([page.waitForEvent("download", { timeout: 60_000 }), keep.click()]); expect(file.suggestedFilename()).toMatch(/\.mp3$/u); await expect(keep).not.toHaveClass(/\bbusy\b/u);
  const own = info.outputPath("page.mp3"), other = info.outputPath("command.mp3"); await file.saveAs(own); execFileSync(process.execPath, ["--import", "tsx", "scripts/live-documentation/song.ts", "dist/explorer/samples/history", "--output", other], { env: { ...process.env, TSX_TSCONFIG_PATH: path.resolve("tsconfig.base.json") } }); expect(readFileSync(own).equals(readFileSync(other))).toBe(true); expect(errors).toEqual([]);
});

test("a press that takes the scene back before it is there leaves the World Map, and another brings the scene", async ({ page }) => {
  // Once while what it is made of is still on its way, and once while the card makes ready for it.
  await page.addInitScript(() => { let scene: unknown; Object.defineProperty(window, "__scene", { configurable: true, get: () => scene, set: made => { scene = made; if (sessionStorage.getItem("press")) { sessionStorage.removeItem("press"); setTimeout(() => document.querySelector<HTMLElement>(".frame-scene")!.click()); } } }); });
  let held = true; await page.route("**/explorer-scene.json", async route => { if (held) await page.waitForTimeout(2500); const answer = await route.fetch(), { days: _days, ...today } = await answer.json() as Record<string, unknown>; void _days; await route.fulfill({ json: today }).catch(() => undefined); });
  const back = async (): Promise<void> => { await expect(button(page)).toHaveAttribute("aria-pressed", "false"); await expect(page.locator("body")).not.toHaveClass(/\bscene-(?:coming|on)\b/u); await expect(page.locator("#world-root"), "the World Map is drawn, which here says that it has no board").toContainText("carries no board"); await expect(page.locator("#view-scene > canvas")).toHaveCount(0); };
  const errors = await open(page, `${PAST}?view=world&scene=/`); await expect(page.locator("body")).toHaveClass(/\bscene-coming\b/u); await button(page).click(); await back(); await page.waitForTimeout(3000); await back();
  held = false; await page.evaluate(() => sessionStorage.setItem("press", "once")); await page.goto(`${PAST}?view=world&scene=/`); await page.waitForFunction(() => "__scene" in window && (window as unknown as { __scene?: unknown }).__scene); await back(); await page.waitForTimeout(1500); await back();
  await turnOn(page); await expect(page.locator("#world-root")).toBeHidden(); expect(errors).toEqual([]);
});

test("other colours chosen while it is made ready leave no picture hanging before it", async ({ page }) => {
  await page.addInitScript(() => { let scene: unknown, chosen = false; Object.defineProperty(window, "__scene", { configurable: true, get: () => scene, set: made => { scene = made; if (chosen) return; chosen = true; setTimeout(() => { const palette = document.querySelector<HTMLSelectElement>("#tuning-palette")!; palette.value = "paper"; palette.dispatchEvent(new Event("change", { bubbles: true })); }); } }); });
  await page.route("**/explorer-scene.json", async route => { const answer = await route.fetch(), { days: _days, ...today } = await answer.json() as Record<string, unknown>; void _days; await route.fulfill({ json: today }); });
  const errors = await open(page, `${PAST}?scene=/`); await ready(page); await expect(page.locator("#tuning-palette")).toHaveValue("paper"); await expect(page.locator("#view-scene > canvas")).toHaveCount(0, { timeout: 15_000 }); await expect(button(page)).toHaveAttribute("aria-pressed", "true"); await expect(page.locator("body")).not.toHaveClass(/\bscene-coming\b/u); expect(errors).toEqual([]);
});

test("a shared view shows the buildings that were pressed from where they were looked at, as an address and pasted", async ({ page, context }) => {
  await open(page, `${ESTATE}?scene=/`); await ready(page); await page.waitForTimeout(1200); const look = (on: Page) => on.evaluate(() => { const { at, span, turn, lift } = (window as unknown as { __scene: { eye: { at: { x: number; y: number; z: number }; span: number; turn: number; lift: number } } }).__scene.eye; return [at.x, at.y, at.z, span, turn, lift]; }), kept = (on: Page) => new URL(on.url()).searchParams.getAll("with");
  for (const name of ["gateway", "portal"]) { const box = (await stage(page).locator("#labels .name.system", { hasText: new RegExp(`^${name}`, "u") }).first().boundingBox())!; await page.mouse.click(box.x + box.width / 2, box.y + 8); await page.waitForTimeout(1200); }
  await page.mouse.move(720, 500); for (let i = 0; i < 4; i++) { await page.mouse.wheel(0, -60); await page.waitForTimeout(60); } await dock(page, "Turn right").click(); await page.waitForTimeout(1500); const theirs = await look(page); expect(kept(page)).toEqual(["gateway", "portal"]);
  await page.locator("#share-view-btn").click(); const link = await page.evaluate(() => [...document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(".share-popover input, .share-popover textarea")].map(({ value }) => value).find(value => value.startsWith("http")) ?? "");
  const same = async (on: Page): Promise<void> => { await expect(on.locator(".scene-card h2")).toHaveText("portal"); await expect.poll(() => kept(on)).toEqual(["gateway", "portal"]); await on.waitForTimeout(1500); const mine = await look(on); theirs.forEach((value, i) => expect(Math.abs(mine[i] - value), `number ${i} of where one looks from`).toBeLessThan(0.02 * theirs[3])); };
  const other = await context.newPage(); await other.goto(link); await ready(other); await same(other);
  // Somebody who is in the scene already, and elsewhere.
  await other.goto(new URL(`${ESTATE}?scene=/`, page.url()).href); await ready(other); await other.waitForTimeout(1200); if (!await other.getByLabel("Open shared view").isVisible()) await other.locator("#share-view-btn").click(); await other.getByLabel("Open shared view").fill(link); await other.getByLabel("Open shared view").press("Enter"); await same(other);
});

test("Play and Save wait for a piece that is not written yet, however often they are pressed", async ({ page }) => {
  // Whoever writes it beside the page takes a while to be asked.
  test.setTimeout(120_000);
  await page.addInitScript(() => { const Real = window.Worker; window.Worker = class extends Real { override postMessage(message: unknown, how?: StructuredSerializeOptions | Transferable[]): void { if (typeof message === "object" && message !== null && "wanted" in message) setTimeout(() => super.postMessage(message, how as Transferable[]), 1500); else super.postMessage(message, how as Transferable[]); } }; });
  const errors = await open(page, `${PAST}?scene=/`), bar = page.locator(".scene-time"); await ready(page);
  // The last press comes just as it begins, before anybody can have seen that it does: that one asks for it as well.
  await page.evaluate(() => { const play = document.querySelector<HTMLElement>('.scene-time button[aria-label="Play"]')!, seen = new MutationObserver(() => { if (play.getAttribute("aria-label") === "Pause") { seen.disconnect(); setTimeout(() => { play.click(); document.body.dataset.pressed = "late"; }, 40); } }); seen.observe(play, { attributes: true, attributeFilter: ["aria-label"] }); });
  const pause = bar.getByRole("button", { name: "Pause" }), press = (): Promise<void> => page.evaluate(() => document.querySelector<HTMLElement>('.scene-time button[aria-label="Play"]')?.click());
  for (let i = 0; i < 3; i++) { await press(); await page.waitForTimeout(150); } await expect(page.locator("body")).toHaveAttribute("data-pressed", "late", { timeout: 20_000 }); await expect(pause).toBeVisible(); await page.waitForTimeout(500); await expect(pause).toBeVisible(); await pause.click(); await expect(pause).toHaveCount(0);
  await page.reload(); await ready(page); const keep = bar.locator(".scene-keep"), download = page.waitForEvent("download", { timeout: 60_000 }); await keep.click(); await expect(keep, "the press is answered at once").toHaveClass(/\bbusy\b/u); await bar.getByRole("button", { name: "Play" }).click(); expect((await download).suggestedFilename()).toMatch(/\.mp3$/u); await expect(keep).not.toHaveClass(/\bbusy\b/u);
  // A second press takes the first back, also while it waits.
  await page.reload(); await ready(page); await keep.click(); await expect(keep).toHaveClass(/\bbusy\b/u); await keep.click(); await expect(keep).not.toHaveClass(/\bbusy\b/u); expect(errors).toEqual([]);
});

test("fits a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 }); await open(page, PAST); await turnOn(page);
  for (const bar of [".perspective-controls", ".scene-time"]) { const box = (await page.locator(bar).boundingBox())!; expect([bar, box.x >= 0, box.x + box.width <= 390]).toEqual([bar, true, true]); }
  const play = (await page.locator(".scene-time").getByRole("button", { name: "Play" }).boundingBox())!; expect(play.x).toBeGreaterThanOrEqual(0);
});

test("is shared as a link that stands where one stands, and above the code for whoever wishes that", async ({ page, context }) => {
  await open(page, `${ESTATE}?view=world&scene`); await ready(page); expect(new URL(page.url()).searchParams.has("scene"), "a reload opens it again").toBe(true);
  await below(page, false); expect(new URL(page.url()).searchParams.has("above")).toBe(true);
  await choose(page, "subject", "GatewayClient.cs", { file: FILE }); await expect.poll(async () => (await asked(page)).held, { timeout: 20_000 }).toBe(FILE); await page.waitForTimeout(2500);
  await page.locator("#share-view-btn").click(); const link = await page.evaluate(() => [...document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(".share-popover input, .share-popover textarea")].map(({ value }) => value).find(value => value.startsWith("http")) ?? "");
  expect(link).toContain(`scene=${FILE}&above`);
  const other = await context.newPage(); await other.goto(link); await ready(other); await expect.poll(async () => (await asked(other)).held).toBe(FILE); await other.waitForTimeout(1500); expect((await asked(other)).flat).toBe(0);
  await button(other).click(); await expect(other.locator("body")).not.toHaveClass(/\bscene-on\b/u); expect(new URL(other.url()).searchParams.has("scene")).toBe(false);
});

test("takes a folder that is put on the board, finds the way between the two, and keeps its place in a saved copy", async ({ page }, info) => {
  test.setTimeout(60_000); const estate = path.resolve(__dirname, "../integration/programs/csharp/estate"), errors: string[] = []; page.on("pageerror", error => errors.push(error.message));
  await page.addInitScript(() => { delete (window as { showDirectoryPicker?: unknown }).showDirectoryPicker; }); await page.goto("/live-documentation-scanner.html");
  await page.setInputFiles("#scanner-folder-input", path.join(estate, "Portal")); await page.locator("#scanner-start-scan").click(); await expect(button(page)).toBeVisible({ timeout: 30_000 }); await turnOn(page);
  await page.locator("#scene-crumbs .frame-crumb").first().click(); await expect.poll(async () => (await asked(page)).inside, { timeout: 10_000 }).toEqual([]); await page.waitForTimeout(1200);
  type Ground = { systems: { name: string; at: { x: number; z: number } }[]; wires(): unknown[] }; const ground = () => page.evaluate(() => { const { systems, wires } = (window as unknown as { __scene: Ground }).__scene; return { stands: systems.map(({ name, at }) => [name, Math.round(at.x), Math.round(at.z)]), wires: wires().length }; });
  const before = await ground(); expect(before.stands).toHaveLength(1);
  // A free place is offered where the pointer rests, and pressed.
  const area = (await page.locator("#view-scene").boundingBox())!, spot = { x: area.x + area.width * 0.2, y: area.y + area.height * 0.75 }; await page.mouse.move(spot.x + 40, spot.y); await page.mouse.move(spot.x, spot.y, { steps: 4 }); await page.waitForTimeout(500); await page.mouse.click(spot.x, spot.y);
  const panel = page.locator(".scene-card"); await expect(panel.getByRole("button", { name: "Choose a folder" })).toBeVisible(); await page.setInputFiles(".scene-card #newcomer-folder", path.join(estate, "Gateway"));
  await expect(panel.locator(".scene-how").first()).toHaveText(/^\d+ files$/u, { timeout: 20_000 }); await panel.getByRole("button", { name: "Read them" }).click();
  await expect.poll(async () => (await ground().catch(() => before)).stands.map(([name]) => name), { timeout: 30_000 }).toEqual(["Portal", "Gateway"]); const after = await ground(); expect(after.stands[0], "nothing that was there moves").toEqual(before.stands[0]); expect(after.wires, "the call from the one to the other").toBeGreaterThan(0);
  // The rest of the page knows both as well.
  await expect(page.locator("#stats-line")).toContainText("26"); await choose(page, "subject", "HubProxy.cs", { file: "Gateway/Wcf/HubProxy.cs" }); await expect.poll(async () => (await asked(page)).held, { timeout: 15_000 }).toBe("Gateway/Wcf/HubProxy.cs");
  const copy = info.outputPath("copy.html"); writeFileSync(copy, (await page.evaluate(() => window.__liveDocsScanner!.serializeReadOnlyShareHtml()))!); await page.goto(pathToFileURL(copy).href); await expect(button(page)).toBeVisible({ timeout: 30_000 }); await turnOn(page); await expect.poll(async () => (await ground()).stands).toEqual(after.stands); expect(errors).toEqual([]);
});

test("what a system stands on is what it was on each day: packages come with their names lit, bring others along, and go", async ({ page }) => {
  const errors = await open(page, "/samples/history-packages/index.html"); await turnOn(page); type Root = { name: string; version?: string; used: number; below: { name: string }[] };
  const stands = () => page.evaluate(() => (window as unknown as { __scene: { systems: { stands: Root[] }[] } }).__scene.systems.flatMap(({ stands }) => stands.map(({ name, version, used, below }) => [`${name} ${version}`, used, below.map(one => one.name)])));
  const NOW = [["web 2.1.0", 2, ["small@1.0.0", "deep@3.0.0", "deeper@3.0.0"]]]; expect(await stands()).toEqual(NOW);
  await toDay(page, 0); await expect.poll(stands).toEqual([["web 1.0.0", 1, ["small@1.0.0"]]]);
  await toDay(page, 1); await expect.poll(stands).toEqual([["web 2.1.0", 2, ["small@1.0.0", "deep@3.0.0", "deeper@3.0.0"]], ["tool 1.0.0", 1, []]]);
  // The building says what came to stand under it that day, and each of them says what became of it.
  await page.locator("#scene-crumbs .frame-crumb").first().click(); await expect.poll(async () => (await asked(page)).inside, { timeout: 15_000 }).toEqual([]); await page.waitForTimeout(700);
  await page.evaluate(() => { const scene = (window as unknown as { __scene: { systems: object[]; grasp(what: object): void } }).__scene; scene.grasp({ system: scene.systems[0] }); });
  const card = page.locator(".scene-card"), list = (word: string) => card.locator(".scene-list").filter({ has: page.locator(".panel-count", { hasText: word }) }); await expect(list("Came").locator(".panel-end")).toHaveText(["tool"]); await expect(list("Another version")).toContainText("web 1.0.0 \u2192 2.1.0"); await expect(list("Stands on 2")).toContainText("3 more come with them");
  await list("Came").getByRole("button", { name: "tool" }).click(); await expect(card.locator("h2")).toHaveText("tool@1.0.0"); await expect(list("Used by 1")).toContainText("page.ts"); await expect(list("Over time").locator(".panel-end")).toHaveCount(2);
  // A day in its life is a place to go, also the one on which it is no longer there.
  await list("Over time").getByRole("button", { name: /left/u }).click(); await expect.poll(() => dayShown(page)).toBe(2); await expect.poll(stands).toEqual(NOW); await expect(card).toContainText("Not there on this day."); await list("Over time").locator(".panel-end").first().click(); await expect(card.locator("h2")).toHaveText("tool@1.0.0"); expect(errors).toEqual([]);
});

test("a voice is built at the desk, and all of it goes out and comes in as text", async ({ page }) => {
  const errors = await open(page, PAST); await turnOn(page); await dock(page, "Layout tuning").click(); const desk = page.locator(".scene-desk"); await expect(desk.locator(".voice")).toHaveCount(8); await expect(desk.locator(".bench")).toHaveCount(0);
  const settings = () => page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { __scene: { desk: { settings: { voices: Record<string, { sound: string; loud: number; patch?: { attack: number; oscillators: { shape: string }[] } }>; distance: { least: number } } } } }).__scene.desk.settings)) as { voices: Record<string, { sound: string; loud: number; patch?: { attack: number; oscillators: { shape: string }[] } }>; distance: { least: number } });
  await desk.getByLabel("Code: voice").selectOption("Own"); await expect(desk.locator(".bench")).toHaveCount(1); await desk.locator(".bench").getByRole("group", { name: "Oscillator 1" }).getByRole("button", { name: "Saw" }).click(); expect((await settings()).voices.code).toMatchObject({ sound: "Own", patch: { oscillators: [{ shape: "saw" }, {}, {}] } });
  await desk.locator(".bench").getByRole("button", { name: "Wooden bar" }).click(); expect((await settings()).voices.code.patch!.attack).toBe(0.002); const built = await settings();
  await desk.getByRole("button", { name: "Copy" }).click(); const text = await desk.locator("textarea").inputValue(); expect(JSON.parse(text)).toEqual(built);
  await desk.getByRole("button", { name: "As it began" }).click(); expect((await settings()).voices.code.sound).toBe("Wood bars"); await desk.getByRole("button", { name: "Paste" }).click(); await desk.locator("textarea").fill(text); await expect.poll(settings).toEqual(built); expect(errors).toEqual([]);
});

test("everything that sounds has its family: files are struck, packages blown and connections strung, and one press gives all of them other instruments", async ({ page }) => {
  const errors = await open(page, PAST); await turnOn(page); await dock(page, "Layout tuning").click(); const desk = page.locator(".scene-desk"), pill = (name: string) => desk.getByRole("button", { name, exact: true }), sounds = () => page.evaluate(() => Object.fromEntries(Object.entries((window as unknown as { __scene: { desk: { settings: { voices: Record<string, { sound: string }> } } } }).__scene.desk.settings.voices).map(([kind, { sound }]) => [kind, sound])));
  await expect(pill("Wood")).toHaveAttribute("aria-pressed", "true"); expect(await sounds()).toMatchObject({ code: "Wood bars", roots: "Winds", ties: "Low strings", wires: "Bubble" }); await pill("Metal").click(); await expect(pill("Metal")).toHaveAttribute("aria-pressed", "true"); await expect(pill("Wood")).toHaveAttribute("aria-pressed", "false"); expect(await sounds()).toMatchObject({ code: "Vibraphone", roots: "Winds", ties: "Low strings", wires: "Bubble" });
  const heard = () => page.evaluate(() => { const own = window as unknown as { __heard?: { voices: { code: { sound: string } } }; __scene: { desk: { heard: { voices: { code: { sound: string } } } } } }, before = own.__heard?.voices.code.sound; own.__heard = own.__scene.desk.heard; return [before, own.__heard.voices.code.sound]; }); await heard();
  await desk.getByLabel("Code: voice").selectOption("Marimba"); expect(await heard(), "whoever plays can tell the new voice from the one before").toEqual(["Vibraphone", "Marimba"]); await expect(pill("Metal")).toHaveAttribute("aria-pressed", "false"); expect((await sounds()).code).toBe("Marimba"); for (const name of ["Mixolydian", "Lydian", "Phrygian", "Akebono", "Hirajoshi", "Dorian"]) await expect(pill(name)).toBeVisible(); expect(errors).toEqual([]);
});

test("a new connection is drawn when the file that made it is heard, and is one among the rest again; inside a building it makes no sound until somebody gives it one", async ({ page }) => {
  type Drawn = { piece(): { score: { notes: { at: number; voice: string; link?: [number, number] }[] }; slices: number[] } | null; toSlice(day: number): void; drawnNow(): string[][] }; const errors = await open(page, PAST); await turnOn(page); const drawn = () => page.evaluate(() => (window as unknown as { __scene: Drawn }).__scene.drawnNow().length);
  const day = () => page.evaluate(() => { const piece = (window as unknown as { __scene: Drawn }).__scene.piece(), one = piece?.score.notes.find(({ voice }) => voice === "wires"); return piece && one ? piece.slices.filter(at => at <= one.at).length - 1 : -1; }); await expect.poll(day, { timeout: 20_000 }).toBeGreaterThan(0);
  await toDay(page, await day()); await dock(page, "Sound").click(); expect(await drawn()).toBe(0); await page.locator(".scene-time").getByRole("button", { name: "Play" }).click(); await expect.poll(drawn, { timeout: 20_000, intervals: [50] }).toBeGreaterThan(0);
  await page.locator(".scene-time").getByRole("button", { name: "Pause" }).click(); await expect.poll(drawn, { timeout: 10_000 }).toBe(0);
  const silent = () => page.evaluate(() => (window as unknown as { __scene: { piece(): { score: { notes: { voice: string; silent?: true }[] } } } }).__scene.piece().score.notes.filter(({ voice }) => voice === "wires").every(({ silent: own }) => own)); expect(await silent()).toBe(true); await dock(page, "Layout tuning").click(); const desk = page.locator(".scene-desk"); await expect(desk.getByRole("button", { name: "Long is low", exact: true })).toHaveCount(0);
  await desk.getByLabel("Between files: how loud").fill("0.4"); await desk.getByRole("button", { name: "Long is low", exact: true }).click(); await expect(desk.getByRole("button", { name: "Long is low", exact: true })).toHaveAttribute("aria-pressed", "true"); await expect.poll(silent, { timeout: 15_000 }).toBe(false); expect(errors).toEqual([]);
});

test("the button that makes it night stands on the toolbar, and darkens the board and the page's own maps together", async ({ page }) => {
  const errors = await open(page, ESTATE); await turnOn(page); const moon = dock(page, "Dark board"); await expect(moon).toBeVisible(); await expect(moon).toHaveAttribute("aria-pressed", "false"); await moon.click(); await expect(moon).toHaveAttribute("aria-pressed", "true"); await button(page).click(); await expect(page.locator("body")).not.toHaveClass(/\bscene-on\b/u); await expect(page.locator("#view-world .world-tools").getByRole("button", { name: "Dark board", exact: true })).toHaveAttribute("aria-pressed", "true"); expect(errors).toEqual([]);
});

test("kinds of files are hidden with the boxes the page has always had: out of the picture, out of the count and out of the sound, and nothing else changes", async ({ page }) => {
  const errors = await open(page, PAST); await turnOn(page);
  type Scene = { files: { path: string; kind: string; there: boolean; here: number }[]; desk: { heard: { voices: Record<string, { loud: number }>; reach: { low: number } } }; piece(): { score: { notes: unknown[] } } | null; toSlice(day: number): void };
  const now = () => page.evaluate(() => { const { files, desk, piece } = (window as unknown as { __scene: Scene }).__scene, shown = files.filter(({ there, here }) => there && here === 1); return { code: shown.filter(({ kind }) => kind === "implementation").length, other: shown.filter(({ kind }) => kind !== "implementation").length, loud: desk.heard.voices.code.loud, words: desk.heard.voices.words.loud, notes: piece()?.score.notes.length ?? 0 }; });
  await expect.poll(async () => (await now()).notes, { timeout: 20_000 }).toBeGreaterThan(0); const all = await now(); expect(all.code).toBeGreaterThan(0); expect(all.loud).toBeGreaterThan(0);
  await dock(page, "Key").click(); const code = page.locator("#filter-toggle-code"); await expect(code).toBeChecked(); await code.uncheck(); await expect.poll(now).toEqual({ ...all, code: 0, loud: 0 }); await page.keyboard.press("Escape");
  // Through the days it stays so, and the address says it: whoever opens it, or loads the page again, sees and hears the same.
  await toDay(page, 1); await expect.poll(async () => (await now()).code).toBe(0); await page.reload(); await ready(page); await expect.poll(async () => { const { code: seen, loud } = await now(); return { seen, loud }; }, { timeout: 20_000 }).toEqual({ seen: 0, loud: 0 });
  // A file that is gone to by its name is shown, whatever its kind.
  const path = await page.evaluate(() => (window as unknown as { __scene: Scene }).__scene.files.find(({ kind }) => kind === "implementation")!.path); await choose(page, "subject", path.split("/").pop()!, { file: path }); await expect.poll(async () => (await now()).code, { timeout: 20_000 }).toBe(1);
  await page.keyboard.press("Escape"); await dock(page, "Key").click(); await code.check(); await expect.poll(async () => { const { code: seen, loud } = await now(); return { seen: seen > 1, loud }; }, { timeout: 20_000 }).toEqual({ seen: true, loud: all.loud }); expect(errors).toEqual([]);
});

test("whoever has small speakers says so once, and it is no part of the text of the desk", async ({ page }) => {
  const errors = await open(page, PAST); await turnOn(page); await dock(page, "Layout tuning").click(); const desk = page.locator(".scene-desk"), low = () => page.evaluate(() => (window as unknown as { __scene: { desk: { heard: { reach: { low: number } } } } }).__scene.desk.heard.reach.low);
  expect(await low()).toBe(40); await desk.getByRole("button", { name: "Laptop" }).click(); expect(await low()).toBe(200); await desk.getByRole("button", { name: "Copy" }).click(); expect(JSON.parse(await desk.locator("textarea").inputValue())).not.toHaveProperty("reach");
  await page.reload(); await ready(page); expect(await low()).toBe(200); expect(errors).toEqual([]);
});
