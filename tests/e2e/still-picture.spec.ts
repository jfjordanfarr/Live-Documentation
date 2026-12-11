import { test, expect, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

import type { ExplorerGraphPayload } from "../../packages/explorer/src/shared/types";
import { DECK_SCOPES, type DeckScope } from "./scopes";
import {
  LOCAL_MAP,
  arriveAtReadingSize,
  backEnabled,
  boxOf,
  cardBoxes,
  centerDistance,
  chainTable,
  consumersOf,
  displayNames,
  expandedTable,
  factsInScope,
  forceGraphUrl,
  gesture,
  legibleNames,
  loadGraph,
  localMapSettled,
  localMapUrl,
  localRetainUrl,
  readPicture,
  runTour,
  scoreboardTable,
  scoreChurn,
  scoreExpanded,
  scoreForeign,
  scoreHiddenAmongDrawn,
  scoreLength,
  scoreHops,
  scoreLegibility,
  scoreOcclusion,
  scoreRoutes,
  scoreText,
  symbolCounts,
  type ChainJourney,
  type ChurnScore,
  type Fact,
  type Journey,
  type PictureReading,
  type Scoreboard,
  type ViewReading
} from "./still-picture";

/**
 * The still-picture deck, played over the shipped bundles.
 *
 * Each test puts one view in the state the deck names, at the deck's frame,
 * and takes the measures: the six of the first deck and the nine of the
 * expanded one. The numbers go to `reports/still-picture/` as tables and as
 * JSON, to be read against the predictions in
 * `AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-01/Probes/still-picture-deck.md`. The
 * assertions are only the rules the workspace already holds: no label
 * collisions, no cut-off text, no wire that changes shape under a pan, and
 * the Local Map's wires in their gutters. Everything else is reported.
 */

type Run = DeckScope;

/** The deck's scopes, shared with the layout lab in `scopes.ts`. */
const RUNS: Run[] = DECK_SCOPES;

const FORCE_GRAPH: ViewReading = {
  wires: "#view-graph .no-such-wire",
  card: "#view-graph .no-such-card",
  row: ".no-such-row",
  rowLabel: ".no-such-label",
  name: ".no-such-name",
  camera: "#graph-svg",
  pannable: "#graph-svg",
  sourceIs: "consumer",
  text: []
};

const REPORT_DIR = path.resolve(__dirname, "../../reports/still-picture");

const VIEW_ORDER = ["Local Map", "Rings", "Force Graph"];

const nameOf = (id: string): string => id.split("/").pop() ?? id;

/**
 * Writes one view's row into the scoreboard on disk, merged by bundle, scope, view and state, and regenerates the
 * tables. Each test writes its own rows because a failed test ends its worker, and with it any rows held in memory.
 */
function recordBoard(board: Scoreboard): void {
  fs.mkdirSync(REPORT_DIR, { recursive: true });
  const jsonFile = path.join(REPORT_DIR, "scoreboard.json");
  const kept: Scoreboard[] = fs.existsSync(jsonFile) ? (JSON.parse(fs.readFileSync(jsonFile, "utf8")) as Scoreboard[]) : [];
  const same = (row: Scoreboard): boolean => row.bundle === board.bundle && (row.scopeName ?? "five files") === board.scopeName && row.view === board.view && row.state === board.state;
  const boards = [...kept.filter(row => !same(row)), board];
  const order = (row: Scoreboard): number =>
    RUNS.findIndex(run => run.bundle === row.bundle && run.scopeName === (row.scopeName ?? "five files")) * 100 + VIEW_ORDER.indexOf(row.view) * 10 + (row.state.startsWith("path") ? 1 : 0);
  boards.sort((a, b) => order(a) - order(b));
  fs.writeFileSync(jsonFile, JSON.stringify(boards, null, 2), "utf8");
  const sections = RUNS.map(run => {
    const rows = boards.filter(row => row.bundle === run.bundle && (row.scopeName ?? "five files") === run.scopeName);
    if (rows.length === 0) return "";
    const notes = rows.flatMap(row => [
      `- ${row.view}, ${row.state}: measured ${row.measuredAt}`,
      ...row.notes.map(note => `- ${row.view}: ${note}`),
      ...(row.journey ? [`- ${row.view} journey, ${row.journey.question}: answer ${row.journey.answer.join(", ") || "(none)"}; ${row.journey.notes.join("; ")}`] : []),
      ...(row.chain ? [`- ${row.view} chain journey, ${row.chain.question}: ${row.chain.notes.join("; ")}`] : []),
      ...(row.tour && row.tour.notes.length > 0 ? [`- ${row.view} tour: ${row.tour.notes.join("; ")}`] : []),
      ...(row.text.collisions + row.text.cutOffs + (row.text.shortened ?? 0) > 0 ? [`- ${row.view} text:\n\n\`\`\`text\n${row.text.faults}\n\`\`\``] : [])
    ]);
    const chain = rows.some(row => row.chain) ? `\n\n${chainTable(rows)}` : "";
    return `## ${run.bundle}, ${run.scopeName}\n\n${scoreboardTable(rows)}\n\n${expandedTable(rows)}${chain}\n\n${notes.join("\n")}\n`;
  });
  const header = "# Still-picture scoreboard\n\nAt 1600 by 1000 CSS pixels; each row says when it was measured. The deck that defines each column is `AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-01/Probes/still-picture-deck.md`.\n\n";
  fs.writeFileSync(path.join(REPORT_DIR, "scoreboard.md"), header + sections.filter(Boolean).join("\n"), "utf8");
}

/** A picture of the page as it is now, beside the scoreboard, named by bundle, scope, view and moment. */
const shot = async (page: Page, run: Run, view: string, moment: string): Promise<void> => {
  fs.mkdirSync(REPORT_DIR, { recursive: true });
  const scope = run.scopeName === "chain" ? "-chain" : "";
  await page.screenshot({ path: path.join(REPORT_DIR, `${run.bundle}${scope}-${view.toLowerCase().replace(/ /gu, "-")}-${moment}.png`) });
};

const settleLocalMap = async (page: Page, file: string): Promise<void> => {
  await page.waitForSelector(`#map-container .node-card.local-focus[data-id="${file}"]`, { timeout: 20_000 });
  await page.waitForSelector("#map-connections .connection-path:not(.bundle-run)", { state: "attached", timeout: 10_000 });
  await localMapSettled(page);
  await page.waitForTimeout(700);
};

const settleLocalBranches = async (page: Page): Promise<void> => {
  await page.waitForSelector("#map-container .branch-mode", { timeout: 20_000 });
  await page.waitForSelector("#map-connections .connection-path:not(.bundle-run)", { state: "attached", timeout: 10_000 });
  // At rest by the page's own word, and not by a guess at how long its camera takes.
  await localMapSettled(page);
  await page.waitForTimeout(900);
};

/** What the deck reads from one picture without moving the camera: tests 1, 2, 3, 7 to 13. */
interface Still {
  legibility: Scoreboard["legibility"];
  picture: Scoreboard["picture"];
  occlusion: Scoreboard["occlusion"];
  text: Scoreboard["text"];
  expanded: Scoreboard["expanded"];
  hiddenAmongDrawn: Scoreboard["hiddenAmongDrawn"];
  foreign: Scoreboard["foreign"];
  length: Scoreboard["length"];
}

async function stillMeasures(page: Page, view: ViewReading, graph: ExplorerGraphPayload, facts: Fact[], names: Record<string, Record<string, string>>, read?: PictureReading): Promise<Still> {
  // A caller that has already read the picture passes it in: a reading samples every wire, and a retained scope has hundreds.
  const picture = read ?? await readPicture(page, view, names);
  return {
    legibility: scoreLegibility(facts, picture),
    picture: { scale: picture.scale, smallestLabelPx: picture.smallestLabelPx, cardsTotal: picture.cardsTotal, cardsInFrame: picture.cardsInFrame, cardsPartlyInFrame: picture.cardsPartlyInFrame, wires: picture.wires.length },
    occlusion: scoreOcclusion(picture),
    text: await scoreText(page, view),
    expanded: scoreExpanded(picture, symbolCounts(graph)),
    hiddenAmongDrawn: scoreHiddenAmongDrawn(graph, picture),
    foreign: scoreForeign(picture),
    length: scoreLength(picture)
  };
}

/** A click on a control outside the frame, such as the pathfinder toolbar: one gesture, no pan. */
async function press(page: Page, selector: string): Promise<{ gestures: number; targetPx: number }> {
  const box = await boxOf(page, selector);
  if (!box) throw new Error(`${selector} has no box to click`);
  await page.click(selector);
  return { gestures: 1, targetPx: Math.round(Math.min(box.width, box.height)) };
}

/** Counts gestures and keeps the smallest target across a journey's moves. */
class Moves {
  gestures = 0;
  smallest: number | null = null;
  take(move: { gestures: number; targetPx: number }): void {
    this.gestures += move.gestures;
    this.smallest = this.smallest === null ? move.targetPx : Math.min(this.smallest, move.targetPx);
  }
  typed(): void {
    this.gestures += 1;
  }
}

/** Click the subject's symbol row, read which consumers light up and what moved, then unpin. */
async function localMapJourney(page: Page, run: Run, graph: ExplorerGraphPayload): Promise<{ journey: Journey; churn: ChurnScore }> {
  const { file, symbol } = run.journey!;
  const answer = consumersOf(graph, file, symbol);
  await page.goto(localMapUrl(run.base, file));
  await settleLocalMap(page, file);
  const subject = `#map-container .local-column.center .node-card[data-id="${file}"]`;
  // A symbol row is `display: contents`, so the label is the thing a pointer can hit; its click reaches the row.
  const row = `${subject} .symbol-row[data-symbol="${symbol}"] .symbol-label`;
  const start = await boxOf(page, subject);
  const before = await cardBoxes(page, LOCAL_MAP);
  const backBefore = await backEnabled(page);
  await shot(page, run, "Local Map", "journey-start");
  const move = await gesture(page, LOCAL_MAP, row);
  await page.waitForTimeout(600);
  const after = await boxOf(page, subject);
  const churn = scoreChurn(before, await cardBoxes(page, LOCAL_MAP));
  await shot(page, run, "Local Map", "journey-answer");
  const answerLegible = await legibleNames(page, LOCAL_MAP, answer);
  const highlighted = await page.evaluate(
    (ids) => ids.filter(id => [...document.querySelectorAll<HTMLElement>("#map-container .node-card.card-highlighted")].some(card => card.dataset.id === id)).length,
    answer
  );
  const historyEntry = (await backEnabled(page)) && !backBefore;
  await gesture(page, LOCAL_MAP, row);
  await page.waitForTimeout(600);
  const returned = await boxOf(page, subject);
  await shot(page, run, "Local Map", "journey-return");
  return {
    journey: {
      question: `which files use ${symbol} of ${file}`,
      answer,
      gestures: move.gestures,
      smallestTargetPx: move.targetPx,
      subjectMovedPx: centerDistance(start, after),
      answerLegible,
      historyEntry,
      returnErrorPx: centerDistance(start, returned),
      notes: [`${highlighted} of ${answer.length} answer cards highlighted by the pin`, "return move: the same row clicked again"]
    },
    churn
  };
}

/** From A selected, pin A in the search bar and ask for the path to D, then read the path picture; clearing the destination is the return move. */
async function localMapChainJourney(page: Page, run: Run, graph: ExplorerGraphPayload, facts: Fact[], names: Record<string, Record<string, string>>): Promise<{ journey: ChainJourney; pathRow: Scoreboard }> {
  const chain = run.chain!;
  const a = chain[0];
  const d = chain[chain.length - 1];
  const byId = new Map(graph.nodes.map(node => [node.id, node]));
  await page.goto(localMapUrl(run.base, a));
  await settleLocalMap(page, a);
  const subject = `#map-container .node-card[data-id="${a}"]`;
  const start = await boxOf(page, subject);
  const backBefore = await backEnabled(page);
  const moves = new Moves();
  const pick = async (field: "subject" | "destination", file: string): Promise<void> => {
    moves.take(await press(page, `#search-${field}`));
    await page.keyboard.type(byId.get(file)?.name ?? nameOf(file));
    moves.typed();
    await page.waitForSelector(`#search-${field}-results .search-row--file`, { timeout: 5_000 });
    const index = await page.evaluate(
      ({ field, file, relative }) => [...document.querySelectorAll<HTMLElement>(`#search-${field}-results .search-row--file`)].map(el => {
        const text = el.querySelector(".search-row-context")?.textContent?.trim();
        return text === file || text === relative ? Number(el.dataset.index) : -1;
      }).find(at => at >= 0) ?? -1,
      { field, file, relative: byId.get(file)?.codeRelativePath ?? file }
    );
    if (index < 0) throw new Error(`${file} is not among the search's results for its name`);
    moves.take(await press(page, `#search-${field}-results .search-row[data-index="${index}"]`));
  };
  // Choosing A pins it, which makes the destination field appear; choosing D asks the path at once.
  await pick("subject", a);
  await pick("destination", d);
  // The Local Map draws a path only in its reading direction, what offers left of what uses it, and answers it
  // whichever end it was asked from (since 2026-11-22; until then, asked with the dependent first, it offered the
  // reverse question as a link, and taking it was one more gesture).
  await page.waitForSelector("#view-map.has-path", { timeout: 10_000 });
  await page.waitForSelector("#map-connections .connection-path:not(.bundle-run)", { state: "attached", timeout: 10_000 });
  await page.waitForTimeout(1200);
  await shot(page, run, "Local Map", "chain-path");
  const after = await boxOf(page, subject);
  const picture = await readPicture(page, LOCAL_MAP, names);
  const hops = scoreHops(graph, chain, picture);
  // The pathfinder draws a shortest path of its own choosing; when it is not the deck's chain, say which it drew and how it reads.
  // The strip tells the path from the end asked from, A, to the end asked for, D, as the deck's chain is listed, so the two compare as they stand.
  const drawn = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>("#pathfind-path .pathfind-path-hop-name")].map(el => el.title));
  const drawnChain = drawn;
  const drawnNote = drawnChain.join(" ") === chain.join(" ")
    ? "the map drew the deck's chain"
    : `the map drew ${drawn.join(" to ")}, another shortest path, of whose ${drawnChain.length - 1} hops ${scoreHops(graph, drawnChain, picture).legible} are legible; the chain's own hops are scored above`;
  const namesLegible = await legibleNames(page, LOCAL_MAP, chain);
  const historyEntry = (await backEnabled(page)) && !backBefore;
  const pathRow: Scoreboard = {
    measuredAt: new Date().toISOString(),
    bundle: run.bundle,
    scopeName: run.scopeName,
    view: "Local Map",
    state: `path ${nameOf(a)} to ${nameOf(d)}`,
    scope: { files: run.scope.length, facts: facts.length },
    legibility: scoreLegibility(facts, picture),
    picture: { scale: picture.scale, smallestLabelPx: picture.smallestLabelPx, cardsTotal: picture.cardsTotal, cardsInFrame: picture.cardsInFrame, cardsPartlyInFrame: picture.cardsPartlyInFrame, wires: picture.wires.length },
    occlusion: scoreOcclusion(picture),
    text: await scoreText(page, LOCAL_MAP),
    routes: null,
    journey: null,
    expanded: scoreExpanded(picture, symbolCounts(graph)),
    hiddenAmongDrawn: scoreHiddenAmongDrawn(graph, picture),
    foreign: scoreForeign(picture),
    length: scoreLength(picture),
    churn: null,
    tour: null,
    chain: null,
    notes: ["the Local Map's multi-file state, reached through the pathfinder; the chain journey on the row above ends here"]
  };
  moves.take(await press(page, "#search-destination-clear"));
  await page.waitForTimeout(900);
  const returned = await boxOf(page, subject);
  await shot(page, run, "Local Map", "chain-return");
  return {
    journey: {
      question: `how does ${nameOf(a)} reach ${nameOf(d)}`,
      path: chain,
      gestures: moves.gestures - 1,
      smallestTargetPx: moves.smallest,
      subjectMovedPx: centerDistance(start, after),
      hops: hops.hops,
      hopsLegible: hops.legible,
      namesLegible,
      historyEntry,
      returnErrorPx: centerDistance(start, returned),
      notes: [
        "through the search bar: click the field, type, pick A (pinned), click the destination, type, pick D",
        "answered at once whichever end was asked from: drawn in the map's reading direction and told from the end asked from",
        drawnNote,
        "return move: clearing the destination, not counted among the gestures"
      ]
    },
    pathRow
  };
}

