// Compares two folders of picture records made by picture-record.mts, value for value:
//   node compare.mjs <folder A> <folder B> [scenario...]
// "Written values" are what the page wrote (every style, with its declarations sorted, every path, band and lane, the
// root's record of its choice); "screen readings" are the scenario instrument's boxes, dots and sampled wires in screen
// pixels. Every difference counts; the largest numeric one of the screen readings is reported. Prints the first lines of
// each differing picture and a total.
import fs from "node:fs";
import path from "node:path";

const [a, b, ...only] = process.argv.slice(2);
const sorted = text => (typeof text === "string" && text.includes(":") && text.includes(";") ? text.split(";").map(part => part.trim()).filter(Boolean).sort().join("; ") : text);
const files = fs.readdirSync(b).filter(file => file.endsWith(".json") && (!only.length || only.includes(file.replace(/\.json$/u, ""))));
let steps = 0, cards = 0, wires = 0, writtenPictures = 0, writtenValues = 0, screenPictures = 0, largest = 0;
for (const file of files.sort()) {
  const left = JSON.parse(fs.readFileSync(path.join(a, file), "utf8")), right = JSON.parse(fs.readFileSync(path.join(b, file), "utf8"));
  for (let i = 0; i < Math.max(left.length, right.length); i++) {
    const x = left[i], y = right[i];
    steps++;
    cards += y.reading.cards.length;
    wires += y.reading.wires.length;
    const written = [], screen = [];
    let most = 0;
    const walk = (at, u, v, found) => {
      if (typeof u === "number" && typeof v === "number") {
        if (u !== v) { found.push(`${at}: ${u} | ${v}`); most = Math.max(most, Math.abs(u - v)); }
        return;
      }
      if (typeof u !== typeof v || u === null || v === null || typeof u !== "object") {
        const su = sorted(u), sv = sorted(v);
        if (JSON.stringify(su) === JSON.stringify(sv)) return;
        if (typeof su === "string" && typeof sv === "string") {
          const parts = text => new Set(text.split(/; |\|/u));
          const l = parts(su), r = parts(sv);
          found.push(`${at}: ${[...l].filter(p => !r.has(p)).join("; ")} | ${[...r].filter(p => !l.has(p)).join("; ")}`);
        } else found.push(`${at}: ${JSON.stringify(su)?.slice(0, 200)} | ${JSON.stringify(sv)?.slice(0, 200)}`);
        return;
      }
      for (const key of new Set([...Object.keys(u), ...Object.keys(v)])) walk(`${at}.${key}`, u[key], v[key], found);
    };
    walk("written", { ...x.extras, grid: null }, { ...y.extras, grid: null }, written);
    walk("screen", { ...x.reading, consoleErrors: null, screenshot: null }, { ...y.reading, consoleErrors: null, screenshot: null }, screen);
    if (written.length) { writtenPictures++; writtenValues += written.length; console.log(`${file} ${x.step}: ${written.length} written values differ\n  ${written.slice(0, 6).join("\n  ")}`); }
    if (screen.length) { screenPictures++; largest = Math.max(largest, most); console.log(`${file} ${x.step}: ${screen.length} screen readings differ, the largest by ${most.toExponential(2)} px`); }
  }
}
console.log(`compared ${files.length} scenarios, ${steps} settled pictures, ${cards} cards, ${wires} wires: written values differ in ${writtenPictures} pictures (${writtenValues} values), screen readings in ${screenPictures} (the largest by ${largest.toExponential(2)} px)`);
