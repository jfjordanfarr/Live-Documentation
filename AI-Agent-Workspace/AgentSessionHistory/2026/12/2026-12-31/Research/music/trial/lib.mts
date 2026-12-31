// Asks the sound code the very question the page asks it (scene.ts, tuner.ts), in Node.
import { readFileSync } from "node:fs";
export const NAMES = "bedtools brain-simulator bugnet commons-lang dbatools grape json-net libuv nvda online-boutique prometheus requests ripgrep samtools t3code tsqlt utplsql".split(" ");
export interface Loaded { name: string; data: any; moments: any[]; slices: number[][]; houseBy: Int16Array; houses: number; houseNames: string[]; paths: string[]; kinds: (string|undefined)[]; }
export function load(name: string): Loaded {
  const data = JSON.parse(readFileSync(new URL(`data/${name}.json`, import.meta.url), "utf8")), paths: string[] = data.paths ?? data.files.map((f: any) => f[0]), at = new Map(paths.map((p, i) => [p, i]));
  const houseBy = new Int16Array(paths.length).fill(-1), houseNames = data.systems.map((s: any) => s.name);
  data.systems.forEach((s: any, h: number) => { const lay = (f: any): void => { for (const u of f.u) if (typeof u[4] === "number") houseBy[at.get(data.files[u[4]][0])!] = h; else lay(u[4]); }; if (s.nest) lay(s.nest); });
  const kinds: (string|undefined)[] = new Array(paths.length); for (const f of data.files) kinds[at.get(f[0])!] = f[1];
  const moments = data.moments ?? data.days.map(({ came, changed, left, at }: any) => ({ at, came, changed, left }));
  let k = 0; const slices: number[][] = data.days ? data.days.map(({ at }: any) => { const list: number[] = []; while (k < moments.length && moments[k].at <= at) list.push(k++); return list; }) : moments.map((_: any, i: number) => [i]);
  return { name, data, moments, slices, houseBy, houses: data.systems.length, houseNames, paths, kinds };
}
export async function writeNow(l: Loaded, long: number | undefined, how = "now", change: (s: any) => any = s => s) {
  const { heardIn } = await import(`./${how}/heard.ts`), { ask, answer, write, FIRST } = await import(`./${how}/piece.ts`);
  const files = heardIn(l.data), settings = change(structuredClone(FIRST)), question = ask(files, l.moments, settings, l.data.past ?? [], l.data.tuned), known = new Map(l.data.pitches as [number, number][]);
  const notes = answer(question, Float64Array.from(question.items, ({ file }: any) => known.get(file) ?? 0));
  const piece = write(files, l.moments, question, notes, { slices: l.slices, houseOf: (f: number) => l.houseBy[f], houses: l.houses, long });
  return { piece, files, question, notes, settings };
}
