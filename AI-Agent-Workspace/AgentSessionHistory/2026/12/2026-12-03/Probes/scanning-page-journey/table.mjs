// Reads each walk's run.json from the folders named and writes, beside this file, `runs/<folder>.json` (the record
// trimmed: the Knowledge Sources text cut to its "Not read" passage, samples kept) and `table.md`.
//   node table.mjs <run folder> ...
import fs from "node:fs";
import path from "node:path";

const here = import.meta.dirname;
fs.mkdirSync(path.join(here, "runs"), { recursive: true });
const s = (ms) => (ms == null ? "—" : (ms / 1000).toFixed(1));
const between = (m, a, b) => (m[a] == null || m[b] == null ? null : m[b] - m[a]);
const rows = [];
for (const folder of process.argv.slice(2)) {
  const r = JSON.parse(fs.readFileSync(path.join(folder, "run.json"), "utf8"));
  const text = r.sourcesText ?? "";
  const at = text.indexOf("Not read");
  r.sourcesNotRead = at >= 0 ? text.slice(at, at + 160) : null;
  r.sourcesTextLength = text.length;
  delete r.sourcesText;
  const m = r.marks;
  // The progress line's changes: [time, heading]. The first runs kept a sample of them as {at, text}.
  const headings = r.headings ?? (r.headingsSample ?? []).map((h) => [h.at, h.text]);
  const listingEnd = r.marks.readingFirst ?? headings.find((h) => !String(h[1]).startsWith("Listing"))?.[0] ?? null;
  // Indexing and reading share the words "Reading File Text..."; the count starting again from the beginning marks
  // the second.
  const count = (text) => Number((/\(([\d,]+)\//u.exec(text)?.[1] ?? "-1").replace(/,/gu, ""));
  const indexingEnd = (() => {
    for (let i = 1; i < headings.length; i++) if (String(headings[i][1]).startsWith("Reading") && String(headings[i - 1][1]).startsWith("Reading") && count(headings[i][1]) < count(headings[i - 1][1])) return headings[i][0];
    return null;
  })();
  r.indexingEndedAt = indexingEnd;
  fs.writeFileSync(path.join(here, "runs", `${path.basename(folder)}.json`), `${JSON.stringify(r, null, 1)}\n`);
  rows.push([
    path.basename(folder),
    r.webglRenderer?.includes("SwiftShader") ? "SwiftShader, CPU ×4" : r.webglRenderer?.includes("D3D12") ? "RTX 3090 (D3D12), CPU ×1" : r.webglRenderer,
    r.leaveOut?.totals?.replace(/ will be read.*/u, "") ?? "—",
    s(between(m, "folderChosen", "leaveOutReady")),
    s(between(m, "scanClicked", "progressShown")),
    s(m.scanClicked != null && listingEnd != null ? listingEnd - m.scanClicked : null),
    s(listingEnd != null && indexingEnd != null ? indexingEnd - listingEnd : null),
    s(indexingEnd != null && m.savingFirst != null ? m.savingFirst - indexingEnd : null),
    s(between(m, "savingFirst", "saving100")),
    s(between(m, "saving100", "mapPlaced")),
    s(between(m, "scanClicked", "mapPlaced")),
    s(r.headingLongestUnchangedMs),
    s(r.scanStretch?.longestTaskMs),
    s(r.scanStretch?.slowestAnswerMs),
    r.memoryPeak?.heapUsed?.value ?? "—",
    r.memoryPeakScanTab?.rendererPss?.value ?? "—",
    r.memoryPeak?.pss?.value ?? "—",
    r.memoryPeak?.rss?.value ?? "—",
    r.searchMsAfterTyping ?? "—",
    s(r.pinMs),
    s(r.threeDCanvasMs),
    r.threeDFpsAfter13s ?? "—",
    r.savedBytes ? (r.savedBytes / 1048576).toFixed(1) : "—",
    s(r.saveFilledMs),
    s(m.reopenStart != null && m.reopenMapPlaced != null ? m.reopenMapPlaced - m.reopenStart : null),
    s(r.reopenStretch?.longestTaskMs),
    r.console?.filter((c) => c.type === "error" || c.type === "pageerror" || c.type === "crash").length ?? 0
  ]);
}
const head = ["Run", "Drawing, processor", "Files listed", "Folder chosen → leave-out ready (s)", "Scan pressed → progress shown (s)", "Listing (s)", "Indexing (s)", "Reading (s)", "Saving (s)", "Saving 100% → first 2D picture (s)", "Scan pressed → first 2D picture (s)", "Progress line unchanged, longest (s)", "Longest long task in the scan (s)", "Slowest answer to a probe in the scan (s)", "Peak JS heap (MiB)", "Peak tab PSS, scan tab (MiB)", "Peak browser PSS, all processes (MiB)", "Peak browser RSS sum (MiB)", "Search results after typing (ms)", "Pin to settled picture (s)", "3D press → canvas (s)", "3D frames a second (pinned)", "Filled copy (MiB)", "Save click → download (s)", "Reopen → first 2D picture (s)", "Longest long task on reopening (s)", "Errors in console"];
const lines = [`| ${head.join(" | ")} |`, `| ${head.map((_, i) => (i < 3 ? "---" : "---:")).join(" | ")} |`, ...rows.map((row) => `| ${row.join(" | ")} |`)];
fs.writeFileSync(path.join(here, "table.md"), `${lines.join("\n")}\n`);
console.log(lines.join("\n"));
