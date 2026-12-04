// The page walks' numbers as one Markdown table, from each walk's run.json.
//   node walks-table.mjs <run.json> [<run.json> ...]
// 2026-12-04, builder wild.
import fs from "node:fs";

const runs = process.argv.slice(2).map((file) => JSON.parse(fs.readFileSync(file, "utf8")));
const s = (ms) => (ms == null ? "—" : (ms / 1000).toFixed(1));
const rows = [
  ["Load average at the start", (r) => r.loadAtStart ?? "—"],
  ["The screen's totals as it opens", (r) => r.leaveOut?.totals?.replace(/Choose another folder.*$/u, "") ?? "—"],
  ["\"What these folders hold\" says", (r) => r.leaveOut?.proposalText?.replace("What these folders hold", "") ?? "—"],
  ["Drop → leave-out screen ready (s)", (r) => s(r.marks?.leaveOutReady)],
  ["Scan pressed → first picture (s)", (r) => (r.marks?.mapPlaced != null && r.marks?.scanClicked != null ? s(r.marks.mapPlaced - r.marks.scanClicked) : "—")],
  ["Progress line unchanged, longest (s)", (r) => s(r.headingLongestUnchangedMs)],
  ["Longest task in the scan (s)", (r) => s(r.scanStretch?.longestTaskMs)],
  ["Long tasks in the scan, total (s)", (r) => s(r.scanStretch?.longTaskMsTotal)],
  ["Slowest answer to a probe (s)", (r) => s(r.scanStretch?.slowestAnswerMs)],
  ["Peak tab PSS (MiB)", (r) => r.memoryPeak?.rendererPss?.value ?? "—"],
  ["Peak PSS, all the browser's processes (MiB)", (r) => r.memoryPeak?.pss?.value ?? "—"],
  ["Peak JS heap (MiB)", (r) => r.memoryPeak?.heapUsed?.value ?? "—"],
  ["Stats line", (r) => r.statsLine ?? "—"],
  ["Errors in the console", (r) => (r.console ?? []).filter((c) => c.type === "error").length],
  ["The walk's notes", (r) => (r.notes ?? []).join("; ") || "none"]
];
console.log(`| | ${runs.map((r) => r.name).join(" | ")} |`);
console.log(`| --- |${runs.map(() => " ---: |").join("")}`);
for (const [label, read] of rows) console.log(`| ${label} | ${runs.map((r) => String(read(r)).replace(/\|/gu, "\\|")).join(" | ")} |`);
