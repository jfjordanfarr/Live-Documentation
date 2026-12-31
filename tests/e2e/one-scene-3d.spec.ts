/** The one scene in the Explorer: shown and put away by its button, down to a file's 2D map and out again, its past and its sound. */
import { expect, test, type Page } from "@playwright/test";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { choose } from "./search-bar";

const ESTATE = "/samples/estate/index.html", PAST = "/samples/history/index.html", FILE = "Portal/Services/GatewayClient.cs";
/** What the scene answers when it is asked. */
interface Asked { state(): { flat: number; held?: string }; eye: { span: number }; systems: { name: string; open: number }[] }
const asked = (page: Page) => page.evaluate(() => { const scene = (window as unknown as { __scene: Asked }).__scene; return { ...scene.state(), span: scene.eye.span, inside: scene.systems.filter(({ open }) => open > 0.5).map(({ name }) => name) }; });
const button = (page: Page) => page.locator(".frame-scene"), stage = (page: Page) => page.locator("#view-scene #stage");

async function open(page: Page, where: string): Promise<string[]> {
  const errors: string[] = []; page.on("pageerror", error => errors.push(error.message));
  await page.goto(where); await expect(button(page)).toBeVisible({ timeout: 20_000 }); return errors;
}
async function turnOn(page: Page): Promise<void> {
  await button(page).click(); await expect(page.locator("body")).toHaveClass(/\bscene-on\b/u, { timeout: 20_000 }); await page.waitForFunction(() => "__scene" in window);
}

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
  // The 2D maps of the board's story are laid out ahead, out of sight, and the bars stay as light as the board.
  await expect(stage(page)).toHaveAttribute("data-ahead", /./u, { timeout: 25_000 }); await expect(page.locator("body")).toHaveClass(/\bworld-active\b/u);
  const spot = await page.evaluate(() => { const { systems, screenOf } = (window as unknown as { __scene: { systems: { name: string; at: { x: number; y: number; z: number } }[]; screenOf(x: number, y: number, z: number): { x: number; y: number } } }).__scene, { x, y, z } = systems.find(({ name }) => name === "portal")!.at, area = document.querySelector("#view-scene")!.getBoundingClientRect(), on = screenOf(x, y, z); return { x: area.x + on.x, y: area.y + on.y }; });
  const under = () => page.evaluate(({ x, y }) => Boolean(document.elementFromPoint(x, y)?.closest("#view-map")), spot);
  await page.mouse.move(spot.x, spot.y, { steps: 4 }); for (let i = 0; i < 120 && (await asked(page)).flat < 1; i++) { if ((await asked(page)).flat === 0) expect(await under(), "what is not seen takes no mouse").toBe(false); await page.mouse.wheel(0, -100); await page.waitForTimeout(90); }
  const { flat, held } = await asked(page); expect(flat).toBe(1); expect(held).toMatch(/^Portal\//u); await expect.poll(under).toBe(true);
  for (let i = 0; i < 80 && (await asked(page)).inside.length; i++) { await page.mouse.wheel(0, 200); await page.waitForTimeout(80); } expect(await asked(page)).toMatchObject({ flat: 0, inside: [] }); expect(errors).toEqual([]);
});

test("a name is what it names: it stays where the hand goes to it, and a press on it leads there", async ({ page }) => {
  await open(page, `${ESTATE}?view=world&scene=/`); await page.waitForFunction(() => "__scene" in window, undefined, { timeout: 20_000 }); await stage(page).getByRole("button", { name: "World Map" }).click(); await page.waitForTimeout(2500);
  await page.evaluate(() => { const { systems, around, fly } = (window as unknown as { __scene: { systems: { name: string }[]; around(of: unknown): unknown; fly(to: unknown): void } }).__scene; fly(around(systems.find(({ name }) => name === "portal"))); }); await expect.poll(async () => (await asked(page)).inside, { timeout: 10_000 }).toEqual(["portal"]); await page.waitForTimeout(1500);
  const names = stage(page).locator("#labels .name.folder"), name = names.first(), words = (await name.textContent())!, was = (await name.boundingBox())!, span = (await asked(page)).span;
  await page.mouse.move(was.x + was.width / 2, was.y + was.height / 2, { steps: 10 }); await page.waitForTimeout(400); const now = (await names.filter({ hasText: words }).boundingBox())!; expect(Math.hypot(now.x - was.x, now.y - was.y), "it has not gone away from the hand").toBeLessThan(6);
  await page.mouse.down(); await page.mouse.up(); await expect.poll(async () => (await asked(page)).span, { timeout: 10_000 }).toBeLessThan(span * 0.9); expect((await asked(page)).held, "and holds no file behind it").toBeUndefined();
});

