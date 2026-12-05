import { expect, test, type Page } from "@playwright/test";

import { FEWEST_HOPS_IN_STRUCTURE, FEWEST_HOPS_WITHOUT_WRAPPERS, TUNING_HELP } from "../../packages/explorer/src/client/panels/tuning-levers";
import { compressSnapshot, DEFAULT_SNAPSHOT, type UrlStateSnapshot } from "../../packages/explorer/src/client/persistence/compressed-url-state";
import { getDefaultTuning } from "../../packages/explorer/src/client/persistence/local-storage";
import type { SpatialLayout } from "../../packages/explorer/src/client/types";
import { directoryNodeId, spatialGraphOf } from "../../packages/explorer/src/client/views/forceGraphData";
import { linkPulls } from "../../packages/explorer/src/client/views/forceGraphLayout";
import { connectedNeighbours, spatialScope, structureSeeds, withoutUnreachedSeeds } from "../../packages/explorer/src/client/views/forceGraphScope";
import { shellPicture, structureCells } from "../../packages/explorer/src/client/views/forceGraphShells";
import type { ExplorerGraphPayload } from "../../packages/explorer/src/shared/types";
import { observeGraph, renderedNodes, wireEndsAtSkins } from "./force-graph-observation";
import { currentSnapshot } from "./search-bar";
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
  ...DEFAULT_SNAPSHOT, perspective: "3d", spatialLayout: "flow", filters: FILTERS, layout: { forceGraph: { hops } }, ...extra })}`;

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
      const shownLone = async (): Promise<number> => {
        let shown = 0;
        for (const id of expected.lone) if (await page.locator(`.force-graph-label[data-node-id="${id}"]`).isVisible()) shown++;
        return shown;
      };
      // When the subject has only one lone neighbour (as HUB does since 2026-12-04, after knowledge-sources.spec.ts
      // stopped importing liveDocumentationConfig.ts), its sphere may stand behind the hub's own focus label from the
      // initial angle; orbiting clears that occlusion so the placer still proves the lone file's name is placed on screen.
      if (await shownLone() === 0) {
        await page.mouse.move(640, 400);
        await page.mouse.down();
        await page.mouse.move(820, 280, { steps: 12 });
        await page.mouse.up();
        await page.mouse.move(10, 10);
      }
      await expect.poll(shownLone, { timeout: 10_000, message: "the lone files' names are placed on screen" }).toBeGreaterThan(0);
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

/**
 * With Group Wrappers Off the smallest picture is one hop (2026-11-27, the root's ruling on the dead end the zero-hop
 * default left there): Off has no bubble to stand for what is one step away, so at zero a file stood alone with the
 * other groups' seeds, and a click on it only pinned it. Zero chosen with Off is drawn as one hop was drawn before, and
 * the controls say so: they read one, offer zero as unavailable with the reason, and keep the choice, so that a wrapper
 * turned on draws zero again. The pictures expected are the pure scope around what was asked, nothing wrapped, as the
 * page drew one hop with the wrappers Off before the floor.
 */
const off = (extra: Partial<UrlStateSnapshot>, hops = 0): string => entry({ ...extra, layout: { forceGraph: { hops, groupWrappers: "off" } } }, hops);

/** The scope the page draws with the wrappers Off around what was asked about, at the hops given, from the bundle alone. */
async function offScope(page: Page, layout: SpatialLayout, asked: ReadonlySet<string>, hops: number) {
  const data = spatialGraphOf(await loadGraph(page, "/"), node => (node.archetype || "").toLowerCase() !== "asset", [], layout);
  const pulls = (link: { kind?: string }): boolean => linkPulls(link, layout);
  const seeds = layout === "structure" ? structureSeeds(data.nodes, data.links, asked) : new Set(asked);
  return { data, scope: spatialScope(data.nodes, data.links, seeds, hops, pulls) };
}

const escaped = (words: string): string => words.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

async function openTuning(page: Page): Promise<void> {
  await page.getByRole("button", { name: /^Layout tuning/ }).click();
  await expect(page.locator(".sidebar-details")).toHaveAttribute("open", "");
}

test("with Group Wrappers Off, zero hops draws a file with its neighbours one hop out; the controls read one, offer zero as unavailable and say why; Skin brings zero back unchosen", async ({ page }) => {
  test.setTimeout(240_000);
  await observeGraph(page);
  await page.goto(off({ selectedNodeId: FILE }));
  await settled(page);
  const { scope: one } = await offScope(page, "flow", new Set([FILE]), 1);
  const neighbours = [...one.hops].filter(([, hop]) => hop === 1).map(([id]) => id);
  expect(neighbours.length, "the file has neighbours one step away").toBeGreaterThan(1);
  // The picture is the one hop the wrappers Off drew before: the file, its neighbours at the frontier, the other groups'
  // seeds past it; nothing wrapped.
  await expect.poll(async () => (await drawn(page)).free, { timeout: 30_000 }).toEqual([...one.hops.keys()].sort());
  expect((await drawn(page)).bubbles).toEqual([]);

  // The toolbar reads one; zero stays in its list, not offered, and its title, its accessible description, says why.
  const hops = page.getByRole("combobox", { name: "Hops shown", exact: true });
  await expect(hops).toHaveValue("1");
  await expect(hops.locator("option")).toHaveText(["0 hops", "1 hop", "2 hops", "3 hops", "4 hops"]);
  await expect(hops.locator('option[value="0"]')).toBeDisabled();
  for (const value of ["1", "2", "3", "4"]) await expect(hops.locator(`option[value="${value}"]`)).toBeEnabled();
  const why = new RegExp(`${escaped(FEWEST_HOPS_WITHOUT_WRAPPERS)}$`);
  await expect(hops).toHaveAttribute("title", why);
  // Reached by the keyboard from the layout's buttons beside it, the reason is the control's description, and a reach
  // for zero by the keys finds nothing to choose.
  // Flow is the layout button beside Hops since the pair became Structure then Flow (2026-12-04).
  await page.getByRole("button", { name: "Flow", exact: true }).focus();
  await page.keyboard.press("Tab");
  await expect(hops).toBeFocused();
  await expect(hops).toHaveAccessibleDescription(why);
  await page.keyboard.press("Home");
  await page.keyboard.press("ArrowUp");
  await expect(hops).toHaveValue("1");
  // Tuning's range reads one too, its stretch below one marked as not offered, and says why; a key toward zero leaves it.
  await openTuning(page);
  const range = page.locator("#tuning-force-hops");
  await expect(range).toHaveValue("1");
  await expect(page.locator("#tuning-force-hops-value")).toHaveText("1");
  await expect(range).toHaveAttribute("data-fewest", "");
  await expect(range).toHaveAccessibleDescription(`${TUNING_HELP["tuning-force-hops"]} ${FEWEST_HOPS_WITHOUT_WRAPPERS}`);
  await range.focus();
  await page.keyboard.press("ArrowLeft");
  await expect(range).toHaveValue("1");
  await expect(hops).toHaveValue("1");
  // Nothing was chosen in silence: the choice the page would save and a link would carry is still zero, with Off.
  expect(JSON.parse((await page.locator("#graph-svg").getAttribute("data-layout-settings"))!)).toMatchObject({ hops: 0, groupWrappers: "off" });

  // Skin: zero again, without the person choosing it, and the zero-hop picture with it.
  const wrappers = page.locator("#tuning-force-group-wrappers");
  await wrappers.selectOption("skin");
  await expect(hops).toHaveValue("0");
  await expect(hops.locator('option[value="0"]')).toBeEnabled();
  await expect(hops).not.toHaveAttribute("aria-description");
  await expect(range).toHaveValue("0");
  await expect(range).not.toHaveAttribute("data-fewest");
  await expect(range).toHaveAccessibleDescription(TUNING_HELP["tuning-force-hops"]);
  const zero = zeroHopsOf(await loadGraph(page, "/"), { file: FILE });
  await expect.poll(async () => (await drawn(page)).free, { timeout: 30_000 }).toEqual([...zero.free].sort());
  expect((await drawn(page)).bubbles.map(bubble => bubble.files).sort((a, b) => a - b)).toEqual([...zero.bubbles].sort((a, b) => a - b));

  // Off again: one hop; and a click on a dimmed neighbour grows the picture by its own hop.
  await wrappers.selectOption("off");
  await expect(hops).toHaveValue("1");
  await expect.poll(async () => (await drawn(page)).free, { timeout: 30_000 }).toEqual([...one.hops.keys()].sort());
  await settled(page);
  await page.mouse.move(2, 2);
  const spheres = await renderedNodes(page);
  const subject = spheres.find(node => node.id === FILE)!;
  const frame = (await page.locator("#graph-svg canvas").boundingBox())!;
  const inFrame = (node: { x: number; y: number }): boolean => node.x > frame.x + 20 && node.x < frame.x + frame.width - 20 && node.y > frame.y + 20 && node.y < frame.y + frame.height - 20;
  // A neighbour drawn dimmer than the file, with connections the picture leaves out, which a press at its centre takes.
  const candidates = spheres.filter(node => neighbours.includes(node.id) && node.opacity < subject.opacity && (one.beyond.get(node.id) ?? 0) > 0 && inFrame(node))
    .sort((a, b) => b.screenRadius - a.screenRadius);
  const picks = await page.evaluate(points => {
    const pick = (window as unknown as { renderedGraph: { scene: { userData: { spatialPick(x: number, y: number): string | null } } } }).renderedGraph.scene.userData.spatialPick;
    return points.map(point => pick(point.x, point.y));
  }, candidates.map(node => ({ x: node.x, y: node.y })));
  const target = candidates.find((node, index) => picks[index] === node.id);
  expect(target, "a dimmed neighbour with more beyond it can be pressed").toBeDefined();
  await page.mouse.click(target!.x, target!.y);
  await expect(page.locator(".pin-tray-toggle")).toHaveText("1 pin");
  const snapshot = currentSnapshot(page);
  expect(snapshot.pinSet.entries.map(pin => pin.nodeId)).toEqual([target!.id]);
  const asked = new Set([...snapshot.pinSet.entries.map(pin => pin.nodeId), ...(snapshot.selectedNodeId ? [snapshot.selectedNodeId] : [])]);
  const { scope: grown } = await offScope(page, "flow", asked, 1);
  expect(grown.hops.size, "the press grows the picture").toBeGreaterThan(one.hops.size);
  await expect.poll(async () => (await drawn(page)).free, { timeout: 30_000 }).toEqual([...grown.hops.keys()].sort());
  // A link written now carries the choices as they stand: zero hops and Off, which opens at this one-hop picture.
  expect(currentSnapshot(page).layout?.forceGraph).toMatchObject({ hops: 0, groupWrappers: "off" });
});

test("with Group Wrappers Off, zero hops draws a directory asked about, and a file in the Structure layout, at one hop", async ({ page }) => {
  test.setTimeout(240_000);
  await observeGraph(page);
  await page.goto(off({ openDirectories: new Set([DIRECTORY]) }));
  await settled(page);
  const graph = await loadGraph(page, "/");
  const members = graph.nodes.filter(node => node.id.startsWith(`${DIRECTORY}/`) && (node.archetype || "").toLowerCase() !== "asset").map(node => node.id);
  const { scope: directory } = await offScope(page, "flow", new Set(members), 1);
  expect(directory.hops.size, "one hop reaches past the directory's own files").toBeGreaterThan(members.length);
  await expect.poll(async () => (await drawn(page)).free, { timeout: 60_000 }).toEqual([...directory.hops.keys()].sort());
  expect((await drawn(page)).bubbles).toEqual([]);
  await expect(page.getByRole("combobox", { name: "Hops shown", exact: true })).toHaveValue("1");

  await page.goto(off({ selectedNodeId: FILE, spatialLayout: "structure" }));
  await settled(page);
  const { scope: tree } = await offScope(page, "structure", new Set([FILE]), 1);
  await expect.poll(async () => (await drawn(page)).free, { timeout: 30_000 }).toEqual([...tree.hops.keys()].sort());
  expect((await drawn(page)).bubbles).toEqual([]);
  await expect(page.getByRole("combobox", { name: "Hops shown", exact: true })).toHaveValue("1");
});

test("one to four hops with Group Wrappers Off draw what they drew before the floor of one", async ({ page }) => {
  test.setTimeout(240_000);
  await observeGraph(page);
  await page.goto(off({ selectedNodeId: FILE }, 1));
  const hopsSelect = page.getByRole("combobox", { name: "Hops shown", exact: true });
  for (const hops of [1, 2, 3, 4]) {
    if (hops > 1) await hopsSelect.selectOption(String(hops));
    await expect(hopsSelect).toHaveValue(String(hops));
    await expect(page.locator("#tuning-force-hops")).toHaveValue(String(hops));
    const { scope } = await offScope(page, "flow", new Set([FILE]), hops);
    await expect.poll(async () => (await drawn(page)).free, { timeout: 60_000, message: `${hops} hops` }).toEqual([...scope.hops.keys()].sort());
    expect((await drawn(page)).bubbles, `${hops} hops`).toEqual([]);
  }
});

/**
 * In the structure layout the smallest picture is one level, whatever the wrappers (the root's ruling of 2026-11-27): a
 * hop there is a step of containment, and zero around a file drew the file and its folder's hub, which stand at hop 0
 * together, with no bubble at the frontier and nothing a press could open; a press on the hub explored it and changed
 * nothing. What one level draws is computed here from the bundle's paths alone: the file's folder, its own files, a
 * bubble for each subdirectory of two files or more and the file of a subdirectory with one, and the folder's parent.
 */
function oneLevelOf(graph: ExplorerGraphPayload, file: string): { free: string[]; bubbles: number[]; below: Map<string, string[]>; folder: string } {
  const files = new Map(graph.nodes.filter(node => (node.archetype || "").toLowerCase() !== "asset").map(node => [node.id, node.codeRelativePath]));
  const folder = parent(files.get(file)!);
  const own: string[] = [], below = new Map<string, string[]>();
  for (const [id, path] of files) {
    if (!path.startsWith(`${folder}/`)) continue;
    const rest = path.slice(folder.length + 1);
    if (!rest.includes("/")) own.push(id);
    else {
      const sub = `${folder}/${rest.split("/")[0]}`;
      below.set(sub, [...below.get(sub) ?? [], id]);
    }
  }
  const lone = [...below.values()].filter(group => group.length === 1).flat();
  return { free: [...own, ...lone, directoryNodeId(folder), directoryNodeId(parent(folder))].sort(), folder, below,
    bubbles: [...below.values()].filter(group => group.length > 1).map(group => group.length).sort((a, b) => a - b) };
}

test("in Structure with Skin, zero hops draws a file with its folder's one level; a press on a bubble opens it and on the frontier hub grows it; Connections brings zero back unchosen", async ({ page }) => {
  test.setTimeout(240_000);
  await observeGraph(page);
  await page.goto(entry({ selectedNodeId: FILE, spatialLayout: "structure" }, 0));
  await settled(page);
  const graph = await loadGraph(page, "/");
  const level = oneLevelOf(graph, FILE);
  expect(level.bubbles.length, "the folder has subdirectories of two files or more").toBeGreaterThan(1);
  await expect.poll(async () => (await drawn(page)).free, { timeout: 30_000 }).toEqual(level.free);
  expect((await drawn(page)).bubbles.map(bubble => bubble.files).sort((a, b) => a - b), "a bubble for each subdirectory of two files or more").toEqual(level.bubbles);

  // The controls read one, offer zero as unavailable, and say Structure's reason; the choice is still zero.
  const hops = page.getByRole("combobox", { name: "Hops shown", exact: true });
  await expect(hops).toHaveValue("1");
  await expect(hops.locator('option[value="0"]')).toBeDisabled();
  await expect(hops).toHaveAccessibleDescription(new RegExp(`${escaped(FEWEST_HOPS_IN_STRUCTURE)}$`));
  await openTuning(page);
  const range = page.locator("#tuning-force-hops");
  await expect(range).toHaveValue("1");
  await expect(range).toHaveAttribute("data-fewest", "");
  await expect(range).toHaveAccessibleDescription(`${TUNING_HELP["tuning-force-hops"]} ${FEWEST_HOPS_IN_STRUCTURE}`);
  expect(JSON.parse((await page.locator("#graph-svg").getAttribute("data-layout-settings"))!)).toMatchObject({ hops: 0, groupWrappers: "skin" });

  // Connections, with the wrapper on: zero again without the person choosing it, and the zero-hop picture with it.
  await page.getByRole("button", { name: "Flow", exact: true }).click();
  await expect(hops).toHaveValue("0");
  await expect(hops.locator('option[value="0"]')).toBeEnabled();
  await expect(range).toHaveValue("0");
  await expect(range).not.toHaveAttribute("data-fewest");
  const zero = zeroHopsOf(graph, { file: FILE });
  await expect.poll(async () => (await drawn(page)).free, { timeout: 30_000 }).toEqual([...zero.free].sort());

  // Structure again: one level; a press on the frontier hub grows the picture, and a press on a bubble opens its directory.
  await page.getByRole("button", { name: "Structure", exact: true }).click();
  await expect(hops).toHaveValue("1");
  await expect.poll(async () => (await drawn(page)).free, { timeout: 30_000 }).toEqual(level.free);
  await settled(page);
  await page.mouse.move(2, 2);
  const frontierHub = directoryNodeId(parent(level.folder));
  const hub = (await renderedNodes(page)).find(node => node.id === frontierHub)!;
  expect(hub, "the folder's parent stands at the frontier").toBeDefined();
  const pick = await page.evaluate(({ x, y }) => (window as unknown as { renderedGraph: { scene: { userData: { spatialPick(x: number, y: number): string | null } } } })
    .renderedGraph.scene.userData.spatialPick(x, y), { x: hub.x, y: hub.y });
  expect(pick, "a press at the frontier hub's centre takes it").toBe(frontierHub);
  await page.mouse.click(hub.x, hub.y);
  // Explored, the parent's hub is asked about: its own level stands, its parent among it.
  await expect.poll(async () => (await drawn(page)).free.includes(directoryNodeId(parent(parent(level.folder)))), { timeout: 30_000, message: "the press grows the picture to the hub's own level" }).toBe(true);
  const grown = await drawn(page);
  expect(grown.free.length + grown.bubbles.length, "the press grows the picture").toBeGreaterThan(level.free.length + level.bubbles.length);
  await settled(page);
  const [largest] = [...level.below].filter(([, group]) => group.length > 1).sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
  const bubble = page.locator(`.force-graph-label[data-node-id="${directoryNodeId(largest[0])}"]`);
  await expect(bubble, "the largest subdirectory's bubble is named").toHaveCount(1);
  await bubble.evaluate(element => (element as HTMLElement).click());
  await expect.poll(() => [...currentSnapshot(page).openDirectories], { timeout: 10_000 }).toEqual([largest[0]]);
  await expect.poll(async () => (await drawn(page)).free.includes(directoryNodeId(largest[0])), { timeout: 30_000, message: "the bubble opens: its hub stands" }).toBe(true);
  expect((await drawn(page)).free.length, "and the picture grows by what stands under it").toBeGreaterThan(grown.free.length);
});

test("one to four hops in Structure with Skin draw what they drew before the floor of one", async ({ page }) => {
  test.setTimeout(240_000);
  await observeGraph(page);
  await page.goto(entry({ selectedNodeId: FILE, spatialLayout: "structure" }, 1));
  const data = spatialGraphOf(await loadGraph(page, "/"), node => (node.archetype || "").toLowerCase() !== "asset", [], "structure");
  const pulls = (link: { kind?: string }): boolean => linkPulls(link, "structure");
  const hopsSelect = page.getByRole("combobox", { name: "Hops shown", exact: true });
  for (const hops of [1, 2, 3, 4]) {
    if (hops > 1) await hopsSelect.selectOption(String(hops));
    await expect(hopsSelect).toHaveValue(String(hops));
    // As the page drew a file asked about in Structure with a wrapper on before the floor: its folder's hub beside it,
    // the hops around them, and each hub none of whose children stands drawn as the bubble of what lies under it.
    const scope = spatialScope(data.nodes, data.links, structureSeeds(data.nodes, data.links, new Set([FILE])), hops, pulls, { question: true });
    const { cells, lone } = structureCells(data.nodes, data.links, new Set(scope.hops.keys()));
    const wrapped = new Set([...cells.map(cell => cell.id), ...lone.map(each => each.hub)]);
    const free = [...[...scope.hops.keys()].filter(id => !wrapped.has(id)), ...lone.map(each => each.file)].sort();
    await expect.poll(async () => (await drawn(page)).free, { timeout: 60_000, message: `${hops} hops` }).toEqual(free);
    expect((await drawn(page)).bubbles.map(bubble => bubble.files).sort((a, b) => a - b), `${hops} hops`).toEqual(cells.map(cell => cell.files.length).sort((a, b) => a - b));
  }
});

test("one to four hops draw what they drew before zero hops was offered", async ({ page }) => {
  test.setTimeout(240_000);
  await observeGraph(page);
  await page.goto(entry({ selectedNodeId: FILE }, 1));
  const graph = await loadGraph(page, "/");
  const data = spatialGraphOf(graph, node => (node.archetype || "").toLowerCase() !== "asset", [], "flow");
  const pulls = (link: { kind?: string }): boolean => linkPulls(link, "flow");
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
