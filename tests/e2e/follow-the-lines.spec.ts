import { expect, test, type Locator, type Page } from "@playwright/test";

import { cameToRest, observeGraph, renderedNodes } from "./force-graph-observation";
import { filesHeld, type LinkAsk, linkCode, linkOf, rowAddress } from "./link-state";
import { localMapStill } from "./still-picture";

/**
 * Following what a thing is joined to (2026-12-24). A press keeps the light of what is pressed and moves nothing, so that a
 * person can go out along its lines; pointing elsewhere borrows the light and leaving gives it back. One small panel says
 * what is held and leads to its other ends, and one line at the lower left names what the pointer is on, in every view.
 * The owner: "_keep the dang dimming fixed_ so I can go out and follow those connections".
 */
const ESTATE = "/samples/estate/";
const GATEWAY = "Gateway/Controllers/PaymentsController.cs";
const REQUEST = "Contracts/PaymentRequest.cs";

test.use({ viewport: { width: 1440, height: 900 } });

const card = (page: Page, file: string): Locator => page.locator(`#map-container .node-card[data-id="${file}"]`).first();
const nameOn = (page: Page, file: string, symbol: string): Locator => card(page, file).locator(`.symbol-row[data-symbol="${symbol}"] .symbol-label`);
const panel = (page: Page): Locator => page.locator("#small-panel");
const nameLine = (page: Page): Locator => page.locator("#name-line");
const bright = (page: Page): Promise<string[]> => page.locator("#map-connections .thing-line--bright").evaluateAll(all => all.map(line => (line as SVGElement).dataset.connectionKey ?? `${(line as SVGElement).dataset.sourceId} ${(line as SVGElement).dataset.sourceSymbol} ${(line as SVGElement).dataset.targetId} ${(line as SVGElement).dataset.targetSymbol}`).sort());
const places = (page: Page): Promise<string[]> => page.locator("#map-container .things > .thing").evaluateAll(all => all.map(thing => { const { left, top, width, height } = thing.getBoundingClientRect(); return [left, top, width, height].map(Math.round).join(" "); }).sort());

async function open(page: Page, ask: LinkAsk, base = "/"): Promise<void> {
  await page.goto(`${base}?s=${linkCode({ start: "cards", ...ask })}`);
  await page.locator("#map-container .things > .thing").first().waitFor();
  await localMapStill(page);
}

/** Somewhere on the map with nothing under it. */
const ground = async (page: Page): Promise<{ x: number; y: number }> => (await page.evaluate(() => {
  for (let y = 120; y < 760; y += 14) for (let x = 460; x < 1400; x += 14) if (![-8, 0, 8].some(off => document.elementsFromPoint(x + off, y + off).some(hit => hit.closest(".thing-card, button, .wire-band, .small-panel, [data-hit]")))) return { x, y };
  return null;
}))!;

test("a press on a name keeps its light and moves nothing; pointing elsewhere borrows it; the same press, the ground and Escape let go", async ({ page }) => {
  await open(page, { held: [GATEWAY] }, ESTATE);
  const post = nameOn(page, GATEWAY, "Post"), request = nameOn(page, REQUEST, "PaymentRequest"), before = await places(page), pins = linkOf(page).pins, away = await ground(page);
  await request.click();
  const lit = await bright(page);
  expect(lit.length, "its lines are lit").toBeGreaterThan(0);
  await expect(panel(page).locator("h2")).toHaveText("PaymentRequest");
  await expect(request).toHaveAttribute("aria-pressed", "true");
  await page.mouse.move(away.x, away.y, { steps: 5 });
  expect(await bright(page), "and stay lit while the pointer goes elsewhere").toEqual(lit);
  await post.hover();
  expect(await bright(page), "another name borrows the light").not.toEqual(lit);
  await expect(panel(page).locator("h2"), "and the panel still says what is held").toHaveText("PaymentRequest");
  await page.mouse.move(away.x, away.y, { steps: 5 });
  expect(await bright(page)).toEqual(lit);
  expect([await places(page), linkOf(page).pins], "nothing moved, nothing is pinned").toEqual([before, pins]);
  for (const letGo of [() => request.click(), () => page.keyboard.press("Escape"), () => page.mouse.click(away.x, away.y)]) {
    if (await panel(page).isHidden()) await request.click();
    await expect(panel(page)).toBeVisible();
    await letGo();
    await expect(panel(page)).toBeHidden();
    await page.mouse.move(away.x, away.y + 1);
    expect(await bright(page)).toEqual([]);
  }
});

