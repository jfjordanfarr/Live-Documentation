/**
 * What tells two rows of one name apart, reader by reader: the holder each reader hands on, and its parameter list
 * reduced to type names and their shape. Held here together because the rule is one rule (the security review of
 * 2026-12-16, section 4): no reader may hand on source text, so every case below also names what must never appear:
 * a parameter's name, a default, a literal value, an inline member, a namespace or package, a module's path.
 */
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import ts from "typescript";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { PublicSymbolEntry } from "../coreTypes";
import { collectExportedSymbols } from "../symbolExtraction";
import { cAdapter } from "./c";
import { csharpAdapter } from "./csharp";
import { javaAdapter } from "./java";
import { analyzePowerShellSource } from "./powershell";
import { rubyAdapter } from "./ruby";

let workspaceRoot: string;

beforeEach(async () => {
  workspaceRoot = await fs.mkdtemp(path.join(os.tmpdir(), "row-facts-"));
});

afterEach(async () => {
  await fs.rm(workspaceRoot, { recursive: true, force: true });
});

async function write(relative: string, lines: string[]): Promise<string> {
  const absolute = path.join(workspaceRoot, relative);
  await fs.mkdir(path.dirname(absolute), { recursive: true });
  await fs.writeFile(absolute, `${lines.join("\n")}\n`, "utf8");
  return absolute;
}

/** Each row as `line kind name | holder | parameters`, in the reader's order; `-` where the reader hands nothing on. */
function facts(symbols: readonly PublicSymbolEntry[]): string[] {
  return symbols.map((symbol) => `${symbol.location?.line} ${symbol.kind} ${symbol.name} | ${symbol.owner ?? "-"} | ${symbol.reducedParameters ?? "-"}`);
}

/** Everything a reader handed on about holders and parameters, as one text to search for what must not be there. */
function handedOn(symbols: readonly PublicSymbolEntry[]): string {
  return symbols.map((symbol) => `${symbol.owner ?? ""}\n${symbol.reducedParameters ?? ""}`).join("\n");
}

describe("C#", () => {
  it("hands on the types that hold a row and a method's parameter types, never its namespace or a parameter's name", async () => {
    const absolutePath = await write("Orders.cs", [
      "namespace Acme.Billing",
      "{",
      "    public class Order",
      "    {",
      "        public int OrderId { get; set; }",
      "        public Order() { }",
      "        public Order(int id, string label = \"internal-eu-prod\") { }",
      "        public void Add(ref int total, out string[] names, in System.Collections.Generic.List<Acme.Zzleftout.Canary?> items) { names = null; }",
      "        public T Add<T>(T item, params object[] rest) where T : class { return item; }",
      "        public void Add((int count, string name) pair, int[,] grid, global::Acme.Billing.Money price) { }",
      "        public class Line",
      "        {",
      "            public int OrderId { get; set; }",
      "        }",
      "    }",
      "    public class OrderDetail",
      "    {",
      "        public int OrderId { get; set; }",
      "    }",
      "    public class Store { public int Count { get; } }",
      "    public class Store<T>",
      "    {",
      "        public int Count { get; }",
      "        public class Shelf<TKey, TValue> { public int Count { get; } }",
      "    }",
      "}"
    ]);
    const analysis = await csharpAdapter.analyze({ absolutePath, workspaceRoot, fileIndex: new Set(["Orders.cs"]) });
    expect(facts(analysis!.symbols)).toEqual([
      "3 class Order |  | -",
      "5 property OrderId | Order | -",
      "6 constructor Order | Order | ()",
      "7 constructor Order | Order | (int,string)",
      "8 method Add | Order | (ref int,out string[],in List<Canary?>)",
      "9 method Add | Order | <T>(T,object[])",
      "10 method Add | Order | ((int,string),int[,],Money)",
      "11 class Line | Order | -",
      "13 property OrderId | Order.Line | -",
      "16 class OrderDetail |  | -",
      "18 property OrderId | OrderDetail | -",
      "20 class Store |  | -",
      "20 property Count | Store | -",
      // `Store` and `Store<T>` are two types of one name: a member is held by the one it is declared in.
      "21 class Store |  | <T>",
      "23 property Count | Store<T> | -",
      "24 class Shelf | Store<T> | <TKey,TValue>",
      "24 property Count | Store<T>.Shelf<TKey,TValue> | -"
    ]);
    expect(handedOn(analysis!.symbols)).not.toMatch(/Acme|Billing|Zzleftout|Collections|total|names|items|label|internal|count|pair|grid|price|rest/u);
  });
});

