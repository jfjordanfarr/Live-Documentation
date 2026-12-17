import { expect, test, type Page } from "@playwright/test";

import { isDocumentArchetypeLike } from "../../packages/explorer/src/client/graph-helpers";
import { getDefaultTuning, PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import type { GroupWrappers } from "../../packages/explorer/src/client/types";
import { spatialGraphOf } from "../../packages/explorer/src/client/views/forceGraphData";
import { linkPulls } from "../../packages/explorer/src/client/views/forceGraphLayout";
import { emergentCommunities, spatialScope, startHops, startOf, type EmergentCommunityShell } from "../../packages/explorer/src/client/views/forceGraphScope";
import { DRAWN_FILES } from "../../packages/explorer/src/client/views/forceGraphShells";
import { wrappedSeeds } from "../../packages/explorer/src/client/views/forceGraphWrappers";
import type { ExplorerGraphPayload } from "../../packages/explorer/src/shared/types";
import { observeGraph, rayAt, renderedNodes } from "./force-graph-observation";
import { linkCode } from "./link-state";
import { expectShownInKey } from "./shell-nav";
import { loadGraph } from "./still-picture";

/**
 * Group Wrappers, an experiment behind one Tuning choice (2026-11-05; the owner's proposal of November 4, [Turn 16 of the
 * November 3 record](../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-03/2026-11-03.1.record.md#turn-16--november-4)): with the
 * choice Off, the 3D Local Map draws no wrapper; with Skin, every disconnected group the picture shows only
 * by its seed, of two files or more, is drawn in a hull of its own files, a click on which pins the seed as a click on
 * the seed does, and releasing the pin wraps the group again. The wrappers are read from the mesh the page draws and the
 * groups expected are computed from the bundle by the same pure scope the page uses. On this repository's archipelago.
 */
test.use({ viewport: { width: 1280, height: 800 } });

const entry = (): string => `/?s=${linkCode({ start: "room", room: "flow", display: { assets: false, docs: false } })}`;

/** Choose the wrappers before the page starts, as a saved Tuning choice, keeping the suite's still Local Map search and its arrival at reading size (still-picture.ts, AT_READING_SIZE, written out here because the page runs this). */
async function chooseWrappers(page: Page, look: GroupWrappers): Promise<void> {
  await page.addInitScript(([key, version, choice]) => {
    localStorage.setItem(key, JSON.stringify({ version, tuning: { localMap: { searchStarts: 0, arrival: "reading" }, forceGraph: { groupWrappers: choice } } }));
  }, [PERSISTED_UI_KEY, PERSISTED_UI_VERSION, look] as const);
}

/** What the wrappers' one mesh draws: its look, the seeds wrapped and those bursting open, and its triangles. */
async function drawnWrappers(page: Page): Promise<{ look: string; seeds: string[]; popping: string[]; triangles: number; visible: boolean }> {
  return page.evaluate(() => {
    const observed = (window as unknown as { renderedGraph?: { scene: { traverse(visit: (object: { name: string; visible: boolean; userData: Record<string, unknown> }) => void): void } } }).renderedGraph;
    let found = { look: "none", seeds: [] as string[], popping: [] as string[], triangles: 0, visible: false };
    observed?.scene.traverse(object => {
      if (object.name !== "Spatial wrappers") return;
      const info = object.userData.spatialWrappers as { look: string; seeds: string[]; popping: string[]; triangles: number };
      found = { ...info, visible: object.visible };
    });
    return found;
  });
}

/** The Scan-root Flow bodies: emergent Leiden communities for the main connected component, plus every peripheral multi-file island. */
async function expectedGroups(page: Page): Promise<{
  wrapped: string[];
  communities: EmergentCommunityShell[];
  peripheral: string[];
  sizes: Map<string, number>;
}> {
  const graph = await loadGraph(page, "/");
  const data = spatialGraphOf(graph, node => (node.archetype || "").toLowerCase() !== "asset" && !isDocumentArchetypeLike(node.archetype), [], "flow");
  const pulls = (link: { kind?: string }): boolean => linkPulls(link, "flow");
  const scope = spatialScope(data.nodes, data.links, startOf(data.nodes, data.links, "flow", pulls), startHops("flow"), pulls);
  const seeds = wrappedSeeds(scope.groups);
  const mainSeed = [...seeds].sort((a, b) => (scope.groupFiles.get(b)?.length ?? 0) - (scope.groupFiles.get(a)?.length ?? 0) || a.localeCompare(b))[0];
  const mainMembers = mainSeed ? (scope.groupFiles.get(mainSeed) ?? []) : [];
  const communities = mainSeed && mainMembers.length >= 2
    ? emergentCommunities(data.nodes, data.links, mainMembers, pulls)
    : [];
  const peripheral = communities.length >= 2 ? seeds.filter(seed => seed !== mainSeed) : seeds;
  const wrapped = [...communities.map(comm => comm.id), ...peripheral].sort();
  const sizes = new Map(scope.groups);
  for (const comm of communities) sizes.set(comm.id, comm.files.length);
  return { wrapped, communities, peripheral, sizes };
}

/**
 * What stands one step from a file at zero hops, from the bundle's references alone: every file one reference away,
 * grouped by its directory cut to the Shell Depth; a group of two or more is a bubble of that many files, a group of one
 * a lone file. As `zeroHopsOf` in force-graph-zero-hops.spec.ts computes it, for the suite's filters here.
 */
function oneStepAway(graph: ExplorerGraphPayload, id: string): { size: number; lone: string[]; bubbles: number[] } {
  const depth = getDefaultTuning().forceGraph.shellDepth;
  const files = new Map(graph.nodes.filter(node => (node.archetype || "").toLowerCase() !== "asset" && !isDocumentArchetypeLike(node.archetype)).map(node => [node.id, node.codeRelativePath]));
  const end = (endpoint: string | { id: string }): string => typeof endpoint === "string" ? endpoint : endpoint.id;
  const near = new Set<string>();
  for (const link of graph.links) {
    const a = end(link.source), b = end(link.target);
    if (!files.has(a) || !files.has(b) || a === b) continue;
    if (a === id) near.add(b);
    if (b === id) near.add(a);
  }
  const groups = new Map<string, string[]>();
  for (const file of near) {
    const path = files.get(file)!, cut = (path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "").split("/").slice(0, depth).join("/");
    groups.set(cut, [...groups.get(cut) ?? [], file]);
  }
  return { size: near.size, lone: [...groups.values()].filter(group => group.length === 1).flat(),
    bubbles: [...groups.values()].filter(group => group.length > 1).map(group => group.length) };
}

/** The spheres drawn as themselves, by id, and the files each bubble holds, read from the scene's own buffers. */
async function spheresAndBubbles(page: Page): Promise<{ free: string[]; bubbles: number[] }> {
  return page.evaluate(() => {
    const found = { free: [] as string[], bubbles: [] as number[] };
    (window as unknown as { renderedGraph: { scene: { traverse(visit: (object: { userData: Record<string, unknown> }) => void): void } } }).renderedGraph.scene.traverse(object => {
      const batch = object.userData.spatialBatch as { kind: string; entries: Array<{ data: { id: string; shellFiles?: number } }> } | undefined;
      if (batch?.kind === "nodes") for (const { data } of batch.entries) {
        if (data.shellFiles === undefined) found.free.push(data.id); else found.bubbles.push(data.shellFiles);
      }
    });
    found.free.sort();
    found.bubbles.sort((a, b) => a - b);
    return found;
  });
}

const legendRow = (page: Page, label: RegExp) => page.locator("#spatial-legend .legend-row").filter({ hasText: label });
const WRAPPED_ROW = /^Wrapped group$/;
const RING_ROW = /^More connected$/;

test("explicit Off draws no wrapper, and the groups' seeds keep their rings", async ({ page }) => {
  await observeGraph(page);
  await chooseWrappers(page, "off");
  await page.goto(entry());
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 25_000 });
  expect(await page.locator("#tuning-force-group-wrappers").inputValue()).toBe("off");
  expect(await drawnWrappers(page)).toMatchObject({ look: "off", seeds: [], triangles: 0, visible: false });
  await expectShownInKey(page, legendRow(page, RING_ROW));
  await expect(legendRow(page, WRAPPED_ROW)).toHaveCount(0);
});

