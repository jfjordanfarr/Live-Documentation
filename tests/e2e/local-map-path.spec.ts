import { test, expect, type Locator, type Page } from "@playwright/test";

import { PERSISTED_UI_KEY } from "../../packages/explorer/src/client/persistence/local-storage";
import { AA_SMALL_TEXT, backdrop, contrastRatio, parseColour } from "./contrast";
import { fileIn, heldWords, linkOf, newestHeld, pathLink, rowAddress, rowIn } from "./link-state";
import { choose } from "./search-bar";
import { closeKnowledgeCenter, expectPlace, goToPlace, goToWorldMap, openKnowledgeCenter } from "./shell-nav";
import { LOCAL_MAP, boxOf, centerDistance, displayNames, loadGraph, localMapSettled, localMapStill, panIntoView, readPicture, scoreFlow } from "./still-picture";

/**
 * The Local Map's path mode keeps the wire grammar in either direction: every
 * wire leaves a blue (offers) pin and enters a green (uses) pin with nothing
 * reaching backwards. Until 2026-11-22 a path asked from the end that uses drew
 * nothing and offered the reverse question as a link; on 2026-11-22 it began
 * answering either way and telling the strip as asked; since 2026-11-24 a route
 * asked from the using end also mirrors the 2D picture transiently via
 * `#map-viewport[data-reads="usesFirst"]` so both the strip and the 2D map read
 * left-to-right from the asked start at reading scale (`k = 1`), with the first
 * card held whole inside the unobstructed frame and colliding basenames told
 * apart on the strip.
 *
 * Over the estate sample, whose chain GatewayClient.cs -> PaymentsController.cs
 * -> HubProxy.cs -> IPaymentHub.cs runs from the file that depends to the
 * file depended on.
 */
const BASE = "/samples/estate/";
const DEPENDENT = "Portal/Services/GatewayClient.cs";
const DEPENDENCY = "Contracts/IPaymentHub.cs";
const FRAME = { width: 1600, height: 1000 };
const ROUTE = ["IPaymentHub.cs", "HubProxy.cs", "PaymentsController.cs", "GatewayClient.cs"];
/** The same route told from the file that depends, as it is when asked from that end: each file uses the next. */
const TOLD = [...ROUTE].reverse();

test.use({ viewport: FRAME });

async function openLocalMap(page: Page, file: string): Promise<void> {
  await page.goto(`${BASE}?view=local&node=${encodeURIComponent(file)}`);
  await page.waitForSelector(`#map-container .node-card[data-id="${file}"]`);
  await page.waitForSelector("#map-connections .connection-path:not(.bundle-run)", { state: "attached" });
  await page.waitForTimeout(600);
}

/** Each wire's two ends in screen coordinates with the pin nearest to each, so the grammar can be read off the picture. */
async function wireEnds(page: Page): Promise<Array<{ startPin: string; endPin: string; startX: number; endX: number }>> {
  return page.evaluate(() => {
    const svg = document.querySelector<SVGSVGElement>("#map-connections svg");
    const ctm = svg?.getScreenCTM();
    const pins = [...document.querySelectorAll<HTMLElement>("#map-container .symbol-anchor")].map(pin => {
      const box = pin.getBoundingClientRect();
      return { cls: pin.className, x: box.left + box.width / 2, y: box.top + box.height / 2 };
    });
    const nearest = (x: number, y: number): string => {
      let best = { cls: "none", d: Infinity };
      for (const pin of pins) {
        const d = Math.hypot(pin.x - x, pin.y - y);
        if (d < best.d) best = { cls: pin.cls, d };
      }
      return best.d <= 12 ? best.cls : `none within 12 px (${Math.round(best.d)})`;
    };
    return [...document.querySelectorAll<SVGPathElement>("#map-connections path.connection-path")].map(path => {
      const toScreen = (p: DOMPoint): { x: number; y: number } =>
        ctm ? { x: ctm.a * p.x + ctm.c * p.y + ctm.e, y: ctm.b * p.x + ctm.d * p.y + ctm.f } : { x: p.x, y: p.y };
      const start = toScreen(path.getPointAtLength(0));
      const end = toScreen(path.getPointAtLength(path.getTotalLength()));
      return { startPin: nearest(start.x, start.y), endPin: nearest(end.x, end.y), startX: start.x, endX: end.x };
    });
  });
}

const pathFiles = (page: Page): Promise<string[]> =>
  page.locator("#map-container .path-node").evaluateAll(columns => columns
    .sort((a, b) => Number((a as HTMLElement).dataset.column) - Number((b as HTMLElement).dataset.column))
    .map(column => column.querySelector<HTMLElement>(".node-card")!.dataset.id!));

/** Path cards ordered strictly by their screen x coordinate (left to right as drawn on screen). */
const pathFilesLeftToRight = (page: Page): Promise<Array<{ id: string; x: number }>> =>
  page.locator("#map-container .path-node .node-card").evaluateAll(cards => cards
    .map(card => ({ id: (card as HTMLElement).dataset.id!, x: card.getBoundingClientRect().left }))
    .sort((a, b) => a.x - b.x));

/** Measure a card against the unobstructed Local Map frame (below #path-report, above #controls and .perspective-controls). */
async function unobstructedCardFit(page: Page, nodeId: string): Promise<{
  scale: number;
  card: { left: number; right: number; top: number; bottom: number };
  frame: { left: number; right: number; top: number; bottom: number };
}> {
  return page.evaluate(id => {
    const view = document.querySelector("#view-map")!.getBoundingClientRect();
    const report = document.querySelector<HTMLElement>("#path-report");
    const reportRect = report && !report.hidden ? report.getBoundingClientRect() : null;
    const controls = [
      document.querySelector<HTMLElement>("#controls"),
      document.querySelector<HTMLElement>(".perspective-controls")
    ].filter((el): el is HTMLElement => !!el && !el.hidden && getComputedStyle(el).display !== "none");
    const bottom = controls.reduce((min, el) => Math.min(min, el.getBoundingClientRect().top), view.bottom);
    const top = reportRect ? Math.max(view.top, reportRect.bottom) : view.top;
    const viewport = document.querySelector<HTMLElement>("#map-viewport")!;
    const scale = new DOMMatrix(getComputedStyle(viewport).transform).a || 1;
    const card = document.querySelector<HTMLElement>(`#map-container .node-card[data-id="${CSS.escape(id)}"]`)!.getBoundingClientRect();
    return {
      scale,
      card: { left: card.left, right: card.right, top: card.top, bottom: card.bottom },
      frame: { left: view.left, right: view.right, top, bottom }
    };
  }, nodeId);
}

