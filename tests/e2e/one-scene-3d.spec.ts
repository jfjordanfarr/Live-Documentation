/** The one scene in the Explorer: shown and put away by its button, down to a file's 2D map and out again, its past and its sound. */
import { expect, test, type Page } from "@playwright/test";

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