/** The page started with the default Skin, its wrappers built, and the communities + peripheral islands it must wrap. */
async function skinArchipelago(page: Page): Promise<Awaited<ReturnType<typeof expectedGroups>>> {
  await observeGraph(page);
  await page.goto(entry());
  const groups = await expectedGroups(page);
  expect(groups.communities.length, "Scan-root Flow partitions the main connected component into emergent Leiden communities").toBeGreaterThanOrEqual(2);
  expect(groups.peripheral.length, "this repository also has disconnected multi-file peripheral islands").toBeGreaterThan(10);
  await expect.poll(async () => (await drawnWrappers(page)).seeds, { timeout: 25_000 }).toEqual(groups.wrapped);
  return groups;
}

test("the skin wraps every group of two files or more, in place of its seed's ring, and no sphere wears one", async ({ page }) => {
  const { wrapped } = await skinArchipelago(page);
  const drawn = await drawnWrappers(page);
  expect(drawn.look).toBe("skin");
  expect(drawn.visible).toBe(true);
  expect(drawn.triangles, "a hull is a closed surface of at least four triangles").toBeGreaterThanOrEqual(4 * wrapped.length);
  // The wrapper says what the ring said: the wrapped seeds wear none, and the key names the wrapped group instead.
  await expectShownInKey(page, legendRow(page, WRAPPED_ROW));
  await expect(legendRow(page, RING_ROW)).toHaveCount(0);
  const seeds = await renderedNodes(page);
  expect(seeds.filter(node => wrapped.includes(node.id)).map(node => node.id).sort(), "every wrapped seed is drawn").toEqual(wrapped);
  for (const node of seeds.filter(node => wrapped.includes(node.id))) expect(node.ring, `${node.id} is wrapped, not ringed`).toBe(false);
  // Since 2026-11-18 no sphere wears a ring while a wrapper is on, a seed or not.
  expect(seeds.filter(node => node.ring).map(node => node.id), "no ring with the wrappers on").toEqual([]);
});

