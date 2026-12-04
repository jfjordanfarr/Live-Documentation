import { expect, test, type Page } from "@playwright/test";

import { getDefaultTuning, PERSISTED_UI_KEY, PERSISTED_UI_VERSION } from "../../packages/explorer/src/client/persistence/local-storage";
import type { StaticExplorerData } from "../../packages/explorer/src/shared/staticExplorerData";
import { captureFromPage } from "../../scripts/layout-lab/capture";
import { baselineConfig, driftOf, evaluate, layOut, type CycleSearch, type CycleTerms } from "../../scripts/layout-lab/evaluate";
import { FOLDED_SCOPE, loadBundleGraph, type ScopeRun } from "../../scripts/layout-lab/scopes";
import { DECK_SCOPES } from "./scopes";
import { askEveryCard, AT_READING_SIZE, arriveAtReadingSize, EVERY_CARD, localMapSettled, localRetainUrl } from "./still-picture";

/**
 * The layout lab's model of the page, held to the page: a capture of each deck
 * scope taken from the served bundle, laid out again by the lab at the page's
 * own tuning, must give every card's width and height, every membrane label's
 * height, the placement measure and the picture's size that the page gives.
 * A drift here means the card model has fallen behind the stylesheet, or
 * Pretext has disagreed with the browser on a text.
 *
 * Every case asks for the picture with every connected file a card (`EVERY_CARD`), the 2D map's default until
 * 2026-12-04: the lab models cards, and no folder closed and counted by Pin That Many Use, which is the default since
 * then and folds the repository's scopes (their pins join over a hundred files). The folded picture's own case stands on
 * the shelf sample, where the lab holds the closed folders' boxes at the page's measure (2026-12-04).
 */
test.beforeEach(async ({ page }) => { await askEveryCard(page); });

for (const run of DECK_SCOPES) {
  test(`the layout lab reproduces the page to the pixel: ${run.bundle}, ${run.scopeName}`, async ({ page }) => {
    // The repository's two scopes are pictures of 114 and 132 cards, and their work is the page drawing one (5 to 6 s),
    // the capture (6 to 7 s) and the lab laying it out in this process (7 to 9 s): 19 to 22 s, measured stretch by
    // stretch on 2026-11-22 at a one-minute load of 4 to 6, two thirds of the framework's half minute and more, which
    // nobody chose for this work. A minute is their budget: the work three times over, a guard against a hang and
    // not their measure. Until that day the capture alone took 21 to 22 s of it (a write and a read for every
    // control and chip of every card), the chain ran out its half minute alone three times in three, and both
    // scopes ran alone (`@alone`), the chain since 2026-11-18; with the capture mended and the budget stated neither
    // earns the tag, by the rule in `playwright.config.ts`: at two workers, beside the still-picture deck's cases on
    // the same picture, each passed twice (22 to 29 s as the runner counts them). The estate's two take seconds on
    // the default. On 2026-11-30 the lab's part was found to be its scoring of the routed wires, which nothing here
    // reads (11 to 12 s of a 12 s evaluation of the five files): the case lays out without it (`layOut`, about a
    // second); before, it took 27.6 to 40.3 s beside a second worker.
    if (run.bundle === "repository") test.setTimeout(60_000);
    // The capture's subject is the picture at reading size, as the lab lays it out; it reads half a second after the
    // wires stand, which since 2026-11-22 is during the shipped arrival's rest, with the easing to another look still
    // to come under it. Held at reading size, as this file's other cases are; this is for what the capture reads and
    // was not seen to change the case's time.
    await arriveAtReadingSize(page, false, EVERY_CARD);
    await page.setViewportSize({ width: 1600, height: 1000 });
    await page.goto(localRetainUrl(run.base, run.scope));
    const capture = await captureFromPage(page, run);
    expect(capture.warnings, "Pretext lays out every text as the page does").toEqual([]);
    const graph = await loadBundleGraph(run);
    const baseline = layOut(capture, graph, run, baselineConfig());
    expect(driftOf(capture, baseline), "the lab's baseline is the page").toEqual([]);
    expect(baseline.scene.placement.cost).toBe(capture.truth.placementCost);
  });

  test(`the page keeps the cheapest of the order step's starts: ${run.bundle}, ${run.scopeName}`, async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 1000 });
    const readRoot = (): Promise<{ start: string; starts: number; score: number; cost: number }> => page.evaluate(() => {
      const root = document.querySelector<HTMLElement>("#map-container .local-placed")!;
      return { start: root.dataset.orderStart ?? "", starts: Number(root.dataset.orderStarts), score: Number(root.dataset.orderScore), cost: Number(root.dataset.placementCost) };
    });
    await page.goto(localRetainUrl(run.base, run.scope));
    await page.waitForSelector("#map-connections .connection-path:not(.bundle-run)", { state: "attached", timeout: 15_000 });
    const chosen = await readRoot();
    const seeds = getDefaultTuning().localMap.orderStarts;
    // The page draws the picture more than once on load, and from the second drawing the previous picture is a start too.
    expect(chosen.starts, "the ranking's order and every seeded start were tried").toBeGreaterThanOrEqual(1 + seeds);
    expect(["ranked", "previous", ...Array.from({ length: seeds }, (_, i) => `seed ${i + 1}`)]).toContain(chosen.start);
    // The ranking's order alone, with no restarts, for comparison.
    await page.addInitScript(({ key, value }) => { window.localStorage.setItem(key, value); }, { key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...AT_READING_SIZE, ...EVERY_CARD, orderStarts: 0, searchStarts: 0 } } }) });
    await page.goto(localRetainUrl(run.base, run.scope));
    await page.waitForSelector("#map-connections .connection-path:not(.bundle-run)", { state: "attached", timeout: 15_000 });
    const ranked = await readRoot();
    expect(ranked.start).toBe("ranked");
    expect(ranked.starts).toBe(1);
    expect(chosen.score, "the chosen start is no costlier than the ranking's order").toBeLessThanOrEqual(ranked.score);
    if (chosen.start === "ranked") expect(chosen.cost).toBe(ranked.cost);
  });
}

