/** Check source resolution, including what a scan may read when an import crosses a project boundary. */
import * as fs from "node:fs/promises";
import * as os from "node:os";
import path from "node:path";
import ts from "typescript";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { toWorkspaceRelativePath } from "../tooling/pathUtils";
import { workspaceListing } from "../tooling/workspaceListing";
import { augmentWithReExportedSymbols, collectDependencies, mergeDependencyEntries, resolveDependency } from "./dependencies";
import { collectExportedSymbols } from "./symbolExtraction";

describe("resolveDependency", () => {
  let workspace: string;

  beforeEach(async () => {
    workspace = await fs.mkdtemp(path.join(os.tmpdir(), "resolve-dependency-"));
    for (const file of ["csharp.ts", "csharp.dependencies.ts", "widget.ts", "widget.tsx", "lib/index.ts"]) {
      await fs.mkdir(path.dirname(path.join(workspace, file)), { recursive: true });
      await fs.writeFile(path.join(workspace, file), "export {};\n", "utf8");
    }
  });

  afterEach(async () => {
    await fs.rm(workspace, { recursive: true, force: true });
  });

  const from = () => path.join(workspace, "entry.ts");

  it("treats a dot inside a file name as part of the name, not as an extension", async () => {
    expect(await resolveDependency("./csharp.dependencies", from(), workspace)).toBe("csharp.dependencies.ts");
  });

  it("resolves a specifier written with a JavaScript extension to its TypeScript source", async () => {
    expect(await resolveDependency("./widget.js", from(), workspace)).toBe("widget.ts");
    expect(await resolveDependency("./widget.jsx", from(), workspace)).toBe("widget.tsx");
  });

  it("resolves an extensionless specifier by extension, then by index file", async () => {
    expect(await resolveDependency("./widget", from(), workspace)).toBe("widget.ts");
    expect(await resolveDependency("./lib", from(), workspace)).toBe("lib/index.ts");
  });

  it("gives up on a file that does not exist", async () => {
    expect(await resolveDependency("./missing", from(), workspace)).toBeUndefined();
  });

  it("does not infer a package or alias from a coincidentally matching path", async () => {
    await fs.mkdir(path.join(workspace, "src"));
    await fs.writeFile(path.join(workspace, "src/widget.ts"), "export {};");
    for (const name of ["@/widget", "~/widget", "@vendor/widget", "src/widget"]) {
      expect(await resolveDependency(name, from(), workspace), name).toBeUndefined();
    }
  });

  it("does not fall through to a disk file when a scan omits an alias target or an inherited config", async () => {
    await fs.writeFile(path.join(workspace, "tsconfig.json"), '{ "extends": "./base.json" }');
    await fs.writeFile(path.join(workspace, "base.json"), '{ "compilerOptions": { "paths": { "app": ["./widget.ts"] } } }');
    const kept = ["entry.ts", "tsconfig.json", "base.json", "widget.ts"];
    const read = async (omit?: string) => {
      const files = Object.assign(workspaceListing(workspace, kept.filter(file => file !== omit)), {
        readingOf: async (file: string) => ({ encoding: "utf-8" as const, text: await fs.readFile(file, "utf8") })
      });
      return resolveDependency("app", from(), workspace, files);
    };
    expect(await read()).toBe("widget.ts");
    for (const name of kept.slice(1)) expect(await read(name), name).toBeUndefined();
  });
});

describe("TypeScript paths from a picked folder", () => {
  it.each(["/project", "C:\\project"])("uses the nearest config, inherited baseUrl, wildcard priority and fallback order under %s", async root => {
    const texts: Record<string, string> = {
      "tsconfig.json": '{ "compilerOptions": { "paths": { "*": ["./decoy.ts"] } } }',
      "app/tsconfig.json": '{ "extends": "../config/base" }',
      "config/base.json": JSON.stringify({ compilerOptions: {
        baseUrl: "../src",
        paths: { "pkg/*": ["fallback/*"], "pkg/main/*": ["missing/*", "real/*"], "pkg/main/one": ["exact.ts"], "bad": [null] }
      } }),
      "src/exact.ts": "",
      "src/real/two.ts": "",
      "src/real/two.js": "",
      "src/fallback/main/two.ts": "",
      "src/tool.ts": "",
      "decoy.ts": ""
    };
    const asked = new Set<string>();
    const files = Object.assign(workspaceListing(root, Object.keys(texts)), {
      readingOf: async (file: string) => {
        const relative = toWorkspaceRelativePath(file, root)!;
        asked.add(relative);
        return { encoding: "utf-8" as const, text: texts[relative] };
      }
    });
    const resolve = (name: string) => resolveDependency(name, `${root}/app/deep/use.ts`, root, files);
    expect(await resolve("pkg/main/one")).toBe("src/exact.ts");
    expect(await resolve("pkg/main/two.js")).toBe("src/real/two.ts");
    expect(await resolve("tool")).toBe("src/tool.ts");
    expect(await resolve("Tool")).toBeUndefined();
    expect(await resolve("bad")).toBeUndefined();
    expect(asked).toEqual(new Set(["app/tsconfig.json", "config/base.json"]));
  });

  it("surfaces a machine failure in the extended config", async () => {
    const files = Object.assign(workspaceListing("/p", ["tsconfig.json", "base.json"]), {
      readingOf: async (file: string) => {
        if (file.endsWith("base.json")) throw Object.assign(new Error("EMFILE"), { code: "EMFILE", syscall: "open", errno: -24 });
        return { encoding: "utf-8" as const, text: '{ "extends": "./base.json" }' };
      }
    });
    await expect(resolveDependency("app", "/p/a.ts", "/p", files)).rejects.toThrow("EMFILE");
  });
});