/** The answer must be visible and readable, including when it has no success strip beneath it. */
async function readablePathStatus(page: Page): Promise<void> {
  const status = page.locator("#pathfind-status");
  await expect(status).toBeVisible();
  await expect(status).toBeInViewport({ ratio: 1 });
  // The page gives the computed colours; the shared helper judges them, over the browser's white canvas like every
  // other contrast check (this spec had assumed a black one, found 2026-11-05).
  const text = await status.evaluate(element => [element, ...element.querySelectorAll("a")].map(part => {
    const layers: string[] = [];
    for (let layer: Element | null = part; layer; layer = layer.parentElement) layers.unshift(getComputedStyle(layer).backgroundColor);
    const style = getComputedStyle(part);
    return { fontSize: parseFloat(style.fontSize), colour: style.color, layers };
  }));
  for (const part of text) {
    expect(part.fontSize, "path answers use the readable body/control scale").toBeGreaterThanOrEqual(13);
    expect(contrastRatio(parseColour(part.colour), backdrop(part.layers)), "the answer and reverse link have readable contrast against their actual backgrounds").toBeGreaterThanOrEqual(AA_SMALL_TEXT);
  }
}

for (const perspective of ["2d", "3d"] as const) {
  test(`path answers and recovery work by keyboard in ${perspective}, survive inspection, representation changes and reload`, async ({ page }) => {
    await page.goto(pathLink(BASE, DEPENDENT, DEPENDENCY, { start: perspective === "3d" ? "room" : "cards" }));
    const surface = perspective === "2d" ? "#view-map" : "#view-graph";
    await expect(page.locator(surface)).toHaveClass(/active/u);
    // Asked from the file that depends: answered at once, in both representations, and told from that file. Until
    // 2026-11-22 this address was refused ("IPaymentHub.cs reaches GatewayClient.cs through 4 files") with the reverse
    // question as a link, the second Tab stop of the report, which pinned the other end and exchanged the two.
    await expect(page.locator("#pathfind-status")).toHaveText("Path found: 4 files");
    await readablePathStatus(page);
    await expect(page.locator("#pathfind-status a")).toHaveCount(0);
    await expect(page.locator("#pathfind-path .pathfind-path-hop-name")).toHaveText(TOLD);
    const question = linkOf(page);
    expect(question.pins, "nothing is pinned to answer").toEqual([DEPENDENT]);
    expect(question.to, "the two ends stay as given").toEqual(DEPENDENCY);

    // These are actual Tab stops in the visible report, outside either inactive surface.
    // First the telling of the path; on hop 1 of 4, Previous is disabled, so then Next hop in path, hop 1 and hop 2.
    await page.locator("#search-destination").focus();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Clear the path", exact: true })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.locator("#knowledge-center-btn")).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "One scene, from the World Map to a file", exact: true })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Share view", exact: true })).toBeFocused();
    if (perspective === "2d") {
      await page.keyboard.press("Tab");
      await expect(page.getByRole("button", { name: "Export to PDF", exact: true })).toBeFocused();
    }
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Tell this path step by step", exact: true })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Next hop in path", exact: true })).toBeFocused();
    await expect(page.locator(".pathfind-step-counter")).toHaveText("1 / 4");
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: `Inspect path file 1 of 4: ${DEPENDENT}`, exact: true })).toBeFocused();
    await page.keyboard.press("Tab");
    const hop = page.getByRole("button", { name: "Inspect path file 2 of 4: Gateway/Controllers/PaymentsController.cs", exact: true });
    await expect(hop).toBeFocused();
    await expect(hop).toBeInViewport({ ratio: 1 });
    await page.keyboard.press("Enter");
    await expect(page.locator("#detail-panel.visible")).toContainText("Gateway/Controllers/PaymentsController.cs");
    expect(linkOf(page)).toMatchObject({
      subject: question.subject, pins: question.pins, to: question.to,
      fileRead: "Gateway/Controllers/PaymentsController.cs"
    });

    const other = perspective === "2d" ? "3D" : "2D";
    await page.getByRole("button", { name: other, exact: true }).click();
    await expect(page.getByRole("button", { name: other, exact: true })).toBeEnabled();
    await expect(page.locator("#pathfind-status")).toHaveText("Path found: 4 files");
    await expect(page.locator("#pathfind-path .pathfind-path-hop-name")).toHaveText(TOLD);
    expect(linkOf(page)).toMatchObject({ subject: question.subject, pins: question.pins, to: question.to });
    await page.reload();
    await expect(page.locator(other === "3D" ? "#view-graph" : "#view-map")).toHaveClass(/active/u);
    await expect(page.locator("#pathfind-status")).toHaveText("Path found: 4 files");
    await expect(page.locator("#detail-panel.visible")).toContainText("Gateway/Controllers/PaymentsController.cs");
    expect(linkOf(page)).toMatchObject({ subject: question.subject, pins: question.pins, to: question.to });
    await page.keyboard.press("Escape");
    await expect(page.locator("#detail-panel")).not.toHaveClass(/visible/u);

    await page.locator("#search-destination").focus();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Clear the path", exact: true })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("#path-report")).toBeHidden();
    await expect(page.locator("#search-destination")).toBeFocused();
    expect(linkOf(page)).toMatchObject({ subject: question.subject, pins: question.pins, to: null });

    // A disconnected query still has a visible answer, with no reverse link or old success strip.
    await choose(page, "destination", "Portal.csproj", { file: "Portal/Portal.csproj" });
    await expect(page.locator("#pathfind-status")).toContainText("No path found either way");
    await readablePathStatus(page);
    await expect(page.locator("#pathfind-status a")).toHaveCount(0);
    await expect(page.locator("#pathfind-path")).toBeHidden();
    await page.locator("#search-destination").focus();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Space");
    await expect(page.locator("#path-report")).toBeHidden();
    await expect(page.locator("#search-destination")).toBeFocused();
    expect(linkOf(page).pins).toEqual(question.pins);
  });
}