// The lab's twin of the folded picture (2026-12-04): the shelf sample's registry as the page draws it by default, Pin
// That Many Use's folders closed and counted beside the pin's path, the boxes held by the lab at the page's measure of
// them and the rest laid out by the lab's own model. Written over the file's every-card tuning: the folded picture is
// the one a person meets first, and the drift check now covers it.
test("the layout lab reproduces the folded page to the pixel: shelf, its registry pinned", async ({ page }) => {
  await arriveAtReadingSize(page, false);
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto(localRetainUrl(FOLDED_SCOPE.base, FOLDED_SCOPE.scope));
  await expect(page.locator("#tuning-hub-pins"), "the page's default picture, folded").toHaveValue("folders");
  const capture = await captureFromPage(page, FOLDED_SCOPE);
  expect(capture.folded, "the capture says the picture was folded").toBe(true);
  expect(Object.keys(capture.closed ?? {}).sort(), "the closed folders beside the pin's path").toEqual(["src/backgroundJobScheduling", "src/cli", "src/internationalization", "src/plugins", "src/util", "tests"]);
  expect(capture.warnings, "Pretext lays out every text as the page does").toEqual([]);
  const graph = await loadBundleGraph(FOLDED_SCOPE);
  const baseline = layOut(capture, graph, FOLDED_SCOPE, baselineConfig());
  expect(driftOf(capture, baseline), "the lab's baseline is the page").toEqual([]);
  expect(baseline.scene.placement.cost).toBe(capture.truth.placementCost);
});

for (const run of [DECK_SCOPES[0], DECK_SCOPES[3]]) {
  test(`the captured reading text predicts a narrower card cap: ${run.bundle}`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: 1600, height: 1000 });
    // Both loads of this case are the growing composition, whose reading text it studies; Card Text defaults to fixed slots since 2026-11-05.
    await page.addInitScript(({ key, value }) => window.localStorage.setItem(key, value), {
      key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...AT_READING_SIZE, ...EVERY_CARD, searchStarts: 0, cardText: "grow" } } })
    });
    await page.goto(localRetainUrl(run.base, run.scope));
    const capture = await captureFromPage(page, run);
    const graph = await loadBundleGraph(run);
    const config = { ...baselineConfig(), cardMaxWidth: 400 };
    const predicted = layOut(capture, graph, run, config);
    await page.addInitScript(({ key, value }) => window.localStorage.setItem(key, value), {
      key: PERSISTED_UI_KEY,
      value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...AT_READING_SIZE, ...EVERY_CARD, searchStarts: 0, cardMaxWidth: 400, cardText: "grow" } } })
    });
    await page.goto(localRetainUrl(run.base, run.scope));
    const narrower = await captureFromPage(page, run);
    expect(narrower.warnings).toEqual([]);
    expect(driftOf(narrower, predicted), "the original text measurements predict the actual narrower page").toEqual([]);
  });
}

