/** Check that projection keeps each reference on its own row and counts each fact once. */
import { describe, expect, it } from "vitest";

import { parseLiveDoc, renderLiveDoc, type LiveDoc } from "../../../engine/src/live-docs/document";
import { deriveLiveDocGraph } from "../../../engine/src/live-docs/graph";
import {
  documentedReferences,
  explorerGraphOf,
  hasExternalRuntimeDoorway,
  isSymbolOpeningDoorway,
  RUNTIME_ENTRY_REASONS,
  runtimeEntriesOf
} from "./graph";

describe("documented reference multiplicity in the Explorer projection", () => {
  it("counts each documented fact once, including repeated parameters, and keeps inheritance and reciprocal imports", () => {
    const location = { root: ".live-documentation", extension: ".md" };
    const doc = (codePath: string, parts: Partial<LiveDoc>) => ({
      docPath: `${location.root}/${codePath}.md`,
      doc: parseLiveDoc(renderLiveDoc({ codePath, layer: 4, archetype: "implementation", entries: [], authored: "### Purpose\nTest.\n\n### Notes\nNone.", symbols: [], dependencies: [], ...parts }))
    });
    const target = { name: "Widget", link: "./types.ts.md#symbol-widget" };
    const graph = deriveLiveDocGraph([
      doc("src/consumer.ts", {
        dependencies: [{ label: "Widget", link: target.link, qualifiers: [] }, { label: "external", qualifiers: [] }],
        symbols: [
          { name: "send", slug: "symbol-send", kind: "function", flags: [], sections: [], references: [
            { role: "Returns", types: [target] },
            { role: "Parameters", parameters: [{ name: "left", types: [target] }, { name: "right", types: [{ ...target, array: true }] }] }
          ] },
          { name: "Derived", slug: "symbol-derived", kind: "class", flags: [], sections: [], references: [{ role: "Extends", types: [target] }] }
        ]
      }),
      doc("src/types.ts", {
        symbols: [{ name: "Widget", slug: "symbol-widget", kind: "interface", flags: [], references: [], sections: [] }],
        dependencies: [{ label: "consumer", link: "./consumer.ts.md", qualifiers: [] }]
      })
    ], location);
    const before = JSON.stringify(graph);
    const projected = explorerGraphOf(graph);
    expect(projected.links).toHaveLength(4);
    expect(projected.links.find(edge => edge.sourceSymbol === "send")).toMatchObject({
      kind: "type-reference", targetSymbol: "Widget", referenceCount: 3
    });
    expect(projected.links.find(edge => edge.kind === "extends")).toMatchObject({ referenceCount: 1 });
    expect(projected.links.filter(edge => edge.sourceSymbol === "send")).toHaveLength(1);
    const documented = Object.values(graph.files).flatMap(file => file.edges.filter(edge => edge.to && edge.to !== file.codePath));
    expect(projected.links.reduce((total, edge) => total + edge.referenceCount!, 0)).toBe(documented.length);
    expect(documented).toHaveLength(6);
    expect(projected.nodes.find(node => node.id === "src/consumer.ts")!.missingDependencies).toHaveLength(1);
    expect(JSON.stringify(graph)).toBe(before);
  });
});

