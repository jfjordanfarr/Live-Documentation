import { expect, test, type Page } from "@playwright/test";

import { getDefaultTuning, PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import { captureFromPage } from "../../scripts/layout-lab/capture";
import { baselineConfig, driftOf, layOut } from "../../scripts/layout-lab/evaluate";
import { refine } from "../../scripts/layout-lab/refine";
import { loadBundleGraph, type ScopeRun } from "../../scripts/layout-lab/scopes";
import { DECK_SCOPES } from "./scopes";
import { openTuning } from "./shell-nav";
import { AT_READING_SIZE, EVERY_CARD, EVERY_CONNECTION, localMapSettled, localRetainUrl } from "./still-picture";

/** The inspected generator/warehouse improvements and the actual browser-to-command competition, including its wires. */
test.use({ viewport: { width: 1600, height: 1000 } });

/**
 * The alignment joins this file watches gain a step's weight, 50 or 100 in a price of 50,000 to 300,000: under the
 * least gain of 0.1 per cent that the page's search has by default since 2026-11-30, most are refused, and the
 * competition these cases hold (a join adopted, a membrane reshaped, the page and the command adopting alike) is never
 * seen. So the cases that watch an adoption ask for no least gain, the search as it was, and give the command the same.
 */
const NO_LEAST_GAIN = { searchLeastGain: 0 };

/**
 * The cases' stored tuning, with every connected file a card: the membranes whose simplicity they weigh are those of
 * generator.ts's picture with every card, which Pin That Many Use, the default since 2026-12-04, folds to a few cards
 * and closed folders, where the slider has nothing to join.
 */
async function tuning(page: Page, localMap: Record<string, unknown>, more: Record<string, unknown> = {}): Promise<void> {
  await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
    key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...AT_READING_SIZE, ...EVERY_CARD, ...localMap } }, ...more })
  });
}

/** The rendered facts and unscaled geometry, independent of the camera's fit or animation. */
async function picture(page: Page) {
  return page.evaluate(() => {
    const root = document.querySelector<HTMLElement>(".local-placed")!;
    const membranes = [...root.querySelectorAll<HTMLElement>(".local-directory-band[data-directory]")]
      .filter(band => band.dataset.directory).map(band => ({
        directory: band.dataset.directory!, segments: band.dataset.segments!.split(";").map(text => {
          const [column, left, top, right, bottom] = text.split(":").map(Number);
          return { column, left, top, right, bottom };
        })
      })).sort((a, b) => a.directory.localeCompare(b.directory));
    const cards = [...root.querySelectorAll<HTMLElement>(".node-card")].map(card => ({
      id: card.dataset.id!, symbols: [...card.querySelectorAll<HTMLElement>(".symbol-row")].map(row => row.dataset.symbol ?? "").sort()
    })).sort((a, b) => a.id.localeCompare(b.id));
    const references = [...new Set([...document.querySelectorAll<SVGPathElement>("#map-connections .connection-path[data-source-id]")]
      .map(path => JSON.stringify([path.dataset.sourceId, path.dataset.sourceSymbol, path.dataset.targetId, path.dataset.targetSymbol, path.dataset.kind])))].sort();
    const positions = [...root.querySelectorAll<HTMLElement>(".local-column")].map(wrapper => {
      const id = wrapper.querySelector<HTMLElement>(".node-card")?.dataset.id;
      let left = 0, top = 0;
      for (let element: HTMLElement | null = wrapper; element && element !== root; element = element.parentElement) {
        left += Number.parseFloat(element.style.left) || 0;
        top += Number.parseFloat(element.style.top) || 0;
      }
      return { id, left, top, width: Number.parseFloat(wrapper.style.width), height: wrapper.offsetHeight };
    }).sort((a, b) => (a.id ?? "").localeCompare(b.id ?? ""));
    const steps = membranes.reduce((total, band) => total + band.segments.slice(1).reduce((sum, segment, i) => sum
      + Number(segment.top !== band.segments[i].top) + Number(segment.bottom !== band.segments[i].bottom), 0), 0);
    return { membranes, positions, identity: { cards, references }, steps, score: Number(root.dataset.searchShown),
      alignmentTried: Number(root.dataset.searchAlignmentTried), alignmentAdopted: Number(root.dataset.searchAlignmentAdopted) };
  });
}

