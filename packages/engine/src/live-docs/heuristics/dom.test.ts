/**
 * Holds the reader of page elements to what a script's text really says: which ids it asks for when a helper or a
 * constant stands between the string and the call, where it must say that the text does not fix one, and which page an
 * id belongs to when several hold it.
 */
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import ts from "typescript";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { registerNodeDiskFallback } from "../../tooling/nodeHost";
import { collectDomSelectors, resolveDomDependenciesFromSelectors } from "./dom";

const read = (text: string, name = "script.js"): { ids: string[]; unfixed: string[] } =>
  collectDomSelectors(ts.createSourceFile(name, text, ts.ScriptTarget.Latest, true));
/** The text as most page scripts stand: inside a function of its own, where no other script reaches its names. */
const inPage = (text: string): { ids: string[]; unfixed: string[] } => read(`(function () {\n${text}\n})();`);

describe("ids the script's text fixes", () => {
  it.each([
    ["written in the call", `document.getElementById("a"); window.document.querySelector("#b"); $("#c"); jQuery('#d');`, ["a", "b", "c", "d"]],
    ["through a helper", `function value(id) { return document.getElementById(id).value; } value("a"); value('b');`, ["a", "b"]],
    ["through a helper that names its element first", `function value(id) { var field = document.getElementById(id); return field ? field.value : ""; } value("a");`, ["a"]],
    ["through a helper kept in a name", `const byId = (id) => document.getElementById(id); var other = function (id) { return byId(id); }; other("a");`, ["a"]],
    ["through text put before it", `function show(id) { $("#" + id).show(); document.querySelector(\`#\${id}\`); } show("a");`, ["a"]],
    ["through a helper that takes a whole selector", `function first(selector) { return document.querySelector(selector); } first("#a"); first(".b");`, ["a"]],
    ["through a constant", `const FIELD = "a"; document.getElementById(FIELD); function f(id) { document.getElementById(id); } f(FIELD);`, ["a"]],
    ["through the second parameter, or its default", `function f(page, id = "a") { document.getElementById(id); } f(1); f(2, "b");`, ["a", "b"]],
    ["through a choice of two", `document.getElementById(wide ? "map" : "list");`, ["map", "list"]],
    ["through a function made with new", `function Field(id) { this.element = document.getElementById(id); } var one = new Field("a");`, ["a"]],
    ["through a function called where it stands", `(function (doc, id) { document.getElementById(id); })(document, "a");`, ["a"]],
    ["through a helper that calls itself", `function f(id, again) { document.getElementById(id); if (again) f(id, false); } f("a", true);`, ["a"]],
    ["of the function the name leads to, not of its namesake", `function f(id) { document.getElementById(id); } function g() { function f(x) { return x; } f("no"); } f("a");`, ["a"]]
  ])("%s", (_, text, ids) => {
    const found = inPage(text);
    expect(found.ids.sort()).toEqual([...ids].sort());
    expect(found.unfixed).toEqual([]);
  });

  it("reads a typed helper with overloads", () => {
    const found = read(`export {};\nfunction f(id: string): void;\nfunction f(id: string): void { document.getElementById(id as string)!; }\nf("a");`, "script.ts");
    expect(found).toEqual({ ids: ["a"], unfixed: [] });
  });
});

