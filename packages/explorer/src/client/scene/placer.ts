/**
 * Places a building beside the page (place.ts), so that nothing stands still while ten thousand files find their places. It is
 * handed a scan as it was stored, and the name of the folder, and gives a board with that one building on it.
 */
import { graphOf, readScan } from "@live-documentation/stored-form";

import { placeScene } from "./place";

/** A scan of one folder, to be placed. */
export interface ToPlace { bytes: Uint8Array; name: string }
/** A folder's name as a board takes it. */
const plain = (name: string): string => name.replace(/[^A-Za-z0-9_-]+/gu, "-").replace(/^-+|-+$/gu, "") || "folder";
if (typeof document === "undefined") self.onmessage = async ({ data: { bytes, name } }: MessageEvent<ToPlace>): Promise<void> => {
  const read = await readScan(bytes); if (!read.ok) throw new Error(read.reason); const thing = plain(name);
  (self as unknown as { postMessage(message: unknown): void }).postMessage(placeScene({ graph: graphOf(read.value), aside: ["test/", "tests/"], board: { path: "board.md", text: `# ${thing}\n\n## Metadata\n- Layer: 3\n\n## Authored\n### Purpose\nA scan of ${thing}.\n\n## Declared\n\n### Things\n\n#### \`${thing}\`\n- From: \`.\`\n\n### Connections\n_No connections declared_\n` } }));
};
