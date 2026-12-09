import { expect, test, type Page } from "@playwright/test";

import { isDocumentArchetypeLike } from "../../packages/explorer/src/client/graph-helpers";
import { compressSnapshot, DEFAULT_SNAPSHOT } from "../../packages/explorer/src/client/persistence/compressed-url-state";
import { getDefaultTuning } from "../../packages/explorer/src/client/persistence/local-storage";
import { spatialGraphOf } from "../../packages/explorer/src/client/views/forceGraphData";
import { linkPulls } from "../../packages/explorer/src/client/views/forceGraphLayout";
import { nextRevealCount } from "../../packages/explorer/src/client/views/forceGraphReveal";
import { spatialScope } from "../../packages/explorer/src/client/views/forceGraphScope";
import { cameToRest, caseClock, engineActivity, observeGraph, renderedNodes, renderedPieces } from "./force-graph-observation";
import { loadGraph } from "./still-picture";

/**
 * The 3D Local Map enters in pieces (2026-10-28; by hops at a pace in frames since 2026-10-31): the first piece, what was
 * asked about directly with its first hop, at once, warmed hidden as the first picture always was, then a share of the whole at every frame
 * until every file is in, so that the hops read as waves, and only then does the picture come to rest. A membership
 * change keeps what is shown and brings the newcomers in the same way. The pieces are read from the rendered scene as
 * each frame is drawn, since at this size a tick is faster than a poll from outside the page; the sequence of sizes
 * drawn must be exactly the rule's. On this repository's bundle in the connections layout, where the picture is the
 * subject's two hops, or the start's. The viewport is modest because the software renderer's frame is the cost of every tick.
 */
test.use({ viewport: { width: 1100, height: 700 } });

const FRAMES = getDefaultTuning().forceGraph.revealFrames;

const entry = (showTests: boolean, selectedNodeId?: string): string => `/?s=${compressSnapshot({
  ...DEFAULT_SNAPSHOT,
  perspective: "3d",
  spatialLayout: "flow",
  // Bare-file reveal waves need a second hop after the initial first-hop piece.
  layout: { forceGraph: { groupWrappers: "off" } },
  filters: { showCode: true, showTests, showAssets: true, showDocs: false, showUnsupported: true },
  ...(selectedNodeId ? { selectedNodeId } : {})
})}`;

/** The sizes a reveal passes through from `shown` to `total`, by the page's own rule, `shown` included. */
function rule(shown: number, total: number): number[] {
  const sizes = [shown];
  while (sizes[sizes.length - 1] < total) sizes.push(nextRevealCount(sizes[sizes.length - 1], total, FRAMES));
  return sizes;
}

async function settled(page: Page): Promise<void> {
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", "false", { timeout: 90_000 });
}

/**
 * The membership case's two settles wait under two bounds, as the archipelago case of force-graph-discovery.spec.ts
 * does: substeps of the motion, hard, past which the picture is not coming to rest whatever the machine; and the clock as it
 * stood, 90 s a settle, soft, so that a slow settle still ends the case red after its picture has been checked (the
 * owner keeps performance "a red-hot sticking point", 2026-11-12). The frames are twice the most measured; the
 * measurements are in this file's Live Doc. Since 2026-11-19 the bounds count substeps of the motion, at the same numbers: they were measured in drawn frames when a frame took one substep (`cameToRest`).
 */
const REST_SUBSTEPS = { entry: 700, change: 2500 };
const REST_SECONDS = 90, CASE_SECONDS = 150;
/** The hard timeout, a safety net only: every bound reached at a pessimistic two substeps a second, and a minute more. */
const CASE_NET_SECONDS = Math.ceil(Object.values(REST_SUBSTEPS).reduce((sum, substeps) => sum + substeps, 0) / 2) + 60;

