import { expect, test, type Page } from "@playwright/test";

import { seek } from "../../packages/engine/src/live-docs/history/sequence";
import { buildDocCoverageMap, buildTestCoverageMap, resolveLinkEndpoint } from "../../packages/explorer/src/client/graph-helpers";
import { relatedDocLinksOf, snapshotGraphOf } from "../../packages/explorer/src/client/history/snapshot";
import { compressSnapshot, DEFAULT_SNAPSHOT } from "../../packages/explorer/src/client/persistence/compressed-url-state";
import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import type { GroupWrappers } from "../../packages/explorer/src/client/types";
import { BACKING_FULL_RADIUS, BACKING_LEAST_RADIUS } from "../../packages/explorer/src/client/views/forceGraphBackingMarks";
import { explorerGraphOf } from "../../packages/explorer/src/shared/graph";
import type { StaticExplorerData } from "../../packages/explorer/src/shared/staticExplorerData";
import { cameToRest, observeGraph, rayAt, renderedBacking, renderedNodes } from "./force-graph-observation";
import { loadHistoryTimeline } from "./history-fixture";

/**
 * The backing marks in the 3D Local Map (a trial, 2026-11-27; the owner: "the 3D version of what happened to that node in
 * 2D ... So long as clicking on nodes which have this 'x-backed' treatment doesn't cause those unselected node types to
 * appear on the screen"). Read from the buffers the page submits (`renderedBacking`), and held to an expectation computed
 * here from the bundle by the very maps the 2D cards read (`buildTestCoverageMap`, `buildDocCoverageMap`) and the rule
 * written out again below: under Edge and ring a documented sphere wears the documentation's rim and a test-backed one the
 * tests' ring; under Rings a ring for each kind, the tests' inside; a test file is never test-backed and a document never
 * documented; none at a moment of the history; and with Group Wrappers Off, where a ring says there is more, no ring of
 * backing. A mark is a fact, never a door: a press on a marked sphere brings no file of a switched-off kind on screen.
 * On this repository's own bundle, with `palette.ts`, which is both test-backed and documented, as the subject.
 */
test.use({ viewport: { width: 1440, height: 900 } });

const SUBJECT = "packages/explorer/src/client/palette.ts";

interface Filters { showTests: boolean; showDocs: boolean }
const DEFAULT_FILTERS: Filters = { showTests: true, showDocs: false };

/** The saved tuning: the suite's still Local Map search, and the choices of the case. */
async function seed(page: Page, groupWrappers?: GroupWrappers): Promise<void> {
  await page.addInitScript(([key, version, wrappers]) => {
    localStorage.setItem(key, JSON.stringify({ version, tuning: { localMap: { searchStarts: 0, arrival: "reading" },
      ...(wrappers ? { forceGraph: { groupWrappers: wrappers } } : {}) } }));
  }, [PERSISTED_UI_KEY, PERSISTED_UI_VERSION, groupWrappers ?? null] as const);
}

/** The subject in 3D, or a moment of a sample whole. */
const subjectIn3d = (filters: Filters, base = "/", subject: string | null = SUBJECT, commit: string | null = null): string => `${base}?s=${compressSnapshot({
  ...DEFAULT_SNAPSHOT, perspective: "3d", spatialLayout: "flow", selectedNodeId: subject,
  filters: { showCode: true, showTests: filters.showTests, showAssets: false, showDocs: filters.showDocs, showUnsupported: true },
  ...(commit || !subject ? { openDirectories: new Set([""]) } : {}), ...(commit ? { commit } : {})
})}`;

type Facts = Map<string, { tested: boolean; documented: boolean; kind: string; symbols: number }>;

/** What backs each file, by the 2D cards' own maps over the bundle: tested unless a test, documented unless a document. */
async function expectedFacts(page: Page, base = "/"): Promise<Facts> {
  const bundle = await (await page.request.get(`${base}explorer-data.json`)).json() as StaticExplorerData;
  const graph = explorerGraphOf(bundle.graph), nodesById = new Map(graph.nodes.map(node => [node.id, node]));
  const tests = buildTestCoverageMap(graph, resolveLinkEndpoint, nodesById), docs = buildDocCoverageMap(graph, resolveLinkEndpoint, nodesById, bundle.relatedDocLinks);
  return new Map(graph.nodes.map(node => {
    const kind = (node.archetype || "").toLowerCase();
    return [node.id, { tested: kind !== "test" && !!tests.get(node.id)?.length, documented: kind !== "related-doc" && kind !== "document" && !!docs.get(node.id)?.length,
      kind, symbols: node.publicSymbols.length }];
  }));
}