/**
 * A picture's cycle trials twice over (2026-11-16): the lab's walk of a capture of its first draw, at the page's own
 * tuning, and the page's own record of its search with one seed and a patience of one, which tries every cycle trial
 * before it settles.
 */
async function cycleTrials(page: Page, file: string): Promise<{ walked: CycleSearch["tried"]; trials: Array<{ predicted: CycleTerms; adopted: boolean }> }> {
  const run: ScopeRun = { bundle: "repository", base: "/", scopeName: file, scope: [file], subject: file };
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto(localRetainUrl(run.base, run.scope));
  const capture = await captureFromPage(page, run);
  const lab = evaluate(capture, await loadBundleGraph(run), run, baselineConfig());
  expect(driftOf(capture, lab), "the lab's first draw is the page's").toEqual([]);
  await page.addInitScript(({ key, value }) => { window.localStorage.setItem(key, value); }, { key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...AT_READING_SIZE, ...EVERY_CARD, searchStarts: 1, searchPatience: 1 } } }) });
  await page.goto(localRetainUrl(run.base, run.scope));
  await localMapSettled(page, 120_000);
  const trials = await page.evaluate(() => JSON.parse(document.querySelector<HTMLElement>("#map-container .local-placed")!.dataset.searchCycleTrials ?? "[]") as Array<{ predicted: CycleTerms; adopted: boolean }>);
  return { walked: lab.cycleSearch?.tried ?? [], trials };
}

/** A trial's terms by name, in whole pixels; without the vertical placement when `vertical` is false. */
function named({ signals, horizontal, returns }: CycleTerms, vertical = true): Record<string, number> {
  return Object.fromEntries(Object.entries({ ...signals, horizontal, returns }).filter(([name]) => vertical || name !== "vertical").map(([name, value]) => [name, Math.round(value)]));
}

/**
 * A cycle's trial returns other references than the picture shown, so some cards gain or lose their line on returning
 * connections. The page predicts a trial on the shown picture's card heights; before it stood each card as the trial
 * dresses it, `core.ts`'s two trials were predicted a foot taller than they stand (5,156 px where 5,136), and their
 * prices 1,020 and 1,200 px from the walk's. Every term is now the walk's.
 */
test("a cycle trial's prediction stands each card's foot as the trial dresses it: core.ts, term by term", async ({ page }) => {
  test.setTimeout(180_000);
  const { walked, trials } = await cycleTrials(page, "packages/engine/src/live-docs/core.ts");
  // Splitting pure discovery into discoveryCore.ts (a6ee3eec8) removed discovery.ts -> adapters/index.ts and shrank
  // core.ts's 1-hop SCC from 26 to 25 files, where fewestReturnsOrder cuts returning references (20 -> 18) in 1 move.
  expect(walked.length, "the walk tries another cycle order").toBeGreaterThanOrEqual(1);
  expect(trials.map(trial => named(trial.predicted)), "the page's predicted terms are the walk's").toEqual(walked.map(trial => named(trial.terms)));
  expect(trials.map(trial => trial.adopted)).toEqual(walked.map(trial => trial.adopted));
});

/**
 * `branches.ts` opened whole was the one picture where the page seemed to refuse a trial the lab's walk adopted; the two
 * had been read from different graphs, and on one graph they agree. Its verdicts and every term but the vertical
 * placement are the walk's: the page predicts that term from endpoints cached on the shown picture's cards and the lab
 * places them afresh, 22 px apart in 213,847 on the second trial, where no verdict's margin is that narrow.
 */
test("the page's search judges a cycle's trials as the lab's walk does: branches.ts", async ({ page }) => {
  test.setTimeout(180_000);
  const { walked, trials } = await cycleTrials(page, "packages/explorer/src/client/views/localView/branches.ts");
  expect(walked.length, "the walk tries both other orders").toBe(2);
  expect(trials.map(trial => named(trial.predicted, false)), "the page's predicted terms are the walk's").toEqual(walked.map(trial => named(trial.terms, false)));
  expect(trials.map(trial => trial.adopted), "and so are its verdicts").toEqual(walked.map(trial => trial.adopted));
});

