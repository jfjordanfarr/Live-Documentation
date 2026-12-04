/**
 * Walks the scanning page (`dist/scanner/live-documentation-scanner.html`) from disk on one folder, as a person meets it,
 * and writes what it read to `<out>/run.json` with stills beside it.
 *
 * Copied on 2026-12-04 from the walk of 2026-12-03 (`../../../2026-12-03/Probes/scanning-page-journey/walk.mts`), with one
 * flag added, `--stop-after-sources`, which ends the walk once Knowledge Sources has been read, and a suggestion of no
 * lines read but not pressed.
 *
 *   npx tsx walk.mts --folder <dir> --name <label> --out <dir> [--renderer card|software] [--throttle 4]
 *                    [--search <file name>] [--leave-out-only] [--scan-budget-s 1500]
 *
 * Run it through the browser lane, one run a hold:
 *   node scripts/browser-lane.mjs --label road --max-seconds 1800 -- npx tsx <this file> ...
 *
 * What it reads, and how:
 * - Stage times: the clock of this process (Date.now) for what it does, and the page's own clock
 *   (performance.timeOrigin + performance.now()) for what the page does, both as milliseconds since the epoch.
 *   The progress heading's every change is recorded by a MutationObserver inside the page.
 * - The page not answering: long tasks of the main thread (PerformanceObserver "longtask", buffered, installed before
 *   the page's own script runs); the longest gap between two animation frames; and the round trip of a trivial
 *   evaluate sent from here every 500 ms, which waits for the main thread as a click would.
 * - Memory: the page's JS heap by the DevTools protocol's Runtime.getHeapUsage, every second (one request in flight);
 *   the browser's memory from /proc for every process descended from this one, every 500 ms: the sum of their PSS
 *   (smaps_rollup), which counts shared pages once, and the sum of their RSS, which counts them in each process.
 * - The weak machine: Emulation.setCPUThrottlingRate on each page, and LIVE_DOCS_BROWSER_RENDERER=software for the
 *   launch (tests/e2e/browser-launch.ts reads it). The WebGL renderer is read from the page's own WebGL context.
 */
