// Mixes an exported piece into raw stereo floats with the product's own mixer: render.mts <piece.json> <out.f32> <rate> [from] [to] [house]
import { readFileSync, writeFileSync } from "node:fs"; import { Mixer, packed } from "./ours/mixer.ts"; import { FIRST } from "./ours/piece.ts";
const jobs = process.argv.slice(2).map(x => x.split("|")); const K = ["code", "test", "words", "thing"], H = ["came", "changed", "left"];
for (const [file, out, rate_, from_ = "0", to_ = "1e9", house = ""] of jobs) {
  const p = JSON.parse(readFileSync(file, "utf8")), rate = +rate_, from = +from_, to = Math.min(+to_, p.length + 2), notes = p.notes.filter((x: any) => house === "" || x[4] === +house).map(([at, pitch, voice, loud, h, how]: any) => ({ at, hertz: 41.7 * 2 ** pitch, voice: K[voice], loud, side: 0, how: H[how], files: [h] }));
  // where it stands from left to right is not kept in the export: buildings are spread evenly
  const hs = [...new Set(notes.map((x: any) => x.files[0]))].sort() as number[]; for (const x of notes) x.side = hs.length > 1 ? -0.7 + 1.4 * hs.indexOf(x.files[0]) / (hs.length - 1) : 0;
  const mixer = new Mixer(rate, packed({ notes, rings: [] } as any, f => f), FIRST.voices, p.bodies ?? []); mixer.seek(Math.round(from * rate), FIRST.voices, false);
  const n = Math.round((to - from) * rate), data = new Float32Array(2 * n), step = rate; for (let at = 0; at < n; at += step) { const m = Math.min(step, n - at); for (const { left, right } of mixer.next(m)) for (let i = 0; i < m; i++) { data[2 * (at + i)] += left[i]; data[2 * (at + i) + 1] += right[i]; } } writeFileSync(out, Buffer.from(data.buffer));
}
