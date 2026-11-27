import { expect, test, type Page } from "@playwright/test";

import { buildDocCoverageMap, buildTestCoverageMap, resolveLinkEndpoint } from "../../packages/explorer/src/client/graph-helpers";
import { compressSnapshot, DEFAULT_SNAPSHOT } from "../../packages/explorer/src/client/persistence/compressed-url-state";
import { PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import type { BackingMarks, GroupWrappers } from "../../packages/explorer/src/client/types";
import { BACKING_LEAST_RADIUS } from "../../packages/explorer/src/client/views/forceGraphBackingMarks";
import { explorerGraphOf } from "../../packages/explorer/src/shared/graph";
import type { StaticExplorerData } from "../../packages/explorer/src/shared/staticExplorerData";
import { cameToRest, observeGraph, rayAt, renderedBacking, renderedNodes } from "./force-graph-observation";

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

interface Filters { showTests: boolean; showRelatedDocs: boolean; showCitingDocs: boolean }
const DEFAULT_FILTERS: Filters = { showTests: true, showRelatedDocs: false, showCitingDocs: false };

/** The saved tuning: the suite's still Local Map search, and the choices of the case. */
async function seed(page: Page, choice: BackingMarks, groupWrappers?: GroupWrappers): Promise<void> {
  await page.addInitScript(([key, version, backingMarks, wrappers]) => {
    localStorage.setItem(key, JSON.stringify({ version, tuning: { localMap: { searchStarts: 0, arrival: "reading", backingMarks },
      ...(wrappers ? { forceGraph: { groupWrappers: wrappers } } : {}) } }));
  }, [PERSISTED_UI_KEY, PERSISTED_UI_VERSION, choice, groupWrappers ?? null] as const);
}

/** The subject in 3D at one hop, where its neighbours stand free as spheres of their own; a moment of a sample whole. */
const subjectIn3d = (filters: Filters, base = "/", subject: string | null = SUBJECT, commit: string | null = null): string => `${base}?s=${compressSnapshot({
  ...DEFAULT_SNAPSHOT, perspective: "3d", spatialLayout: "connections", selectedNodeId: subject,
  filters: { showTests: filters.showTests, showAssets: false, showRelatedDocs: filters.showRelatedDocs, showCitingDocs: filters.showCitingDocs },
  ...(subject ? { layout: { forceGraph: { hops: 1 } } } : {}),
  ...(commit || !subject ? { openDirectories: new Set([""]) } : {}), ...(commit ? { commit } : {})
})}`;

/** What backs each file, by the 2D cards' own maps over the bundle: tested unless a test, documented unless a document. */
async function expectedFacts(page: Page, base = "/"): Promise<Map<string, { tested: boolean; documented: boolean }>> {
  const bundle = await (await page.request.get(`${base}explorer-data.json`)).json() as StaticExplorerData;
  const graph = explorerGraphOf(bundle.graph), nodesById = new Map(graph.nodes.map(node => [node.id, node]));
  const tests = buildTestCoverageMap(graph, resolveLinkEndpoint, nodesById), docs = buildDocCoverageMap(bundle.relatedDocLinks);
  return new Map(graph.nodes.map(node => {
    const kind = (node.archetype || "").toLowerCase();
    return [node.id, { tested: kind !== "test" && !!tests.get(node.id)?.length, documented: kind !== "related-doc" && kind !== "document" && !!docs.get(node.id)?.length }];
  }));
}

/** The rule, written out: the ring's code (1 tests, 2 documentation, 3 both) and whether the documentation's rim is drawn. */
function expectedMarks(facts: { tested: boolean; documented: boolean } | undefined, choice: BackingMarks, wrappersOff: boolean): { rim: boolean; ring: number } {
  if (!facts) return { rim: false, ring: 0 };
  if (wrappersOff) return { rim: facts.documented, ring: 0 };
  if (choice === "rings") return { rim: false, ring: (facts.tested ? 1 : 0) + (facts.documented ? 2 : 0) };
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

/** Hold every drawn sphere's marks to the rule: the codes on every sphere, and the drawing on every sphere clearly large or small enough. */
function holdMarks(drawn: Awaited<ReturnType<typeof marked>>, facts: Map<string, { tested: boolean; documented: boolean }>, choice: BackingMarks, wrappersOff: boolean): void {
  for (const sphere of drawn) {
    const want = expectedMarks(facts.get(sphere.id), choice, wrappersOff);
    expect.soft(sphere.ringEnabled ? sphere.ringCode : 0, `${sphere.id}'s backing ring under ${choice}`).toBe(want.ring);
    if (sphere.screenRadius >= BACKING_LEAST_RADIUS + .5) {
      expect.soft(sphere.rim, `${sphere.id}'s rim under ${choice}, ${sphere.screenRadius.toFixed(1)} px in radius`).toBe(want.rim ? "documented" : "none");
      if (want.rim) expect.soft(sphere.rimWidth, `${sphere.id}'s rim is a line of 1 to 2 px`).toBeGreaterThanOrEqual(1);
      expect.soft(sphere.ringDrawn, `${sphere.id}'s ring is drawn on a sphere that carries it`).toBe(want.ring > 0);
      if (want.ring) expect.soft(sphere.ringWidth).toBeGreaterThanOrEqual(1);
    } else if (sphere.screenRadius < BACKING_LEAST_RADIUS - .5) {
      expect.soft(sphere.rim === "documented" || sphere.ringDrawn, `${sphere.id}, ${sphere.screenRadius.toFixed(1)} px in radius, is too small to carry a mark`).toBe(false);
    }
  }
}

/** Choose Backing Marks in Tuning, as a person does: one lever for both maps. */
async function choose(page: Page, choice: BackingMarks): Promise<void> {
  await page.locator("#tuning-backing-marks").evaluate((select, value) => {
    (select as HTMLSelectElement).value = value; select.dispatchEvent(new Event("change", { bubbles: true }));
  }, choice);
  await expect(page.locator("html")).toHaveAttribute("data-backing-marks", choice);
}

const legendRow = (page: Page, label: string) => page.locator("#spatial-legend .legend-row").filter({ hasText: new RegExp(`^${label}$`) });

test("the subject that is both, a test-backed sphere and a documented one wear the right marks under each choice", async ({ page }) => {
  test.setTimeout(150_000);
  await observeGraph(page);
  await seed(page, "edge");
  await page.goto(subjectIn3d(DEFAULT_FILTERS));
  const facts = await expectedFacts(page);
  expect(facts.get(SUBJECT), "palette.ts is both test-backed and documented").toEqual({ tested: true, documented: true });
  await settled(page, "palette.ts in 3D");
  for (const choice of ["edge", "rings", "edge"] as const) {
    await choose(page, choice);
    await expect.poll(async () => (await marked(page)).find(sphere => sphere.id === SUBJECT)?.ringCode, { message: `the subject's ring under ${choice}` }).toBe(choice === "rings" ? 3 : 1);
    const drawn = await marked(page);
    const kinds = (want: { tested: boolean; documented: boolean }) => drawn.filter(sphere => {
      const own = facts.get(sphere.id);
      return own?.tested === want.tested && own.documented === want.documented && sphere.screenRadius >= BACKING_LEAST_RADIUS + .5;
    }).map(sphere => sphere.id);
    expect(kinds({ tested: true, documented: true }), "the subject, large enough to carry both").toContain(SUBJECT);
    expect(kinds({ tested: true, documented: false }).length, "a test-backed sphere only, large enough to carry its ring").toBeGreaterThan(0);
    expect(kinds({ tested: false, documented: true }).length, "a documented sphere only, large enough to carry its mark").toBeGreaterThan(0);
    holdMarks(drawn, facts, choice, false);
    // The key draws what the picture draws.
    await expect(legendRow(page, "Test-backed")).toHaveCount(1);
    await expect(legendRow(page, "Documented").locator(".spatial-legend-sample")).toHaveClass(choice === "rings" ? /--documented-ring/ : /--documented(?!-)/);
  }
});

test("with Show Tests off, and with all three switches off, a press on a marked sphere brings no file of a switched-off kind", async ({ page }) => {
  test.setTimeout(240_000);
  await observeGraph(page);
  await seed(page, "edge");
  for (const filters of [{ ...DEFAULT_FILTERS, showTests: false }, { showTests: false, showRelatedDocs: false, showCitingDocs: false }]) {
    await page.goto(subjectIn3d(filters));
    const facts = await expectedFacts(page);
    await settled(page, `tests ${filters.showTests}, documents ${filters.showRelatedDocs}/${filters.showCitingDocs}`);
    const switchedOff = async (): Promise<string[]> => (await renderedNodes(page)).map(sphere => sphere.id)
      .filter(id => id.startsWith("related:") || (!filters.showTests && /(^|\/)(tests?|__tests__)\/|\.(test|spec)\.[jt]sx?$/.test(id)));
    expect(await switchedOff(), "no file of a switched-off kind before any press").toEqual([]);
    const drawn = await marked(page);
    holdMarks(drawn, facts, "edge", false);
    // The subject and up to three marked neighbours, each large enough to wear its marks and under the pointer at its centre.
    const candidates = drawn.filter(sphere => (sphere.rim === "documented" || sphere.ringDrawn) && sphere.screenRadius >= 8)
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

test("at a past moment of the history no sphere wears a mark, and today the sample's marked files do", async ({ page }) => {
  test.setTimeout(150_000);
  await observeGraph(page);
  await seed(page, "edge");
  const data = await (await page.request.get("/samples/history/explorer-data.json")).json() as { history: { file: string } };
  const sequence = await (await page.request.get(`/samples/history/${data.history.file}`)).json() as { steps: Array<{ commit: { id: string } }> };
  const facts = await expectedFacts(page, "/samples/history/");
  expect([...facts.values()].some(fact => fact.tested || fact.documented), "the history sample has backed files today").toBe(true);
  // Today, the control: the sample's backed files wear their marks.
  await page.goto(subjectIn3d(DEFAULT_FILTERS, "/samples/history/", null));
  await settled(page, "the history sample today");
  const today = await marked(page);
  expect(today.some(sphere => sphere.rim === "documented" || sphere.ringEnabled), "today some sphere wears a mark").toBe(true);
  // A moment before today: nothing.
  await page.goto(subjectIn3d(DEFAULT_FILTERS, "/samples/history/", null, sequence.steps[0].commit.id));
  await settled(page, "the history sample's first step");
  await expect(page.locator("#graph-svg")).toHaveAttribute("data-history-step", /\d/);
  const past = await marked(page);
  expect(past.length, "the moment draws spheres").toBeGreaterThan(0);
  expect(past.filter(sphere => sphere.rim === "documented" || sphere.ringEnabled).map(sphere => sphere.id), "at a past moment no mark").toEqual([]);
  await expect(legendRow(page, "Test-backed")).toHaveCount(0);
  await expect(legendRow(page, "Documented")).toHaveCount(0);
});

test("with Group Wrappers Off, where a ring means more, no ring of backing is drawn and the documented keep their rim", async ({ page }) => {
  test.setTimeout(150_000);
  await observeGraph(page);
  for (const choice of ["edge", "rings"] as const) {
    await page.context().clearCookies();
    await seed(page, choice, "off");
    await page.goto(subjectIn3d(DEFAULT_FILTERS));
    const facts = await expectedFacts(page);
    await settled(page, `wrappers off, ${choice}`);
    const drawn = await marked(page);
    expect(drawn.filter(sphere => sphere.ringEnabled).map(sphere => sphere.id), `no ring of backing under ${choice}`).toEqual([]);
    holdMarks(drawn, facts, choice, true);
    expect(drawn.find(sphere => sphere.id === SUBJECT)?.rim, "the documented subject keeps its rim").toBe("documented");
    await expect(legendRow(page, "Test-backed")).toHaveCount(0);
    await expect(legendRow(page, "Documented").locator(".spatial-legend-sample")).toHaveClass(/--documented(?!-)/);
  }
});
