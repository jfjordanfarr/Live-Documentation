/**
 * Pins one file from the search of a built Explorer and reads where the time goes, from the press of Enter to the
 * picture standing still: the main thread's long tasks, the CPU profile's samples grouped by the source file they run
 * in (through the bundle's source map), the cards on the map over time, and a strip of stills.
 *
 *   npx tsx pin.mts --site <built Explorer folder> --file <path of the file to pin> --name <label> --out <dir>
 *                   [--throttle 4] [--stills]
 *
 * Run it through the browser lane, one pin a hold; LIVE_DOCS_BROWSER_RENDERER=software for the weak machine:
 *   node scripts/browser-lane.mjs --label stranger -- npx tsx <this file> ...
 *
 * The site is a static Explorer such as `scripts/live-docs/visualize-sample.ts` builds over a folder: the same client as
 * the scanning page's, minified, with its source map beside it. The page opens on the 2D map's first picture (`?view=local`)
 * with the product's own settings, the continuing search as it ships. "Standing still" is the first moment after which,
 * for 2 s, no card's box changed, no long task ran and the camera did not move; at most 120 s.
 */
import { chromium, type CDPSession } from "@playwright/test";
import { TraceMap, originalPositionFor } from "@jridgewell/trace-mapping";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { pathToFileURL } from "node:url";

const REPO = path.resolve(import.meta.dirname, "../../../../../../..");
const { browserLaunchOptions } = await import(pathToFileURL(path.join(REPO, "tests/e2e/browser-launch.ts")).href);

const argv = process.argv.slice(2);
const arg = (name: string, fallback?: string): string | undefined => { const at = argv.indexOf(`--${name}`); return at === -1 ? fallback : argv[at + 1]; };
const site = path.resolve(arg("site")!);
const file = arg("file")!;
const name = arg("name", path.basename(file))!;
const out = path.resolve(arg("out")!);
const throttle = Number(arg("throttle", "1"));
const stills = argv.includes("--stills");
fs.mkdirSync(out, { recursive: true });

// The site, served read-only on a free port.
const types: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".map": "application/json" };
const server = http.createServer((request, response) => {
  const url = new URL(request.url!, "http://127.0.0.1");
  const local = path.join(site, decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname));
  if (!local.startsWith(site) || !fs.existsSync(local) || fs.statSync(local).isDirectory()) { response.writeHead(404); response.end(); return; }
  response.writeHead(200, { "content-type": types[path.extname(local)] ?? "application/octet-stream" });
  fs.createReadStream(local).pipe(response);
});
await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;

const browser = await chromium.launch({ ...browserLaunchOptions(process.env), headless: true });
const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
await context.addInitScript(() => {
  const w = window as unknown as { __long: { start: number; duration: number }[]; __enter: number | null };
  w.__long = [];
  w.__enter = null;
  new PerformanceObserver(list => { for (const entry of list.getEntries()) w.__long.push({ start: entry.startTime, duration: entry.duration }); }).observe({ type: "longtask", buffered: true });
  addEventListener("keydown", event => { if (event.key === "Enter" && w.__enter === null) w.__enter = performance.now(); }, true);
});
const page = await context.newPage();
const cdp: CDPSession = await context.newCDPSession(page);
await page.goto(`${base}/?view=local`);
await page.waitForSelector("#map-container .local-placed", { timeout: 60_000 });
await page.waitForTimeout(2000);
if (throttle > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: throttle });

/** What the map shows now: cards, the boxes' signature, the camera, the page's clock. */
const state = () => page.evaluate(() => {
  const map = document.querySelector<HTMLElement>("#map-container")!;
  const cards = [...map.querySelectorAll<HTMLElement>(".node-card[data-id]")];
  const boxes = cards.map(card => { const r = card.getBoundingClientRect(); return `${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.width)},${Math.round(r.height)}`; }).join(";");
  const w = window as unknown as { __long: { start: number; duration: number }[] };
  return { now: performance.now(), cards: cards.length, boxes, camera: map.dataset.camera ?? "", transform: getComputedStyle(document.querySelector("#map-viewport")!).transform, longCount: w.__long.length,
    lastLongEnd: w.__long.reduce((m, t) => Math.max(m, t.start + t.duration), 0), pinned: document.querySelector(".pin-tray-count, #pin-tray-count")?.textContent ?? "" };
});

