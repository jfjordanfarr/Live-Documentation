/**
 * Places a board beside the page (place.ts), so that nothing stands still while ten thousand files find their places. It is
 * handed what the page has of its scan, with its board; or a scan as it was stored, with the name of its folder, and then gives
 * a board with that one building on it.
 */
import type { LiveDocGraph } from "@live-documentation/engine/live-docs/graph";
import { graphOf, readScan } from "@live-documentation/stored-form";

import { boardOf } from "./one-folder";
import { placeScene } from "./place";

/** A scan of one folder, or a board with all its scans, to be placed. */
export type ToPlace = { bytes: Uint8Array; name: string } | { graph: LiveDocGraph; board: { text: string; path: string }; aside: readonly string[] };
if (typeof document === "undefined") self.onmessage = async ({ data }: MessageEvent<ToPlace>): Promise<void> => {
  const answer = (scene: unknown): void => (self as unknown as { postMessage(message: unknown): void }).postMessage(scene); if ("graph" in data) { answer(placeScene(data)); return; }
  const read = await readScan(data.bytes); if (!read.ok) throw new Error(read.reason); answer(placeScene({ graph: graphOf(read.value), aside: ["test/", "tests/"], board: boardOf(data.name) }));
};
