import { test, expect, type Page } from "@playwright/test";

import { isDocumentArchetypeLike } from "../../packages/explorer/src/client/graph-helpers";
import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import { spatialGraphOf } from "../../packages/explorer/src/client/views/forceGraphData";
import { linkPulls } from "../../packages/explorer/src/client/views/forceGraphLayout";
import { spatialScope, startHops, startOf } from "../../packages/explorer/src/client/views/forceGraphScope";
import { explorerGraphOf } from "../../packages/explorer/src/shared/graph";
import type { StaticExplorerData } from "../../packages/explorer/src/shared/staticExplorerData";
import { expectActionsOf, observeGraph, renderedNodes } from "./force-graph-observation";
import { linkCode, linkOf } from "./link-state";
import { framesDuring, recordFrames, restsOn, sweepThrough } from "./pointer-frames";
import { setDisplay } from "./shell-nav";

const GRAPH = "packages/engine/src/live-docs/graph.ts";
const DOCUMENT = "packages/engine/src/live-docs/document.ts";

/**
 * These cases point at, press and focus a subject's neighbours as spheres of their own: one hop in Flow, which Group
 * Wrappers Off selects (with wrappers on, zero hops holds the neighbours in bubbles), merged into what the suite saves;
 * a link that carries its own layout settings overrides it.
 */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(({ key, version }) => {
    let saved: { version?: number; tuning?: { forceGraph?: Record<string, unknown> } } = { version };
    try { saved = JSON.parse(localStorage.getItem(key) ?? "") ?? saved; } catch { /* nothing saved yet */ }
    saved.version = version;
    saved.tuning = { ...saved.tuning, forceGraph: { ...saved.tuning?.forceGraph, groupWrappers: "off" } };
    localStorage.setItem(key, JSON.stringify(saved));
  }, { key: PERSISTED_UI_KEY, version: PERSISTED_UI_VERSION });
});

/**
 * The subject's name is shown, and the point it names stands within 8 px of the centre of the room the controls leave.
 * Both are read in one look: a name the page has hidden keeps the place it last stood at, so a place read after a look
 * that found it shown may be the place of a name gone since. Until 2026-11-20 they were read in turn, and after Centre on
 * the case took for the file's place the place where its hidden name had last stood, 14 to 46 px from where the file
 * rested, at the room's centre to a tenth of a pixel (AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/landing-reds/README.md).
 */
async function expectFocused(page: Page, id: string): Promise<void> {
  const label = page.locator(".force-graph-focus");
  await expect(label).toHaveAttribute("data-node-id", id);
  await expect(label).toBeVisible();
  await expect.poll(() => page.locator("#graph-svg").evaluate(element => {
    const marker = element.querySelector<HTMLElement>(".force-graph-focus")!;
    if (marker.hidden || !marker.checkVisibility()) return Infinity;
    const frame = element.getBoundingClientRect();
    const controls = [...document.querySelectorAll<HTMLElement>(".perspective-controls:not([hidden]), .history-scrubber:not([hidden])")]
      .map(control => control.getBoundingClientRect()).filter(box => box.width && box.top > frame.top && box.bottom <= frame.bottom + 1);
    const bottom = Math.min(frame.bottom, ...controls.map(box => box.top)) - frame.top;
    return Math.hypot(parseFloat(marker.style.left) - element.clientWidth / 2, parseFloat(marker.style.top) - bottom / 2);
  }), { message: `${id}'s name is shown within 8 px of the room's centre (Infinity while it is hidden)` }).toBeLessThan(8);
}

/**
 * What a press at each point would take hold of, asked of the page's own picker, which a press uses (`nodeAt` in
 * forceGraphRenderer.ts, offered to whoever observes the scene as `spatialPick`): the file or directory of the nearest
 * sphere the ray meets, or the seed of a wrapper's skin met before any sphere, a directory shell's included, or null,
 * the background. Each point is also checked to have the canvas itself under it, no name or control, since only a press
 * on the canvas reaches the picture. Until 2026-11-20 the case met the drawn spheres and skins with rays of its own,
 * written to agree with the picker (AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/landing-reds/README.md).
 */
async function pressedAt(page: Page, points: Array<{ x: number; y: number }>): Promise<Array<{ id: string | null; canvas: boolean }>> {
  return page.evaluate(points => {
    const { scene } = (window as unknown as { renderedGraph: { scene: { userData: { spatialPick(x: number, y: number): string | null } } } }).renderedGraph;
    const canvas = document.querySelector("#graph-svg canvas");
    return points.map(({ x, y }) => ({ id: scene.userData.spatialPick(x, y), canvas: document.elementFromPoint(x, y) === canvas }));
  }, points);
}

/**
 * A point on a file's rendered sphere where a press takes hold of that file ({@link pressedAt}): its centre when nothing
 * stands in front of it there, else a point part way out on its disc; null when nearer spheres or skins cover the whole
 * of it. Pathfind.ts came to cover graph.ts at the camera's centre once the graph gained its files (2026-10-15); the
 * translucent `packages/explorer` shell came to stand in front of it once the repository grew (2026-11-19), and a press
 * there takes that shell rather than graph.ts.
 */
async function hittablePoint(page: Page, id: string): Promise<{ x: number; y: number } | null> {
  const target = (await renderedNodes(page)).find(node => node.id === id)!;
  const directions = [[0, 0], ...Array.from({ length: 8 }, (_, i) => [Math.cos(i * Math.PI / 4), Math.sin(i * Math.PI / 4)])];
  const candidates = [0, 0.5, 0.75].flatMap(scale => directions.map(([dx, dy]) =>
    ({ x: target.x + dx * target.screenRadius * scale, y: target.y + dy * target.screenRadius * scale })));
  const pressed = await pressedAt(page, candidates);
  const index = pressed.findIndex(each => each.canvas && each.id === id);
  return index < 0 ? null : candidates[index];
}

/** How far a turn's drag goes, in pixels across and down. */
const TURN = { x: 90, y: 30 };

/** How far around each end of a turn's drag a press must still take hold of nothing, in pixels: a margin for a picture still moving. */
const BACKGROUND_MARGIN = 8;

/**
 * A point of the picture's background where a turn's drag may begin and end: at either end, and at every point 8 px
 * around it, a press takes hold of nothing ({@link pressedAt}), with the canvas itself under it. Once the map has built,
 * a press on a sphere or a skin grabs it and the drag carries it while the camera stays (`force-graph-building.spec.ts`).
 * Until 2026-11-19 the case pressed at a fixed point, the frame's centre and 200 px down and right, which the repository's
 * grown picture put inside the `packages/engine` shell; then until 2026-11-20 it asked only that no sphere's disc lie
 * within 8 px, and a directory shell is drawn as its skin alone, so the press could still land on a skin, grab its
 * shell, and leave the camera where it stood (`AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/landing-reds/README.md`).
 * The old fixed point is still tried first; the rest of the frame is searched in steps of a tenth. When no point of the
 * frame takes a press as a turn, the case says so rather than turn from a wrong one.
 */
async function backgroundPoint(page: Page): Promise<{ x: number; y: number }> {
  const box = (await page.locator("#graph-svg canvas").boundingBox())!;
  const candidates = [{ x: box.x + box.width / 2 + 200, y: box.y + box.height / 2 + 200 }];
  for (let row = 1; row < 10; row++) for (let column = 1; column < 10; column++) {
    candidates.push({ x: box.x + box.width * column / 10, y: box.y + box.height * row / 10 });
  }
  const around = ({ x, y }: { x: number; y: number }) => [{ x, y }, ...Array.from({ length: 8 }, (_, i) =>
    ({ x: x + BACKGROUND_MARGIN * Math.cos(i * Math.PI / 4), y: y + BACKGROUND_MARGIN * Math.sin(i * Math.PI / 4) }))];
  const probes = candidates.map(start => [...around(start), ...around({ x: start.x + TURN.x, y: start.y + TURN.y })]);
  const pressed = await pressedAt(page, probes.flat());
  const index = candidates.findIndex((_, i) => pressed.slice(i * 18, (i + 1) * 18).every(each => each.canvas && each.id === null));
  if (index < 0) throw new Error("no point of the frame takes a press as a turn of the camera: every candidate lies on a sphere, a skin or a control");
  return candidates[index];
}

