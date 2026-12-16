/**
 * Grades the signature types a scan of TypeScript resolved against the TypeScript compiler's own binding.
 *
 * The scan's side is the rows a patched copy of the engine recorded (`reader-and-composer.patch`, `sink-preload.cjs`):
 * for every public row, the type names each group of roles wrote and the file and row the shipped rule resolved each to.
 * The compiler's side is made here and shares no code with the reader: one program for each `tsconfig.json` of the
 * folder, and for every exported top-level declaration, every type name written anywhere in its signature (its own
 * and its non-private members'), bound by the checker to the declarations that name it.
 *
 * Each of the scan's references is then one of: confirmed to the row; confirmed to the file only; one hop short (the
 * scan stops at the file the import names, which re-exports the name, and the compiler goes on to the declaration);
 * bound by the compiler to another file of the scan (wrong); bound by the compiler outside the scan or to a type
 * parameter (wrong when the scan linked it, right when it did not); unlinked because what the compiler binds has no row
 * (a declaration the file does not export); or missed (the compiler binds it to a row and the scan left it unlinked).
 * It prints the table and writes every disagreement beside the counts; it changes nothing.
 *
 * Usage: npx tsx --tsconfig ./tsconfig.base.json typescript-oracle.mts <folder> <rows.json> <scan.fpk> <out.json>
 */
import * as fs from "node:fs";
import path from "node:path";
import process from "node:process";

import { graphOf, readScan } from "@live-documentation/stored-form";
import ts from "typescript";

interface RecordedType { name: string; to?: string; toSymbol?: string }
const GROUPS = ["kept", "typeArgument", "property", "memberField", "memberMethod"] as const;
type Group = typeof GROUPS[number];
type RecordedRow = { file: string; name: string; slug?: string; kind?: string; line?: number } & Record<Group, RecordedType[]>;

/** What the compiler binds one written name to: declarations inside the folder, and whether any lies outside it. */
interface Answer { declared: Array<{ file: string; line: number }>; outside: boolean; typeParameter: boolean; /** Every place the row writes it lies under a type operator (`readonly X[]`, `keyof X`). */ onlyUnderOperator?: boolean }

const [folderArg, rowsFile, scanFile, outFile] = process.argv.slice(2);
if (!folderArg || !rowsFile || !scanFile || !outFile) {
  console.error("Usage: typescript-oracle.mts <folder> <rows.json> <scan.fpk> <out.json>");
  process.exit(2);
}
const folder = fs.realpathSync(folderArg);
const relativeOf = (file: string): string | undefined => {
  const relative = path.relative(folder, file).split(path.sep).join("/");
  return relative.startsWith("..") || relative.includes("node_modules/") ? undefined : relative;
};

// ── The compiler's side ─────────────────────────────────────────────────────────────────────────────────────────────

/** The nearest `tsconfig.json` at or above a file, inside the folder. */
function configOf(file: string): string | undefined {
  for (let dir = path.dirname(file); dir.startsWith(folder); dir = path.dirname(dir)) {
    const candidate = path.join(dir, "tsconfig.json");
    if (fs.existsSync(candidate)) return candidate;
    if (dir === folder) break;
  }
  return undefined;
}

function optionsOf(config: string | undefined): ts.CompilerOptions {
  const fallback: ts.CompilerOptions = { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.NodeNext, moduleResolution: ts.ModuleResolutionKind.NodeNext, strict: true, skipLibCheck: true };
  if (!config) return fallback;
  const parsed = ts.getParsedCommandLineOfConfigFile(config, {}, { ...ts.sys, onUnRecoverableConfigFileDiagnostic: () => undefined });
  return parsed ? { ...parsed.options, noEmit: true, skipLibCheck: true, composite: false, incremental: false } : fallback;
}

/** file → line of a declared name → written type name → the compiler's answer. */
const oracle = new Map<string, Map<number, Map<string, Answer>>>();
let oracleReferences = 0;
/** file → line of a name an export list passes along (`export { A }`, `export { A } from`) → the declarations it stands for. */
const passedAlong = new Map<string, Map<number, Array<{ file: string; line: number }>>>();