// The profile covers the typing too: the search lays the picture out for its first result as the name is typed, before
// Enter pins it, so a person pays for both.
await cdp.send("Profiler.enable");
await cdp.send("Profiler.setSamplingInterval", { interval: 1000 });
await cdp.send("Profiler.start");
const profiledAt = Date.now();
const typedAt = await page.evaluate(() => performance.now());
const cardsBeforeTyping = await page.evaluate(() => document.querySelectorAll("#map-container .node-card[data-id]").length);
await page.click("#search-subject");
await page.keyboard.type(file);
await page.waitForSelector("#search-subject-results .search-row", { timeout: 60_000 });
const typedFor = Date.now() - profiledAt;
await page.waitForTimeout(throttle > 1 ? 3000 : 1000);
// --record <file>: on a site built from a working copy whose solver and orderer write what they were given and what
// they gave to `globalThis.__lpRecord` and `__orderRecord` (never a committed build), those are kept: the calls of the
// first arrangement, made inside the first task after Enter, apart from the continuing search's.
const record = arg("record");
if (record) await page.evaluate(() => {
  const w = globalThis as unknown as Record<string, unknown>;
  w.__lpRecord = { phase: "first", calls: [] };
  w.__orderRecord = { phase: "first", calls: [] };
});
// --budget <ms>: on a site built from a working copy whose solver stops when `globalThis.__solveBudgetMs` is spent after
// the first solve of the pin (never a committed build). --fit-still <file>: once the first arrangement's task has ended,
// Fit is pressed and the picture kept, then the run ends.
const budget = arg("budget"), fitStill = arg("fit-still");
if (budget !== undefined) await page.evaluate(ms => { (globalThis as unknown as { __solveBudgetMs: number }).__solveBudgetMs = ms; }, Number(budget));
// --trace: the browser's own trace of the pin, for its layouts and style recalculations: how many, how long, and which
// function of ours forced each (the first frame of its stack, through the source map), inside the first long task.
const tracing = argv.includes("--trace");
const traceEvents: { name: string; ph: string; ts: number; dur?: number; tid: number; args?: { beginData?: { stackTrace?: { functionName: string; url: string; lineNumber: number; columnNumber: number }[] } } }[] = [];
if (tracing) {
  cdp.on("Tracing.dataCollected", ({ value }) => { traceEvents.push(...(value as unknown as typeof traceEvents)); });
  await cdp.send("Tracing.start", { traceConfig: { includedCategories: ["devtools.timeline", "disabled-by-default-devtools.timeline", "disabled-by-default-devtools.timeline.stack"] }, transferMode: "ReportEvents" });
}
const pressedAt = Date.now();
const pressedInProfile = pressedAt - profiledAt;
await page.keyboard.press("Enter");
const timeline: { at: number; cards: number; camera: string; answeredMs: number }[] = [];
let still: { since: number; boxes: string; transform: string } | null = null, standingAt: number | null = null;
let shot = 0, nextShot = 0;
while (Date.now() - pressedAt < 120_000) {
  const asked = Date.now();
  const now = await state();
  if (record && timeline.length === 0) await page.evaluate(() => {
    const w = globalThis as unknown as Record<string, { phase: string }>;
    w.__lpRecord.phase = "search";
    w.__orderRecord.phase = "search";
  });
  const answeredMs = Date.now() - asked;
  timeline.push({ at: Date.now() - pressedAt, cards: now.cards, camera: now.camera, answeredMs });
  if (fitStill) {
    await page.getByRole("button", { name: "Fit current scope" }).click();
    await page.waitForTimeout(1500);
    const picture = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 90 });
    fs.writeFileSync(fitStill, Buffer.from(picture.data, "base64"));
    break;
  }
  if (stills && Date.now() - pressedAt >= nextShot) {
    const picture = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 70 });
    fs.writeFileSync(path.join(out, `still-${String(shot++).padStart(2, "0")}-${Date.now() - pressedAt}ms.jpg`), Buffer.from(picture.data, "base64"));
    nextShot = Date.now() - pressedAt + (throttle > 1 ? 3000 : 1000);
  }
  const quiet = now.now - now.lastLongEnd > 2000;
  if (still && still.boxes === now.boxes && still.transform === now.transform && now.camera !== "moving" && quiet && now.cards > 0) {
    if (now.now - still.since >= 2000) { standingAt = Date.now() - pressedAt - (now.now - still.since); break; }
  } else still = { since: now.now, boxes: now.boxes, transform: now.transform };
  await page.waitForTimeout(250);
}
const { profile } = await cdp.send("Profiler.stop");
if (record) fs.writeFileSync(record, JSON.stringify(await page.evaluate(() => {
  const w = globalThis as unknown as Record<string, unknown>;
  return { simplex: (w.__lpRecord as { calls: unknown[] }).calls, order: (w.__orderRecord as { calls: unknown[] }).calls };
})));
const enter = await page.evaluate(() => (window as unknown as { __enter: number }).__enter);
const longTasks = (await page.evaluate(() => (window as unknown as { __long: { start: number; duration: number }[] }).__long))
  .filter(t => t.start >= typedAt - 5).map(t => ({ startMs: Math.round(t.start - enter), durationMs: Math.round(t.duration) }));