/** The camera's line of sight, the third column of its world matrix. */
const bearing = (page: Page): Promise<number[]> => page.evaluate(() => {
  const elements = (window as unknown as { renderedGraph: { camera: { matrixWorld: { elements: number[] } } } }).renderedGraph.camera.matrixWorld.elements;
  return [elements[8], elements[9], elements[10]];
});

/**
 * Orbit the camera a little, as a person would, until the file's sphere shows past the nearer spheres that stand in front
 * of it. Since 2026-11-23 a skin no longer covers a sphere seen through it (`pickedAt`), so only a nearer sphere can.
 */
async function uncover(page: Page, id: string): Promise<{ x: number; y: number }> {
  // A sphere is pressed or hovered once the map has built: while it builds, a press is dropped and nothing hovers (2026-11-15).
  await expect(page.locator("#graph-svg")).not.toHaveAttribute("data-building", /.*/, { timeout: 30_000 });
  for (let turn = 0; turn < 8; turn++) {
    const point = await hittablePoint(page, id);
    if (point) return point;
    const { x, y } = await backgroundPoint(page);
    const before = await bearing(page);
    await page.mouse.move(x, y);
    await page.mouse.down({ button: "right" });
    await page.mouse.move(x + TURN.x, y + TURN.y, { steps: 12 });
    await page.mouse.up({ button: "right" });
    await page.waitForTimeout(600);
    const after = await bearing(page);
    const turned = Math.acos(Math.min(1, before[0] * after[0] + before[1] * after[1] + before[2] * after[2])) * 180 / Math.PI;
    expect(turned, `turn ${turn + 1} turned the camera rather than carrying a sphere`).toBeGreaterThan(5);
  }
  throw new Error(`${id} stayed covered by nearer spheres after eight turns of the camera`);
}

test("a focused URL centers its node, direct clicks pin it, and More opens its details", async ({ page }) => {
  await observeGraph(page);
  await page.goto(`/?view=local&mode=3d&node=${encodeURIComponent(GRAPH)}`);
  await expectFocused(page, GRAPH);
  // Hit the rendered sphere, not the HTML label, to verify the camera's target.
  const point = await uncover(page, GRAPH);
  await page.mouse.click(point.x, point.y);
  expect(linkOf(page).subject).toBe(GRAPH);
  expect(linkOf(page).pins).toEqual([GRAPH]);
  expect(linkOf(page).read).toBeNull();
  // Once any actions are offered, in the case's own time as the press of More waited before, they are held to be the
  // file's before More is pressed by its name: the landing of 2026-11-22 found a directory shell's offered here once,
  // and the case said only that graph.ts's More was not found in thirty seconds.
  const actions = page.locator(".force-graph-actions");
  await expect(actions).toBeVisible({ timeout: 0 });
  await expectActionsOf(page, GRAPH, point);
  await actions.getByRole("button", { name: "More actions for graph.ts", exact: true }).click();
  await page.getByRole("menuitem", { name: "Inspect graph.ts", exact: true }).click();
  await expect(page.locator("#detail-panel")).toContainText(GRAPH);
  await expect(page.locator("#detail-panel")).toHaveClass(/visible/);
  await page.locator("#detail-panel").getByRole("button", { name: "Centre on graph.ts", exact: true }).click();
  // Opening the Local Map respects the representation already chosen.
  await expectFocused(page, GRAPH);
  // The file's actions, holding focus since the reader gave it back to More, came along with it and stand beside it, not
  // over it: left behind by the camera's flight, they had covered it and hidden its name (2026-11-20).
  await expect(actions).toHaveAttribute("data-node-id", GRAPH);
  await expect(actions).toBeVisible();
  const beside = async (): Promise<{ across: number; apart: number; radius: number }> => {
    const box = (await actions.boundingBox())!, sphere = (await renderedNodes(page)).find(node => node.id === GRAPH)!;
    return { across: Math.abs(box.x + box.width / 2 - sphere.x), apart: Math.max(box.y - sphere.y, sphere.y - box.y - box.height), radius: sphere.screenRadius };
  };
  await expect.poll(async () => (await beside()).across, { message: "how far across the actions' middle stands from graph.ts's, in pixels" }).toBeLessThan(2);
  const { apart, radius } = await beside();
  expect(apart, "how far above or below graph.ts's centre its actions' nearer edge stands, in pixels: 8, or more for a larger sphere").toBeGreaterThan(7);
  expect(apart, `the same, within graph.ts's radius (${radius.toFixed(1)} px) and a little of it`).toBeLessThan(radius + 12);
  await expect(page.locator("#view-graph.active")).toBeVisible();
  await page.getByRole("button", { name: "2D", exact: true }).click();
  await expect(page.locator(`.node-card.local-focus[data-id="${GRAPH}"]`)).toBeVisible();
  await page.getByRole("button", { name: "3D", exact: true }).click();
  await expectFocused(page, GRAPH);
});

/**
 * The longest a press of 2D or 3D may hold the page's main thread on the focus case's picture for the switch's own work,
 * in milliseconds: its capture, its hold and its handing over. Measured on 2026-11-07 at 10 s and 15 s with the 2D map's
 * render included, and after the fix at 0.2 to 0.3 s each beside that render on a busy night (2026-11-08). A press of 2D
 * also pays the 2D map's own render of the picture, which any arrival in 2D pays (0.9 to 1.2 s on this machine) and which
 * the page measures as "live-docs:switch-render"; that render is the 2D map's cost, not the switch's, and is left out of
 * the bound.
 */
const PRESS_BOUND = 500;

/**
 * The longest the page may leave a timer waiting from the press's return until the transition's layer goes, in
 * milliseconds: the switch's later work (the cards' copies, made in slices of 16 ms, and the transition's frames) must
 * leave the page answering. The fixed bundle's longest wait was 0.19 to 0.32 s on this machine (2026-11-08), where the 3D
 * picture's software renderer draws a frame in a few hundred milliseconds; before the fix the copies alone held the page
 * for seconds in one task.
 */
const WAIT_BOUND = 1000;

/**
 * How long after its start the transition's first frame may come, in milliseconds: the cards begin to turn in its
 * first 0.3 s, and what comes before its first frame is never seen. Before the switch-cost fix the first frame came 4.6 s
 * late on the way to 2D, the page laying out its copy of every element of the 2D map; after it, 83 to 179 ms on this
 * machine (2026-11-08), where a frame of the 3D picture's software renderer takes a few hundred milliseconds.
 */
const FIRST_FRAME_BOUND = 400;

/** Note when the transition's layer is appended, its start to well under a millisecond, before the page's code runs. */
async function noteTransitionStart(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const append = Element.prototype.append;
    Element.prototype.append = function (this: Element, ...nodes: (Node | string)[]) {
      append.apply(this, nodes);
      if (this === document.body && nodes.some(node => node instanceof HTMLElement && node.classList.contains("perspective-transition") && node.dataset.graphFiles)) {
        (window as unknown as { transitionStarted: number }).transitionStarted = performance.now();
      }
    };
  });
}

/**
 * One press of 2D or 3D, timed in the page from the click until the press's own work is done (its handler and the
 * microtasks it queued, read at the next task), and the transition watched every frame until its layer goes: the
 * travelling names shown, what every card of the map is called on the way, and the folding cards drawn.
 */
