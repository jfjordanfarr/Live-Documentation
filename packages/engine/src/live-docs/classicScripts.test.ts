import ts from "typescript";
import { describe, expect, it } from "vitest";

import { isClassicScript, scriptGlobals } from "./classicScripts";

const parse = (text: string): ts.SourceFile => ts.createSourceFile("/site/x.js", text, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
const classic = (text: string, extension = ".js"): boolean => isClassicScript(parse(text), extension);

describe("isClassicScript", () => {
  it("reads a plain script as classic, and only a .js file", () => {
    expect(classic("function go() {}\nvar a = 1;")).toBe(true);
    expect(classic("function go() {}", ".mjs")).toBe(false);
    expect(classic("function go() {}", ".ts")).toBe(false);
  });

  it("reads an ES module as no classic script: import, export, import.meta", () => {
    expect(classic("import x from './x.js';")).toBe(false);
    expect(classic("export function go() {}")).toBe(false);
    expect(classic("var here = import.meta.url;")).toBe(false);
  });

  // The independent review of 2026-12-04, its case c04: only a module may await outside a function.
  it("reads an await outside every function as a module's, and one inside a function as a script's", () => {
    expect(classic("const config = await (await fetch('/c.json')).json();")).toBe(false);
    expect(classic("for await (const part of parts) {}")).toBe(false);
    expect(classic("async function load() { return await fetch('/c.json'); }")).toBe(true);
    expect(classic("var load = async () => { await fetch('/c.json'); };")).toBe(true);
  });

  // The review's case c17: `module["exports"]` and `Object.assign(module.exports, …)` are CommonJS too.
  it("reads CommonJS as no classic script, whatever form names its exports", () => {
    expect(classic("var fs = require('fs');")).toBe(false);
    expect(classic("function slugify() {}\nmodule.exports = slugify;")).toBe(false);
    expect(classic("function slugify() {}\nmodule['exports'] = slugify;")).toBe(false);
    expect(classic("function pad() {}\nObject.assign(module.exports, { pad: pad });")).toBe(false);
    expect(classic("exports.pad = function () {};")).toBe(false);
    expect(classic("exports['pad'] = function () {};")).toBe(false);
  });

  it("reads code-looking text in a comment or a string as no marker", () => {
    expect(classic("// module.exports = x; require('y'); export function z() {}\nvar s = \"module.exports = 1; import a from 'b'\";")).toBe(true);
  });
});

describe("scriptGlobals", () => {
  it("names every declaration at the script's own level, in order, with its kind and line", () => {
    const globals = scriptGlobals(parse("function a() {}\nclass B {}\nvar c = 1, { d, e: [f] } = {};\nlet g;\nconst h = 2;"));
    expect(globals.map((global) => [global.name, global.kind, global.location.line])).toEqual([
      ["a", "function", 1], ["B", "class", 2], ["c", "var", 3], ["d", "var", 3], ["f", "var", 3], ["g", "let", 4], ["h", "const", 5]
    ]);
  });

  it("names nothing a wrapper, a function or a block keeps", () => {
    expect(scriptGlobals(parse("(function () { function hidden() {} window.shown = hidden; })();\nfunction outer() { var inner; }"))
      .map((global) => global.name)).toEqual(["outer"]);
  });
});
