import { expect, test, type Page } from "@playwright/test";

import { compressSnapshot, DEFAULT_SNAPSHOT, type UrlStateSnapshot } from "../../packages/explorer/src/client/persistence/compressed-url-state";
import { getDefaultTuning } from "../../packages/explorer/src/client/persistence/local-storage";
import { spatialGraphOf } from "../../packages/explorer/src/client/views/forceGraphData";
import { linkPulls } from "../../packages/explorer/src/client/views/forceGraphLayout";
import { connectedNeighbours, spatialScope, withoutUnreachedSeeds } from "../../packages/explorer/src/client/views/forceGraphScope";
import { shellPicture } from "../../packages/explorer/src/client/views/forceGraphShells";
import type { ExplorerGraphPayload } from "../../packages/explorer/src/shared/types";
import { observeGraph, renderedNodes, wireEndsAtSkins } from "./force-graph-observation";
import { loadGraph } from "./still-picture";

/**
 * Zero hops in the 3D Local Map, a trial (2026-11-27; the owner that day: "no model has placed or attempted a "0 hops"
 * option in the dropdown. Even 1 hop is super messy."): what was asked about drawn as itself, a file as its sphere and
 * a directory as one bubble of its files; what is one step away as a bubble for each directory at the Shell Depth, or a
 * lone dimmed file where a directory has only one; one wire to each; nothing else. On this repository's bundle, with
 * the defaults (Connections, Group Wrappers at Skin, Beyond the Hops at the next step), opened by a shared link that
 * carries zero hops. The picture is read from the scene's own buffers. The zero-hop expectation is computed from the
 * bundle's references directly, by grouping each subject's neighbours by directory, without the page's scope or
 * shells; one to four hops are compared, for one file, with the pure scope and shells the page ran before the trial.
 */
test.use({ viewport: { width: 1280, height: 800 } });

const DIRECTORY = "packages/explorer/src/client";
const HUB = "packages/engine/src/config/liveDocumentationConfig.ts";
const FILE = "packages/explorer/src/client/pathfind.ts";
const FILTERS = { showTests: true, showAssets: false };

const entry = (extra: Partial<UrlStateSnapshot>, hops: number): string => `/?s=${compressSnapshot({
  ...DEFAULT_SNAPSHOT, perspective: "3d", spatialLayout: "connections", filters: FILTERS, layout: { forceGraph: { hops } }, ...extra })}`;

const end = (endpoint: string | { id: string }): string => typeof endpoint === "string" ? endpoint : endpoint.id;
const parent = (path: string): string => path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "";

/**
 * What zero hops must draw, from the bundle's references alone: the subject's files; every file one reference away from
 * them, not among them; those grouped by their directory cut to the Shell Depth, a group of two or more a bubble and a
 * group of one a lone file; a directory asked about one bubble of its own; one wire to each group.
 */
function zeroHopsOf(graph: ExplorerGraphPayload, subject: { file: string } | { directory: string }) {
  const depth = getDefaultTuning().forceGraph.shellDepth;
  const files = new Map(graph.nodes.filter(node => (node.archetype || "").toLowerCase() !== "asset").map(node => [node.id, node.codeRelativePath]));
  const asked = "file" in subject ? new Set([subject.file]) : new Set([...files.keys()].filter(id => id.startsWith(`${subject.directory}/`)));
  const near = new Set<string>();
  for (const link of graph.links) {
    const a = end(link.source), b = end(link.target);
    if (!files.has(a) || !files.has(b)) continue;
    if (asked.has(a) && !asked.has(b)) near.add(b);
    if (asked.has(b) && !asked.has(a)) near.add(a);
  }
  const groups = new Map<string, string[]>();
  for (const id of near) {
    const cut = parent(files.get(id)!).split("/").slice(0, depth).join("/");
    groups.set(cut, [...groups.get(cut) ?? [], id]);
  }
  const lone = [...groups.values()].filter(group => group.length === 1).flat();
  const bubbles = [...groups.values()].filter(group => group.length > 1).map(group => group.length);
  return { asked, near, lone, bubbles: "file" in subject ? bubbles : [...bubbles, asked.size], wires: groups.size,
    free: "file" in subject ? [subject.file, ...lone] : lone };
}