async function timedPress(page: Page, label: "2D" | "3D") {
  return page.evaluate(label => new Promise<{ returned: number; render: number | null; longestWait: number; firstFrame: number | null; layer: boolean; names: string[]; titles: Record<string, string>; cards: number; folding: boolean }>(resolve => {
    const button = [...document.querySelectorAll<HTMLButtonElement>(".perspective-controls button")].find(each => each.textContent === label)!;
    const names = new Set<string>();
    const titles: Record<string, string> = {};
    let cards = 0, folding = false, seen = false, returned = 0, render: number | null = null, longestWait = 0, done = false, firstFrame: number | null = null;
    const finish = (): void => {
      if (done) return;
      done = true;
      resolve({ returned, render, longestWait, firstFrame, layer: seen, names: [...names], titles, cards, folding });
    };
    // A timer every 20 ms from the press's return: how late it runs is how long the page leaves input waiting.
    const beat = (expected: number): void => {
      if (done) return;
      longestWait = Math.max(longestWait, performance.now() - expected);
      const due = performance.now() + 20;
      setTimeout(() => beat(due), 20);
    };
    const watch = (): void => {
      const layer = document.querySelector<HTMLElement>(".perspective-transition[data-graph-files]");
      if (!layer) {
        if (seen) finish();
        else requestAnimationFrame(watch);
        return;
      }
      // The first frame after the layer's start, on the clock: how much of the transition went unseen.
      if (!seen) firstFrame = performance.now() - ((window as unknown as { transitionStarted?: number }).transitionStarted ?? NaN);
      seen = true;
      for (const name of layer.querySelectorAll<HTMLElement>(".perspective-file-name")) {
        titles[name.dataset.nodeId!] = name.textContent!;
        if (Number(name.style.opacity) > 0) names.add(name.dataset.nodeId!);
      }
      const drawn = [...layer.querySelectorAll<HTMLElement>(".perspective-card")];
      cards = Math.max(cards, drawn.length);
      folding ||= drawn.some(card => Number(card.style.opacity) > 0 && Number(card.style.opacity) < 1);
      requestAnimationFrame(watch);
    };
    const channel = new MessageChannel(), started = performance.now();
    channel.port1.onmessage = () => {
      returned = performance.now() - started;
      render = performance.getEntriesByName("live-docs:switch-render").filter(entry => entry.startTime >= started).at(-1)?.duration ?? null;
      requestAnimationFrame(watch);
      const due = performance.now() + 20;
      setTimeout(() => beat(due), 20);
      // A transition that never shows its layer is reported as such rather than by the test's timeout.
      setTimeout(finish, 60_000);
    };
    button.click();
    channel.port2.postMessage(null);
  }), label);
}

test("the 2D and 3D presses return at once, and the transition still folds the files' cards and the folders' and carries their names", async ({ page }) => {
  // The focus case's picture, where each press had blocked the page for ten and fifteen seconds (2026-11-07): the hold
  // copied the whole source surface, every computed property of every element, and the capture copied every card of
  // the 2D map, most of them outside the frame.
  test.setTimeout(120_000);
  await observeGraph(page);
  await noteTransitionStart(page);
  await page.goto(`/?view=local&mode=3d&node=${encodeURIComponent(GRAPH)}`);
  await expectFocused(page, GRAPH);
  const toMap = await timedPress(page, "2D");
  await expect(page.locator(`.node-card.local-focus[data-id="${GRAPH}"]`)).toBeVisible();
  // What stands on the map, by the name each is known by on the way: the held file, the files and the folders round it.
  const standing = await page.locator("#map-container").evaluate(map => Object.fromEntries(
    [...map.querySelectorAll<HTMLElement>(".node-card[data-id], .thing-folder[data-directory]")].map(card =>
      card.dataset.id ? [card.dataset.id, card.querySelector(".local-file-name")!.textContent!] : [`directory:${card.dataset.directory}`, card.querySelector(".thing-name")!.textContent!])));
  expect(Object.keys(standing).filter(id => id.startsWith("directory:")).length, "folders round the held file").toBeGreaterThan(1);
  const toGraph = await timedPress(page, "3D");
  await expectFocused(page, GRAPH);
  // The readings, for the switch-cost probe's record.
  console.log(`SWITCH-PRESSES ${JSON.stringify({ toMap: { ...toMap, names: toMap.names.length }, toGraph: { ...toGraph, names: toGraph.names.length } })}`);
  for (const [direction, press] of [["2D", toMap], ["3D", toGraph]] as const) {
    // A bundle that does not measure the destination's render is held to the bound whole.
    const own = press.returned - (direction === "2D" ? press.render ?? 0 : 0);
    expect(own, `the ${direction} press returned in ${Math.round(press.returned)} ms, the 2D map's render ${Math.round(press.render ?? 0)} ms`).toBeLessThan(PRESS_BOUND);
    expect(press.longestWait, `after the ${direction} press the page left input waiting ${Math.round(press.longestWait)} ms at most`).toBeLessThan(WAIT_BOUND);
    expect(press.layer, `the ${direction} transition showed its layer`).toBe(true);
    expect(press.firstFrame, `the ${direction} transition's first frame came ${Math.round(press.firstFrame ?? NaN)} ms after its start`).toBeLessThan(FIRST_FRAME_BOUND);
    expect(press.names, `the ${direction} transition carries the focus's name`).toContain(GRAPH);
    expect(press.titles, `the ${direction} transition takes every file and folder of the map with it, by its own name`).toMatchObject(standing);
    expect(press.cards, `the ${direction} transition draws the cards`).toBeGreaterThan(0);
    expect(press.folding, `the ${direction} transition folds the cards`).toBe(true);
  }
});

/** A view as the page holds it: shown, held for a change of perspective, inert, hidden from assistive technology, drawn. */
const VIEW_STATE = (id: string): { shown: boolean; held: boolean; inert: boolean; hidden: string | null; drawn: boolean } => {
  const view = document.getElementById(id)!;
  return { shown: view.classList.contains("active"), held: view.classList.contains("perspective-held"), inert: view.inert, hidden: view.getAttribute("aria-hidden"), drawn: getComputedStyle(view).contentVisibility !== "hidden" };
};
const PUT_AWAY = { shown: false, held: false, inert: true, hidden: "true", drawn: false };
const SHOWN = { shown: true, held: false, inert: false, hidden: "false", drawn: true };