// Every test merges its row into the shared `reports/still-picture/scoreboard.json`, so keep this file's cases
// sequential inside one worker even when the suite runs with `fullyParallel: true`.
test.describe("still-picture scoreboard", () => {
  test.describe.configure({ mode: "default" });

  for (const run of RUNS) {
    test.describe(`still pictures of the ${run.bundle}, ${run.scopeName}`, () => {
    test.use({ viewport: { width: 1600, height: 1000 } });
    // One test takes every measure of one view: a tour, six pans and a journey, so it needs more than the suite's half minute.
    test.describe.configure({ timeout: 180_000 });
    // The deck's subject is the picture at reading size, where its measures are taken: facts legible at their reading
    // size, the tour's pans that bring them into the frame, routes that hold their shape under a pan. The arrival that
    // ships rests there and then eases back to the neighbours' frame, in another look on a large picture (2026-11-22);
    // the deck waited seven or nine tenths of a second and read, so its measures fell before, during or after that
    // motion as the machine ran, and that day's gate saw the estate's retained routes "change" under a pan: 65 of 77
    // differed between a picture read during the rest and one read after the easing, where no pan changes any (the
    // same pans, begun before the easing, changed none of 77). So the deck holds its arrival at reading size and says so.
    test.beforeEach(async ({ page }) => { await arriveAtReadingSize(page); });

    test("Local Map", async ({ page }) => {
      const graph = await loadGraph(page, run.base);
      const facts = factsInScope(graph, run.scope);
      const names = displayNames(graph, graph.nodes.map(node => node.id));

      await page.goto(localMapUrl(run.base, run.subject));
      await settleLocalMap(page, run.subject);
      await shot(page, run, "Local Map", "state");
      const still = await stillMeasures(page, LOCAL_MAP, graph, facts, names);
      const tour = await runTour(page, LOCAL_MAP, facts, names);
      const routes = await scoreRoutes(page, LOCAL_MAP);
      let journey: Journey | null = null;
      let churn: ChurnScore | null = null;
      let chain: ChainJourney | null = null;
      if (run.journey) ({ journey, churn } = await localMapJourney(page, run, graph));
      if (run.chain) {
        const walked = await localMapChainJourney(page, run, graph, facts, names);
        chain = walked.journey;
        recordBoard(walked.pathRow);
      }

      recordBoard({
        measuredAt: new Date().toISOString(),
        bundle: run.bundle,
        scopeName: run.scopeName,
        view: "Local Map",
        state: `${nameOf(run.subject)} selected`,
        scope: { files: run.scope.length, facts: facts.length },
        ...still,
        routes,
        journey,
        churn,
        tour,
        chain,
        notes: ["the unpinned starting picture shows the selected file's neighborhood; independent branches have a separate journey regression"]
      });

      expect(still.text!.collisions, still.text!.faults).toBe(0);
      expect(still.text!.cutOffs, still.text!.faults).toBe(0);
      expect(routes.changed, routes.examples.join("\n")).toBe(0);
      expect(routes.countChanges, "panning neither adds nor removes wires").toBe(0);
      expect(still.occlusion!.occludedWires, "the Local Map keeps its wires in the gutters between columns").toBe(0);
    });

    test("Local Map, retained", async ({ page }) => {
      // A retained scope draws every reference among dozens of files, three to four times the wires of the selected
      // state, and the tour and the six pans each read the whole picture again; the budget is sized to that work.
      test.setTimeout(360_000);
      // On the fixed-slot composition, the Card Text default since 2026-11-05, three lane samples of two wires from
      // tests/e2e to compressed-url-state.ts counted as foreign inside the layout lab's membrane (2026-11-06), so this
      // case was marked to fail on the repository's chain; later that day the picture changed with the Live Docs and
      // the count was zero, the rule unrepaired. It returned with the 3D shells' third round's files (2026-11-07, six
      // samples, the same wires): the wires were not routed through that lane but dived down the gutter from a card
      // that ends short of its column's widest, the dive beginning over the column, through the membrane and across
      // the lane's end. A wire now runs straight to the gutter before its first curve (branch-routing.ts); the evidence
      // is in AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-07/Screenshots/column-clearance.
      const graph = await loadGraph(page, run.base);
      const facts = factsInScope(graph, run.scope);
      const names = displayNames(graph, graph.nodes.map(node => node.id));

      await page.goto(localRetainUrl(run.base, run.scope));
      await settleLocalBranches(page);
      await shot(page, run, "Local Map retained", "state");
      const picture = await readPicture(page, LOCAL_MAP, names);
      const still = await stillMeasures(page, LOCAL_MAP, graph, facts, names, picture);
      // The deck counts a back reference's stubs as backward, the rule here is for routes.
      const routesOnly = scoreExpanded({ ...picture, wires: picture.wires.filter(wire => !wire.stub) }, symbolCounts(graph));
      expect(still.foreign!.foreignLaneSamples, "no lane lies in a directory that holds neither end of its wires").toBe(0);
      const tour = await runTour(page, LOCAL_MAP, facts, names);
      const routes = await scoreRoutes(page, LOCAL_MAP);

      recordBoard({
        measuredAt: new Date().toISOString(),
        bundle: run.bundle,
        scopeName: run.scopeName,
        view: "Local Map",
        state: `${run.scope.length} files retained`,
        scope: { files: run.scope.length, facts: facts.length },
        ...still,
        routes,
        journey: null,
        churn: null,
        tour,
        chain: null,
        notes: ["every file of the scope retained whole, the first as the subject, at the view's own fit"]
      });

      expect(still.text!.collisions, still.text!.faults).toBe(0);
      expect(still.text!.cutOffs, still.text!.faults).toBe(0);
      expect(routes.changed, routes.examples.join("\n")).toBe(0);
      expect(routes.countChanges, "panning neither adds nor removes wires").toBe(0);
      expect(still.occlusion!.occludedWires, "a retained exploration keeps every wire out of every card it does not end at").toBe(0);
      expect(routesOnly.flow.backward, "every route a retained exploration draws reads forward; a cycle's feedback is stubs").toBe(0);
    });

    test("Force Graph", async ({ page }) => {
      const graph = await loadGraph(page, run.base);
      const facts = factsInScope(graph, run.scope);

      await page.goto(forceGraphUrl(run.base, run.subject));
      await page.waitForSelector("#graph-svg canvas", { timeout: 20_000 });
      await page.waitForTimeout(1500);
      await shot(page, run, "Force Graph", "state");
      const text = await scoreText(page, FORCE_GRAPH);
      const drawn = await page.evaluate(() => {
        const canvas = document.querySelector<HTMLCanvasElement>("#graph-svg canvas");
        return canvas ? { width: canvas.width, height: canvas.height } : null;
      });

      recordBoard({
        measuredAt: new Date().toISOString(),
        bundle: run.bundle,
        scopeName: run.scopeName,
        view: "Force Graph",
        state: `${nameOf(run.subject)} in the address`,
        scope: { files: run.scope.length, facts: facts.length },
        legibility: { facts: facts.length, legible: 0, inFrame: 0, drawn: 0, notDrawn: facts.length, offFrame: 0, covered: 0, small: 0 },
        picture: null,
        occlusion: null,
        text,
        routes: null,
        journey: null,
        expanded: null,
        hiddenAmongDrawn: null,
        foreign: null,
        length: null,
        churn: null,
        tour: null,
        chain: null,
        notes: [
          "played by the view's rules, not by pixels: names appear on hover only and no symbol is drawn, so no fact is legible in a still picture",
          "the lines live in WebGL with no DOM to read; occlusion, routes and the expanded measures are not measurable here",
          "the journey is not scriptable: the view offers no way to locate a file, the standing defect the owner confirmed",
          drawn ? `canvas ${drawn.width} by ${drawn.height}` : "no canvas"
        ]
      });

      expect(drawn, "the Force Graph drew a canvas").not.toBeNull();
    });
  });
  }
});