/** What the page draws: its free spheres, its bubbles with the files each holds, and its wires, from the scene's buffers. */
async function drawn(page: Page): Promise<{ free: string[]; bubbles: Array<{ id: string; files: number }>; wires: Array<{ a: string; b: string; visible: boolean }> }> {
  return page.evaluate(() => {
    type Entry = { enabled: boolean; data: { id: string; shellFiles?: number; source: string | { id: string }; target: string | { id: string } } };
    const observed = (window as unknown as { renderedGraph?: { scene: { traverse(visit: (object: { userData: Record<string, unknown> }) => void): void } } }).renderedGraph;
    const found = { free: [] as string[], bubbles: [] as Array<{ id: string; files: number }>, wires: [] as Array<{ a: string; b: string; visible: boolean }> };
    observed?.scene.traverse(object => {
      const batch = object.userData.spatialBatch as { kind: string; entries: Entry[] } | undefined;
      if (batch?.kind === "nodes") for (const { data } of batch.entries) {
        if (data.shellFiles === undefined) found.free.push(data.id); else found.bubbles.push({ id: data.id, files: data.shellFiles });
      }
      if (batch?.kind === "links") for (const { data, enabled } of batch.entries) {
        found.wires.push({ a: typeof data.source === "string" ? data.source : data.source.id, b: typeof data.target === "string" ? data.target : data.target.id, visible: enabled });
      }
    });
    found.free.sort();
    found.bubbles.sort((x, y) => x.id.localeCompare(y.id));
    return found;
  });
}

async function settled(page: Page): Promise<void> {
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 120_000 });
}

const subjects = [
  { name: "a file", subject: { file: FILE }, snapshot: { selectedNodeId: FILE } },
  { name: "a file that is its group's seed", subject: { file: HUB }, snapshot: { selectedNodeId: HUB } },
  { name: "a directory", subject: { directory: DIRECTORY }, snapshot: { openDirectories: new Set([DIRECTORY]) } }
] as const;

