/**
 * A history reader in the page and one in Node import the same package under
 * different tsconfigs. Ask TypeScript's checker which source declarations they
 * use, then look for the same files in a scan without installed dependencies.
 */
import * as fs from "node:fs";
import os from "node:os";
import path from "node:path";
import ts from "typescript";
import { afterEach, beforeEach, expect, it } from "vitest";

import { graphOf, readScan } from "@live-documentation/stored-form";

import { generateLiveDocs } from "../../../packages/generator/src/generator";

const repository = path.resolve(__dirname, "../../..");
let workspaceRoot: string;

beforeEach(() => {
  workspaceRoot = fs.mkdtempSync(path.join(os.tmpdir(), "ts-paths-"));
});

afterEach(() => {
  fs.rmSync(workspaceRoot, { recursive: true, force: true });
});

function write(file: string, content: string): void {
  const dest = path.join(workspaceRoot, file);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, content);
}

async function scan(cache = false) {
  const result = await generateLiveDocs({ workspaceRoot, cache, logger: { info() {}, warn() {}, error() {} } });
  expect(result.failed).toEqual([]);
  const decoded = await readScan(result.storedFormBytes);
  if (!decoded.ok) throw new Error(decoded.reason);
  return { files: graphOf(decoded.value).files, stats: result.cacheStats, bytes: result.storedFormBytes };
}

it.each([
  "packages/explorer/src/client/stored-scan.ts",
  "packages/engine/src/live-docs/history/nodeSource.ts"
])("links the package imports of %s to the source files that declare their modules", async (relative) => {
  const absolute = path.join(repository, relative);
  const config = ts.findConfigFile(path.dirname(absolute), ts.sys.fileExists)!;
  const project = ts.getParsedCommandLineOfConfigFile(config, {}, {
    ...ts.sys,
    onUnRecoverableConfigFileDiagnostic: (error) => { throw new Error(String(error.messageText)); }
  })!;
  expect(project.errors).toEqual([]);
  const program = ts.createProgram([absolute], { ...project.options, noLib: true, types: [], noEmit: true });
  const checker = program.getTypeChecker();
  const targets = new Set<string>();
  for (const statement of program.getSourceFile(absolute)!.statements) {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) continue;
    const name = statement.moduleSpecifier;
    if (!name.text.startsWith("@live-documentation/")) continue;
    const declaration = checker.getSymbolAtLocation(name)?.declarations?.[0];
    expect(declaration, name.text).toBeDefined();
    targets.add(path.relative(repository, declaration!.getSourceFile().fileName).split(path.sep).join("/"));
  }
  expect(targets).toContain("packages/stored-form/src/historyPack.ts");
  for (const file of [relative, path.relative(repository, config), "tsconfig.base.json", ...targets]) {
    write(file, fs.readFileSync(path.join(repository, file), "utf8"));
  }
  const { files } = await scan();
  expect(files[relative].outbound.slice().sort()).toEqual([...targets].sort());
});

it("retargets cached imports, literal imports and star exports after only an inherited paths change", async () => {
  write("app/tsconfig.json", '{ "extends": "../shared.json" }');
  write("app/index.ts", 'export * from "lib";');
  write("app/use.ts", 'import { item } from "lib"; export const use = item;');
  write("app/load.ts", 'export const load = () => import("lib");');
  write("one.ts", "export const item = 1;");
  write("two.ts", "export const item = 2;");
  const config = (file: string) => JSON.stringify({ compilerOptions: { paths: { lib: [file] } } });
  write("shared.json", config("./one.ts"));
  const first = await scan(true);
  write("shared.json", config("./two.ts"));
  const next = await scan(true);
  expect(next.stats!.hits).toBeGreaterThanOrEqual(5);
  for (const file of ["app/index.ts", "app/use.ts", "app/load.ts"]) {
    expect(first.files[file].outbound).toEqual(["one.ts"]);
    expect(next.files[file].outbound).toEqual(["two.ts"]);
  }
  expect(next.bytes).toEqual((await scan()).bytes);
});

it("respects a package-only switch to ESM for a cached NodeNext import", async () => {
  write("tsconfig.json", JSON.stringify({ compilerOptions: { module: "NodeNext", paths: { "@feature/*": ["./feature/*"] } } }));
  write("feature/main.ts", "export const main = 1;");
  write("app/use.ts", 'import { main } from "@feature/main"; export const use = main;');
  write("app/load.ts", 'export const load = () => import("@feature/main");');
  write("app/package.json", '{"type": "commonjs"}');
  const first = await scan(true);
  write("app/package.json", '{"type": "module"}');
  const next = await scan(true);
  expect(next.stats!.hits).toBeGreaterThanOrEqual(3);
  // The extensionless target works for require. Native ESM needs an extension,
  // including import() from a CommonJS file.
  expect(first.files["app/use.ts"].outbound).toEqual(["feature/main.ts"]);
  expect(first.files["app/load.ts"].outbound).toEqual([]);
  expect(next.files["app/use.ts"].outbound).toEqual([]);
  expect(next.bytes).toEqual((await scan()).bytes);
});
