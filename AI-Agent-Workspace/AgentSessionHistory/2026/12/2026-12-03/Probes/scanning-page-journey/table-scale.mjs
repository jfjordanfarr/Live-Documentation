// The third milestone's table: the drag road against the input's, on DNN and on the folder of the owner's scale.
//   node table-scale.mjs <run folder> ...    writes runs-scale/<name>.json and table-scale.md beside this file
import fs from "node:fs";
import path from "node:path";

const here = import.meta.dirname;
fs.mkdirSync(path.join(here, "runs-scale"), { recursive: true });
const s = (ms) => (ms == null ? "—" : (ms / 1000).toFixed(1));
const rows = [];
for (const folder of process.argv.slice(2)) {
  const name = path.basename(folder);
  const r = JSON.parse(fs.readFileSync(path.join(folder, "run.json"), "utf8"));
  const m = r.marks;
  const lo = r.leaveOut ?? {};
  const inScan = (r.headings ?? []).filter((h) => h[0] >= (m.scanClicked ?? Infinity));
  let still = 0;
  for (let i = 1; i < inScan.length; i++) still = Math.max(still, inScan[i][0] - inScan[i - 1][0]);
  if (m.mapPlaced != null && inScan.length) still = Math.max(still, m.mapPlaced - inScan.at(-1)[0]);
  // The rate a scan settles to: files counted in its last ten minutes of headings, or all of them.
  const counted = inScan.map((h) => [h[0], Number((/\(([\d,]+)\//u.exec(h[1])?.[1] ?? "").replace(/,/gu, "")), String(h[1]).replace(/\s*\(.*$/u, "")]).filter((h) => Number.isFinite(h[1]) && h[1] > 0);
  const last = counted.at(-1);
  const window = last ? counted.filter((h) => h[2] === last[2] && h[0] >= last[0] - 600_000) : [];
  const rate = window.length > 1 ? Math.round(((window.at(-1)[1] - window[0][1]) / ((window.at(-1)[0] - window[0][0]) / 60_000))) : null;
  r.settledRate = rate === null ? null : { perMinute: rate, under: last[2], lastShown: inScan.at(-1)?.[1] };
  fs.writeFileSync(path.join(here, "runs-scale", `${name}.json`), `${JSON.stringify(r, null, 1)}\n`);
  rows.push([
    name,
    r.webglRenderer?.includes("SwiftShader") ? "software, CPU ×4" : "card, CPU ×1",
    r.dropHandle ? `drag (${r.dropHandle} handle)` : "input",
    lo.totals?.replace(/ will be read.*/u, "") ?? "—",
    s(m.leaveOutShown != null ? m.leaveOutShown - m.folderChosen : null),
    s(m.leaveOutReady != null ? m.leaveOutReady - m.folderChosen : null),
    s(r.leaveOutStretch?.longestTaskMs),
    lo.proposalsAnswerMs != null ? s(lo.proposalsAnswerMs) : "—",
    lo.totalsWithProposals?.replace(/\d+ look like.*/u, "") ?? "—",
    lo.editAnswerMs != null ? s(lo.editAnswerMs) : "—",
    s(m.mapPlaced != null ? m.mapPlaced - m.scanClicked : null) + (m.mapPlaced == null ? ` (stopped: ${inScan.at(-1)?.[1] ?? "?"})` : ""),
    s(still),
    s(r.scanStretch?.longestTaskMs ?? r.leaveOutStretch?.longestTaskMs),
    rate === null ? "—" : `${rate.toLocaleString("en-US")} a minute (${last[2]})`,
    r.memoryPeak?.heapUsed?.value ?? "—",
    r.memoryPeak?.rendererPss?.value ?? "—",
    r.memoryPeak?.pss?.value ?? "—",
    r.statsLine ?? "—"
  ]);
}
const head = ["Run", "Machine", "Road", "Files listed", "Chosen → leave-out shown (s)", "Chosen → leave-out ready (s)", "Longest task, choice to ready (s)", "Suggestion pressed → answer (s)", "With the suggestion", "One typed line → answer (s)", "Scan pressed → first picture (s)", "Longest still stretch in the scan (s)", "Longest task in the scan (s)", "Rate it settled to", "Peak JS heap (MiB)", "Peak tab PSS (MiB)", "Peak browser PSS (MiB)", "Stats line"];
const lines = [`| ${head.join(" | ")} |`, `| ${head.map((_, i) => (i < 4 || i === 8 || i === 13 || i === 17 ? "---" : "---:")).join(" | ")} |`, ...rows.map((row) => `| ${row.join(" | ")} |`)];
fs.writeFileSync(path.join(here, "table-scale.md"), `${lines.join("\n")}\n`);
console.log(lines.join("\n"));