test("a name in the panel lights its own line alone, and pressing it goes there, pins it and holds the light on it", async ({ page }) => {
  await open(page, { held: [GATEWAY] }, ESTATE);
  await nameOn(page, REQUEST, "PaymentRequest").click();
  const end = panel(page).locator(".panel-end", { hasText: /^Post$/u }).first();
  await end.hover();
  await expect(page.locator("#map-connections .thing-line.connection-highlighted")).toHaveCount(1);
  await end.click();
  await expect(panel(page).locator("h2")).toHaveText("Post");
  await localMapStill(page);
  await expect(nameOn(page, GATEWAY, "Post"), "it is in sight").toBeInViewport({ ratio: 1 });
  await expect(nameOn(page, GATEWAY, "Post")).toHaveAttribute("aria-pressed", "true");
  expect((await bright(page)).length, "with its own lines lit").toBeGreaterThan(0);
  await expect(nameLine(page), "the line says where the way back leads").toContainText("Post");
  // From a neighbour, one name after another: each is pinned as it is reached.
  const next = panel(page).locator(".panel-end--away").first();
  if (await next.count()) {
    const said = (await next.innerText()).trim(), before = linkOf(page).pins.length;
    await next.click();
    await expect(panel(page).locator("h2")).toHaveText(said);
    await localMapStill(page);
    expect(linkOf(page).pins.length).toBeGreaterThan(before);
  }
});

test("the way back to a file that stands as one line of its folder's list holds that line again, and pins nothing", async ({ page }) => {
  await open(page, { held: ["packages/explorer/src/shared/types.ts"] }, "/");
  const line = page.locator('#map-container .thing-folder[data-directory="scripts/layout-lab"] .thing-row').first(), pins = linkOf(page).pins;
  await line.click();
  await expect(line).toHaveClass(/thing-holding/u);
  await page.keyboard.press("Escape");
  await expect(line).not.toHaveClass(/thing-holding/u);
  await page.mouse.move(700, 840);
  await nameLine(page).click();
  await localMapStill(page);
  await expect(line).toHaveClass(/thing-holding/u);
  await expect(line).toBeInViewport({ ratio: 0.99 });
  expect(linkOf(page).pins).toEqual(pins);
});

test("the way back to a name whose card has gone brings the card again, in sight and with the light on the name", async ({ page }) => {
  const VIEWS = "packages/explorer/src/client/views", file = `${VIEWS}/passage.ts`, card = page.locator(`#map-container .node-card[data-id="${file}"]`);
  await open(page, { held: [rowAddress(`${VIEWS}/passageStage.ts`, "createPassage"), rowAddress(file, "keeping")] }, "/");
  await nameOn(page, file, "keeping").click();
  await page.keyboard.press("Escape");
  await card.locator(".node-title").hover();
  await card.getByRole("button", { name: "Close passage.ts" }).click();
  await localMapStill(page);
  await expect(card, "it is one line of its folder's list again").toHaveCount(0);
  await page.mouse.move(700, 840);
  await nameLine(page).click();
  await localMapStill(page);
  await expect(nameOn(page, file, "keeping")).toBeInViewport({ ratio: 0.99 });
  await expect(nameOn(page, file, "keeping")).toHaveAttribute("aria-pressed", "true");
  expect((await bright(page)).length).toBeGreaterThan(0);
});