describe("ids the script's text does not fix are said and never guessed", () => {
  it.each([
    ["computed", `document.getElementById(names[i]);`, [], ["names[i]"]],
    ["computed at one of its calls", `function f(id) { document.getElementById(id); } f("a"); f(row.id);`, ["a"], ["row.id"]],
    ["a parameter written again", `function f(id) { id = prefix + id; document.getElementById(id); } f("a");`, [], ["id"]],
    ["a parameter written by destructuring", `function f(id) { [id] = parts; document.getElementById(id); } f("a");`, [], ["id"]],
    ["a parameter written through arguments", `function f(id) { arguments[0] = "b"; document.getElementById(id); } f("a");`, [], ["id"]],
    ["a name written twice", `var id = "a"; id = "b"; document.getElementById(id);`, [], ["id"]],
    ["two unknown parts, never paired by guess", `function f(a, b) { document.getElementById(a + b); } f("x", "1"); f("y", "2");`, [], ["a + b"]],
    ["a helper that is another function later", `var f = function (id) { document.getElementById(id); }; f = other; f("a");`, [], ["f(id)"]],
    ["a helper handed on", `function f(id) { document.getElementById(id); } f("a"); names.forEach(f);`, ["a"], ["f(id)"]],
    ["a helper nobody here calls", `function f(id) { document.getElementById(id); }`, [], ["f(id)"]],
    ["a list spread into the call", `function f(id) { document.getElementById(id); } f(...names);`, [], ["...names"]],
    ["an id that starts as one and ends unknown", `$("#row-" + index);`, [], ["index"]]
  ])("%s", (_, text, ids, unfixed) => {
    expect(inPage(text)).toEqual({ ids, unfixed });
  });

  it("says a helper another file can call, and still reads the calls written here", () => {
    const helper = `function f(id) { document.getElementById(id); } f("a");`;
    expect(read(`export ${helper}`)).toEqual({ ids: ["a"], unfixed: ["f(id)"] });
    expect(read(helper), "a name at a classic script's own level is every script's on the page").toEqual({ ids: ["a"], unfixed: ["f(id)"] });
    expect(read(`${helper} module.exports = {};`)).toEqual({ ids: ["a"], unfixed: [] });
  });

  it("does not call a selector an id before its # is known, nor another library's $ jQuery", () => {
    expect(inPage(`$(this); $("<p>"); $(".b"); $(selector); document.querySelector(selector);`)).toEqual({ ids: [], unfixed: [] });
    expect(read(`const $ = cheerio.load(page); $("#a");`)).toEqual({ ids: [], unfixed: [] });
    expect(read(`import $ from "jquery"; $("#a");`).ids).toEqual(["a"]);
    expect(read(`(function ($) { $("#a"); })(window.jQuery);`).ids).toEqual(["a"]);
    expect(inPage(`function $(id) { return document.getElementById(id); } $("a");`).ids).toEqual(["a"]);
  });

  it("ends on helpers built to multiply, and says so", () => {
    const helpers = Array.from({ length: 40 }, (_, i) => `function f${i}(id) { f${i + 1}("a" + id); f${i + 1}("b" + id); }`).join("\n");
    const found = inPage(`${helpers}\nfunction f40(id) { document.getElementById(id); }\nf0("x");\nfunction g(id) { document.getElementById(id); g(id + "y"); } g("x");`);
    expect(found.unfixed.length).toBeGreaterThan(0);
  });
});

describe("the page an id belongs to", () => {
  let root: string;
  const pages: Record<string, string> = {
    "Site.master": `<asp:HiddenField ID="Key" runat="server" />`,
    "Pages/Pay.aspx": `<input id="form" /><input id='Amount' /><script src="../Scripts/pay.js?v=2"></script>`,
    "Pages/Find.aspx": `<input id="form" /><input id="amount" /><input id="Name" /><script src="../Scripts/repay.js"></script>`,
    "Pages/Old.htm": `<p data-id="Row" id="Note"></p><!-- <p id="Gone"></p> -->`
  };
  const linked = async (script: string, selectors: string[]): Promise<{ lines: Record<string, string[]>; several: string[] }> => {
    const { dependencies, several } = await resolveDomDependenciesFromSelectors({ selectors, absolutePath: path.join(root, script), workspaceRoot: root });
    return { lines: Object.fromEntries(dependencies.map((line) => [line.resolvedPath, line.symbols])), several };
  };
  beforeAll(() => {
    registerNodeDiskFallback();
    root = fs.mkdtempSync(path.join(os.tmpdir(), "element-ids-"));
    for (const [file, text] of Object.entries(pages)) {
      fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
      fs.writeFileSync(path.join(root, file), text);
    }
  });
  afterAll(() => fs.rmSync(root, { recursive: true, force: true }));

  it("is the one page that holds it, a master page and an .htm page among them", async () => {
    expect(await linked("Scripts/pay.js", ["Key", "Name", "Note"])).toEqual({ lines: { "Site.master": ["Key"], "Pages/Find.aspx": ["Name"], "Pages/Old.htm": ["Note"] }, several: [] });
  });

  it("is the page that loads the script, where several hold it", async () => {
    expect(await linked("Scripts/pay.js", ["form"])).toEqual({ lines: { "Pages/Pay.aspx": ["form"] }, several: [] });
  });

  it("is said, and drawn to none, where several hold it and none loads the script", async () => {
    expect(await linked("Scripts/shared.js", ["form"])).toEqual({ lines: {}, several: ["form"] });
  });

  it("is matched as written: its case, either quote, no other attribute, no comment", async () => {
    expect(await linked("Scripts/shared.js", ["Amount", "Row", "Gone"])).toEqual({ lines: { "Pages/Pay.aspx": ["Amount"] }, several: [] });
  });
});