test("a view leaving is not made inert while it is still drawn, and a view put away is not drawn and is inert", async ({ page }) => {
  // Making a drawn view inert has the browser work out the style of every element in it again: about 180 ms of the
  // press of 3D on this picture's 14,810 elements, paid at the next read of a box (measured 2026-11-22). A view not
  // drawn costs nothing to make inert, so the order is held here, for a held view and for one the top bar leaves.
  test.setTimeout(120_000);
  await page.goto(`/?view=local&mode=3d&node=${encodeURIComponent(GRAPH)}`);
  await expectFocused(page, GRAPH);
  expect(await page.evaluate(VIEW_STATE, "view-map"), "the 2D map, while 3D is shown").toEqual(PUT_AWAY);
  const held = await page.evaluate(() => {
    [...document.querySelectorAll<HTMLButtonElement>(".perspective-controls button")].find(each => each.textContent === "2D")!.click();
    const view = document.getElementById("view-graph")!;
    return { shown: view.classList.contains("active"), held: view.classList.contains("perspective-held"), inert: view.inert, hidden: view.getAttribute("aria-hidden"), drawn: getComputedStyle(view).contentVisibility !== "hidden", covered: !!document.querySelector(".perspective-hold-cover") };
  });
  expect(held, "the 3D picture, as the press of 2D returns").toEqual({ shown: false, held: true, inert: false, hidden: "true", drawn: true, covered: true });
  await expect(page.locator(`.node-card.local-focus[data-id="${GRAPH}"]`)).toBeVisible();
  await expect.poll(() => page.evaluate(VIEW_STATE, "view-graph"), { message: "the 3D picture, its hold let go", timeout: 30_000 }).toEqual(PUT_AWAY);
  expect(await page.evaluate(() => document.querySelector("#view-graph canvas")?.checkVisibility()), "the 3D picture's canvas is not drawn").toBe(false);
  expect(await page.evaluate(VIEW_STATE, "view-map"), "the 2D map, shown").toEqual(SHOWN);
  await expect(page.locator(".perspective-transition")).toHaveCount(0, { timeout: 30_000 });
  // Going out to the board puts the map away the same way: it fades, drawn and not inert, and is put away when the
  // fade is over. Focus that stood in the map goes to the top bar's control of the place shown, since a view fading is
  // not inert and would keep it. (The switch is made without a press on the crumb, as a link or the address makes one.)
  const fading = await page.evaluate(() => {
    const view = document.getElementById("view-map")!;
    view.querySelector<HTMLElement>(".node-card button:not([disabled])")!.focus();
    const stood = !!document.activeElement?.closest("#view-map");
    const crumb = [...document.querySelectorAll<HTMLButtonElement>("#frame-crumbs .frame-crumb")].find(each => (each.getAttribute("aria-label") ?? each.textContent) === "World Map")!;
    // Arm browser history just as a real pointer press does before invoking click synchronously to inspect the leaving frame.
    crumb.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    crumb.click();
    return { shown: view.classList.contains("active"), inert: view.inert, hidden: view.getAttribute("aria-hidden"), drawn: getComputedStyle(view).contentVisibility !== "hidden",
      focusStoodInTheMap: stood, focusNow: document.activeElement?.matches('#frame-crumbs [aria-current="location"], #knowledge-center-btn') ? "the top bar's control of the place shown" : document.activeElement?.closest(".view-container:not(.active)") ? "a view not shown" : document.activeElement === document.body ? "the page" : "elsewhere" };
  });
  expect(fading, "the 2D map, as the crumb's press returns").toEqual({ shown: false, inert: false, hidden: "true", drawn: true, focusStoodInTheMap: true, focusNow: "the top bar's control of the place shown" });
  await expect.poll(() => page.evaluate(VIEW_STATE, "view-map"), { message: "the 2D map, its fade over" }).toEqual(PUT_AWAY);
  expect(await page.evaluate(() => document.querySelector("#view-map .node-card")?.checkVisibility()), "the 2D map's cards are not drawn").toBe(false);
  await page.locator("#history-back").click();
  await expect.poll(() => page.evaluate(VIEW_STATE, "view-map"), { message: "the 2D map, shown again" }).toEqual(SHOWN);
  await expect(page.locator(`.node-card.local-focus[data-id="${GRAPH}"]`)).toBeVisible();
});

test("the keyboard's focus is never left in a view being put away nor lost to the page by a switch, and focus offered to a held view is given back", async ({ page }) => {
  // A held view is drawn and not inert (the case above), so the keyboard is kept from it by the page: every focus that
  // enters a view not shown is recorded here before the page answers it, and where focus stands once it has.
  test.setTimeout(120_000);
  await page.addInitScript(() => {
    const record = { offered: [] as string[], stood: [] as string[], keysWhileHeld: 0, trail: [] as string[] };
    (window as unknown as { focusRecord: typeof record }).focusRecord = record;
    const where = (element: Element | null): string => !element || element === document.body ? "the page" : element.closest(".view-container:not(.active)") ? "a view not shown" : element.closest(".view-container") ? "the view shown" : "a control outside the views";
    window.addEventListener("focusin", event => {
      if (event.target instanceof Element) record.trail.push(`${event.target.tagName.toLowerCase()}${event.target.id ? `#${event.target.id}` : ""} "${(event.target.getAttribute("aria-label") ?? event.target.textContent ?? "").trim().slice(0, 16)}" in ${event.target.closest(".view-container")?.id ?? "no view"}`);
      if (!(event.target instanceof Element) || !event.target.closest(".view-container:not(.active)")) return;
      record.offered.push(document.querySelector(".perspective-held") ? "while held" : "after the hold");
      setTimeout(() => record.stood.push(where(document.activeElement)), 0);
    }, true);
    window.addEventListener("keydown", event => { if (event.key === "Tab" && document.querySelector(".perspective-held")) record.keysWhileHeld++; }, true);
  });
  await page.goto(`/?view=local&node=${encodeURIComponent(GRAPH)}`);
  await expect(page.locator(`.node-card.local-focus[data-id="${GRAPH}"]`)).toBeVisible();
  const where = (): Promise<string> => page.evaluate(() => {
    const element = document.activeElement;
    return !element || element === document.body ? "the page" : element.closest(".view-container:not(.active)") ? "a view not shown" : element.closest(".perspective-controls") ? `the ${element.textContent} control` : element.closest(".view-container") ? "the view shown" : "a control outside the views";
  });
  // A real key begins each change. Left alone, the focus is lent while the control that began the change is disabled,
  // and that control takes it back when the change is done.
  for (const label of ["3D", "2D"] as const) {
    await page.locator(".perspective-controls button", { hasText: label }).focus();
    await page.keyboard.press("Enter");
    expect(await where(), `focus, as the change to ${label} begins`).not.toMatch(/the page|a view not shown/u);
    await expect.poll(where, { message: `focus, the change to ${label} done`, timeout: 30_000 }).toBe(`the ${label} control`);
  }
  // And a real Tab walks from the last control before the held map into it.
  await page.locator(".perspective-controls button", { hasText: "3D" }).focus();
  await page.keyboard.press("Enter");
  await page.evaluate(() => {
    const map = document.getElementById("view-map")!;
    const before = [...document.querySelectorAll<HTMLElement>(":is(button, input, select, a[href], [tabindex]):not([disabled], [tabindex='-1'])")]
      .filter(each => map.compareDocumentPosition(each) & Node.DOCUMENT_POSITION_PRECEDING && !each.contains(map) && !each.closest(".view-container:not(.active)"));
    for (const each of before.reverse()) {
      each.focus();
      if (document.activeElement === each) break;
    }
  });
  expect(await where(), "focus, placed before the held map").not.toMatch(/the page|a view not shown/u);
  for (let key = 0; key < 2; key++) await page.keyboard.press("Tab");
  await page.waitForTimeout(50);
  const record = await page.evaluate(() => (window as unknown as { focusRecord: { offered: string[]; stood: string[]; keysWhileHeld: number } }).focusRecord);
  expect(record.keysWhileHeld, "Tab was pressed while the 2D map was held").toBeGreaterThan(0);
  expect(record.offered, `focus was offered to the held map; focus went ${(record as unknown as { trail: string[] }).trail.join(" > ")}`).toContain("while held");
  expect(record.stood.filter(place => place === "a view not shown" || place === "the page"), "where focus stood after each offer").toEqual([]);
});

test("a window resized while the 3D picture is put away is the picture's size when it is shown again", async ({ page }) => {
  // A view put away is not drawn (2026-11-22), so nothing reports its room's size while it is away; the size is
  // reported when the view is drawn again, and the picture is drawn at it.
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(`/samples/estate/?view=local&mode=3d&node=${encodeURIComponent("PaymentService/PaymentService.cs")}`);
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 60_000 });
  const sizes = (): Promise<{ room: number[]; canvas: number[]; drawn: number[] }> => page.evaluate(() => {
    const room = document.getElementById("graph-svg")!, canvas = room.querySelector("canvas")!, box = canvas.getBoundingClientRect();
    return { room: [room.clientWidth, room.clientHeight], canvas: [Math.round(box.width), Math.round(box.height)], drawn: [Math.round(canvas.width / devicePixelRatio), Math.round(canvas.height / devicePixelRatio)] };
  });
  const first = await sizes();
  expect(first.canvas, "the canvas fills its room at first").toEqual(first.room);
  await page.getByRole("button", { name: "2D", exact: true }).click();
  await expect.poll(() => page.evaluate(VIEW_STATE, "view-graph"), { message: "the 3D picture is put away", timeout: 30_000 }).toEqual(PUT_AWAY);
  await page.setViewportSize({ width: 1000, height: 640 });
  await page.getByRole("button", { name: "3D", exact: true }).click();
  await expect.poll(async () => {
    const now = await sizes();
    return { roomIsNarrower: now.room[0]! < first.room[0]!, canvasIsTheRoom: now.canvas.join("×") === now.room.join("×"), drawnAtTheRoom: now.drawn.join("×") === now.room.join("×") };
  }, { message: "the room is narrower, and the canvas and what it draws are the room's size", timeout: 30_000 }).toEqual({ roomIsNarrower: true, canvasIsTheRoom: true, drawnAtTheRoom: true });
});

