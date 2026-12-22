import { expect, test, type Page } from "@playwright/test";

import { isDocumentArchetypeLike } from "../../packages/explorer/src/client/graph-helpers";
import { getDefaultTuning, PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import type { GroupWrappers } from "../../packages/explorer/src/client/types";
import { directoryNodeId, spatialGraphOf } from "../../packages/explorer/src/client/views/forceGraphData";
import { linkPulls } from "../../packages/explorer/src/client/views/forceGraphLayout";
import { spatialScope } from "../../packages/explorer/src/client/views/forceGraphScope";
import { allocatePictureUnits, bodyShape, DRAWN_FILES, MIN_NESTED_LEVEL_SCALE, structureCells } from "../../packages/explorer/src/client/views/forceGraphShells";
import { observeGraph, renderedNodes } from "./force-graph-observation";
import { linkCode, linkOf } from "./link-state";
import { openTuning } from "./shell-nav";
import { loadGraph } from "./still-picture";

/**
 * The bag of cells in the Structure layout (2026-11-07; the owner, "can we also get the bag-of-cells look for the
 * "structure" part too?", [Turn 8 of the November 6 record](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-06/2026-11-06.1.record.md#turn-8)):
 * with Group Wrappers on, every directory hub the picture shows none of whose children it shows is drawn as the bubble
 * of what stands under it; a click on one opens its directory, the opened set the 2D and the address share, and its hub
 * stands with its files and its subdirectories' bubbles where the skin showed them; Close wraps it again; Off draws the
 * hubs as before. The bubbles expected are computed from the bundle by the pure functions the page runs; the bubbles
 * drawn are read from the page's own buffers.
 */
test.use({ viewport: { width: 1280, height: 800 } });

const ESTATE = "/samples/estate/";
const entry = (base = "/"): string => `${base}?s=${linkCode({ start: "room", room: "structure", display: { assets: false, docs: false } })}`;

/** Choose the wrappers and the hops before the page starts, as saved Tuning choices, keeping the suite's still Local Map search and its arrival at reading size (still-picture.ts, AT_READING_SIZE, written out here because the page runs this). */
async function choose(page: Page, look: GroupWrappers, hops: number): Promise<void> {
  await page.addInitScript(([key, version, wrappers, hopsShown]) => {
    localStorage.setItem(key, JSON.stringify({ version, tuning: { localMap: { searchStarts: 0, arrival: "reading" }, forceGraph: { groupWrappers: wrappers, hops: hopsShown } } }));
  }, [PERSISTED_UI_KEY, PERSISTED_UI_VERSION, look, hops] as const);
}

/** The bubbles of the Structure picture with nothing pinned and these directories opened, by the page's own pure functions. */
async function expectedCells(page: Page, hops: number, opened: readonly string[] = [], base = "/"): Promise<ReturnType<typeof structureCells> & { shown: Set<string>; hops: ReadonlyMap<string, number>; nodes: ReturnType<typeof spatialGraphOf>["nodes"] }> {
  const graph = await loadGraph(page, base);
  const tree = spatialGraphOf(graph, node => (node.archetype || "").toLowerCase() !== "asset" && !isDocumentArchetypeLike(node.archetype), [], "structure");
  const scope = spatialScope(tree.nodes, tree.links, new Set([directoryNodeId(""), ...opened.map(directoryNodeId)]), hops, link => linkPulls(link, "structure"));
  const shown = new Set(scope.hops.keys());
  return { ...structureCells(tree.nodes, tree.links, shown), shown, hops: scope.hops, nodes: tree.nodes };
}

/** What the page draws: the bubbles (nodes drawn as bodies) with the files each holds, the wrapped seeds, and every node. */
async function drawn(page: Page): Promise<{ bubbles: Record<string, number>; wrapped: string[]; nodes: Map<string, { x: number; y: number; z: number; shellBody?: number }> }> {
  const found = await page.evaluate(() => {
    const result = { bubbles: {} as Record<string, number>, wrapped: [] as string[], nodes: [] as Array<{ id: string; x: number; y: number; z: number; shellBody?: number }> };
    // Before the first picture there is no scene yet: nothing is drawn.
    (window as unknown as { renderedGraph?: { scene: { traverse(visit: (object: { name: string; userData: Record<string, unknown> }) => void): void } } }).renderedGraph?.scene.traverse(object => {
      const batch = object.userData.spatialBatch as { kind: string; entries: Array<{ data: { id: string; x: number; y: number; z: number; shellFiles?: number; shellBody?: number } }> } | undefined;
      if (batch?.kind === "nodes") for (const { data } of batch.entries) {
        result.nodes.push({ id: data.id, x: data.x, y: data.y, z: data.z, shellBody: data.shellBody });
        if (data.shellFiles !== undefined) result.bubbles[data.id] = data.shellFiles;
      }
      if (object.name === "Spatial wrappers") result.wrapped = (object.userData.spatialWrappers as { seeds: string[] }).seeds;
    });
    return result;
  });
  return { bubbles: found.bubbles, wrapped: [...found.wrapped].sort(), nodes: new Map(found.nodes.map(node => [node.id, node])) };
}

/** What each skin shows within it, at its own level, as the page draws it. */
async function shownUnits(page: Page, seed: string): Promise<Array<{ id: string; kind: string; x: number; y: number; z: number; radius: number; depth?: number }>> {
  return page.evaluate(wanted => {
    const found: Array<{ seed: string; id: string; kind: string; x: number; y: number; z: number; radius: number; depth?: number }> = [];
    (window as unknown as { renderedGraph: { scene: { traverse(visit: (object: { name: string; visible: boolean; userData: Record<string, unknown> }) => void): void } } }).renderedGraph.scene.traverse(object => {
      if ((object.name === "Spatial shell files" || object.name === "Spatial shell balloons") && object.visible) found.push(...object.userData.spatialUnits as typeof found);
    });
    return found.filter(unit => unit.seed === wanted && (unit.depth ?? 0) === 0);
  }, seed);
}

/** The veil a skin draws in place of what it holds, as the page draws it: one veiled bubble, or none. */
async function veilsOf(page: Page, seed: string): Promise<Array<{ id: string; veiled: boolean }>> {
  return page.evaluate(wanted => {
    const found: Array<{ seed: string; id: string; veiled: boolean; depth?: number }> = [];
    (window as unknown as { renderedGraph: { scene: { traverse(visit: (object: { name: string; visible: boolean; userData: Record<string, unknown> }) => void): void } } }).renderedGraph.scene.traverse(object => {
      if (object.name === "Spatial shell balloons" && object.visible) found.push(...object.userData.spatialUnits as typeof found);
    });
    return found.filter(unit => unit.seed === wanted && unit.depth === -1).map(({ id, veiled }) => ({ id, veiled }));
  }, seed);
}

const bubblesOf = (cells: ReturnType<typeof structureCells>): Record<string, number> => Object.fromEntries(cells.cells.map(cell => [cell.id, cell.files.length]));
const settled = (page: Page): Promise<void> => expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 120_000 });

