import { expect, test, type CDPSession, type Page } from "@playwright/test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

/**
 * An ordinary pin on the 2D map answers at once: the owner's half second (the work item `explorer-holds-a-large-map.md`).
 * A neighbourhood of twenty files is made fresh (`makeNeighbourhood`), so that the case does not grow with this
 * repository, scanned by the scanning page, and its hub pinned from the search as a person pins it: typed, then Enter.
 * The press's first task, the one that draws the new picture, is read from the browser's own trace, and held in what
 * does not depend on the machine (the layouts and style recalculations it forces, and the placements it solves) and
 * in its time, which does.
 *
 * Each bound says where it was measured (the pin-on-a-hub record of 2026-12-03, fifth section); the clock's is at least
 * twice the most measured, idle and beside load, as the suite's other clocks are.
 */

const REPO = path.resolve(__dirname, "..", "..");
const SCANNER_HTML = path.join(REPO, "dist", "scanner", "live-documentation-scanner.html");

/** The cards the pin draws: the hub and the nineteen files wired to it. */
const CARDS = 20;
/** Bounds of the first task, filled from the record's measurement. */
const MOST_LAYOUTS = Number.NaN;
const MOST_RECALCULATIONS = Number.NaN;
const MOST_SOLVES = Number.NaN;
const MOST_FIRST_TASK_MS = Number.NaN;

/**
 * A small TypeScript workspace: `src/hub.ts`, used by sixteen files in four folders and using three of its own, so that
 * its pin draws twenty cards in three columns inside four directories, each wire to a named symbol.
 */
function makeNeighbourhood(): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "pin-at-once-"));
  const write = (relative: string, text: string): void => {
    fs.mkdirSync(path.dirname(path.join(root, relative)), { recursive: true });
    fs.writeFileSync(path.join(root, relative), text);
  };
  for (let index = 0; index < 3; index++) {
    write(`src/base/part${index}.ts`, `/** Part ${index} of what the hub is made of. */\nexport function part${index}(value: number): number {\n  return value + ${index};\n}\n`);
  }
  write("src/hub.ts", `import { part0 } from "./base/part0";\nimport { part1 } from "./base/part1";\nimport { part2 } from "./base/part2";\n\n/** What every area shares. */\nexport function shared(value: number): number {\n  return part0(value) * part1(value);\n}\n\n/** A second thing the areas read. */\nexport function helper(text: string): string {\n  return text + part2(text.length);\n}\n\n/** A constant some areas read. */\nexport const LIMIT = 10;\n`);
  for (let area = 0; area < 4; area++) {
    for (let index = 0; index < 4; index++) {
      const uses = [["shared"], ["helper"], ["shared", "helper"], ["shared", "LIMIT"]][(area + index) % 4];
      const body = uses.map(name => (name === "LIMIT" ? `  const limit = LIMIT;` : name === "helper" ? `  const text = helper(String(value));` : `  const shared${area} = shared(value);`)).join("\n");
      write(`src/area${area}/user${index}.ts`, `import { ${uses.join(", ")} } from "../hub";\n\n/** User ${index} of area ${area}. */\nexport function use${area}x${index}(value: number): void {\n${body}\n}\n`);
    }
  }
  return root;
}

interface TraceEvent { name: string; ph: string; ts: number; dur?: number; tid: number; args?: { data?: { type?: string } } }

/** The press's first task: the main thread's task that dispatched the Enter key, with the layouts and style recalculations inside it. */
async function firstTaskOfEnter(page: Page, cdp: CDPSession): Promise<{ ms: number; layouts: number; recalculations: number }> {
  const events: TraceEvent[] = [];
  cdp.on("Tracing.dataCollected", ({ value }) => { events.push(...(value as unknown as TraceEvent[])); });
  await cdp.send("Tracing.start", { traceConfig: { includedCategories: ["devtools.timeline", "disabled-by-default-devtools.timeline"] }, transferMode: "ReportEvents" });
  await page.keyboard.press("Enter");
  await page.waitForFunction(cards => document.querySelectorAll("#map-container .node-card[data-id]").length >= cards, CARDS, { timeout: 30_000 });
  await page.waitForTimeout(500);
  const complete = new Promise<void>(resolve => cdp.once("Tracing.tracingComplete", () => resolve()));
  await cdp.send("Tracing.end");
  await complete;
  const enter = events.find(event => event.name === "EventDispatch" && event.args?.data?.type === "keydown");
  expect(enter, "the trace holds the press").toBeDefined();
  // The first long task of the page's main thread from the press on: the one that draws the pin's picture, as the
  // pin-on-a-hub record reads it.
  const task = events.filter(event => event.name === "RunTask" && event.ph === "X" && event.tid === enter!.tid && event.ts + event.dur! >= enter!.ts && event.dur! >= 50_000)
    .sort((a, b) => a.ts - b.ts)[0];
  expect(task, "a long task follows the press").toBeDefined();
  const inside = (event: TraceEvent): boolean => event.tid === task.tid && event.ph === "X" && event.ts >= task.ts && event.ts <= task.ts + task.dur!;
  return {
    ms: task.dur! / 1000,
    layouts: events.filter(event => event.name === "Layout" && inside(event)).length,
    recalculations: events.filter(event => event.name === "UpdateLayoutTree" && inside(event)).length
  };
}

test.describe("a pin of twenty cards on the 2D map", () => {
  let folder = "";
  test.beforeAll(() => {
    if (!fs.existsSync(SCANNER_HTML)) throw new Error(`Missing ${SCANNER_HTML}. Run \`npm run e2e:bundles\`.`);
    folder = makeNeighbourhood();
  });
  test.afterAll(() => {
    if (folder) fs.rmSync(folder, { recursive: true, force: true });
  });

  test("answers in one task of bounded layouts, placements and time", async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(pathToFileURL(SCANNER_HTML).href);
    await page.setInputFiles("#scanner-folder-input", folder);
    await expect(page.locator("#scanner-totals")).toContainText("will be read", { timeout: 60_000 });
    await page.locator("#scanner-start-scan").click();
    await page.waitForFunction(() => (window as unknown as { __liveDocsScanner?: { state: string } }).__liveDocsScanner?.state === "explorer", undefined, { timeout: 60_000, polling: 250 });
    await page.waitForSelector("#map-container .local-placed", { timeout: 30_000 });
    await page.waitForTimeout(1000);
    await page.click("#search-subject");
    await page.keyboard.type("src/hub.ts");
    await page.waitForSelector("#search-subject-results .search-row", { timeout: 30_000 });
    await page.waitForTimeout(1000);
    const cdp = await page.context().newCDPSession(page);
    const first = await firstTaskOfEnter(page, cdp);
    const drawn = await page.locator("#map-container .node-card[data-id]").count();
    const solves = Number(await page.locator("#map-container .local-placed").getAttribute("data-placement-solves"));
    test.info().annotations.push({ type: "first task", description: JSON.stringify({ ...first, drawn, solves }) });
    console.log(`PIN-AT-ONCE ${JSON.stringify({ ...first, drawn, solves })}`);
    expect(drawn, "the pin draws the hub and every file wired to it").toBe(CARDS);
    expect(first.layouts, "layouts forced in the first task").toBeLessThanOrEqual(MOST_LAYOUTS);
    expect(first.recalculations, "style recalculations in the first task").toBeLessThanOrEqual(MOST_RECALCULATIONS);
    expect(solves, "placements solved in the first task").toBeLessThanOrEqual(MOST_SOLVES);
    expect(first.ms, "the first task's time").toBeLessThanOrEqual(MOST_FIRST_TASK_MS);
  });
});
