// A seeded sample of the places the by-name rule's two positions would draw a line from, across the repositories,
// each printed with its source line for reading by hand: is the name a procedure's by intent, and is the line true of
// the text? Usage: node by-name-sample.mjs <design.json> <cache with the checkouts> <seed> <size>
import fs from "node:fs";
import path from "node:path";

const [designFile, cache, seedText, sizeText] = process.argv.slice(2);
const design = JSON.parse(fs.readFileSync(designFile, "utf8"));
const pool = [];
for (const [corpus, result] of Object.entries(design)) {
  for (const place of result.found ?? []) if (place.binds.length) pool.push({ corpus, ...place });
}
function random(seed) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const next = random(Number(seedText));
for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
console.log(`${pool.length} places bind; the first ${sizeText} after a seeded shuffle:`);
for (const place of pool.slice(0, Number(sizeText))) {
  const lines = fs.readFileSync(path.join(cache, place.corpus, place.file), "utf8").split(/\r?\n/u);
  console.log(`${place.corpus} ${place.file}:${place.line} [${place.form}] ${place.name} -> ${place.binds.length} script(s)\n    ${lines[place.line - 1].trim().slice(0, 200)}`);
}