describe("Java", () => {
  it("hands on the types that hold a row and each parameter's type, never its package or a parameter's name", async () => {
    await write("com/acme/store/Inventory.java", [
      "package com.acme.store;",
      "",
      "public class Inventory<K> {",
      "    public Inventory() {}",
      "    public <T extends Comparable<T>> void put(int count, final String[] labels, java.util.List<? extends com.acme.zzleftout.Canary> items, T item) {}",
      "    public void put(@Deprecated String... rest) {}",
      "    public void put(java.util.Map.Entry<K, int[]> entry) {}",
      "    public static class Listener {",
      "        public void put() {}",
      "    }",
      "}"
    ]);
    const analysis = await javaAdapter.analyze({ absolutePath: path.join(workspaceRoot, "com/acme/store/Inventory.java"), workspaceRoot });
    expect(facts(analysis!.symbols)).toEqual([
      "3 class Inventory |  | <K>",
      "4 constructor Inventory | Inventory | ()",
      "5 method put | Inventory | <T>(int,String[],List<?>,T)",
      "6 method put | Inventory | (String...)",
      "7 method put | Inventory | (Entry<K,int[]>)",
      "8 class Listener | Inventory | -",
      "9 method put | Inventory.Listener | ()"
    ]);
    expect(handedOn(analysis!.symbols)).not.toMatch(/com|acme|store|zzleftout|Canary|util|Map|count|labels|items|rest|entry|Deprecated|Comparable/u);
  });
});

describe("TypeScript and JavaScript", () => {
  const symbolsOf = (name: string, lines: string[]): PublicSymbolEntry[] => collectExportedSymbols(ts.createSourceFile(name, lines.join("\n"), ts.ScriptTarget.Latest, true));

  it("hands on each parameter's type by name and shape, and nothing of a module path, a literal, an inline member or a default", () => {
    const symbols = symbolsOf("main.ts", [
      "export function load(source: import(\"../zzleftout/CanaryLambda\").DeclaredLambda): void;",
      "export function load(source: string, retries: number): void;",
      "export function load(source: unknown, retries = 3): void {}",
      "export function connect(options: { passwordField: string; region: \"internal-eu-prod\" }, timeoutMs = 30000, ...rest: readonly Models.Record[]): void {}",
      "export function shape<T extends object>(this: Window, pair: [first: string, second?: number], either: (A | B)[], call: (x: number) => void, key: keyof T, flag: true | false | null, where?: typeof import(\"../zzleftout/CanaryLambda\")): void {}",
      "export class Box<T> {}",
      "export interface Plain {}",
      "export type Pair<A, B> = [A, B];"
    ]);
    expect(facts(symbols)).toEqual([
      "1 function load | - | (DeclaredLambda)",
      "2 function load | - | (string,number)",
      "3 function load | - | (unknown,_?)",
      "4 function connect | - | ({},_?,...Record[])",
      "5 function shape | - | <T>([string,number?],(A|B)[],function,_,boolean|null,_?)",
      "6 class Box | - | <T>",
      "7 interface Plain | - | -",
      "8 type Pair | - | <A,B>"
    ]);
    expect(handedOn(symbols)).not.toMatch(/zzleftout|CanaryLambda|import|internal|passwordField|30000|retries|timeoutMs|Models|source|options|first|second|Window|keyof|typeof/u);
  });

  it("tells one JavaScript function from another of its name by how many parameters it takes and nothing more", () => {
    expect(facts(symbolsOf("old.js", ["export function send(target, payload = {}) {}", "export function send() {}"]))).toEqual([
      "1 function send | - | (_,_?)",
      "2 function send | - | ()"
    ]);
  });
});

