#!/usr/bin/env node
/**
 * Grades the JavaScript reader's reading of classic scripts on a whole folder against the TypeScript compiler's own
 * binder.
 *
 * The rule measured on 2026-12-04 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/classic-scripts/
 * README.md): a classic script's use of a name that no scope of its own declares is drawn to the one other classic
 * script of the workspace that declares the name at its own level; a name two or more other scripts declare is drawn
 * nowhere, nor a name the browser itself gives every script. The reader offers classic scripts' globals and does not
 * draw by this rule until the owner chooses (an independent review found false lines on real code that no reading of
 * the scripts alone mends); on a branch that draws by it, this grades the drawing. Here the rule is written over what
 * the compiler says:
 *
 *   classic   a `.js` file the compiler binds as neither an ES module nor CommonJS (its `externalModuleIndicator` and
 *             `commonJsModuleIndicator`, set as it binds the whole folder as one program);
 *   declares  what each classic script declares at its own level, read from its statements;
 *   uses      each identifier of a classic script the compiler's checker resolves (`getSymbolAtLocation`) to a symbol
 *             every declaration of which is at a classic script's own level or in the browser's own libraries
 *             (`lib.esnext.full.d.ts`), the identifier being no declaration's name and no property's after a dot, and
 *             standing outside every `with` statement's body: a name that reaches the page's global scope; a name any
 *             library declares is the browser's.
 *
 * The reader is run as the generator runs it, every `.js` file of the folder indexed (`buildWorkspaceIndexes`) and
 * each classic script analysed (`analyzeSourceFile`) with the index; its lines are the dependencies of a classic
 * script on another classic script that name what is used. The two are set side by side by caller, used script and
 * name. It grades the reader's reading of the text (which file is a module, which names are free), not the rule,
 * which both sides hold alike; the rule is graded by the hand reading in the probe's README.
 *
 * The folder's `.js` files are every one but those under `.git`, `node_modules`, `bin`, `obj` and `packages`.
 *
 * Usage:
 *   npx tsx --tsconfig ./tsconfig.base.json scripts/oracle/classic-scripts.ts <folder> [--detail] [--json <out>] [--expect <answers.json>]
 *
 * With `--json`, the oracle's lines are written (paths and names only); with `--expect`, the oracle's lines are held to
 * an answer committed earlier, and every difference is printed. It prints figures, and every disagreement with
 * `--detail`, and exits 1 when the reader and the oracle disagree, or the oracle and the committed answer.
 *
 * @module
 */
import * as fs from "node:fs";
import path from "node:path";
import process from "node:process";
import ts from "typescript";

import type { WorkspaceFileIndex } from "@live-documentation/engine/live-docs/adapters";
import { buildWorkspaceIndexes } from "@live-documentation/engine/live-docs/discovery";
import { analyzeSourceFile } from "@live-documentation/engine/live-docs/sourceAnalysis";
import { registerNodeDiskFallback } from "@live-documentation/engine/tooling/nodeHost";

/** One line between two scripts: the caller, the script it uses and the names it uses there, sorted. */
export interface ScriptLine {
  from: string;
  to: string;
  names: string[];
}

const SKIPPED = new Set([".git", "node_modules", "bin", "obj", "packages"]);

/** Every `.js` file of a folder, workspace-relative with `/`, sorted. */
export function scriptFiles(root: string): string[] {
  const files: string[] = [];
  const walk = (dir: string): void => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (!SKIPPED.has(entry.name)) walk(path.join(dir, entry.name));
      } else if (entry.isFile() && path.extname(entry.name).toLowerCase() === ".js") {
        files.push(path.relative(root, path.join(dir, entry.name)).split(path.sep).join("/"));
      }
    }
  };
  walk(root);
  return files.sort();
}

