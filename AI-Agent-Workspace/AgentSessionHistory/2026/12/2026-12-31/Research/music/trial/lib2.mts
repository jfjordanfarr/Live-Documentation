import { load, type Loaded } from "./lib.mts"; export { load, NAMES, writeNow } from "./lib.mts";
import { heardIn } from "./ours/heard.ts"; import { answer, ask, FIRST, OWN, write } from "./ours/piece.ts"; import { characterOf, NONE } from "./ours/character.ts"; import type { Own } from "./ours/character.ts";
/* STEPS */ const tuned = new Map<string, any>();
/** Writes the piece of a project with so much of its own. */
export function writeOurs(l: Loaded, long: number | undefined, own: Partial<Own>, more: any = {}) {
  const files = heardIn(l.data), houseOf = (f: number) => l.houseBy[f], settings = { ...structuredClone(FIRST), ...more, own: { ...NONE, ...own } }, character = characterOf(files, l.moments, houseOf, l.houses), question = ask(files, l.moments, settings as any, l.data.past ?? [], l.data.tuned, character, houseOf);
  if (settings.own.register && settings.own.row === 5) { settings.steps = [0, 2, 5, 7, 9]; if (character.bodies.filter((b: any) => b.at === b.at).length) settings.pulls = { ...settings.pulls, height: 1.5, use: 1.5, together: 1.5 }; } if (process.env.PULL) for (const k of ['use', 'together'] as const) settings.pulls[k] = Number(process.env.PULL); if (process.env.APART) settings.pulls.apart = Number(process.env.APART); if (process.env.HEIGHT) settings.pulls.height = Number(process.env.HEIGHT); const key = `${l.name} ${settings.own.register} ${settings.own.row}`; let notes = tuned.get(key); if (!notes) { const known = new Map(l.data.pitches as [number, number][]); notes = answer(question, settings.own.register ? undefined : Float64Array.from(question.items, ({ file }: any) => known.get(file) ?? 0)); tuned.set(key, notes); }
  const piece: any = write(files, l.moments, question, notes, { slices: l.slices, houseOf, houses: l.houses, long, days: l.data.days }, character); return { piece, files, question, notes, settings, character };
}
export { OWN, NONE, FIRST };
