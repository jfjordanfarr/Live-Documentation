// The census's headline: of the places where code names an object its own scan creates, what share today's readers
// join, what share the mend joins, and what share is certain from the text, plausible, or not knowable. Reads the
// census outputs of `ps-places.mts` and `net-places.mts`, run once on the stored forms before the mend and once after.
// A place counts as joined only when its form is one a rule reads and the line it names is drawn.
// Usage: node tally.mjs <out.json> <before.json>,<after.json>...   (each pair from the same census tool)
import fs from "node:fs";

const [out, ...pairs] = process.argv.slice(2);

/** The verdict of a form, by what the census read by hand of it (the README says why for each). */
function verdictOf(place) {
  const form = place.form;
  const position = place.position ?? "";
  if (form === "SQL with a verb") return "certain, read today";
  if (form === "a bare name") {
    if (position === "CommandText =") return place.writesStoredProcedure === false ? "plausible" : "certain, read today";
    if (["a command's constructor", "after CommandType.StoredProcedure", "a string constant"].includes(position)) return "certain, read today";
    if (position.startsWith("a call that passes") || position === "GetStoredProcCommand(") return "certain, read today";
    if (position === "-Query") return "certain, not built";
    return "plausible";
  }
  // The designer files were read the same day, after this census (builder `designers`, Probes/designer-files/README.md);
  // NHibernate's mappings were not.
  if (/^typed DataSet|^LINQ to SQL|^EDMX/u.test(form)) return process.env.DESIGNERS_READ === "1" ? "certain, read today" : "certain, not built";
  if (/^NHibernate/u.test(form)) return "certain, not built";
  if (form === "a .sql path" || form === ".config: a value that is a name the scan creates") return "plausible";
  return "not knowable";
}

const rows = {};
const total = { places: 0, before: 0, after: 0, "certain, not built": 0, plausible: 0, "not knowable": 0 };
for (const pair of pairs) {
  const [beforeFile, afterFile] = pair.split(",");
  const before = JSON.parse(fs.readFileSync(beforeFile, "utf8"));
  const after = JSON.parse(fs.readFileSync(afterFile, "utf8"));
  for (const [name, census] of Object.entries(before)) {
    const key = (place) => `${place.file}:${place.line}:${place.form}:${place.names.join(",")}`;
    const drawnAfter = new Set((after[name]?.all ?? []).filter((place) => place.drawnToday).map(key));
    const row = (rows[name] ??= { places: 0, before: 0, after: 0, "certain, not built": 0, plausible: 0, "not knowable": 0, byForm: {} });
    for (const place of census.all) {
      if (place.class !== "created in the scan") continue;
      const verdict = verdictOf(place);
      const joinedBefore = verdict === "certain, read today" && place.drawnToday;
      const joinedAfter = verdict === "certain, read today" && drawnAfter.has(key(place));
      row.places++;
      if (joinedBefore) row.before++;
      if (joinedAfter) row.after++;
      if (!joinedAfter && verdict !== "certain, read today") row[verdict]++;
      const form = `${place.form}${place.position ? ` (${place.position})` : ""}`;
      const cell = (row.byForm[form] ??= { places: 0, before: 0, after: 0, verdict });
      cell.places++;
      if (joinedBefore) cell.before++;
      if (joinedAfter) cell.after++;
    }
  }
}
for (const row of Object.values(rows)) for (const key of Object.keys(total)) total[key] += row[key];
const share = (n) => `${((100 * n) / total.places).toFixed(1)} %`;
console.log("repository | places naming an object its scan creates | joined before | joined after | certain, not built | plausible | not knowable");
for (const [name, row] of Object.entries(rows).sort(([a], [b]) => a.localeCompare(b))) {
  if (row.places === 0) continue;
  console.log(`${name} | ${row.places} | ${row.before} | ${row.after} | ${row["certain, not built"]} | ${row.plausible} | ${row["not knowable"]}`);
}
console.log(`all | ${total.places} | ${total.before} (${share(total.before)}) | ${total.after} (${share(total.after)}) | ${total["certain, not built"]} (${share(total["certain, not built"])}) | ${total.plausible} (${share(total.plausible)}) | ${total["not knowable"]} (${share(total["not knowable"])})`);
console.log("(joined after, less those joined before, is what the mend added; a joined place's verdict is 'certain'; the rest of 'certain, read today' that is not joined is said per form)");
const forms = {};
for (const row of Object.values(rows)) for (const [form, cell] of Object.entries(row.byForm)) {
  const sum = (forms[form] ??= { places: 0, before: 0, after: 0, verdict: cell.verdict });
  sum.places += cell.places; sum.before += cell.before; sum.after += cell.after;
}
console.log("\nform | verdict | places | joined before | joined after");
for (const [form, cell] of Object.entries(forms).sort(([, a], [, b]) => b.places - a.places)) console.log(`${form} | ${cell.verdict} | ${cell.places} | ${cell.before} | ${cell.after}`);
fs.writeFileSync(out, JSON.stringify({ total, rows, forms }, null, 1));