import { chromium, type BrowserContext, type CDPSession, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const REPO = path.resolve(import.meta.dirname, "../../../../../../..");
const { browserLaunchOptions } = await import(pathToFileURL(path.join(REPO, "tests/e2e/browser-launch.ts")).href);
// --page <file> walks another build of the page, such as one kept from before a change.
const SCANNER = process.argv.includes("--page") ? path.resolve(process.argv[process.argv.indexOf("--page") + 1]) : path.join(REPO, "dist/scanner/live-documentation-scanner.html");

// ---------------------------------------------------------------------------
// Arguments
// ---------------------------------------------------------------------------

const argv = process.argv.slice(2);
const arg = (name: string, fallback?: string): string | undefined => {
  const at = argv.indexOf(`--${name}`);
  return at === -1 ? fallback : argv[at + 1];
};
const flag = (name: string): boolean => argv.includes(`--${name}`);
const folder = path.resolve(arg("folder")!);
const name = arg("name", path.basename(folder))!;
const out = path.resolve(arg("out")!);
const renderer = arg("renderer", "card")!;
const throttle = Number(arg("throttle", "1"));
const searchWords = arg("search");
const leaveOutOnly = flag("leave-out-only");
// --fpk <file> writes the scan's stored form as the page holds it; --scan-only ends the walk at the first picture.
const fpkPath = arg("fpk");
const scanOnly = flag("scan-only");
class ScanOnlyDone extends Error {}
const scanBudgetMs = Number(arg("scan-budget-s", "1500")) * 1000;
fs.mkdirSync(out, { recursive: true });

if (renderer === "software") process.env.LIVE_DOCS_BROWSER_RENDERER = "software";

// ---------------------------------------------------------------------------
// The record
// ---------------------------------------------------------------------------

const t0 = Date.now();
const since = (t: number | undefined | null): number | null => (t == null ? null : Math.round(t - t0));
const record: Record<string, unknown> = { name, folder, renderer, throttle, startedAt: new Date(t0).toISOString(), marks: {} as Record<string, number | null>, notes: [] as string[] };
const marks = record.marks as Record<string, number | null>;
const notes = record.notes as string[];
const mark = (key: string, t = Date.now()): void => { marks[key] = since(t); };
const console_: Array<{ at: number | null; type: string; text: string }> = [];
record.console = console_;
const save = (): void => fs.writeFileSync(path.join(out, "run.json"), `${JSON.stringify(record, null, 2)}\n`);

// ---------------------------------------------------------------------------
// Memory of the browser's processes, from /proc
// ---------------------------------------------------------------------------

interface MemorySample { at: number; pssMiB: number; rssMiB: number; rendererPssMiB: number; gpuPssMiB: number; processes: number }
const memory: MemorySample[] = [];

function kib(text: string, field: string): number {
  const match = new RegExp(`^${field}:\\s+(\\d+) kB`, "mu").exec(text);
  return match ? Number(match[1]) : 0;
}

function descendants(root: number): number[] {
  const parent = new Map<number, number>();
  for (const entry of fs.readdirSync("/proc")) {
    if (!/^\d+$/u.test(entry)) continue;
    try {
      const stat = fs.readFileSync(`/proc/${entry}/stat`, "utf8");
      const after = stat.slice(stat.lastIndexOf(")") + 2).split(" ");
      parent.set(Number(entry), Number(after[1]));
    } catch { /* gone */ }
  }
  const found: number[] = [];
  for (const pid of parent.keys()) {
    let at = parent.get(pid);
    for (let hops = 0; at !== undefined && at > 1 && hops < 32; hops++) {
      if (at === root) { found.push(pid); break; }
      at = parent.get(at);
    }
  }
  return found;
}

function sampleMemory(): void {
  let pss = 0, rss = 0, rendererPss = 0, gpuPss = 0, count = 0;
  for (const pid of descendants(process.pid)) {
    try {
      const cmd = fs.readFileSync(`/proc/${pid}/cmdline`, "utf8");
      if (!/chrom/iu.test(cmd)) continue;
      const rollup = fs.readFileSync(`/proc/${pid}/smaps_rollup`, "utf8");
      const p = kib(rollup, "Pss");
      pss += p;
      rss += kib(rollup, "Rss");
      if (cmd.includes("--type=renderer")) rendererPss += p;
      if (cmd.includes("--type=gpu-process")) gpuPss += p;
      count++;
    } catch { /* gone */ }
  }
  memory.push({ at: Date.now() - t0, pssMiB: Math.round(pss / 1024), rssMiB: Math.round(rss / 1024), rendererPssMiB: Math.round(rendererPss / 1024), gpuPssMiB: Math.round(gpuPss / 1024), processes: count });
}

// ---------------------------------------------------------------------------
// The page's heap and its answering, sampled from here
// ---------------------------------------------------------------------------

interface HeapSample { at: number; usedMiB: number; totalMiB: number }
const heap: HeapSample[] = [];
const answers: Array<{ at: number; ms: number }> = [];

function startSamplers(page: Page, cdp: CDPSession): () => void {
  let heapBusy = false, answerBusy = false, stopped = false;
  const memoryTimer = setInterval(sampleMemory, 500);
  const heapTimer = setInterval(() => {
    if (heapBusy || stopped) return;
    heapBusy = true;
    cdp.send("Runtime.getHeapUsage").then((usage) => {
      heap.push({ at: Date.now() - t0, usedMiB: Math.round(usage.usedSize / 1048576), totalMiB: Math.round(usage.totalSize / 1048576) });
    }).catch(() => undefined).finally(() => { heapBusy = false; });
  }, 1000);
  const answerTimer = setInterval(() => {
    if (answerBusy || stopped) return;
    answerBusy = true;
    const asked = Date.now();
    page.evaluate(() => 1).then(() => {
      answers.push({ at: asked - t0, ms: Date.now() - asked });
    }).catch(() => undefined).finally(() => { answerBusy = false; });
  }, 500);
  return () => { stopped = true; clearInterval(memoryTimer); clearInterval(heapTimer); clearInterval(answerTimer); };
}

// ---------------------------------------------------------------------------
// What the page records about itself (installed before its own script runs)
// ---------------------------------------------------------------------------

// Plain JavaScript in a string: the transpiler that runs this file would otherwise wrap named functions in a helper
// the page does not have.
const IN_PAGE = `(() => {
  const now = () => performance.timeOrigin + performance.now();
  const probe = { longTasks: [], frameGaps: [], maxFrameGap: { at: 0, ms: 0 }, headings: [], totals: [], firstSeen: {}, frames: 0, dropHandle: null };
  window.__probe = probe;
  // Which road a dropped folder took: a real handle (the lazy walk Pick Folder also takes), or the older entry.
  const asHandle = window.DataTransferItem && DataTransferItem.prototype.getAsFileSystemHandle;
  if (asHandle) DataTransferItem.prototype.getAsFileSystemHandle = async function () {
    const handle = await asHandle.call(this);
    probe.dropHandle = handle ? handle.kind : "none";
    return handle;
  };
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) probe.longTasks.push({ start: performance.timeOrigin + entry.startTime, ms: Math.round(entry.duration) });
    }).observe({ type: "longtask", buffered: true });
  } catch (e) {}
  let last = now();
  const tick = () => {
    const t = now();
    const gap = t - last;
    probe.frames++;
    if (gap > probe.maxFrameGap.ms) probe.maxFrameGap = { at: t, ms: Math.round(gap) };
    if (gap > 250) probe.frameGaps.push({ at: last, ms: Math.round(gap) });
    last = t;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  const seen = (key, selector) => {
    if (probe.firstSeen[key] === undefined && document.querySelector(selector)) probe.firstSeen[key] = now();
  };
  const watch = () => {
    const heading = document.querySelector("#scanner-progress-heading")?.textContent?.trim();
    const lastHeading = probe.headings.length ? probe.headings[probe.headings.length - 1].text : null;
    if (heading && lastHeading !== heading) probe.headings.push({ at: now(), text: heading, detail: document.querySelector("#scanner-progress-file")?.textContent ?? "" });
    seen("leaveOutShown", "#scanner-leave-out");
    seen("progressShown", "#scanner-progress-view");
    seen("mapPlaced", "#map-container .local-placed");
    seen("mapEmptyHint", "#map-container .empty-hint");
    seen("canvas", "#graph-svg canvas");
    seen("explorerBar", "#scanner-explorer-bar");
    seen("errorBanner", "#scanner-error");
    const totals = document.querySelector("#scanner-totals")?.textContent ?? "";
    const lastTotals = probe.totals.length ? probe.totals[probe.totals.length - 1].text : null;
    if (totals && totals !== lastTotals && probe.totals.length < 3000) probe.totals.push({ at: now(), text: totals });
    // Since the seventh milestone the screen is drawn while its walk goes ("will be read" from the first part); it is
    // ready when the walk has ended (data-walk="ended").
    if (probe.firstSeen.leaveOutFirstPart === undefined && totals.includes("will be read")) probe.firstSeen.leaveOutFirstPart = now();
    if (probe.firstSeen.leaveOutReady === undefined && document.querySelector("#scanner-leave-out")?.getAttribute("data-walk") === "ended") probe.firstSeen.leaveOutReady = now();
  };
  new MutationObserver(watch).observe(document, { childList: true, subtree: true, characterData: true });
})();`;

interface Probe {
  longTasks: Array<{ start: number; ms: number }>;
  frameGaps: Array<{ at: number; ms: number }>;
  maxFrameGap: { at: number; ms: number };
  headings: Array<{ at: number; text: string; detail?: string }>;
  firstSeen: Record<string, number>;
  frames: number;
  totals: Array<{ at: number; text: string }>;
  dropHandle: string | null;
}
const readProbe = (page: Page): Promise<Probe> => page.evaluate(() => (window as unknown as { __probe: Probe }).__probe);

// ---------------------------------------------------------------------------
// The walk
// ---------------------------------------------------------------------------

async function openPage(context: BrowserContext, target: string): Promise<{ page: Page; cdp: CDPSession }> {
  const page = await context.newPage();
  page.on("console", (message) => { if (message.type() === "error" || message.type() === "warning") console_.push({ at: since(Date.now()), type: message.type(), text: message.text().slice(0, 2000) }); });
  page.on("pageerror", (error) => console_.push({ at: since(Date.now()), type: "pageerror", text: String(error.stack ?? error.message).slice(0, 2000) }));
  page.on("crash", () => { console_.push({ at: since(Date.now()), type: "crash", text: "the page crashed" }); });
  const cdp = await context.newCDPSession(page);
  if (throttle > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: throttle });
  await page.addInitScript({ content: IN_PAGE });
  // --count-handles: every handle the page asks the browser for, and every file it opens, counted and timed by the
  // page's clock from the scan's press (the handle question of the fifth milestone: is "Connecting Files..." slower for
  // a file's handle asked from the top each time its bytes are read, now that no handle is kept a file?).
  if (flag("count-handles")) {
    await page.addInitScript({ content: `(() => {
      const c = { since: null, getFileHandle: { n: 0, ms: 0 }, getDirectoryHandle: { n: 0, ms: 0 }, getFile: { n: 0, ms: 0 } };
      window.__handles = c;
      const wrap = (proto, name) => {
        const original = proto && proto[name];
        if (typeof original !== "function") return;
        proto[name] = async function (...args) {
          const t = performance.now();
          try { return await original.apply(this, args); } finally { if (c.since !== null) { c[name].n++; c[name].ms += performance.now() - t; } }
        };
      };
      wrap(window.FileSystemDirectoryHandle && FileSystemDirectoryHandle.prototype, "getFileHandle");
      wrap(window.FileSystemDirectoryHandle && FileSystemDirectoryHandle.prototype, "getDirectoryHandle");
      wrap(window.FileSystemFileHandle && FileSystemFileHandle.prototype, "getFile");
    })();` });
  }
  await page.goto(target);
  return { page, cdp };
}

