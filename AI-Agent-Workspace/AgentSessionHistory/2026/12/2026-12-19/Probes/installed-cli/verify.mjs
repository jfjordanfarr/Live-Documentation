/** Compare the archive, installed help, sample results and HTML, and follow each local guide link in the installed copy. */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import * as commonmark from "commonmark";

const root = path.resolve("tools/node_modules/live-documentation");
const read = file => fs.readFileSync(file, "utf8");
const [{ files, size }] = JSON.parse(read("packed.json"));
assert.deepEqual(files.map(file => file.path).filter(file => !file.startsWith("dist/cli/") && !file.startsWith("docs/guides/")).sort(),
  ["LICENSE", "README.md", "SECURITY.md", "package.json"]);
const id = createHash("sha256").update(fs.readFileSync(path.join(root, "dist/cli/assets/manifest.json"))).digest("hex");
assert.ok(read("installed-help").includes("Explorer build: " + id));
for (const file of ["my map.html", "scan a folder.html", "the site/index.html", "the site/live-documentation-scanner.html"]) {
  assert.ok(read(file).includes('name="generator" content="Live Documentation Explorer ' + id + '"'), file);
}
const result = JSON.parse(read("result.json"));
assert.equal(result.scanMatches, true);
assert.equal(result.state.ask.to, "src/price.ts");
assert.deepEqual(result.state.ask.held, ["src/app.ts"]);
assert.equal(result.state.look.connections.map, true);
const filtered = read("filtered/explorer-data.json");
assert.ok(!filtered.includes("omittedPrivateName") && !filtered.includes("src/omitted.ts"));
assert.ok(filtered.includes("src/price.ts") && filtered.includes("src/app.ts"));
let links = 0;
const guides = files.filter(file => file.path.endsWith(".md"));
assert.ok(guides.some(file => file.path === "docs/guides/getting-started.md"));
for (const guide of guides) {
  const file = path.join(root, guide.path);
  const walker = new commonmark.Parser().parse(read(file)).walker();
  for (let event; (event = walker.next());) {
    if (!event.entering || !["image", "link"].includes(event.node.type)) continue;
    const href = event.node.destination;
    if (/^(?:https?:|mailto:|#)/iu.test(href)) continue;
    const target = path.resolve(path.dirname(file), decodeURIComponent(href.split("#")[0]));
    assert.ok(target.startsWith(root + path.sep) && fs.existsSync(target), guide.path + " → " + href);
    links++;
  }
}
console.log({ archive: size, files: files.length, guides: guides.length, links, explorerBuild: id });