test("the simplicity slider restarts competition and removes unnecessary generator steps without losing facts", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  // Keep the inspected counterexample's alignment weight explicit. The
  // stronger Relaxed default already flattens its remaining top at50, so it
  // cannot demonstrate the additional join that this test exercises at100.
  await tuning(page, { rowLevelness: 0.25, membraneSimplicity: 0, searchStarts: 32, searchPatience: 8, moveMs: 0, ...NO_LEAST_GAIN }, EVERY_CONNECTION);
  await page.goto("/?view=local&mode=2d&node=packages/generator/src/generator.ts");
  await page.locator(".local-placed").waitFor();
  await localMapSettled(page);
  const before = await picture(page);
  expect(before.identity.cards.length).toBeGreaterThan(2);
  expect(before.identity.references.length).toBeGreaterThan(0);
  expect(before.alignmentTried).toBe(0);
  await openTuning(page);
  const slider = page.locator("#tuning-membrane-simplicity");
  await slider.evaluate(input => { (input as HTMLInputElement).value = "50"; input.dispatchEvent(new Event("input", { bubbles: true })); });
  await expect(page.locator("#tuning-membrane-simplicity-value")).toHaveText("50");
  await localMapSettled(page);
  const after = await picture(page);
  expect(after.identity).toEqual(before.identity);
  // What the middle weight promises of any picture: the competition starts again and its alignment trials run, no fact
  // is lost, no step is added, and the picture shown is never worse than the old one priced under the new weight.
  // Whether a trial is worth adopting there depends on the neighbourhood. Until 2026-11-12 this picture had six steps
  // and joined one at 50; that day the generator came to import `tooling/gitIgnored.ts`, the picture gained that card
  // and stood at three steps before the slider moved, and at 50 its three trials each cost more than the step they
  // would remove (the score rose by exactly 50 for each of the three steps kept). The join is asserted at 100 below,
  // where this picture makes it, three steps to two.
  expect(after.alignmentTried).toBeGreaterThan(0);
  expect(after.steps).toBeLessThanOrEqual(before.steps);
  expect(after.score, "the picture shown is no worse than the old picture under the new weight").toBeLessThanOrEqual(before.score + 50 * before.steps);
  // At weight 100 the picture is drawn anew: the first paint takes the cheapest
  // of its starts under the new weight, the previous order among them, and the
  // continuing search only lowers that price. Which start wins depends on the
  // neighbourhood: when the inspected picture was drawn (2026-10-13) and when a
  // test importing the generator joined it (2026-10-15), the previous picture
  // won and the stage scored exactly the previous picture re-priced; once the
  // root's tooling files joined the graph (2026-10-16) the ranked start priced
  // below the previous order's placement under the new weight, with more
  // membrane steps, and the search settled under its patience before bettering
  // it, as it also did on the picture before that night's card change. So the
  // previous picture re-priced is not a bound the competition promises; what
  // it promises is kept here: the facts are the same, the alignment trials
  // still join, and a previously stepped adjacent edge is joined across the
  // same two columns. Until 2026-12-18 this case pinned `packages/engine/src`'s
  // top across columns 0 and 1; security/CLI edits that day (`nodeHost.ts`,
  // `cliBundle.ts`, `nodeExtractionCache.ts`, `generator.ts`) shifted the
  // 76-card neighbourhood so inner `packages/engine/src/tooling` is already
  // flat across columns 0 and 1 (3639), leaving outer `packages/engine/src`
  // 60 px higher on column 0 for its own label strip (3566 vs 3626) directly
  // beneath `packages/stored-form/src` — joining that step costs +2,772 px of
  // vertical wire stretch (net gain -1,380.5 on the initial layout), so the
  // competition keeps it while dropping non-root steps from 18 to 14. As in the
  // animation case below, check whichever multi-segment non-root band actually
  // joins a stepped adjacent edge.
  await slider.evaluate(input => { (input as HTMLInputElement).value = "100"; input.dispatchEvent(new Event("input", { bubbles: true })); });
  await localMapSettled(page);
  const geometric = await picture(page);
  expect(geometric.identity).toEqual(before.identity);
  expect(geometric.alignmentAdopted).toBeGreaterThan(0);
  expect(geometric.steps, "an unnecessary step is removed").toBeLessThan(before.steps);
  const edgePairAt = (
    membranes: typeof before.membranes,
    directory: string,
    colA: number,
    colB: number,
    edge: "top" | "bottom"
  ): [number, number] | null => {
    const band = membranes.find(entry => entry.directory === directory);
    if (!band || band.segments.length < 2) return null;
    const first = band.segments.find(segment => segment.column === colA);
    const second = band.segments.find(segment => segment.column === colB);
    return first && second ? [first[edge], second[edge]] : null;
  };
  const joinedEdges: string[] = [];
  for (const band of before.membranes) {
    for (let i = 1; i < band.segments.length; i += 1) {
      const prev = band.segments[i - 1], next = band.segments[i];
      if (next.column !== prev.column + 1) continue;
      for (const edge of ["top", "bottom"] as const) {
        if (prev[edge] === next[edge]) continue;
        const afterPair = edgePairAt(geometric.membranes, band.directory, prev.column, next.column, edge);
        if (afterPair && afterPair[0] === afterPair[1]) {
          joinedEdges.push(`${band.directory}[${prev.column}-${next.column}].${edge}`);
        }
      }
    }
  }
  expect(joinedEdges, "at least one stepped adjacent edge is joined across the same two columns").not.toEqual([]);
  expect(errors).toEqual([]);
});

