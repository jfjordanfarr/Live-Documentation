// A seeded sample of the census's bare names standing anywhere but a command's text, each equal to an object its scan
// creates, printed with its context for a hand reading: is it a use of that object, or no use (a label, a key, a
// comparison, an in-memory table's name)? The readings are in hand-reading-bare.json.
// Usage: node sample-bare.mjs <seed> <size> <census.json>...
import fs from "node:fs";

const [seedText, sizeText, ...files] = process.argv.slice(2);
let a = Number(seedText);
const random = () => {
  a |= 0; a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pool = [];
for (const file of files) {
  for (const [name, census] of Object.entries(JSON.parse(fs.readFileSync(file, "utf8")))) {
    for (const place of census.all) {
      if (place.form === "a bare name" && place.class === "created in the scan" && !["CommandText =", "a command's constructor", "after CommandType.StoredProcedure", "a string constant", "GetStoredProcCommand("].includes(place.position) && !String(place.position).startsWith("a call that passes")) pool.push({ name, ...place });
    }
  }
}
pool.sort((x, y) => `${x.name}${x.file}${x.line}${x.names}`.localeCompare(`${y.name}${y.file}${y.line}${y.names}`));
const chosen = [];
const taken = new Set();
while (chosen.length < Math.min(Number(sizeText), pool.length)) {
  const index = Math.floor(random() * pool.length);
  if (taken.has(index)) continue;
  taken.add(index);
  chosen.push(pool[index]);
}
console.log(`pool ${pool.length}`);
chosen.forEach((place, index) => console.log(`${index + 1}. ${place.name} ${place.file}:${place.line} «${place.names[0]}» ${String(place.before).slice(-110)} | ${String(place.after ?? "").slice(0, 60)}`));
