/** Count alternatives to a public list in the exact same TypeScript files. These are syntax occurrences. */
import ts from "typescript";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
const { readStoredFormGraph } = await import(
  pathToFileURL(resolve("scripts/live-documentation/storedFormCli.ts")).href
);
const { scan, graph } = await readStoredFormGraph(process.argv[2] || ".live-documentation/scan.fpk");
const skipped = [],
  rows = [];
for (const [path, f] of Object.entries(graph.files)) {
  if (!/\.tsx?$/.test(path)) continue;
  let buf;
  try {
    buf = readFileSync(path);
  } catch {
    skipped.push(path);
    continue;
  }
  if (buf.length !== f.fileBytes) {
    skipped.push(path);
    continue;
  }
  const doc = ts.createSourceFile(path, buf.toString(), ts.ScriptTarget.Latest, true);
  const counts = {
    published: f.symbols.length,
    functions: 0,
    methods: 0,
    privateMethods: 0,
    arrows: 0,
    functionExpressions: 0,
    variables: 0,
    parameters: 0,
    callSites: 0,
    constructions: 0,
  };
  function visit(n: ts.Node) {
    if (ts.isFunctionDeclaration(n) && n.body) counts.functions++;
    if (ts.isMethodDeclaration(n) && n.body) {
      counts.methods++;
      if (ts.isPrivateIdentifier(n.name) || n.modifiers?.some((m) => m.kind === ts.SyntaxKind.PrivateKeyword))
        counts.privateMethods++;
    }
    if (ts.isArrowFunction(n)) counts.arrows++;
    if (ts.isFunctionExpression(n)) counts.functionExpressions++;
    if (ts.isVariableDeclaration(n)) counts.variables++;
    if (ts.isParameter(n)) counts.parameters++;
    if (ts.isCallExpression(n)) counts.callSites++;
    if (ts.isNewExpression(n)) counts.constructions++;
    ts.forEachChild(n, visit);
  }
  visit(doc);
  rows.push({ path, ...counts });
}
const summary = {};
for (const key of Object.keys(rows[0]).slice(1)) {
  const sorted = [...rows].sort((a, b) => a[key] - b[key]);
  const quantile = (p: number) => sorted[Math.floor((sorted.length - 1) * p)][key];
  summary[key] = {
    total: rows.reduce((s, r) => s + r[key], 0),
    median: quantile(0.5),
    p95: quantile(0.95),
    max: sorted.at(-1)[key],
    file: sorted.at(-1).path,
  };
}
const result = {
  scan: scan.name,
  files: rows.length,
  skipped,
  summary,
  widest: rows.find((r) => r.path === summary.callSites.file),
};
writeFileSync(new URL("scale.json", import.meta.url), JSON.stringify(result, null, 2) + "\n");
console.log(
  rows.length,
  skipped.length,
  Object.entries(summary).map(([k, s]) => [k, s.total, s.p95]),
  result.widest,
);
