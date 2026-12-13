/** Build an offline window into three references from the Explorer's own lighting code. Run from the repo root. */
const fs = require("node:fs");
const { join } = require("node:path");
const { createHash } = require("node:crypto");
const { buildSync } = require("esbuild");
const assert = require("node:assert/strict");
const ts = require("typescript");
const { explorerGraphOf } = require(join(process.cwd(), "packages/explorer/dist/shared/graph.js"));

const read = path => fs.readFileSync(path, "utf8");
const path = "packages/explorer/src/client/views/";
const subject = path + "forceGraphLighting.ts", neighbour = path + "forceGraphChamber.ts";
const {graph} = JSON.parse(read("dist/explorer/explorer-data.json"));
const projected = explorerGraphOf(graph);
const sources = [subject, neighbour];
const tests = sources.flatMap(id=>graph.files[id].inbound.filter(id=>graph.files[id].archetype==="test"));
const nodes = projected.nodes.filter(n => [...sources,...tests].includes(n.id));
const links = projected.links.filter(l => sources.includes(l.target) && tests.includes(l.source));
const outside = projected.links.filter(l => l.source === neighbour && l.target === subject &&
  l.kind === "type-reference" && l.targetSymbol === "ChamberShape" &&
  ["computeChamberBounds", "createSpatialChamber"].includes(l.sourceSymbol));
assert.deepEqual(outside.map(l=>l.sourceSymbol),["computeChamberBounds","createSpatialChamber"]);
assert(links.some(l => l.target === subject && l.targetSymbol === "worldSkyFromDataset"));

// Check each imported name against the source. The scan holds these two external imports without
// a target file and the package manifest's declaration separately. It does not resolve a version.
const name = "three";
const counts = sources.map(id => {
  const file = ts.createSourceFile(id, read(id), ts.ScriptTarget.Latest);
  const decl = file.statements.find(node => ts.isImportDeclaration(node) && node.moduleSpecifier.text === name);
  const symbols = decl.importClause.namedBindings.elements.map(n => (n.propertyName ?? n.name).text);
  const dep = graph.files[id].dependencies.find(d => !d.to && d.label === name);
  assert.deepEqual([...dep.symbols].sort(),symbols.sort());
  return dep.symbols.length;
});
const manifestPath = "packages/explorer/package.json";
const owner = graph.files[manifestPath].symbols.find(s => s.kind === "package").name;
const label = graph.files[manifestPath].dependencies.find(d => !d.to && d.label.startsWith(name+"@")).label;
const range = label.slice(name.length+1);
const manifest = JSON.parse(read(manifestPath));
assert.equal(owner,manifest.name);
assert.equal(range,manifest.dependencies[name]);
console.log(owner, name, range, counts);
const data = { nodes, links, subject, neighbour, outside, dependency: {name, counts, owner, range} };
const local = file => read(join(__dirname, file));
const js = buildSync({
  stdin: { contents: local("tilt.js"), sourcefile: "tilt.js", resolveDir: process.cwd() },
  tsconfig: "tsconfig.base.json", define: { LIGHTING_STUDY: JSON.stringify(data) },
  bundle: true, platform: "browser", write: false, minify: true
}).outputFiles[0].text.replaceAll(/<\/script/gi, "<\\/script");
const css = ["palette", "theme", "view-shared", "local"].map(file => read("dist/explorer/static/styles/" + file + ".css")).join("\n");
const hash = createHash("sha256").update(js).digest("base64");
const page = local("index.template").replace("SCRIPT_HASH", hash).replace("STYLE_HERE", () => css + local("tilt.css")).replace("SCRIPT_HERE", () => js);
fs.mkdirSync("dist/Tilt", { recursive: true });
fs.writeFileSync("dist/Tilt/Start.html", page);
console.log("dist/Tilt/Start.html", Buffer.byteLength(page), "bytes");