/**
 * The owner's picture of November 17 (Turn 12 of the November 16 record): this repository pinned on `archetype.ts` at one
 * hop, with both kinds of document shown. Rings stood there beside the membranes, on files with documents beyond the hops
 * and beside the one file of a directory beyond them; the owner: "Didn't we replace ringed nodes with membranes?" Since
 * 2026-11-18 none is drawn while a wrapper is on, and with the wrappers Off the ring stays, that picture's only sign.
 */
const OWNER_PIN = "packages/engine/src/live-docs/archetype.ts";
const ownerPicture = (groupWrappers: GroupWrappers): string => `/?s=${linkCode({ start: "room", room: "flow", held: [OWNER_PIN], display: { assets: false }, settings: { forceGraph: { groupWrappers } } })}`;

test("with any wrapper on, the owner's picture with documents shown wears no ring; with the wrappers Off it keeps them", async ({ page }) => {
  test.setTimeout(120_000);
  await observeGraph(page);
  await page.goto(ownerPicture("off"));
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 60_000 });
  const off = await renderedNodes(page);
  // The same spheres the skin will show wear rings here: the picture leaves connections of theirs out.
  const ringedOff = off.filter(node => node.ring).map(node => node.id);
  expect(ringedOff.length, "with the wrappers Off the frontier wears rings").toBeGreaterThan(0);
  await expectShownInKey(page, legendRow(page, RING_ROW));
  for (const look of ["skin"] as const) {
    await page.goto(ownerPicture(look));
    await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 60_000 });
    await expect.poll(async () => (await drawnWrappers(page)).seeds.length, { timeout: 10_000 }).toBeGreaterThan(0);
    const nodes = await renderedNodes(page);
    expect(nodes.filter(node => ringedOff.includes(node.id)).length, `${look}: spheres ringed when Off stand here too`).toBeGreaterThan(0);
    expect(nodes.filter(node => node.ring).map(node => node.id), `${look}: no ring`).toEqual([]);
    await expect(legendRow(page, RING_ROW)).toHaveCount(0);
  }
});

