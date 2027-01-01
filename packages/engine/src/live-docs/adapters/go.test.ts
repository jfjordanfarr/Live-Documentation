import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { goAdapter } from "./go";

describe("goAdapter", () => {
  let workspaceRoot: string;

  beforeEach(async () => {
    workspaceRoot = await fs.mkdtemp(path.join(os.tmpdir(), "go-adapter-"));
  });

  afterEach(async () => {
    await fs.rm(workspaceRoot, { recursive: true, force: true });
  });

  async function write(files: Record<string, string>): Promise<void> {
    for (const [relative, content] of Object.entries(files)) {
      const absolute = path.join(workspaceRoot, relative);
      await fs.mkdir(path.dirname(absolute), { recursive: true });
      await fs.writeFile(absolute, content, "utf8");
    }
  }

  async function analyze(relative: string) {
    const result = await goAdapter.analyze({ absolutePath: path.join(workspaceRoot, relative), workspaceRoot });
    return result!;
  }

  function edges(dependencies: Array<{ resolvedPath?: string; specifier: string; symbols: string[] }>): Array<[string, string[]]> {
    return dependencies.map((dependency) => [dependency.resolvedPath ?? dependency.specifier, dependency.symbols]);
  }

  const GO_MOD = "module example.com/depot\n\ngo 1.21\n";
  const PROGRAMS = path.resolve(__dirname, "../../../../..", "tests", "integration", "programs", "go");

  it("publishes package-level declarations, exported methods and fields, and interface methods, with their doc comments", async () => {
    await write({
      "go.mod": GO_MOD,
      "stock/stock.go": [
        "package stock",
        "",
        "// Limit is the most we keep.",
        "const Limit = 3",
        "",
        "var hidden = 1",
        "",
        "// Item is something kept.",
        "//",
        "// It has a SKU.",
        "type Item struct {",
        "\tSKU  string",
        "\tnote string",
        "}",
        "",
        "// Describe renders the item.",
        "func (i Item) Describe() string { return i.SKU }",
        "",
        "func (i Item) internal() {}",
        "",
        "// Store keeps items.",
        "type Store interface {",
        "\t// Put adds an item.",
        "\tPut(item Item) error",
        "}",
        "",
        "func helper() {}",
        ""
      ].join("\n")
    });

    const { symbols } = await analyze("stock/stock.go");
    expect(symbols.map((symbol) => [symbol.name, symbol.kind, symbol.qualifiedName])).toEqual([
      ["Limit", "constant", undefined],
      ["hidden", "variable", undefined],
      ["Item", "struct", undefined],
      ["SKU", "field", "Item.SKU"],
      ["Describe", "method", "Item.Describe"],
      ["Store", "interface", undefined],
      ["Put", "method", "Store.Put"],
      ["helper", "function", undefined]
    ]);
    expect(symbols[2].documentation).toEqual({ source: "godoc", summary: "Item is something kept.", remarks: "It has a SKU." });
    expect(symbols[6].documentation?.summary).toBe("Put adds an item.");
    expect(symbols[6].typeReferences).toEqual([{ name: "Item", role: "parameter", parameterName: "item", binding: { kind: "local" } }]);
  });

  it("links a sibling file of the same package by the names it uses, unless a local shadows them", async () => {
    await write({
      "go.mod": GO_MOD,
      "report/format.go": "package report\n\nfunc format(line string) string { return line }\n\ntype Line struct{}\n",
      "report/report.go": "package report\n\nfunc Write(lines []string) []string {\n\tout := []string{}\n\tfor _, line := range lines {\n\t\tout = append(out, format(line))\n\t}\n\tvar l Line\n\t_ = l\n\treturn out\n}\n",
      "report/count.go":  "package report\n\nfunc Count(lines []string) int {\n\tformat := 0\n\tfor range lines {\n\t\tformat++\n\t}\n\treturn format\n}\n"
    });

    expect(edges((await analyze("report/report.go")).dependencies)).toEqual([["report/format.go", ["Line", "format"]]]);
    expect((await analyze("report/count.go")).dependencies).toEqual([]);
  });

  it("resolves pkg.Name through the module path to the file that declares it, by the package's own name or an alias", async () => {
    await write({
      "go.mod": GO_MOD,
      "stock/item.go":         "package stock\n\ntype Item struct{}\n",
      "stock/quantity.go":     "package stock\n\ntype Quantity struct{}\n\nfunc New() Quantity { return Quantity{} }\n",
      "store/memory/memory.go": "// Package memstore lives in a directory named memory.\npackage memstore\n\nfunc Open() {}\n",
      "cmd/main.go": [
        "package main",
        "",
        "import (",
        "\t\"fmt\"",
        "\t\"example.com/depot/stock\"",
        "\tms \"example.com/depot/store/memory\"",
        ")",
        "",
        "func main() {",
        "\tvar item stock.Item",
        "\tq := stock.New()",
        "\tms.Open()",
        "\tfmt.Println(item, q)",
        "}",
        ""
      ].join("\n")
    });

    expect(edges((await analyze("cmd/main.go")).dependencies)).toEqual([
      ["stock/item.go", ["Item"]],
      ["stock/quantity.go", ["New"]],
      ["store/memory/memory.go", ["Open"]]
    ]);
  });

  it("follows an import into another module of the workspace that its go.mod requires, where a replace says or under the path that module gives itself", async () => {
    await write({
      "go.mod": "module example.com/depot\n",
      "wire/wire.go": "package wire\n\ntype Frame struct{}\n",
      "samples/bridge/go.mod": "module example.com/depot/samples/bridge\n\nrequire (\n\texample.com/depot v0.0.0\n\texample.com/ledger v1.2.0\n\texample.com/twice v1.0.0\n\texample.com/gone v1.0.0\n)\n\nreplace example.com/depot => ../..\nreplace example.com/gone => ../../../gone\n",
      "samples/bridge/main.go": [
        "package main", "", "import (", "\t\"example.com/depot/samples/bridge/inner\"", "\t\"example.com/depot/wire\"", "\t\"example.com/gone\"", "\t\"example.com/ledger/book\"", "\t\"example.com/twice\"", "\t\"example.com/unasked\"", ")", "",
        "func main() { _ = wire.Frame{}; _ = inner.One; _ = book.Entry{}; gone.Go(); twice.Do(); unasked.Do() }", ""
      ].join("\n"),
      "samples/bridge/inner/inner.go": "package inner\n\nconst One = 1\n",
      "ledger/go.mod": "module example.com/ledger\n",
      "ledger/book/book.go": "package book\n\ntype Entry struct{}\n",
      "a/go.mod": "module example.com/twice\n", "a/a.go": "package twice\n\nfunc Do() {}\n",
      "b/go.mod": "module example.com/twice\n", "b/b.go": "package twice\n\nfunc Do() {}\n",
      "unasked/go.mod": "module example.com/unasked\n", "unasked/unasked.go": "package unasked\n\nfunc Do() {}\n"
    });
    const files = (await fs.readdir(workspaceRoot, { recursive: true, withFileTypes: true })).filter((entry) => entry.isFile())
      .map((entry) => path.relative(workspaceRoot, path.join(entry.parentPath, entry.name)).split(path.sep).join("/"));
    const result = await goAdapter.analyze({ absolutePath: path.join(workspaceRoot, "samples/bridge/main.go"), workspaceRoot, fileIndex: new Set(files) });
    expect(edges(result!.dependencies)).toEqual([
      ["ledger/book/book.go", ["Entry"]],
      ["samples/bridge/inner/inner.go", ["One"]],
      ["wire/wire.go", ["Frame"]],
      // A folder outside the workspace, a module two go.mod files claim, and one the go.mod does not require stay names.
      ["example.com/gone", []],
      ["example.com/twice", []],
      ["example.com/unasked", []]
    ]);
  });

  it("brings a dot import's exported names into scope and depends on a blank import's whole package", async () => {
    await write({
      "go.mod": GO_MOD,
      "stock/item.go":     "package stock\n\ntype Item struct{}\n\nfunc unexported() {}\n",
      "audit/audit.go":    "package audit\n\nfunc init() {}\n",
      "audit/log.go":      "package audit\n\nfunc Log() {}\n",
      "report/report_test.go": [
        "package report_test",
        "",
        "import (",
        "\t_ \"example.com/depot/audit\"",
        "\t. \"example.com/depot/stock\"",
        ")",
        "",
        "func use() { _ = Item{} }",
        ""
      ].join("\n")
    });

    expect(edges((await analyze("report/report_test.go")).dependencies)).toEqual([
      ["audit/audit.go", []],
      ["audit/log.go", []],
      ["stock/item.go", ["Item"]]
    ]);
  });

  it("lets a test file see other test files of its package, and keeps test files out of what other packages import", async () => {
    await write({
      "go.mod": GO_MOD,
      "stock/item.go":        "package stock\n\ntype Item struct{}\n",
      "stock/helpers_test.go": "package stock\n\nfunc fixture() Item { return Item{} }\n",
      "stock/item_test.go":   "package stock\n\nfunc TestItem() { _ = fixture() }\n",
      "app/app.go":           "package app\n\nimport \"example.com/depot/stock\"\n\nvar _ = stock.Item{}\nvar _ = stock.fixture\n"
    });

    expect(edges((await analyze("stock/item_test.go")).dependencies)).toEqual([["stock/helpers_test.go", ["fixture"]]]);
    expect(edges((await analyze("app/app.go")).dependencies)).toEqual([["stock/item.go", ["Item"]]]);
  });

  it("records field, embedded, parameter, result and constraint types", async () => {
    await write({
      "go.mod": GO_MOD,
      "stock/stock.go": [
        "package stock",
        "",
        "type Number interface{ ~int | ~float64 }",
        "type Base struct{}",
        "type Unit int",
        "",
        "type Item struct {",
        "\tBase",
        "\tUnit Unit",
        "}",
        "",
        "func Total[T Number](values []T, unit Unit) (Item, error) { return Item{}, nil }",
        ""
      ].join("\n")
    });

    const { symbols } = await analyze("stock/stock.go");
    const named = Object.fromEntries(symbols.map((symbol) => [symbol.qualifiedName ?? symbol.name, symbol.typeReferences]));
    const binding = { kind: "local" };
    expect(named["Item"]).toEqual([{ name: "Base", role: "extends", binding }]);
    expect(named["Item.Unit"]).toEqual([{ name: "Unit", role: "property", binding }]);
    expect(named["Total"]).toEqual([
      { name: "Number", role: "generic-constraint", binding },
      { name: "Unit", role: "parameter", parameterName: "unit", binding },
      { name: "Item", role: "return", binding }
    ]);
  });

  it("binds each type to the package it is written with, never to a namesake", async () => {
    await write({
      "go.mod": GO_MOD,
      "clock/time.go": "package clock\n\ntype Time int\n",
      "stock/unit.go": "package stock\n\ntype Unit int\n",
      "stock/time.go": [
        "package stock",
        "",
        "import (",
        "\t\"time\"",
        "\t\"example.com/depot/clock\"",
        ")",
        "",
        "type Time struct{ time.Time }",
        "",
        "func (t Time) When(own Time, foreign time.Time, theirs clock.Time, unit Unit, absent Missing) {}",
        ""
      ].join("\n")
    });

    const { symbols } = await analyze("stock/time.go");
    const named = Object.fromEntries(symbols.map((symbol) => [symbol.qualifiedName ?? symbol.name, (symbol.typeReferences ?? []).map((reference) => [reference.parameterName, reference.binding])]));
    expect(named["Time"]).toEqual([[undefined, { kind: "global" }]]);
    expect(named["Time.When"]).toEqual([
      ["own", { kind: "local" }],
      ["foreign", { kind: "global" }],
      ["theirs", { kind: "import", specifier: "clock/time.go", exportedName: "Time" }],
      ["unit", { kind: "import", specifier: "stock/unit.go", exportedName: "Unit" }],
      ["absent", { kind: "global" }]
    ]);
  });

  it("lists third-party imports as external and leaves the standard library out", async () => {
    await write({
      "go.mod": GO_MOD,
      "app/app.go": "package app\n\nimport (\n\t\"fmt\"\n\t\"net/http\"\n\t\"github.com/example/lib\"\n)\n\nvar _ = fmt.Sprint\nvar _ = http.Get\nvar _ = lib.Thing\n"
    });

    expect((await analyze("app/app.go")).dependencies).toEqual([{ specifier: "github.com/example/lib", symbols: [], kind: "import" }]);
  });

  it("ignores names inside strings and comments", async () => {
    await write({
      "go.mod": GO_MOD,
      "report/other.go": "package report\n\nfunc Other() {}\n",
      "report/quiet.go": "package report\n\n// Other is mentioned here.\nvar text = \"Other()\"\n"
    });

    expect((await analyze("report/quiet.go")).dependencies).toEqual([]);
  });

  it("reports main as the program entry of a top-level func main in package main", async () => {
    await write({
      "go.mod": GO_MOD,
      "cmd/depot/main.go": "package main\n\nfunc main() {}\n"
    });

    expect((await analyze("cmd/depot/main.go")).program).toEqual({ symbol: "main", line: 3 });
    for (const [sample, file, line] of [["rosetta", "src/main/main.go", 32], ["depot", "cmd/depot/main.go", undefined]] as const) {
      const root   = path.join(PROGRAMS, sample);
      const result = await goAdapter.analyze({ absolutePath: path.join(root, file), workspaceRoot: root });
      expect(result?.program).toMatchObject({ symbol: "main" });
      if (line) expect(result?.program?.line).toBe(line);
    }
  });

  it("leaves program absent for a func main outside package main, a package main without one, and a method named main", async () => {
    await write({
      "go.mod": GO_MOD,
      "tool/tool.go":     "package tool\n\nfunc main() {}\n",
      "cmd/serve/app.go": "package main\n\ntype App struct{}\n\nfunc (a App) main() {}\n\nfunc run() {}\n"
    });
    const rosetta = path.join(PROGRAMS, "rosetta");

    expect(await analyze("tool/tool.go")).not.toHaveProperty("program");
    expect(await analyze("cmd/serve/app.go")).not.toHaveProperty("program");
    const test = await goAdapter.analyze({ absolutePath: path.join(rosetta, "src", "main", "pipeline_test.go"), workspaceRoot: rosetta });
    expect(test).not.toBeNull();
    expect(test).not.toHaveProperty("program");
  });
});