test("a shared 3D question survives other views and their reloads, and global destination queries arrive in Local Map", async ({ page }) => {
  await page.goto(pathLink(BASE, DEPENDENCY, DEPENDENT, { start: "room" }));
  await expect(page.locator("#pathfind-status")).toHaveText("Path found: 4 files");
  const question = linkOf(page);
  for (const place of ["world", "sources"] as const) {
    await goToPlace(page, place);
    await expectPlace(page, place);
    await expect(page.locator("#path-report")).toBeHidden();
    const shared = page.url();
    await page.goto(shared);
    await expectPlace(page, place);
    await expect(page.locator("#path-report")).toBeHidden();
    expect(linkOf(page)).toMatchObject({ pins: question.pins, to: question.to, subject: question.subject });
    if (place === "world") await page.goBack();
    else await closeKnowledgeCenter(page);
    await expect(page.locator("#view-graph")).toHaveClass(/active/u);
    await expect(page.locator("#pathfind-status")).toHaveText("Path found: 4 files");
    await readablePathStatus(page);
  }

  await goToWorldMap(page);
  await choose(page, "destination", "Portal.csproj", { file: "Portal/Portal.csproj" });
  await expect(page.locator("#view-graph")).toHaveClass(/active/u);
  await expect(page.locator("#pathfind-status")).toContainText("No path found either way");
  await readablePathStatus(page);
  await page.reload();
  await expect(page.locator("#pathfind-status")).toContainText("No path found either way");
  await readablePathStatus(page);
  expect(linkOf(page).to).toEqual("Portal/Portal.csproj");

  await openKnowledgeCenter(page);
  await choose(page, "destination", "GatewayClient", { file: DEPENDENT });
  await expect(page.locator("#view-graph")).toHaveClass(/active/u);
  await expect(page.locator("#pathfind-status")).toHaveText("Path found: 4 files");
  await readablePathStatus(page);
});

// The "/" variant runs alone since 2026-12-03, as the landing case of explorer-navigation.spec.ts does. Its link draws
// index.ts in a picture of 60 cards, and that first picture takes 4.1 to 4.9 s of the five-second wait with the machine
// to itself (one task of 3.3 to 4.0 s in the page, about two thirds of it the competition between layout starts). At two
// workers the wait ran out in one run of eight; alone it passed eight of eight. The wait is as written.
for (const [base, file] of [["/", "packages/explorer/src/client/index.ts"], [BASE, DEPENDENT]]) {
  test(`a direct file link opens the picture that pinning the file keeps, every card in its folder: ${base}`, base === "/" ? { tag: "@alone" } : {}, async ({ page }) => {
    await page.goto(`${base}?view=local&node=${encodeURIComponent(file)}`);
    await expect(page.locator("#map-container .local-placed")).toBeVisible();
    const subject = page.locator(`#map-container .node-card[data-id="${file}"]`);
    await expect(subject).toBeVisible();
    // Where files stand is said round them: each lies in the outline of its own folder.
    await expect(page.locator(".local-layout")).toHaveAttribute("data-picture", "things");
    expect(await page.locator("#map-container .node-card").evaluateAll(cards => cards.map(card => (card as HTMLElement).dataset.id!.split("/").slice(0, -1).join("/")).filter(folder => !document.querySelector(`#map-container .thing-outline[data-directory="${CSS.escape(folder)}"]`))), "cards that do not stand in their folder").toEqual([]);
    const ids = () => page.locator("#map-container .node-card").evaluateAll(cards => cards.map(card => (card as HTMLElement).dataset.id).sort());
    const before = await ids();
    expect(before.length).toBeGreaterThan(2);
    await expect(page.locator(".pin-tray-toggle")).toHaveText("0 pins");
    await subject.locator(".local-file-pin").click();
    expect(await ids(), "retaining the selected file does not switch to a different neighborhood renderer").toEqual(before);
    await expect(page.locator("#map-container .local-placed")).toBeVisible();
  });
}

