/** A story of the board, told with the mouse: what each step shows, and what a listener who goes their own way finds. */
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import path from "node:path";

import { parseBoard } from "@live-documentation/engine/live-docs/board";

import { filesHeld, linkCode, linkOf } from "./link-state";
import { choose } from "./search-bar";
import { localMapStill } from "./still-picture";

const ESTATE = "/samples/estate/index.html";
const [story] = parseBoard(readFileSync(path.resolve(__dirname, "../integration/programs/csharp/estate/board.md"), "utf8")).stories!;
const card = (page: Page) => page.locator("#story-card"), next = (page: Page) => page.locator(".story-next");
const onBoard = (page: Page) => page.evaluate(() => { const { pinned, pins } = window.__worldMap!.state(); return { pinned: pinned?.id, held: pins.map(pin => pin.id) }; });

async function open(page: Page, query = "?view=world"): Promise<void> {
  await page.goto(`${ESTATE}${query}`);
  await page.waitForFunction(() => window.__worldMap?.ready === true, null, { timeout: 20_000 });
}
/** The step's words stand, and nothing crosses between the board and a system any more. */
async function stands(page: Page, step: number): Promise<void> {
  await expect(page.locator(".story-count")).toHaveText(`${step} / ${story.steps.length}`);
  await expect(page.locator(".story-words")).toHaveText(story.steps[step - 1].words);
  await expect(page.locator("#views[data-passage]")).toHaveCount(0);
}

test("a story is told from the board into the files and back with one arrow that never moves", async ({ page }) => {
  await open(page);
  await expect(card(page)).toBeHidden();
  await page.getByRole("button", { name: story.title }).click();
  await stands(page, 1);
  expect((await onBoard(page)).pinned).toBe("portal");
  await expect(page.locator(".world-evidence"), "the step's words stand for the panel").toBeHidden();
  const arrow = (await next(page).boundingBox())!, press = () => page.mouse.click(arrow.x + arrow.width / 2, arrow.y + arrow.height / 2);

  const shown = async (): Promise<string> => page.evaluate(() => document.querySelector("#view-world.active") ? `board ${window.__worldMap!.state().pinned?.id}` : `file ${new URL(location.href).searchParams.has("s")}`);
  for (let step = 2; step <= story.steps.length; step++) {
    await press();
    await stands(page, step);
    const box = (await next(page).boundingBox())!;
    expect([box.x, box.y], `the arrow at step ${step}`).toEqual([arrow.x, arrow.y]);
    const { at, to } = story.steps[step - 1];
    if (at.includes("/")) {
      const [file, name] = at.split("#");
      await expect.poll(() => filesHeld(linkOf(page)), { message: `step ${step} holds ${file}` }).toContain(file);
      const line = page.locator(`#map-container .node-card[data-id="${file}"]`);
      await expect(line.first()).toBeInViewport();
      if (name) await expect(line.first()).toContainText(name);
    } else {
      expect(await shown(), `step ${step}`).toMatch(to ? new RegExp(`^board ${at}>${to.split(".")[0]}:`, "u") : /^board /u);
    }
  }
  await expect(next(page)).toBeDisabled();
  await expect(page.locator(".story-when")).toHaveText("On the way back");
  await page.getByRole("button", { name: "Back", exact: true }).and(card(page).locator("button")).click();
  await stands(page, story.steps.length - 1);
});

test("the way walked stays drawn on the board, and someone who presses another thing is led back", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: story.title }).click();
  await stands(page, 1);
  await page.locator(".story-way").fill("8");
  await stands(page, 8);
  await expect.poll(async () => (await onBoard(page)).held.length, { message: "the three wires from the portal to the payment service" }).toBe(3);
  await expect(page.locator("body")).not.toHaveClass(/story-away/u);

  await page.evaluate(() => window.__worldMap!.pin("piece", "gateway"));
  const panel = page.locator(".world-evidence.pinned"), back = page.getByRole("button", { name: "Back to this step" });
  await expect(panel).toBeVisible();
  const [above, below] = [(await panel.boundingBox())!, (await card(page).boundingBox())!];
  expect(above.y + above.height, "the panel stands above the card").toBeLessThanOrEqual(below.y);
  await back.click();
  await expect(back).toBeHidden();
  await expect.poll(async () => (await onBoard(page)).pinned).toMatch(/^hub>payments:/u);
  await expect(panel).toBeHidden();
});

