/**
 * What the scan says a TypeScript symbol is made of, held to the TypeScript checker over this repository's own
 * packages. The reader has one file's syntax; the checker binds every name across the program, so the two can only
 * agree by each being right: the names a type has, which may be left out, which hold many, the plain types, the words a
 * union allows, what a function takes, and the declaration each name in a type leads to.
 */
import * as fs from "node:fs";
import * as os from "node:os";
import path from "node:path";
import ts from "typescript";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { generateLiveDocs } from "@live-documentation/generator/generator";
import { graphOf, readScan, type GraphFile, type GraphSymbol, type StoredPart } from "@live-documentation/stored-form";


const repository = path.resolve(__dirname, "../../..");
const PLAIN = new Set(["string", "number", "boolean", "bigint", "unknown", "never", "symbol"]);

let checker: ts.TypeChecker;
let program: ts.Program;
let files: Record<string, GraphFile>;

let copy = "";

beforeAll(async () => {
  // The two packages by themselves: a scan of the whole repository would read two thousand files to judge two hundred.
  copy = fs.mkdtempSync(path.join(os.tmpdir(), "parts-oracle-"));
  fs.copyFileSync(path.join(repository, "tsconfig.base.json"), path.join(copy, "tsconfig.base.json"));
  for (const name of ["engine", "stored-form"]) {
    for (const entry of ["src", "package.json", "tsconfig.json"]) fs.cpSync(path.join(repository, "packages", name, entry), path.join(copy, "packages", name, entry), { recursive: true });
  }
  const result = await generateLiveDocs({ workspaceRoot: copy, dryRun: true, cache: false, include: ["packages/*/src/**/*.ts"], logger: { info() {}, warn() {}, error() {} } });
  const read = await readScan(result.storedFormBytes);
  if (!read.ok) throw new Error(read.reason);
  files = graphOf(read.value).files;
  const config = ts.readConfigFile(path.join(repository, "packages/engine/tsconfig.json"), (file) => ts.sys.readFile(file));
  const { options } = ts.parseJsonConfigFileContent(config.config, ts.sys, path.join(repository, "packages/engine"));
  program = ts.createProgram(Object.keys(files).map((file) => path.join(repository, file)), { ...options, noEmit: true });
  checker = program.getTypeChecker();
}, 60_000);

afterAll(() => fs.rmSync(copy, { recursive: true, force: true }));

describe("what a TypeScript symbol is made of", () => {
  it("is what the TypeScript checker says it is", () => {
    const wrong: string[] = [];
    const counted = { members: 0, plain: 0, leads: 0, choices: 0, takes: 0 };
    for (const [file, { symbols }] of Object.entries(files)) {
      const source = program.getSourceFile(path.join(repository, file));
      if (!source) continue;
      const module = checker.getSymbolAtLocation(source);
      const exported = new Map((module ? checker.getExportsOfModule(module) : []).map((symbol) => [symbol.name, symbol]));
      for (const row of symbols) {
        const name = row.name.replace(/ \(.*\)$/u, "");
        const symbol = exported.get(name);
        const declaration = symbol?.declarations?.find((each) => each.getSourceFile() === source && source.getLineAndCharacterOfPosition((each as ts.NamedDeclaration).name?.getStart() ?? each.getStart()).line + 1 === row.sourceLine);
        if (!symbol || !declaration) continue;
        const at = `${file}#${name}`;
        if (ts.isInterfaceDeclaration(declaration) || ts.isClassDeclaration(declaration)) members(at, row, declaration, wrong, counted);
        else if (ts.isTypeAliasDeclaration(declaration)) choices(at, row, declaration, wrong, counted);
        else if (ts.isFunctionDeclaration(declaration)) takes(at, row, declaration, wrong, counted);
      }
    }
    expect(wrong).toEqual([]);
    // Agreement about nothing is no agreement.
    expect(counted.members).toBeGreaterThan(1_000);
    expect(counted.plain).toBeGreaterThan(1_000);
    expect(counted.leads).toBeGreaterThan(500);
    expect(counted.choices).toBeGreaterThan(20);
    expect(counted.takes).toBeGreaterThan(800);
  });
});

function members(at: string, row: GraphSymbol, declaration: ts.InterfaceDeclaration | ts.ClassDeclaration, wrong: string[], counted: Record<string, number>): void {
  const type = checker.getTypeAtLocation(declaration);
  const statics = ts.isClassDeclaration(declaration) ? checker.getPropertiesOfType(checker.getTypeOfSymbolAtLocation(checker.getSymbolAtLocation(declaration.name!)!, declaration)) : [];
  const own = [...checker.getPropertiesOfType(type), ...statics].filter((property) => property.name !== "prototype" && property.declarations?.some((each) => each.parent === declaration || each.parent.parent === declaration)
    && !property.declarations.some((each) => ts.getCombinedModifierFlags(each as ts.Declaration) & (ts.ModifierFlags.Private | ts.ModifierFlags.Protected) || ((each as ts.NamedDeclaration).name && ts.isPrivateIdentifier((each as ts.NamedDeclaration).name as ts.Node))));
  const said = new Map((row.parts ?? []).filter((part) => part.name && !part.name.startsWith("[")).map((part) => [part.name, part]));
  const names = own.map((property) => property.name).filter((name) => !name.startsWith("__@")).sort();
  if (JSON.stringify([...said.keys()].sort()) !== JSON.stringify([...new Set(names)].sort())) wrong.push(`${at}: says ${[...said.keys()].join(",")}; is ${names.join(",")}`);
  for (const property of own) {
    const part = said.get(property.name);
    if (!part) continue;
    counted.members += 1;
    compare(`${at}.${property.name}`, part, checker.getTypeOfSymbolAtLocation(property, declaration), Boolean(property.flags & ts.SymbolFlags.Optional), wrong, counted);
  }
}