for (const { name, subject, snapshot } of subjects) {
  test(`zero hops draws ${name} as itself and what is one step away as bubbles by directory and lone dimmed files, one wire to each`, async ({ page }) => {
    test.setTimeout(150_000);
    await observeGraph(page);
    await page.goto(entry(snapshot, 0));
    // The shared link's zero comes back as zero, offered first in the toolbar and in Tuning.
    const hops = page.getByRole("combobox", { name: "Hops shown", exact: true });
    await expect(hops).toHaveValue("0");
    await expect(hops.locator("option").first()).toHaveText("0 hops");
    await expect(page.locator("#tuning-force-hops")).toHaveValue("0");
    await settled(page);
    const expected = zeroHopsOf(await loadGraph(page, "/"), subject);
    expect(expected.near.size, "the subject has neighbours one step away").toBeGreaterThan(1);
    await expect.poll(async () => (await drawn(page)).free, { timeout: 30_000 }).toEqual([...expected.free].sort());
    const picture = await drawn(page);
    expect(picture.bubbles.map(bubble => bubble.files).sort((a, b) => a - b), "a bubble for each directory of two or more neighbours, and the directory asked about")
      .toEqual([...expected.bubbles].sort((a, b) => a - b));
    // No bubble shows one cell, and nothing one step away is left out or held twice.
    for (const bubble of picture.bubbles) expect(bubble.files, bubble.id).toBeGreaterThan(1);
    expect(picture.wires.length, "one wire to each thing one step away").toBe(expected.wires);
    for (const wire of picture.wires) expect(wire.visible, `${wire.a} — ${wire.b} is drawn`).toBe(true);
    const askedId = "file" in subject ? subject.file : `shell:${subject.directory}`;
    for (const wire of picture.wires) expect([wire.a, wire.b], "every wire runs from what was asked about").toContain(askedId);
    // The subject is the figure: named at full strength (a file asked about by the subject's own name, the directory's
    // bubble by a name in full), and what is one step away is dimmed.
    const label = page.locator("file" in subject ? `.force-graph-focus[data-node-id="${askedId}"]` : `.force-graph-label[data-node-id="${askedId}"]`);
    await expect(label).toBeVisible();
    // Each lone file one step away is named at rest, dimmed, as the neighbours' bubbles are, however small its sphere draws:
    // its name is made and offered to the names' placing, which, as for a bubble's, may still find no room for it in a
    // frame (at this viewport the directory's bubble stands in front of one of them, and of `e2e`'s bubble).
    for (const id of expected.lone) {
      await expect(page.locator(`.force-graph-label[data-node-id="${id}"]`), `${id}, a lone file one step away, is given a name`).toHaveCount(1);
      await expect(page.locator(`.force-graph-label[data-node-id="${id}"]`), `${id}'s name is dimmed`).toHaveAttribute("data-context", "true");
    }
    if (expected.lone.length) {
      await expect.poll(async () => {
        let shown = 0;
        for (const id of expected.lone) if (await page.locator(`.force-graph-label[data-node-id="${id}"]`).isVisible()) shown++;
        return shown;
      }, { timeout: 10_000, message: "the lone files' names are placed on screen" }).toBeGreaterThan(0);
    }
    if ("file" in subject) {
      const spheres = new Map((await renderedNodes(page)).map(node => [node.id, node.opacity]));
      for (const id of expected.lone) expect(spheres.get(id)!, `${id}, one step away, is dimmed below the subject`).toBeLessThan(spheres.get(subject.file)! / 2);
    } else {
      // The directory's bubble holds every file under it, named by their count; its files are not spheres of their own.
      expect(picture.bubbles.find(bubble => bubble.id === askedId)?.files).toBe(expected.asked.size);
      await expect(label).toHaveAttribute("data-context", "false");
      for (const bubble of picture.bubbles.filter(each => each.id !== askedId)) {
        await expect(page.locator(`.force-graph-label[data-node-id="${bubble.id}"]`), `${bubble.id}, one step away, is named dimmed`).toHaveAttribute("data-context", "true");
      }
      await expect(label).toHaveText(`${subject.directory.split("/").pop()} · ${expected.asked.size.toLocaleString("en-US")}`);
    }
    // The sidebar counts the files drawn as spheres of their own.
    await expect(page.locator("#stats-line")).toContainText(`· ${expected.free.length.toLocaleString("en-US")} of `);
  });
}

test("a click on the directory's bubble at zero hops opens it one level: its own files stand free, its subdirectories stay bubbles", async ({ page }) => {
  test.setTimeout(150_000);
  await observeGraph(page);
  await page.goto(entry({ openDirectories: new Set([DIRECTORY]) }, 0));
  await settled(page);
  const graph = await loadGraph(page, "/");
  const expected = zeroHopsOf(graph, { directory: DIRECTORY });
  await page.locator(`.force-graph-label[data-node-id="shell:${DIRECTORY}"]`).click();
  await settled(page);
  const own = [...expected.asked].filter(id => parent(id) === DIRECTORY);
  const below = new Map<string, number>();
  for (const id of expected.asked) if (parent(id) !== DIRECTORY) {
    const sub = `${DIRECTORY}/${id.slice(DIRECTORY.length + 1).split("/")[0]}`;
    below.set(sub, (below.get(sub) ?? 0) + 1);
  }
  const standing = [...own, ...[...below].filter(([, count]) => count === 1).map(([sub]) => [...expected.asked].find(id => id.startsWith(`${sub}/`))!)];
  await expect.poll(async () => (await drawn(page)).free, { timeout: 30_000 }).toEqual([...standing, ...expected.lone].sort());
  const picture = await drawn(page);
  const inner = picture.bubbles.filter(bubble => bubble.id.startsWith(`shell:${DIRECTORY}/`));
  expect(inner.map(bubble => bubble.files).sort((a, b) => a - b)).toEqual([...below.values()].filter(count => count > 1).sort((a, b) => a - b));
  expect(picture.bubbles.find(bubble => bubble.id === `shell:${DIRECTORY}`), "the directory's own bubble is opened").toBeUndefined();
  // Around it nothing changed: the neighbours' bubbles are those of the closed directory.
  expect(picture.bubbles.filter(bubble => !bubble.id.startsWith(`shell:${DIRECTORY}`)).map(bubble => bubble.files).sort((a, b) => a - b))
    .toEqual(expected.bubbles.slice(0, -1).sort((a, b) => a - b));
  // Its name stays, a click on which wraps it again.
  await page.locator(`.force-graph-label[data-kind="popped"][data-directory="${DIRECTORY}"]`).click();
  await settled(page);
  await expect.poll(async () => (await drawn(page)).bubbles.find(bubble => bubble.id === `shell:${DIRECTORY}`)?.files, { timeout: 30_000 }).toBe(expected.asked.size);
});

