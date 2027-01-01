import { describe, expect, it } from "vitest";

import { filed, LOUDER, Mp3, RATE, type Tags } from "./mp3";

const TAGS: Tags = { title: "A song", of: "Snö & Co", about: "Said of it", length: 4, chapters: [{ at: 0, name: "One" }, { at: 2.5, name: "Two \u00b7 zwei" }] };
/** Four seconds: a low tone, silence, and then a stroke out of it, louder on the left. */
function sound(): [Float32Array, Float32Array] { const n = 4 * RATE, l = new Float32Array(n), r = new Float32Array(n); for (let i = 0; i < n; i++) { const t = i / RATE, v = t < 1.5 ? 0.3 * Math.sin(2 * Math.PI * 220 * t) : t > 2.5 ? 0.8 * Math.exp(-4 * (t - 2.5)) * Math.sin(2 * Math.PI * 1320 * t) : 0; l[i] = v; r[i] = t > 2.5 ? 0.4 * v : v; } return [l, r]; }
const encoded = (many = 1000): Mp3 & { frames: Uint8Array<ArrayBuffer>[] } => { const mp3 = new Mp3(), [l, r] = sound(), frames: Uint8Array<ArrayBuffer>[] = []; for (let at = 0; at < l.length; at += many) { mp3.write(l.subarray(at, at + many), r.subarray(at, at + many)); frames.push(...mp3.take()); } mp3.end(); frames.push(...mp3.take()); return Object.assign(mp3, { frames }); };
const KILOBITS = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
/** What the head of a frame says, read by the letter of the standard and not by the encoder's own words. */
function read(frame: Uint8Array): { size: number; before: number; parts: { bits: number; pairs: number; gain: number }[] } {
  let at = 0; const take = (bits: number): number => { let v = 0; for (; bits--; at++) v = v * 2 + (frame[at >> 3] >> 7 - (at & 7) & 1); return v; }; expect(take(11)).toBe(0x7ff); expect(take(4)).toBe(0b1101); take(1); const kilobits = KILOBITS[take(4)]; expect(take(2)).toBe(0); const pad = take(1); take(9);
  const before = take(9); take(11); return { size: Math.floor(144000 * kilobits / 44100) + pad, before, parts: [0, 1, 2, 3].map(() => { const bits = take(12), pairs = take(9), gain = take(8); take(4 + 1 + 15 + 7 + 3); return { bits, pairs, gain }; }) };
}

describe("the MP3 file (that other decoders read it back as it was is for a browser to say: tests/e2e/song.spec.ts)", () => {
  const { frames, sizes } = encoded(), heads = frames.map(read);
  it("is a row of frames, each as long as it says", () => { expect(frames.length).toBe(Math.ceil((4 * RATE + 1) / 1152) + 1); expect(heads.map(head => head.size)).toEqual(frames.map(frame => frame.length)); expect(sizes).toEqual(frames.map(frame => frame.length)); });
  it("begins each frame's numbers in room that earlier ones left, and never where something stands already", () => {
    let room = 0; heads.forEach(({ size, before, parts }) => { expect(before).toBeLessThanOrEqual(Math.min(511, room)); const long = Math.ceil(parts.reduce((sum, part) => sum + part.bits, 0) / 8); expect(long).toBeLessThanOrEqual(before + size - 36); for (const { bits, pairs } of parts) { expect(bits).toBeLessThan(4096); expect(pairs).toBeLessThanOrEqual(288); } room = before + size - 36 - long; });
    expect(heads.some(({ before }) => before > 0)).toBe(true);
  });
  it("spends its room where something is struck and next to none on silence", () => { const at = (seconds: number): number => heads[Math.floor((seconds * RATE + 1057) / 1152)].parts.reduce((sum, part) => sum + part.bits, 0); expect(at(2)).toBeLessThan(60); expect(at(2.5)).toBeGreaterThan(6 * at(1)); });
  it("is the same however the sound was handed over", () => { const other = encoded(7777).frames; expect(other.length).toBe(frames.length); expect(Buffer.concat(other).equals(Buffer.concat(frames))).toBe(true); });
  it("is made louder by one step in every frame and in nothing else", () => {
    const own = frames.map(frame => frame.slice()), [, first, ...rest] = filed(own, TAGS, 5); rest.forEach((frame, i) => { const now = read(frame); now.parts.forEach((part, k) => { expect(part).toEqual({ ...heads[i].parts[k], gain: heads[i].parts[k].gain + 5 }); }); }); expect(LOUDER ** 4).toBeCloseTo(2, 9);
    const text = new TextDecoder("latin1").decode(first), view = new DataView(first.buffer); expect(text.indexOf("Xing")).toBe(36); expect(view.getUint32(44)).toBe(frames.length); expect(view.getUint32(48)).toBe(first.length + sizes.reduce((a, b) => a + b, 0)); const places = [...first.subarray(52, 152)]; expect([...places].sort((a, b) => a - b)).toEqual(places);
  });
  it("says what it is, and where its chapters begin", () => {
    const [tags] = filed(frames.slice(0, 2).map(frame => frame.slice()), TAGS, 0), view = new DataView(tags.buffer), size = tags.slice(6, 10).reduce((sum, byte) => sum * 128 + byte, 0); expect([...tags.slice(0, 5)]).toEqual([73, 68, 51, 3, 0]); expect(size).toBe(tags.length - 10);
    const found: Record<string, Uint8Array[]> = {}; for (let at = 10; at < tags.length;) { const id = new TextDecoder().decode(tags.subarray(at, at + 4)), long = view.getUint32(at + 4); (found[id] ??= []).push(tags.slice(at + 10, at + 10 + long)); at += 10 + long; } const words = (body: Uint8Array): string => new TextDecoder("utf-16le").decode(body.subarray(3));
    expect(words(found.TIT2[0])).toBe("A song"); expect(words(found.TALB[0])).toBe("Snö & Co"); expect(found.CHAP.map(body => { const own = new DataView(body.buffer); return [own.getUint32(3), own.getUint32(7), words(body.subarray(19 + 10))]; })).toEqual([[0, 2500, "One"], [2500, 4000, "Two \u00b7 zwei"]]); expect(found.CTOC).toHaveLength(1);
  });
});
