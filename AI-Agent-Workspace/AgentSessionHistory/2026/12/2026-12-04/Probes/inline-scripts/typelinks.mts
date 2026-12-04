/**
 * Holds the type links this repository's Live Docs draw from TypeScript files to the TypeScript compiler: every link
 * in a doc's `Returns`, `Parameters`, `Extends`, `Implements` and `Constraints` lines of a `.ts` or `.tsx` file, set
 * beside what the compiler's checker says the same name in that file resolves to (`getSymbolAtLocation`, aliases
 * followed). A link is true when some use of the name in the file resolves to a declaration in the linked file.
 *
 *   npx tsx --tsconfig ./tsconfig.base.json typelinks.mts [--list]
 *
 * 2026-12-04, builder `scripts`, second milestone. Run from the repository root.
 */
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

const REPO = process.cwd();
const DOCS = path.join(REPO, ".mdmd/layer-4");
type Link = { source: string; name: string; target: string };
const links: Link[] = [];
const walk = (dir: string): void => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) { walk(full); continue; }
    if (!/\.tsx?\.mdmd\.md$/u.test(entry.name)) continue;
    const source = path.relative(DOCS, full).split(path.sep).join("/").replace(/\.mdmd\.md$/u, "");
    for (const line of fs.readFileSync(full, "utf8").split("\n")) {
      if (!/^- (Returns|Parameters|Extends|Implements|Constraints):/u.test(line)) continue;
      for (const match of line.matchAll(/\[`([^`]+)`\]\(([^)]*)\)/gu)) {
        const [, name, href] = match;
        const docPath = href.replace(/#.*$/u, "");
        const target = docPath === "" ? source : path.relative(DOCS, path.resolve(path.dirname(full), decodeURI(docPath))).split(path.sep).join("/").replace(/\.mdmd\.md$/u, "");
        links.push({ source, name, target });
      }
    }
  }
};
walk(DOCS);

const config = ts.parseJsonConfigFileContent(JSON.parse(fs.readFileSync(path.join(REPO, "tsconfig.base.json"), "utf8")), ts.sys, REPO);
const sources = Array.from(new Set(links.map((link) => link.source))).filter((file) => fs.existsSync(path.join(REPO, file)));
const program = ts.createProgram(sources.map((file) => path.join(REPO, file)), { ...config.options, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, noEmit: true, composite: false, declaration: false, declarationMap: false, types: ["node"] });
const checker = program.getTypeChecker();
const declaredIn = new Map<string, Map<string, Set<string>>>();
for (const file of sources) {
  const sourceFile = program.getSourceFile(path.join(REPO, file));
  if (!sourceFile) continue;
  const byName = new Map<string, Set<string>>();
  const visit = (node: ts.Node): void => {
    const nameNode = ts.isTypeReferenceNode(node) ? node.typeName : ts.isExpressionWithTypeArguments(node) ? node.expression : undefined;
    if (nameNode) {
      const text = nameNode.getText(sourceFile);
      let symbol = checker.getSymbolAtLocation(ts.isQualifiedName(nameNode) ? nameNode.right : ts.isPropertyAccessExpression(nameNode) ? nameNode.name : nameNode);
      if (symbol && symbol.flags & ts.SymbolFlags.Alias) symbol = checker.getAliasedSymbol(symbol);
      const files = byName.get(text) ?? new Set<string>();
      for (const declaration of symbol?.declarations ?? []) files.add(path.relative(REPO, declaration.getSourceFile().fileName).split(path.sep).join("/"));
      if (!symbol) files.add("(unresolved)");
      byName.set(text, files);
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  declaredIn.set(file, byName);
}
let truthy = 0, falsy = 0, unknown = 0;
for (const link of links) {
  const files = declaredIn.get(link.source)?.get(link.name);
  if (!files) { unknown += 1; if (process.argv.includes("--list")) console.log(`UNREAD ${link.source}: ${link.name} -> ${link.target}`); continue; }
  if (files.has(link.target)) truthy += 1;
  else {
    falsy += 1;
    console.log(`FALSE ${link.source}: ${link.name} -> ${link.target} (the compiler: ${[...files].join(", ")})`);
  }
}
console.log(`type links ${links.length}: true ${truthy}, false ${falsy}, not found by name in the file ${unknown}`);
