import { describe, expect, it } from "vitest";

import type { WorkspaceSymbolIndex } from "../coreTypes";
import { collectRouteCalls } from "../heuristics/routes";
import { holed, pageScriptBlocks, pageScriptRoutes, runsAsScript, tagAttributes } from "./scriptBlocks";

const calls = (markup: string, dialect: "html" | "webforms" | "razor"): string[] =>
  pageScriptBlocks(markup, dialect, "/site/page").flatMap((block) => collectRouteCalls(block.sourceFile).map((call) => `${call.method ?? "?"} ${call.url}`));

describe("runsAsScript", () => {
  const runs = (attributes: string): boolean => runsAsScript(tagAttributes(attributes));
  it("runs a block with no type, a JavaScript type or module, and no other", () => {
    expect(runs("")).toBe(true);
    expect(runs(" type=\"text/javascript\"")).toBe(true);
    expect(runs(" type='application/javascript; charset=utf-8'")).toBe(true);
    expect(runs(" type=module")).toBe(true);
    expect(runs(" type=\"text/template\"")).toBe(false);
    expect(runs(" type=\"text/x-handlebars-template\"")).toBe(false);
    expect(runs(" type=\"application/json\"")).toBe(false);
    expect(runs(" type=\"application/ld+json\"")).toBe(false);
    expect(runs(" language=\"vbscript\"")).toBe(false);
    expect(runs(" language=\"JavaScript1.2\"")).toBe(true);
  });
  it("runs no block that has a src or is the server's", () => {
    expect(runs(" src=\"a.js\"")).toBe(false);
    expect(runs(" type=\"text/javascript\" src='a.js'")).toBe(false);
    expect(runs(" runat=\"server\" language=\"C#\"")).toBe(false);
    expect(runs(" type=\"text/javascript\" runat=server")).toBe(false);
  });
});

describe("holed", () => {
  it("holds each Web Forms expression as a hole and each code block as nothing, keeping lines", () => {
    expect(holed("url: '<%= ResolveUrl(\"~/api/a\") %>' + '<%: x %>', id: <%# Eval(\"Id\") %>;\n<% if (a) { %>go();\n<% } %>", "webforms"))
      .toBe("url: '{}' + '{}', id: {};\ngo();\n");
    expect(holed("a = '<%= x\n%>';", "webforms")).toBe("a = '{}\n';");
  });
  it("holds each Razor expression as a hole and each code block or statement head as nothing, keeping lines", () => {
    expect(holed("url: '@Url.Action(\"Get\", \"Orders\")', id: @Model.Id, b: @(a + \")\");", "razor")).toBe("url: '{}', id: {}, b: {};");
    expect(holed("@{ var x = \"}\"; }\n@if (Model.On) {\n go();\n}", "razor")).toBe("\n {\n go();\n}");
    expect(holed("mail('a@b.example'); x = '@@'; @:text", "razor")).toBe("mail('a@b.example'); x = '@'; text");
  });
});

describe("pageScriptBlocks", () => {
  it("reads each block a browser runs, at the page's own lines, and no other text", () => {
    const page = [
      "<html><head>",                                                 // 1
      "<script src=\"app.js\">fetch('/api/never')</script>",         // 2
      "<!-- <script>fetch('/api/commented')</script> -->",           // 3
      "<script type=\"text/template\">fetch('/api/template')</script>",
      "<p>fetch('/api/text')</p>",                                    // 5
      "<script>",                                                     // 6
      "  // fetch('/api/comment')",                                   // 7
      "  var s = \"fetch('/api/string')\";",                          // 8
      "  fetch('/api/orders', { method: 'POST' });",                  // 9
      "</script>"
    ].join("\n");
    const blocks = pageScriptBlocks(page, "html", "/site/page.html");
    expect(blocks).toHaveLength(1);
    expect(calls(page, "html")).toEqual(["POST /api/orders"]);
    const sourceFile = blocks[0].sourceFile;
    const at = sourceFile.text.indexOf("fetch('/api/orders'");
    expect(sourceFile.getLineAndCharacterOfPosition(at).line + 1).toBe(9);
  });
  it("leaves a server comment's block unread, when given the page with its server comments written over", () => {
    expect(calls("<%-- <script>fetch('/api/x')</script> --%>".replace(/<%--[\s\S]*?--%>/u, (m) => " ".repeat(m.length)), "webforms")).toEqual([]);
  });
  it("reads a URL the server writes part of as a URL with a hole", () => {
    expect(calls("<script>$.ajax({ url: '<%= Base %>api/orders', type: 'POST' });</script>", "webforms")).toEqual(["POST {}api/orders"]);
    expect(calls("<script>$.post(\"@Url.Action(\"Save\", \"Orders\")\", d);</script>", "razor")).toEqual(["POST {}"]);
    expect(calls("<script>fetch('@(root)api/orders?id=@Model.Id');</script>", "razor")).toEqual(["GET {}api/orders?id={}"]);
  });
});

describe("pageScriptRoutes", () => {
  const symbolIndex: WorkspaceSymbolIndex = new Map([
    ["POST api/orders", [{ liveDocPath: "d", sourcePath: "Web/Controllers/OrdersController.cs", anchor: "symbol-post-apiorders", kind: "route" }]]
  ]);
  const fileIndex = new Set(["Web/Web.csproj"]);
  it("joins a page's literal call to the file that serves it, and keeps one the server writes part of by its name only, as for a .js file", () => {
    const page = "<script>fetch('/api/orders', { method: 'POST' });</script>\n<script>fetch('<%= Root %>api/orders', { method: 'POST' });</script>";
    expect(pageScriptRoutes(pageScriptBlocks(page, "webforms", "/w/Web/Orders.aspx"), "Web/Orders.aspx", fileIndex, symbolIndex)).toEqual([
      { specifier: "Web/Controllers/OrdersController.cs", resolvedPath: "Web/Controllers/OrdersController.cs", symbols: ["POST api/orders"], kind: "import", basis: "contract" },
      { specifier: "POST {}api/orders", symbols: [], kind: "import", basis: "contract" }
    ]);
  });
  it("keeps nothing of a URL the server writes whole", () => {
    const page = "<script>$.post('@Url.Action(\"Save\")', d); $.ajax({ url: '@Url.Action(\"Load\")?id=@Model.Id', type: 'POST' });</script>";
    expect(pageScriptRoutes(pageScriptBlocks(page, "razor", "/w/Web/Orders.cshtml"), "Web/Orders.cshtml", fileIndex, symbolIndex)).toEqual([]);
  });
});
