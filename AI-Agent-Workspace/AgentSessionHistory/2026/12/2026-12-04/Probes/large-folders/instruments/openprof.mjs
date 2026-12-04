// What the scanning page does before its first screen answers: a CPU profile and a trace of the page's load, with the
// main thread's top-level events summed by name (parsing the HTML, compiling and running the script, and the rest).
// Usage: node start.mjs <label>   Environment: TREE, CORES, SLOW, OUT, as page.mjs.
import { createRequire } from "node:module";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
const require = createRequire("/workspaces/Live-Documentation/node_modules/");
const { chromium } = require("playwright");
const [label] = process.argv.slice(2);
const outDir = process.env.OUT ?? "/tmp/claude-1000/builder-scale-1204/out";
const html = `${process.env.TREE}/dist/scanner/live-documentation-scanner.html`;
const cores = Number(process.env.CORES ?? 0);
const slow = Number(process.env.SLOW ?? 1);
let executablePath;
if (cores >= 1) {
  executablePath = path.join(os.tmpdir(), `scale-browser-${cores}-cores.sh`);
  fs.writeFileSync(executablePath, `#!/bin/sh\nexec taskset -c 0-${cores - 1} "${chromium.executablePath()}" "$@"\n`);
  fs.chmodSync(executablePath, 0o755);
}
const browser = await chromium.launch(executablePath ? { executablePath } : {});
const page = await browser.newPage();
const cdp = await page.context().newCDPSession(page);
if (slow > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: slow });
await cdp.send("Profiler.enable");
await cdp.send("Profiler.setSamplingInterval", { interval: 1000 });
await cdp.send("Profiler.start");
await browser.startTracing(page, { path: path.join(outDir, `trace-${label}.json`), categories: ["devtools.timeline", "v8", "disabled-by-default-devtools.timeline", "blink"] });
const t0 = Date.now();
await page.goto(pathToFileURL(html).href, { timeout: 180000 });
await page.locator("#scanner-pick-folder").waitFor({ timeout: 180000 });
if (process.env.FPK) { await cdp.send("Profiler.stop"); await cdp.send("Profiler.start"); await page.setInputFiles("#scanner-fpk-input", process.env.FPK); await page.waitForFunction(() => window.__liveDocsScanner?.state === "explorer", undefined, { timeout: 240000, polling: 500 }); }
const shown = Date.now() - t0;
await page.waitForTimeout(1000);
await browser.stopTracing();
const { profile } = await cdp.send("Profiler.stop");
fs.writeFileSync(path.join(outDir, `start-${label}.cpuprofile`), JSON.stringify(profile));
// The trace's main-thread events, summed by name, top level and nested alike, with the longest of each.
const trace = JSON.parse(fs.readFileSync(path.join(outDir, `trace-${label}.json`), "utf8"));
const events = trace.traceEvents ?? trace;
const main = events.find((e) => e.name === "thread_name" && e.args?.name === "CrRendererMain");
const byName = new Map();
for (const e of events) {
  if (e.ph !== "X" || !main || e.pid !== main.pid || e.tid !== main.tid || !e.dur) continue;
  const v = byName.get(e.name) ?? [0, 0, 0]; v[0] += e.dur; v[1] += 1; v[2] = Math.max(v[2], e.dur); byName.set(e.name, v);
}
console.log(`[${label}] cores ${cores || "all"}, slowed ${slow}x: first screen answered ${(shown / 1000).toFixed(1)} s after the page was asked for`);
for (const [name, [sum, n, max]] of [...byName].sort((a, b) => b[1][2] - a[1][2]).slice(0, 18)) console.log(`[${label}] ${(max / 1000).toFixed(0).padStart(7)} ms longest, ${(sum / 1000).toFixed(0).padStart(7)} ms in all, ${String(n).padStart(5)}x  ${name}`);
await browser.close();