const typingTasks = longTasks.filter(t => t.startMs < 0);
const pinTasks = longTasks.filter(t => t.startMs >= -5);
const finalCards = timeline.at(-1)?.cards ?? 0;
const firstCardsAt = timeline.find(entry => entry.cards !== timeline[0].cards)?.at ?? null;

// The profile's samples, each with its time, grouped by the client source file nearest the sample on its stack, and by
// the leaf where it is the browser's own work (style and layout forced from script, the collector, the program itself).
const mapFile = path.join(site, "static", "index.js.map");
const traced = new TraceMap(fs.readFileSync(mapFile, "utf8"));
const nodes = new Map<number, { parent?: number; frame: { functionName: string; url: string; lineNumber: number; columnNumber: number } }>();
for (const node of profile.nodes) nodes.set(node.id, { frame: node.callFrame });
for (const node of profile.nodes) for (const child of node.children ?? []) nodes.get(child)!.parent = node.id;
const sourceOf = new Map<number, string | null>();
const fileOf = (id: number): string | null => {
  if (sourceOf.has(id)) return sourceOf.get(id)!;
  const { frame } = nodes.get(id)!;
  let found: string | null = null;
  if (frame.url.endsWith("/static/index.js") && frame.lineNumber >= 0) {
    const position = originalPositionFor(traced, { line: frame.lineNumber + 1, column: frame.columnNumber });
    if (position.source) found = `${position.source.replace(/^.*?packages\//, "packages/").replace(/^.*?node_modules\//, "node_modules/")}${position.name ? `#${position.name}` : ""}`;
  }
  sourceOf.set(id, found);
  return found;
};
const byFile = new Map<string, number>(), byFunction = new Map<string, number>(), byLeaf = new Map<string, number>();
// The samples of the first long task after the press, apart: the profile's clock starts just before the press.
const firstTask = pinTasks[0] ? pinTasks[0].startMs + pinTasks[0].durationMs : 0;
const inTyping = new Map<string, number>();
const inFirst = new Map<string, number>();
let total = 0, clock = 0;
for (let index = 0; index < profile.samples!.length; index += 1) {
  const dt = (profile.timeDeltas![index] ?? 0) / 1000;
  clock += dt;
  total += dt;
  const leaf = profile.samples![index];
  const leafFrame = nodes.get(leaf)!.frame;
  let id: number | undefined = leaf, where: string | null = null;
  while (id !== undefined && !(where = fileOf(id))) id = nodes.get(id)!.parent;
  const fileKey = where ? where.split("#")[0] : `(no client code) ${leafFrame.functionName || "(anonymous)"}`;
  const since = clock - pressedInProfile;
  if (since < 0) { inTyping.set(fileKey, (inTyping.get(fileKey) ?? 0) + dt); continue; }
  byFile.set(fileKey, (byFile.get(fileKey) ?? 0) + dt);
  if (since <= firstTask) inFirst.set(fileKey, (inFirst.get(fileKey) ?? 0) + dt);
  if (where) byFunction.set(where, (byFunction.get(where) ?? 0) + dt);
  const native = leafFrame.url === "" ? leafFrame.functionName || "(anonymous)" : "(script)";
  byLeaf.set(native, (byLeaf.get(native) ?? 0) + dt);
}
const top = (map: Map<string, number>, n: number) => [...map].sort((a, b) => b[1] - a[1]).slice(0, n).map(([key, ms]) => ({ key, ms: Math.round(ms) }));

