// Inspect the raw keyboard-to-paint, wheel dispatch and frame arrival measurements side by side.
import { readFileSync } from "node:fs";
for (const file of process.argv.slice(2)) {
  const { view, paint, events, frames, name, cards, errors, states } = JSON.parse(readFileSync(file));
  const keys = events.filter(e => e[0] === "keydown")
    .map(e => paint.find(p => p[0] === "keydown" && p[1] === e[2])?.[4] ?? "—");
  const wheels = events.filter(e => e[0] === "wheel").map(e => e[3] - e[2]);
  const sample = frames.filter(t => t >= 12000 && t < 25000);
  const gaps = sample.slice(1).map((t, i) => t - sample[i]).sort((a,b) => a - b);
  console.log(file, { view, keys, wheels, ticks: sample.length, median: gaps[Math.floor(gaps.length / 2)], worst: gaps.at(-1), name, cards, errors, states });
}
