/**
 * @file tuner.ts
 * @description Finds the notes and writes the piece (written.ts) beside the page, so that nobody has to stand still meanwhile. It is
 * told once what there is to hear, and then what is wanted of it.
 */
import { writer, type Matter, type Wanted, type Written } from "./written";
export type { Length, Matter, Speed, Wanted, Written } from "./written";

const self_ = self as unknown as { onmessage: ((event: MessageEvent<{ matter: Matter } | { wanted: Wanted }>) => void) | null; postMessage(message: Written): void };
let write: ReturnType<typeof writer> | null = null;
self_.onmessage = ({ data }) => { if ("matter" in data) write = writer(data.matter); else if (write) self_.postMessage(write(data.wanted)); };