test("the first picture enters from the subject with its first hop, a share of the whole a frame, and rests only when every file is in", async ({ page }) => {
  test.setTimeout(150_000);
  const subject = "packages/explorer/src/client/views/forceGraphView.ts";
  await observeGraph(page);
  await page.goto(entry(true, subject));
  await settled(page);
  const sizes = await renderedPieces(page);
  const whole = sizes[sizes.length - 1];
  // The first piece, by the shared scope: the subject and the files one hop from it.
  const graph = await loadGraph(page, "/");
  const data = spatialGraphOf(graph, node => !isDocumentArchetypeLike(node.archetype), [], "flow");
  const scope = spatialScope(data.nodes, data.links, new Set([subject]), 1, link => linkPulls(link, "flow"));
  const first = [...scope.hops.values()].filter(hop => hop <= 1).length;
  expect(sizes[0], "the first piece is the subject with its first hop").toBe(first);
  expect(whole, "the subject's two hops are many files").toBeGreaterThan(FRAMES);
  expect(sizes, "the sizes the picture had, from the first piece to the whole").toEqual(rule(first, whole));
  expect(sizes.length, "the whole is in within the tuning's frames").toBeLessThanOrEqual(FRAMES + 1);
  expect((await renderedNodes(page)).some(node => node.id === subject), "the subject is in the picture").toBe(true);
  const { changes } = await engineActivity(page);
  expect(changes.map(change => change.busy), "the engine runs from the first tick to the one stillness, never stopping part way").toEqual([true, false]);
});

test("a membership change keeps what is shown and brings the newcomers in pieces of the rule's sizes", async ({ page }) => {
  test.setTimeout(CASE_NET_SECONDS * 1000);
  const clock = caseClock(CASE_SECONDS);
  // Around a subject: the start's seeds are what is asked about there, and what is asked about enters at once (2026-11-02).
  const subject = "packages/explorer/src/client/views/forceGraphView.ts";
  await observeGraph(page);
  await page.goto(entry(false, subject));
  await cameToRest(page, { label: "the subject's two hops enter, tests hidden", substeps: REST_SUBSTEPS.entry, seconds: REST_SECONDS });
  const before = await renderedPieces(page);
  const shown = before[before.length - 1];
  const { changes: untilNow } = await engineActivity(page);
  // The picture before and after, by the shared scope: the tests shown join groups the subject's hops do not reach, and a
  // group whose most connected file changes stands by its new seed, so a seed or two can leave as the newcomers enter.
  const graph = await loadGraph(page, "/");
  const scopeOf = (showTests: boolean): Set<string> => {
    const data = spatialGraphOf(graph, node => !isDocumentArchetypeLike(node.archetype) && (showTests || (node.archetype || "").toLowerCase() !== "test"), [], "flow");
    return new Set(spatialScope(data.nodes, data.links, new Set([subject]), 1, link => linkPulls(link, "flow")).hops.keys());
  };
  const was = scopeOf(false), is = scopeOf(true);
  const kept = [...was].filter(id => is.has(id));
  expect(shown, "the picture before the change is the subject's scope").toBe(was.size);
  await page.getByLabel("Show Tests").check();
  await cameToRest(page, { label: "tests shown, the newcomers enter", substeps: REST_SUBSTEPS.change, seconds: REST_SECONDS });
  const sizes = (await renderedPieces(page)).slice(before.length - 1);
  const whole = sizes[sizes.length - 1];
  expect(whole, "the tests shown make the subject's picture bigger").toBe(is.size);
  // `renderedPieces` logs distinct consecutive sphere counts; when replaced component seeds match the first step's batch
  // size, the first post-change piece has the same total count as `shown` and does not emit a duplicate consecutive entry.
  const expected = [shown, ...rule(kept.length, whole).slice(1)].filter((size, i, list) => i === 0 || size !== list[i - 1]);
  expect(sizes, "the sizes after the change: what was shown, then from what is kept a share of the whole a frame to the whole").toEqual(expected);
  const after = await renderedNodes(page);
  expect(after.map(node => node.id).filter(id => was.has(id)).sort(), "every sphere shown before the change and still in the picture is shown").toEqual(kept.sort());
  const { changes } = await engineActivity(page);
  expect(changes.slice(untilNow.length).map(change => change.busy), "one run of the engine from the change to its stillness").toEqual([true, false]);
  clock();
});
