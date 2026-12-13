/** Make a single offline page from the two scanned files in the original lift study. */
const { readFileSync, writeFileSync, mkdirSync } = require("node:fs");
const { join } = require("node:path");
const { createHash } = require("node:crypto");
const assert = require("node:assert/strict");
const { buildSync } = require("esbuild");
const { explorerGraphOf } = require(join(process.cwd(), "packages/explorer/dist/shared/graph.js"));
require("tsx/cjs");
const { buildSelfLoopEdges } = require(join(process.cwd(), "packages/explorer/src/client/views/localView/subgraph-builder.ts"));
const read = name => readFileSync(name,"utf8");
const graph = explorerGraphOf(JSON.parse(read("dist/explorer/explorer-data.json")).graph);
const file = name => graph.nodes.find(n => n.id === "packages/explorer/src/client/views/" + name);
const a = file("forceGraphLighting.ts"), b = file("forceGraphChamber.ts");
const between = graph.links.filter(l => l.source === b.id && l.target === a.id);
const selected = between.filter(l => l.kind === "type-reference" && l.targetSymbol === "ChamberShape"
  && ["computeChamberBounds","createSpatialChamber"].includes(l.sourceSymbol));
const loops = buildSelfLoopEdges(a);
assert.equal(loops.length, 10);
assert.equal(selected.length, 2);
assert(loops.every(l => l.kind === "type-reference"));
for (const n of [a,b]) assert(graph.links.some(l => l.target === n.id && l.source === n.id.replace(".ts",".test.ts")));
const links = [...loops,...selected].map(l => ({ offer:l.targetSymbol, use:l.sourceSymbol }));
assert.equal(new Set(links.map(l => JSON.stringify(l))).size, links.length);
const data = { file:a.name, neighbour:b.name, links, local:loops.length, between:between.length };
const script = buildSync({
  stdin:{ contents:read(join(__dirname,"mirror.js")),sourcefile:"mirror.js",resolveDir:process.cwd() },
  tsconfig:"tsconfig.base.json",define:{ STUDY:JSON.stringify(data) },
  bundle:true,platform:"browser",minify:true,write:false
}).outputFiles[0].text.replaceAll(/<\/script/gi, "<\\/script");
const css = ["palette","theme"].map(name => read("dist/explorer/static/styles/" + name + ".css")).join("\n");
const digest = createHash("sha256").update(script).digest("base64");
const page = read(join(__dirname,"index.template")).replace("SCRIPT_HASH",digest)
  .replace("PALETTE",() => css).replace("CLIENT",() => script);
mkdirSync("dist/Mirror",{recursive:true});
writeFileSync("dist/Mirror/Start.html", page);
writeFileSync("dist/Mirror/Turn.html",page.replace('data-mirror="fade"','data-mirror="turn"'));
console.log(links, Buffer.byteLength(page));
