/**
 * Pins one file from the search of a built Explorer and splits the press's first task, and the longest task after it,
 * by the phases of the 2D map's arrangement: each phase's own time, and each forced layout and style recalculation
 * given to the innermost phase that forced it. The phases are `performance.measure` spans named `lp:…`, which only a
 * working copy writes ([phase-marks.patch](phase-marks.patch), never committed to the product): the browser's trace
 * carries them beside its own Layout and UpdateLayoutTree events, so no source map is needed.
 *
 *   npx tsx phases.mts --site <built Explorer folder> --file <path of the file to pin> --out <file.json> [--throttle 4]
 *
 * Run it through the browser lane, one pin a hold:
 *   node scripts/browser-lane.mjs --label pins -- npx tsx <this file> ...
 *
 * The page opens on the 2D map's first picture (`?view=local`) at 1,280 by 800 with the product's own settings, as
 * `pin.mts` opens it; the path is typed into the search and Enter pins the first row. The run ends when the picture has
 * stood still for 2 s (no card's box changed and no long task ran), or at 60 s.
 */
import { chromium, type CDPSession } from "@playwright/test";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

const REPO = path.resolve(import.meta.dirname, "../../../../../../..");
const { browserLaunchOptions } = await import(pathToFileURL(path.join(REPO, "tests/e2e/browser-launch.ts")).href);

const argv = process.argv.slice(2);
const arg = (name: string, fallback?: string): string | undefined => { const at = argv.indexOf(`--${name}`); return at === -1 ? fallback : argv[at + 1]; };
const site = path.resolve(arg("site")!);
const file = arg("file")!;
const out = path.resolve(arg("out")!);
const throttle = Number(arg("throttle", "1"));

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
  const w = window as unknown as { __long: { start: number; duration: number }[] };
  w.__long = [];
  new PerformanceObserver(list => { for (const entry of list.getEntries()) w.__long.push({ start: entry.startTime, duration: entry.duration }); }).observe({ type: "longtask", buffered: true });
});
const page = await context.newPage();
const cdp: CDPSession = await context.newCDPSession(page);
await page.goto(`${base}/?view=local`);
await page.waitForSelector("#map-container .local-placed", { timeout: 60_000 });
await page.waitForTimeout(2000);
if (throttle > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: throttle });
await page.click("#search-subject");
await page.keyboard.type(file);
await page.waitForSelector("#search-subject-results .search-row", { timeout: 60_000 });
await page.waitForTimeout(throttle > 1 ? 3000 : 1500);

interface TraceEvent { name: string; cat: string; ph: string; ts: number; dur?: number; tid: number; pid: number; id?: string; id2?: { local?: string; global?: string }; args?: Record<string, unknown> }
const events: TraceEvent[] = [];
cdp.on("Tracing.dataCollected", ({ value }) => { events.push(...(value as unknown as TraceEvent[])); });
await cdp.send("Tracing.start", { traceConfig: { includedCategories: ["devtools.timeline", "blink.user_timing", "disabled-by-default-devtools.timeline"] }, transferMode: "ReportEvents" });
const load = os.loadavg()[0];
await page.keyboard.press("Enter");
const pressedAt = Date.now();
let still: { since: number; boxes: string } | null = null;
let cards = 0, boxes = "";
while (Date.now() - pressedAt < 60_000) {
  const now = await page.evaluate(() => {
    const boxes = [...document.querySelectorAll<HTMLElement>("#map-container .node-card[data-id]")].map(card => { const r = card.getBoundingClientRect(); return `${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.width)},${Math.round(r.height)}`; });
    const w = window as unknown as { __long: { start: number; duration: number }[] };
    return { now: performance.now(), boxes: boxes.join(";"), cards: boxes.length, lastLongEnd: w.__long.reduce((m, t) => Math.max(m, t.start + t.duration), 0) };
  });
  cards = now.cards;
  boxes = now.boxes;
  if (still && still.boxes === now.boxes && now.now - now.lastLongEnd > 2000) { if (now.now - still.since >= 2000) break; } else still = { since: now.now, boxes: now.boxes };
  await page.waitForTimeout(250);
}
const standingMs = Date.now() - pressedAt;
const dataset = await page.evaluate(() => ({ ...document.querySelector<HTMLElement>("#map-container .local-placed")?.dataset }));
// --still <file.png>: the picture as it stands, for comparing two builds pixel for pixel; the cards' boxes go in the result.
const stillPath = arg("still");
if (stillPath) await page.screenshot({ path: stillPath });
const complete = new Promise<void>(resolve => cdp.once("Tracing.tracingComplete", () => resolve()));
await cdp.send("Tracing.end");
await complete;
await browser.close();
server.close();

// The phases: each `lp:` measure is a begin and an end event of one id.
interface Span { name: string; start: number; end: number; children: Span[]; parent: Span | null }
const open = new Map<string, TraceEvent>();
const spans: Span[] = [];
let tid = -1;
for (const event of events) {
  if (event.cat !== "blink.user_timing" || !event.name.startsWith("lp:")) continue;
  const key = `${event.name}\0${event.id ?? event.id2?.local ?? event.id2?.global ?? ""}`;
  if (event.ph === "b") { open.set(key, event); if (tid < 0) tid = event.tid; }
  else if (event.ph === "e") { const begin = open.get(key); if (begin) { open.delete(key); spans.push({ name: event.name, start: begin.ts, end: event.ts, children: [], parent: null }); } }
}
const memoHits = events.filter(event => event.name === "lp:solve-memo");
// The main thread's tasks after the press.
const mainTid = tid >= 0 ? tid : (events.find(event => event.name === "thread_name" && event.args?.name === "CrRendererMain")?.tid ?? -1);
const tasks = events.filter(event => event.tid === mainTid && event.ph === "X" && event.name === "RunTask" && event.dur).sort((a, b) => a.ts - b.ts);
const renderSpan = spans.filter(span => span.name === "lp:render").sort((a, b) => a.start - b.start)[0];
const first = renderSpan ? tasks.find(task => task.ts <= renderSpan.start && task.ts + task.dur! >= renderSpan.end) : undefined;
const after = first ? tasks.filter(task => task.ts >= first.ts + first.dur!) : [];
const longestAfter = after.reduce<TraceEvent | undefined>((best, task) => (task.dur! > (best?.dur ?? 0) ? task : best), undefined);
const layoutsOf = events.filter(event => event.tid === mainTid && event.ph === "X" && event.dur && (event.name === "Layout" || event.name === "UpdateLayoutTree"));

