// Samples the names the C# reader left unlinked as "declared only outside the project's reach", from the generator's
// own words (`npm run live-docs:generate -- … --verbose`, saved to a file), and for each the files of the scan that
// declare a type of its last name, found by a plain pattern, to read by eye. It judges nothing.
//
// Usage: node sample-outside.mjs <generate output> <scanned folder> [--sample n] [--seed s]
// 2026-12-04, builder bin.
import fs from "node:fs";
import path from "node:path";

const [output, folder] = process.argv.slice(2);
const option = (name, fallback) => (process.argv.includes(`--${name}`) ? Number(process.argv[process.argv.indexOf(`--${name}`) + 1]) : fallback);
const count = option("sample", 20);
let seed = option("seed", 20261204) >>> 0;
const random = () => { seed = (seed + 0x6d2b79f5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

const line = fs.readFileSync(output, "utf8").split("\n").find((text) => text.includes("declared only outside the project's reach"));
if (!line) throw new Error("no notice of names declared only outside the project's reach in that output");
const subjects = line.replace(/^.*?left unlinked: \d+: /u, "").replace(/\.$/u, "").split("; ").map((subject) => {
  const at = subject.indexOf(": ");
  return { file: subject.slice(0, at), name: subject.slice(at + 2) };
});

const sources = [];
(function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === ".git") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (/\.cs$/iu.test(entry.name)) sources.push(full);
  }
})(path.resolve(folder));
const texts = new Map();
const declarers = (name) => {
  const pattern = new RegExp(`\\b(?:class|struct|interface|enum|delegate\\s+[\\w<>\\[\\],. ]+?)\\s+${name.replace(/[^\w]/gu, "")}\\b`, "u");
  return sources.filter((file) => {
    if (!texts.has(file)) texts.set(file, fs.readFileSync(file, "utf8"));
    return pattern.test(texts.get(file));
  }).map((file) => path.relative(path.resolve(folder), file).split(path.sep).join("/"));
};

console.log(`${subjects.length} names; sampled ${count} by seed`);
const chosen = new Set();
while (chosen.size < Math.min(count, subjects.length)) chosen.add(Math.floor(random() * subjects.length));
for (const index of [...chosen].sort((a, b) => a - b)) {
  const { file, name } = subjects[index];
  const segments = name.split(".");
  console.log(`${file}: ${name}`);
  for (const segment of segments) {
    const found = declarers(segment);
    if (found.length > 0) { console.log(`  ${segment} declared in ${found.length}: ${found.slice(0, 6).join(", ")}${found.length > 6 ? ", …" : ""}`); break; }
  }
}
