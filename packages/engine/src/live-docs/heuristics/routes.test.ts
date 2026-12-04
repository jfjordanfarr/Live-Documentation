import ts from "typescript";
import { describe, expect, it } from "vitest";

import type { WorkspaceSymbolIndex } from "../coreTypes";
import { collectRouteCalls, inferRouteDependencies } from "./routes";

function parse(text: string): ts.SourceFile {
  return ts.createSourceFile("script.js", text, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
}

describe("collectRouteCalls", () => {
  it("reads fetch, axios, jQuery and XMLHttpRequest calls with the method and the URL as written", () => {
    const calls = collectRouteCalls(parse([
      "fetch(\"api/payments\", { method: \"POST\", body: x });",
      "fetch(\"api/payments/\" + encodeURIComponent(id));",
      "fetch(`api/payments/${id}/receipt`);",
      "window.fetch(\"/api/status\");",
      "axios.delete(\"api/payments/1\");",
      "axios({ url: \"api/other\", method: \"put\" });",
      "$.getJSON(\"api/list\");",
      "$.ajax({ url: \"api/save\", type: \"POST\" });",
      "request.open(\"GET\", \"api/poll\");",
      "fetch(computed);",
      "fetch(a + b);"
    ].join("\n")));

    expect(calls).toEqual([
      { method: "POST", url: "api/payments" },
      { method: "GET",  url: "api/payments/{}" },
      { method: "GET",  url: "api/payments/{}/receipt" },
      { method: "GET",  url: "/api/status" },
      { method: "DELETE", url: "api/payments/1" },
      { method: "PUT",  url: "api/other" },
      { method: "GET",  url: "api/list" },
      { method: "POST", url: "api/save" },
      { method: "GET",  url: "api/poll" }
    ]);
  });

  // The independent review of 2026-12-04 joined a POST through a variable of options to a GET route.
  it("reads a method the script computes, or an options object not written whole, as unknown, and a written one in upper case", () => {
    const calls = collectRouteCalls(parse([
      "fetch(\"api/a\", options);",
      "fetch(\"api/b\", { method });",
      "fetch(\"api/c\", { method: verb });",
      "fetch(\"api/d\", { ...defaults, body: x });",
      "fetch(\"api/e\", { headers: h });",
      "$.ajax({ url: \"api/f\", type: verb });",
      "$.ajax({ url: \"api/g\", type: \"put\" });",
      "$.ajax({ url: \"api/h\", [key]: \"POST\" });",
      "axios({ url: \"api/i\", method: \"delete\" });",
      "fetch(\"api/j\", { method: \"FETCH\" });",
      // jQuery reads `method` before `type` (the third review of 2026-12-04).
      "$.ajax({ url: \"api/k\", method: \"GET\", type: \"POST\" });",
      "$.ajax({ url: \"api/l\", type: \"POST\", method: \"GET\" });"
    ].join("\n")));

    expect(calls.map((call) => `${call.method ?? "?"} ${call.url}`)).toEqual([
      "? api/a", "? api/b", "? api/c", "? api/d", "GET api/e", "? api/f", "PUT api/g", "? api/h", "DELETE api/i", "? api/j", "GET api/k", "GET api/l"
    ]);
  });

  // Bootstrap 4's bootstrap.js calls `$.hasOwnProperty('...')`. Read as a jQuery verb by the name's lookup through the
  // object's prototype, it made the method a function and threw, so ten bootstrap.js files of eShopModernizing were not
  // mapped (2026-12-04, AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/wild-and-legacy/README.md).
  it("reads no route from a jQuery call whose name is one every object inherits", () => {
    const text = ["constructor", "hasOwnProperty", "isPrototypeOf", "propertyIsEnumerable", "toLocaleString", "toString", "valueOf", "__proto__"]
      .map((name) => `$.${name}("api/x"); jQuery.${name}("api/y");`)
      .join("\n");

    expect(collectRouteCalls(parse(text))).toEqual([]);
    expect(inferRouteDependencies({ sourceFile: parse(text), sourcePath: "Scripts/bootstrap.js", symbolIndex: new Map() })).toEqual([]);
  });
});

describe("inferRouteDependencies", () => {
  const symbolIndex: WorkspaceSymbolIndex = new Map([
    ["POST api/payments", [
      { liveDocPath: "d", sourcePath: "Portal/Controllers/PaymentsController.cs",  anchor: "symbol-post-apipayments", kind: "route" },
      { liveDocPath: "d", sourcePath: "Gateway/Controllers/PaymentsController.cs", anchor: "symbol-post-apipayments", kind: "route" }
    ]],
    ["GET api/payments/{paymentId}", [
      { liveDocPath: "d", sourcePath: "Portal/Controllers/PaymentsController.cs",  anchor: "symbol-get-apipaymentspaymentid", kind: "route" }
    ]]
  ]);
  const fileIndex = new Set(["Portal/Portal.csproj", "Gateway/Gateway.csproj"]);

  it("links a script to the controller at home that serves each route, observed from a contract", () => {
    const sourceFile = parse("fetch(\"api/payments\", { method: \"POST\" }); fetch(\"api/payments/\" + id);");

    expect(inferRouteDependencies({ sourceFile, sourcePath: "Portal/Scripts/portal.js", fileIndex, symbolIndex })).toEqual([
      { specifier: "Portal/Controllers/PaymentsController.cs", resolvedPath: "Portal/Controllers/PaymentsController.cs", symbols: ["GET api/payments/{paymentId}", "POST api/payments"], kind: "import", basis: "contract" }
    ]);
  });

  it("keeps nothing of a URL made of holes alone, as of one the script computes whole", () => {
    const sourceFile = parse("fetch(`${url}`); $.post(`${base}/${path}`, d); fetch(url);");
    expect(inferRouteDependencies({ sourceFile, sourcePath: "Portal/Scripts/portal.js", fileIndex, symbolIndex })).toEqual([]);
  });

  it("keeps a route nothing serves as an external dependency, and ignores a fetched file", () => {
    const sourceFile = parse("fetch(\"api/missing\"); fetch(\"./data.json\");");

    expect(inferRouteDependencies({ sourceFile, sourcePath: "Portal/Scripts/portal.js", fileIndex, symbolIndex })).toEqual([
      { specifier: "GET api/missing", symbols: [], kind: "import", basis: "contract", opening: "route" }
    ]);
  });

  it("looks away from home for an absolute URL", () => {
    const sourceFile = parse("fetch(\"https://gateway.example/api/payments\", { method: \"POST\" });");

    expect(inferRouteDependencies({ sourceFile, sourcePath: "Portal/Scripts/portal.js", fileIndex, symbolIndex })).toEqual([
      { specifier: "Gateway/Controllers/PaymentsController.cs", resolvedPath: "Gateway/Controllers/PaymentsController.cs", symbols: ["POST api/payments"], kind: "import", basis: "contract" }
    ]);
  });

  // The independent review of 2026-12-04 found a partner's absolute URL joined to the script's own controller.
  it("never joins an absolute URL to a server at the script's own home, and keeps it by its name", () => {
    const sourceFile = parse("fetch(\"https://partner.example.com/api/payments/7\");");

    expect(inferRouteDependencies({ sourceFile, sourcePath: "Portal/Scripts/portal.js", fileIndex, symbolIndex })).toEqual([
      { specifier: "GET api/payments/7", symbols: [], kind: "import", basis: "contract", opening: "route" }
    ]);
  });
});