test("the skin shows within each emergent community and wrapped island every file it holds, drawn at its true size", async ({ page }) => {
  const { wrapped, communities, peripheral, sizes } = await skinArchipelago(page);
  await expect.poll(async () => (await page.evaluate(() => {
    let count = 0;
    (window as unknown as { renderedGraph: { scene: { traverse(visit: (object: { name: string; userData: Record<string, unknown> }) => void): void } } }).renderedGraph.scene.traverse(object => {
      if (object.name === "Spatial shell files") count = (object.userData.spatialUnits as unknown[]).length;
    });
    return count;
  })), { timeout: 10_000 }).toBeGreaterThan(0);
  const { units, ranges } = await page.evaluate(() => {
    const found = { units: [] as Array<{ seed: string; kind: string; x: number; y: number; z: number; radius: number }>, ranges: [] as Array<{ seed: string; x: number; y: number; z: number; radius: number }> };
    (window as unknown as { renderedGraph: { scene: { traverse(visit: (object: { name: string; userData: Record<string, unknown> }) => void): void } } }).renderedGraph.scene.traverse(object => {
      if (object.name === "Spatial shell files") found.units.push(...object.userData.spatialUnits as typeof found.units);
      if (object.name === "Spatial wrappers") found.ranges = (object.userData.spatialWrappers as { ranges: typeof found.ranges }).ranges;
    });
    return found;
  });
  const totalFiles = wrapped.reduce((sum, id) => sum + (sizes.get(id) ?? 0), 0);
  expect(totalFiles, "this repository fits cleanly within the 4,096 drawn-file budget").toBeLessThanOrEqual(DRAWN_FILES);
  const communityIds = new Set(communities.map(c => c.id));
  for (const id of wrapped) {
    const files = units.filter(unit => unit.seed === id);
    const size = sizes.get(id)!;
    // Emergent community shells and chambered peripheral islands (>= 12 files) draw all their files inside the skin;
    // compact peripheral islands (< 12 files) draw their seed sphere at the center and the remaining `size - 1` files inside.
    const expectedInner = communityIds.has(id) || size >= 12 ? size : size - 1;
    expect(files.length, id).toBe(expectedInner);
    const skin = ranges.find(range => range.seed === id)!;
    for (const unit of files) expect(Math.hypot(unit.x - skin.x, unit.y - skin.y, unit.z - skin.z) + unit.radius, unit.seed).toBeLessThanOrEqual(skin.radius + 1e-3);
  }
  expect(peripheral.length).toBeGreaterThan(0);
});