test("the Structure start with Skin is the root's files and one bubble per top-level directory, each its true count, not dimmed and with no ring", async ({ page }) => {
  test.setTimeout(180_000);
  await observeGraph(page);
  await choose(page, "skin", 1);
  await page.goto(entry());
  const expected = await expectedCells(page, 1);
  // This repository's top level: packages, tests, scripts and the dot directories, every one but a lone file's a bubble.
  expect(expected.cells.length, "the top level has several directories of many files").toBeGreaterThan(3);
  // Read as soon as the bubbles stand and their skins are built; the picture itself takes minutes to rest here.
  await expect.poll(async () => (await drawn(page)).bubbles, { timeout: 120_000 }).toEqual(bubblesOf(expected));
  await expect.poll(async () => (await drawn(page)).wrapped, { timeout: 60_000 }).toEqual(expected.cells.map(cell => cell.id).sort());
  const nodes = await renderedNodes(page);
  // A top-level directory of one file is that file, in its hub's place; the root's own files stand as spheres.
  for (const { hub, file } of expected.lone) {
    expect(nodes.some(node => node.id === hub), `${hub} is no bubble of one cell`).toBe(false);
    expect(nodes.some(node => node.id === file), `${file} stands in its hub's place`).toBe(true);
  }
  // The picture draws at most DRAWN_FILES (4,096) files within all its skins via outside-in fair budget allocation
  // (`allocatePictureUnits`, 2026-12-06): each top-level bubble here holds fewer and their sum stays under 4,096, so
  // every top-level directory (including `tests`) opens cleanly with zero veiled bubbles.
  const tuning = getDefaultTuning().forceGraph;
  const byId = new Map(expected.nodes.map(node => [node.id, node]));
  for (const cell of expected.cells) expect(cell.files.length, `${cell.directory} would draw every file it holds`).toBeLessThanOrEqual(DRAWN_FILES);
  const allocations = allocatePictureUnits(expected.cells.map(cell => ({
    id: cell.id,
    shape: bodyShape(cell.id, cell.files.flatMap(file => byId.get(file) ?? []), tuning, undefined, cell.directory),
    hop: expected.hops.get(cell.id)
  })));
  const veiled = new Set([...allocations.entries()].filter(([, alloc]) => alloc.hasVeiled).map(([id]) => id));
  expect(veiled.size, "within the 4,096 budget no top-level directory bubble is veiled").toBe(0);
  for (const cell of expected.cells) {
    const node = nodes.find(item => item.id === cell.id)!;
    expect(node.ring, `${cell.directory} wears no ring: its skin says there is more`).toBe(false);
    const label = page.locator(`.force-graph-label[data-node-id="${cell.id}"]`);
    if (await label.isVisible()) {
      await expect(label).toHaveText(`${cell.directory.split("/").pop()} · ${cell.files.length.toLocaleString("en-US")}`);
      await expect(label).toHaveAttribute("data-context", "false");
    }
    // Every file it holds within its skin, as many as its name counts, or frosted-marble veiled chambers when over budget.
    const units = await shownUnits(page, cell.id), veils = await veilsOf(page, cell.id);
    if (veiled.has(cell.id)) {
      expect(veils.length + units.filter(unit => unit.kind === "directory").length, `${cell.directory} shows nested cell bags or a veil`).toBeGreaterThan(0);
    } else {
      expect(veils, `${cell.directory} is not veiled`).toEqual([]);
      expect(units.length, `${cell.directory} shows what it holds`).toBeGreaterThan(1);
    }
  }
});