function compare(at: string, part: StoredPart, type: ts.Type, optional: boolean, wrong: string[], counted: Record<string, number>): void {
  if (part.role === "does" || part.type === undefined) return;
  // A name of the author's own for a type is kept as that name; what it can be stands on the name.
  if (type.aliasSymbol) return;
  // What is promised opens as the thing itself.
  type = checker.getAwaitedType(type) ?? type;
  const word = part.type.replace(/^Promise<(.*)>$/u, "$1");
  const nothing = type.isUnion() && type.types.some((each) => each.flags & (ts.TypeFlags.Undefined | ts.TypeFlags.Null | ts.TypeFlags.Void));
  if (Boolean(part.optional) !== (optional || nothing) && !(type.flags & (ts.TypeFlags.Unknown | ts.TypeFlags.Any))) wrong.push(`${at}: optional ${String(part.optional)}; is ${checker.typeToString(type)}`);
  const held = type.flags & ts.TypeFlags.Unknown ? type : checker.getNonNullableType(type);
  if (PLAIN.has(part.type)) {
    counted.plain += 1;
    const is = checker.typeToString(checker.getBaseTypeOfLiteralType(held));
    if (is !== part.type && !(part.parts && part.type === "string") && !(is === "boolean" && part.type === "boolean")) wrong.push(`${at}: ${part.type}; is ${is}`);
  }
  const list = /(?:\[\]|^(?:Readonly)?Array<.*>)$/u.test(word) && !/\|(?![^<(]*[>)])/u.test(word);
  if (checker.isArrayType(held) !== list) wrong.push(`${at}: list ${part.type}; is ${checker.typeToString(held)}`);
  if (checker.isArrayType(held) && !part.many) wrong.push(`${at}: not many`);
  for (const lead of part.types ?? []) {
    counted.leads += 1;
    const target = files[lead.to!]?.symbols.find((symbol) => symbol.slug === lead.toSymbol);
    if (!target) wrong.push(`${at}: leads to ${lead.to}#${lead.toSymbol}, which is nothing`);
  }
}

function choices(at: string, row: GraphSymbol, declaration: ts.TypeAliasDeclaration, wrong: string[], counted: Record<string, number>): void {
  const type = checker.getTypeAtLocation(declaration);
  if (!type.isUnion() || !type.types.every((each) => each.isStringLiteral())) return;
  if (!ts.isUnionTypeNode(declaration.type) || !declaration.type.types.every((each) => ts.isLiteralTypeNode(each))) return;
  counted.choices += 1;
  const is = type.types.map((each) => (each as ts.StringLiteralType).value).sort();
  const said = (row.parts ?? []).filter((part) => part.role === "choice").map((part) => part.name).sort();
  if (JSON.stringify(is) !== JSON.stringify(said)) wrong.push(`${at}: allows ${said.join("|")}; is ${is.join("|")}`);
}

function takes(at: string, row: GraphSymbol, declaration: ts.FunctionDeclaration, wrong: string[], counted: Record<string, number>): void {
  const signature = checker.getSignatureFromDeclaration(declaration)!;
  const parts = (row.parts ?? []).filter((part) => part.role === "takes");
  if (parts.length !== signature.parameters.length) wrong.push(`${at}: takes ${parts.length}; is ${signature.parameters.length}`);
  signature.parameters.forEach((parameter, index) => {
    const part = parts[index];
    const written = parameter.valueDeclaration as ts.ParameterDeclaration;
    if (!part) return;
    counted.takes += 1;
    compare(`${at}(${part.name})`, part, checker.getTypeOfSymbolAtLocation(parameter, declaration), checker.isOptionalParameter(written), wrong, counted);
  });
  const given = checker.getReturnTypeOfSignature(signature);
  const gives = (row.parts ?? []).find((part) => part.role === "gives");
  const nothing = Boolean(given.flags & ts.TypeFlags.Void) || checker.typeToString(given) === "Promise<void>";
  if (declaration.type && Boolean(gives) === nothing) wrong.push(`${at}: gives ${String(gives?.type)}; is ${checker.typeToString(given)}`);
  if (gives) compare(`${at}()`, gives, given, false, wrong, counted);
}