async function still(page: Page, file: string): Promise<void> {
  try {
    await page.screenshot({ path: path.join(out, file), type: "jpeg", quality: 90, timeout: 60_000 });
  } catch (error) {
    notes.push(`still ${file} not taken: ${(error as Error).message.split("\n")[0]}`);
  }
}

async function webglRenderer(page: Page): Promise<string> {
  return page.evaluate(() => {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
    if (!gl) return "no WebGL";
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    return info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER));
  });
}

const textOf = async (page: Page, selector: string): Promise<string | null> =>
  page.locator(selector).first().textContent({ timeout: 2000 }).then((t) => t?.replace(/\s+/gu, " ").trim() ?? null).catch(() => null);

// The contrast of the leave-out screen's words against what is behind them, as the browser computes the colours: the
// text's colour, its alpha times every opacity from it up to the page, laid over the first background colour behind
// it, then WCAG's ratio of the two luminances. Plain JavaScript in a string, for the reason IN_PAGE is one.
const CONTRAST = `(() => {
  const parse = (c) => { const m = /rgba?\\(([^)]+)\\)/.exec(c); if (!m) return [0, 0, 0, 0]; const p = m[1].split(",").map(Number); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; };
  const lum = (rgb) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]); };
  const measure = (el) => {
    if (!el) return null;
    const fg = parse(getComputedStyle(el).color);
    let alpha = fg[3];
    for (let n = el; n; n = n.parentElement) alpha *= Number(getComputedStyle(n).opacity);
    let bg = [255, 255, 255, 1];
    for (let n = el; n; n = n.parentElement) { const c = parse(getComputedStyle(n).backgroundColor); if (c[3] > 0) { bg = c; break; } }
    const seen = [0, 1, 2].map((i) => fg[i] * alpha + bg[i] * (1 - alpha));
    const [a, b] = [lum(seen), lum(bg)].sort((x, y) => y - x);
    return { text: (el.textContent || "").trim().slice(0, 40), color: getComputedStyle(el).color, opacity: Math.round(alpha * 100) / 100, background: "rgb(" + bg.slice(0, 3).join(", ") + ")", seen: "rgb(" + seen.map(Math.round).join(", ") + ")", ratio: Math.round(((a + 0.05) / (b + 0.05)) * 100) / 100, fontSize: getComputedStyle(el).fontSize };
  };
  return {
    totalsRead: measure(document.querySelector("#scanner-totals .scanner-totals-strong")),
    totalsFaded: measure(document.querySelector("#scanner-totals .scanner-faded")),
    folderFaded: measure(document.querySelector("#scanner-will-read .scanner-counts .scanner-faded")),
    kindRead: measure(document.querySelector('#scanner-will-read [data-kept-as="read"] .scanner-code-path')),
    kindFaded: measure(document.querySelector('#scanner-will-read [data-kept-as="notRead"] .scanner-code-path, #scanner-will-read [data-kept-as="nothing"] .scanner-code-path')),
    kindFadedLabel: measure(document.querySelector('#scanner-will-read [data-kept-as="notRead"] .scanner-quiet, #scanner-will-read [data-kept-as="nothing"] .scanner-quiet'))
  };
})()`;