test.describe("phone coarse-pointer reading geometry", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test("the original capture predicts narrower cards with wrapped relationship buttons and long names", async ({ page }) => {
    // The picture is the repository's five files whole, 131 cards: two loads and captures, about 2.5 s each, and three
    // layouts by the lab. Until 2026-11-30 each layout was a whole evaluation, 12 to 13 s, 93% of it the lab's scoring
    // of the routed wires (their crossings), which nothing here reads; the case took 50 s of its minute alone and ran
    // out of it beside a second worker. The lab's layout alone (`layOut`) is the page's first draw, about a second.
    test.setTimeout(60_000);
    const run = DECK_SCOPES[0];
    // Both loads are the growing composition, whose reading geometry this studies (Card Text defaults to fixed slots since 2026-11-05).
    await page.addInitScript(({ key, value }) => window.localStorage.setItem(key, value), {
      key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...AT_READING_SIZE, ...EVERY_CARD, searchStarts: 0, cardText: "grow" } } })
    });
    await page.goto(localRetainUrl(run.base, run.scope));
    const capture = await captureFromPage(page, run);
    const graph = await loadBundleGraph(run);
    expect(capture.warnings).toEqual([]);
    expect(driftOf(capture, layOut(capture, graph, run, baselineConfig()))).toEqual([]);
    expect(capture.cards[run.subject].minWidth).toBe(310);
    expect(capture.cards[run.subject].footer?.position).toBe("after-path");
    expect(capture.cards[run.subject].footer?.items.map(item => item.height)).toEqual([44, 44]);

    // This cap puts the relationship buttons on separate lines, separates TESTS from its taller chips,
    // and exercises the name seams and long prose tokens that the ordinary phone width does not.
    const config = { ...baselineConfig(), cardMaxWidth: 225 };
    const predicted = layOut(capture, graph, run, config);
    await page.addInitScript(({ key, value }) => window.localStorage.setItem(key, value), {
      key: PERSISTED_UI_KEY,
      value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...AT_READING_SIZE, ...EVERY_CARD, searchStarts: 0, cardMaxWidth: 225, cardText: "grow" } } })
    });
    await page.goto(localRetainUrl(run.base, run.scope));
    const narrower = await captureFromPage(page, run);
    expect(narrower.warnings).toEqual([]);
    expect(driftOf(narrower, predicted), "the original measurements predict the narrower phone page").toEqual([]);
    expect(driftOf(narrower, layOut(narrower, graph, run, config))).toEqual([]);
    const longToken = page.locator('.node-card[data-id="packages/engine/src/live-docs/document.ts"] .symbol-row[data-symbol="UNSUPPORTED_AUTHORED_BLOCK"] .local-reading-prose p');
    expect(await longToken.evaluate(element => element.scrollWidth <= element.clientWidth + 1), "long prose tokens remain within the readable paragraph").toBe(true);
  });
});

test("indented code in a reading block preserves whitespace in the capture and narrower prediction", async ({ page }) => {
  test.setTimeout(60_000);
  const run = DECK_SCOPES[3];
  const code = ["            const aVeryLongVariableName = leftValue + middleValue + rightValue;", "",
    "    align     these     columns     without     collapsing     their     spaces;"];
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.route("**/samples/estate/explorer-data.json", async route => {
    const response = await route.fetch();
    const bundle = await response.json() as StaticExplorerData;
    bundle.graph.files[run.subject].authored = ["### Purpose", "A **formatted** paragraph with `inline code`.", "", "```ts", ...code, "```"].join("\n");
    await route.fulfill({ response, json: bundle });
  });
  // Both loads are the growing composition, whose reading block this studies (Card Text defaults to fixed slots since 2026-11-05).
  await page.addInitScript(({ key, value }) => window.localStorage.setItem(key, value), {
    key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...AT_READING_SIZE, ...EVERY_CARD, searchStarts: 0, cardText: "grow" } } })
  });
  await page.goto(localRetainUrl(run.base, run.scope));
  const capture = await captureFromPage(page, run), graph = await loadBundleGraph(run);
  expect(driftOf(capture, layOut(capture, graph, run, baselineConfig()))).toEqual([]);
  expect(await page.locator(`.node-card[data-id="${run.subject}"] .local-reading-purpose pre code`).textContent()).toBe(code.join("\n"));
  const config = { ...baselineConfig(), cardMaxWidth: 400 };
  const predicted = layOut(capture, graph, run, config);
  await page.addInitScript(({ key, value }) => window.localStorage.setItem(key, value), {
    key: PERSISTED_UI_KEY, value: JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { localMap: { ...AT_READING_SIZE, ...EVERY_CARD, searchStarts: 0, cardMaxWidth: 400, cardText: "grow" } } })
  });
  await page.goto(localRetainUrl(run.base, run.scope));
  expect(driftOf(await captureFromPage(page, run), predicted)).toEqual([]);
});