test.describe("Local Map path mode", () => {
  // Until 2026-11-22: refused with a reverse link; on 2026-11-22: drawn unmirrored and told reversed;
  // since 2026-11-24: drawn mirrored transiently via data-reads="usesFirst" so both strip and picture read left-to-right from the asked start.
  test("asked with the dependent first, it draws mirrored from that start, flips cleanly on Mirror without saving, and clearing restores exploration", async ({ page }) => {
    await openLocalMap(page, DEPENDENT);
    const subject = `#map-container .node-card[data-id="${DEPENDENT}"]`;
    const mirrorBtn = page.getByRole("button", { name: "Mirror the map", exact: true });
    const viewport = page.locator("#map-viewport");
    const legendRoles = page.locator("#local-legend .legend-row--roles");
    await expect(page.locator("#search-destination-field")).toBeHidden();
    await expect(viewport).not.toHaveAttribute("data-reads", /.*/u);

    // Choosing the subject in the bar pins it, and the destination field appears
    await choose(page, "subject", "GatewayClient", { file: DEPENDENT });
    await expect(page.locator(".pin-tray-toggle")).toHaveText("1 pin");
    await expect(page.locator("#search-subject")).toHaveValue("GatewayClient.cs");
    await expect(page.locator("#search-destination-field")).toBeVisible();
    await page.waitForTimeout(400);
    const start = await boxOf(page, subject);
    const wiresBefore = await page.locator("#map-connections .connection-path").count();
    expect(wiresBefore).toBeGreaterThan(0);

    await choose(page, "destination", "IPaymentHub", { file: DEPENDENCY });
    await page.waitForSelector("#view-map.has-path");
    await page.waitForSelector("#map-connections .connection-path:not(.bundle-run)", { state: "attached" });
    await localMapStill(page);

    // Answered: no refusal, no link, nothing pinned to answer, and the two ends as the person gave them
    const status = page.locator("#pathfind-status");
    await expect(status).toHaveText("Path found: 4 files");
    await expect(page.locator("#pathfind-status a")).toHaveCount(0);
    expect(linkOf(page).to, "the question asked rides the address").toEqual(DEPENDENCY);
    expect(newestHeld(linkOf(page))).toBe(DEPENDENT);
    await expect(page.locator("#search-subject")).toHaveValue("GatewayClient.cs");
    await expect(page.locator("#search-destination")).toHaveValue("IPaymentHub.cs");
    await expect(page.locator(".pin-tray-toggle")).toHaveText("1 pin");

    // Drawn mirrored transiently so the asked start stands leftmost on screen, while Mirror button & legend tell the truth and localStorage stays untouched
    await expect(viewport).toHaveAttribute("data-reads", "usesFirst");
    await expect(mirrorBtn).toHaveAttribute("aria-pressed", "true");
    await expect(legendRoles).toHaveAttribute("data-mirrored", "");
    expect(await page.evaluate(key => localStorage.getItem(key) ?? "", PERSISTED_UI_KEY)).not.toContain('"reads":"usesFirst"');

    // Underlying layout order stays offers-first; on screen the reflected cards run left-to-right from the asked start
    expect(await pathFiles(page)).toEqual([DEPENDENCY, "Gateway/Wcf/HubProxy.cs", "Gateway/Controllers/PaymentsController.cs", DEPENDENT]);
    const onScreen = await pathFilesLeftToRight(page);
    expect(onScreen.map(card => card.id)).toEqual([DEPENDENT, "Gateway/Controllers/PaymentsController.cs", "Gateway/Wcf/HubProxy.cs", DEPENDENCY]);
    for (let i = 1; i < onScreen.length; i += 1) expect(onScreen[i].x).toBeGreaterThan(onScreen[i - 1].x);
    await expect(page.locator(".path-mode.local-placed")).toBeVisible();
    expect(await page.locator("#map-container .local-membrane").count()).toBeGreaterThan(0);
    const strip = await page.locator("#pathfind-path .pathfind-path-hop-name").allTextContents();
    expect(strip).toEqual(TOLD);
    expect(await page.locator("#pathfind-path .pathfind-path-relation").allTextContents()).toEqual(["uses", "uses", "uses"]);
    // Unique basenames carry no cluttering disambiguation context
    await expect(page.locator("#pathfind-path .pathfind-path-hop-context")).toHaveCount(0);

    // Every wire leaves a blue (offers) pin on the right and enters a green (uses) pin on the left
    const ends = await wireEnds(page);
    expect(ends.length).toBeGreaterThanOrEqual(3);
    for (const wire of ends) {
      expect(wire.startPin, "a wire leaves an offering pin").toMatch(/symbol-anchor.*outbound/);
      expect(wire.endPin, "a wire enters a using pin").toMatch(/symbol-anchor.*inbound/);
      expect(wire.startX, "in a mirrored route a wire runs right to left from provider to consumer").toBeGreaterThan(wire.endX + 24);
    }
    // and the instrument reads the mirrored picture honestly: every drawn wire flows, none runs backward
    const graph = await loadGraph(page, BASE);
    const picture = await readPicture(page, LOCAL_MAP, displayNames(graph, graph.nodes.map(node => node.id)));
    expect(picture.mirrored).toBe(true);
    const flow = scoreFlow(picture);
    expect(flow.backward).toBe(0);
    expect(flow.flowing).toBe(flow.drawn);

    // Clicking Mirror while on a path flips it in place without rewriting localStorage
    await mirrorBtn.click();
    await expect(viewport).not.toHaveAttribute("data-turning", /.*/u);
    await expect(viewport).not.toHaveAttribute("data-reads", /.*/u);
    await expect(mirrorBtn).toHaveAttribute("aria-pressed", "false");
    await expect(legendRoles).not.toHaveAttribute("data-mirrored", /.*/u);
    await localMapStill(page);
    expect(await page.evaluate(key => localStorage.getItem(key) ?? "", PERSISTED_UI_KEY)).not.toContain('"reads":"usesFirst"');
    const flipped = await pathFilesLeftToRight(page);
    expect(flipped.map(card => card.id)).toEqual([DEPENDENCY, "Gateway/Wcf/HubProxy.cs", "Gateway/Controllers/PaymentsController.cs", DEPENDENT]);
    for (const wire of await wireEnds(page)) expect(wire.endX, "unmirrored path wires run left to right").toBeGreaterThan(wire.startX + 24);

    // Flipping back returns to mirrored, still without touching localStorage
    await mirrorBtn.click();
    await expect(viewport).not.toHaveAttribute("data-turning", /.*/u);
    await expect(viewport).toHaveAttribute("data-reads", "usesFirst");
    await expect(mirrorBtn).toHaveAttribute("aria-pressed", "true");
    await localMapStill(page);
    expect(await page.evaluate(key => localStorage.getItem(key) ?? "", PERSISTED_UI_KEY)).not.toContain('"reads":"usesFirst"');

    // Clearing the destination returns to exploration's own reading direction and camera
    await page.click("#search-destination-clear");
    await page.waitForSelector("#map-connections .connection-path:not(.bundle-run)", { state: "attached" });
    await localMapStill(page);
    await expect(page.locator("#view-map")).not.toHaveClass(/has-path/);
    await expect(viewport).not.toHaveAttribute("data-reads", /.*/u);
    await expect(mirrorBtn).toHaveAttribute("aria-pressed", "false");
    await expect(legendRoles).not.toHaveAttribute("data-mirrored", /.*/u);
    await expect(status).toBeHidden();
    expect(linkOf(page).to).toBeNull();
    await expect(page.locator(".pin-tray-toggle")).toHaveText("1 pin");
    await expect(page.locator("#search-destination")).toHaveValue("");
    await expect(page.locator(subject)).toBeVisible();
    expect(linkOf(page).subject, "the subject is still the file asked from").toBe(DEPENDENT);
    expect(centerDistance(start, await boxOf(page, subject)), "clearing returns the picture to where it stood").toBeLessThanOrEqual(1);
  });

  // The owner's own telling runs page first: "the consumer payment portal talks to its API, to the WCF router …, to the
  // databases". Both directions now read left-to-right from the asked start at reading scale, hold their first card whole
  // inside the unobstructed frame, and tell colliding basenames apart on the strip.
  test("the 12-file estate route draws left-to-right from either end at k=1, holds its first card whole, and disambiguates colliding hops on the strip", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const PAGE = "Portal/Pages/Default.aspx";
    const TABLE = "Database/SqlServer/dbo.Payment.sql";
    const mirrorBtn = page.getByRole("button", { name: "Mirror the map", exact: true });
    const viewport = page.locator("#map-viewport");
    const legendRoles = page.locator("#local-legend .legend-row--roles");

    // 1. Page -> Table (asked from the using end: draws mirrored, Default.aspx leftmost & whole)
    await page.goto(pathLink(BASE, PAGE, TABLE));
    await expect(page.locator("#view-map")).toHaveClass(/has-path/u);
    await page.waitForSelector("#map-connections .connection-path:not(.bundle-run)", { state: "attached" });
    await localMapStill(page);

    const status = page.locator("#pathfind-status");
    await expect(status).toHaveText(/^Path found: 12 files/u);
    await expect(status).not.toContainText("No path");
    await expect(page.locator("#pathfind-status a")).toHaveCount(0);
    await expect(page.locator("#search-subject")).toHaveValue("Default.aspx");
    await expect(page.locator("#search-destination")).toHaveValue("dbo.Payment.sql");
    await expect(viewport).toHaveAttribute("data-reads", "usesFirst");
    await expect(mirrorBtn).toHaveAttribute("aria-pressed", "true");
    await expect(legendRoles).toHaveAttribute("data-mirrored", "");
    expect(await page.evaluate(key => localStorage.getItem(key) ?? "", PERSISTED_UI_KEY)).not.toContain('"reads":"usesFirst"');

    const toldPageFirst = await page.locator("#pathfind-path .pathfind-path-hop").evaluateAll(hops => hops.map(hop => ({
      id: hop.getAttribute("title")!,
      name: hop.querySelector(".pathfind-path-hop-name")?.textContent ?? "",
      context: hop.querySelector(".pathfind-path-hop-context")?.textContent ?? null
    })));
    expect(toldPageFirst).toHaveLength(12);
    expect(toldPageFirst[0].id).toBe(PAGE);
    expect(toldPageFirst.at(-1)!.id).toBe(TABLE);
    expect(await page.locator("#pathfind-path .pathfind-path-relation").allTextContents()).toEqual(Array.from({ length: 11 }, () => "uses"));
    await expect(page.locator("#pathfind-path")).toHaveAttribute("aria-label", "Path files, each uses the next");

    // Colliding hops carry shortest distinguishing directory suffix; unique basenames carry none.
    const contextsById = Object.fromEntries(toldPageFirst.filter(hop => hop.context !== null).map(hop => [hop.id, hop.context]));
    expect(contextsById).toEqual({
      "Portal/Controllers/PaymentsController.cs": "Portal/Controllers",
      "Gateway/Controllers/PaymentsController.cs": "Gateway/Controllers",
      "Hub/App.config": "Hub",
      "PaymentService/App.config": "PaymentService"
    });
    expect(toldPageFirst.filter(hop => hop.context === null)).toHaveLength(8);

    // Context text meets WCAG AA small-text contrast against its hop button background.
    const contextStyles = await page.locator("#pathfind-path .pathfind-path-hop-context").evaluateAll(elements => elements.map(el => {
      const layers: string[] = [];
      for (let layer: Element | null = el; layer; layer = layer.parentElement) layers.unshift(getComputedStyle(layer).backgroundColor);
      const style = getComputedStyle(el);
      return { text: el.textContent ?? "", colour: style.color, fontSize: parseFloat(style.fontSize), layers };
    }));
    expect(contextStyles).toHaveLength(4);
    for (const item of contextStyles) {
      expect(item.fontSize, item.text).toBeGreaterThanOrEqual(10);
      expect(contrastRatio(parseColour(item.colour), backdrop(item.layers)), item.text).toBeGreaterThanOrEqual(AA_SMALL_TEXT);
    }

    // Cards stand strictly left-to-right on screen from Default.aspx to dbo.Payment.sql; wires run right-to-left from blue to green.
    const pageToTableScreen = await pathFilesLeftToRight(page);
    expect(pageToTableScreen.map(card => card.id)).toEqual(toldPageFirst.map(hop => hop.id));
    for (let i = 1; i < pageToTableScreen.length; i += 1) expect(pageToTableScreen[i].x).toBeGreaterThan(pageToTableScreen[i - 1].x);
    const mirroredEnds = await wireEnds(page);
    expect(mirroredEnds.length).toBeGreaterThanOrEqual(11);
    for (const wire of mirroredEnds) {
      expect(wire.startPin, "a wire leaves an offering pin").toMatch(/symbol-anchor.*outbound/);
      expect(wire.endPin, "a wire enters a using pin").toMatch(/symbol-anchor.*inbound/);
      expect(wire.startX, "a mirrored wire runs right to left").toBeGreaterThan(wire.endX + 24);
    }

    // First card (Default.aspx) sits 100% whole inside the unobstructed frame at reading scale k = 1.
    const pageFit = await unobstructedCardFit(page, PAGE);
    expect(pageFit.scale).toBeCloseTo(1, 2);
    expect(pageFit.card.left).toBeGreaterThanOrEqual(pageFit.frame.left - 0.5);
    expect(pageFit.card.right).toBeLessThanOrEqual(pageFit.frame.right + 0.5);
    expect(pageFit.card.top).toBeGreaterThanOrEqual(pageFit.frame.top - 0.5);
    expect(pageFit.card.bottom).toBeLessThanOrEqual(pageFit.frame.bottom + 0.5);

    // Address preserves the asked ends and nothing extra was pinned.
    const asked = linkOf(page);
    expect(asked.pins).toEqual([PAGE]);
    expect(asked.to).toEqual(TABLE);
    expect(asked.subject).toBe(PAGE);

    // Switching 2D -> 3D -> 2D preserves the mirrored route on return.
    await page.getByRole("button", { name: "3D", exact: true }).click();
    await expect(page.locator("#view-graph")).toHaveClass(/active/u);
    await expect(page.getByRole("button", { name: "2D", exact: true })).toBeEnabled();
    await page.getByRole("button", { name: "2D", exact: true }).click();
    await expect(page.locator("#view-map")).toHaveClass(/active/u);
    await localMapStill(page);
    await expect(viewport).toHaveAttribute("data-reads", "usesFirst");
    await expect(mirrorBtn).toHaveAttribute("aria-pressed", "true");

    // 2. Table -> Page (asked from the offering end: unmirrored, dbo.Payment.sql leftmost & whole at k = 1)
    await page.goto(pathLink(BASE, TABLE, PAGE));
    await expect(page.locator("#view-map")).toHaveClass(/has-path/u);
    await page.waitForSelector("#map-connections .connection-path:not(.bundle-run)", { state: "attached" });
    await localMapStill(page);

    await expect(viewport).not.toHaveAttribute("data-reads", /.*/u);
    await expect(mirrorBtn).toHaveAttribute("aria-pressed", "false");
    await expect(legendRoles).not.toHaveAttribute("data-mirrored", /.*/u);
    const tableToPageScreen = await pathFilesLeftToRight(page);
    expect(tableToPageScreen.map(card => card.id)).toEqual(toldPageFirst.map(hop => hop.id).reverse());
    for (let i = 1; i < tableToPageScreen.length; i += 1) expect(tableToPageScreen[i].x).toBeGreaterThan(tableToPageScreen[i - 1].x);
    for (const wire of await wireEnds(page)) expect(wire.endX, "unmirrored wires run left to right").toBeGreaterThan(wire.startX + 24);

    // First card (dbo.Payment.sql) sits 100% whole inside the unobstructed frame at matching k = 1 (never shoved under #controls).
    const tableFit = await unobstructedCardFit(page, TABLE);
    expect(tableFit.scale).toBeCloseTo(1, 2);
    expect(tableFit.card.left).toBeGreaterThanOrEqual(tableFit.frame.left - 0.5);
    expect(tableFit.card.right).toBeLessThanOrEqual(tableFit.frame.right + 0.5);
    expect(tableFit.card.top).toBeGreaterThanOrEqual(tableFit.frame.top - 0.5);
    expect(tableFit.card.bottom).toBeLessThanOrEqual(tableFit.frame.bottom + 0.5);
  });

  test("asked in the map's direction, it draws at once, and a path from the address draws the same", async ({ page }) => {
    await openLocalMap(page, DEPENDENCY);
    await choose(page, "subject", "IPaymentHub", { file: DEPENDENCY });
    await choose(page, "destination", "GatewayClient", { file: DEPENDENT });
    await page.waitForSelector("#view-map.has-path");
    await page.waitForSelector("#map-connections .connection-path:not(.bundle-run)", { state: "attached" });
    await page.waitForTimeout(800);
    await expect(page.locator("#pathfind-status")).toHaveText("Path found: 4 files");
    expect(await page.locator("#pathfind-status a").count()).toBe(0);
    // Asked as the map draws, the telling is the drawing's own order, and each file is used by the next: said in
    // words between the names (until 2026-11-22 a bare arrow stood there, which this case did not read).
    await expect(page.locator("#pathfind-path .pathfind-path-hop-name")).toHaveText(ROUTE);
    expect(await page.locator("#pathfind-path .pathfind-path-relation").allTextContents()).toEqual(["is used by", "is used by", "is used by"]);
    await expect(page.locator("#pathfind-path")).toHaveAttribute("aria-label", "Path files, each is used by the next");
    const drawn = await wireEnds(page);
    expect(drawn.length).toBeGreaterThanOrEqual(3);

    await page.goto(pathLink(BASE, DEPENDENCY, DEPENDENT));
    await page.waitForSelector("#view-map.has-path");
    await page.waitForSelector("#map-connections .connection-path:not(.bundle-run)", { state: "attached" });
    await page.waitForTimeout(800);
    expect(await pathFiles(page)).toEqual([DEPENDENCY, "Gateway/Wcf/HubProxy.cs", "Gateway/Controllers/PaymentsController.cs", DEPENDENT]);
    await expect(page.locator(".path-mode.local-placed")).toBeVisible();
    expect(await page.locator("#map-container .local-membrane").count()).toBeGreaterThan(0);
    expect((await wireEnds(page)).length).toBe(drawn.length);
    await expect(page.locator("#search-subject")).toHaveValue("IPaymentHub.cs");
    await expect(page.locator("#search-destination")).toHaveValue("GatewayClient.cs");
  });

  // Until 2026-11-22: "a direct dependency asked the wrong way round is offered, …": each of the two answers was the
  // refusal's words with the reverse as a link, and taking the directory's link opened Contracts as the newest pin.
  test("a direct dependency asked from the file that depends is answered, two files that do not connect get no path either way, and a directory is an end of a path too", async ({ page }) => {
    await openLocalMap(page, DEPENDENT);
    await choose(page, "subject", "GatewayClient", { file: DEPENDENT });
    await choose(page, "destination", "PaymentRequestModel", { file: "Portal/Models/PaymentRequestModel.cs" });
    await page.waitForSelector("#view-map.has-path");
    // GatewayClient.cs depends on PaymentRequestModel.cs: drawn with the model first, told from the client
    await expect(page.locator("#pathfind-status")).toHaveText("Path found: 2 files");
    await expect(page.locator("#pathfind-path .pathfind-path-hop-name")).toHaveText(["GatewayClient.cs", "PaymentRequestModel.cs"]);
    await choose(page, "destination", "Default.aspx.cs", { file: "Portal/Pages/Default.aspx.cs" });
    await page.waitForSelector("#pathfind-status.error");
    await expect(page.locator("#pathfind-status")).toContainText("No path found either way");
    await expect(page.locator("#view-map")).not.toHaveClass(/has-path/);

    // A directory as the end stands for any file inside it: GatewayClient.cs depends on files of Contracts, and the
    // nearest file of the directory answers, closer than IPaymentHub.cs alone (4 files)
    await choose(page, "destination", "Contracts", { directory: "Contracts" });
    await page.waitForSelector("#view-map.has-path");
    await page.waitForTimeout(800);
    await expect(page.locator("#pathfind-status a")).toHaveCount(0);
    const found = (await page.locator("#pathfind-status").textContent())!.match(/^Path found: (\d+) files$/u)!;
    const hops = Number(found[1]);
    expect(hops, "the nearest file of the directory is nearer than IPaymentHub.cs").toBeLessThan(4);
    expect(linkOf(page).to).toEqual("Contracts/");
    const drawn = await pathFiles(page);
    expect(drawn).toHaveLength(hops);
    expect(drawn[0].startsWith("Contracts/"), "the drawing leaves from a file of the directory, which offers").toBe(true);
    expect(drawn.at(-1)).toBe(DEPENDENT);
    expect(linkOf(page).openFolders.includes("Contracts/"), "nothing is opened or pinned to answer").toBe(false);
    await expect(page.locator("#search-subject")).toHaveValue("GatewayClient.cs");
    await expect(page.locator("#search-destination")).toHaveValue("Contracts");
  });

  // Until 2026-11-22 a row a path reached only against the drawing said "N files, the other way", the refusal foretold.
  test("the destination field offers only what a path from the newest pin reaches, says how far, and folds the rest", async ({ page }) => {
    await openLocalMap(page, DEPENDENT);
    await choose(page, "subject", "GatewayClient", { file: DEPENDENT });
    const field = page.locator("#search-destination");
    const results = page.locator("#search-destination-results");
    await expect(field).toHaveAttribute("placeholder", "Path to…");
    /** The offered file rows' paths and words, and the fold's words if it stands. */
    const offered = async (typed: string): Promise<{ rows: Array<[string, string]>; fold: string | null }> => {
      await page.keyboard.press("Escape");
      await page.click("#search-destination");
      await page.keyboard.type(typed);
      await page.waitForSelector("#search-destination-results .search-row");
      return results.evaluate(element => ({
        rows: [...element.querySelectorAll(".search-row--file:not(.is-apart)")].map(row =>
          [row.querySelector(".search-row-context")!.textContent!, row.querySelector(".search-row-badge")?.textContent ?? ""] as [string, string]),
        fold: element.querySelector(".search-row--apart")?.textContent ?? null
      }));
    };

    // Both controllers connect: the Portal's depends on GatewayClient.cs, and GatewayClient.cs on the Gateway's
    const controllers = await offered("PaymentsController");
    expect(controllers.rows).toEqual([
      ["Gateway/Controllers/PaymentsController.cs", "2 files"],
      ["Portal/Controllers/PaymentsController.cs", "2 files"]
    ]);
    expect(controllers.fold).toBeNull();
    // Contract search indexes both the interface file and the service implementing it, ranked nearest/exact first (2026-12-17).
    expect((await offered("IPaymentHub")).rows).toEqual([
      [DEPENDENCY, "4 files"],
      ["Hub/PaymentHub.cs", "6 files"]
    ]);

    // A directory offered by name says what its nearest file says: Contracts answers in three files
    await page.keyboard.press("Escape");
    await page.click("#search-destination");
    await page.keyboard.type("Contracts");
    await expect(results.locator('.search-row--directory:has(.search-row-name:text-is("Contracts")) .search-row-badge')).toHaveText("3 files");

    // The project file matches "Payment" by name but no path joins it to the pin (it is of the group Estate.sln and the
    // projects it names make, read since 2026-11-21), as with files matched by a symbol alone, the pin's own file among
    // them: folded under a count, and under the fold once opened, each marked
    const payment = await offered("Payment");
    expect(payment.rows.length).toBeGreaterThan(2);
    for (const [, words] of payment.rows) expect(words).toMatch(/^\d+ files$/u);
    expect(payment.rows.map(([file]) => file)).not.toContain("PaymentService/PaymentService.csproj");
    expect(payment.fold).toMatch(/^\d+ more files match, but no path connects them$/u);
    await expect(results.locator(".search-row.is-apart")).toHaveCount(0);
    await results.locator(".search-row--apart").click();
    const apart = results.locator(".search-row--file.is-apart");
    expect(await apart.count()).toBe(Number(payment.fold!.match(/^(\d+)/u)![1]));
    const apartRows = await apart.evaluateAll(rows => rows.map(row =>
      [row.querySelector(".search-row-context")!.textContent, row.querySelector(".search-row-badge")!.textContent]));
    expect(apartRows).toContainEqual(["PaymentService/PaymentService.csproj", "no path"]);
    expect(apartRows).toContainEqual([DEPENDENT, "no path"]);
    for (const [, words] of apartRows) expect(words).toBe("no path");

    // A file under the fold can still be asked, and the answer is the honest one
    await page.keyboard.press("Escape");
    await choose(page, "destination", "Portal.csproj", { file: "Portal/Portal.csproj" });
    await page.waitForSelector("#pathfind-status.error");
    await expect(page.locator("#pathfind-status")).toContainText("No path found either way");

    // A pin nothing connects to says so, and every match is under the fold. None of the estate's files stands alone
    // since its solution is read (Portal.csproj, which did, is named by Estate.sln), so the pin is the C# Rosetta
    // program's project file, which references no project and which no solution names.
    await page.goto("/samples/rosetta/csharp/?view=local&node=src%2FApp%2FMain.cs");
    await page.waitForSelector('#map-container .node-card[data-id="src/App/Main.cs"]');
    await choose(page, "subject", "Rosetta.csproj", { file: "Rosetta.csproj" });
    await expect(field).toHaveAttribute("placeholder", "Nothing connects to Rosetta.csproj");
    const alone = await offered("Processor");
    expect(alone.rows).toEqual([]);
    expect(alone.fold).toMatch(/^\d+ files match, but no path connects them$/u);
  });

  test("the subject field follows the newest pin, and a new subject chosen in the bar asks the path again from it", async ({ page }) => {
    await page.goto(pathLink(BASE, DEPENDENCY, DEPENDENT, { subject: DEPENDENT }));
    await page.locator("#view-map.has-path").waitFor();
    await expect(page.locator("#pathfind-status")).toHaveText("Path found: 4 files");
    await expect(page.locator("#search-subject")).toHaveValue("IPaymentHub.cs");
    await choose(page, "subject", "HubProxy", { file: "Gateway/Wcf/HubProxy.cs" });
    await page.waitForTimeout(800);
    await expect(page.locator("#pathfind-status")).toHaveText("Path found: 3 files");
    expect(await pathFiles(page)).toEqual(["Gateway/Wcf/HubProxy.cs", "Gateway/Controllers/PaymentsController.cs", DEPENDENT]);
    await expect(page.locator("#search-subject")).toHaveValue("HubProxy.cs");
    await expect(page.locator(".pin-tray-toggle")).toHaveText("2 pins");
    expect(linkOf(page).to).toEqual(DEPENDENT);
  });
});

