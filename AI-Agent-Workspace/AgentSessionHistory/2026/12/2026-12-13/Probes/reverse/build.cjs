/** Keep the same three scanned references as the first tilt. Package the 3D comparison for offline use. */
const fs = require("node:fs");
const { join } = require("node:path");
const { createHash } = require("node:crypto");
const { buildSync } = require("esbuild");
const assert = require("node:assert/strict");
const { explorerGraphOf } = require(join(process.cwd(), "packages/explorer/dist/shared/graph.js"));
require("tsx/cjs");
const { buildSelfLoopEdges } = require(join(process.cwd(), "packages/explorer/src/client/views/localView/subgraph-builder.ts"));

const read = path => fs.readFileSync(path, "utf8");
const graph = explorerGraphOf(JSON.parse(read("dist/explorer/explorer-data.json")).graph);
const folder = "packages/explorer/src/client/views/";
const find = name => graph.nodes.find(n => n.id === folder + name);
const a = find("forceGraphLighting.ts"), b = find("forceGraphChamber.ts");
const inside = buildSelfLoopEdges(a).find(l=>l.sourceSymbol==="worldSkyFromDataset" && l.targetSymbol==="WorldSky");
const direct = graph.links.filter(l=>l.source===b.id && l.target===a.id && l.kind==="type-reference" &&
  l.targetSymbol==="ChamberShape" && ["computeChamberBounds","createSpatialChamber"].includes(l.sourceSymbol));
assert.equal(direct.length,2);
const names = { left:a.name, right:b.name, offered:inside.targetSymbol, used:inside.sourceSymbol,
  shared:direct[0].targetSymbol, users:direct.map(l=>l.sourceSymbol) };
for(const file of [a,b]) assert(graph.links.some(l=>l.target===file.id && l.source===file.id.replace(".ts",".test.ts")));
const local = file => read(join(__dirname,file));
const js = buildSync({
  stdin:{ contents:local("reverse.js"),sourcefile:"reverse.js",resolveDir:process.cwd() },
  tsconfig:"tsconfig.base.json",define:{ PAIR: JSON.stringify(names) },
  bundle:true,platform:"browser",minify:true,write:false
}).outputFiles[0].text.replaceAll(/<\/script/gi, "<\\/script");
const css = ["palette","theme"].map(s=>read("dist/explorer/static/styles/"+s+".css")).join("\n");
const hash = createHash("sha256").update(js).digest("base64");
const page = local("index.template").replace("SCRIPT_HASH",hash).replace("STYLES",()=>css).replace("SCRIPT_HERE",()=>js);
fs.mkdirSync("dist/Reverse",{recursive:true});
fs.writeFileSync("dist/Reverse/Start.html",page);
console.log(names, Buffer.byteLength(page));