test("a link opens a story at its step, and a clicker's keys turn it", async ({ page }) => {
  await open(page, `?s=${linkCode({ story: { title: story.title, step: 5 }, start: "world" })}`);
  await stands(page, 6);
  await expect.poll(async () => (await onBoard(page)).pinned).toMatch(/^gateway>hub:/u);
  await page.keyboard.press("PageUp");
  await stands(page, 5);
  await expect.poll(() => filesHeld(linkOf(page))).toEqual(["Gateway/Controllers/PaymentsController.cs"]);
  await expect.poll(() => linkOf(page).story).toEqual({ title: story.title, step: 4 });
  const address = page.url();
  await page.goto("about:blank");
  await page.goto(address);
  await stands(page, 5);
  await expect(page.locator('#map-container .node-card[data-id="Gateway/Controllers/PaymentsController.cs"]').first()).toBeInViewport();

  await page.getByRole("button", { name: "End the story" }).click();
  await expect(card(page)).toBeHidden();
  await expect.poll(() => linkOf(page).story).toBeUndefined();
});

test("the Knowledge Center begins with the board's stories", async ({ page }) => {
  await open(page);
  await page.locator("#knowledge-center-btn").click();
  await expect(page.locator("#sources-container .sources-panel").first()).toHaveAttribute("data-section", "stories");
  await page.locator("[data-story]").click();
  await stands(page, 1);
  await expect(page.locator("#sources-container")).toBeHidden();
});

test("a wire that a step stands on says the step's sentence in its own panel, with no story running", async ({ page }) => {
  const step = story.steps.find(({ at, to }) => at === "gateway" && to === "hub")!;
  await open(page);
  const pin = (from: string, to: string): Promise<void> => page.evaluate(([from, to]) => { const world = window.__worldMap!; world.pin("road", world.roads().find(id => id.startsWith(`${from}>${to}:`))!); }, [from, to]);
  await pin("gateway", "hub");
  await expect(page.locator("#view-world .world-evidence .ev-about")).toHaveText(step.words);
  await expect(card(page)).toBeHidden();
  await pin("gateway", "contracts");
  await expect(page.locator("#view-world .world-evidence .ev-about"), "a wire nobody wrote about says nothing of ours").toHaveCount(0);
});

test("a path found in the files is told step by step, out over the board and in again, and its link opens at the step", async ({ page }) => {
  const [from, to] = ["Portal/Scripts/portal.js", "Database/Oracle/CENTRAL.ACCOUNT.sql"];
  await page.goto(`${ESTATE}?s=${linkCode({ held: [from], start: "cards" })}`);
  await localMapStill(page);
  await choose(page, "destination", "CENTRAL.ACCOUNT", { file: to });
  await expect(page.locator("#pathfind-status")).toHaveText(/^Path found: 12 files/u);
  await page.getByRole("button", { name: "Tell this path step by step" }).click();
  const words = page.locator(".story-words"), count = page.locator(".story-count"), crossed = () => expect(page.locator("#views[data-passage]")).toHaveCount(0);
  await expect(words).toHaveText("12 files in 6 systems.");
  await crossed();
  expect((await onBoard(page)).held.map(id => id.split(":")[0])).toEqual(["portal>gateway", "gateway>hub", "hub>payments", "payments>sqlserver", "sqlserver>oracle"]);
  await expect.poll(() => page.evaluate(() => ["portal", "oracle"].every(name => window.__worldMap!.lidCorners(name).every(([x, y]) => x > 0 && x < innerWidth && y > 0 && y < innerHeight))), { message: "both ends of the whole way are in view" }).toBe(true);

  // The first file by its own words, the next by the names that lead to it, and the way into the next system on the board.
  await next(page).click();
  await expect(words).toHaveText("Drives the payment form without postbacks.");
  await crossed();
  await expect.poll(() => filesHeld(linkOf(page))).toEqual([from]);
  await page.locator(".story-way").fill("5");
  await expect(words).toHaveText("GatewayClient.cs uses GET api/payments/{paymentId} and POST api/payments.");
  await expect.poll(async () => (await onBoard(page)).pinned).toMatch(/^portal>gateway:/u);
  await crossed();
  await next(page).click();
  await expect(words).toHaveText("PaymentsController.cs offers GET api/payments/{paymentId} and POST api/payments.");
  await crossed();
  await expect.poll(() => linkOf(page).story).toEqual({ path: [from, to], step: 5 });

  const address = page.url();
  await page.goto("about:blank");
  await page.goto(address);
  await expect(count).toHaveText("6 / 18");
  await expect(page.locator('#map-container .node-card[data-id="Gateway/Controllers/PaymentsController.cs"]').first()).toBeInViewport();
  await page.locator(".story-way").fill("1");
  await crossed();
  await page.locator(".story-files").click();
  await expect(page.locator("#pathfind-status"), "its files, all in one picture").toHaveText(/^Path found: 12 files/u);
  await expect(card(page)).toBeHidden();
});

