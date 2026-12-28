/** The 3D room of a building stands on the board among its neighbours: stepping back from it leads out to them, and the plan turns into it on one floor. */
import { expect, test, type Page } from "@playwright/test";

import { linkCode } from "./link-state";
import { localMapStill } from "./still-picture";

test.use({ viewport: { width: 1280, height: 800 } });

const CONTROLLER = "Gateway/Controllers/PaymentsController.cs";

const moment = (page: Page) => page.evaluate(() => {
  const faces = document.querySelector<SVGElement>("#view-world .w-piece[data-piece='gateway']"), canvas = document.querySelector<HTMLElement>("#graph-svg canvas"), world = document.getElementById("view-world")!;
  return {
    view: document.querySelector(".view-container.active")!.id, round: world.classList.contains("lies-round"), inert: world.inert,
    room: canvas ? Number(getComputedStyle(canvas).opacity) : 0, building: !faces || getComputedStyle(faces).visibility === "hidden" ? 0 : Number(faces.style.opacity || 1),
    turning: Boolean(document.querySelector(".perspective-transition"))
  };
});

async function toRoom(page: Page): Promise<void> {
  await page.goto(`/samples/estate/?s=${linkCode({ start: "cards", subject: CONTROLLER })}`);
  await page.locator("#view-map.active .node-card").first().waitFor();
  await localMapStill(page);
  await page.getByRole("button", { name: "3D", exact: true }).click();
}

test("the plan turns into the room on one floor, with the board round it all the way", async ({ page }) => {
  await toRoom(page);
  const seen: Awaited<ReturnType<typeof moment>>[] = [];
  await expect.poll(async () => { seen.push(await moment(page)); return seen.at(-1)!.view === "view-graph" && !seen.at(-1)!.turning && seen.some(({ turning }) => turning); }, { timeout: 20_000, intervals: [60] }).toBe(true);
  expect(seen.every(({ round, inert }) => round && inert)).toBe(true);
  await expect(page.locator(".perspective-transition")).toHaveCount(0);
  // Outside the room's walls the canvas is clear, so that the board shows through it.
  await expect.poll(() => page.locator("#graph-svg canvas").evaluate(canvas => {
    const copy = document.createElement("canvas"), context = copy.getContext("2d")!;
    copy.width = copy.height = 4;
    context.drawImage(canvas as HTMLCanvasElement, (canvas as HTMLCanvasElement).width - 4, 0, 4, 4, 0, 0, 4, 4);
    return context.getImageData(1, 1, 1, 1).data[3];
  }).catch(() => 255)).toBeLessThan(255);
});

test("stepping back from the room leads out to the board, and the same hand in again", async ({ page }) => {
  await toRoom(page);
  await expect.poll(async () => { const { view, turning } = await moment(page); return view === "view-graph" && !turning; }, { timeout: 20_000 }).toBe(true);
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 20_000 }).catch(() => undefined);
  await page.waitForTimeout(800);
  await page.mouse.move(640, 330);
  const seen: Awaited<ReturnType<typeof moment>>[] = [];
  let lit = 0;
  for (let i = 0; i < 24 && seen.at(-1)?.view !== "view-world"; i++) {
    await page.mouse.wheel(0, 120);
    // Longer than the rest that a hover asks for.
    await page.waitForTimeout(500);
    seen.push(await moment(page));
    if (await page.locator("#view-graph.active #graph-svg[data-hovered-node='true']").count()) lit++;
  }
  expect(lit, "what passes under a still pointer is not lit").toBe(0);
  expect(seen.at(-1)!.view).toBe("view-world");
  expect(seen.some(({ room, building }) => room > 0.05 && building > 0.05), "a half open building is a picture one can stop at").toBe(true);
  for (const { view, room, building } of seen) if (view === "view-graph") expect(room + building).toBeGreaterThan(0.95);
  await page.mouse.wheel(0, -120);
  await expect.poll(async () => (await moment(page)).view).toBe("view-graph");
});