// The trace's layouts and style recalculations inside the longest task of the main thread, by the function that forced them.
let layouts: unknown = null;
if (tracing) {
  const complete = new Promise<void>(resolve => cdp.once("Tracing.tracingComplete", () => resolve()));
  await cdp.send("Tracing.end");
  await complete;
  const tasks = traceEvents.filter(event => event.name === "RunTask" && event.ph === "X" && event.dur);
  const longest = tasks.reduce((best, task) => (task.dur! > (best?.dur ?? 0) ? task : best), tasks[0]);
  const inside = (event: { ts: number; tid: number }) => longest && event.tid === longest.tid && event.ts >= longest.ts && event.ts <= longest.ts + longest.dur!;
  const forcers = new Map<string, { count: number; ms: number }>();
  let layoutMs = 0, styleMs = 0, layoutCount = 0, styleCount = 0;
  for (const event of traceEvents) {
    if (event.ph !== "X" || !event.dur || !inside(event) || (event.name !== "Layout" && event.name !== "UpdateLayoutTree")) continue;
    const ms = event.dur / 1000;
    if (event.name === "Layout") { layoutMs += ms; layoutCount++; } else { styleMs += ms; styleCount++; }
    const frame = event.args?.beginData?.stackTrace?.[0];
    let where = "(no script)";
    if (frame) {
      // A trace's stack frames count lines and columns from one, as a profile's call frames do not.
      const position = frame.url.endsWith("/static/index.js") ? originalPositionFor(traced, { line: frame.lineNumber, column: Math.max(0, frame.columnNumber - 1) }) : null;
      where = position?.source ? `${position.source.replace(/^.*?packages\//, "packages/")}${position.name ? `#${position.name}` : ""}:${position.line}` : `${frame.functionName || "(anonymous)"}`;
    }
    const key = `${event.name} ${where}`;
    const entry = forcers.get(key) ?? { count: 0, ms: 0 };
    entry.count++;
    entry.ms += ms;
    forcers.set(key, entry);
  }
  layouts = {
    longestTaskMs: longest ? Math.round(longest.dur! / 1000) : null, layoutCount, layoutMs: Math.round(layoutMs), styleCount, styleMs: Math.round(styleMs),
    byForcer: [...forcers].sort((a, b) => b[1].ms - a[1].ms).slice(0, 25).map(([key, value]) => ({ key, count: value.count, ms: Math.round(value.ms) }))
  };
  console.log(JSON.stringify(layouts, null, 1));
}

const result = {
  layouts,
  name, file, throttle, renderer: process.env.LIVE_DOCS_BROWSER_RENDERER ?? "card", site,
  cardsBefore: timeline[0]?.cards, cardsAfter: finalCards, firstCardsChangeMs: firstCardsAt, standingMs: standingAt,
  slowestAnswerMs: Math.max(...timeline.map(entry => entry.answeredMs)),
  cardsBeforeTyping, typedForMs: typedFor,
  typing: { longest: Math.max(0, ...typingTasks.map(t => t.durationMs)), totalMs: typingTasks.reduce((s, t) => s + t.durationMs, 0), byFile: top(inTyping, 10) },
  longTasks: { count: pinTasks.length, totalMs: pinTasks.reduce((s, t) => s + t.durationMs, 0), longestMs: Math.max(0, ...pinTasks.map(t => t.durationMs)), list: longTasks },
  profile: { totalMs: Math.round(total), firstTaskMs: firstTask, firstTaskByFile: top(inFirst, 15), byFile: top(byFile, 25), byFunction: top(byFunction, 40), byLeaf: top(byLeaf, 15) },
  timeline
};
fs.writeFileSync(path.join(out, "pin.json"), JSON.stringify(result, null, 2));
console.log(JSON.stringify({ typing: { cardsBeforeTyping, typedForMs: typedFor, longest: result.typing.longest, totalMs: result.typing.totalMs } }));
console.log(JSON.stringify({ name, throttle, cardsBefore: result.cardsBefore, cardsAfter: finalCards, firstCardsChangeMs: firstCardsAt, standingMs: standingAt, longest: result.longTasks.longestMs, longTotal: result.longTasks.totalMs, profileMs: result.profile.totalMs }));
for (const entry of result.profile.byFile.slice(0, 12)) console.log(`  ${String(entry.ms).padStart(7)} ms  ${entry.key}`);
console.log("  in the first long task:");
for (const entry of result.profile.firstTaskByFile.slice(0, 8)) console.log(`  ${String(entry.ms).padStart(7)} ms  ${entry.key}`);
await browser.close();
server.close();