test("search moves focus smoothly, survives filtering, and resizes with its container", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto(`/?view=local&mode=3d&node=${encodeURIComponent(GRAPH)}`);
  await expectFocused(page, GRAPH);
  await page.keyboard.press("Control+k");
  await expect(page.locator("#search-subject")).toBeFocused();
  await page.keyboard.type("document.ts");
  await page.locator(`#search-subject-results .search-row--file:has(.search-row-context:text-is("${DOCUMENT}"))`).click();
  await expectFocused(page, DOCUMENT);
  await expect(page.locator(".pin-tray-toggle"), "a chosen file is pinned").toHaveText("1 pin");
  await setDisplay(page, "tests", false);
  await expectFocused(page, DOCUMENT);
  await page.setViewportSize({ width: 1100, height: 800 });
  await expectFocused(page, DOCUMENT);
  const container = (await page.locator("#graph-svg").boundingBox())!;
  const canvas = (await page.locator("#graph-svg canvas").boundingBox())!;
  expect(canvas.width).toBe(container.width);
  expect(canvas.height).toBe(container.height);
});

test("direct labels release independent pins, preserve required neighbors, and share the remaining set into 2D", async ({ page, browser }) => {
  test.setTimeout(60_000);
  await observeGraph(page);
  const file = "Portal/Services/GatewayClient.cs", solution = "Estate.sln";
  // With Group Wrappers Off (1 hop), the file's neighbours stand as spheres of their own.
  await page.goto(`/samples/estate/?s=${linkCode({ start: "room", settings: { forceGraph: { groupWrappers: "off" } }, held: [file, solution] })}`);
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 25_000 });
  const label = (id: string) => page.locator(`.force-graph-label[data-node-id="${id}"], .force-graph-focus[data-node-id="${id}"]`);
  await expect(label(solution)).toHaveAttribute("aria-pressed", "true");
  const reader = page.locator("#detail-panel");
  await label(solution).click();
  await expect(reader).toHaveClass(/\bvisible\b/, { timeout: 10_000 });
  expect(linkOf(page).pins).toEqual([file, solution]);
  await reader.getByRole("button", { name: "Unpin file", exact: true }).click();
  await reader.getByRole("button", { name: "Close details", exact: true }).click();
  expect(linkOf(page).pins).toEqual([file]);
  // The pointer's preview still owns the released label until it leaves; then the released seed is dimmed as the frontier.
  const away = await emptyPoint(page);
  await page.mouse.move(away.x, away.y);
  await expect.poll(async () => (await renderedNodes(page)).find(node => node.id === solution)?.opacity).toBeLessThan(0.5);
  const shared = await browser.newPage();
  try {
    await shared.goto(page.url());
    await shared.getByRole("button", { name: "2D", exact: true }).click();
    await expect(shared.locator(`.node-card[data-id="${file}"] .local-file-pin`)).toHaveAttribute("aria-pressed", "true");
    expect(linkOf(shared).pins).toEqual(linkOf(page).pins);
  } finally { await shared.close(); }
  // A needed neighbor stays visible after withdrawing its own pin; Enter on the active pinned label opens the reader, and explicit Unpin releases it.
  // A neighbour is named at rest only when its sphere draws large enough (2026-11-02), so it is hovered to be named.
  const neighbor = "Portal/Models/PaymentResultModel.cs";
  const neighbourSphere = (await renderedNodes(page)).find(node => node.id === neighbor)!;
  await page.mouse.move(neighbourSphere.x, neighbourSphere.y);
  await expect(label(neighbor)).toBeVisible();
  await label(neighbor).focus();
  await expect(label(neighbor)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(label(neighbor)).toHaveAttribute("aria-pressed", "true");
  await label(neighbor).press("Enter");
  await expect(reader).toHaveClass(/\bvisible\b/, { timeout: 10_000 });
  await expect(label(neighbor)).toHaveAttribute("aria-pressed", "true");
  await reader.getByRole("button", { name: "Unpin file", exact: true }).click();
  await expect(label(neighbor)).toHaveAttribute("aria-pressed", "false");
  expect(linkOf(page).pins).toEqual([file]);
  expect((await renderedNodes(page)).some(node => node.id === neighbor)).toBe(true);
});

test("a second directory click withdraws discovery without retaining its subtree", async ({ page }) => {
  test.setTimeout(60_000);
  await observeGraph(page);
  await page.goto(`/samples/estate/?s=${linkCode({ start: "room", room: "structure", settings: { forceGraph: { groupWrappers: "off" } } })}`);
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 25_000 });
  // A hub not asked about is named at rest only when it draws large enough (2026-11-02): hovering it names it.
  // If the 3D star places Contracts behind the scanned folder or its label pill along the initial +Z ray, orbit slightly to expose it.
  const label = page.locator('.force-graph-label[data-node-id="directory:Contracts"]');
  let hub = (await renderedNodes(page)).find(node => node.id === "directory:Contracts")!;
  await page.mouse.move(hub.x, hub.y);
  await page.waitForTimeout(250);
  if (await label.isHidden()) {
    const canvas = (await page.locator("#graph-svg canvas").boundingBox())!;
    const cx = canvas.x + canvas.width * 0.25, cy = canvas.y + canvas.height * 0.5;
    await page.mouse.move(cx, cy);
    await page.mouse.down({ button: "right" });
    await page.mouse.move(cx + 160, cy - 50, { steps: 12 });
    await page.mouse.up({ button: "right" });
    await page.waitForTimeout(300);
    hub = (await renderedNodes(page)).find(node => node.id === "directory:Contracts")!;
    await page.mouse.move(hub.x, hub.y);
  }
  await label.click();
  expect(linkOf(page).found).toEqual("Contracts/");
  expect(linkOf(page).openFolders.length).toBe(0);
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 25_000 });
  await label.click();
  expect(linkOf(page).found).toBeUndefined();
  expect(linkOf(page).read).toBeNull();
  expect(linkOf(page).openFolders.length).toBe(0);
  await expect(page.locator("#detail-panel")).not.toHaveClass(/visible/);
});

test("manual pan survives a 2D and 3D round trip without restarting the settled layout", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto(`/?view=local&mode=3d&node=${encodeURIComponent(GRAPH)}`);
  await expectFocused(page, GRAPH);
  // Compare a settled graph. The full repository took 31–33s in software-rendered
  // Chromium; this is setup for navigation assertions, not a frame-time benchmark.
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 60_000 });
  const canvas = (await page.locator("#graph-svg canvas").boundingBox())!;
  const position = (): Promise<{ x: number; y: number }> => page.locator(".force-graph-focus").evaluate(element => ({ x: parseFloat((element as HTMLElement).style.left), y: parseFloat((element as HTMLElement).style.top) }));
  const centered = await position();
  // File-pair aggregation changes placement. Pan the background: a press on
  // a sphere invokes the library's node drag and reheats the simulation.
  let x = 0, y = 0, background = false;
  for (const [fx, fy] of [[.7, .7], [.8, .8], [.3, .8], [.8, .3], [.2, .2]]) {
    x = canvas.x + canvas.width * fx; y = canvas.y + canvas.height * fy;
    await page.mouse.move(x, y);
    await page.waitForTimeout(120); // Native hover picking is throttled at 50 ms.
    if (await page.locator("#graph-svg").getAttribute("data-hovered-node") === "false") { background = true; break; }
  }
  expect(background, "the gesture begins on background, not a draggable sphere").toBe(true);
  await page.mouse.down();
  // Deliver a real left-drag pan over several rendered frames (Option A: left-drag pans).
  for (let step = 1; step <= 10; step++) {
    await page.mouse.move(x + step * 6, y - step * 2);
    await page.waitForTimeout(25);
  }
  await page.mouse.up();
  await expect(page.getByRole("menu", { name: "Item actions" }), "a camera pan is not a context request").toBeHidden();
  let previous = await position();
  let stillFrames = 0;
  await expect.poll(async () => {
    const next = await position();
    stillFrames = Math.hypot(next.x - previous.x, next.y - previous.y) < 0.1 ? stillFrames + 1 : 0;
    previous = next;
    return stillFrames;
  }, { intervals: [100], timeout: 5000 }).toBeGreaterThanOrEqual(3);
  const before = await position();
  expect(Math.hypot(before.x - centered.x, before.y - centered.y)).toBeGreaterThan(20);
  await page.getByRole("button", { name: "2D", exact: true }).click();
  await page.getByRole("button", { name: "3D", exact: true }).click();
  // The picture comes in where the card stood in 2D, then goes back to where the hand had put it. Two seconds after it
  // has arrived it is still there: until December 22, 2026 it went on to the middle, which a look at 800 ms had missed.
  const away = async (): Promise<number> => { const now = await position(); return Math.hypot(now.x - before.x, now.y - before.y); };
  await expect.poll(away, { timeout: 15_000 }).toBeLessThan(3);
  await page.waitForTimeout(2_000);
  expect(await away()).toBeLessThan(3);
});

