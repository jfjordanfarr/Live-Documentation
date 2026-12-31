/**
 * @file strips.ts
 * @description The worker that mixes a piece while it is played, some seconds ahead of the ear, so that neither a slow
 * picture nor a day with thousands of notes makes a gap. It knows how quick this machine is from what it has done so far.
 */
import { Mixer, type Packed, type Strip, type Voices } from "./mixer";

/** What the page asks: to play a piece from a place in it, to go on with other sounds from a later one, or to be still. Places are in samples. */
export type Asked = { id: number; rate: number; piece: Packed; voices: Voices; from: number } | { id: number; voices: Voices; again: number } | { stop: true };
/** What the page gets: strips for a stretch, and how many notes were in it. */
export interface Mixed { id: number; at: number; long: number; strips: Strip[]; /** Notes that sounded at once, and those let go so far. */ sounding: number; dropped: number; /** How many this machine could keep up with. */ could: number }

/** How long a stretch is, and how far ahead of the ear it works, in seconds. */
const STRETCH = 0.25, AHEAD = 5;
const self_ = self as unknown as { onmessage: ((event: MessageEvent<Asked>) => void) | null; postMessage(message: Mixed, hand: Transferable[]): void };
let mixer: Mixer | null = null, id = 0, rate = 48000, at = 0, begun = 0, first = 0, timer: ReturnType<typeof setTimeout> | undefined, /** Notes this machine adds up in one second of its time, for one second of sound. */ quick = 0;
function work(): void {
  clearTimeout(timer); if (!mixer) return; const n = Math.round(STRETCH * rate), heard = first + (performance.now() - begun) / 1000 * rate;
  if (at - heard > AHEAD * rate) { timer = setTimeout(work, 100); return; }
  // Half of what it can do is for the sound, so that there is always time to get ahead again.
  const t = performance.now(), strips = mixer.next(n, quick ? Math.max(64, Math.floor(quick * 0.5)) : Infinity), took = Math.max(0.05, performance.now() - t); if (mixer.sounding > 200) { const could = mixer.sounding * STRETCH * 1000 / took; quick = quick ? quick * 0.8 + could * 0.2 : could; }
  self_.postMessage({ id, at, long: n, strips, sounding: mixer.sounding, dropped: mixer.dropped, could: Math.round(quick) }, strips.flatMap(({ all, east, south }) => [all.buffer, east.buffer, south.buffer])); at += n; timer = setTimeout(work, 0);
}
self_.onmessage = ({ data }) => {
  if ("stop" in data) { mixer = null; clearTimeout(timer); return; } id = data.id;
  if ("piece" in data) { ({ rate } = data); mixer = new Mixer(rate, data.piece, data.voices); mixer.seek(at = first = data.from, data.voices, false); begun = performance.now(); } else if (mixer) mixer.seek(at = data.again, data.voices, true);
  work();
};