/**
 * A witness of one kind of backing alone, chosen from the bundle by the facts rather than by what stands near the subject
 * today (2026-11-27: the merge of the day's Off-floor work drew palette.ts's neighbours smaller, and its one test-backed
 * neighbour fell under the size that carries a mark): the implementation file of that kind with the most public symbols,
 * so that its sphere is drawn large. Fails, naming what the bundle lacks, where it has no such file.
 */
function witness(facts: Facts, want: { tested: boolean; documented: boolean }, label: string): string {
  const found = [...facts].filter(([, fact]) => fact.kind === "implementation" && fact.tested === want.tested && fact.documented === want.documented)
    .sort(([a, one], [b, other]) => other.symbols - one.symbols || (a < b ? -1 : 1))[0]?.[0];
  if (!found) throw new Error(`The bundle has no implementation file that is ${label}, so the ring cannot be told apart from the rim here.`);
  return found;
}

/**
 * The radius the reader measures is a sphere's drawn radius; the page holds its marks against its silhouette's, which is
 * a hair larger in perspective. Two per cent covers that, so that a sphere read just under the least radius is held to
 * no mark only where the page also sees it under.
 */
const SILHOUETTE = 1.02;

/** The rule, written out: the tests' ring code (1 tests, 0 none) and whether the documentation's rim is drawn. */
function expectedMarks(facts: { tested: boolean; documented: boolean } | undefined, wrappersOff: boolean): { rim: boolean; ring: number } {
  if (!facts) return { rim: false, ring: 0 };
  if (wrappersOff) return { rim: facts.documented, ring: 0 };
  return { rim: facts.documented, ring: facts.tested ? 1 : 0 };
}

async function settled(page: Page, label: string): Promise<void> {
  await expect(page.locator("#graph-svg")).toHaveAttribute("aria-busy", /true|false/, { timeout: 60_000 });
  await cameToRest(page, { label, substeps: 6000, seconds: 60 });
  await expect(page.locator("#graph-svg")).not.toHaveAttribute("data-building", /./, { timeout: 30_000 });
}

/** Every drawn sphere with its marks as submitted and its size on screen. */
async function marked(page: Page) {
  const [marks, spheres] = await Promise.all([renderedBacking(page), renderedNodes(page)]);
  const byId = new Map(spheres.map(sphere => [sphere.id, sphere]));
  return marks.map(mark => ({ ...mark, x: byId.get(mark.id)!.x, y: byId.get(mark.id)!.y, screenRadius: byId.get(mark.id)!.screenRadius }));
}

/**
 * Hold every drawn sphere's marks to the rule: the codes on every sphere; the drawing, at full strength, on every sphere
 * at least the rule's full radius on screen; and none on a sphere under its least radius. Between, the marks come in.
 */
function holdMarks(drawn: Awaited<ReturnType<typeof marked>>, facts: Facts, wrappersOff: boolean): void {
  for (const sphere of drawn) {
    const want = expectedMarks(facts.get(sphere.id), wrappersOff);
    expect.soft(sphere.ringEnabled ? sphere.ringCode : 0, `${sphere.id}'s backing ring`).toBe(want.ring);
    if (sphere.screenRadius >= BACKING_FULL_RADIUS) {
      expect.soft(sphere.rim, `${sphere.id}'s rim, ${sphere.screenRadius.toFixed(1)} px in radius`).toBe(want.rim ? "documented" : "none");
      if (want.rim) expect.soft(sphere.rimWidth, `${sphere.id}'s rim is a line of 1 to 2 px`).toBeGreaterThanOrEqual(1);
      expect.soft(sphere.ringDrawn, `${sphere.id}'s ring is drawn on a sphere that carries it`).toBe(want.ring > 0);
      if (want.ring) expect.soft(sphere.ringWidth).toBeGreaterThanOrEqual(1);
    } else if (sphere.screenRadius * SILHOUETTE < BACKING_LEAST_RADIUS) {
      expect.soft(sphere.rim === "documented" || sphere.ringDrawn, `${sphere.id}, ${sphere.screenRadius.toFixed(1)} px in radius, is too small to carry a mark`).toBe(false);
    }
  }
}

const legendRow = (page: Page, label: string) => page.locator("#spatial-legend .legend-row").filter({ hasText: new RegExp(`^${label}$`) });

