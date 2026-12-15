/** Package two recorded visits and their measured geometry as an offline, single-exchange illustration. */
import { readFileSync, writeFileSync, statSync } from "node:fs";
import assert from "node:assert/strict";

const dir = "dist/Journey/";
const read = (p: string) => JSON.parse(readFileSync(dir + p + ".json", "utf8"));
// These links belong to the generated visit. Check each destination beside that page, including every row setting.
function asset(path: string): string {
  assert.ok(statSync(dir + path).isFile(), path);
  return path;
}
const orbit = asset("../Daylight/Start.html");
const explorer = asset("../Print/Estate.html");
const { role, facts } = read("connections");
const { results, errors } = read("sight/measurements");
assert.deepEqual(errors, []);
const lit = read("lit/measurements");
assert.deepEqual(lit.errors, []);
const views = ["world", "closer", "room", "rows", "both", "file", "hold", "lock"];
const captures = {};
const metrics = {};
for (const verb of ["POST", "GET"]) {
  const trip = results.find((r) => r.method === verb);
  const fact = facts[verb.toLowerCase()];
  assert.equal(trip.inside.reference, fact.key);
  assert.equal(trip.fold.reference, fact.key);
  assert.equal(trip.outside.pinned.id, "offers:gateway:" + fact.door);
  metrics[verb] = {};
  captures[verb] = {
    link: explorer + "?s=" + encodeURIComponent(fact.location),
    sheets: {
      rows: asset("read/" + verb.toLowerCase() + ".pdf"),
      both: asset("sight/" + verb + "-both.pdf"),
      hold: asset("sight/" + verb + "-hold.pdf"),
      lock: asset("sight/" + verb + "-lock.pdf"),
    },
  };
  for (const view of views) {
    const file = "sight/" + verb + "-" + view;
    const v = read(file);
    const { samples, ...other } = v;
    if (view === "room") {
      const second = lit.results.find((r) => r.method === verb);
      assert.equal(second.fold.reference, fact.key);
      assert.equal(second.outside.pinned.id, "offers:gateway:" + fact.door);
      const lighting = "lit/" + verb + "-room";
      // Require identical projected geometry before substituting the material.
      assert.deepEqual(read(lighting), v);
      captures[verb].glaze = "data:image/jpeg;base64," + readFileSync(dir + lighting + ".jpg").toString("base64");
      assert.ok(!readFileSync(dir + lighting + ".jpg").equals(readFileSync(dir + file + ".jpg")));
    }
    for (const [point, edge] of [
      [samples[0], v.a],
      [samples.at(-1), v.b],
    ]) {
      const gap = Math.hypot(point[0] - edge.x, point[1] - edge.y);
      assert.ok(gap <= edge.r + 1.5, JSON.stringify({ view, verb, point, edge, gap }));
    }
    metrics[verb][view] = other;
    const base64 = readFileSync(dir + file + ".jpg").toString("base64");
    captures[verb][view] = { ...other, d: "M" + samples.join(" L"), src: "data:image/jpeg;base64," + base64 };
  }
}
writeFileSync(dir + "sight/ends.json", JSON.stringify(metrics, null, 2) + "\n");
const source = readFileSync(new URL("across.html", import.meta.url), "utf8");
writeFileSync(
  dir + "Across.html",
  source.replace("/* FRAMES */ null", () => JSON.stringify({ role, captures, orbit })),
);