/**
 * On the estate, whose Structure start at one hop rests in seconds where this repository's takes minutes in the
 * software renderer: its portal's bubble holds its own files and two subdirectories' bubbles.
 */
test("a click on a bubble opens its directory: its hub stands with its files and its subdirectories' bubbles where the skin showed them, and Close wraps it again", async ({ page }) => {
  test.setTimeout(180_000);
  await observeGraph(page);
  await choose(page, "skin", 1);
  await page.clock.install();
  await page.goto(entry(ESTATE));
  const before = await expectedCells(page, 1, [], ESTATE), after = await expectedCells(page, 1, ["Portal"], ESTATE);
  const id = directoryNodeId("Portal");
  await settled(page);
  await expect.poll(async () => (await drawn(page)).wrapped, { timeout: 30_000 }).toContain(id);
  const skin = (await drawn(page)).nodes.get(id)!, shown = await shownUnits(page, id);
  expect(shown.filter(unit => unit.kind === "directory").length, "the portal's bubble shows its subdirectories' bubbles").toBeGreaterThan(1);
  expect(shown.filter(unit => unit.kind === "file").length, "and its own files").toBeGreaterThan(0);
  // The page's clock stops at the click and goes strictly one animation frame on: the frame of the pop is the page's
  // own first after it (advancing 20 ms spans two 16 ms fake-clock rAF boundaries whenever pause lands near a boundary).
  await page.clock.pauseAt(await page.evaluate(() => Date.now()) + 1000);
  await page.locator(`.force-graph-label[data-node-id="${id}"]`).evaluate(element => (element as HTMLElement).click());
  await page.evaluate(() => {
    const w = window as unknown as { __popFrameFired?: boolean };
    w.__popFrameFired = false;
    requestAnimationFrame(() => { w.__popFrameFired = true; });
  });
  for (let ms = 0; ms < 32; ms += 4) {
    await page.clock.runFor(4);
    if (await page.evaluate(() => (window as unknown as { __popFrameFired?: boolean }).__popFrameFired === true)) break;
  }
  // The opened set is the shared one, the address's, and nothing was pinned.
  expect([...linkOf(page).openFolders]).toEqual(["Portal/"]);
  await expect(page.locator(".pin-tray-toggle")).toHaveText("1 folder");
  const popped = await drawn(page);
  expect(popped.bubbles[id], "the hub stands open, a hub again").toBeUndefined();
  expect(popped.nodes.has(id)).toBe(true);
  expect(popped.bubbles).toEqual(bubblesOf(after));
  // Each unit the skin showed at its own level stands where it was shown, a file by its id and a bubble as its hub, at
  // its bubble's size, inside the skin; each has had the frame's one tick of motion.
  const tick = getDefaultTuning().forceGraph.collisionGap;
  for (const unit of shown) {
    const born = popped.nodes.get(unit.kind === "file" ? unit.id : directoryNodeId(unit.id)) ?? popped.nodes.get(unit.id);
    expect(born, `${unit.id} stands at the frame of the pop`).toBeDefined();
    expect(Math.hypot(born!.x - unit.x, born!.y - unit.y, born!.z - unit.z), `${unit.id} stands where it was shown`).toBeLessThan(tick);
    if (unit.kind === "directory" && born!.shellBody !== undefined) {
      expect(born!.shellBody, `${unit.id} is at least as large as its nested bubble`).toBeGreaterThanOrEqual(unit.radius - 1e-6);
      expect(born!.shellBody, `${unit.id} pop expansion is bounded by MIN_NESTED_LEVEL_SCALE`).toBeLessThanOrEqual(unit.radius / MIN_NESTED_LEVEL_SCALE + 1e-6);
    }
    expect(Math.hypot(born!.x - skin.x, born!.y - skin.y, born!.z - skin.z) + unit.radius, `${unit.id} stands inside the skin`).toBeLessThanOrEqual(skin.shellBody! + tick);
  }
  await page.clock.resume();
  // Close, by the shared tray, wraps it again: the start's bubbles, the portal among them with its true count.
  await page.getByRole("button", { name: "Show pins", exact: true }).click();
  await page.getByRole("button", { name: "Release directory Portal", exact: true }).click();
  await expect(page.locator(".pin-tray-toggle")).toHaveText("0 pins");
  await expect.poll(async () => (await drawn(page)).bubbles, { timeout: 30_000 }).toEqual(bubblesOf(before));
});