test("a file that is searched for on a day it was not there yet is shown as it is today", async ({ page }) => {
  const errors = await open(page, PAST); await turnOn(page); const slider = stage(page).locator("#days input"), last = await slider.inputValue();
  const there = () => page.evaluate(() => (window as unknown as { __scene: { files: { path: string; there: boolean }[] } }).__scene.files.filter(file => file.there).map(({ path }) => path));
  const today = await there(); await slider.fill("0"); await expect.poll(there).not.toEqual(today); const first = new Set(await there()), later = today.find(path => path.endsWith(".ts") && !first.has(path))!;
  await choose(page, "subject", later.split("/").at(-1)!, { file: later }); await expect.poll(async () => (await asked(page)).held, { timeout: 15_000 }).toBe(later); expect(await slider.inputValue()).toBe(last); expect(errors).toEqual([]);
});

test("whoever is in a folder stays in it while the days pass, and one press leads back to today", async ({ page }) => {
  await open(page, PAST); await turnOn(page); const slider = stage(page).locator("#days input"), last = await slider.inputValue(), today = stage(page).getByRole("button", { name: "Today" }); await expect(today).toBeHidden();
  type Folders = { folders: { path: string; parent: unknown; count: number; r: number; at: { x: number; y: number; z: number } }[]; eye: { at: { distanceTo(to: unknown): number } } };
  const off = (path: string) => page.evaluate(path => { const { folders, eye } = (window as unknown as { __scene: Folders }).__scene, folder = folders.find(each => each.path === path)!; return eye.at.distanceTo(folder.at) / folder.r; }, path);
  const counts = () => page.evaluate(() => (window as unknown as { __scene: Folders }).__scene.folders.filter(({ parent, count }) => parent && count > 1).map(({ path }) => path));
  await slider.fill("1"); await expect(today).toBeVisible(); const then = new Set(await counts()); await today.click(); await expect(slider).toHaveValue(last); const path = (await counts()).find(each => then.has(each))!;
  await page.evaluate(path => { const { folders, fly, around } = (window as unknown as { __scene: Folders & { fly(to: unknown): void; around(of: unknown): { span: number } } }).__scene, stand = around(folders.find(each => each.path === path)); fly({ ...stand, span: stand.span * 0.75 }); }, path);
  await expect.poll(() => off(path), { timeout: 10_000 }).toBeLessThan(0.05); await page.waitForTimeout(1500); for (const day of ["1", "2", "3", last]) { await slider.fill(day); await page.waitForTimeout(700); expect(await off(path), `on day ${day}`).toBeLessThan(0.5); }
});

test("whatever is searched for next is gone to as well, a file or a folder", async ({ page }) => {
  await open(page, `${ESTATE}?view=world&scene`); await page.waitForFunction(() => "__scene" in window, undefined, { timeout: 20_000 }); await stage(page).getByRole("button", { name: "2D", exact: true }).click();
  await choose(page, "subject", "GatewayClient.cs", { file: FILE }); await expect.poll(async () => (await asked(page)).held, { timeout: 15_000 }).toBe(FILE); await page.waitForTimeout(3000);
  await page.locator("#search-subject").fill(""); await choose(page, "subject", "HubProxy.cs", { file: "Gateway/Wcf/HubProxy.cs" }); await expect.poll(async () => [(await asked(page)).held, (await asked(page)).inside], { timeout: 15_000 }).toEqual(["Gateway/Wcf/HubProxy.cs", ["gateway"]]);
  await page.locator("#search-subject").fill(""); await choose(page, "subject", "Portal/Models", { directory: "Portal/Models" }); await expect.poll(async () => [(await asked(page)).held, (await asked(page)).inside], { timeout: 15_000 }).toEqual([undefined, ["portal"]]);
});