test("pinning a path symbol opens branches, clears the old path status and keeps the clicked row in place", async ({ page }) => {
  await page.goto(pathLink(BASE, DEPENDENCY, DEPENDENT, { subject: DEPENDENT }));
  await page.locator("#view-map.has-path").waitFor();
  await page.waitForTimeout(800);
  const label = page.locator(".path-origin .symbol-row:not(.internals-row) .symbol-label-wrapper").first();
  // What is held still is the pin pressed, so that the same press can take it back, whatever width its card has in the new picture.
  const middle = async (pin: Locator) => { const box = (await pin.boundingBox())!; return { x: box.x + box.width / 2, y: box.y + box.height / 2 }; };
  await label.hover();
  const before = await middle(label.locator(".local-symbol-pin"));
  const symbol = await label.evaluate(element => element.parentElement!.dataset.symbol!);
  await label.locator(".local-symbol-pin").click();
  await expect(page.locator("#view-map")).not.toHaveClass(/has-path/);
  await expect(page.locator("#pathfind-status")).toBeHidden();
  await expect(page.locator(".branch-mode")).toBeVisible();
  await localMapSettled(page);
  const after = await middle(page.locator(`.node-card[data-id="${DEPENDENCY}"] .symbol-row[data-symbol="${symbol}"] .local-symbol-pin`));
  expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeLessThan(2);
  expect(linkOf(page).to, "leaving the path by the picture forgets the question").toBeNull();
  await expect(page.locator("#search-destination")).toHaveValue("");
  // The origin was pinned whole, so the click narrowed its pin to the symbol clicked (2026-10-15); the field shows it, the newest
  const snapshot = linkOf(page);
  const newest = snapshot.held.at(-1)!;
  expect(fileIn(newest)).toBe(DEPENDENCY);
  expect(rowIn(newest)).toBe(symbol);
  expect(snapshot.pins.filter(pin => fileIn(pin) === DEPENDENCY)).toEqual([rowAddress(DEPENDENCY, symbol)]);
  await expect(page.locator("#search-subject"), "the field follows the newest pin").toHaveValue(heldWords(newest, id => id.split("/").pop()));
});

