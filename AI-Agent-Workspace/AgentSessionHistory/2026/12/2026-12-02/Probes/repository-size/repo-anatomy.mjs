// Where the repository's stored bytes sit: by kind of file, and by whether the
// content is still in the tip's tree or only in history. Reads git, changes nothing.
import { execSync } from "node:child_process";

const sh = (cmd) => execSync(cmd, { encoding: "utf8", maxBuffer: 1 << 30 });
const tip = process.argv[2] ?? "HEAD";

// every object reachable from any ref, with the path it was first met under
const all = sh(
  "git rev-list --objects --all | git cat-file --batch-check='%(objecttype) %(objectname) %(objectsize) %(objectsize:disk) %(rest)'",
)
  .split("\n")
  .filter(Boolean)
  .map((l) => {
    const [type, id, size, disk, ...rest] = l.split(" ");
    return { type, id, size: +size, disk: +disk, path: rest.join(" ") };
  });

const inTip = new Set(
  sh(`git ls-tree -r ${tip}`)
    .split("\n")
    .filter(Boolean)
    .map((l) => l.split(/\s+/)[2]),
);

const kindOf = (o) => {
  if (o.type !== "blob") return `(${o.type}s)`;
  const p = o.path.toLowerCase();
  if (/\.(png)$/.test(p)) return "png";
  if (/\.(jpe?g)$/.test(p)) return "jpeg";
  if (/\.(webp|gif|webm|mp4|avif)$/.test(p)) return "other media";
  if (p.includes("agentsessionhistory") && /\.(md|txt|json|jsonl|log)$/.test(p)) return "chat record text";
  if (p.startsWith(".mdmd/") || p.includes(".mdmd.md")) return "live docs and design text";
  if (/\.(ts|tsx|js|mjs|css|html)$/.test(p)) return "code";
  if (/\.(json|jsonl)$/.test(p)) return "json";
  if (/\.(md)$/.test(p)) return "markdown";
  return "other";
};

const mib = (n) => (n / 1048576).toFixed(1).padStart(8);
const table = new Map();
for (const o of all) {
  const k = kindOf(o);
  const row = table.get(k) ?? { tipDisk: 0, pastDisk: 0, tipN: 0, pastN: 0 };
  if (o.type === "blob" && inTip.has(o.id)) (row.tipDisk += o.disk), row.tipN++;
  else (row.pastDisk += o.disk), row.pastN++;
  table.set(k, row);
}
console.log("stored bytes (MiB, as packed), by kind:   in tip tree | history only");
let tipSum = 0;
let pastSum = 0;
for (const [k, r] of [...table].sort((a, b) => b[1].tipDisk + b[1].pastDisk - a[1].tipDisk - a[1].pastDisk)) {
  console.log(`${k.padEnd(28)} ${mib(r.tipDisk)} (${String(r.tipN).padStart(6)})  ${mib(r.pastDisk)} (${String(r.pastN).padStart(6)})`);
  tipSum += r.tipDisk;
  pastSum += r.pastDisk;
}
console.log(`${"total".padEnd(28)} ${mib(tipSum)}           ${mib(pastSum)}`);

// pictures by the dev day whose folder they sit in
const day = /AgentSessionHistory\/(\d{4})\/(\d{2})\/(\d{4}-\d{2}-\d{2})/;
const days = new Map();
for (const o of all) {
  if (o.type !== "blob") continue;
  const k = kindOf(o);
  if (k !== "png" && k !== "jpeg" && k !== "other media") continue;
  const d = day.exec(o.path)?.[3] ?? "(outside a day folder)";
  const row = days.get(d) ?? { tip: 0, past: 0 };
  if (inTip.has(o.id)) row.tip += o.disk;
  else row.past += o.disk;
  days.set(d, row);
}
console.log("\npictures by day folder (MiB):   still in tip | history only");
for (const [d, r] of [...days].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
  if (r.tip + r.past < 1048576) continue;
  console.log(`${d.padEnd(24)} ${mib(r.tip)}  ${mib(r.past)}`);
}

// the largest history-only items, to see what a rewrite could reclaim
console.log("\nlargest history-only blobs:");
for (const o of all
  .filter((o) => o.type === "blob" && !inTip.has(o.id))
  .sort((a, b) => b.disk - a.disk)
  .slice(0, 12))
  console.log(`${mib(o.disk)}  ${o.path}`);

// history-only bytes grouped by top folders
const groups = new Map();
for (const o of all) {
  if (o.type !== "blob" || inTip.has(o.id)) continue;
  const g = o.path.split("/").slice(0, 3).join("/");
  groups.set(g, (groups.get(g) ?? 0) + o.disk);
}
console.log("\nhistory-only bytes by folder (MiB):");
for (const [g, n] of [...groups].sort((a, b) => b[1] - a[1]).slice(0, 12)) console.log(`${mib(n)}  ${g}`);
