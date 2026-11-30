// The root's check of the fault-lines document: every citation of the form ([date][ref]:LINE), and "same record:LINE"
// after it, is followed to the cited file, and the quoted words that stand before the citation are looked for there,
// character for character, first within three lines of the line given and then anywhere in the file.
// Usage, from the repository's root: node <this file> [list]
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
const here = dirname(new URL(import.meta.url).pathname);
const lines = readFileSync(resolve(here, "README.md"), "utf8").split("\n");
const refs = new Map();
for (const l of lines) { const m = /^\[([^\]]+)\]:\s+(\S+)/.exec(l); if (m) refs.set(m[1], resolve(here, m[2])); }
const files = new Map();
const fileOf = path => { if (!files.has(path)) files.set(path, readFileSync(path, "utf8").split("\n")); return files.get(path); };
const cite = /\(\[[^\]]*\]\[([^\]]+)\]:(\d+)(?:, (\d+))?\)|\((?:\[[^\]]*\]\[([^\]]+)\], )?(?:the )?same (?:record|transcript):(\d+)(?:, (\d+))?\)|\(\[[^\]]*\]\[([^\]]+)\]:(\d+)[^)]*\)/g;
let total = 0, near = 0, elsewhere = 0, none = 0, noQuote = 0; const problems = [];
lines.forEach((line, index) => {
  if (/^\[[^\]]+\]:\s/.test(line)) return;
  let last = null, from = 0;
  for (let m; (m = cite.exec(line));) {
    const ref = m[1] ?? m[4] ?? m[7] ?? last; const at = Number(m[2] ?? m[5] ?? m[8]); const second = Number(m[3] ?? m[6] ?? 0);
    last = ref;
    const before = line.slice(from, m.index); from = m.index + m[0].length;
    if (!ref || !refs.has(ref)) { problems.push(`README:${index + 1} unknown reference ${ref}`); continue; }
    total += 1;
    const source = fileOf(refs.get(ref));
    const window = n => source.slice(Math.max(0, n - 4), n + 3).join("\n");
    const whole = source.join("\n");
    const pieces = before.split('"').filter((_, i) => i % 2 === 1).map(p => p.trim()).filter(p => p.length >= 12);
    const candidates = pieces.length ? pieces : before.split('"').map(p => p.trim()).filter(p => p.length >= 20);
    if (!before.includes('"')) { noQuote += 1; continue; }
    const windows = window(at) + (second ? "\n" + window(second) : "");
    const inWindow = candidates.filter(p => windows.includes(p));
    const inFile = candidates.filter(p => !windows.includes(p) && whole.includes(p));
    if (inWindow.length) near += 1;
    else if (inFile.length) { elsewhere += 1; const where = whole.slice(0, whole.indexOf(inFile[0])).split("\n").length; problems.push(`README:${index + 1} [${ref}]:${at} found at line ${where}, not near ${at}: ${inFile[0].slice(0, 70)}`); }
    else { none += 1; problems.push(`README:${index + 1} [${ref}]:${at} NOT FOUND: ${(candidates.at(-1) ?? "").slice(0, 90)}`); }
  }
});
console.log(`${total} citations with a line; quoted words found within three lines of it: ${near}; found elsewhere in the cited file: ${elsewhere}; not found: ${none}; citations with no quotation before them: ${noQuote}`);
if (process.argv[2] === "list") for (const p of problems) console.log(p);