/**
 * A wire to a bubble ends on the skin the eye sees (2026-11-27): until then it ended on the sphere that holds the whole
 * body, and where the skin stood well inside that sphere a wire stopped in empty space, some 44 pixels short of
 * `engine/src` around the directory at zero hops and 53 short of a bubble around the hub at one hop. Read from the scene:
 * each wire's end from its instance, each skin from the wrappers' mesh (`wireEndsAtSkins`).
 */
test("a wire to a bubble ends on its skin, around the directory at zero hops and around a file at one hop", async ({ page }) => {
  test.setTimeout(150_000);
  await observeGraph(page);
  const near = 3;
  await page.goto(entry({ openDirectories: new Set([DIRECTORY]) }, 0));
  await settled(page);
  const pinned = `shell:${DIRECTORY}`;
  // The skins are built a few a frame after the picture stands; the reading waits for the directory's and a neighbour's.
  await expect.poll(async () => {
    const ends = await wireEndsAtSkins(page);
    return ends.some(end => end.seed === pinned) && ends.some(end => end.seed !== pinned);
  }, { timeout: 30_000, message: "wires end at the directory's bubble and at a neighbour's" }).toBe(true);
  for (const end of await wireEndsAtSkins(page)) {
    expect(end.pixels, `the wire from ${end.other} ends ${end.pixels.toFixed(1)} px outside the skin of ${end.seed}`).toBeLessThanOrEqual(near);
  }
  await page.goto(entry({ selectedNodeId: HUB }, 1));
  await settled(page);
  await expect.poll(async () => (await wireEndsAtSkins(page)).length, { timeout: 30_000, message: "wires end at bubbles around the hub at one hop" }).toBeGreaterThan(5);
  for (const end of await wireEndsAtSkins(page)) {
    expect(end.pixels, `the wire from ${end.other} ends ${end.pixels.toFixed(1)} px outside the skin of ${end.seed}`).toBeLessThanOrEqual(near);
  }
});

test("one to four hops draw what they drew before zero hops was offered", async ({ page }) => {
  test.setTimeout(240_000);
  await observeGraph(page);
  await page.goto(entry({ selectedNodeId: FILE }, 1));
  const graph = await loadGraph(page, "/");
  const data = spatialGraphOf(graph, node => (node.archetype || "").toLowerCase() !== "asset", [], "connections");
  const pulls = (link: { kind?: string }): boolean => linkPulls(link, "connections");
  const beside = connectedNeighbours(data.nodes, data.links, pulls);
  const hopsSelect = page.getByRole("combobox", { name: "Hops shown", exact: true });
  for (const hops of [1, 2, 3, 4]) {
    if (hops > 1) await hopsSelect.selectOption(String(hops));
    // As the page drew a pinned file at these hops before the trial: the scope without the question's flag, the horizon,
    // the next step's shells; no directory asked about whole.
    const scope = withoutUnreachedSeeds(spatialScope(data.nodes, data.links, new Set([FILE]), hops, pulls), hops);
    const held = shellPicture({ nodes: data.nodes, links: data.links, shown: new Set(scope.hops.keys()), hidden: scope.hidden, depth: getDefaultTuning().forceGraph.shellDepth,
      popped: new Set(), beside, reach: "next-step", bundles: link => pulls(link) && link.kind !== "related-doc" && link.kind !== "cited-by" });
    await expect.poll(async () => (await drawn(page)).free, { timeout: 60_000, message: `${hops} hops` }).toEqual([...scope.hops.keys(), ...held.released, ...held.lone].sort());
    expect((await drawn(page)).bubbles.map(bubble => bubble.id), `${hops} hops`).toEqual(held.shells.map(shell => shell.id).sort());
  }
});