test("Off draws the Structure start's hubs as before, Skin wraps those at the frontier, and Off again unwraps them", async ({ page }) => {
  test.setTimeout(300_000);
  await observeGraph(page);
  await choose(page, "off", 1);
  await page.goto(entry());
  const expected = await expectedCells(page, 1);
  await settled(page);
  // Off: every node of the Structure start (1 hop), every hub a hub, nothing wrapped.
  const off = await drawn(page);
  expect([...off.nodes.keys()].sort()).toEqual([...expected.shown].sort());
  expect(off.bubbles).toEqual({});
  expect(off.wrapped).toEqual([]);
  await openTuning(page);
  const choice = page.locator("#tuning-force-group-wrappers");
  await choice.selectOption("skin");
  // Skin wraps the top-level directories at the 1-hop frontier as bubbles.
  expect(expected.cells.length, "the 1-hop frontier leaves bubbles").toBeGreaterThan(3);
  await expect.poll(async () => (await drawn(page)).bubbles, { timeout: 60_000 }).toEqual(bubblesOf(expected));
  await choice.selectOption("off");
  await expect.poll(async () => (await drawn(page)).bubbles, { timeout: 60_000 }).toEqual({});
  await expect.poll(async () => [...(await drawn(page)).nodes.keys()].sort(), { timeout: 30_000 }).toEqual([...expected.shown].sort());
  expect((await drawn(page)).wrapped).toEqual([]);
});