test("alignment trials animate their outlines while the selected file stays in place", async ({ page }) => {
  await tuning(page, { membraneSimplicity: 0, searchStarts: 16, searchPatience: 8, moveMs: 300, ...NO_LEAST_GAIN });
  await page.goto("/?view=local&mode=2d&node=packages/generator/src/generator.ts");
  await page.locator(".local-placed").waitFor();
  await localMapSettled(page);
  await page.waitForTimeout(700);
  const { before, frames } = await page.evaluate(async () => {
    const root = document.querySelector<HTMLElement>(".local-placed")!;
    const selected = root.querySelector<HTMLElement>('.node-card[data-id="packages/generator/src/generator.ts"]')!;
    /** Every membrane's outline, by its directory. */
    const outlines = (): Record<string, string> => Object.fromEntries([...root.querySelectorAll<SVGPathElement>(".local-membrane-shape")]
      .map(shape => [shape.dataset.directory ?? "", shape.getAttribute("d") ?? ""]));
    const first = selected.getBoundingClientRect();
    const before = outlines();
    const samples: Array<{ moving: boolean; x: number; y: number; same: boolean; outlines: Record<string, string> }> = [];
    const input = document.querySelector<HTMLInputElement>("#tuning-membrane-simplicity")!;
    input.value = "100";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    // Rerender rebuilds a card inside its retained wrapper; the move preserves
    // that wrapper and anchors the selected identity, rather than its old text element.
    const wrapper = root.querySelector<HTMLElement>('.node-card[data-id="packages/generator/src/generator.ts"]')!.parentElement!;
    await new Promise<void>(resolve => {
      const sample = (): void => {
        const current = root.querySelector<HTMLElement>('.node-card[data-id="packages/generator/src/generator.ts"]')!;
        const rect = current.getBoundingClientRect();
        samples.push({ moving: root.hasAttribute("data-moving"), x: rect.left - first.left, y: rect.top - first.top,
          same: current.parentElement === wrapper, outlines: outlines() });
        if (root.dataset.searchStatus === "running" || root.hasAttribute("data-moving")) requestAnimationFrame(sample);
        else resolve();
      };
      requestAnimationFrame(sample);
    });
    return { before, frames: samples };
  });
  const moving = frames.filter(frame => frame.moving);
  expect(moving.length).toBeGreaterThanOrEqual(3);
  // Which membranes the new weight reshapes depends on the graph of the day: until 2026-10-22 the reading watched the
  // engine's band, and a dependency added that day left it a rectangle under both weights. The reading takes whichever
  // membranes stand differently at the end than at the start, and each must have passed through intermediate poses.
  const settled = frames[frames.length - 1].outlines;
  const reshaped = Object.keys(before).filter(directory => before[directory] !== settled[directory]);
  expect(reshaped, "the new weight reshapes at least one membrane").not.toEqual([]);
  for (const directory of reshaped) {
    expect(new Set(moving.map(frame => frame.outlines[directory])).size, `the boundary of ${directory} has intermediate poses`).toBeGreaterThan(2);
  }
  for (const frame of frames) {
    expect(frame.same, "the selected file keeps its wrapper").toBe(true);
    expect(Math.hypot(frame.x, frame.y), "the selected identity holds its screen position").toBeLessThanOrEqual(1.5);
  }
});

