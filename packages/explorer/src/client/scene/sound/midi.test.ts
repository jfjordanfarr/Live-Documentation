import { describe, expect, it } from "vitest";

import type { Note } from "./cadence";
import { layOut, PACES } from "./calendar";
import type { Piece } from "./estate";
import { midiOf } from "./midi";
import { REACH } from "./mixer";
import { FIRST } from "./piece";

const HOW = { voices: FIRST.voices, reach: REACH, echo: 0.4 }, note = (at: number, more: Partial<Note> = {}): Note => ({ at, hertz: 41.7 * 4, voice: "code", loud: 0.5, side: [0, 0], how: "changed", files: [0], ...more });
const pieceOf = (notes: Note[], bars?: number[], length = 40): Piece => ({ score: { notes, rings: [], starts: [], ends: [], length, pulse: [], ...(bars ? { bars } : {}) }, slices: [], told: [], strokes: 0, changes: 0 });
interface Read { tracks: { name: string; program?: number; bend?: number; notes: { at: number; long: number; key: number; loud: number }[] }[]; metres: [seconds: number, beats: number][]; marks: [seconds: number, name: string][] }
/** Reads a file as the standard has it, with every moment in seconds by the tempo that holds there. */
function read(bytes: Uint8Array): Read {
  const view = new DataView(bytes.buffer), ticks = view.getUint16(12), tempos: [number, number][] = [], out: Read = { tracks: [], metres: [], marks: [] }, raw: { name: string; program?: number; bend?: number; on: [number, number, number][]; off: [number, number][] }[] = [], marks: [number, string][] = [], metres: [number, number][] = []; expect(new TextDecoder().decode(bytes.subarray(0, 4))).toBe("MThd");
  for (let at = 14; at < bytes.length;) { const end = at + 8 + view.getUint32(at + 4); at += 8; let tick = 0; const own: (typeof raw)[number] = { name: "", on: [], off: [] }, seven = (): number => { let v = 0; for (;;) { const byte = bytes[at++]; v = v * 128 + (byte & 127); if (byte < 128) return v; } }; while (at < end) { tick += seven(); const status = bytes[at++]; if (status === 255) { const type = bytes[at++], long = seven(), body = bytes.subarray(at, at + long); at += long; if (type === 3) own.name = new TextDecoder().decode(body); if (type === 6) marks.push([tick, new TextDecoder().decode(body)]); if (type === 81) tempos.push([tick, body[0] * 65536 + body[1] * 256 + body[2]]); if (type === 88) metres.push([tick, body[0]]); } else if (status >> 4 === 12) own.program = bytes[at++]; else { const a = bytes[at++], b = bytes[at++]; if (status >> 4 === 9) own.on.push([tick, a, b]); else if (status >> 4 === 8) own.off.push([tick, a]); else if (status >> 4 === 14) own.bend = a + 128 * b - 8192; } } raw.push(own); }
  const seconds = (tick: number): number => { let sum = 0; tempos.forEach(([from, each], i) => { const until = Math.min(tick, tempos[i + 1]?.[0] ?? Infinity); if (until > from) sum += (until - from) / ticks * each / 1e6; }); return sum; };
  out.tracks = raw.map(({ name, program, bend, on, off }) => ({ name, program, bend, notes: on.map(([tick, key, loud]) => ({ at: seconds(tick), long: seconds(off.find(([end, which]) => which === key && end > tick)![0]) - seconds(tick), key, loud })) })); out.marks = marks.map(([tick, name]) => [seconds(tick), name]); out.metres = metres.map(([tick, beats]) => [seconds(tick), beats]); return out;
}

describe("the song as notes", () => {
  it("has each note at its moment, also where a bar lingers, and each instrument on a track of its own", () => {
    const bars = [0.6, 2.6, 4.9, 6.9], file = read(midiOf(pieceOf([note(0.6), note(3.1, { hertz: 41.7 * 64, loud: 0.1 }), note(4.9, { voice: "ties", long: 1.5 }), note(7.3, { voice: "roots", hertz: 41.7 * 2, long: 0.8 }), note(5, { voice: "unread" })], bars), HOW, "weeks", "Title"));
    expect(file.tracks.map(({ name }) => name).sort()).toEqual(["Cellos", "Marimba", "Title", "Trombone", "Xylophone"]); const all = Object.fromEntries(file.tracks.map(({ name, notes }) => [name, notes[0]])); expect(all.Marimba.at).toBeCloseTo(0, 3); expect(all.Xylophone.at).toBeCloseTo(2.5, 3); expect(all.Cellos.at).toBeCloseTo(4.3, 3); expect(all.Cellos.long).toBeCloseTo(1.5, 2); expect(all.Trombone.at).toBeCloseTo(6.7, 3); expect(all.Marimba.loud).toBeGreaterThan(all.Xylophone.loud);
    expect(file.tracks.find(({ name }) => name === "Trombone")!.program).toBe(57); expect(file.metres).toEqual([[0, 7]]);
  });
  it("has no note that is only drawn", () => { const { tracks } = read(midiOf(pieceOf([note(1), note(2, { voice: "ties", long: 1, silent: true })]), HOW, undefined, "")); expect(tracks.flatMap(({ notes }) => notes)).toHaveLength(1); });
  it("has the calendar's own metre at every speed", () => {
    const DAY = 864e5, times = Array.from({ length: 300 }, (_, i) => Date.UTC(2025, 0, 6, 12) + 2 * i * DAY), of = { years: [3], months: [4, 5], weeks: [7], days: [4] }; for (const pace of PACES) { const { bars } = layOut(times, pace, 1), at = bars.map(bar => 0.6 + 0.135 * bar.at); const { metres } = read(midiOf(pieceOf([note(1)], at, at.at(-1)! + 3), HOW, pace, "")); expect([...new Set(metres.map(([, beats]) => beats))].sort(), pace).toEqual(of[pace]);
      // Of months each with as many weeks as it has.
      if (pace === "months") { const weeks = bars.map(bar => bar.groups[0] + bar.groups[1]), heard = at.slice(0, -1).map(from => metres.filter(([when]) => when <= from - 0.6 + 0.01).at(-1)![1]); expect(heard).toEqual(weeks.slice(0, -1)); } }
  });
  it("says a figure twice, tells chapters, and is tuned as the recording is", () => {
    const file = read(midiOf(pieceOf([note(1, { again: 0.5, sung: 0 })]), HOW, undefined, "", [{ at: 1, name: "March" }])), [, track] = file.tracks; expect(track.notes.map(({ at }) => Math.round(1000 * at))).toEqual([1000, 1500]); expect(track.notes[1].loud).toBeLessThan(track.notes[0].loud); expect(file.marks).toEqual([[1, "March"]]);
    const hertz = 440 * 2 ** ((track.notes[0].key + 2 * track.bend! / 8192 - 69) / 12); expect(1200 * Math.log2(hertz / (41.7 * 4))).toBeCloseTo(0, 0);
  });
});