test("the subject that is both, a test-backed sphere and a documented one wear the right marks (Edge and ring)", async ({ page }) => {
  test.setTimeout(150_000);
  await observeGraph(page);
  await seed(page);
  const facts = await expectedFacts(page);
  expect(facts.get(SUBJECT), "palette.ts is both test-backed and documented").toMatchObject({ tested: true, documented: true });
  // The two witnesses, each of one kind of backing alone, pinned beside the subject, so that all three are asked about
  // and stand as spheres of their own at the default of zero hops.
  const tested = witness(facts, { tested: true, documented: false }, "test-backed and not documented");
  const documented = witness(facts, { tested: false, documented: true }, "documented and not test-backed");
  await page.goto(`/?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, perspective: "3d", spatialLayout: "flow", selectedNodeId: SUBJECT,
    filters: { showCode: true, showTests: true, showAssets: false, showDocs: false, showUnsupported: true },
    pinSet: { entries: [{ nodeId: tested, symbol: "*" }, { nodeId: documented, symbol: "*" }] } })}`);
  await settled(page, "palette.ts and the two witnesses in 3D");
  const witnesses = [[SUBJECT, "the subject, both"], [tested, "test-backed only"], [documented, "documented only"]] as const;
  await expect.poll(async () => (await marked(page)).find(sphere => sphere.id === SUBJECT)?.ringCode, { message: "the subject's tests ring" }).toBe(1);
  const drawn = await marked(page);
  // Each witness stands large enough to carry its marks at full strength, or the case says which did not and its size.
  for (const [id, label] of witnesses) {
    const sphere = drawn.find(one => one.id === id);
    expect(sphere, `${label}, ${id}, is drawn as a sphere`).toBeDefined();
    expect(sphere!.screenRadius, `${label}, ${id}, is ${sphere!.screenRadius.toFixed(1)} px in radius, large enough to carry its marks at full strength`).toBeGreaterThanOrEqual(BACKING_FULL_RADIUS);
  }
  holdMarks(drawn, facts, false);
  // The key draws what the picture draws.
  await expect(legendRow(page, "Test-backed")).toHaveCount(1);
  await expect(legendRow(page, "Documented").locator(".spatial-legend-sample")).toHaveClass(/--documented(?!-)/);
});

test("with Show Tests off or Show Docs on/off, Documented and Test-backed marks stay intact and pressing a marked sphere brings no file of a switched-off kind", async ({ page }) => {
  test.setTimeout(240_000);
  await observeGraph(page);
  await seed(page);
  for (const filters of [{ showTests: false, showDocs: false }, { showTests: true, showDocs: true }]) {
    const facts = await expectedFacts(page);
    const tested = witness(facts, { tested: true, documented: false }, "test-backed and not documented");
    await page.goto(`/?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, perspective: "3d", spatialLayout: "flow", selectedNodeId: SUBJECT,
      filters: { showCode: true, showTests: filters.showTests, showAssets: false, showDocs: filters.showDocs, showUnsupported: true },
      pinSet: { entries: [{ nodeId: tested, symbol: "*" }] } })}`);
    await settled(page, `tests ${filters.showTests}, docs ${filters.showDocs}`);
    const switchedOff = async (): Promise<string[]> => (await renderedNodes(page)).map(sphere => sphere.id)
      .filter(id => (!filters.showDocs && (id.startsWith("related:") || facts.get(id)?.kind === "document")) || (!filters.showTests && /(^|\/)(tests?|__tests__)\/|\.(test|spec)\.[jt]sx?$/.test(id)));
    expect(await switchedOff(), "no file of a switched-off kind before any press").toEqual([]);
    const drawn = await marked(page);
    holdMarks(drawn, facts, false);
    // The subject and up to three marked neighbours, each large enough to wear its marks and under the pointer at its centre.
    const candidates = drawn.filter(sphere => (sphere.rim === "documented" || sphere.ringDrawn) && sphere.screenRadius >= BACKING_FULL_RADIUS)
      .sort((a, b) => Number(b.id === SUBJECT) - Number(a.id === SUBJECT) || b.screenRadius - a.screenRadius).slice(0, 4);
    expect(candidates.map(sphere => sphere.id), "the subject wears its marks").toContain(SUBJECT);
    let pressed = 0;
    for (const target of candidates) {
      const now = (await marked(page)).find(sphere => sphere.id === target.id);
      if (!now) continue;
      const [centre, onRing] = await rayAt(page, [{ x: now.x, y: now.y }, { x: now.x + now.screenRadius + 1.5 * now.ringWidth + now.ringWidth / 2, y: now.y }]);
      if (centre.pick !== target.id || !centre.canvas) continue;
      // The ring is no hit target of its own: a press on it takes whatever stands there, never the sphere it rings.
      if (now.ringDrawn) expect(onRing.pick, `a press on ${target.id}'s ring does not take the sphere`).not.toBe(target.id);
      await page.mouse.click(now.x, now.y);
      pressed++;
      await settled(page, `after pressing ${target.id}`);
      expect(await switchedOff(), `pressing ${target.id} brings no file of a switched-off kind`).toEqual([]);
    }
    expect(pressed, "at least the subject and one marked neighbour were pressed").toBeGreaterThanOrEqual(2);
  }
});