function bind(checker: ts.TypeChecker, nameNode: ts.Node): Answer {
  let symbol = checker.getSymbolAtLocation(nameNode);
  if (symbol && symbol.flags & ts.SymbolFlags.Alias) symbol = checker.getAliasedSymbol(symbol);
  const answer: Answer = { declared: [], outside: false, typeParameter: false };
  if (!symbol) return answer;
  if (symbol.flags & ts.SymbolFlags.TypeParameter) return { ...answer, typeParameter: true };
  for (const declaration of symbol.declarations ?? []) {
    const source = declaration.getSourceFile();
    const file = relativeOf(source.fileName);
    if (file === undefined) { answer.outside = true; continue; }
    const named = (declaration as ts.NamedDeclaration).name ?? declaration;
    answer.declared.push({ file, line: source.getLineAndCharacterOfPosition(named.getStart(source)).line + 1 });
  }
  return answer;
}

const isPrivate = (member: ts.Node): boolean =>
  (ts.canHaveModifiers(member) && (ts.getModifiers(member) ?? []).some((modifier) => modifier.kind === ts.SyntaxKind.PrivateKeyword))
  || ("name" in member && member.name !== undefined && ts.isPrivateIdentifier(member.name as ts.Node));

/** The type nodes a declaration's signature writes: its own and its non-private members', never a body. */
function signatureNodes(declaration: ts.Node): ts.Node[] {
  const nodes: Array<ts.Node | undefined> = [];
  const callable = (node: ts.SignatureDeclarationBase): void => {
    for (const parameter of node.typeParameters ?? []) nodes.push(parameter.constraint, parameter.default);
    for (const parameter of node.parameters) nodes.push(parameter.type);
    nodes.push(node.type);
  };
  const members = (list: ts.NodeArray<ts.ClassElement | ts.TypeElement>): void => {
    for (const member of list) {
      if (isPrivate(member)) continue;
      if (ts.isPropertyDeclaration(member) || ts.isPropertySignature(member)) nodes.push(member.type);
      else if (ts.isMethodDeclaration(member) || ts.isMethodSignature(member) || ts.isConstructorDeclaration(member) || ts.isCallSignatureDeclaration(member)
        || ts.isConstructSignatureDeclaration(member) || ts.isIndexSignatureDeclaration(member) || ts.isGetAccessorDeclaration(member) || ts.isSetAccessorDeclaration(member)) callable(member);
    }
  };
  if (ts.isFunctionDeclaration(declaration)) callable(declaration);
  else if (ts.isClassDeclaration(declaration) || ts.isInterfaceDeclaration(declaration)) {
    for (const clause of declaration.heritageClauses ?? []) nodes.push(...clause.types);
    for (const parameter of declaration.typeParameters ?? []) nodes.push(parameter.constraint, parameter.default);
    members(declaration.members);
  } else if (ts.isTypeAliasDeclaration(declaration)) {
    for (const parameter of declaration.typeParameters ?? []) nodes.push(parameter.constraint, parameter.default);
    nodes.push(declaration.type);
  } else if (ts.isVariableDeclaration(declaration)) nodes.push(declaration.type);
  return nodes.filter((node): node is ts.Node => node !== undefined);
}

function readFile(checker: ts.TypeChecker, source: ts.SourceFile, file: string): void {
  const rows = new Map<number, Map<string, Answer>>();
  const lineOf = (node: ts.Node): number => source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
  const record = (row: Map<string, Answer>, written: string, nameNode: ts.Node, underOperator: boolean): void => {
    oracleReferences++;
    const answer = { ...bind(checker, nameNode), onlyUnderOperator: underOperator };
    const existing = row.get(written);
    if (!existing) { row.set(written, answer); return; }
    existing.onlyUnderOperator &&= underOperator;
    for (const declared of answer.declared) if (!existing.declared.some((known) => known.file === declared.file && known.line === declared.line)) existing.declared.push(declared);
    existing.outside ||= answer.outside;
    existing.typeParameter &&= answer.typeParameter;
  };
  const walk = (row: Map<string, Answer>, node: ts.Node, underOperator = false): void => {
    if (ts.isTypeReferenceNode(node)) {
      record(row, node.typeName.getText(source).replace(/\s+/gu, ""), node.typeName, underOperator);
      for (const argument of node.typeArguments ?? []) walk(row, argument, underOperator);
      return;
    }
    if (ts.isExpressionWithTypeArguments(node)) {
      record(row, node.expression.getText(source).replace(/\s+/gu, ""), node.expression, underOperator);
      for (const argument of node.typeArguments ?? []) walk(row, argument, underOperator);
      return;
    }
    const operator = underOperator || ts.isTypeOperatorNode(node);
    ts.forEachChild(node, (child) => walk(row, child, operator));
  };
  const declare = (line: number, declaration: ts.Node): void => {
    const row = rows.get(line) ?? new Map<string, Answer>();
    rows.set(line, row);
    for (const node of signatureNodes(declaration)) walk(row, node);
  };
  for (const statement of source.statements) {
    if (!ts.canHaveModifiers(statement) || !(ts.getModifiers(statement) ?? []).some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword)) continue;
    if (ts.isVariableStatement(statement)) for (const declaration of statement.declarationList.declarations) declare(lineOf(declaration.name), declaration);
    else if (ts.isFunctionDeclaration(statement) || ts.isClassDeclaration(statement)) declare(lineOf(statement.name ?? statement), statement);
    else if (ts.isInterfaceDeclaration(statement) || ts.isTypeAliasDeclaration(statement)) declare(lineOf(statement.name), statement);
  }
  oracle.set(file, rows);
  const lists = new Map<number, Array<{ file: string; line: number }>>();
  for (const statement of source.statements) {
    if (!ts.isExportDeclaration(statement) || !statement.exportClause || !ts.isNamedExports(statement.exportClause)) continue;
    for (const specifier of statement.exportClause.elements) {
      const declared = bind(checker, specifier.name).declared.filter((target) => !(target.file === file && target.line === lineOf(specifier.name)));
      if (declared.length > 0) lists.set(lineOf(specifier.name), [...(lists.get(lineOf(specifier.name)) ?? []), ...declared]);
    }
  }
  passedAlong.set(file, lists);
}