// 2026-12-04: each step of the walk is written to <out>/trace.txt as it starts, so that a walk that stops says where.
const trace = (step: string): void => fs.appendFileSync(path.join(out, "trace.txt"), `${Date.now() - t0} ${step}\n`);

async function leaveOutReading(page: Page): Promise<Record<string, unknown>> {
  const reading: Record<string, unknown> = {};
  trace("leaveOutReading");
  reading.totals = await textOf(page, "#scanner-totals");
  // Since 2026-12-03 the listing's timings are kept off the screen, on the leave-out screen's data-timings.
  reading.timings = await page.locator("#scanner-leave-out").getAttribute("data-timings").catch(() => null) ?? await textOf(page, "#scanner-timings");
  reading.found = (await page.locator("#scanner-found").isVisible()) ? await textOf(page, "#scanner-found-what") : null;
  trace("offers");
  reading.offers = await page.locator(".scanner-offer-card").allTextContents().then((all) => all.map((t) => t.replace(/\s+/gu, " ").trim()));
  reading.leftOutColumn = await textOf(page, "#scanner-left-out");
  trace("contrast");
  reading.contrast = await page.evaluate(CONTRAST);
  trace("byKind");
  reading.byKind = await page.locator("#scanner-will-read .scanner-tree-list").nth(1).locator("li").allTextContents().then((all) => all.map((t) => t.replace(/\s+/gu, " ").trim()));
  // Each offer the page makes: taken, read, and taken back with the page's own Undo.
  const settle = async (): Promise<void> => {
    await page.waitForTimeout(1500);
    await page.waitForFunction(() => document.querySelector("#scanner-leave-out")?.getAttribute("data-walk") === "ended", undefined, { timeout: 120_000 });
  };
  const takeBack = async (): Promise<void> => {
    if (await page.locator("#scanner-undo").isEnabled()) {
      await page.locator("#scanner-undo").click();
      await settle();
    }
  };
  // Timed to its answer: the totals changed from what they said before.
  const answered = async (before: string | null): Promise<number> => {
    const started = Date.now();
    await page.waitForFunction((was) => {
      const now = (document.querySelector("#scanner-totals")?.textContent ?? "").replace(/\s+/gu, " ").trim();
      return document.querySelector("#scanner-leave-out")?.getAttribute("data-walk") === "ended" && now.includes("will be read") && now !== was;
    }, before, { timeout: 120_000, polling: 100 }).catch(() => undefined);
    return Date.now() - started;
  };
  const proposeCard = page.locator(".scanner-offer-card", { hasText: "What these folders hold" });
  // --untouched presses no offer, so that the scan takes the list as it opened. (Taking an offer back is not enough on
  // a slowed machine: Undo stays disabled until the page has answered the offer, and the first such walk, of
  // 2026-12-03, pressed it too soon and scanned with the offer taken.)
  // 2026-12-04: a suggestion of no lines ("0 lines · 0 files left out") changes nothing, so the totals never answer it;
  // it is read and not pressed (the walk of 2026-12-03 waited 600 s on such a card).
  reading.proposalText = (await proposeCard.count()) ? (await proposeCard.textContent())?.replace(/\s+/gu, " ").trim() ?? null : null;
  const proposesNothing = /(^|\D)0 lines\b/u.test(String(reading.proposalText ?? ""));
  if (!flag("untouched") && !proposesNothing && await proposeCard.count()) {
    const before = await textOf(page, "#scanner-totals");
    await proposeCard.click();
    reading.proposalsAnswerMs = await answered(before);
    await settle();
    reading.proposedList = await page.locator("#scanner-list").inputValue();
    reading.totalsWithProposals = await textOf(page, "#scanner-totals");
    reading.leftOutWithProposals = (await textOf(page, "#scanner-left-out"))?.slice(0, 1500);
    await still(page, "leave-out-proposed.jpg");
    reading.contrastWithProposals = await page.evaluate(CONTRAST);
    if (flag("edit")) {
      // One typed edit's wait: a line typed at the end of the list, to the totals' answer.
      const was = await textOf(page, "#scanner-totals");
      await page.locator("#scanner-list").click();
      await page.keyboard.press("Control+End");
      const typed = Date.now();
      await page.keyboard.type("\n*.png", { delay: 30 });
      reading.editTypingMs = Date.now() - typed;
      reading.editAnswerMs = await answered(was);
      reading.totalsAfterEdit = await textOf(page, "#scanner-totals");
      await takeBack();
    }
    // --take-proposals leaves the suggestions in the list for the scan.
    if (!flag("take-proposals")) await takeBack();
  }
  if (!flag("take-proposals") && !flag("quick-leave-out")) {
    const vsCard = page.locator(".scanner-offer-card", { hasText: "Visual Studio" });
    if (await vsCard.count()) {
      await vsCard.click();
      await settle();
      reading.totalsWithVisualStudio = await textOf(page, "#scanner-totals");
      await takeBack();
    }
    if (reading.found) {
      await page.locator('[data-ignore-action="use"]').click();
      await settle();
      reading.totalsUsingFound = await textOf(page, "#scanner-totals");
      await takeBack();
    }
  }
  trace("listAfterTakingBack");
  reading.listAfterTakingBack = await page.locator("#scanner-list").inputValue();
  reading.totalsAfterTakingBack = await textOf(page, "#scanner-totals");
  return reading;
}

