import { expect, test, type Page } from "@playwright/test";

import { observeGraph, renderedNodes } from "./force-graph-observation";
import { pathLink, rowAddress } from "./link-state";
import { localMapStill, panIntoView } from "./still-picture";

/**
 * Path Next/Back stepping (`‹ 1 / N ›`), canvas-scoped keyboard controls (WCAG 2.1.1 & 2.1.4),
 * and 3D orbit-preserving subject tracking vs explicit pan release (2026-12-11).
 */

const BASE = "/samples/estate/";
const PAGE = "Portal/Pages/Default.aspx";
const TABLE = "Database/SqlServer/dbo.Payment.sql";
const DEPENDENT = "Portal/Services/GatewayClient.cs";
const DEPENDENCY = "Contracts/IPaymentHub.cs";

test.use({ viewport: { width: 1600, height: 1000 } });

async function mapTransform(page: Page): Promise<{ x: number; y: number; k: number }> {
  return page.evaluate(() => {
    const vp = document.getElementById("map-viewport")!;
    const m = new DOMMatrix(getComputedStyle(vp).transform);
    return { x: m.e, y: m.f, k: m.a };
  });
}

test.describe("2D reading size at double pixel density", () => {
  test.use({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });

  test("the path comes to rest on physical pixels, including on return", async ({ page }) => {
    const client = "packages/explorer/src/client/";
    const start = client + "index.ts";
    await page.goto(pathLink("/", start, client + "views/localView/layout-worker.ts"));
    // Whatever the path runs through today, its third file: opened from its own address, as a link to it would be.
    for (let step = 1; step < 3; step++) await page.getByRole("button", { name: "Next hop in path" }).click();
    await expect(page.locator(".pathfind-step-counter")).toHaveText(/^3 \/ /u);
    await localMapStill(page);
    await page.reload();
    await expect(page.locator(".pathfind-step-counter")).toHaveText(/^3 \/ /u);
    await expect(page.locator('.node-card [aria-current="step"]')).toBeVisible();
    await localMapStill(page);
    const before = await mapTransform(page);
    expect(before.k).toBe(1);
    for (const n of [before.x, before.y]) expect(n * 2).toBeCloseTo(Math.round(n * 2), 1);
    await page.getByRole("button", { name: "Next hop in path" }).click();
    await localMapStill(page);
    await page.getByRole("button", { name: "Previous hop in path" }).click();
    await localMapStill(page);
    expect(await mapTransform(page)).toEqual(before);
  });
});

async function cameraSnapshot(page: Page): Promise<{ x: number; y: number; z: number } | null> {
  return page.evaluate(() => {
    const g = (window as unknown as { renderedGraph?: { camera: { position: { x: number; y: number; z: number } } } }).renderedGraph;
    if (!g) return null;
    const { x, y, z } = g.camera.position;
    return { x, y, z };
  });
}

