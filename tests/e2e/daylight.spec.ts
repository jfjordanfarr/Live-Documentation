/** Daylight on the 2D map and on the way into a building: what lies round the board lies round the building's plan too. */
import { expect, test, type Page } from "@playwright/test";

import { folderAddress, linkCode } from "./link-state";
import { choosePalette } from "./shell-nav";
import { localMapStill } from "./still-picture";

test.use({ viewport: { width: 1280, height: 800 } });

const CONTROLLER = "Gateway/Controllers/PaymentsController.cs";

/** The colours of the ground outside the plan and inside it, the cards that light the ground, and how strongly. */
const ground = (page: Page) => page.evaluate(() => {
  const map = document.getElementById("view-map")!, wall = map.querySelector(".is-wall > .local-membrane > .local-membrane-shape");
  const colour = (token: string): string => {
    const probe = map.appendChild(document.createElement("i"));
    probe.style.color = `var(${token})`;
    const read = getComputedStyle(probe).color;
    probe.remove();
    return read;
  };
  const light = map.querySelector<HTMLElement>(".is-wall > .daylight");
  return {
    outside: getComputedStyle(map).backgroundColor, inside: wall && getComputedStyle(wall).fill,
    board: { day: colour("--world-light-page"), night: colour("--world-dark-page") }, page: colour("--ground-page"),
    lit: light && getComputedStyle(light).display !== "none" ? [...light.children].map(pool => (pool as HTMLElement).dataset.of) : []
  };
});

async function visit(page: Page, ask: Parameters<typeof linkCode>[0]): Promise<void> {
  await page.goto(`/samples/estate/?s=${linkCode(ask)}`);
  await page.locator("#view-map.active .node-card").first().waitFor();
  await localMapStill(page);
}

test("round a building's plan lies the board's own ground, by day and by night, and light falls about the cards with openings", async ({ page }) => {
  await visit(page, { start: "cards", subject: CONTROLLER });
  await expect.poll(async () => { const { outside, board } = await ground(page); return outside === board.day; }).toBe(true);
  const day = await ground(page);
  expect(day.inside, "the plan keeps the map's own ground").toBe(day.page);
  expect(day.inside).not.toBe(day.outside);
  expect(day.lit).toEqual([CONTROLLER]);
  await page.evaluate(() => { document.documentElement.dataset.worldSky = "dark"; });
  await expect.poll(async () => { const { outside, board } = await ground(page); return outside === board.night; }).toBe(true);
});

test("a system without openings stays dark, and a light palette has no light of ours", async ({ page }) => {
  await visit(page, { start: "cards", held: [folderAddress("Contracts")] });
  expect((await ground(page)).lit).toEqual([]);
  await visit(page, { start: "cards", subject: CONTROLLER });
  await choosePalette(page, "paper");
  await expect(page.locator("html")).toHaveAttribute("data-ground", "light");
  await expect.poll(async () => { const { outside, page: own } = await ground(page); return outside === own; }).toBe(true);
  expect((await ground(page)).lit).toEqual([]);
});

test("a building opens at its roof, its inside grows to the plan, and nothing of the way is left behind", async ({ page }) => {
  await page.clock.install();
  await page.goto("/samples/estate/?view=world");
  await page.waitForFunction(() => window.__worldMap?.ready === true);
  await page.evaluate(() => window.__worldMap!.instant(true));
  const box = (points: readonly (readonly [number, number])[]): { left: number; right: number; top: number; bottom: number } => ({
    left: Math.min(...points.map(p => p[0])), right: Math.max(...points.map(p => p[0])), top: Math.min(...points.map(p => p[1])), bottom: Math.max(...points.map(p => p[1]))
  });
  const opening = async (): Promise<{ box: ReturnType<typeof box>; dark: number; clip: string }> => {
    const read = await page.locator("#portal-crossing polygon").evaluate(plate => ({
      points: plate.getAttribute("points")!.split(" ").map(pair => pair.split(",").map(Number) as [number, number]), dark: Number(plate.getAttribute("opacity")),
      clip: document.getElementById("view-map")!.style.clipPath
    }));
    return { box: box(read.points), dark: read.dark, clip: read.clip };
  };
  const roofNow = async (): Promise<ReturnType<typeof box>> => box(await page.evaluate(() => window.__worldMap!.lidCorners("gateway")));
  const before = await roofNow();
  await page.clock.pauseAt(await page.evaluate(() => Date.now()) + 1000);
  await page.mouse.dblclick((before.left + before.right) / 2, (before.top + before.bottom) / 2);
  // The first press of the two pins the building, which the board frames.
  const first = await opening(), roof = await roofNow();
  for (const side of ["left", "right", "top", "bottom"] as const) expect(Math.abs(first.box[side] - roof[side]), `the opening's ${side} side`).toBeLessThan(6);
  expect(first.clip, "nothing of the inside is seen through a roof that is not dark yet").toBe("inset(50%)");

  await page.clock.runFor(440);
  const dark = await opening();
  expect(dark.dark, "dark at first, as to eyes that come in from the sun").toBeGreaterThan(0.9);
  const wall = await page.locator("#view-map .is-wall > .local-membrane").evaluate(shape => { const { left, right } = shape.getBoundingClientRect(); return { left: Math.max(0, left), right: Math.min(innerWidth, right) }; });
  expect(Math.abs(dark.box.left - wall.left)).toBeLessThan(12);
  expect(Math.abs(dark.box.right - wall.right)).toBeLessThan(12);

  await page.clock.runFor(700);
  await expect(page.locator("#portal-crossing, .building-crossing-veil")).toHaveCount(0);
  expect(await page.evaluate(() => [document.getElementById("view-map")!.style.clipPath, document.querySelector<SVGSVGElement>("#view-world .world-svg")!.style.transform])).toEqual(["", ""]);
});

test("a door opens where it stands on the wall, and its mark goes along to the pin of the row that serves it", async ({ page }) => {
  await page.clock.install();
  await page.goto("/samples/estate/?view=world");
  await page.waitForFunction(() => window.__worldMap?.ready === true);
  await page.evaluate(() => { window.__worldMap!.instant(true); window.__worldMap!.pin("door", "offers:gateway:POST api/payments"); });
  const middleOf = (index: number): Promise<{ x: number; y: number }> => page.locator("#portal-crossing polygon").nth(index).evaluate(shape => {
    const { left, right, top, bottom } = shape.getBoundingClientRect();
    return { x: (left + right) / 2, y: (top + bottom) / 2 };
  });
  await page.clock.pauseAt(await page.evaluate(() => Date.now()) + 1000);
  await page.locator('#view-world .world-evidence [data-open-door="offers:gateway:POST api/payments"]').click();
  const [opening, mark] = [await middleOf(0), await middleOf(1)];
  expect(Math.hypot(opening.x - mark.x, opening.y - mark.y), "the opening lies about the door's mark").toBeLessThan(2);

  await page.clock.runFor(640);
  const pin = await page.locator(`.node-card[data-id="${CONTROLLER}"] [data-key="Post"] .symbol-anchor.dot.outbound`).evaluate(dot => {
    const { left, right, top, bottom } = dot.getBoundingClientRect();
    return { x: (left + right) / 2, y: (top + bottom) / 2 };
  });
  const arrived = await middleOf(1);
  expect(Math.hypot(arrived.x - pin.x, arrived.y - pin.y), "the mark ends on its row").toBeLessThan(3);
});