describe("the stats' reference total", () => {
  const location = { root: ".live-documentation", extension: ".md" };
  const doc = (codePath: string, parts: Partial<LiveDoc>) => ({
    docPath: `${location.root}/${codePath}.md`,
    doc: parseLiveDoc(renderLiveDoc({ codePath, layer: 4, archetype: "implementation", entries: [], authored: "### Purpose\nTest.\n\n### Notes\nNone.", symbols: [], dependencies: [], ...parts }))
  });

  it("counts a signature that names one type in three places as one link and three references, and a dependency with no target as outside the scan", () => {
    const target = { name: "Widget", link: "./types.ts.md#symbol-widget" };
    const graph = deriveLiveDocGraph([
      doc("src/consumer.ts", {
        dependencies: [{ label: "external", qualifiers: [] }],
        symbols: [{ name: "send", slug: "symbol-send", kind: "function", flags: [], sections: [], references: [
          { role: "Returns", types: [target] },
          { role: "Parameters", parameters: [{ name: "left", types: [target] }, { name: "right", types: [target] }] }
        ] }]
      }),
      doc("src/types.ts", { symbols: [{ name: "Widget", slug: "symbol-widget", kind: "interface", flags: [], references: [], sections: [] }] })
    ], location);
    const { links, stats } = explorerGraphOf(graph);
    expect(links).toEqual([expect.objectContaining({ kind: "type-reference", referenceCount: 3 })]);
    expect(stats).toEqual({ nodes: 2, links: 1, references: 3, dependenciesOutsideScan: 1 });
  });

  it("sums each link's count, one for a link that carries none", () => {
    expect(documentedReferences([
      { source: "a", target: "b", kind: "type-reference", referenceCount: 3 },
      { source: "a", target: "c", kind: "dependency" },
      { source: "c", target: "b", kind: "dependency", referenceCount: 1 }
    ])).toBe(5);
    expect(documentedReferences([])).toBe(0);
  });

  it("keeps two named clients of the same listener distinct from a file-level dependency", () => {
    const endpoint = (name: string) => ({
      name, slug: "symbol-" + name.toLowerCase(), kind: "endpoint", flags: [], sections: [], references: []
    });
    const graph = deriveLiveDocGraph([
      doc("client.config", { symbols: ["CookieSession", "AllowCookies", "Staging"].map(endpoint) }),
      doc("server.config", { symbols: [endpoint("Listener")] })
    ], location);
    const to = "server.config";
    const link = { kind: "import", basis: "configuration", label: "Listener", to, toSymbol: "symbol-listener" } as const;
    graph.files["client.config"].edges.push(
      { ...link, from: "symbol-cookiesession" },
      { ...link, from: "symbol-allowcookies" },
      link,
      { kind: "import", basis: "configuration", from: "symbol-staging", label: "other" }
    );
    const { nodes, links, stats } = explorerGraphOf(graph);
    expect(links.map(edge => [edge.sourceSymbol, edge.targetSymbol, edge.referenceCount])).toEqual([
      ["CookieSession", "Listener", 1], ["AllowCookies", "Listener", 1], [undefined, "Listener", 1]
    ]);
    expect(nodes.find(node => node.id === "client.config")!.missingDependencies).toEqual([
      expect.objectContaining({ sourceSymbol: "Staging", label: "other" })
    ]);
    expect(stats.references).toBe(3);
  });

  it("does not interpret an already resolved symbol heading as another symbol's anchor", () => {
    const graph = deriveLiveDocGraph([
      doc("src/consumer.ts", { symbols: [
        { name: "send", slug: "symbol-send", kind: "function", flags: [], sections: [], references: [
          { role: "Returns", types: [{ name: "Widget", link: "./types.ts.md#symbol-widget" }] }
        ] },
        { name: "Different", slug: "send", kind: "function", flags: [], sections: [], references: [] }
      ] }),
      doc("src/types.ts", { symbols: [
        { name: "Widget", slug: "symbol-widget", kind: "interface", flags: [], references: [], sections: [] },
        { name: "Different", slug: "Widget", kind: "interface", flags: [], references: [], sections: [] }
      ] })
    ], location);
    expect(explorerGraphOf(graph).links).toEqual([
      expect.objectContaining({ sourceSymbol: "send", targetSymbol: "Widget", kind: "type-reference" })
    ]);
  });

  it("threads symbol kind, openings, and contracts onto publicSymbolsExtended for both routes and shared contracts", () => {
    const graph = deriveLiveDocGraph([
      doc("Gateway/Controllers/PaymentsController.cs", {
        symbols: [
          {
            name: "Post",
            slug: "symbol-post",
            kind: "method",
            flags: [],
            openings: [{ name: "POST api/payments", kind: "route" }],
            references: [],
            sections: []
          },
          {
            name: "GetAlive",
            slug: "symbol-getalive",
            kind: "method",
            flags: [],
            openings: [
              { name: "GET alive", kind: "route" },
              { name: "HEAD alive", kind: "route" }
            ],
            references: [],
            sections: []
          }
        ]
      }),
      doc("Contracts/IPaymentHub.cs", {
        symbols: [
          {
            name: "IPaymentHub",
            slug: "symbol-ipaymenthub",
            kind: "interface",
            flags: [],
            contracts: [{ name: "{http://estate.example/payments/hub}IPaymentHub", kind: "service-contract" }],
            references: [],
            sections: []
          }
        ]
      }),
      doc("Database/SqlServer/dbo.usp_PostPayment.sql", {
        symbols: [
          {
            name: "dbo.usp_PostPayment",
            slug: "symbol-dbousp_postpayment",
            kind: "procedure",
            flags: [],
            references: [],
            sections: []
          }
        ]
      })
    ], location);

    const projected = explorerGraphOf(graph);
    const controller = projected.nodes.find(node => node.id === "Gateway/Controllers/PaymentsController.cs")!;
    expect(controller.publicSymbolsExtended).toEqual([
      {
        name: "Post",
        anchor: "symbol-post",
        kind: "method",
        openings: [{ name: "POST api/payments", kind: "route" }]
      },
      {
        name: "GetAlive",
        anchor: "symbol-getalive",
        kind: "method",
        openings: [
          { name: "GET alive", kind: "route" },
          { name: "HEAD alive", kind: "route" }
        ]
      }
    ]);

    const contract = projected.nodes.find(node => node.id === "Contracts/IPaymentHub.cs")!;
    expect(contract.publicSymbolsExtended).toEqual([
      {
        name: "IPaymentHub",
        anchor: "symbol-ipaymenthub",
        kind: "interface",
        contracts: [{ name: "{http://estate.example/payments/hub}IPaymentHub", kind: "service-contract" }]
      }
    ]);

    const proc = projected.nodes.find(node => node.id === "Database/SqlServer/dbo.usp_PostPayment.sql")!;
    expect(proc.publicSymbolsExtended).toEqual([
      {
        name: "dbo.usp_PostPayment",
        anchor: "symbol-dbousp_postpayment",
        kind: "procedure"
      }
    ]);
  });

  it("threads fileBytes onto ExplorerNodePayload and omits the property when unknown", () => {
    const graph = deriveLiveDocGraph([
      doc("bin/native.dll", { archetype: "unsupported", fileBytes: 4_194_304 }),
      doc("src/empty.ts", { fileBytes: 0 }),
      doc("src/legacy.ts", {})
    ], location);

    const projected = explorerGraphOf(graph);
    expect(projected.nodes.find(node => node.id === "bin/native.dll")?.fileBytes).toBe(4_194_304);
    expect(projected.nodes.find(node => node.id === "src/empty.ts")?.fileBytes).toBe(0);
    const legacy = projected.nodes.find(node => node.id === "src/legacy.ts")!;
    expect("fileBytes" in legacy).toBe(false);
  });

  it("threads canonical non-tooling entry points onto ExplorerNodePayload and omits tooling, opening, and empty entries", () => {
    const graph = deriveLiveDocGraph([
      doc("scripts/generate.ts", {
        entries: [
          { reason: "command", command: "live-documentation:generate", declarer: { label: "package.json", link: "../package.json.md" } },
          { reason: "command", command: "live-documentation", declarer: { label: "package.json", link: "../package.json.md" } }
        ]
      }),
      doc("src/client/index.ts", {
        entries: [{ reason: "declared" }]
      }),
      doc("src/main.go", {
        entries: [{ reason: "program", symbol: { name: "main", link: "#symbol-main" } }]
      }),
      doc("src/lib.ts", {
        entries: [
          { reason: "module", declarer: { label: "package.json", link: "../package.json.md" } },
          { reason: "opening", symbol: { name: "GET api/ping", link: "#symbol-ping" } }
        ]
      }),
      doc("tsconfig.json", {
        entries: [{ reason: "tooling" }]
      }),
      doc("Gateway/Controller.cs", {
        entries: [{ reason: "opening", symbol: { name: "POST api/pay", link: "#symbol-post" } }]
      }),
      doc("src/helper.ts", {
        entries: []
      })
    ], location);

    const projected = explorerGraphOf(graph);
    const byId = new Map(projected.nodes.map(node => [node.id, node]));

    expect(byId.get("scripts/generate.ts")?.entries).toEqual([
      { reason: "command", command: "live-documentation:generate" },
      { reason: "command", command: "live-documentation" }
    ]);
    expect(byId.get("src/client/index.ts")?.entries).toEqual([{ reason: "declared" }]);
    expect(byId.get("src/main.go")?.entries).toEqual([{ reason: "program", symbol: "main" }]);
    expect(byId.get("src/lib.ts")?.entries).toEqual([{ reason: "module" }]);

    // Tooling, opening-only, and empty entries omit the field cleanly.
    expect("entries" in byId.get("tsconfig.json")!).toBe(false);
    expect("entries" in byId.get("Gateway/Controller.cs")!).toBe(false);
    expect("entries" in byId.get("src/helper.ts")!).toBe(false);

    // Shared runtime vs build-time doorway delineation:
    // command / program / declared are runtime doors; module exports are build-time library surfaces (NOT doorways).
    expect([...RUNTIME_ENTRY_REASONS].sort()).toEqual(["command", "declared", "program"]);
    expect(hasExternalRuntimeDoorway(byId.get("scripts/generate.ts"))).toBe(true);
    expect(hasExternalRuntimeDoorway(byId.get("src/client/index.ts"))).toBe(true);
    expect(hasExternalRuntimeDoorway(byId.get("src/main.go"))).toBe(true);
    expect(hasExternalRuntimeDoorway(byId.get("src/lib.ts"))).toBe(false);
    expect(runtimeEntriesOf(byId.get("src/lib.ts")?.entries)).toEqual([]);
    expect(isSymbolOpeningDoorway({ kind: "procedure" }, false)).toBe(false);
    expect(isSymbolOpeningDoorway({ kind: "procedure" }, true)).toBe(true);
  });
});
