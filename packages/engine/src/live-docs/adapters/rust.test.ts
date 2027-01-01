import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { rustAdapter } from "./rust";

describe("rustAdapter", () => {
  let workspaceRoot: string;

  beforeEach(async () => {
    workspaceRoot = await fs.mkdtemp(path.join(os.tmpdir(), "rust-adapter-"));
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
    const result = await rustAdapter.analyze({ absolutePath: path.join(workspaceRoot, relative), workspaceRoot });
    return result!;
  }

  function edges(dependencies: Array<{ resolvedPath?: string; specifier: string; symbols: string[] }>): Array<[string, string[]]> {
    return dependencies.map((dependency) => [dependency.resolvedPath ?? dependency.specifier, dependency.symbols]);
  }

  const CARGO = '[package]\nname = "stockroom"\nversion = "0.1.0"\nedition = "2021"\n';
  const PROGRAMS = path.resolve(__dirname, "../../../../..", "tests", "integration", "programs", "rust");

  it("publishes public items, impl and trait methods, public fields and variants, with their rustdoc", async () => {
    await write({
      "Cargo.toml": CARGO,
      "src/lib.rs": [
        "/// The limit.",
        "pub const LIMIT: usize = 3;",
        "static HIDDEN: u8 = 1;",
        "",
        "/// An item.",
        "///",
        "/// With a SKU.",
        "#[derive(Debug)]",
        "pub struct Item {",
        "    pub sku: String,",
        "    note: String,",
        "}",
        "",
        "impl Item {",
        "    /// Makes one.",
        "    pub fn new() -> Self { Item { sku: String::new(), note: String::new() } }",
        "    fn tidy(&self) {}",
        "}",
        "",
        "pub trait Countable {",
        "    /// The amount.",
        "    fn amount(&self) -> f64;",
        "}",
        "",
        "impl Countable for Item {",
        "    fn amount(&self) -> f64 { 1.0 }",
        "}",
        "",
        "pub enum Unit { Each, Kilogram }",
        "",
        "fn helper() {}",
        ""
      ].join("\n")
    });

    const { symbols } = await analyze("src/lib.rs");
    expect(symbols.map((symbol) => [symbol.name, symbol.kind, symbol.qualifiedName])).toEqual([
      ["LIMIT", "constant", undefined],
      ["Item", "struct", undefined],
      ["sku", "field", "Item.sku"],
      ["new", "method", "Item.new"],
      ["Countable", "trait", undefined],
      ["amount", "method", "Countable.amount"],
      ["amount", "method", "Item.amount"],
      ["Unit", "enum", undefined],
      ["Each", "variant", "Unit.Each"],
      ["Kilogram", "variant", "Unit.Kilogram"]
    ]);
    expect(symbols[1].documentation?.summary).toBe("An item.");
    expect(symbols[1].documentation?.remarks).toBe("With a SKU.");
    expect(symbols[1].typeReferences).toEqual([{ name: "Countable", role: "implements" }]);
    expect(symbols[3].documentation?.summary).toBe("Makes one.");
  });

  it("follows mod declarations to their files in both layouts, and paths through the module tree", async () => {
    await write({
      "Cargo.toml": CARGO,
      "src/lib.rs":           "pub mod stock;\npub mod store;\n\npub use stock::Item;\n",
      "src/stock.rs":         "mod item;\n\npub use item::Item;\n",
      "src/stock/item.rs":    "pub struct Item;\n",
      "src/store/mod.rs":     "pub mod memory;\n\nuse crate::stock::Item;\n\npub trait Inventory { fn put(&mut self, item: Item); }\n",
      "src/store/memory.rs":  "use super::Inventory;\nuse crate::stock::Item;\n\npub struct Memory;\n\nimpl Inventory for Memory { fn put(&mut self, _item: Item) {} }\n"
    });

    expect(edges((await analyze("src/lib.rs")).dependencies)).toEqual([
      ["src/stock.rs", []],
      ["src/stock/item.rs", ["Item"]],
      ["src/store/mod.rs", []]
    ]);
    expect(edges((await analyze("src/stock.rs")).dependencies)).toEqual([["src/stock/item.rs", ["Item"]]]);
    expect(edges((await analyze("src/store/memory.rs")).dependencies)).toEqual([
      ["src/lib.rs", []],
      ["src/stock.rs", []],
      ["src/stock/item.rs", ["Item"]],
      ["src/store/mod.rs", ["Inventory"]]
    ]);
  });

  it("begins a use at the crate's root in the edition of 2015, which a package without an edition is written for", async () => {
    const files = {
      "src/lib.rs":  "mod dir;\nmod walk;\npub struct Error;\n",
      "src/dir.rs":  "pub struct Ignore;\n",
      "src/walk.rs": "use dir::Ignore;\nuse Error;\n\npub fn walk(_: Ignore) -> Result<(), Error> { Ok(()) }\n"
    };
    await write({ "Cargo.toml": '[package]\nname = "ignore"\nversion = "0.1.0"\n', ...files });
    expect(edges((await analyze("src/walk.rs")).dependencies)).toEqual([["src/dir.rs", ["Ignore"]], ["src/lib.rs", ["Error"]]]);
  });

  it("takes a use of a later edition from where it stands, so that a name of the root alone is another crate's", async () => {
    await write({
      "Cargo.toml": '[workspace]\nmembers = ["ignore"]\n\n[workspace.package]\nedition = "2024"\n',
      "ignore/Cargo.toml": '[package]\nname = "ignore"\nversion = "0.1.0"\nedition.workspace = true\n',
      "ignore/src/lib.rs":  "mod regex;\nmod walk;\n",
      "ignore/src/regex.rs":  "pub struct Regex;\n",
      "ignore/src/walk.rs": "use regex::Regex;\n\npub fn walk(_: Regex) {}\n"
    });
    expect(edges((await analyze("ignore/src/walk.rs")).dependencies)).toEqual([["regex", ["Regex"]]]);
  });

  it("begins at the files a manifest names as its programs and tests, wherever they lie, and leaves them the modules they declare", async () => {
    await write({
      "Cargo.toml": '[package]\nname = "rg"\nversion = "0.1.0"\nedition = "2021"\nautotests = false\n\n[[bin]]\npath = "crates/core/main.rs"\nname = "rg"\n\n[[test]]\nname = "integration"\npath = "tests/tests.rs"\n',
      "crates/core/app.rs":  "use crate::flags::Args;\n\npub fn run(_: Args) {}\n",
      "crates/core/flags/mod.rs": "pub struct Args;\n",
      "crates/core/main.rs": "mod app;\nmod flags;\n\nfn main() { app::run(flags::Args); }\n",
      "tests/binary.rs": "use crate::util::Dir;\n\n#[test]\nfn works() { let _ = Dir; }\n",
      "tests/tests.rs": "mod binary;\nmod util;\n",
      "tests/util.rs": "pub struct Dir;\n"
    });
    expect(edges((await analyze("crates/core/app.rs")).dependencies)).toEqual([["crates/core/flags/mod.rs", ["Args"]], ["crates/core/main.rs", []]]);
    expect(edges((await analyze("crates/core/main.rs")).dependencies)).toEqual([["crates/core/app.rs", ["run"]], ["crates/core/flags/mod.rs", ["Args"]]]);
    expect(edges((await analyze("tests/binary.rs")).dependencies)).toEqual([["tests/tests.rs", []], ["tests/util.rs", ["Dir"]]]);
  });

  it("resolves the library crate by its package name from the binary and from an integration test", async () => {
    await write({
      "Cargo.toml": '[package]\nname = "stock-room"\nversion = "0.1.0"\n',
      "src/lib.rs":     "pub mod report;\n\npub use report::write;\n",
      "src/report.rs":  "pub fn write() -> Vec<String> { Vec::new() }\npub fn count(lines: &[String]) -> usize { lines.len() }\n",
      "src/main.rs":    "use stock_room::report::count;\nuse stock_room::write;\n\nfn main() { let _ = count(&write()); }\n",
      "tests/api.rs":   "#[test]\nfn works() { assert_eq!(stock_room::report::count(&[]), 0); }\n"
    });

    expect(edges((await analyze("src/main.rs")).dependencies)).toEqual([
      ["src/lib.rs", []],
      ["src/report.rs", ["count", "write"]]
    ]);
    expect(edges((await analyze("tests/api.rs")).dependencies)).toEqual([
      ["src/lib.rs", []],
      ["src/report.rs", ["count"]]
    ]);
  });

  it("follows an extern crate under the name it is given, as the library that joins ripgrep's crates is written", async () => {
    const cargo = (name: string, edition = "2021"): string => `[package]\nname = "${name}"\nversion = "0.1.0"\nedition = "${edition}"\n`;
    await write({
      "grep/Cargo.toml": cargo("grep"),
      "grep/src/lib.rs": "pub extern crate grep_matcher as matcher;\npub extern crate regex as re;\n#[macro_use]\nextern crate log;\nextern crate alloc;\nextern crate self as grep;\npub struct Regex;\n",
      "matcher/Cargo.toml": cargo("grep-matcher"),
      "matcher/src/lib.rs": "pub trait Matcher {}\npub struct Match;\n",
      "core/Cargo.toml": cargo("rg"),
      "core/src/main.rs": "extern crate grep_matcher as matching;\nmod search;\nmod paint;\nfn main() {}\n",
      "core/src/search.rs": "use grep::matcher::Matcher;\nuse grep::re::Regex;\npub fn search<M: Matcher>(m: M) {}\n",
      "core/src/paint.rs": "pub fn paint(m: matching::Match) {}\n",
      "old/Cargo.toml": cargo("old", "2015"),
      "old/src/lib.rs": "extern crate grep_matcher;\nmod inner;\n",
      "old/src/inner.rs": "use grep_matcher::Match;\npub fn one() -> Match { Match }\n"
    });
    // The facade uses each crate it names; the standard library and the crate itself are no dependencies.
    expect(edges((await analyze("grep/src/lib.rs")).dependencies)).toEqual([["matcher/src/lib.rs", []], ["log", []], ["regex", []]]);
    // A path through the facade ends on the item in the crate behind it. What a crate outside the workspace holds is
    // never taken for an item of the same name in the facade.
    expect(edges((await analyze("core/src/search.rs")).dependencies)).toEqual([["grep/src/lib.rs", []], ["matcher/src/lib.rs", ["Matcher"]]]);
    // The name the root gives a crate holds in every module of it.
    expect(edges((await analyze("core/src/paint.rs")).dependencies)).toEqual([["matcher/src/lib.rs", ["Match"]]]);
    expect(edges((await analyze("old/src/lib.rs")).dependencies)).toEqual([["matcher/src/lib.rs", []], ["old/src/inner.rs", []]]);
    expect(edges((await analyze("old/src/inner.rs")).dependencies)).toEqual([["matcher/src/lib.rs", ["Match"]]]);
  });

  it("names an outside crate at each file that uses it, where the root of an older crate declares it for all of them", async () => {
    await write({
      "old/Cargo.toml": '[package]\nname = "old"\nversion = "0.1.0"\n[dependencies]\nserde = "1"\nregex = "1"\n',
      "old/src/lib.rs": "extern crate serde;\nextern crate regex as re;\nmod inner;\nmod plain;\nuse re::Regex;\npub fn a(r: Regex) {}\n",
      "old/src/inner.rs": "use serde::Serialize;\nuse re::{Regex, Captures};\npub fn b() { Regex::new(\"\"); }\n",
      "old/src/plain.rs": "pub fn c() { ::re::escape(\"\"); }\n"
    });
    expect(edges((await analyze("old/src/lib.rs")).dependencies)).toEqual([["old/src/inner.rs", []], ["old/src/plain.rs", []], ["regex", ["Regex"]], ["serde", []]]);
    expect(edges((await analyze("old/src/inner.rs")).dependencies)).toEqual([["regex", ["Captures", "Regex"]], ["serde", ["Serialize"]]]);
    expect(edges((await analyze("old/src/plain.rs")).dependencies)).toEqual([["regex", []]]);
  });

  it("finds the crate at the head of a use that gives the item the crate's own name", async () => {
    await write({
      "find/Cargo.toml": '[package]\nname = "find"\nversion = "0.1.0"\nedition = "2021"\n',
      "find/src/lib.rs": "pub fn find() {}\npub fn rfind() {}\n",
      "app/Cargo.toml": '[package]\nname = "app"\nversion = "0.1.0"\nedition = "2021"\n',
      "app/src/main.rs": "mod other;\nuse find::find;\nuse memchr::memchr;\nfn main() { find(); find::rfind(); memchr(1, b\"\"); }\n",
      "app/src/other.rs": "use other_crate::other_crate as other;\nuse loops::loops;\nuse loops::loops as again;\n"
    });
    expect(edges((await analyze("app/src/main.rs")).dependencies)).toEqual([["app/src/other.rs", []], ["find/src/lib.rs", ["find"]], ["memchr", ["memchr"]]]);
    expect(edges((await analyze("app/src/other.rs")).dependencies)).toEqual([["loops", ["loops"]], ["other_crate", ["other_crate"]]]);
  });

  it("links the names a glob import brings in only when the file uses them", async () => {
    await write({
      "Cargo.toml": CARGO,
      "src/lib.rs":    "pub mod stock;\npub mod report;\n",
      "src/stock.rs":  "pub struct Item;\npub struct Quantity;\npub fn unused() {}\n",
      "src/report.rs": "use crate::stock::*;\n\npub fn write(item: Item) -> Quantity { let _ = item; Quantity }\n"
    });

    expect(edges((await analyze("src/report.rs")).dependencies)).toEqual([
      ["src/lib.rs", []],
      ["src/stock.rs", ["Item", "Quantity"]]
    ]);
  });

  it("reads paths inside macro invocations, and nothing inside strings and comments", async () => {
    await write({
      "Cargo.toml": CARGO,
      "src/lib.rs":    "pub mod stock;\npub mod quiet;\npub mod noisy;\n",
      "src/stock.rs":  "pub fn total() -> f64 { 1.0 }\n",
      "src/quiet.rs":  "// stock::total is mentioned here\npub const TEXT: &str = \"crate::stock::total()\";\n",
      "src/noisy.rs":  "pub fn show() { println!(\"{}\", crate::stock::total()); }\n"
    });

    expect((await analyze("src/quiet.rs")).dependencies).toEqual([]);
    expect(edges((await analyze("src/noisy.rs")).dependencies)).toEqual([
      ["src/lib.rs", []],
      ["src/stock.rs", ["total"]]
    ]);
  });

  it("records field, parameter, return and bound types, and trait implementations, by simple name", async () => {
    await write({
      "Cargo.toml": CARGO,
      "src/lib.rs": [
        "pub mod stock { pub struct Item; pub struct Quantity; pub trait Countable {} }",
        "use stock::{Countable, Item, Quantity};",
        "",
        "pub struct Line { pub item: Item, pub on_hand: Quantity }",
        "pub fn total<T: Countable>(values: &[T], unit: Quantity) -> Line { unimplemented!() }",
        "impl std::fmt::Display for Line { fn fmt(&self, f: &mut std::fmt::Formatter) -> std::fmt::Result { Ok(()) } }",
        "impl Countable for Line {}",
        ""
      ].join("\n")
    });

    const { symbols } = await analyze("src/lib.rs");
    const named = Object.fromEntries(symbols.map((symbol) => [symbol.qualifiedName ?? symbol.name, symbol.typeReferences]));
    expect(named["Line"]).toEqual([{ name: "Countable", role: "implements" }]);
    expect(named["Line.item"]).toEqual([{ name: "Item", role: "property" }]);
    expect(named["total"]).toEqual([
      { name: "Countable", role: "generic-constraint" },
      { name: "Quantity", role: "parameter", parameterName: "unit" },
      { name: "Line", role: "return" }
    ]);
  });

  it("lists other crates by name with the names imported, and leaves the standard library out", async () => {
    await write({
      "Cargo.toml": CARGO,
      "src/lib.rs": "use std::collections::HashMap;\nuse regex::Regex;\nuse serde::{Deserialize, Serialize};\n\npub fn run() { let _ = HashMap::<u8, u8>::new(); }\n"
    });

    expect((await analyze("src/lib.rs")).dependencies).toEqual([
      { specifier: "regex", symbols: ["Regex"], kind: "import" },
      { specifier: "serde", symbols: ["Deserialize", "Serialize"], kind: "import" }
    ]);
  });

  it("reports main as the program entry of src/main.rs and the binaries under src/bin, public or not, and not of the library or a module file", async () => {
    await write({
      "Cargo.toml": CARGO,
      "src/main.rs":           "mod cli;\n\nfn main() { cli::run(); }\n",
      "src/cli.rs":            "pub fn run() {}\n\nfn main() {}\n",
      "src/lib.rs":            "pub fn main() {}\n",
      "src/bin/tool.rs":       "pub fn main() {}\n",
      "src/bin/serve/main.rs": "fn main() {}\n"
    });

    for (const file of ["src/main.rs", "src/bin/tool.rs", "src/bin/serve/main.rs"]) {
      expect((await analyze(file)).program).toMatchObject({ symbol: "main" });
    }
    for (const file of ["src/lib.rs", "src/cli.rs"]) {
      expect(await analyze(file)).not.toHaveProperty("program");
    }

    const rosetta   = path.join(PROGRAMS, "rosetta");
    const main      = await rustAdapter.analyze({ absolutePath: path.join(rosetta, "src", "main.rs"), workspaceRoot: rosetta });
    const processor = await rustAdapter.analyze({ absolutePath: path.join(rosetta, "src", "processor.rs"), workspaceRoot: rosetta });
    expect(main?.program).toEqual({ symbol: "main", line: 28 });
    expect(processor).not.toBeNull();
    expect(processor).not.toHaveProperty("program");
  });

  it("reports main as the program entry of an example, single-file or in its own directory, and not of an example without one, a module of an example, a bench or a test", async () => {
    await write({
      "Cargo.toml": CARGO,
      "src/lib.rs":            "pub fn run() {}\n",
      "examples/demo.rs":      "use stockroom::run;\n\nfn main() { run(); }\n",
      "examples/tool/main.rs": "mod args;\n\nfn main() { args::parse(); }\n",
      "examples/tool/args.rs": "pub fn parse() {}\n\npub fn main() {}\n",
      "examples/helper.rs":    "pub fn assist() {}\n",
      "benches/x.rs":          "fn main() {}\n",
      "tests/it.rs":           "fn main() {}\n"
    });

    expect((await analyze("examples/demo.rs")).program).toEqual({ symbol: "main", line: 3 });
    expect((await analyze("examples/tool/main.rs")).program).toEqual({ symbol: "main", line: 3 });
    expect(edges((await analyze("examples/tool/main.rs")).dependencies)).toEqual([["examples/tool/args.rs", ["parse"]]]);
    for (const file of ["examples/helper.rs", "examples/tool/args.rs", "benches/x.rs", "tests/it.rs"]) {
      expect(await analyze(file), file).not.toHaveProperty("program");
    }
  });

  it("leaves program absent for a main inside a mod block or an impl, and for a binary root without one", async () => {
    await write({
      "Cargo.toml": CARGO,
      "src/main.rs": "mod inner { pub fn main() {} }\n\nstruct App;\n\nimpl App { fn main(&self) {} }\n\npub fn run() { inner::main(); }\n"
    });

    expect(await analyze("src/main.rs")).not.toHaveProperty("program");
  });

  it("treats a main.rs outside any package as a binary root, as the module tree does", async () => {
    await write({
      "app/src/main.rs": "fn main() {}\n",
      "app/src/lib.rs":  "pub fn main() {}\n",
      "tool/main.rs":    "fn main() {}\n"
    });

    expect((await analyze("app/src/main.rs")).program).toMatchObject({ symbol: "main" });
    expect((await analyze("tool/main.rs")).program).toMatchObject({ symbol: "main" });
    expect(await analyze("app/src/lib.rs")).not.toHaveProperty("program");
  });
});
