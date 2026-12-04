// For each sampled line "<from> -> <to>  [<label>, ...]" (as facts.mts --sample prints them), shows where the source of
// <from> names the label's last part, and where <to> declares it, with line numbers, so that a person can judge each
// line by reading those places. It judges nothing itself.
//   node lines-in-source.mjs <folder scanned> <sample file>
// 2026-12-04, builder wild.
import fs from "node:fs";
import path from "node:path";

const [root, sampleFile] = process.argv.slice(2);
const lines = fs.readFileSync(sampleFile, "utf8").split("\n").filter((l) => l.includes(" -> "));
const read = (p) => { try { return fs.readFileSync(path.join(root, p), "latin1").split(/\r?\n/u); } catch { return null; } };
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
for (const line of lines) {
  const match = /^(.*) -> (.*?)  \[(.*)\]$/u.exec(line);
  if (!match) continue;
  const [, from, to, labels] = match;
  const label = labels.split(", ")[0];
  const name = label.split(".").pop();
  const word = new RegExp(`(^|[^A-Za-z0-9_])${escape(name)}([^A-Za-z0-9_]|$)`, "iu");
  const fromText = read(from);
  const toText = read(to);
  const at = (text) => (text ? text.findIndex((t) => word.test(t)) : -2);
  const fromAt = at(fromText);
  const toAt = at(toText);
  console.log(`\n${from} -> ${to}  [${labels}]`);
  console.log(`  from:${fromAt + 1}: ${fromAt >= 0 ? fromText[fromAt].trim().slice(0, 160) : "(name not found)"}`);
  console.log(`  to:${toAt + 1}: ${toAt >= 0 ? toText[toAt].trim().slice(0, 160) : "(name not found)"}`);
}