test("begins where one was", async ({ page }) => {
  await open(page, `${ESTATE}?view=world`); await choose(page, "subject", "GatewayClient.cs", { file: FILE }); await expect(page.locator("#view-map.active .node-card").first()).toBeVisible();
  await turnOn(page); await expect.poll(async () => (await asked(page)).held).toBe(FILE); expect((await asked(page)).inside).toEqual(["portal"]);
});

test("stays above the 2D map for whoever turns that off", async ({ page }) => {
  await open(page, `${ESTATE}?view=world&scene`); await page.waitForFunction(() => "__scene" in window, undefined, { timeout: 20_000 });
  await stage(page).getByRole("button", { name: "2D", exact: true }).click(); await choose(page, "subject", "GatewayClient.cs", { file: FILE });
  await expect.poll(async () => (await asked(page)).span < 60 && (await asked(page)).held === FILE, { timeout: 20_000 }).toBe(true); await page.waitForTimeout(1200); expect((await asked(page)).flat).toBe(0);
});

test("plays the past it was given, and makes no sound before it is asked to", async ({ page }) => {
  await page.addInitScript(() => { const Real = window.AudioContext; (window as unknown as { ears: number }).ears = 0; window.AudioContext = class extends Real { constructor(options?: AudioContextOptions) { super(options); (window as unknown as { ears: number }).ears++; } }; });
  const errors = await open(page, PAST); await turnOn(page); const slider = stage(page).locator("#days input"), last = Number(await slider.inputValue()), ears = () => page.evaluate(() => (window as unknown as { ears: number }).ears);
  expect(last).toBeGreaterThan(0); await expect(stage(page).getByRole("button", { name: "Sound" })).toHaveAttribute("aria-pressed", "false");
  await stage(page).getByRole("button", { name: "Play" }).click(); await expect.poll(async () => Number(await slider.inputValue()), { timeout: 10_000 }).toBeLessThan(last); expect(await ears()).toBe(0);
  await expect(stage(page).getByRole("button", { name: "Stop" })).toBeVisible(); await stage(page).getByRole("button", { name: "Stop" }).click();
  await stage(page).getByRole("button", { name: "Sound" }).click(); await expect(stage(page).getByRole("button", { name: "Sound" })).toHaveAttribute("aria-pressed", "true"); await expect.poll(ears).toBeGreaterThan(0); expect(errors).toEqual([]);
});

test("fits a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 }); await open(page, PAST); await turnOn(page);
  for (const bar of ["#tools", "#days"]) { const box = (await stage(page).locator(bar).boundingBox())!; expect([bar, box.x >= 0, box.x + box.width <= 390]).toEqual([bar, true, true]); }
  const play = (await stage(page).getByRole("button", { name: "Play" }).boundingBox())!; expect(play.x).toBeGreaterThanOrEqual(0);
});

