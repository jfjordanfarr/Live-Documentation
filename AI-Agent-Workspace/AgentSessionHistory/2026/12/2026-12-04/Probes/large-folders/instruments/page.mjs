// Opens the built scanning page as a person would and records, step by step, what the page says, how long each step
// lasts, the longest time the page's own thread does not answer within it (long tasks), and the memory of the tab.
// Usage: node page.mjs scan <folder> <label> [seconds]   |   node page.mjs open <file.fpk> <label> [seconds]
// Environment: TREE (the checkout whose dist/scanner is opened), CORES (hold the browser to that many cores),
// SLOW (the page's processor slowed that many times, by the browser's own throttling), OUT (the folder for the record).
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
const require = createRequire("/workspaces/Live-Documentation/node_modules/");
const { chromium } = require("playwright");
const [mode, target, label, secondsArg = "290"] = process.argv.slice(2);
const deadline = Date.now() + Number(secondsArg) * 1000;
const html = `${process.env.TREE}/dist/scanner/live-documentation-scanner.html`;
const out = path.join(process.env.OUT ?? "/tmp/claude-1000/builder-scale-1204/out", `page-${label}.txt`);
const lines = [];
const say = (line) => { lines.push(line); console.log(line); fs.writeFileSync(out, lines.join("\n") + "\n"); };
const mb = (kb) => Math.round(kb / 1024);
const cores = Number(process.env.CORES ?? 0);
const slow = Number(process.env.SLOW ?? 1);

/** Resident memory of this process's descendants: the renderer holds the page and its worker. */
function memory() {
  const rows = execFileSync("ps", ["-eo", "pid=,ppid=,rss=,args="], { encoding: "utf8" }).trim().split("\n").map((l) => l.trim().split(/\s+/u)).map(([pid, ppid, rss, ...args]) => ({ pid: +pid, ppid: +ppid, rss: +rss, args: args.join(" ") }));
  const kids = new Set([process.pid]);
  for (let grew = true; grew; ) { grew = false; for (const r of rows) if (kids.has(r.ppid) && !kids.has(r.pid)) { kids.add(r.pid); grew = true; } }
  let renderer = 0, all = 0;
  for (const r of rows) if (kids.has(r.pid) && r.pid !== process.pid) { all += r.rss; if (r.args.includes("--type=renderer")) renderer = Math.max(renderer, r.rss); }
  return { renderer, all };
}

let executablePath;
if (cores >= 1) {
  executablePath = path.join(os.tmpdir(), `scale-browser-${cores}-cores.sh`);
  fs.writeFileSync(executablePath, `#!/bin/sh\nexec taskset -c 0-${cores - 1} "${chromium.executablePath()}" "$@"\n`);
  fs.chmodSync(executablePath, 0o755);
}
const browser = await chromium.launch(executablePath ? { executablePath } : {});
const page = await browser.newPage();
if (slow > 1) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: slow });
}
await page.addInitScript(() => {
  const w = window;
  w.__probe = { tasks: [], headings: [] };
  new PerformanceObserver((list) => { for (const e of list.getEntries()) w.__probe.tasks.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: "longtask", buffered: true });
  const watch = () => {
    const h = document.getElementById("scanner-progress-heading");
    const inExplorer = document.body?.dataset.scannerMode === "explorer";
    const text = inExplorer ? "(the Explorer, drawing and after)" : (h?.textContent ?? `(${w.__liveDocsScanner?.state ?? "?"})`);
    const phase = text.replace(/\s*\(.*\)$/u, "").replace(/\.\.\.$/u, "") || text;
    const last = w.__probe.headings[w.__probe.headings.length - 1];
    if (!last || last[1] !== phase) w.__probe.headings.push([Math.round(performance.now()), phase, text]);
    else last[2] = text;
  };
  new MutationObserver(watch).observe(document, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["data-scanner-mode", "data-walk"] });
});
const t0 = Date.now();
await page.goto(pathToFileURL(html).href, { timeout: 180000 });
say(`[${label}] page loaded at ${((Date.now() - t0) / 1000).toFixed(1)} s`);
await page.locator("#scanner-shell").waitFor({ timeout: 180000 });
say(`[${label}] first screen at ${((Date.now() - t0) / 1000).toFixed(1)} s`);
let peak = { renderer: 0, all: 0 }, pageHeap = 0;
const sample = async () => {
  const m = memory(); peak = { renderer: Math.max(peak.renderer, m.renderer), all: Math.max(peak.all, m.all) };
  pageHeap = Math.max(pageHeap, await page.evaluate(() => performance.memory?.usedJSHeapSize ?? 0).catch(() => 0));
};
const state = () => page.evaluate(() => window.__liveDocsScanner?.state ?? "?");
let ended = "cut";
if (mode === "scan") {
  await page.setInputFiles("#scanner-folder-input", target);
  say(`[${label}] folder given at ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  while (Date.now() < deadline && (await page.locator("#scanner-leave-out").getAttribute("data-walk").catch(() => null)) !== "ended") { await sample(); await page.waitForTimeout(500); }
  say(`[${label}] leave-out screen walked at ${((Date.now() - t0) / 1000).toFixed(1)} s: ${(await page.locator("#scanner-totals").textContent().catch(() => "")) ?? ""}`);
  if (process.env.STILL) await page.screenshot({ path: process.env.STILL, fullPage: false });
  if (process.env.STOP_AT_LEAVE_OUT) { await browser.close(); process.exit(0); }
  await page.locator("#scanner-start-scan").click();
} else {
  await page.setInputFiles("#scanner-fpk-input", target);
}
while (Date.now() < deadline) {
  await sample();
  const s = await state();
  if (s === "explorer") { ended = "explorer"; break; }
  if (s === "welcome" || s === "error") { ended = `${s}: ${(await page.locator("#scanner-error").textContent().catch(() => "")) ?? ""}`; break; }
  await page.waitForTimeout(300);
}
const reached = Date.now();
if (ended === "explorer") for (let i = 0; i < 10 && Date.now() < deadline; i++) { await sample(); await page.waitForTimeout(500); }
const probe = await page.evaluate(() => ({ ...window.__probe, now: Math.round(performance.now()) }));
const steps = probe.headings.map(([at, phase, text], i) => ({ at, phase, text, until: probe.headings[i + 1]?.[0] ?? probe.now }));
say(`[${label}] cores ${cores || "all"}, processor slowed ${slow}x`);
for (const step of steps) {
  const inside = probe.tasks.filter(([start]) => start >= step.at && start < step.until);
  const longest = Math.max(0, ...inside.map(([, d]) => d));
  say(`[${label}] ${(step.at / 1000).toFixed(1).padStart(7)} s  ${step.phase.padEnd(34)} ${((step.until - step.at) / 1000).toFixed(1).padStart(7)} s  longest task ${String(longest).padStart(6)} ms, ${inside.length} long tasks, ${(inside.reduce((n, [, d]) => n + d, 0) / 1000).toFixed(1)} s in all; last words "${step.text}"`);
}
const explorerAt = steps.find((s) => s.phase.startsWith("(the Explorer"))?.at;
const openingAt = steps.find((s) => /Opening/u.test(s.phase))?.at;
if (explorerAt !== undefined && openingAt !== undefined) say(`[${label}] from opening to the Explorer: ${((explorerAt - openingAt) / 1000).toFixed(1)} s`);
say(`[${label}] ended ${ended} after ${((reached - t0) / 1000).toFixed(1)} s; peak renderer ${mb(peak.renderer)} MiB, all browser processes ${mb(peak.all)} MiB; page heap ${Math.round(pageHeap / 1048576)} MiB (sampled)`);
await browser.close();
