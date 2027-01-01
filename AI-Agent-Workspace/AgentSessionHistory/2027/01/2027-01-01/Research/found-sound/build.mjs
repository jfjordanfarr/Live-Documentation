// Bundles the piece-writing code and the mixer as they stand now, with one door: a note may be given instead of being written out.
import { build } from "/workspaces/Live-Documentation/node_modules/esbuild/lib/main.js"; import { readFileSync } from "node:fs";
const R = "/workspaces/Live-Documentation/", S = R + "packages/explorer/src/client/scene/sound/";
const swap = (t, a, b) => { if (!t.includes(a)) throw new Error("not found: " + a); return t.replace(a, b); };
await build({ stdin: { contents: `export { matterOf } from "${S}matter"; export { songOf, takeOf } from "${S}song"; export { writer } from "${S}written"; export { FIRST } from "${S}piece"; export { Recording, STRETCH } from "${S}recording"; export { REACH } from "${S}mixer"; export { playedOn, mainly, evened } from "${S}instruments"; export { RATE } from "${S}mp3";`, resolveDir: R, loader: "ts" }, bundle: true, platform: "node", format: "esm", outfile: "engine.mjs", logLevel: "error",
  plugins: [{ name: "door", setup(b) {
    b.onLoad({ filter: /sound\/mixer\.ts$/ }, () => { let t = readFileSync(S + "mixer.ts", "utf8");
      t = swap(t, "this.table(own, h, left, manner)", "(globalThis.FOUND?.({ i, late, own, h, m, wide, left, manner, rate: this.rate, make: () => this.table(own, h, left, manner) }) ?? this.table(own, h, left, manner))"); return { contents: t, loader: "ts", resolveDir: S }; });
    b.onLoad({ filter: /sound\/instruments\.ts$/ }, () => ({ contents: swap(readFileSync(S + "instruments.ts", "utf8"), "function evened(", "export function evened("), loader: "ts", resolveDir: S })); } }] });