async function framesPerSecond(page: Page, seconds: number): Promise<number> {
  const before = (await readProbe(page)).frames;
  const started = Date.now();
  await page.waitForTimeout(seconds * 1000);
  const after = (await readProbe(page)).frames;
  return Math.round(((after - before) / ((Date.now() - started) / 1000)) * 10) / 10;
}

async function mapSettled(page: Page, timeout: number): Promise<boolean> {
  return page.waitForFunction(() => {
    const map = document.querySelector<HTMLElement>("#map-container");
    const root = map?.querySelector<HTMLElement>(".local-placed");
    if (!map || !(root || map.querySelector(".empty-hint"))) return false;
    return map.dataset.camera !== "moving" && !map.classList.contains("local-look-fading") && (!root || (root.dataset.moving !== "true" && root.dataset.searchStatus !== "running"));
  }, undefined, { timeout, polling: 250 }).then(() => true).catch(() => false);
}

function summarise(probe: Probe, from: number, to: number): Record<string, unknown> {
  const tasks = probe.longTasks.filter((task) => task.start >= from && task.start < to);
  const longest = tasks.reduce((best, task) => (task.ms > best.ms ? task : best), { start: 0, ms: 0 });
  const gaps = probe.frameGaps.filter((gap) => gap.at >= from && gap.at < to);
  const longestGap = gaps.reduce((best, gap) => (gap.ms > best.ms ? gap : best), { at: 0, ms: 0 });
  const asked = answers.filter((a) => a.at + t0 >= from && a.at + t0 < to);
  return {
    longTasks: tasks.length,
    longTaskMsTotal: tasks.reduce((sum, task) => sum + task.ms, 0),
    longestTaskMs: longest.ms,
    longestTaskAt: since(longest.start || null),
    longestFrameGapMs: longestGap.ms,
    longestFrameGapAt: since(longestGap.at || null),
    slowestAnswerMs: asked.reduce((max, a) => Math.max(max, a.ms), 0),
    answersOver1s: asked.filter((a) => a.ms > 1000).length
  };
}

function peakOf<T extends { at: number }>(samples: T[], key: keyof T, from: number, to: number): { value: number; at: number } | null {
  let best: { value: number; at: number } | null = null;
  for (const sample of samples) {
    if (sample.at + t0 < from || sample.at + t0 >= to) continue;
    const value = sample[key] as unknown as number;
    if (!best || value > best.value) best = { value, at: sample.at };
  }
  return best;
}

const launch = browserLaunchOptions(process.env);
const browser = await chromium.launch({ ...launch, headless: true });
record.launch = { args: launch.args ?? [], gallium: launch.env?.GALLIUM_DRIVER ?? null };
const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: true });
// 2026-12-04: no step waits without end; a step that does not answer in two minutes stops the walk and is named in its notes.
context.setDefaultTimeout(120_000);
let stop: () => void = () => undefined;