describe("collectDependencies", () => {
  let workspace: string;

  beforeEach(async () => {
    workspace = await fs.mkdtemp(path.join(os.tmpdir(), "collect-dependencies-"));
    for (const file of ["widget.ts", "lib/index.ts", "assets.ts"]) {
      await fs.mkdir(path.dirname(path.join(workspace, file)), { recursive: true });
      await fs.writeFile(path.join(workspace, file), "export {};\n", "utf8");
    }
  });

  afterEach(async () => {
    await fs.rm(workspace, { recursive: true, force: true });
  });

  it("records a dynamic import with a literal path, wherever it stands, and not one whose path is computed", async () => {
    const absolutePath = path.join(workspace, "entry.ts");
    const content = [
      'import { widget } from "./widget";',
      'const load = async () => (await import("./assets")).build;',
      "export async function run(name: string) {",
      '  const lib = await import("./lib");',
      "  const plugin = await import(`./plugins/${name}`);",
      "  return [widget, lib, plugin, load];",
      "}"
    ].join("\n");
    await fs.writeFile(absolutePath, content, "utf8");
    const sourceFile = ts.createSourceFile(absolutePath, content, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
    const dependencies = await collectDependencies({ sourceFile, absolutePath, workspaceRoot: workspace });
    expect(dependencies.map((entry) => [entry.specifier, entry.resolvedPath, entry.kind, entry.symbols])).toEqual([
      ["./assets", "assets.ts", "import", []],
      ["./lib", "lib/index.ts", "import", []],
      ["./widget", "widget.ts", "import", ["widget"]]
    ]);
    expect(dependencies.find((entry) => entry.specifier === "./lib")?.location).toEqual({ line: 4, character: 21 });
  });

  it("records what CommonJS requires, wherever it stands, with the names taken out of a package", async () => {
    const absolutePath = path.join(workspace, "entry.js"), content = [
      "const assets = require('./assets'), { build: make } = require('./widget');",
      "const { credentials, Server: Grpc, ...rest } = require('@x/grpc');",
      "const read = require('fs/promises').readFile;",
      "function later(name) { if (name) return require(`./plugins/${name}`); return require('./lib'); }",
      "require.resolve('./elsewhere'); other.require('./other'); require('./two', true);",
      "(function (require, module) { require('./bundled'); module.exports = 1; })(load, module);",
      "module.exports = { assets, make, credentials, Grpc, rest, read, later };"
    ].join("\n"), sourceFile = ts.createSourceFile(absolutePath, content, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
    const dependencies = await collectDependencies({ sourceFile, absolutePath, workspaceRoot: workspace });
    expect(dependencies.map((entry) => [entry.specifier, entry.resolvedPath, entry.symbols])).toEqual([
      ["@x/grpc", undefined, ["credentials", "Server"]], ["./assets", "assets.ts", []], ["fs/promises", undefined, ["readFile"]],
      ["./lib", "lib/index.ts", []], ["./widget", "widget.ts", []]
    ]);
    const typed = 'import assets = require("./assets");\nimport Named = assets.Named;\n', typedPath = path.join(workspace, "entry.cts");
    expect((await collectDependencies({ sourceFile: ts.createSourceFile(typedPath, typed, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS), absolutePath: typedPath, workspaceRoot: workspace })).map((entry) => [entry.specifier, entry.resolvedPath])).toEqual([["./assets", "assets.ts"]]);
  });

  it("exports a namespace by its own name and expands only a bare star through the provider", async () => {
    const absolutePath = path.join(workspace, "entry.ts");
    await fs.writeFile(path.join(workspace, "widget.ts"), "export interface Item { id: string }\n", "utf8");
    const namespaceOnly = 'export * as Models from "./widget";\n';
    const namespaceSource = ts.createSourceFile(absolutePath, namespaceOnly, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
    const namespace = await collectDependencies({ sourceFile: namespaceSource, absolutePath, workspaceRoot: workspace });
    const symbols = collectExportedSymbols(namespaceSource);
    expect(symbols.map((entry) => [entry.name, entry.kind, entry.isReExport])).toEqual([["Models", "namespace", true]]);
    expect(namespace.map((entry) => [entry.resolvedPath, entry.symbols, entry.reExportAll])).toEqual([["widget.ts", [], false]]);
    expect((await augmentWithReExportedSymbols({ sourceAbsolute: absolutePath, workspaceRoot: workspace, dependencies: namespace, existingSymbols: symbols })).reExports).toEqual([]);

    const both = `${namespaceOnly}export * from "./widget";\n`;
    const bothSource = ts.createSourceFile(absolutePath, both, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
    const dependencies = await collectDependencies({ sourceFile: bothSource, absolutePath, workspaceRoot: workspace });
    const merged = mergeDependencyEntries(dependencies, [{ specifier: "./widget", resolvedPath: "widget.ts", symbols: [], kind: "import" }]);
    expect(merged.filter((entry) => entry.reExportAll)).toHaveLength(1);
    const reExports = (await augmentWithReExportedSymbols({ sourceAbsolute: absolutePath, workspaceRoot: workspace, dependencies: merged, existingSymbols: collectExportedSymbols(bothSource) })).reExports;
    expect(reExports.map((entry) => entry.name)).toEqual(["Item"]);
  });

});

describe("the reader of a provider behind `export *`", () => {
  let workspace: string;

  beforeEach(async () => {
    workspace = await fs.mkdtemp(path.join(os.tmpdir(), "re-export-reader-"));
  });

  afterEach(async () => {
    vi.doUnmock("../tooling/sourceText");
    await fs.rm(workspace, { recursive: true, force: true });
  });

  /** The re-exports of an entry that only re-exports `./provider.ts` whole, read by a fresh copy of the modules. */
  const reExportsOf = async (provider: string) => {
    await fs.writeFile(path.join(workspace, "provider.ts"), provider, "utf8");
    const own = await vi.importActual<typeof import("./dependencies")>("./dependencies");
    return own.augmentWithReExportedSymbols({
      sourceAbsolute: path.join(workspace, "entry.ts"),
      workspaceRoot: workspace,
      dependencies: [{ specifier: "./provider", resolvedPath: "provider.ts", symbols: [], kind: "import", reExportAll: true }],
      existingSymbols: []
    });
  };

  // A provider the analysis pass never parses (one the configuration excludes, say) is parsed here alone, so it is
  // measured here; until a review of 2026-11-20 no case held that measure.
  it("marks the process for a provider nested beyond the nesting bound, and not for one at it", async () => {
    vi.resetModules();
    const mark = await vi.importActual<typeof import("./processMark")>("./processMark");
    const depth = await vi.importActual<typeof import("./typeScriptDepth")>("./typeScriptDepth");
    // An exported table: its statement lies four levels down, each array is one more, and the `1` within one more.
    const table = (levels: number) => `export const table = ${"[".repeat(levels)}1${"]".repeat(levels)};\n`;
    const nesting = (text: string) => depth.typeScriptExtent(ts.createSourceFile("provider.ts", text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)).nesting;
    expect([nesting(table(mark.READING_DEPTH - 5)), nesting(table(mark.READING_DEPTH - 4))]).toEqual([mark.READING_DEPTH, mark.READING_DEPTH + 1]);
    expect((await reExportsOf(table(mark.READING_DEPTH - 5))).reExports.map((entry) => entry.name)).toEqual(["table"]);
    expect(mark.processMarks()).toEqual([]);
    await reExportsOf(table(mark.READING_DEPTH - 4));
    expect(mark.processMarks()).toEqual(["deep"]);
  });

  // Too many open files, a file Windows holds: no property of the provider, so never read as a provider exporting nothing.
  it("throws a failure of the machine's in reading the provider, and reads one of the file's as exporting nothing", async () => {
    vi.resetModules();
    let failure: Error | undefined;
    vi.doMock("../tooling/sourceText", async (importOriginal) => {
      const actual = await importOriginal<typeof import("../tooling/sourceText")>();
      return { ...actual, readSourceText: (file: string) => (failure !== undefined && file.endsWith("provider.ts") ? Promise.reject(failure) : actual.readSourceText(file)) };
    });
    failure = Object.assign(new Error("EMFILE: too many open files, open 'provider.ts'"), { code: "EMFILE", syscall: "open", errno: -24 });
    await expect(reExportsOf("export const a = 1;\n")).rejects.toThrow("EMFILE: too many open files");
    failure = new Error("the provider's bytes could not be read");
    expect((await reExportsOf("export const a = 1;\n")).reExports).toEqual([]);
  });
});