test("reduced motion still focuses a requested file", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`/samples/estate/?view=local&mode=3d&node=${encodeURIComponent("PaymentService/PaymentService.cs")}`);
  await expectFocused(page, "PaymentService/PaymentService.cs");
});

test("keyboard More keeps its sphere's controls available until Escape restores focus", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await observeGraph(page);
  await page.goto("/samples/estate/?view=local&mode=3d&node=Portal%2FServices%2FGatewayClient.cs");
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 25_000 });
  const id = "Portal/Models/PaymentResultModel.cs";
  const point = await uncover(page, id);
  await page.mouse.move(point.x, point.y);
  const strip = page.locator(".force-graph-actions");
  const more = strip.getByRole("button", { name: "More actions for PaymentResultModel.cs", exact: true });
  await expect(more).toBeVisible();
  await strip.getByRole("button", { name: "Pin PaymentResultModel.cs", exact: true }).focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(more).toBeFocused();
  expect(await more.evaluate(element => element.matches(":focus-visible"))).toBe(true);
  await page.mouse.move(30, 50);
  const before = linkOf(page);
  await page.keyboard.press("Enter");
  const menu = page.getByRole("menu", { name: "Item actions" });
  await expect(menu).toBeVisible();
  // Let focusout and the hover-exit grace run: the old strip vanished only after the menu took focus.
  await page.waitForTimeout(250);
  await expect(strip).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(more).toBeVisible();
  await expect(more).toBeFocused();
  expect(linkOf(page)).toEqual(before);
});

test("mouse Unpin releases hover attention; real keyboard focus previews without retaining the file", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await observeGraph(page);
  const subject = "Portal/Services/GatewayClient.cs";
  const retained = "Portal/Models/PaymentResultModel.cs";
  await page.goto(`/samples/estate/?s=${linkCode({
    start: "cards",
    room: "flow",
    subject,
    held: [retained]
  })}`);
  await expect(page.locator(".local-placed")).toBeVisible();
  await page.getByRole("button", { name: "3D", exact: true }).click();
  await expect(page.locator(".perspective-transition")).toHaveCount(0);
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 25_000 });
  const initialIds = (await renderedNodes(page)).map(node => node.id).sort();
  const point = await uncover(page, retained);
  await page.mouse.move(point.x, point.y);
  const strip = page.locator(".force-graph-actions");
  await strip.getByRole("button", { name: "Unpin PaymentResultModel.cs", exact: true }).click();
  const primary = strip.getByRole("button", { name: "Pin PaymentResultModel.cs", exact: true });
  await expect(primary).toBeFocused();
  expect(await primary.evaluate(element => element.matches(":focus-visible"))).toBe(false);
  const empty = await emptyPoint(page);
  await page.mouse.move(empty.x, empty.y);
  const leastOpacity = async () => Math.min(...(await renderedNodes(page)).map(node => node.opacity));
  // No sphere is faded by the hover any more; the frontier's dimming (.3) is the picture's own (discovery, 2026-10-31).
  await expect.poll(leastOpacity, { message: "moving away after mouse Unpin restores every sphere without a second click" }).toBeGreaterThan(.25);
  // Unpinned, the file stays in the picture as the subject's neighbour, and what only its pin reached has left.
  const afterIds = (await renderedNodes(page)).map(node => node.id).sort();
  expect(afterIds).toContain(retained);
  expect(afterIds.length).toBeLessThanOrEqual(initialIds.length);
  expect(linkOf(page)).toMatchObject({ subject, read: null, pins: [] });
  await expect(primary).toBeVisible();
  await expect(primary).toBeFocused();
  const afterUnpin = linkOf(page);

  // Tab establishes a new deliberate keyboard preview even though the mouse preview has already ended.
  await page.keyboard.press("Tab");
  const centre = strip.getByRole("button", { name: "Centre on PaymentResultModel.cs", exact: true });
  await expect(centre).toBeFocused();
  expect(await centre.evaluate(element => element.matches(":focus-visible"))).toBe(true);
  await expect.poll(async () => (await renderedNodes(page)).filter(node => node.opacity > .7).length).toBeLessThan(initialIds.length);
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  expect(await strip.evaluate(element => element.contains(document.activeElement))).toBe(false);
  // The new spatial names are also keyboard preview targets. Leave the map's names and controls deliberately.
  await page.getByRole("button", { name: "Fit current scope", exact: true }).focus();
  await expect.poll(leastOpacity).toBeGreaterThan(.25);
  expect(linkOf(page)).toEqual(afterUnpin);
});

test("dragging a sphere cancels a held action and the release does not inspect or pin it", async ({ page }) => {
  test.setTimeout(45_000);
  await page.setViewportSize({ width: 1600, height: 1000 });
  await observeGraph(page);
  await page.goto("/samples/estate/?view=local&mode=3d&node=Portal%2FServices%2FGatewayClient.cs");
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 25_000 });
  const id = "Portal/Models/PaymentResultModel.cs";
  const point = await uncover(page, id);
  const before = linkOf(page);
  const beforeWorld = (await renderedNodes(page)).find(node => node.id === id)!.world;
  await page.mouse.move(point.x, point.y);
  await page.mouse.down();
  await page.mouse.move(point.x + 80, point.y + 45, { steps: 12 });
  // Wait past the stationary hold threshold while still dragging.
  await page.waitForTimeout(650);
  const afterWorld = (await renderedNodes(page)).find(node => node.id === id)!.world;
  expect(Math.hypot(afterWorld.x - beforeWorld.x, afterWorld.y - beforeWorld.y, afterWorld.z - beforeWorld.z)).toBeGreaterThan(1);
  await expect(page.getByRole("menu", { name: "Item actions" })).toBeHidden();
  await page.mouse.up();
  await expect(page.locator("#detail-panel")).not.toHaveClass(/visible/);
  await expect(page.getByRole("menu", { name: "Item actions" })).toBeHidden();
  expect(linkOf(page)).toEqual(before);
});

test("a stationary pointer rechecks its sphere when wheel movement changes the camera", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await observeGraph(page);
  await page.goto("/samples/estate/?view=local&mode=3d&node=Portal%2FServices%2FGatewayClient.cs");
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 25_000 });
  const id = "Portal/Models/PaymentResultModel.cs";
  const point = await uncover(page, id);
  await page.mouse.move(point.x, point.y);
  const strip = page.locator(".force-graph-actions");
  await expect(strip).toHaveAttribute("data-node-id", id);
  const world = (await renderedNodes(page)).find(node => node.id === id)!.world;
  await page.mouse.wheel(0, 1200);
  await expect.poll(async () => {
    const node = (await renderedNodes(page)).find(node => node.id === id)!;
    return Math.hypot(node.x - point.x, node.y - point.y) - node.screenRadius;
  }, { message: "the camera carries the sphere clear of the unmoved pointer" }).toBeGreaterThan(2);
  await expect.poll(async () => await strip.isVisible() ? strip.getAttribute("data-node-id") : null).not.toBe(id);
  expect((await renderedNodes(page)).find(node => node.id === id)!.world).toEqual(world);
});

