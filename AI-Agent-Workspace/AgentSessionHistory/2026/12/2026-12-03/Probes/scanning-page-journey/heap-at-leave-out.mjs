// What the scanning page holds at the leave-out screen, by kind (2026-12-03): a folder is dropped by the browser's own
// drag, the leave-out screen waited for, a collection made, and a heap snapshot taken and read by constructor and type,
// with the tab's PSS from /proc beside it.
//
//   node heap-at-leave-out.mjs --page <scanner html> --folder <dir> [--top 25]
import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const argv = process.argv.slice(2);
const arg = (name, fallback) => (argv.includes(`--${name}`) ? argv[argv.indexOf(`--${name}`) + 1] : fallback);
const pageFile = path.resolve(arg("page"));
const folder = path.resolve(arg("folder"));
const top = Number(arg("top", "25"));

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const tab = await context.newPage();
const cdp = await context.newCDPSession(tab);
await tab.goto(pathToFileURL(pageFile).href);
await tab.locator("#scanner-drop-zone").waitFor();
await cdp.send("HeapProfiler.enable");
await cdp.send("HeapProfiler.collectGarbage");
const before = (await cdp.send("Runtime.getHeapUsage")).usedSize;
const box = await tab.locator("#scanner-drop-zone").boundingBox();
const data = { items: [], files: [folder], dragOperationsMask: 1 };
for (const type of ["dragEnter", "dragOver", "drop"]) await cdp.send("Input.dispatchDragEvent", { type, x: box.x + 50, y: box.y + 50, data });
await tab.waitForFunction(() => document.querySelector("#scanner-totals")?.textContent?.includes("will be read"), undefined, { timeout: 1_200_000, polling: 500 });
await cdp.send("HeapProfiler.collectGarbage");
const after = (await cdp.send("Runtime.getHeapUsage")).usedSize;
const totals = await tab.locator("#scanner-totals").textContent();

// Each of the browser's processes' PSS, by type, in MiB.
const processes = (await (await browser.newBrowserCDPSession()).send("SystemInfo.getProcessInfo")).processInfo;
const pssByType = {};
for (const p of processes) {
  let bytes = 0;
  try {
    bytes = Number(/^Pss:\s+(\d+) kB/mu.exec(fs.readFileSync(`/proc/${p.id}/smaps_rollup`, "utf8"))[1]) * 1024;
  } catch { /* gone */ }
  pssByType[p.type] = Math.round((pssByType[p.type] ?? 0) + bytes / 1048576);
}

// The snapshot, streamed, then read by node name and type.
let chunks = [];
cdp.on("HeapProfiler.addHeapSnapshotChunk", (event) => chunks.push(event.chunk));
await cdp.send("HeapProfiler.takeHeapSnapshot", { reportProgress: false, captureNumericValue: false });
const snapshot = JSON.parse(chunks.join(""));
chunks = [];
const meta = snapshot.snapshot.meta;
const fields = meta.node_fields;
const types = meta.node_types[0];
const width = fields.length;
const iType = fields.indexOf("type"), iName = fields.indexOf("name"), iSize = fields.indexOf("self_size");
const byKind = new Map();
for (let i = 0; i < snapshot.nodes.length; i += width) {
  const type = types[snapshot.nodes[i + iType]];
  const name = type === "string" || type === "concatenated string" || type === "sliced string" ? `(${type})` : `${type}: ${snapshot.strings[snapshot.nodes[i + iName]]}`.slice(0, 80);
  const entry = byKind.get(name) ?? { count: 0, bytes: 0 };
  entry.count += 1;
  entry.bytes += snapshot.nodes[i + iSize];
  byKind.set(name, entry);
}
const files = Number(/([\d,]+) files? will be read/u.exec(totals ?? "")?.[1]?.replace(/,/gu, "") ?? 0);
const rows = [...byKind].sort((a, b) => b[1].bytes - a[1].bytes).slice(0, top);
console.log(JSON.stringify({ totals, heapBefore: before, heapAfter: after, pssByType, snapshotBytes: rows.reduce((s, r) => s + r[1].bytes, 0) }));
for (const [name, { count, bytes }] of rows) console.log(`${(bytes / 1048576).toFixed(1).padStart(8)} MiB ${String(count).padStart(9)}  ${name}`);
await browser.close();