test("2D path stepper frames each hop cleanly, keeps closed Reader closed, and syncs open Reader", async ({ page }) => {
  await page.goto(pathLink(BASE, PAGE, TABLE));
  await expect(page.locator("#view-map")).toHaveClass(/has-path/u);
  await localMapStill(page);

  const prevBtn = page.getByRole("button", { name: "Previous hop in path", exact: true });
  const nextBtn = page.getByRole("button", { name: "Next hop in path", exact: true });
  const counter = page.locator(".pathfind-step-counter");
  const reader = page.locator("#detail-panel");

  // Target sizes >= 32x32 px (well above WCAG 2.5.8 24x24 floor).
  const prevBox = (await prevBtn.boundingBox())!;
  const nextBox = (await nextBtn.boundingBox())!;
  expect(prevBox.width).toBeGreaterThanOrEqual(32);
  expect(prevBox.height).toBeGreaterThanOrEqual(32);
  expect(nextBox.width).toBeGreaterThanOrEqual(32);
  expect(nextBox.height).toBeGreaterThanOrEqual(32);

  await expect(counter).toHaveText("1 / 12");
  await expect(prevBtn).toBeDisabled();
  await expect(nextBtn).toBeEnabled();
  await expect(page.locator("#pathfind-path .pathfind-path-hop").nth(0)).toHaveAttribute("aria-current", "step");
  await expect(reader).not.toHaveClass(/visible/u);

  // Step forward: updates counter & aria-current, frames hop 2 inside the map viewport, and keeps closed Reader closed.
  await nextBtn.click();
  await localMapStill(page);
  await expect(counter).toHaveText("2 / 12");
  await expect(prevBtn).toBeEnabled();
  await expect(page.locator("#pathfind-path .pathfind-path-hop").nth(1)).toHaveAttribute("aria-current", "step");
  await expect(reader).not.toHaveClass(/visible/u);

  const hop2Id = (await page.locator("#pathfind-path .pathfind-path-hop").nth(1).getAttribute("title"))!;
  const hop2InView = await page.evaluate(id => {
    const view = document.getElementById("view-map")!.getBoundingClientRect();
    const card = document.querySelector<HTMLElement>(`#map-container .node-card[data-id="${CSS.escape(id)}"]`)!.getBoundingClientRect();
    return card.left >= view.left && card.right <= view.right && card.top >= view.top && card.bottom <= view.bottom;
  }, hop2Id);
  expect(hop2InView, `stepped hop ${hop2Id} is framed inside #view-map`).toBe(true);

  // Open Detail Reader on hop 2, then step forward to hop 3 and back to hop 2: open Reader stays synced.
  await page.locator("#pathfind-path .pathfind-path-hop").nth(1).click();
  await expect(reader).toHaveClass(/visible/u);
  await expect(reader).toContainText(hop2Id);

  const hop3Id = (await page.locator("#pathfind-path .pathfind-path-hop").nth(2).getAttribute("title"))!;
  await nextBtn.click();
  await localMapStill(page);
  await expect(counter).toHaveText("3 / 12");
  await expect(reader).toHaveClass(/visible/u);
  await expect(reader).toContainText(hop3Id);

  await prevBtn.click();
  await localMapStill(page);
  await expect(counter).toHaveText("2 / 12");
  await expect(reader).toContainText(hop2Id);
});

test("a step keeps its incoming wire at reading size on return, Mirror and a shared view beside the reader", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const start = "Portal/Scripts/portal.js";
  const hub = "Hub/App.config", config = "PaymentService/App.config", service = "PaymentService/PaymentService.cs";
  await page.goto(pathLink(BASE, start, "Database/Oracle/CENTRAL.ACCOUNT.sql", { at: { step: 7, address: config } }));
  const next = page.getByRole("button", { name: "Next hop in path" });
  const previous = page.getByRole("button", { name: "Previous hop in path" });
  const mirror = page.getByRole("button", { name: "Mirror the map" });
  const current = page.locator('.node-card:has([aria-current="step"])');
  const check = async (here: string, before?: string): Promise<void> => {
    await expect(current).toHaveAttribute("data-id", here);
    await localMapStill(page);
    expect((await mapTransform(page)).k).toBe(1);
    const visible = await page.evaluate(() => {
      const rect = (s: string) => document.querySelector(s)!.getBoundingClientRect();
      const view = rect("#view-map"), top = rect("#path-report").bottom;
      const bottom = Math.min(rect(".perspective-controls").top, rect("#controls").top);
      const right = document.querySelector("#detail-panel.visible")?.getBoundingClientRect().left ?? view.right;
      return [...document.querySelectorAll<HTMLElement>(".node-card")].filter(el => {
        const card = el.getBoundingClientRect();
        return card.left >= view.left && card.right <= right && card.top >= top && card.bottom <= bottom;
      }).map(el => el.dataset.id);
    });
    expect(visible).toEqual(expect.arrayContaining(before ? [before, here] : [here]));
  };
  await check(config, hub);
  const entrance = await mapTransform(page);
  await next.click();
  await check(service, config);
  await previous.click();
  await check(config, hub);
  expect(await mapTransform(page)).toEqual(entrance);
  // Turn before the camera has arrived, then step while it is turning back.
  await next.click();
  await mirror.click();
  await check(service, config);
  await expect(page.locator("#map-viewport")).not.toHaveAttribute("data-reads", "usesFirst");
  await mirror.click();
  await previous.click();
  await check(config, hub);

  await page.locator(".pathfind-path-hop.is-active-hop").click();
  await expect(page.locator("#detail-panel")).toContainText(config);
  await check(config);
  const beside = await mapTransform(page);
  await page.reload();
  await check(config);
  expect(await mapTransform(page)).toEqual(beside);
  await next.click();
  await check(service);
  await page.goBack();
  await check(config, hub);
  await page.goForward();
  await expect(page.locator("#detail-panel")).toContainText(service);
  await check(service);
});