/** One task split by phase: each phase's count, time with its inner phases, its own time, and the layouts and recalculations forced in its own time. */
function split(task: TraceEvent) {
  const from = task.ts, to = task.ts + task.dur!;
  const inside = spans.filter(span => span.start >= from && span.end <= to).sort((a, b) => a.start - b.start || b.end - a.end);
  const stack: Span[] = [], roots: Span[] = [];
  for (const span of inside) {
    span.children = []; span.parent = null;
    while (stack.length && stack.at(-1)!.end <= span.start) stack.pop();
    const parent = stack.at(-1);
    if (parent && span.end <= parent.end) { span.parent = parent; parent.children.push(span); } else roots.push(span);
    stack.push(span);
  }
  const rows = new Map<string, { count: number; ms: number; ownMs: number; layouts: number; layoutMs: number; styles: number; styleMs: number }>();
  const row = (name: string) => rows.get(name) ?? rows.set(name, { count: 0, ms: 0, ownMs: 0, layouts: 0, layoutMs: 0, styles: 0, styleMs: 0 }).get(name)!;
  for (const span of inside) {
    const entry = row(span.name);
    entry.count++;
    entry.ms += (span.end - span.start) / 1000;
    entry.ownMs += (span.end - span.start - span.children.reduce((sum, child) => sum + child.end - child.start, 0)) / 1000;
  }
  const outside = row("(outside every phase)");
  outside.count = 1;
  outside.ownMs = outside.ms = (task.dur! - roots.reduce((sum, span) => sum + span.end - span.start, 0)) / 1000;
  for (const event of layoutsOf) {
    if (event.ts < from || event.ts > to) continue;
    let owner: Span | undefined;
    for (const span of inside) if (span.start <= event.ts && event.ts <= span.end && (!owner || span.end - span.start <= owner.end - owner.start)) owner = span;
    const entry = row(owner?.name ?? "(outside every phase)");
    if (event.name === "Layout") { entry.layouts++; entry.layoutMs += event.dur! / 1000; } else { entry.styles++; entry.styleMs += event.dur! / 1000; }
  }
  const total = { ms: task.dur! / 1000, layouts: 0, layoutMs: 0, styles: 0, styleMs: 0 };
  for (const entry of rows.values()) { total.layouts += entry.layouts; total.layoutMs += entry.layoutMs; total.styles += entry.styles; total.styleMs += entry.styleMs; }
  const round = (value: number) => Math.round(value * 10) / 10;
  return {
    total: Object.fromEntries(Object.entries(total).map(([key, value]) => [key, round(value)])),
    memoHits: memoHits.filter(event => event.ts >= from && event.ts <= to).length,
    phases: [...rows].sort((a, b) => b[1].ownMs - a[1].ownMs).map(([name, entry]) => ({ name, count: entry.count, ms: round(entry.ms), ownMs: round(entry.ownMs), layouts: entry.layouts, layoutMs: round(entry.layoutMs), styles: entry.styles, styleMs: round(entry.styleMs) }))
  };
}

const steps = spans.filter(span => span.name === "lp:search-step").map(span => Math.round((span.end - span.start) / 100) / 10);
const result = {
  file, site, throttle, load, cards, standingMs, placementCost: dataset.placementCost, orderStart: dataset.orderStart, orderStarts: dataset.orderStarts, boxes,
  firstTask: first ? split(first) : null,
  longestAfter: longestAfter ? { startMs: Math.round((longestAfter.ts - first!.ts) / 1000), ...split(longestAfter) } : null,
  tasksAfter: after.filter(task => task.dur! >= 50_000).map(task => ({ startMs: Math.round((task.ts - first!.ts) / 1000), ms: Math.round(task.dur! / 1000) })),
  searchSteps: { count: steps.length, ms: Math.round(steps.reduce((a, b) => a + b, 0)), longest: Math.max(0, ...steps) }
};
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(result, null, 1));
const show = (label: string, part: ReturnType<typeof split> | null) => {
  if (!part) { console.log(`${label}: none`); return; }
  console.log(`${label}: ${part.total.ms} ms; ${part.total.layouts} layouts ${part.total.layoutMs} ms; ${part.total.styles} recalculations ${part.total.styleMs} ms; memo hits ${part.memoHits}`);
  for (const phase of part.phases.slice(0, 22)) console.log(`  ${phase.name.padEnd(24)} x${String(phase.count).padStart(3)} ${String(phase.ownMs).padStart(7)} own ${String(phase.ms).padStart(7)} all  L${phase.layouts} ${phase.layoutMs}  S${phase.styles} ${phase.styleMs}`);
};
console.log(JSON.stringify({ file, cards, load: Math.round(load * 10) / 10, standingMs, orderStarts: result.orderStarts, searchSteps: result.searchSteps }));
show("first task", result.firstTask);
show("longest after", result.longestAfter);