test("at a past moment of the history, spheres honestly wear that moment's own Test-backed rings and Documented rims", async ({ page }) => {
  test.setTimeout(150_000);
  await observeGraph(page);
  await seed(page);
  const { timeline, commits } = await loadHistoryTimeline(page, "/samples/history/");
  const facts = await expectedFacts(page, "/samples/history/");
  expect([...facts.values()].some(fact => fact.tested || fact.documented), "the history sample has backed files today").toBe(true);
  // Today, the control: the sample's backed files wear their marks.
  await page.goto(subjectIn3d(DEFAULT_FILTERS, "/samples/history/", null));
  await settled(page, "the history sample today");
  const today = await marked(page);
  expect(today.some(sphere => sphere.rim === "documented" || sphere.ringEnabled), "today some sphere wears a mark").toBe(true);
  // Step 1 (a past moment before today): backing marks are computed honestly from step 1's own edges and docLinks!
  const step1Shape = seek(timeline, 1);
  const step1Graph = snapshotGraphOf(step1Shape);
  const step1NodesById = new Map(step1Graph.nodes.map(n => [n.id, n]));
  const step1Tests = buildTestCoverageMap(step1Graph, resolveLinkEndpoint, step1NodesById);
  const step1Docs = buildDocCoverageMap(step1Graph, resolveLinkEndpoint, step1NodesById, relatedDocLinksOf(step1Shape));
  const step1Facts: Facts = new Map(step1Graph.nodes.map(node => {
    const kind = (node.archetype || "").toLowerCase();
    return [node.id, {
      tested: kind !== "test" && !!step1Tests.get(node.id)?.length,
      documented: kind !== "related-doc" && kind !== "document" && !!step1Docs.get(node.id)?.length,
      kind,
      symbols: node.symbolCount ?? 0
    }];
  }));
  await page.goto(subjectIn3d(DEFAULT_FILTERS, "/samples/history/", null, commits[1].id));
  await settled(page, "the history sample's first step");
  await expect(page.locator("#graph-svg")).toHaveAttribute("data-history-step", "1");
  const past = await marked(page);
  expect(past.length, "the moment draws spheres").toBeGreaterThan(0);
  const mainAt1 = past.find(sphere => sphere.id === "src/app/main.ts");
  expect(mainAt1, "main.ts stands at step 1").toBeDefined();
  expect(mainAt1!.ringCode, "main.ts wears its Test-backed ring at step 1").toBe(1);
  expect(mainAt1!.rim, "main.ts wears its Documented rim at step 1 (docs/design.md)").toBe("documented");
  const legacyAt1 = past.find(sphere => sphere.id === "lib/legacy.ts");
  expect(legacyAt1?.rim, "lib/legacy.ts wears its Documented rim at step 1 (docs/old-notes.md)").toBe("documented");
  holdMarks(past, step1Facts, false);
  await expect(legendRow(page, "Test-backed")).toHaveCount(1);
  await expect(legendRow(page, "Documented")).toHaveCount(1);
});

test("with Group Wrappers Off, where a ring means more, no ring of backing is drawn and the documented keep their rim", async ({ page }) => {
  test.setTimeout(150_000);
  await observeGraph(page);
  await seed(page, "off");
  await page.goto(subjectIn3d(DEFAULT_FILTERS));
  const facts = await expectedFacts(page);
  await settled(page, "wrappers off");
  const drawn = await marked(page);
  expect(drawn.filter(sphere => sphere.ringEnabled).map(sphere => sphere.id), "no ring of backing").toEqual([]);
  holdMarks(drawn, facts, true);
  expect(drawn.find(sphere => sphere.id === SUBJECT)?.rim, "the documented subject keeps its rim").toBe("documented");
  await expect(legendRow(page, "Test-backed")).toHaveCount(0);
  await expect(legendRow(page, "Documented").locator(".spatial-legend-sample")).toHaveClass(/--documented(?!-)/);
});
