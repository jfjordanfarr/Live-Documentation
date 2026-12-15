import { test, expect } from "@playwright/test";

import { DECK_SCOPES } from "./scopes";
import { arriveAtReadingSize, factsInScope, forceGraphUrl, loadGraph, scoreText, type ViewReading } from "./still-picture";
import { nameOf, recordBoard, shot } from "./still-picture-board";

/**
 * The 3D Force Graph cases of the still-picture deck, kept in a `3d`-named spec so they run in the `webgl` pass
 * while the pure-2D Local Map cases in `still-picture.spec.ts` run in parallel inside the 6-worker `dom` pass.
 * Both specs merge their rows safely into `reports/still-picture/scoreboard.{json,md}` via `recordBoard()`.
 */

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

test.describe("still-picture scoreboard (3D Force Graph)", () => {
  for (const run of DECK_SCOPES) {
    test.describe(`still pictures of the ${run.bundle}, ${run.scopeName}`, () => {
      test.use({ viewport: { width: 1600, height: 1000 } });
      test.describe.configure({ timeout: 180_000 });
      test.beforeEach(async ({ page }) => { await arriveAtReadingSize(page); });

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