try {
  // 1. The blank page.
  const { page, cdp } = await openPage(context, pathToFileURL(SCANNER).href);
  stop = startSamplers(page, cdp);
  await page.locator("#scanner-shell").waitFor({ state: "visible" });
  mark("welcome");
  record.webglRenderer = await webglRenderer(page);
  record.browserVersion = browser.version();
  await still(page, "welcome.jpg");

  // 2. The folder chosen, to the leave-out screen ready.
  const chosen = Date.now();
  mark("folderChosen", chosen);
  if (arg("road", "input") === "drag") {
    // The road of a folder dropped from disk: the protocol's own drag, its files naming the folder, onto the drop
    // zone. Chromium hands the page's drop a real handle on the disk's folder, which the page walks lazily, as it walks
    // the handle Pick Folder gives (createDirectoryHandleAdapter); a handle made up in script would not be the disk's.
    const box = (await page.locator("#scanner-drop-zone").boundingBox())!;
    const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const data = { items: [], files: [folder], dragOperationsMask: 1 };
    const dispatched: number[] = [];
    for (const type of ["dragEnter", "dragOver", "drop"] as const) {
      const sent = Date.now();
      await cdp.send("Input.dispatchDragEvent", { type, ...at, data });
      dispatched.push(Date.now() - sent);
    }
    record.dragDispatchMs = dispatched;
  } else {
    await page.setInputFiles("#scanner-folder-input", folder);
  }
  mark("setInputFilesReturned");
  // --take-early: "What these folders hold" taken as soon as it proposes a line, while the walk goes (seventh milestone).
  const takenEarly = flag("take-early")
    ? (async () => {
        const card = page.locator("#scanner-offers .scanner-offer-card", { hasText: "What these folders hold" });
        await card.filter({ hasText: /[1-9][\d,]* lines? ·/u }).waitFor({ timeout: 900_000 });
        const text = (await card.textContent())?.replace(/\s+/gu, " ").trim() ?? null;
        const walk = await page.locator("#scanner-leave-out").getAttribute("data-walk");
        await card.click();
        mark("takenEarly");
        record.takenEarly = { text, walkWhenTaken: walk, listedWhenTaken: await textOf(page, "#scanner-totals") };
      })()
    : Promise.resolve();
  // --strip-at <seconds,...>: stills of the screen at those seconds after the drop, and at the walk's end.
  const stripAt = (arg("strip-at") ?? "").split(",").filter(Boolean).map(Number);
  if (stripAt.length > 0) {
    const strip: Array<{ at: number | null; text: string | null; walk: string | null; file: string }> = [];
    const shoot = async (name: string): Promise<void> => {
      const text = await textOf(page, "#scanner-totals");
      const walk = await page.locator("#scanner-leave-out").getAttribute("data-walk").catch(() => null);
      await still(page, name);
      strip.push({ at: since(Date.now()), text, walk, file: name });
    };
    for (const seconds of stripAt) {
      const wait = chosen + seconds * 1000 - Date.now();
      if (wait > 0) await page.waitForTimeout(wait);
      await shoot(`strip-${String(seconds).padStart(2, "0")}s.jpg`);
    }
    await page.waitForFunction(() => document.querySelector("#scanner-leave-out")?.getAttribute("data-walk") === "ended", undefined, { timeout: 900_000, polling: 100 });
    await shoot("strip-end.jpg");
    record.strip = strip;
  }
  await takenEarly;
  // --strip <files>: stills of the screen while the folder is listed, at the first moment, a quarter, half, and ready,
  // the fractions of the folder's file count given.
  const stripOf = Number(arg("strip", "0"));
  if (stripOf > 0) {
    const strip: Array<{ at: number | null; text: string | null; file: string }> = [];
    const shoot = async (name: string): Promise<void> => {
      const text = await textOf(page, "#scanner-totals");
      await still(page, name);
      strip.push({ at: since(Date.now()), text, file: name });
    };
    await shoot("strip-1-first.jpg");
    for (const [fraction, name] of [[0.25, "strip-2-quarter.jpg"], [0.5, "strip-3-half.jpg"]] as const) {
      await page.waitForFunction(([total, part]) => {
        const text = document.querySelector("#scanner-totals")?.textContent ?? "";
        const n = Number((/\(([\d,]+)\)/u.exec(text)?.[1] ?? "0").replace(/,/gu, ""));
        return text.includes("will be read") || n >= total * part;
      }, [stripOf, fraction] as const, { timeout: 900_000, polling: 100 });
      await shoot(name);
    }
    await page.waitForFunction(() => document.querySelector("#scanner-leave-out")?.getAttribute("data-walk") === "ended", undefined, { timeout: 900_000, polling: 250 });
    await shoot("strip-4-ready.jpg");
    record.strip = strip;
  }
  await page.waitForFunction(() => document.querySelector("#scanner-leave-out")?.getAttribute("data-walk") === "ended", undefined, { timeout: 900_000, polling: 250 });
  mark("leaveOutReadySeenHere");
  let probe = await readProbe(page);
  marks.leaveOutShown = since(probe.firstSeen.leaveOutShown);
  marks.leaveOutReady = since(probe.firstSeen.leaveOutReady);
  marks.leaveOutFirstPart = since(probe.firstSeen.leaveOutFirstPart);
  record.walkTimings = await page.locator("#scanner-leave-out").getAttribute("data-timings");
  record.dropHandle = probe.dropHandle;
  record.totalsChanges = probe.totals.slice(0, 300).map((t) => [since(t.at), t.text]);
  await still(page, "leave-out.jpg");
  trace("leaveOutReady");
  record.leaveOut = await leaveOutReading(page);
  trace("leaveOutRead");
  record.leaveOutStretch = summarise(probe, chosen, probe.firstSeen.leaveOutReady ?? Date.now());
  save();

  if (!leaveOutOnly) {
    // 3. The scan.
    await page.waitForTimeout(1000);
    const scanClicked = Date.now();
    mark("scanClicked", scanClicked);
    if (flag("count-handles")) await page.evaluate(() => { (window as unknown as { __handles: { since: number | null } }).__handles.since = performance.now(); });
    await page.locator("#scanner-start-scan").click();
    let midStill = false;
    const deadline = scanClicked + scanBudgetMs;
    let state = "";
    while (Date.now() < deadline) {
      state = await page.evaluate(() => (window as unknown as { __liveDocsScanner?: { state: string } }).__liveDocsScanner?.state ?? "").catch(() => "gone");
      if (state === "explorer" || state === "error" || state === "welcome" || state === "gone") break;
      if (!midStill && Date.now() - scanClicked > 8000) {
        midStill = true;
        await still(page, "scanning.jpg");
      }
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    mark("scanStateSeenHere");
    record.scanEndState = state;
    probe = await readProbe(page);
    const headings = probe.headings;
    const first = (prefix: string): number | null => since(headings.find((h) => h.text.startsWith(prefix))?.at);
    marks.progressShown = since(probe.firstSeen.progressShown);
    marks.listingFirst = first("Listing Files");
    marks.readingFirst = first("Reading File Text");
    marks.savingFirst = first("Saving");
    marks.saving100 = first("Saving... (100%)");
    marks.explorerBar = since(probe.firstSeen.explorerBar);
    marks.mapPlaced = since(probe.firstSeen.mapPlaced ?? probe.firstSeen.mapEmptyHint);
    record.headingsCount = headings.length;
    record.headings = headings.map((h) => [since(h.at), h.text, (h.detail ?? "").replace("/ws/", "")]);
    record.headingLongestUnchangedMs = headings.reduce((best, h, i) => (i === 0 ? best : Math.max(best, Math.round(h.at - headings[i - 1].at))), 0);
    if (state !== "explorer") {
      record.scanFailedScreen = await textOf(page, "#scanner-shell");
      await still(page, "scan-ended.jpg");
      notes.push(`the scan did not reach the Explorer within ${scanBudgetMs / 1000} s: state "${state}"`);
    } else {
      // 4. The first picture.
      const settled = await mapSettled(page, 300_000);
      mark("mapSettledSeenHere");
      record.mapSettledWithin300s = settled;
      probe = await readProbe(page);
      marks.mapPlaced = since(probe.firstSeen.mapPlaced ?? probe.firstSeen.mapEmptyHint);
      record.scanStretch = summarise(probe, scanClicked, probe.firstSeen.explorerBar ?? Date.now());
      if (flag("count-handles")) record.handles = await page.evaluate(() => (window as unknown as { __handles: unknown }).__handles);
      record.openingStretch = summarise(probe, probe.firstSeen.explorerBar ?? Date.now(), Date.now());
      record.statsLine = await textOf(page, "#stats-line");
      record.scanBar = await textOf(page, "#scanner-explorer-bar");
      record.mapText = (await textOf(page, "#map-container"))?.slice(0, 600);
      record.mapCards = await page.locator("#map-container .node-card").count();
      record.mapDirectories = await page.locator("#map-container [data-directory]").count();
      await still(page, "first-picture.jpg");
      if (fpkPath) {
        const b64 = await page.evaluate(() => {
          const bytes = (window as unknown as { __liveDocsScanner: { getLastScanBytes(): Uint8Array | null } }).__liveDocsScanner.getLastScanBytes();
          let text = "";
          for (let i = 0; bytes && i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
          return btoa(text);
        });
        fs.writeFileSync(fpkPath, Buffer.from(b64, "base64"));
        record.fpkWritten = fpkPath;
      }
      if (scanOnly) throw new ScanOnlyDone();

      // What the page says it could not read: the Knowledge Sources view, then back to the map.
      const sourcesOpened = Date.now();
      await page.locator('.nav-item[data-view="sources"]').click();
      await page.waitForTimeout(1500);
      await page.locator("#view-sources").waitFor({ state: "visible", timeout: 60_000 }).catch(() => undefined);
      record.sourcesMs = Date.now() - sourcesOpened;
      record.sourcesText = await textOf(page, "#view-sources");
      await still(page, "sources.jpg");
      await page.locator('.nav-item[data-view="map"]').click().catch(() => notes.push("no Local Map nav item found"));
      await mapSettled(page, 120_000);
      const meta = await page.evaluate(() => {
        const handle = (window as unknown as { __liveDocsScanner: { getLastScanBytes(): Uint8Array | null } }).__liveDocsScanner;
        return { fpkBytes: handle.getLastScanBytes()?.byteLength ?? 0 };
      });
      record.fpkBytes = meta.fpkBytes;
      save();
      // --stop-after-sources (2026-12-04): the walk of wild code ends once Knowledge Sources has been read.
      if (flag("stop-after-sources")) throw new ScanOnlyDone();

      // 5. A search by a file's name, and the pin its choice makes.
      if (searchWords) {
        const searchStart = Date.now();
        await page.click("#search-subject");
        await page.keyboard.type(searchWords, { delay: 40 });
        const typed = Date.now();
        const firstRow = page.locator("#search-subject-results .search-row--file").first();
        const shown = await firstRow.waitFor({ state: "visible", timeout: 60_000 }).then(() => true).catch(() => false);
        mark("searchResultsShown");
        record.searchMsAfterTyping = shown ? Date.now() - typed : null;
        record.searchFirstRow = shown ? await firstRow.textContent().then((t) => t?.replace(/\s+/gu, " ").trim()) : null;
        record.searchRows = await page.locator("#search-subject-results .search-row").count();
        await still(page, "search.jpg");
        if (shown) {
          const pinStart = Date.now();
          await page.keyboard.press("Enter");
          await page.waitForTimeout(300);
          const pinSettled = await mapSettled(page, 180_000);
          mark("pinSettledSeenHere");
          record.pinMs = pinSettled ? Date.now() - pinStart : null;
          record.pinTray = await textOf(page, ".pin-tray-toggle");
          record.mapCardsAfterPin = await page.locator("#map-container .node-card").count();
          probe = await readProbe(page);
          record.searchAndPinStretch = summarise(probe, searchStart, Date.now());
          await still(page, "pinned.jpg");
        }
        save();
      }

      // 6. The change to 3D.
      const threeD = page.getByRole("button", { name: "3D", exact: true });
      if (await threeD.count()) {
        const disabled = await threeD.isDisabled();
        record.threeDDisabled = disabled;
        if (!disabled) {
          const pressed = Date.now();
          await threeD.click();
          const drawn = await page.locator("#graph-svg canvas").first().waitFor({ state: "attached", timeout: 180_000 }).then(() => true).catch(() => false);
          mark("canvasSeenHere");
          record.threeDCanvasMs = drawn ? Date.now() - pressed : null;
          if (drawn) {
            await page.waitForTimeout(3000);
            record.threeDFpsFirst5s = await framesPerSecond(page, 5);
            await page.waitForTimeout(5000);
            record.threeDFpsAfter13s = await framesPerSecond(page, 5);
            record.threeDNote = await textOf(page, "#graph-view-note, .force-graph-note");
            await still(page, "three-d.jpg");
          }
          probe = await readProbe(page);
          record.threeDStretch = summarise(probe, pressed, Date.now());
          record.webglErrorsInConsole = console_.filter((c) => /webgl|context lost|GL_/iu.test(c.text)).length;
        }
        save();
      }

      // 7. Save Copy, filled; then that file opened again from disk.
      await page.locator("#scanner-save-copy-btn").click();
      await page.locator("#scanner-save-filled-html").waitFor({ state: "visible", timeout: 30_000 });
      await still(page, "save-copy.jpg");
      const saveStart = Date.now();
      const [download] = await Promise.all([page.waitForEvent("download", { timeout: 300_000 }), page.locator("#scanner-save-filled-html").click()]);
      const savedFile = path.join(out, "..", `${name}-${renderer}-x${throttle}-filled.html`);
      await download.saveAs(savedFile);
      record.saveFilledMs = Date.now() - saveStart;
      record.savedFile = savedFile;
      record.savedBytes = fs.statSync(savedFile).size;
      await page.keyboard.press("Escape");
      save();

      stop();
      // The journey's peak so far, before the first tab is closed and the saved file opened in a fresh one.
      record.memoryPeakScanTab = {
        pss: peakOf(memory, "pssMiB", t0, Date.now() + 1),
        rendererPss: peakOf(memory, "rendererPssMiB", t0, Date.now() + 1),
        heapUsed: peakOf(heap, "usedMiB", t0, Date.now() + 1)
      };
      await page.close();
      await new Promise((resolve) => setTimeout(resolve, 2000));
      const reopenStart = Date.now();
      mark("reopenStart", reopenStart);
      const second = await openPage(context, pathToFileURL(savedFile).href);
      stop = startSamplers(second.page, second.cdp);
      await second.page.waitForFunction(() => (window as unknown as { __liveDocsScanner?: { state: string } }).__liveDocsScanner?.state === "explorer", undefined, { timeout: 600_000, polling: 250 });
      const reopenSettled = await mapSettled(second.page, 300_000);
      const probe2 = await readProbe(second.page);
      marks.reopenExplorerBar = since(probe2.firstSeen.explorerBar);
      marks.reopenMapPlaced = since(probe2.firstSeen.mapPlaced ?? probe2.firstSeen.mapEmptyHint);
      mark("reopenSettledSeenHere");
      record.reopenSettled = reopenSettled;
      record.reopenChip = await textOf(second.page, "#scanner-provenance-chip");
      record.reopenStats = await textOf(second.page, "#stats-line");
      record.reopenStretch = summarise(probe2, reopenStart, Date.now());
      sampleMemory();
      record.memoryPeakReopenTab = {
        pss: peakOf(memory, "pssMiB", reopenStart, Date.now() + 1),
        rendererPss: peakOf(memory, "rendererPssMiB", reopenStart, Date.now() + 1),
        heapUsed: peakOf(heap, "usedMiB", reopenStart, Date.now() + 1)
      };
      await still(second.page, "reopened.jpg");
    }
  }
} catch (error) {
  if (!(error instanceof ScanOnlyDone)) notes.push(`the walk stopped: ${(error as Error).message.split("\n").slice(0, 3).join(" ")}`);
} finally {
  stop();
  const end = Date.now() + 1;
  record.memoryPeak = {
    pss: peakOf(memory, "pssMiB", t0, end),
    rss: peakOf(memory, "rssMiB", t0, end),
    rendererPss: peakOf(memory, "rendererPssMiB", t0, end),
    gpuPss: peakOf(memory, "gpuPssMiB", t0, end),
    heapUsed: peakOf(heap, "usedMiB", t0, end),
    heapTotal: peakOf(heap, "totalMiB", t0, end)
  };
  record.memorySamples = memory.filter((_, i) => i % 4 === 0);
  record.heapSamples = heap.filter((_, i) => i % 2 === 0);
  record.slowestAnswers = [...answers].sort((a, b) => b.ms - a.ms).slice(0, 10);
  record.finishedAt = new Date().toISOString();
  record.totalSeconds = Math.round((Date.now() - t0) / 100) / 10;
  save();
  await browser.close();
}