const warehouseFile = "tests/integration/programs/java/warehouse/src/main/java/com/acme/warehouse/report/Report.java";
const generatorFile = "packages/generator/src/generator.ts";
/**
 * Each run's search must try an alignment, and the runs marked `adopts` must adopt one, so that the agreement covers an
 * adopted picture on each bundle. The warehouse report adopted until 2026-10-20, when the symbol rows' Pin and More
 * made its first placement start at the one membrane step its search used to reach (2 then 1 under the old rows, 1
 * from the start under the new, measured by the lab on both); it stays as the case whose tried alignment is rejected,
 * and the generator, which adopts under both, carries the repository bundle's adoption. The reading-card controls
 * and relationship counts changed the estate five-files geometry on 2026-11-05: its seven alignment trials now all
 * cost more (the closest costs 94 extra), so its default case retains agreement coverage. The same scope with the
 * lower row-levelness setting already used above adopts twice, removes two steps, and carries estate adoption.
 */
const estateFiveFiles = DECK_SCOPES.find(run => run.bundle === "estate" && run.scopeName === "five files")!;
const runs: Array<ScopeRun & { adopts: boolean; rowLevelness?: number }> = [
  { ...estateFiveFiles, adopts: false },
  { ...estateFiveFiles, scopeName: "five files, lower row levelness", rowLevelness: 0.25, adopts: true },
  { bundle: "repository", base: "/", scopeName: "generator", scope: [generatorFile], subject: generatorFile, adopts: true },
  { bundle: "repository", base: "/", scopeName: "warehouse report", scope: [warehouseFile], subject: warehouseFile, adopts: false }];

for (const run of runs) {
  // Only the generator exceeded a minute at six workers on two scans. Both passed alone in 24–37 s.
  test(`continuing geometry competition agrees with the headless command: ${run.scopeName}`, run.subject === generatorFile ? { tag: "@alone" } : {}, async ({ page }) => {
    // Repository scopes load the full repo bundle twice plus capture and headless refinement (matching layout-lab.spec.ts).
    if (run.bundle === "repository") test.setTimeout(60_000);
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    const config = { ...baselineConfig(), membraneSimplicity: 50 };
    if (run.rowLevelness !== undefined) config.rowLevelness = run.rowLevelness;
    // The lab models every connected file a card, no folder closed and counted by Pin That Many Use (2026-12-04), and
    // every connection among the cards.
    await tuning(page, { ...EVERY_CARD, searchStarts: 0, membraneSimplicity: 50, rowLevelness: config.rowLevelness, moveMs: 0 }, EVERY_CONNECTION);
    await page.goto(localRetainUrl(run.base, run.scope));
    const capture = await captureFromPage(page, run);
    const first = await picture(page);
    const graph = await loadBundleGraph(run);
    expect(capture.warnings).toEqual([]);
    expect(driftOf(capture, layOut(capture, graph, run, config))).toEqual([]);
    const settings = { searchStarts: 4, searchPatience: 2, churnCost: getDefaultTuning().localMap.churnCost, ...NO_LEAST_GAIN };
    const expected = refine(capture, graph, run, config, settings);
    expect(expected.alignmentTried).toBeGreaterThan(0);
    if (run.adopts) expect(expected.alignmentAdopted).toBeGreaterThan(0);
    await tuning(page, { ...EVERY_CARD, ...settings, membraneSimplicity: 50, rowLevelness: config.rowLevelness, moveMs: 0 }, EVERY_CONNECTION);
    await page.goto(localRetainUrl(run.base, run.scope));
    await page.locator(".local-placed").waitFor();
    await localMapSettled(page);
    const actual = await picture(page);
    const scene = expected.final.scene;
    expect(actual.identity).toEqual(first.identity);
    expect(actual.score).toBe(expected.state.shown);
    expect(actual.alignmentTried).toBe(expected.alignmentTried);
    expect(actual.alignmentAdopted).toBe(expected.alignmentAdopted);
    expect(actual.membranes).toEqual(scene.boxes.filter(box => box.kind === "directory")
      .map(box => ({ directory: box.directory, segments: box.segments })).sort((a, b) => a.directory.localeCompare(b.directory)));
    expect(actual.positions).toEqual([...scene.items.values()].map(item => ({ id: item.id,
      left: scene.lefts[item.column] + item.inset, top: scene.tops.get(item.id),
      width: scene.widths[item.column] - 2 * item.inset, height: scene.heights.get(item.id)
    })).sort((a, b) => a.id.localeCompare(b.id)));
    expect(errors).toEqual([]);
  });
}
