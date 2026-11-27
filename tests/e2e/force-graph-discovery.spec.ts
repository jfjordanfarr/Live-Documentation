import { expect, test, type Page } from "@playwright/test";

import { compressSnapshot, DEFAULT_SNAPSHOT } from "../../packages/explorer/src/client/persistence/compressed-url-state";
import type { SpatialLayout } from "../../packages/explorer/src/client/types";
import { spatialGraphOf } from "../../packages/explorer/src/client/views/forceGraphData";
import { linkPulls } from "../../packages/explorer/src/client/views/forceGraphLayout";
import { spatialScope, startHops, startOf } from "../../packages/explorer/src/client/views/forceGraphScope";
import { cameToRest, caseClock, observeGraph, renderedLinks, renderedNodes } from "./force-graph-observation";
import { loadGraph } from "./still-picture";

/**
 * Discovery, the 3D Local Map's default since 2026-10-31 (the owner's direction, [Turn 4 of the October 31 record]
 * (../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-31/2026-10-31.1.record.md#turn-4)): the picture is what a person asked
 * about and the tuning's hops of connections around it, the last hop dimmed as the frontier, and, since 2026-11-02, the
 * seed of every group the hops do not reach, dimmed past the frontier; with nothing asked about, the layout's start, in
 * Connections the archipelago of every group's seed ([Turn 3 of the November 2 record]
 * (../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-02/2026-11-02.1.record.md#turn-3)). The spheres are read from the rendered scene and the expected picture is
 * computed from the bundle by the same pure scope the page uses, so that the test says what the picture must hold and
 * not merely that it holds something. These bare-file scope checks explicitly share Off and two hops;
 * fresh Skin and one-hop arrivals are covered separately. On this repository's bundle; the counts are read from the sidebar's line.
 */
test.use({ viewport: { width: 1280, height: 800 } });

const FULL = 0.94, FRONTIER_STRUCTURE = 0.4 * FULL, FRONTIER_CONNECTIONS = 0.36 * FULL;

const entry = (extra: Partial<typeof DEFAULT_SNAPSHOT> = {}): string => `/?s=${compressSnapshot({
  ...DEFAULT_SNAPSHOT, perspective: "3d", spatialLayout: "connections", layout: { forceGraph: { groupWrappers: "off", hops: 2 } }, filters: { showTests: true, showAssets: false }, ...extra
})}`;

async function settled(page: Page): Promise<void> {
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 120_000 });
}

/** The picture the page must show: the hops around the attention set, or around the start, over the bundle's own graph. */
async function expected(page: Page, layout: SpatialLayout, attention: ReadonlySet<string>, hops = 2) {
  const graph = await loadGraph(page, "/");
  const data = spatialGraphOf(graph, node => (node.archetype || "").toLowerCase() !== "asset", [], layout);
  const pulls = (link: { kind?: string }): boolean => linkPulls(link, layout);
  const asked = attention.size ? attention : startOf(data.nodes, data.links, layout, pulls);
  const scope = spatialScope(data.nodes, data.links, asked, attention.size ? hops : startHops(layout, { groupWrappers: "off", hops }), pulls);
  return { asked, scope, files: data.nodes.filter(node => node.directoryPath === undefined).length };
}

/** Whether a shown sphere is drawn dimmed: at the last hop shown, or an unreached group's seed one past it. */
const dimmed = (hop: number, hops: number): boolean => hop > 0 && hop >= hops;

/** What is on screen: every sphere's id and alpha, and the sidebar's counts of files shown, groups and lone files. */
async function shown(page: Page): Promise<{ ids: Set<string>; alpha: Map<string, number>; counts: { shown: number; total: number; groups: number; alone: number } }> {
  const nodes = await renderedNodes(page);
  const text = (await page.locator("#stats-line").textContent()) ?? "";
  const counts = /([\d,]+) of ([\d,]+) files shown · ([\d,]+) groups?, ([\d,]+) alone/.exec(text);
  expect(counts, `the sidebar says how many files are shown, in how many groups, and how many stand alone: ${text}`).not.toBeNull();
  const number = (index: number): number => Number(counts![index].replace(/,/g, ""));
  return { ids: new Set(nodes.map(node => node.id)), alpha: new Map(nodes.map(node => [node.id, node.opacity])),
    counts: { shown: number(1), total: number(2), groups: number(3), alone: number(4) } };
}