test("hovering a peripheral wrapper names its group; a click pops it open into its files, and releasing the pin wraps it again", async ({ page }) => {
  const { wrapped, peripheral, sizes } = await skinArchipelago(page);
  // The camera follows the first unfold, so the pointer aims at a picture at rest.
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 25_000 });
  const seeds = await renderedNodes(page);
  const canvasBox = (await page.locator("#graph-svg canvas").boundingBox())!;
  const visibleNodes = seeds.filter(node =>
    node.x > canvasBox.x + 40
    && node.x < canvasBox.x + canvasBox.width - 40
    && node.y > canvasBox.y + 40
    && node.y < canvasBox.y + canvasBox.height - 40
  );
  // Pick a peripheral island (5..40 files) whose own skin is the first thing a ray through its middle meets, read
  // from the uploaded picture (`rayAt`), with the bare canvas under the point. A circle test on the spheres alone took
  // an island standing behind a community's skin for a clear one, and the hover then named the community (2026-12-16,
  // when the wider frame brought the two into line).
  const peripheralCandidates = peripheral
    .filter(seed => sizes.get(seed)! >= 5 && sizes.get(seed)! <= 40)
    .sort((a, b) => sizes.get(b)! - sizes.get(a)! || a.localeCompare(b))
    .flatMap(id => visibleNodes.filter(node => node.id === id));
  const rays = await rayAt(page, peripheralCandidates.map(node => ({ x: node.x, y: node.y })));
  const seed = peripheralCandidates.find((node, index) => {
    const { canvas, skins, spheres } = rays[index];
    return canvas && skins[0]?.seed === node.id && spheres.every(sphere => sphere.enter >= skins[0].enter);
  });
  expect(seed, `a peripheral island stands in front of every other skin and sphere (${peripheralCandidates.length} looked at)`).toBeDefined();
  if (!seed) return;
  await page.mouse.move(seed.x, seed.y);
  const named = page.locator(".force-graph-label[data-priority=\"1\"]:not([hidden])");
  await expect(named, "hovering a wrapper names one group by its seed").toHaveCount(1);
  const chosen = (await named.getAttribute("data-node-id"))!;
  expect(peripheral, "the group named is a peripheral wrapped island").toContain(chosen);
  await expect(named).toHaveAttribute("title", new RegExp(` · ${sizes.get(chosen)} files in this group`));
  // The name says what a press does, which the key's row said until 2026-11-16 ("click to open it").
  await expect(named).toHaveAttribute("title", / · Open this group and pin this file$/u);
  // A click on the wrapper pins its seed, as a click on the seed does: the group grows and its wrapper bursts and is gone.
  await page.mouse.click(seed.x, seed.y);
  await expect(page.locator(".pin-tray-toggle")).toHaveText("1 pin");
  await expect.poll(async () => (await drawnWrappers(page)).seeds.includes(chosen), { timeout: 5_000 }).toBe(false);
  await expect.poll(async () => (await drawnWrappers(page)).popping, { timeout: 5_000 }).toEqual([]);
  // Under the default next-step horizon, opening one group hides the other unreached island wrappers until the pin is
  // released, while the opened group grows from its single seed at zero hops into directory shells and lone neighbours.
  expect((await drawnWrappers(page)).seeds.filter(id => !id.startsWith("shell:"))).toEqual([]);
  const near = oneStepAway(await loadGraph(page, "/"), chosen);
  expect(near.size, "the seed has neighbours one step away").toBeGreaterThan(0);
  await expect.poll(async () => (await spheresAndBubbles(page)).free, { message: "the group grows from its seed by its hops: the seed and its lone neighbours", timeout: 10_000 })
    .toEqual([chosen, ...near.lone].sort());
  expect((await spheresAndBubbles(page)).bubbles, "and a bubble for each directory of two neighbours or more").toEqual([...near.bubbles].sort((a, b) => a - b));
  await page.mouse.move(2, 2);
  const name = page.locator(`.force-graph-label[data-node-id="${chosen}"]:not([hidden]), .force-graph-focus[data-node-id="${chosen}"]:not([hidden])`).first();
  await expect(name).toBeVisible();
  await name.focus();
  await page.keyboard.press("Enter");
  const reader = page.locator("#detail-panel");
  await expect(reader).toHaveClass(/\bvisible\b/, { timeout: 10_000 });
  await reader.getByRole("button", { name: "Unpin file", exact: true }).click();
  await reader.getByRole("button", { name: "Close details", exact: true }).click();
  await expect(page.locator(".pin-tray-toggle")).toHaveText("0 pins");
  await expect.poll(async () => (await drawnWrappers(page)).seeds, { timeout: 10_000 }).toEqual(wrapped);
});

test("clicking an emergent Leiden community pops it into coarsened sub-communities with zero 1-cell embryos, and its wrap-back chip restores it", async ({ page }) => {
  const { wrapped, communities } = await skinArchipelago(page);
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 25_000 });
  const largest = communities[0];
  expect(largest.subCommunities.length, "coarsened Leiden pop yields bounded meaningful sub-clusters").toBeGreaterThanOrEqual(2);
  expect(largest.subCommunities.length).toBeLessThanOrEqual(12);
  for (const sub of largest.subCommunities) {
    expect(sub.files.length, `zero 1-cell embryos: ${sub.id}`).toBeGreaterThanOrEqual(2);
  }
  const label = page.locator(`.force-graph-label[data-node-id="${largest.id.replace(/["\\]/g, "\\$&")}"]`);
  await expect(label).toBeVisible();
  await expect(label).toHaveAttribute("title", /^(?:Emergent cluster around |\d[\d,]* of \d[\d,]* files inside |Mixed community \().+ · Open this cluster$/u);
  // Click the macro community label to pop it into its coarsened sub-communities.
  await label.click();
  const expectedSubIds = largest.subCommunities.map(sub => sub.id);
  await expect.poll(async () => {
    const seeds = (await drawnWrappers(page)).seeds;
    return !seeds.includes(largest.id) && expectedSubIds.every(id => seeds.includes(id));
  }, { timeout: 10_000, message: "popped community replaced by its sub-community shells" }).toBe(true);
  // Wrap-back chip restores the macro community cleanly.
  const wrapChip = page.locator('.force-graph-label[data-kind="popped"][aria-label^="Wrap group "]');
  await expect(wrapChip).toHaveCount(1);
  await expect(wrapChip).toBeVisible({ timeout: 10_000 });
  await wrapChip.click();
  await expect.poll(async () => (await drawnWrappers(page)).seeds, { timeout: 10_000 }).toEqual(wrapped);
});
