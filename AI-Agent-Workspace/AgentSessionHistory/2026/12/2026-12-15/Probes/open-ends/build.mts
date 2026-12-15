/** Turn the two measured contracts and four rescans into one offline, deliberately partial visit. */
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const read = (name: string) => readFileSync(new URL(name, import.meta.url), "utf8");
const { role, facts } = JSON.parse(read("../../Research/navigation/connections.json"));
const sever = JSON.parse(read("../../Research/relations/sever.json"));
const scans = ["original", "noUse", "twoClients", "twoProviders"].map(name => {
  const row = sever.find(s => s.scenario === name);
  assert.deepEqual(row.issues, []);
  assert.ok(row.retained.get);
  const post = row.served.filter(x => x.name === facts.post.door).map(x => x.file);
  assert.ok(post.includes(facts.post.peer));
  const links = row.roads.flatMap(r => r.lines);
  for (const link of links) {
    assert.ok(post.includes(link.to));
    assert.equal(link.basis, "contract");
    assert.equal(link.toSymbol, "symbol-post");
    assert.equal(link.fromSymbol, undefined);
  }
  return {
    name, scan: row.scan,
    offers: { POST: post, GET: [facts.get.peer] },
    uses: { POST: links.map(({ from, to }) => [from, to]), GET: [[facts.get.file, facts.get.peer]] }
  };
});
assert.deepEqual(scans.map(s => s.uses.POST.length), [1, 0, 2, 2]);
const visit = {
  role, scans, client: facts.get.file, controller: facts.get.peer,
  door: { POST: facts.post.door, GET: facts.get.door }
};
const out = "dist/OpenEnds";
mkdirSync(out, { recursive: true });
const data = JSON.stringify(visit).replaceAll("<", "\\u003c");
const page = read("scene.html").replace("/* SCANS */ null", () => data);
for (const title of ["Start", "Inside"]) writeFileSync(out + "/" + title + ".html", page);
