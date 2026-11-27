// Prints the links root gave the owner for the zero-hop trial of 2026-11-27: the Explorer's own shareable state,
// with Hops Shown at zero or one, for a directory and for a file. Run from the repository root:
//   npx tsx --tsconfig ./tsconfig.base.json <this file> [origin]
import { compressSnapshot, DEFAULT_SNAPSHOT } from "../../../../../../../packages/explorer/src/client/persistence/compressed-url-state";

const origin = process.argv[2] ?? "http://localhost:8999";
const link = (hops: number, where: { directory?: string; file?: string }): string => `${origin}/?s=${compressSnapshot({
  ...DEFAULT_SNAPSHOT, perspective: "3d", spatialLayout: "connections",
  selectedNodeId: where.file ?? null, openDirectories: new Set(where.directory ? [where.directory] : []),
  layout: { forceGraph: { hops } }
})}`;
for (const hops of [0, 1]) {
  console.log(`${hops} hops, the client directory: ${link(hops, { directory: "packages/explorer/src/client" })}`);
  console.log(`${hops} hops, the config hub: ${link(hops, { file: "packages/engine/src/config/liveDocumentationConfig.ts" })}`);
  console.log(`${hops} hops, pathfind.ts: ${link(hops, { file: "packages/explorer/src/client/pathfind.ts" })}`);
}
