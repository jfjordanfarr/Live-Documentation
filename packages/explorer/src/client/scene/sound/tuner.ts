/**
 * @file tuner.ts
 * @description Finds the notes and writes the piece (written.ts) beside the page, so that nobody has to stand still meanwhile. It is
 * told once what there is to hear, and then what is wanted of it.
 */
import { writer, type Matter, type Wanted, type Written } from "./written";
export type { Length, Matter, Speed, Wanted, Written } from "./written";

const self_ = self as unknown as { onmessage: ((event: MessageEvent<{ matter: Matter } | { wanted: Wanted }>) => void) | null; postMessage(message: Written): void };
/** How long nobody must have asked for anything before the other speeds are written, in milliseconds. */
const QUIET = 600;
let write: ReturnType<typeof writer> | null = null, idle: ReturnType<typeof setTimeout> | undefined;
/** One speed after another, so that whoever asks for something in between waits for one of them at most. */
const ahead = (): void => { if (write?.ahead()) idle = setTimeout(ahead, 30); };
self_.onmessage = ({ data }) => { clearTimeout(idle); if ("matter" in data) write = writer(data.matter); else if (write) { self_.postMessage(write(data.wanted)); idle = setTimeout(ahead, QUIET); } };