test("Open on an already retained directory leaves the path, discloses its contents and keeps both ends of the path pinned", async ({ page }) => {
  await page.goto(pathLink(BASE, DEPENDENCY, DEPENDENT, { subject: DEPENDENT, held: ["Contracts/", DEPENDENCY] }));
  await expect(page.locator("#view-map")).toHaveClass(/has-path/);
  await localMapSettled(page);
  const before = linkOf(page);
  const directory = page.locator('.local-directory-label[data-directory="Contracts"]');
  const open = directory.locator(".local-directory-open");
  await expect(open).toBeVisible();
  await expect(page.locator('.node-card[data-id="Contracts/Contracts.csproj"]')).toHaveCount(0);
  await panIntoView(page, open);
  await open.click();
  await localMapSettled(page);
  await expect(page.locator("#view-map")).not.toHaveClass(/has-path/);
  await expect(page.locator("#pathfind-status")).toBeHidden();
  // The folder stands whole: the files nothing here touches are the lines of its list.
  const folder = page.locator('.thing-folder[data-directory="Contracts"]');
  await expect(page.locator('.thing-outline[data-directory="Contracts"] .local-directory-handle')).toHaveAttribute("aria-expanded", "true");
  await expect(folder.locator("[data-key='Contracts/Contracts.csproj']")).toBeVisible();
  expect(linkOf(page)).toMatchObject({
    subject: before.subject,
    pins: [...before.pins, DEPENDENT],
    openFolders: before.openFolders,
    to: null
  });
});