test.describe("a step on a narrow map", () => {
  // Narrow enough that the next step's card stands wholly past the edge, where a marker leads to it.
  test.use({ viewport: { width: 320, height: 640 }, hasTouch: true });
  test("tap through the edge to the named row, read it and come back", async ({ page }) => {
    const address = "net.tcp://hub.onprem.example:8731/PaymentHub";
    await page.goto(pathLink(BASE, "Gateway/Web.config", rowAddress("Hub/App.config", address)));
    await localMapStill(page);
    const here = page.locator('.node-card [aria-current="step"]');
    await expect(here).toHaveText("Web.config");
    await page.locator('.map-exit-portal[data-partner-id="Hub/App.config"]').tap();
    await localMapStill(page);
    await expect(here).toContainText(address);
    expect((await mapTransform(page)).k).toBe(1);
    // A press on a name pins it, on a path too; its words are read from its own menu.
    await panIntoView(page, here.locator(".local-symbol-more"));
    await here.locator(".local-symbol-more").tap();
    await page.getByRole("menuitem", { name: /^Inspect /u }).tap();
    await expect(page.locator("#detail-panel.visible")).toContainText(address);
    await page.locator("#detail-close").tap();
    await page.locator('.map-exit-portal[data-partner-id="Gateway/Web.config"]').tap();
    await localMapStill(page);
    await expect(here).toHaveText("Web.config");
    await expect(page.locator(".pathfind-step-counter")).toHaveText("1 / 2");
  });
});

test("2D canvas keyboard pans, zooms, fits, and steps paths when focused, and never hijacks search inputs (WCAG 2.1.4)", async ({ page }) => {
  await page.goto(pathLink(BASE, DEPENDENT, DEPENDENCY));
  await expect(page.locator("#view-map")).toHaveClass(/has-path/u);
  await localMapStill(page);

  const viewMap = page.locator("#view-map");
  await viewMap.focus();
  await expect(viewMap).toBeFocused();

  const t0 = await mapTransform(page);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("d");
  const tPan = await mapTransform(page);
  expect(Math.hypot(tPan.x - t0.x, tPan.y - t0.y), "Arrow/WASD pans 2D map when #view-map is focused").toBeGreaterThan(20);

  await page.keyboard.press("-");
  const tZoom = await mapTransform(page);
  expect(tZoom.k, "Minus zooms out 2D map when #view-map is focused").toBeLessThan(tPan.k);

  await page.keyboard.press("]");
  await localMapStill(page);
  await expect(page.locator(".pathfind-step-counter")).toHaveText("2 / 4");

  await page.keyboard.press("[");
  await localMapStill(page);
  await expect(page.locator(".pathfind-step-counter")).toHaveText("1 / 4");

  // WCAG 2.1.4: typing w/d/f/[ in the search box types into the input and never pans or steps the map.
  const beforeSearch = await mapTransform(page);
  const searchInput = page.locator("#search-subject");
  await searchInput.focus();
  await page.keyboard.type("wd]");
  await expect(searchInput).toHaveValue(/wd\]$/u);
  await expect(page.locator(".pathfind-step-counter")).toHaveText("1 / 4");
  const afterSearch = await mapTransform(page);
  expect(Math.hypot(afterSearch.x - beforeSearch.x, afterSearch.y - beforeSearch.y)).toBeLessThan(1);
});

