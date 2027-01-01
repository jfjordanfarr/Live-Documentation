/**
 * @file keep.ts
 * @description Saves a history as a song: has it recorded beside the page (strips.ts) and hands the file to the browser, or hands over its
 * notes for a music program. All of it is made here and goes nowhere but into the folder the browser saves to.
 */
import { saveBlob } from "../../download";
import { besideThePage } from "./instrument";
import { midiOf } from "./midi";
import { takeOf, type Song } from "./song";
import type { Asked, Recorded } from "./strips";

/** One recording at a time. `shown` is told how much of it is done, from 0 to 1, and nothing once it is over or let go. */
export class Keeper {
  private worker: Worker | null = null;
  constructor(private readonly shown: (share: number | null) => void) {}
  /** Whether one is under way. */
  get busy(): boolean { return this.worker !== null; }
  /** Records a song and saves it. */
  sound(song: Song): void {
    this.stop(); const worker = this.worker = besideThePage(); this.shown(0);
    worker.onmessage = ({ data }: MessageEvent<Recorded>) => { if (this.worker !== worker) return; if ("share" in data) { this.shown(data.share); return; } this.stop(); saveBlob(new Blob(data.parts, { type: "audio/mpeg" }), `${song.name}.mp3`); }; worker.onerror = () => { if (this.worker === worker) this.stop(); }; worker.postMessage({ song: takeOf(song) } satisfies Asked);
  }
  /** Saves its notes, which takes no time. */
  notes({ piece, how, speed, tags, name }: Song): void { saveBlob(new Blob([midiOf(piece, how, speed === "each" ? undefined : speed, tags.title, tags.chapters)], { type: "audio/midi" }), `${name}.mid`); }
  /** Lets go of one that is under way, with all it has made. */
  stop(): void { if (!this.worker) return; this.worker.terminate(); this.worker = null; this.shown(null); }
}