test("the panel never lies over what it is about", async ({ page }) => {
  await open(page, { held: [GATEWAY] }, ESTATE);
  for (const name of await page.locator("#map-container .thing .symbol-label").all()) {
    const box = await name.boundingBox();
    if (!box || box.x < 20 || box.y < 70 || box.y > 780 || box.x > 1300) continue;
    await name.click();
    const over = (await panel(page).boundingBox())!, at = { x: box.x + Math.min(box.width / 2, 40), y: box.y + box.height / 2 };
    expect(at.x > over.x && at.x < over.x + over.width && at.y > over.y && at.y < over.y + over.height, await name.innerText()).toBe(false);
    await page.keyboard.press("Escape");
  }
});

test("one line names what the pointer is on: a folder and a file in a folder's grid, a wire, a system on the World Map", async ({ page }) => {
  await page.goto(`${ESTATE}?s=${linkCode({ start: "cards" })}`);
  await localMapStill(page);
  await expect(nameLine(page)).toBeHidden();
  await page.locator('#map-container .local-directory-closed[data-directory="Contracts"]').hover();
  await expect(nameLine(page).locator("b")).toHaveText("Contracts");
  await page.locator('#map-container .node-card[data-id="README.md"]').hover();
  await expect(nameLine(page).locator("b")).toHaveText("README.md");
  await open(page, { held: [GATEWAY] }, ESTATE);
  const spot = await page.locator("#map-connections .wire-band").evaluateAll(bands => {
    for (const band of bands as SVGPathElement[]) for (const part of [0.5, 0.4, 0.6]) {
      const { x, y } = band.getPointAtLength(band.getTotalLength() * part).matrixTransform(band.getScreenCTM()!);
      if (x > 40 && x < 1400 && y > 80 && y < 800 && !document.elementsFromPoint(x, y).some(hit => hit.closest(".thing-card, button"))) return { x, y };
    }
    return null;
  });
  await page.mouse.move(spot!.x, spot!.y, { steps: 4 });
  await expect(nameLine(page).locator("b")).toContainText(" uses ");
  await page.goto(`${ESTATE}?s=${linkCode({ start: "world" })}`);
  const piece = page.locator("#view-world .w-piece").first(), name = (await piece.getAttribute("data-piece"))!, face = (await piece.boundingBox())!;
  await page.mouse.move(face.x + face.width / 2, face.y + face.height / 2, { steps: 4 });
  await expect(nameLine(page).locator("b")).toHaveText(name);
});