/** The oracle's lines over a folder's scripts, by the compiler's binder. */
export function oracleLines(root: string, files: readonly string[]): { lines: ScriptLine[]; classic: Set<string>; nearMisses: NearMisses } {
  const program = ts.createProgram(files.map((file) => path.join(root, file)), {
    allowJs: true, checkJs: false, noEmit: true, noResolve: true, types: [],
    lib: ["lib.esnext.full.d.ts"], target: ts.ScriptTarget.ESNext
  });
  const checker = program.getTypeChecker();
  program.getGlobalDiagnostics();
  const relative = (fileName: string): string => path.relative(root, fileName).split(path.sep).join("/");
  const isLibrary = (sourceFile: ts.SourceFile): boolean => program.isSourceFileDefaultLibrary(sourceFile);

  const sources = new Map<string, ts.SourceFile>();
  const classic = new Set<string>();
  for (const file of files) {
    const sourceFile = program.getSourceFile(path.join(root, file));
    if (!sourceFile) continue;
    sources.set(file, sourceFile);
    const bound = sourceFile as unknown as { externalModuleIndicator?: unknown; commonJsModuleIndicator?: unknown };
    if (!bound.externalModuleIndicator && !bound.commonJsModuleIndicator) classic.add(file);
  }

  // What each classic script declares at its own level, by name.
  const declarers = new Map<string, Set<string>>();
  const declare = (name: string, file: string): void => {
    declarers.set(name, (declarers.get(name) ?? new Set<string>()).add(file));
  };
  const names = (binding: ts.BindingName): string[] => ts.isIdentifier(binding) ? [binding.text]
    : binding.elements.flatMap((element) => ts.isOmittedExpression(element) ? [] : names(element.name));
  for (const file of classic) {
    for (const statement of sources.get(file)!.statements) {
      if ((ts.isFunctionDeclaration(statement) || ts.isClassDeclaration(statement)) && statement.name) declare(statement.name.text, file);
      if (ts.isVariableStatement(statement)) for (const declaration of statement.declarationList.declarations) for (const name of names(declaration.name)) declare(name, file);
    }
  }

  /** Whether a declaration stands at a classic script's own level: its statement, or its variable statement's, is the file's. */
  const atOwnLevel = (declaration: ts.Declaration): boolean => {
    let node: ts.Node = declaration;
    while (ts.isBindingElement(node) || ts.isObjectBindingPattern(node) || ts.isArrayBindingPattern(node)) node = node.parent;
    if (ts.isVariableDeclaration(node)) node = node.parent.parent;
    const file = node.getSourceFile();
    return node.parent === file && classic.has(relative(file.fileName));
  };

  const byPair = new Map<string, ScriptLine>();
  const nearMisses: NearMisses = { severalDeclare: 0, throughGlobalObject: 0, browserNameDeclared: 0 };
  for (const file of classic) {
    const sourceFile = sources.get(file)!;
    const visit = (node: ts.Node): void => {
      // Inside a `with` statement's body a name may be its object's property, which no reading of the text settles.
      if (ts.isWithStatement(node)) return visit(node.expression);
      if (ts.isIdentifier(node)) {
        const shorthand = ts.isShorthandPropertyAssignment(node.parent) && node.parent.name === node;
        const symbol = shorthand ? checker.getShorthandAssignmentValueSymbol(node.parent) : checker.getSymbolAtLocation(node);
        const declarations = symbol?.declarations ?? [];
        const ownName = declarations.some((declaration) => (declaration as ts.NamedDeclaration).name === node);
        // `window.X`: the compiler resolves the property to the global itself; the rule reads a name, not an object's property.
        const property = ts.isPropertyAccessExpression(node.parent) && node.parent.name === node;
        if (declarations.length > 0 && !ownName) {
          const browser = declarations.some((declaration) => isLibrary(declaration.getSourceFile()));
          // In a script the compiler also counts `x.y = …` among `x`'s declarations, an expando of its own; that declares no `x`.
          const declares = (declaration: ts.Declaration): boolean => ts.isVariableDeclaration(declaration) || ts.isBindingElement(declaration)
            || ts.isParameter(declaration) || ts.isFunctionLike(declaration) || ts.isClassLike(declaration);
          const global = declarations.some((declaration) => isLibrary(declaration.getSourceFile()) || atOwnLevel(declaration))
            && declarations.every((declaration) => isLibrary(declaration.getSourceFile()) || atOwnLevel(declaration) || !declares(declaration));
          const others = [...(declarers.get(node.text) ?? [])].filter((other) => other !== file);
          const own = declarers.get(node.text)?.has(file) ?? false;
          if (global && !own && others.length > 0) {
            if (property) nearMisses.throughGlobalObject += 1;
            else if (browser) nearMisses.browserNameDeclared += 1;
            else if (others.length > 1) nearMisses.severalDeclare += 1;
          }
          if (global && !browser && !property && !own && others.length === 1) {
            const key = `${file}\u0000${others[0]}`;
            const line = byPair.get(key) ?? { from: file, to: others[0], names: [] };
            if (!line.names.includes(node.text)) line.names.push(node.text);
            byPair.set(key, line);
          }
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(sourceFile);
  }
  return { lines: sortLines([...byPair.values()]), classic, nearMisses };
}

/**
 * Uses of another script's global the rule draws no line for, each counted once a place: a name two or more other
 * scripts declare; a global named as a property of the global object (`window.X`, `self.X`, `globalThis.X`), which the
 * rule does not read; and a name the browser gives every script that a script declares again.
 */
export interface NearMisses {
  severalDeclare: number;
  throughGlobalObject: number;
  browserNameDeclared: number;
}

/** The reader's lines over the same scripts, run as the generator runs it. */
export async function readerLines(root: string, files: readonly string[], classic: ReadonlySet<string>): Promise<ScriptLine[]> {
  registerNodeDiskFallback();
  const fileIndex: WorkspaceFileIndex = new Set(files);
  const targetFiles = files.map((file) => path.join(root, file));
  const { symbols } = await buildWorkspaceIndexes({ targetFiles, workspaceRoot: root, liveDocsRoot: ".live-documentation/source", docExtension: ".md", fileIndex });
  const lines: ScriptLine[] = [];
  for (const file of files) {
    const analysis = await analyzeSourceFile(path.join(root, file), root, fileIndex, symbols);
    for (const dependency of analysis.dependencies) {
      if (!dependency.resolvedPath || !classic.has(dependency.resolvedPath) || dependency.symbols.length === 0 || dependency.resolvedPath === file) continue;
      lines.push({ from: file, to: dependency.resolvedPath, names: [...dependency.symbols] });
    }
  }
  return sortLines(lines);
}

function sortLines(lines: ScriptLine[]): ScriptLine[] {
  for (const line of lines) line.names.sort();
  return lines.sort((a, b) => a.from.localeCompare(b.from) || a.to.localeCompare(b.to));
}

/** Each caller, used script and name of one side that the other side lacks. */
export function differences(left: readonly ScriptLine[], right: readonly ScriptLine[]): string[] {
  const keys = (lines: readonly ScriptLine[]): Set<string> => new Set(lines.flatMap((line) => line.names.map((name) => `${line.from} -> ${line.to} : ${name}`)));
  const others = keys(right);
  return [...keys(left)].filter((key) => !others.has(key)).sort();
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  const folder = argv.find((argument, index) => !argument.startsWith("--") && !["--json", "--expect"].includes(argv[index - 1] ?? ""));
  if (!folder) throw new Error("usage: classic-scripts.ts <folder> [--detail] [--json <out>] [--expect <answers.json>]");
  const option = (name: string): string | undefined => { const at = argv.indexOf(name); return at === -1 ? undefined : argv[at + 1]; };
  const detail = argv.includes("--detail");
  const root = path.resolve(folder);
  const files = scriptFiles(root);
  const oracle = oracleLines(root, files);
  const reader = await readerLines(root, files, oracle.classic);
  const missing = differences(oracle.lines, reader);
  const extra = differences(reader, oracle.lines);
  const uses = (lines: readonly ScriptLine[]): number => lines.reduce((sum, line) => sum + line.names.length, 0);
  console.log(`${files.length} .js files, ${oracle.classic.size} classic scripts by the compiler`);
  console.log(`oracle: ${oracle.lines.length} lines, ${uses(oracle.lines)} names; reader: ${reader.length} lines, ${uses(reader)} names`);
  console.log(`the oracle's, not the reader's: ${missing.length}; the reader's, not the oracle's: ${extra.length}`);
  console.log(`near misses, places: ${JSON.stringify(oracle.nearMisses)}`);
  if (detail) {
    for (const key of missing) console.log(`  oracle only  ${key}`);
    for (const key of extra) console.log(`  reader only  ${key}`);
  }
  let failed = missing.length > 0 || extra.length > 0;
  const out = option("--json");
  if (out) fs.writeFileSync(out, `${JSON.stringify({ folder: path.basename(root), scripts: files.length, classic: oracle.classic.size, nearMisses: oracle.nearMisses, lines: oracle.lines }, null, 1)}\n`);
  const expected = option("--expect");
  if (expected) {
    const answer = JSON.parse(fs.readFileSync(expected, "utf8")) as { lines: ScriptLine[] };
    const lost = differences(answer.lines, oracle.lines);
    const gained = differences(oracle.lines, answer.lines);
    console.log(`against the committed answer: ${lost.length} of its names no longer found, ${gained.length} new`);
    for (const key of [...lost.map((key) => `  answer only  ${key}`), ...gained.map((key) => `  oracle only  ${key}`)]) console.log(key);
    failed ||= lost.length > 0 || gained.length > 0;
  }
  process.exitCode = failed ? 1 : 0;
}

if (require.main === module) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.stack ?? error.message : String(error));
    process.exit(1);
  });
}