// The owner (2026-11-19): not "an application which is shooting random text at me every which way as I scroll my mouse
// across the screen (which it most certainly does in the 3D local map)". A moving pointer shows at once only that a
// sphere can be pressed; its actions, its name and the fading of the rest wait until the pointer rests on it.
test("a pointer crossing spheres shows only that they can be pressed; a rest shows the actions and the fade, and leaving takes them at once", async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1600, height: 1000 });
  await observeGraph(page);
  await page.goto("/samples/estate/?view=local&mode=3d&node=Portal%2FServices%2FGatewayClient.cs");
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 25_000 });
  const id = "Portal/Models/PaymentResultModel.cs";
  const point = await uncover(page, id);
  const empty = await emptyPoint(page);
  await recordFrames(page);
  const strip = page.locator(".force-graph-actions");
  const beyond = { x: point.x + (point.x - empty.x) * 0.5, y: point.y + (point.y - empty.y) * 0.5 };
  const sweep = await framesDuring(page, () => sweepThrough(page, [empty, point, beyond, empty]));
  expect(sweep.filter(frame => frame.pressable).length, "the sweep crossed a sphere, which said at once that it can be pressed").toBeGreaterThan(0);
  expect(sweep.filter(frame => frame.actions), "frames showing a sphere's actions during the sweep").toEqual([]);
  expect(sweep.filter(frame => frame.wire), "frames showing a wire's words during the sweep").toEqual([]);
  expect(sweep.filter(frame => frame.leastOpacity !== null && frame.leastOpacity < .25), "frames with the rest faded during the sweep").toEqual([]);
  // A rest: the sign at once, the actions and the fade after the dwell and not before.
  const rest = await framesDuring(page, async () => {
    await page.mouse.move(point.x, point.y);
    await expect(strip).toHaveAttribute("data-node-id", id);
    await expect.poll(async () => Math.min(...(await renderedNodes(page)).map(node => node.opacity))).toBeLessThan(.25);
  });
  const shown = rest.find(frame => frame.actions)!;
  // In order, not by the clock: a frame showed the pointing hand without the actions before the actions came.
  expect(rest.filter(frame => frame.t < shown.t && frame.pressable && !frame.actions).length, "the sign came before the words").toBeGreaterThan(0);
  expect(rest.slice(0, 4).some(frame => frame.pressable), "the sign that it can be pressed shows at once").toBe(true);
  expect(rest.filter(frame => frame.t < shown.t && frame.leastOpacity !== null && frame.leastOpacity < .25), "no fade before the rest").toEqual([]);
  // Moving off takes them at once.
  const off = await framesDuring(page, () => page.mouse.move(empty.x, empty.y));
  expect(off.at(-1)!.actions).toBe(false);
  expect(off.at(-1)!.leastOpacity!).toBeGreaterThan(.25);
  // A person heading for the actions reaches them: rested on the sphere, the pointer crosses the gap to Pin.
  await page.mouse.move(point.x, point.y);
  await expect(strip).toHaveAttribute("data-node-id", id);
  const pin = strip.getByRole("button", { name: "Pin PaymentResultModel.cs", exact: true });
  const target = (await pin.boundingBox())!;
  await sweepThrough(page, [point, { x: target.x + target.width / 2, y: target.y + target.height / 2 }], 6);
  await expect(strip).toHaveAttribute("data-node-id", id);
  await pin.click();
  expect(linkOf(page).pins).toContainEqual(id);
  // The keyboard is deliberate and waits for nothing: the subject's name, given focus from the keyboard, offers its
  // actions on the frame that follows.
  await page.mouse.move(empty.x, empty.y);
  await page.keyboard.press("Shift");
  const keyed = await framesDuring(page, () => page.locator(".force-graph-focus").focus());
  expect(keyed.at(-1)!.actionsFor).toBe("Portal/Services/GatewayClient.cs");
});

test.describe("touch pointer lifetime", () => {
  test.use({ hasTouch: true, viewport: { width: 1600, height: 1000 } });

  test("lifting a finger clears pointer attention while its explicit pin remains", async ({ page }) => {
    await observeGraph(page);
    await page.goto("/samples/estate/?view=local&mode=3d&node=Portal%2FServices%2FGatewayClient.cs");
    await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 25_000 });
    const id = "Portal/Models/PaymentResultModel.cs";
    const point = await uncover(page, id);
    const input = await page.context().newCDPSession(page);
    await input.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
    await expect(page.locator(".force-graph-actions")).toHaveAttribute("data-node-id", id);
    await expect(page.locator("#graph-svg")).toHaveAttribute("data-hovered-node", "true");
    await input.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect(page.locator("#detail-panel")).not.toHaveClass(/visible/);
    await expect(page.locator("#graph-svg")).toHaveAttribute("data-hovered-node", "false");
    await expect.poll(async () => Math.min(...(await renderedNodes(page)).map(node => node.opacity))).toBeGreaterThan(.25);
    expect(linkOf(page).read).toBeNull();
    expect(linkOf(page).pins).toEqual([id]);
    await input.detach();
  });
});