describe("Ruby", () => {
  it("hands on the classes and modules a declaration stands in", async () => {
    const absolutePath = await write("models.rb", [
      "module Shop",
      "  class Record",
      "    attr_reader :id",
      "    def initialize(id); end",
      "  end",
      "",
      "  class Report",
      "    def initialize(rows); end",
      "  end",
      "end",
      "",
      "def helper; end"
    ]);
    const analysis = await rubyAdapter.analyze({ absolutePath, workspaceRoot });
    expect(facts(analysis!.symbols)).toEqual([
      "1 module Shop |  | -",
      "2 class Record | Shop | -",
      "3 property id | Shop.Record | -",
      "4 method initialize | Shop.Record | -",
      "7 class Report | Shop | -",
      "8 method initialize | Shop.Report | -",
      "12 method helper |  | -"
    ]);
  });

  it("drops enclosing module prefixes from compact `::` class, module and constant declarations", async () => {
    const absolutePath = await write("compact.rb", [
      "class Zzleftout::DeclaredSampi",
      "  def load; end",
      "end",
      "",
      "class ::RootScoped",
      "  def run; end",
      "end",
      "",
      "Zzleftout::Pair = Struct.new(:a)"
    ]);
    const analysis = await rubyAdapter.analyze({ absolutePath, workspaceRoot });
    expect(facts(analysis!.symbols)).toEqual([
      "1 class DeclaredSampi |  | -",
      "2 method load | DeclaredSampi | -",
      "5 class RootScoped |  | -",
      "6 method run | RootScoped | -",
      "9 const Pair |  | -"
    ]);
    expect(analysis!.symbols.map((symbol) => `${symbol.name}\n${symbol.owner ?? ""}`).join("\n")).not.toContain("Zzleftout");
  });
});

describe("C and C++", () => {
  it("hands on a function's parameter types with their shape, never a namespace or a parameter's name", async () => {
    await write("matrix.hpp", [
      "#pragma once",
      "#include <vector>",
      "namespace acme {",
      "class Matrix {",
      " public:",
      "  Matrix(int rows, int cols);",
      "  void scale(double factor);",
      "  void scale(const Matrix& other, int times = 1);",
      "};",
      "void apply(const char* argv[], std::vector<acme::zzleftout::Canary*>&& items, unsigned long n, ...);",
      "void apply(void);",
      "}"
    ]);
    const analysis = await cAdapter.analyze({ absolutePath: path.join(workspaceRoot, "matrix.hpp"), workspaceRoot });
    expect(analysis!.symbols.map((symbol) => `${symbol.location?.line} ${symbol.kind} ${symbol.qualifiedName} | ${symbol.reducedParameters ?? "-"}`)).toEqual([
      "4 class acme.Matrix | -",
      "6 constructor acme.Matrix.Matrix | (int,int)",
      "7 method acme.Matrix.scale | (double)",
      "8 method acme.Matrix.scale | (const Matrix&,int?)",
      "10 function acme.apply | (const char*[],vector<Canary*>&&,unsigned long,...)",
      "11 function acme.apply | ()"
    ]);
    expect(analysis!.symbols.map((symbol) => symbol.reducedParameters ?? "").join("\n")).not.toMatch(/acme|zzleftout|std|rows|cols|factor|other|times|argv|items|= ?1/u);
  });

  it("omits enclosing namespaces from C++ row holders, including out-of-line types and members", async () => {
    await write("holders.cpp", [
      "namespace acme::zzleftout {",
      "class Inside {",
      " public:",
      "  void ping();",
      "};",
      "}",
      "class acme::zzleftout::Outer {",
      " public:",
      "  void pong();",
      "};",
      "void acme::zzleftout::Outer::pong() {}"
    ]);
    const analysis = await cAdapter.analyze({ absolutePath: path.join(workspaceRoot, "holders.cpp"), workspaceRoot });
    expect(facts(analysis!.symbols)).toEqual([
      "2 class Inside |  | -",
      "4 method ping | Inside | ()",
      "7 class Outer |  | -",
      "9 method pong | Outer | ()",
      "11 method pong | Outer | ()"
    ]);
    expect(analysis!.symbols.map((symbol) => `${symbol.name}\n${symbol.owner ?? ""}`).join("\n")).not.toMatch(/acme|zzleftout/u);
  });
});

describe("PowerShell", () => {
  it("hands on the functions a function is declared inside, and nothing for a script block, which has no name", async () => {
    const analysis = await analyzePowerShellSource({
      content: [
        "function Invoke-A {",
        "    function Get-Thing { 1 }",
        "    Get-Thing",
        "}",
        "function Invoke-B {",
        "    function Get-Thing { 2 }",
        "    Get-Thing",
        "}",
        "function Get-Thing { 3 }",
        "& {",
        "    function Stub { 4 }",
        "}"
      ].join("\n"),
      absolutePath: path.join(workspaceRoot, "tools.ps1"),
      workspaceRoot,
      fileIndex: new Set(["tools.ps1"])
    });
    expect(facts(analysis.symbols)).toEqual([
      "1 function Invoke-A |  | -",
      "2 function Get-Thing | Invoke-A | -",
      "5 function Invoke-B |  | -",
      "6 function Get-Thing | Invoke-B | -",
      "9 function Get-Thing |  | -",
      "11 function Stub |  | -"
    ]);
  });
});