test("3D path stepper, canvas keyboard orbit/pan/zoom, and orbit-preserving subject tracking vs pan release", async ({ page }) => {
  test.setTimeout(90_000);
  await observeGraph(page);
  await page.goto(pathLink(BASE, DEPENDENT, DEPENDENCY, { start: "room" }));
  await expect(page.locator("#view-graph")).toHaveClass(/active/u);
  await expect.poll(() => renderedNodes(page).then(n => n.length), { timeout: 20_000 }).toBeGreaterThan(2);

  // Wait for initial 3D settle.
  await expect(page.locator("#graph-svg")).not.toHaveAttribute("data-building", "shown", { timeout: 15_000 });
  await page.waitForTimeout(400);

  const counter = page.locator(".pathfind-step-counter");
  const nextBtn = page.getByRole("button", { name: "Next hop in path", exact: true });
  await expect(counter).toHaveText("1 / 4");
  await expect(page.locator("#detail-panel")).not.toHaveClass(/visible/u);

  // Stepping Next in 3D advances to hop 2 without opening the closed Reader.
  await nextBtn.click();
  await expect(counter).toHaveText("2 / 4");
  await expect(page.locator("#detail-panel")).not.toHaveClass(/visible/u);
  await page.waitForTimeout(450);

  // Focus #graph-svg and verify keyboard orbit, pan, zoom, and path stepping.
  const graphSvg = page.locator("#graph-svg");
  await graphSvg.focus();
  await expect(graphSvg).toBeFocused();

  const cam0 = (await cameraSnapshot(page))!;
  expect(cam0).not.toBeNull();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("d");
  await page.waitForTimeout(120);
  const camOrbit = (await cameraSnapshot(page))!;
  expect(Math.hypot(camOrbit.x - cam0.x, camOrbit.y - cam0.y, camOrbit.z - cam0.z), "Arrow/D orbits 3D camera").toBeGreaterThan(5);

  // Orbiting preserves subject tracking: hop 2 stays centered near the viewport middle after orbiting!
  const hop2Id = (await page.locator("#pathfind-path .pathfind-path-hop").nth(1).getAttribute("title"))!;
  const frameBox = (await graphSvg.boundingBox())!;
  const hop2AfterOrbit = (await renderedNodes(page)).find(n => n.id === hop2Id)!;
  expect(hop2AfterOrbit).toBeDefined();
  const distAfterOrbit = Math.hypot(
    hop2AfterOrbit.x - (frameBox.x + frameBox.width / 2),
    hop2AfterOrbit.y - (frameBox.y + frameBox.height / 2)
  );
  expect(distAfterOrbit, "orbiting around the tracked subject keeps it centered").toBeLessThan(140);

  // Explicit Shift+Arrow panning moves the camera target away (releasing subject tracking).
  for (let i = 0; i < 6; i += 1) await page.keyboard.press("Shift+ArrowRight");
  await page.waitForTimeout(120);
  const hop2AfterPan = (await renderedNodes(page)).find(n => n.id === hop2Id)!;
  expect(Math.abs(hop2AfterPan.x - hop2AfterOrbit.x), "Shift+Arrow explicitly pans the 3D camera away").toBeGreaterThan(25);

  // Stepping with `[` returns cleanly to hop 1 and re-engages subject framing.
  await page.keyboard.press("[");
  await expect(counter).toHaveText("1 / 4");
  // Let the smooth 3D camera flight to hop 1 finish before verifying WCAG 2.1.4 input isolation.
  await page.waitForTimeout(850);

  // WCAG 2.1.4: typing in #search-subject does not orbit or step 3D.
  const camBeforeInput = (await cameraSnapshot(page))!;
  await page.locator("#search-subject").focus();
  await page.keyboard.type("d]");
  await page.waitForTimeout(120);
  await expect(counter).toHaveText("1 / 4");
  const camAfterInput = (await cameraSnapshot(page))!;
  expect(Math.hypot(camAfterInput.x - camBeforeInput.x, camAfterInput.y - camBeforeInput.y, camAfterInput.z - camBeforeInput.z)).toBeLessThan(5);
});