test("is shared as a link that stands where one stands, and above the code for whoever wishes that", async ({ page, context }) => {
  await open(page, `${ESTATE}?view=world&scene`); await page.waitForFunction(() => "__scene" in window, undefined, { timeout: 20_000 });
  expect(new URL(page.url()).searchParams.has("scene"), "a reload opens it again").toBe(true);
  await stage(page).getByRole("button", { name: "2D", exact: true }).click(); expect(new URL(page.url()).searchParams.has("above")).toBe(true);
  await choose(page, "subject", "GatewayClient.cs", { file: FILE }); await expect.poll(async () => (await asked(page)).held, { timeout: 20_000 }).toBe(FILE);
  await page.locator("#share-view-btn").click(); const link = await page.evaluate(() => [...document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(".share-popover input, .share-popover textarea")].map(({ value }) => value).find(value => value.startsWith("http")) ?? "");
  expect(link).toContain(`scene=${FILE}&above`);
  const other = await context.newPage(); await other.goto(link); await other.waitForFunction(() => "__scene" in window, undefined, { timeout: 20_000 }); await expect.poll(async () => (await asked(other)).held).toBe(FILE); await other.waitForTimeout(1500); expect((await asked(other)).flat).toBe(0);
  await button(other).click(); await expect(other.locator("body")).not.toHaveClass(/\bscene-on\b/u); expect(new URL(other.url()).searchParams.has("scene")).toBe(false);
});

test("takes a folder that is put on the board, finds the way between the two, and keeps its place in a saved copy", async ({ page }, info) => {
  test.setTimeout(60_000); const estate = path.resolve(__dirname, "../integration/programs/csharp/estate"), errors: string[] = []; page.on("pageerror", error => errors.push(error.message));
  await page.addInitScript(() => { delete (window as { showDirectoryPicker?: unknown }).showDirectoryPicker; }); await page.goto("/live-documentation-scanner.html");
  await page.setInputFiles("#scanner-folder-input", path.join(estate, "Portal")); await page.locator("#scanner-start-scan").click(); await expect(button(page)).toBeVisible({ timeout: 30_000 }); await turnOn(page);
  await stage(page).getByRole("button", { name: "World Map" }).click(); await expect.poll(async () => (await asked(page)).inside, { timeout: 10_000 }).toEqual([]); await page.waitForTimeout(1200);
  type Ground = { systems: { name: string; at: { x: number; z: number } }[]; wires(): unknown[] }; const ground = () => page.evaluate(() => { const { systems, wires } = (window as unknown as { __scene: Ground }).__scene; return { stands: systems.map(({ name, at }) => [name, Math.round(at.x), Math.round(at.z)]), wires: wires().length }; });
  const before = await ground(); expect(before.stands).toHaveLength(1);
  // A free place is offered where the pointer rests, and pressed.
  const area = (await page.locator("#view-scene").boundingBox())!, spot = { x: area.x + area.width * 0.2, y: area.y + area.height * 0.75 }; await page.mouse.move(spot.x + 40, spot.y); await page.mouse.move(spot.x, spot.y, { steps: 4 }); await page.waitForTimeout(500); await page.mouse.click(spot.x, spot.y);
  const panel = stage(page).locator("#panel"); await expect(panel.getByRole("button", { name: "Choose a folder" })).toBeVisible(); await page.setInputFiles("#view-scene #newcomer-folder", path.join(estate, "Gateway"));
  await expect(panel.locator(".path").first()).toHaveText(/^\d+ files$/u, { timeout: 20_000 }); await panel.getByRole("button", { name: "Read them" }).click();
  await expect.poll(async () => (await ground().catch(() => before)).stands.map(([name]) => name), { timeout: 30_000 }).toEqual(["Portal", "Gateway"]); const after = await ground(); expect(after.stands[0], "nothing that was there moves").toEqual(before.stands[0]); expect(after.wires, "the call from the one to the other").toBeGreaterThan(0);
  // The rest of the page knows both as well.
  await expect(page.locator("#stats-line")).toContainText("26"); await choose(page, "subject", "HubProxy.cs", { file: "Gateway/Wcf/HubProxy.cs" }); await expect.poll(async () => (await asked(page)).held, { timeout: 15_000 }).toBe("Gateway/Wcf/HubProxy.cs");
  const copy = info.outputPath("copy.html"); writeFileSync(copy, (await page.evaluate(() => window.__liveDocsScanner!.serializeReadOnlyShareHtml()))!); await page.goto(pathToFileURL(copy).href); await expect(button(page)).toBeVisible({ timeout: 30_000 }); await turnOn(page); await expect.poll(async () => (await ground()).stands).toEqual(after.stands); expect(errors).toEqual([]);
});