test("in 3D a press raises the same panel, whose names light and lead there, and a second press or Escape puts it away", async ({ page }) => {
  test.setTimeout(120_000);
  await observeGraph(page);
  await page.goto(`${ESTATE}?s=${linkCode({ start: "room", room: "flow", held: [GATEWAY] })}`);
  const settled = async (label: string): Promise<void> => { await cameToRest(page, { label, substeps: 6000, seconds: 60 }); };
  await settled("the gateway held");
  const sphere = (await renderedNodes(page)).find(node => node.id === GATEWAY)!;
  await page.mouse.move(sphere.x, sphere.y);
  await expect(nameLine(page).locator("b")).toHaveText("PaymentsController.cs");
  const other = (await renderedNodes(page)).find(node => node.id !== GATEWAY && !node.id.includes(":") && node.x > 450 && node.x < 1300 && node.y > 120 && node.y < 740)!;
  await page.mouse.click(other.x, other.y);
  await expect(panel(page).locator("h2")).toHaveText(other.id.split("/").pop()!);
  expect(filesHeld(linkOf(page))).toContain(other.id);
  await settled("a second file held");
  const end = panel(page).locator(".panel-end").first(), said = (await end.innerText()).trim();
  await end.hover();
  await end.click();
  await expect(panel(page).locator("h2")).toHaveText(said);
  await expect.poll(() => filesHeld(linkOf(page)).some(file => file.endsWith(said))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(panel(page)).toBeHidden();
});

test("with roads, far lines from one folder to another are one wire as wide as they are many; the panel lists them, and paper prints it", async ({ page }) => {
  test.setTimeout(90_000);
  // Not the page's own index.ts, nor the engine's pathfind.ts: more lines end there than fit across one edge of a sheet of paper.
  const L = "packages/explorer/src/client/views/localView/";
  await open(page, { held: [`${L}controller.ts`, `${L}thing-renderer.ts`, "packages/explorer/src/client/views/worldMap/index.ts", "packages/engine/src/live-docs/address.ts"], settings: { localMap: { roads: 1 } } });
  const roads = await page.locator("#map-connections .thing-road").evaluateAll(all => all.map(road => ({ lines: Number((road as SVGElement).dataset.lines), wide: Math.min(road.getBoundingClientRect().width, road.getBoundingClientRect().height) })));
  expect(roads.length).toBeGreaterThan(2);
  expect(roads.every(({ lines }) => lines >= 4)).toBe(true);
  // Every line on a road joins the same two folders.
  const ends = await page.locator("#map-connections .wire-band[data-road]").evaluateAll(all => all.map(band => { const { road, sourceId, targetId } = (band as SVGElement).dataset, parts = (JSON.parse(road!) as string[]).map(part => part.split("\u0003")[0]); return { near: parts[0], far: parts.at(-1)!, sourceId: sourceId!.split("\u0003")[0], targetId: targetId!.split("\u0003")[0] }; }));
  for (const { near, far, sourceId, targetId } of ends) expect([sourceId === far || sourceId.startsWith(`${far}/`), targetId === near || targetId.startsWith(`${near}/`)], `${sourceId} uses ${targetId} on the road from ${near} to ${far}`).toEqual([true, true]);
  // Where at least three lines of one road are one wire, in the open.
  const spot = await page.locator("#map-connections .wire-band[data-road]").evaluateAll(all => {
    const bands = all as SVGPathElement[], on = (band: SVGPathElement, part: number): DOMPoint => band.getPointAtLength(band.getTotalLength() * part).matrixTransform(band.getScreenCTM()!);
    for (const band of bands) for (const part of [0.5, 0.4, 0.6, 0.3]) {
      const { x, y } = on(band, part);
      if (x < 440 || x > 1380 || y < 90 || y > 800 || document.elementsFromPoint(x, y).some(hit => hit.closest(".thing-card, button"))) continue;
      const along = bands.filter(other => other.dataset.road === band.dataset.road && Array.from({ length: 101 }, (_, step) => on(other, step / 100)).some(at => Math.hypot(at.x - x, at.y - y) < 8));
      if (along.length > 2) return { x, y };
    }
    return null;
  });
  await page.mouse.move(spot!.x, spot!.y, { steps: 4 });
  await expect(nameLine(page).locator("b")).toContainText(" uses ");
  const many = Number(await nameLine(page).locator("span").innerText());
  expect(many).toBeGreaterThan(1);
  await page.mouse.click(spot!.x, spot!.y);
  await expect(page.locator(".wire-answer.pinned .road-row"), "a row for each line there").toHaveCount(many);
  await page.locator(".wire-answer.pinned .road-row").first().hover();
  await expect(page.locator("#map-connections .thing-road--lit")).toHaveAttribute("data-lines", "1");
  await page.locator(".wire-answer.pinned .road-end").first().click();
  await expect(panel(page), "pressing a name goes there and holds it").toBeVisible();
  await localMapStill(page);
  const paper = await page.evaluate(() => {
    window.dispatchEvent(new Event("beforeprint"));
    const printed = [...document.querySelectorAll("#map-print > div > svg path")].map(path => path.getAttribute("d"));
    const drawn = [...document.querySelectorAll("#map-connections .thing-road:not(.thing-road--lit)")].map(path => path.getAttribute("d"));
    window.dispatchEvent(new Event("afterprint"));
    return drawn.map(d => printed.includes(d));
  });
  expect(paper.length).toBeGreaterThan(0);
  expect(paper.some(Boolean), "a road is printed as the wire it is").toBe(true);
});