test("hover peeks outside the retained scope, leaving restores it, and clearing pins releases dimming", async ({ page }) => {
  // Two settles of the software renderer, the start's some forty seconds (discovery, 2026-10-31), and the hover search between.
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1600, height: 1000 });
  await observeGraph(page);
  const subject = "tests/integration/programs/typescript/rosetta/src/helpers.ts";
  // This exact bare-sphere scope oracle excludes directory shells.
  await page.goto(`/?s=${linkCode({ subject, held: [subject], room: "flow", display: { docs: false }, settings: { forceGraph: { groupWrappers: "off" } } })}`);
  // Compressed links carry their own representation; use the public control.
  if (await page.getByRole("button", { name: "3D", exact: true }).getAttribute("aria-pressed") !== "true") {
    await page.getByRole("button", { name: "3D", exact: true }).click();
  }
  await expect(page.locator(".perspective-transition")).toHaveCount(0);
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 60_000 });
  await page.mouse.move(30, 50);
  const frame = (await page.locator("#graph-svg canvas").boundingBox())!;
  const initialNodes = await renderedNodes(page);
  // The frontier's spheres, dimmed to .3 (discovery, 2026-10-31): a hover brings one to full and leaving dims it again.
  const candidates = initialNodes.filter(node => node.opacity < .35 && node.depth > -1 && node.depth < 1
    && node.x > frame.x + 50 && node.x < frame.x + frame.width - 70 && node.y > frame.y + 50 && node.y < frame.y + frame.height - 100)
    .sort((a, b) => a.distance - b.distance);
  expect(candidates.length).toBeGreaterThan(0);
  let found: typeof candidates[number] | undefined;
  for (const node of candidates.slice(0, 20)) {
    await page.mouse.move(node.x, node.y);
    await page.waitForTimeout(120); // Native picking is throttled at 50 ms.
    if (await restsOn(page, node.id)) { found = node; break; }
  }
  expect(found, "a visible distant sphere is hoverable").toBeDefined();
  const opacity = async () => (await renderedNodes(page)).find(node => node.id === found!.id)!.opacity;
  await expect.poll(opacity).toBeGreaterThan(.7);
  await page.mouse.move(30, 50);
  await expect.poll(opacity).toBeLessThan(.35);
  // Re-enter the very same sphere, at a point where it is hittable now (a nearer sphere can cover its centre in the
  // smaller picture of 2026-10-31): the library can retain its old hover cache across a viewport exit and emit no
  // second onNodeHover callback.
  const again = await uncover(page, found!.id);
  await page.mouse.move(again.x, again.y);
  await expect.poll(opacity).toBeGreaterThan(.7);
  // Keyboard focus holds the hover's attention while the pointer moves onto empty canvas. Leaving those controls
  // must release it even after the earlier hover-exit timer already returned because focus was still inside.
  const actions = page.locator(".force-graph-actions");
  await expect(actions).toHaveAttribute("data-node-id", found!.id);
  await expect(actions.getByRole("button", { name: `Pin ${found!.name}`, exact: true })).toBeVisible();
  await actions.getByRole("button", { name: `Pin ${found!.name}`, exact: true }).focus();
  await page.keyboard.press("Tab");
  const keyboardTarget = actions.getByRole("button", { name: `Centre on ${found!.name}`, exact: true });
  await expect(keyboardTarget).toBeFocused();
  expect(await keyboardTarget.evaluate(element => element.matches(":focus-visible"))).toBe(true);
  const empty = await emptyPoint(page);
  await page.mouse.move(empty.x, empty.y);
  await page.waitForTimeout(250);
  await expect.poll(opacity).toBeGreaterThan(.7);
  // A pointer can temporarily peek elsewhere while the keyboard target stays in the strip. Leaving that sphere
  // must restore the actual keyboard target, not keep whichever sphere the pointer last happened to cross.
  const otherCandidates = (await renderedNodes(page)).filter(node => node.opacity < .35 && node.depth > -1 && node.depth < 1
    && node.x > frame.x + 50 && node.x < frame.x + frame.width - 70 && node.y > frame.y + 50 && node.y < frame.y + frame.height - 100)
    .sort((a, b) => a.distance - b.distance);
  let peeked = false;
  for (const node of otherCandidates.slice(0, 20)) {
    await page.mouse.move(node.x, node.y);
    await page.waitForTimeout(120);
    // The peek comes once the pointer rests on the sphere (2026-11-19): wait for it where the pointing hand says one is under it.
    if (await page.locator("#graph-svg").getAttribute("data-hovered-node") === "true"
      && await expect.poll(async () => (await renderedNodes(page)).find(candidate => candidate.id === node.id)!.opacity, { timeout: 2_000 })
        .toBeGreaterThan(.7).then(() => true, () => false)) { peeked = true; break; }
  }
  expect(peeked, "another unrelated sphere can be temporarily peeked").toBe(true);
  await expect.poll(opacity).toBeLessThan(.35);
  await keyboardTarget.hover();
  await expect.poll(opacity, { message: "returning over the named controls restores their own preview" }).toBeGreaterThan(.7);
  await page.mouse.move(empty.x, empty.y);
  await expect.poll(opacity).toBeGreaterThan(.7);
  await page.mouse.move(30, 50);
  await expect.poll(opacity, { message: "leaving the viewport preserves the deliberate keyboard target too" }).toBeGreaterThan(.7);
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await page.getByRole("button", { name: "Fit current scope", exact: true }).focus();
  await expect.poll(opacity).toBeLessThan(.35);
  await page.mouse.move(30, 50);
  await expect.poll(opacity).toBeLessThan(.35);
  await page.getByRole("button", { name: "Show pins", exact: true }).click();
  await page.getByRole("button", { name: "Clear all pins" }).click();
  // Clearing the pins releases the subject too, so nothing is asked about and the picture is the layout's start, with
  // nothing faded by attention and the frontier's own dimming (discovery, 2026-10-31).
  await expect.poll(async () => Math.min(...(await renderedNodes(page)).map(node => node.opacity))).toBeGreaterThan(.25);
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 60_000 });
  expect(linkOf(page)).toMatchObject({ pins: [] });
  const graph = explorerGraphOf((await (await page.request.get("/explorer-data.json")).json() as StaticExplorerData).graph);
  // The link sets showDocs: false with all other file kinds on: every non-document file is in the picture.
  const data = spatialGraphOf(graph, node => !isDocumentArchetypeLike(node.archetype), [], "flow");
  const pulls = (link: { kind?: string }): boolean => linkPulls(link, "flow");
  // The start shows what a start shows: in Flow the archipelago of seeds, nothing grown (2026-11-02).
  const start = spatialScope(data.nodes, data.links, startOf(data.nodes, data.links, "flow", pulls), startHops("flow"), pulls);
  expect((await renderedNodes(page)).map(node => node.id).sort()).toEqual([...start.hops.keys()].sort());
});

/**
 * A point of the canvas with no sphere under it. A middle-button press on a sphere is a node drag to the library's
 * drag controls, which suspend the navigation controls for the drag, so the zoom this test measures never starts; the
 * picture changes as the repository grows, so the point is found from the rendered scene rather than fixed. The
 * The application-owned sphere pick must report no target, and the DOM hit must be
 * the canvas rather than a control standing over it. Distances and sphere radii are both in screen pixels.
 */
async function emptyPoint(page: Page): Promise<{ x: number; y: number }> {
  const box = (await page.locator("#graph-svg canvas").boundingBox())!;
  const nodes = await renderedNodes(page);
  for (const [fx, fy] of [[.8, .8], [.2, .8], [.8, .2], [.2, .2], [.9, .5], [.5, .9], [.1, .5], [.5, .1], [.7, .9], [.3, .9]]) {
    const x = box.x + box.width * fx, y = box.y + box.height * fy;
    const clear = nodes.every(node => node.depth < -1 || node.depth > 1 || Math.hypot(node.x - x, node.y - y) > node.screenRadius + 12);
    if (!clear) continue;
    const onCanvas = await page.evaluate(({ x, y }) =>
      document.elementFromPoint(x, y) === document.querySelector("#graph-svg canvas"), { x, y });
    if (!onCanvas) continue;
    await page.mouse.move(x, y);
    await page.waitForTimeout(120); // Native picking is throttled at 50 ms.
    if (await page.locator("#graph-svg").getAttribute("data-hovered-node") === "false") return { x, y };
  }
  throw new Error("no empty point of the canvas was found among the candidates");
}

test("wheel approaches the focused sphere and does not jump outward after a closer middle-button zoom", async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1600, height: 1000 });
  await observeGraph(page);
  const subject = "tests/integration/programs/typescript/rosetta/src/helpers.ts";
  await page.goto(`/?view=local&mode=3d&node=${subject}`);
  await expectFocused(page, subject);
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 60_000 });
  const distance = async () => (await renderedNodes(page)).find(node => node.id === subject)!.distance;
  const initial = await distance();
  const { x, y } = await emptyPoint(page);
  await page.mouse.move(x, y);
  await page.mouse.wheel(0, -120);
  await expect.poll(distance).toBeLessThan(initial - 5);
  await page.waitForTimeout(300);
  const inward = await distance();
  await page.mouse.wheel(0, 120);
  await expect.poll(distance).toBeGreaterThan(inward + 5);
  await page.waitForTimeout(300);
  // Reach the wheel's near limit through real middle-button zoom. The retired wrapper left trackball controls at
  // their initial 300×150 canvas size, so one fixed drag was much stronger than at the actual resized viewport.
  // Bound the setup: a broken gesture must fail to reach the same limit, not silently skip this regression.
  let close = await distance();
  for (let attempt = 0; attempt < 4 && close >= 65; attempt++) {
    const start = await emptyPoint(page);
    await page.mouse.down({ button: "middle" });
    for (let i = 1; i <= 12; i++) { await page.mouse.move(start.x, start.y - i * 8); await page.waitForTimeout(25); }
    await page.mouse.up({ button: "middle" });
    await page.waitForTimeout(1000);
    close = await distance();
  }
  expect(close).toBeLessThan(65);
  await page.mouse.wheel(0, -100);
  await page.waitForTimeout(500);
  expect(await distance()).toBeLessThanOrEqual(close + .01);
  const beforeOutward = await distance();
  await page.mouse.wheel(0, 100);
  await expect.poll(distance).toBeGreaterThan(beforeOutward + .01);
});