test("a step holds what it is about and lights its lines, also where the picture had it as one line of a folder's list or showed none of its lines", async ({ page }) => {
  const VIEWS = "packages/explorer/src/client/views", file = `${VIEWS}/handTurn.ts`, lit = () => page.locator("#map-connections .thing-line--bright").count();
  await page.goto(`/?s=${linkCode({ story: { path: [`${VIEWS}/passageStage.ts`, `${file}#HandTurn`], step: 0 } })}`);
  await expect(page.locator(".story-count")).toHaveText("1 / 2");
  await localMapStill(page);
  await expect(page.locator(`#map-container .thing-folder .thing-row[data-key="${file}"]`), "the file stands as a line alone").toHaveCount(1);
  await expect(page.locator(`#map-container .node-card[data-id="${file}"]`)).toHaveCount(0);
  await next(page).click();
  const line = page.locator(`#map-container .node-card[data-id="${file}"] [data-key="HandTurn"]`);
  await expect(line).toBeInViewport();
  await expect(line).toHaveClass(/thing-holding/u);
  await expect.poll(lit).toBeGreaterThan(0);
  await expect.poll(() => linkOf(page).held?.length ?? linkOf(page).pins.length).toBe(2);
});

test("the next step is shown to be read, however far back the listener has gone from the last one", async ({ page }) => {
  test.setTimeout(60_000);
  const VIEWS = "packages/explorer/src/client/views", file = `${VIEWS}/handTurn.ts`;
  const inside = page.locator("#view-map.active"), away = page.getByRole("button", { name: "Back to this step" }), back = card(page).getByRole("button", { name: "Back", exact: true });
  await page.goto(`/?s=${linkCode({ story: { path: [`${VIEWS}/passageStage.ts`, `${file}#HandTurn`], step: 0 } })}`);
  await expect(page.locator(".story-count")).toHaveText("1 / 2");
  await localMapStill(page);
  // A few turns of the wheel only make the map smaller; from more of them one stands in its room, and comes back by the arrow.
  for (const turns of [4, 14]) {
    await page.mouse.move(900, 300);
    for (let turn = 0; turn < turns; turn++) { await page.mouse.wheel(0, 100); await page.waitForTimeout(250); }
    if (turns > 4) {
      await expect(page.locator("#view-graph.active")).toBeVisible();
      await away.click();
      await expect(away).toBeHidden();
    }
    await expect(inside).toBeVisible();
    await next(page).click();
    const line = page.locator(`#map-container .node-card[data-id="${file}"] [data-key="HandTurn"]`);
    await expect(line, `after ${turns} turns back`).toHaveClass(/thing-holding/u);
    await localMapStill(page);
    await expect(line).toBeInViewport();
    expect(await line.evaluate(row => row.getBoundingClientRect().height / (row as HTMLElement).offsetHeight), "the scale at which names are read").toBeGreaterThan(0.69);
    await expect(inside, "and no room opens by itself").toBeVisible();
    await back.click();
    await localMapStill(page);
  }
});
