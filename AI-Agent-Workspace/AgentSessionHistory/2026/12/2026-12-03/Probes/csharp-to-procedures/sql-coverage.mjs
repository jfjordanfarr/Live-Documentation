// The SQL reader against the census's procedures: of each CREATE PROCEDURE in a `.sql` file, whether the scan's Live
// Doc of that file holds a procedure symbol of that name at that line, and whether the file uses another file that
// creates a table or view. Usage: node sql-coverage.mjs <census.json> <scanned copy> <out.json>
import fs from "node:fs";
import path from "node:path";

const [censusFile, workspace, out] = process.argv.slice(2);
const census = JSON.parse(fs.readFileSync(censusFile, "utf8"));
const docs = new Map();
function docOf(file) {
  if (!docs.has(file)) {
    const docPath = path.join(workspace, ".live-documentation/source", `${file}.md`);
    const text = fs.existsSync(docPath) ? fs.readFileSync(docPath, "utf8") : null;
    const symbols = [];
    const deps = [];
    if (text) {
      const re = /^#### `([^`]+)`[^\n]*\n- Type: ([^\n]+)\n- Source: [^\n]*#L(\d+)\)/gmu;
      let m;
      // a name created twice in one file is written with a distinguishing suffix, "name (procedure overload 2)"
      while ((m = re.exec(text))) symbols.push({ name: m[1].replace(/ \([^()]* overload \d+\)$/u, ""), type: m[2].trim(), line: Number(m[3]) });
      const section = /<!-- LIVE-DOC:BEGIN Dependencies -->([\s\S]*?)<!-- LIVE-DOC:END Dependencies -->/u.exec(text)?.[1] ?? "";
      for (const line of section.split("\n")) { const d = /^- \[`([^`]+)`\]\(([^)#]+)/u.exec(line); if (d) deps.push({ name: d[1], doc: d[2] }); }
    }
    docs.set(file, { exists: text !== null, symbols, deps });
  }
  return docs.get(file);
}
const tableFiles = new Set();
const rows = [];
for (const d of census.definitions.filter((x) => x.ext === ".sql")) {
  const doc = docOf(d.file);
  const found = doc.symbols.some((s) => s.type === "procedure" && s.line === d.line && s.name.toLowerCase().split(".").pop().replace(/^\[|\]$/gu, "") === d.name.toLowerCase());
  const foundByName = found || doc.symbols.some((s) => s.type === "procedure" && s.name.toLowerCase().endsWith(d.name.toLowerCase()));
  rows.push({ file: d.file, line: d.line, name: d.name, schema: d.schema, inString: d.inString === true, found, foundByName, fileHasDeps: doc.deps.length > 0 });
}
const perFile = new Map();
for (const r of rows) { const f = perFile.get(r.file) ?? { procedures: 0, found: 0 }; f.procedures++; if (r.found) f.found++; perFile.set(r.file, f); }
const oneProcFiles = [...perFile].filter(([, f]) => f.procedures === 1).map(([file]) => file);
const oneProcWithDeps = oneProcFiles.filter((file) => docOf(file).deps.length > 0);
const summary = {
  definitions: rows.length,
  found: rows.filter((r) => r.found).length,
  inStrings: rows.filter((r) => r.inString).length,
  inStringsFound: rows.filter((r) => r.inString && r.found).length,
  files: perFile.size,
  filesWithEveryProcedureFound: [...perFile.values()].filter((f) => f.found === f.procedures).length,
  filesWithNoProcedureFound: [...perFile.values()].filter((f) => f.found === 0).length,
  oneProcedureFiles: oneProcFiles.length,
  oneProcedureFilesThatUseAnotherFile: oneProcWithDeps.length,
  filesFoundThatUseAnotherFile: [...perFile].filter(([file, f]) => f.found > 0 && docOf(file).deps.length > 0).length
};
fs.writeFileSync(out, JSON.stringify({ summary, missed: rows.filter((r) => !r.found) }, null, 1));
console.log(JSON.stringify(summary));