/**
 * The archipelago case's bounds on coming to rest (2026-11-13). Each settle is bounded in substeps of the motion, which says
 * whether the picture came to rest at all, and by the clock's 120 seconds, as before, softly: on a slow machine the
 * case still ends red, after checking the picture at rest. The frames are at least twice the most measured, on a loaded
 * machine (which takes more frames to the same rest), so that the repository's growth does not trip them and a picture
 * that never rests is caught within minutes; the measurements are in this file's Live Doc. Since 2026-11-19 the bounds count substeps of the motion, at the same numbers: they were measured in drawn frames when a frame took one substep (`cameToRest`).
 */
const REST_SUBSTEPS = { start: 300, grown: 2700 };
const REST_SECONDS = 120, CASE_SECONDS = 300;
/** The hard timeout, a safety net only: every bound reached at a pessimistic two substeps a second, and a minute more. */
const CASE_NET_SECONDS = Math.ceil(Object.values(REST_SUBSTEPS).reduce((sum, substeps) => sum + substeps, 0) / 2) + 60;

test("with nothing asked about, the connections layout starts at the archipelago, every group's seed and nothing grown; a click on a seed pins it and grows its group, the other seeds dimmed", async ({ page }) => {
  // Each picture enters over the tuning's frames and settles on screen: the start takes some forty seconds of the software renderer.
  // The alarm is the clock: 300 s for the case, checked softly at its end, and 120 s for each settle. The hard timeout
  // is only the net, for a page that stops drawing; the frame bounds catch a picture that never rests.
  test.setTimeout(CASE_NET_SECONDS * 1000);
  const clock = caseClock(CASE_SECONDS);
  const rest = (label: string, substeps: number) => cameToRest(page, { label, substeps, seconds: REST_SECONDS });
  await observeGraph(page);
  await page.goto(entry());
  await rest("the archipelago enters", REST_SUBSTEPS.start);
  const { asked, scope, files } = await expected(page, "connections", new Set());
  // This repository's references fall into many groups: one large structure, islands and lone files, each with a seed.
  expect(asked.size, "every group has a seed").toBeGreaterThan(10);
  expect(scope.hops.size, "nothing is grown around a seed").toBe(asked.size);
  const picture = await shown(page);
  expect([...picture.ids].sort(), "the picture is exactly the seeds").toEqual([...asked].sort());
  for (const id of asked) expect(picture.alpha.get(id), `${id}, a seed, in full`).toBeCloseTo(FULL, 2);
  // The sidebar counts the groups of two or more files and the lone files apart, as Knowledge Sources and `inspect --groups` do.
  const alone = [...asked].filter(id => !scope.groups.has(id)).length, groups = asked.size - alone;
  expect(picture.counts).toEqual({ shown: asked.size, total: files, groups, alone });
  expect(picture.counts.shown, "a start is a part of the whole").toBeLessThan(files / 2);
  expect((await renderedLinks(page)).filter(wire => wire.visible), "no wire joins two groups").toEqual([]);
  await expect(page.locator("#spatial-legend .legend-row").filter({ hasText: /^Beyond$/ })).toHaveCount(0);
  // The names stay off the seeds at rest (2026-11-02: "until the very last second"), so a seed is found by hovering it.
  const seeds = (await renderedNodes(page)).filter(node => asked.has(node.id));
  // A ring says a click will show more (the owner's choice of 2026-11-02): on a group's seed, whose connections the
  // start does not show, and on no lone file; the key says what the ring means.
  for (const node of seeds) expect(node.ring, `${node.id}: a ring only where the picture leaves connections out`).toBe((scope.beyond.get(node.id) ?? 0) > 0);
  expect(seeds.filter(node => node.ring).length, "the groups' seeds wear rings, the lone files none").toBe(groups);
  await expect(page.locator("#spatial-legend .legend-row").filter({ hasText: /^More connected$/ })).toBeVisible();
  // No name is shown. A sphere drawn large enough to be named is given a name element, which stays in the page, hidden,
  // whenever the names' placing does not place it (2026-11-21: `tests/page-scan/node-needs.json`, a lone file of 132 symbols new
  // that day, has one made 1.1 s into the page and never shown; until then no sphere was large enough, and the case
  // counted the elements made where it means the names shown).
  await expect(page.locator(".force-graph-label[data-node-id]:not([hidden])")).toHaveCount(0);
  const largest = [...scope.groups.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  const seed = seeds.find(node => node.id === largest[0])!;
  await page.mouse.move(seed.x, seed.y);
  const label = page.locator(`.force-graph-label[data-node-id="${seed.id}"]`);
  await expect(label).toBeVisible();
  await expect(label, "the seed's hover says how large its group is").toHaveAttribute("title", new RegExp(`${largest[1].toLocaleString("en-US")} files in this group`));
  // A click pins the seed: its hops are shown in full with the last hop dimmed, and every other group stands by its seed, dimmed past the frontier.
  await label.click();
  await rest("the largest group grows from its seed", REST_SUBSTEPS.grown);
  // The grown picture is read at rest, with the pointer off it. The pointer was left where the seed's name stood while
  // the group grew around it, and a hover fades everything but the hovered file's connections. Measured on 2026-11-11,
  // when this repository's picture first settled so: the actions of scripts/layout-lab/verify.ts stood under the
  // pointer and held the hover, with no sphere under it, and 237 of the 245 spheres were drawn at .15.
  await page.mouse.move(130, 700);
  await expect(page.locator("#graph-svg")).toHaveAttribute("data-hovered-node", "false");
  await expect(page.locator(".force-graph-actions")).toBeHidden();
  const grown = await expected(page, "connections", new Set([seed.id]));
  const after = await shown(page);
  expect([...after.ids].sort(), "the pinned seed's hops, and the other seeds").toEqual([...grown.scope.hops.keys()].sort());
  const wires = await renderedLinks(page);
  // Salience-tiered sphere opacity at rest (2026-11-25): the pinned seed stands in full (0.94), hop-2 frontier and
  // unreached seeds dim (< 0.40), and direct hop-1 partners sit >= 0.25 with strong partners brighter than weak leaves.
  const directRefs = new Map<string, { refs: number; mutual: boolean }>();
  for (const wire of wires) {
    if (wire.source !== seed.id && wire.target !== seed.id) continue;
    const other = wire.source === seed.id ? wire.target : wire.source;
    const prev = directRefs.get(other);
    directRefs.set(other, { refs: (prev?.refs ?? 0) + wire.count, mutual: (wire.forward > 0 && wire.backward > 0) || Boolean(prev?.mutual) });
  }
  const strongAlphas: number[] = [], weakAlphas: number[] = [];
  for (const [id, hop] of grown.scope.hops) {
    const alpha = after.alpha.get(id)!;
    if (hop === 0) expect(alpha, `${id} at hop 0`).toBeCloseTo(FULL, 2);
    else if (dimmed(hop, 2)) {
      expect(alpha, `${id} at frontier hop ${hop}`).toBeLessThan(0.4);
      expect(alpha, `${id} at frontier hop ${hop}`).toBeCloseTo(FRONTIER_CONNECTIONS, 2);
    } else {
      expect(alpha, `${id} at direct hop 1`).toBeGreaterThanOrEqual(0.25);
      expect(alpha, `${id} at direct hop 1`).toBeLessThanOrEqual(FULL + 0.01);
      const info = directRefs.get(id);
      if (info) {
        if (info.refs >= 4 || info.mutual) strongAlphas.push(alpha);
        else if (info.refs === 1) weakAlphas.push(alpha);
      }
    }
  }
  if (strongAlphas.length && weakAlphas.length) {
    expect(Math.min(...strongAlphas), "strong direct partners stand brighter than weak 1-ref leaves").toBeGreaterThan(Math.max(...weakAlphas));
  }
  // Grown, the rings move to where there is more now: a frontier sphere with connections beyond, another group's seed
  // with a group behind it, and none on a sphere whose connections are all on screen.
  for (const node of await renderedNodes(page)) expect(node.ring, `${node.id}: a ring only where the picture leaves connections out`).toBe((grown.scope.beyond.get(node.id) ?? 0) > 0);
  expect(grown.scope.groups.size, "every other group stands by its seed").toBe(asked.size - 1);
  expect(after.counts).toEqual({ shown: grown.scope.hops.size, total: files, groups, alone });
  await expect(page.locator("#spatial-legend .legend-row").filter({ hasText: /^Beyond$/ })).toBeVisible();
  // Unpinned peer-to-peer chords are hidden at rest; direct wires touching the pinned seed stay visible and brighter than frontier wires.
  const frontier = (id: string): boolean => dimmed(grown.scope.hops.get(id) ?? 0, 2);
  const visibleWires = wires.filter(wire => wire.visible);
  const peerChords = wires.filter(wire => wire.source !== seed.id && wire.target !== seed.id);
  expect(visibleWires.length, "direct wires touching the pinned seed are visible").toBeGreaterThan(0);
  expect(visibleWires.every(wire => wire.source === seed.id || wire.target === seed.id), "unpinned peer-to-peer chords are hidden at rest").toBe(true);
  expect(peerChords.length, "the 2-hop graph holds peer/frontier chords").toBeGreaterThan(0);
  expect(peerChords.every(wire => !wire.visible), "peer/frontier chords stay hidden at rest").toBe(true);
  expect(visibleWires.every(wire => wire.opacity >= 0.12), "direct wires touching the pinned seed stay legible").toBe(true);
  expect(peerChords.every(wire => wire.opacity <= 0.13), "frontier/peer chords sit strictly dimmer than direct wires").toBe(true);
  // A frontier sphere's name says how many of its connections the picture leaves out.
  const beyond = [...grown.scope.beyond.entries()].filter(([id]) => frontier(id));
  expect(beyond.length, "the frontier has connections beyond it").toBeGreaterThan(0);
  // The amount omitted stays visible in a short viewport, including while the person scrolls through Tuning.
  await page.setViewportSize({ width: 1065, height: 530 });
  await expect(page.locator("#stats-line")).toBeInViewport({ ratio: 1 });
  await page.locator(".sidebar-details > summary").click();
  await page.locator(".tuning-export").scrollIntoViewIfNeeded();
  await expect(page.locator("#stats-line")).toBeInViewport({ ratio: 1 });
  await page.locator(".tuning-export").click({ trial: true });
  clock();
});

test("a pin is asked about: its hops are the picture, the hops lever narrows it, and the structure layout starts at the root", async ({ page }) => {
  // Each picture enters over the tuning's frames and settles on screen: the start takes some forty seconds of the software renderer.
  test.setTimeout(300_000);
  const pin = "packages/generator/src/generator.ts";
  await observeGraph(page);
  await page.goto(entry({ pinSet: { entries: [{ nodeId: pin, symbol: "*" }] } }));
  await settled(page);
  const two = await expected(page, "connections", new Set([pin]));
  const pinned = await shown(page);
  expect([...pinned.ids].sort(), "the picture is the pin's two hops").toEqual([...two.scope.hops.keys()].sort());
  expect(pinned.alpha.get(pin)).toBeCloseTo(FULL, 2);
  expect(pinned.counts.shown).toBe(two.scope.hops.size);

  // One hop shown: the direct connections, as the frontier.
  await page.goto(entry({ pinSet: { entries: [{ nodeId: pin, symbol: "*" }] }, layout: { forceGraph: { groupWrappers: "off", hops: 1 } } }));
  await settled(page);
  const one = await expected(page, "connections", new Set([pin]), 1);
  const narrowed = await shown(page);
  expect([...narrowed.ids].sort(), "one hop around the pin").toEqual([...one.scope.hops.keys()].sort());
  expect(narrowed.counts.shown).toBeLessThan(pinned.counts.shown);
  for (const [id, hop] of one.scope.hops) {
    const alpha = narrowed.alpha.get(id)!;
    if (hop === 0) expect(alpha, `${id} at hop 0`).toBeCloseTo(FULL, 2);
    else if (hop === 1) {
      expect(alpha, `${id} at direct hop 1`).toBeGreaterThanOrEqual(0.25);
      expect(alpha, `${id} at direct hop 1`).toBeLessThanOrEqual(FULL + 0.01);
    } else {
      expect(alpha, `${id} unreached seed at hop ${hop}`).toBeCloseTo(FRONTIER_CONNECTIONS, 2);
    }
  }
  await expect(page.locator("#tuning-force-hops")).toHaveValue("1");

  // The structure layout, with nothing asked about, starts at the scan root: its children in full, their children dimmed.
  await page.goto(entry({ spatialLayout: "structure" }));
  await settled(page);
  const tree = await expected(page, "structure", new Set());
  expect([...tree.asked]).toEqual(["directory:"]);
  const root = await shown(page);
  expect([...root.ids].sort(), "the root, its children and their children").toEqual([...tree.scope.hops.keys()].sort());
  expect(root.alpha.get("directory:")).toBeCloseTo(FULL, 2);
  expect(root.alpha.get("directory:packages")).toBeCloseTo(FULL, 2);
  expect(root.alpha.get("directory:packages/explorer")).toBeCloseTo(FRONTIER_STRUCTURE, 2);
  expect(root.counts.shown, "the root's own files are shown; the rest are not").toBeLessThan(40);
});

test("discovery survives closing and sharing the reader; an open directory is shown whole", async ({ page }) => {
  // Each picture enters over the tuning's frames and settles on screen: the start takes some forty seconds of the software renderer.
  test.setTimeout(300_000);
  const pin = "packages/generator/src/generator.ts";
  await observeGraph(page);
  await page.goto(entry({ pinSet: { entries: [{ nodeId: pin, symbol: "*" }] } }));
  await settled(page);
  const before = await shown(page);
  // A file at the pin's frontier, two hops out, with connections of its own beyond it.
  const around = await expected(page, "connections", new Set([pin]));
  const frontierFile = [...around.scope.hops].filter(([id, hop]) => hop === 2 && (around.scope.beyond.get(id) ?? 0) > 0).map(([id]) => id).sort()[0];
  expect(frontierFile, "the pin's frontier has a file with more beyond it").toBeDefined();
  expect(before.alpha.get(frontierFile), "the file stands at the frontier before it is inspected").toBeCloseTo(FRONTIER_CONNECTIONS, 2);
  await page.goto(entry({ pinSet: { entries: [{ nodeId: pin, symbol: "*" }] }, inspection: { kind: "file", nodeId: frontierFile } }));
  await settled(page);
  const grown = await shown(page);
  const both = await expected(page, "connections", new Set([pin, frontierFile]));
  expect([...grown.ids].sort(), "the picture is the pin's and the inspected file's hops").toEqual([...both.scope.hops.keys()].sort());
  expect(grown.alpha.get(frontierFile), "inspected, the file is shown in full").toBeCloseTo(FULL, 2);
  expect(grown.counts.shown).toBeGreaterThan(before.counts.shown);
  await page.getByRole("button", { name: "Close" }).first().click();
  await settled(page);
  const closed = await shown(page);
  expect([...closed.ids].sort(), "Close keeps the discovered neighborhood").toEqual([...grown.ids].sort());
  const shared = page.url();
  await page.goto("about:blank");
  await page.goto(shared);
  await settled(page);
  await expect(page.locator("#detail-panel")).not.toHaveClass(/visible/u);
  expect([...(await shown(page)).ids].sort(), "the closed-reader address keeps discovery independently").toEqual([...grown.ids].sort());

  await page.goto(entry({ openDirectories: new Set(["packages/explorer/src/client/views"]) }));
  await settled(page);
  const graph = await loadGraph(page, "/");
  const members = graph.nodes.filter(node => node.id.startsWith("packages/explorer/src/client/views/") && (node.archetype || "").toLowerCase() !== "asset").map(node => node.id);
  const opened = await shown(page);
  for (const id of members) expect(opened.alpha.get(id), `${id} is in the open directory, shown whole`).toBeCloseTo(FULL, 2);
  const directory = await expected(page, "connections", new Set(members));
  expect([...opened.ids].sort(), "the directory's files and their hops").toEqual([...directory.scope.hops.keys()].sort());
});
