// Cross-corpus zero-loss verifier for the 2026-12-07 Freeze-D.R.Y. pass over AI-Agent-Workspace/Memory/.
// Compares git HEAD baseline (default 8111e3df5) against current working-tree Memory files (and optional extra files).
import { execFileSync } from "node:child_process";
import fs from "node:fs";

const baseRef = process.argv[2] || "8111e3df5";
const mode = process.argv[3] || "";
const memoryFiles = ["owner.md", "direction.md", "ideas.md", "narrative.md"];
const recordPath = "AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-07/2026-12-07.1.record.md";

function extractQuotes(text, minLen = 20) {
  const out = [];
  const odd = [];
  text.split("\n").forEach((line, idx) => {
    const masked = line
      .replace(/\\"/g, "\u0001")
      .replace(/`[^`]*`/g, (m) => m.replace(/"/g, "\u0002"));
    for (const m of masked.matchAll(/"([^"]*)"|“([^”]*)”/g)) {
      const q = (m[1] ?? m[2]).replace(/[\u0001\u0002]/g, '"').trim();
      if (q.length >= minLen) out.push({ q, line: idx + 1 });
    }
    const straightCount = (masked.match(/"/g) || []).length;
    if (straightCount % 2 === 1) odd.push(idx + 1);
  });
  return { out, odd };
}

const norm = (s) =>
  s
    .replace(/\\"/g, '"')
    .replace(/[_*`]/g, "")
    .replace(/\s*\.\.\.\s*|\s*…\s*/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const oldTexts = {};
const newTexts = {};
let oldTotal = 0;
let newTotal = 0;

for (const file of memoryFiles) {
  const rel = `AI-Agent-Workspace/Memory/${file}`;
  oldTexts[file] = execFileSync("git", ["show", `${baseRef}:${rel}`], { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 });
  newTexts[file] = fs.readFileSync(rel, "utf8");
  const ob = Buffer.byteLength(oldTexts[file], "utf8");
  const nb = Buffer.byteLength(newTexts[file], "utf8");
  oldTotal += ob;
  newTotal += nb;
  const pct = (((nb - ob) / ob) * 100).toFixed(1);
  console.log(`${file.padEnd(14)} ${String(ob).padStart(7)} B -> ${String(nb).padStart(7)} B (${pct}%)`);
}
console.log(`${"TOTAL".padEnd(14)} ${String(oldTotal).padStart(7)} B -> ${String(newTotal).padStart(7)} B (${(((newTotal - oldTotal) / oldTotal) * 100).toFixed(1)}%)`);

const todayRecord = fs.existsSync(recordPath) ? fs.readFileSync(recordPath, "utf8") : "";
const allOldNorm = norm(Object.values(oldTexts).join("\n") + "\n" + todayRecord);
const allNewNorm = norm(Object.values(newTexts).join("\n"));

for (const file of memoryFiles) {
  const oQ = extractQuotes(oldTexts[file], 20);
  const nQ = extractQuotes(newTexts[file], 20);
  const missingAnywhere = [];
  const seen = new Set();
  for (const { q, line } of oQ.out) {
    const nq = norm(q);
    if (seen.has(nq)) continue;
    seen.add(nq);
    if (!allNewNorm.includes(nq)) {
      // Check 8-word window partial match
      const words = nq.split(" ");
      let partial = false;
      for (let i = 0; i + 8 <= words.length && !partial; i++) {
        if (allNewNorm.includes(words.slice(i, i + 8).join(" "))) partial = true;
      }
      if (!partial) missingAnywhere.push({ line, q });
    }
  }
  const invented = nQ.out.filter(({ q }) => !allOldNorm.includes(norm(q)));
  console.log(
    `  [quotes ${file}] old=${oQ.out.length} new=${nQ.out.length} missingAcrossAllMemory=${missingAnywhere.length} invented=${invented.length} oddNew=${JSON.stringify(nQ.odd)}`
  );
  if (mode === "--list") {
    for (const m of missingAnywhere) console.log(`    MISSING [${file}:${m.line}] ${m.q.slice(0, 140)}`);
    for (const inv of invented) console.log(`    INVENTED [${file}:${inv.line}] ${inv.q.slice(0, 140)}`);
  }
}

// Check commit hashes in direction.md (7-10 lowercase hex tokens inside backticks)
const dirHashes = [...newTexts["direction.md"].matchAll(/`([0-9a-f]{7,10})`/g)].map((m) => m[1]);
console.log(`  [direction.md backtick hex hashes] count=${dirHashes.length}`, dirHashes.slice(0, 10));