// ── The scan's side, and the comparison ─────────────────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  const rows = JSON.parse(fs.readFileSync(rowsFile, "utf8")) as RecordedRow[];
  const read = await readScan(new Uint8Array(fs.readFileSync(scanFile)));
  if (!read.ok) throw new Error(`cannot read ${scanFile}`);
  const graph = graphOf(read.value);
  const isTypeScript = (file: string): boolean => /\.(?:ts|tsx|mts|cts)$/u.test(file);
  const files = Object.keys(graph.files).filter(isTypeScript);

  const byConfig = new Map<string, string[]>();
  for (const file of files) {
    const absolute = path.join(folder, file);
    if (!fs.existsSync(absolute)) continue;
    const config = configOf(absolute) ?? "";
    byConfig.set(config, [...(byConfig.get(config) ?? []), absolute]);
  }
  const started = Date.now();
  for (const [config, group] of byConfig) {
    const program = ts.createProgram({ rootNames: group, options: optionsOf(config || undefined) });
    const checker = program.getTypeChecker();
    const wanted = new Set(group.map((file) => path.resolve(file)));
    for (const source of program.getSourceFiles()) {
      if (!wanted.has(path.resolve(source.fileName))) continue;
      const file = relativeOf(source.fileName);
      if (file !== undefined) readFile(checker, source, file);
    }
  }
  const oracleSeconds = (Date.now() - started) / 1000;

  const lineOfRow = (file: string, slug: string | undefined): number | undefined =>
    slug === undefined ? undefined : graph.files[file]?.symbols.find((symbol) => symbol.slug === slug)?.sourceLine;

  type Verdict = "confirmed row" | "confirmed file" | "one hop short, at a re-export" | "wrong file" | "linked, compiler binds outside" | "unlinked, rightly" | "unlinked, no row for it" | "missed" | "not seen by the oracle";
  const VERDICTS: Verdict[] = ["confirmed row", "confirmed file", "one hop short, at a re-export", "wrong file", "linked, compiler binds outside", "unlinked, rightly", "unlinked, no row for it", "missed", "not seen by the oracle"];
  const hasRow = (declared: { file: string; line: number }): boolean => graph.files[declared.file]?.symbols.some((symbol) => symbol.sourceLine === declared.line) ?? false;
  /** Whether the row the scan linked is a name its file only passes along, standing for what the compiler bound. */
  const passesAlong = (file: string, slug: string | undefined, answer: Answer): boolean => {
    const line = lineOfRow(file, slug);
    const stands = line === undefined ? undefined : passedAlong.get(file)?.get(line);
    return stands?.some((target) => answer.declared.some((declared) => declared.file === target.file && declared.line === target.line)) ?? false;
  };
  const tally = Object.fromEntries(GROUPS.map((group) => [group, {
    references: 0, crossFile: 0, sameFile: 0, unlinked: 0,
    verdicts: Object.fromEntries(VERDICTS.map((verdict) => [verdict, 0])) as Record<Verdict, number>,
    crossFileVerdicts: Object.fromEntries(VERDICTS.map((verdict) => [verdict, 0])) as Record<Verdict, number>,
    wires: 0, wiresBeyondKept: 0, wiresBeyondEveryRowEdge: 0, filePairsNotInScan: 0
  }])) as Record<Group, { references: number; crossFile: number; sameFile: number; unlinked: number; verdicts: Record<Verdict, number>; crossFileVerdicts: Record<Verdict, number>; wires: number; wiresBeyondKept: number; wiresBeyondEveryRowEdge: number; filePairsNotInScan: number }>;
  const disagreements: Array<{ group: Group; verdict: Verdict; file: string; row: string; line?: number; name: string; ours?: string; compiler: Answer | null }> = [];
  let rowsGraded = 0, rowsNotTypeScript = 0;
  const found = new Map<string, Group>();
  // The same wire counted once however many groups write it: what is dropped today, what is never read, and both.
  const UNIONS = { droppedToday: ["typeArgument", "property"], neverRead: ["memberField", "memberMethod"], everythingNew: ["typeArgument", "property", "memberField", "memberMethod"] } as const;
  const unions = Object.fromEntries(Object.keys(UNIONS).map((name) => [name, { wires: 0, wiresBeyondKept: 0, wiresBeyondEveryRowEdge: 0, rowsGainingAWire: 0 }])) as Record<keyof typeof UNIONS, { wires: number; wiresBeyondKept: number; wiresBeyondEveryRowEdge: number; rowsGainingAWire: number }>;
  let keptWiresTotal = 0, rowEdgeWiresTotal = 0;

  for (const row of rows) {
    if (!isTypeScript(row.file)) { rowsNotTypeScript++; continue; }
    rowsGraded++;
    const answers = row.line === undefined ? undefined : oracle.get(row.file)?.get(row.line);
    const edges = (graph.files[row.file]?.edges ?? []).filter((edge) => edge.from === row.slug && edge.to !== undefined);
    const wireOf = (type: RecordedType): string => `${type.to}#${type.toSymbol ?? ""}`;
    const keptWires = new Set(row.kept.filter((type) => type.to && type.to !== row.file).map(wireOf));
    const edgeWires = new Set(edges.map((edge) => `${edge.to}#${edge.toSymbol ?? ""}`));
    keptWiresTotal += keptWires.size;
    rowEdgeWiresTotal += new Set(edges.filter((edge) => edge.to !== row.file).map((edge) => `${edge.to}#${edge.toSymbol ?? ""}`)).size;
    const wiresOf = new Map<Group, Set<string>>();
    for (const group of GROUPS) {
      const counts = tally[group];
      const wires = new Set<string>();
      wiresOf.set(group, wires);
      for (const type of row[group]) {
        counts.references++;
        const answer = answers?.get(type.name.replace(/\s+/gu, "")) ?? null;
        const cross = type.to !== undefined && type.to !== row.file;
        if (type.to === undefined) counts.unlinked++; else if (cross) counts.crossFile++; else counts.sameFile++;
        let verdict: Verdict;
        if (!answer) verdict = "not seen by the oracle";
        else if (type.to === undefined) verdict = answer.declared.length === 0 ? "unlinked, rightly" : answer.declared.some(hasRow) ? "missed" : "unlinked, no row for it";
        else if (answer.declared.length === 0) verdict = "linked, compiler binds outside";
        else if (!answer.declared.some((declared) => declared.file === type.to)) verdict = passesAlong(type.to, type.toSymbol, answer) ? "one hop short, at a re-export" : "wrong file";
        else {
          const line = lineOfRow(type.to, type.toSymbol);
          verdict = line !== undefined && answer.declared.some((declared) => declared.file === type.to && declared.line === line) ? "confirmed row" : "confirmed file";
        }
        counts.verdicts[verdict]++;
        if (cross) counts.crossFileVerdicts[verdict]++;
        if (verdict !== "confirmed row" && verdict !== "unlinked, rightly" && verdict !== "unlinked, no row for it") {
          disagreements.push({ group, verdict, file: row.file, row: row.name, line: row.line, name: type.name, ...(type.to ? { ours: wireOf(type) } : {}), compiler: answer });
        }
        if (cross) wires.add(wireOf(type));
        if (type.to !== undefined && !found.has(`${row.file}\0${row.line}\0${type.name.replace(/\s+/gu, "")}`)) found.set(`${row.file}\0${row.line}\0${type.name.replace(/\s+/gu, "")}`, group);
      }
      counts.wires += wires.size;
      for (const wire of wires) {
        if (!keptWires.has(wire)) counts.wiresBeyondKept++;
        if (!keptWires.has(wire) && !edgeWires.has(wire)) counts.wiresBeyondEveryRowEdge++;
        const to = wire.slice(0, wire.indexOf("#"));
        if (!(graph.files[row.file]?.outbound ?? []).includes(to)) counts.filePairsNotInScan++;
      }
    }
    for (const [name, groups] of Object.entries(UNIONS) as Array<[keyof typeof UNIONS, readonly Group[]]>) {
      const wires = new Set(groups.flatMap((group) => [...(wiresOf.get(group) ?? [])]));
      const beyondKept = [...wires].filter((wire) => !keptWires.has(wire));
      unions[name].wires += wires.size;
      unions[name].wiresBeyondKept += beyondKept.length;
      unions[name].wiresBeyondEveryRowEdge += beyondKept.filter((wire) => !edgeWires.has(wire)).length;
      if (beyondKept.some((wire) => !edgeWires.has(wire))) unions[name].rowsGainingAWire++;
    }
  }

  // What the compiler binds inside the scan, across files, and which group of the scan's reads it first.
  const compilerSide = { crossFileNames: 0, readBy: Object.fromEntries([...GROUPS, "none"].map((group) => [group, 0])) as Record<Group | "none", number>, unreadUnderATypeOperator: 0, unreadOtherwise: 0 };
  const unreadExamples: string[] = [];
  for (const [file, byLine] of oracle) {
    for (const [line, names] of byLine) {
      for (const [name, answer] of names) {
        if (!answer.declared.some((declared) => declared.file !== file)) continue;
        compilerSide.crossFileNames++;
        const group = found.get(`${file}\0${line}\0${name}`) ?? "none";
        compilerSide.readBy[group]++;
        if (group !== "none") continue;
        if (answer.onlyUnderOperator) compilerSide.unreadUnderATypeOperator++;
        else { compilerSide.unreadOtherwise++; unreadExamples.push(`${file}:${line} ${name}`); }
      }
    }
  }

  const result = {
    folder: folderArg, scan: scanFile, scanFiles: Object.keys(graph.files).length, typeScriptFiles: files.length, programs: byConfig.size,
    oracleReferences, oracleSeconds, rowsRecorded: rows.length, rowsGraded, rowsNotTypeScript, keptWiresTotal, rowEdgeWiresTotal, groups: tally, unions, compilerSide, unreadExamples,
    disagreements
  };
  fs.writeFileSync(outFile, `${JSON.stringify(result, null, 1)}\n`);
  console.log(`${files.length} TypeScript files of ${result.scanFiles} scanned, ${byConfig.size} programs, ${oracleReferences} written type names bound in ${oracleSeconds.toFixed(1)} s`);
  console.log(`${rowsGraded} rows graded (${rowsNotTypeScript} rows of other languages not graded)`);
  for (const group of GROUPS) {
    const counts = tally[group];
    console.log(`\n${group}: ${counts.references} references — ${counts.crossFile} to another file, ${counts.sameFile} within the file, ${counts.unlinked} unlinked`);
    console.log(`  all:        ${VERDICTS.map((verdict) => `${verdict} ${counts.verdicts[verdict]}`).join(" · ")}`);
    console.log(`  cross-file: ${VERDICTS.map((verdict) => `${verdict} ${counts.crossFileVerdicts[verdict]}`).join(" · ")}`);
    console.log(`  row-to-row wires across files: ${counts.wires}; not already a kept signature wire: ${counts.wiresBeyondKept}; not any row-level edge of the scan: ${counts.wiresBeyondEveryRowEdge}; file pairs the scan does not already join: ${counts.filePairsNotInScan}`);
  }
  console.log(`\nrow-to-row wires across files today, from the graded rows: ${keptWiresTotal} from kept signature types; ${rowEdgeWiresTotal} of every kind`);
  for (const [name, counts] of Object.entries(unions)) console.log(`  ${name}: ${counts.wires} wires; ${counts.wiresBeyondKept} not a kept signature wire; ${counts.wiresBeyondEveryRowEdge} not any row-level edge, on ${counts.rowsGainingAWire} rows`);
  console.log(`\ncompiler: ${compilerSide.crossFileNames} written names bind to another file of the scan; first read by ${Object.entries(compilerSide.readBy).map(([group, count]) => `${group} ${count}`).join(" · ")}; of those none reads, ${compilerSide.unreadUnderATypeOperator} are written only under a type operator (readonly X[], keyof X) and ${compilerSide.unreadOtherwise} otherwise`);
}

main().catch((error: unknown) => { console.error(error); process.exit(1); });
