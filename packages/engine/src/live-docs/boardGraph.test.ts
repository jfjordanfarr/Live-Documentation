/** Verify what a board may infer from the documents behind its pieces and what remains declared. */
import { describe, expect, it, vi } from "vitest";

import { lintBoard, parseBoard, renderBoard, type Board } from "./board";
import { deriveBoardGraph } from "./boardGraph";
import { parseLiveDoc, renderLiveDoc, type LiveDoc } from "./document";
import { deriveLiveDocGraph } from "./graph";

const location = { root: ".live-documentation", extension: ".md" };

function doc(codePath: string, parts: Partial<LiveDoc>): { docPath: string; doc: LiveDoc } {
  const text = renderLiveDoc({ codePath, layer: 4, archetype: "implementation", entries: [], authored: "### Purpose\nX.\n\n### Notes\nNone.", symbols: [], dependencies: [], ...parts });
  return { docPath: `${location.root}/${codePath}${location.extension}`, doc: parseLiveDoc(text) };
}

const graph = deriveLiveDocGraph(
  [
    doc("a/x.ts", {
      symbols: [
        { name: "POST api/x", slug: "symbol-post-apix", kind: "route", flags: [], references: [], sections: [] },
        { name: "helper", slug: "symbol-helper", kind: "function", flags: [], references: [], sections: [] }
      ]
    }),
    doc("a/inner/q.ts", { dependencies: [{ label: "x", link: "../x.ts.md", qualifiers: [] }] }),
    doc("a/a.csproj", {
      symbols: [{ name: "A", slug: "symbol-a", kind: "web", flags: [], references: [], sections: [] }],
      dependencies: [{ label: "EntityFramework@6.4.4", symbols: [], qualifiers: [] }, { label: "System.Web", symbols: [], qualifiers: [] }, { label: "q", link: "./inner/q.ts.md", qualifiers: [] }]
    }),
    doc("b/y.ts", {
      dependencies: [
        { label: "x.POST api/x", link: "../a/x.ts.md#symbol-post-apix", qualifiers: ["contract"] },
        { label: "x.helper", link: "../a/x.ts.md#symbol-helper", qualifiers: [] },
        { label: "GET api/elsewhere", qualifiers: ["contract"] },
        { label: "dbo.Elsewhere", qualifiers: ["contract"] }
      ]
    }),
    doc("b/z.ts", { dependencies: [{ label: "x", link: "../a/x.ts.md", qualifiers: [] }, { label: "y", link: "./y.ts.md", qualifiers: [] }] }),
    doc("c/w.ts", { dependencies: [{ label: "x", link: "../a/x.ts.md", qualifiers: [] }] })
  ],
  location
);

const board: Board = {
  title: "Test",
  layer: 3,
  authored: "### Purpose\nX.",
  things: [
    { name: "A", kind: "service", from: "../a", serves: [], holds: [] },
    { name: "Q", kind: "library", from: "../a/inner", serves: [], holds: [] },
    { name: "B", kind: "web", from: "../b", serves: [], holds: [] },
    { name: "D", kind: "database", serves: [{ name: "usp_Do", kind: "procedure" }], holds: [] },
    { name: "E", kind: "service", from: "../elsewhere", serves: [], holds: [] },
    { name: "F", kind: "service", from: "../../outside", serves: [], holds: [] }
  ],
  connections: [
    { from: "B", to: "D", door: "usp_Do" },
    { from: "B", to: "A", door: "GET api/none", over: "HTTPS" }
  ],
  legend: [],
  layout: []
};

describe("deriveBoardGraph", () => {
  const derived = deriveBoardGraph(board, graph, "boards/test.md");

  it("gives each thing the files under its folder, the nested thing keeping its own", () => {
    expect(derived.things.map((entry) => [entry.thing.name, entry.folder, entry.files])).toEqual([
      ["A", "a", ["a/a.csproj", "a/x.ts"]],
      ["Q", "a/inner", ["a/inner/q.ts"]],
      ["B", "b", ["b/y.ts", "b/z.ts"]],
      ["D", undefined, []],
      ["E", "elsewhere", []],
      ["F", undefined, []]
    ]);
  });

  it("gives the root everything outside a more specific folder, including root files", () => {
    const root = { name: "root", from: "..", holds: [], serves: [] };
    const nested = { name: "inside", from: "../a/inner", holds: [], serves: [] };
    const files = { ...graph.files, "root.ts": { ...graph.files["c/w.ts"], codePath: "root.ts" } };
    const joined = deriveBoardGraph({ ...board, things: [root, nested], connections: [] }, { ...graph, files }, "boards/test.md");
    expect(joined.issues).toEqual([]);
    expect(joined.things[0].files).toEqual(Object.keys(files).filter(path => path !== "a/inner/q.ts").sort());
    expect(joined.things[1].files).toEqual(["a/inner/q.ts"]);
    expect(joined.wires.map(wire => [wire.from, wire.to])).toEqual([["inside", "root"], ["root", "inside"]]);
  });

  it("keeps sample details in the scan and shows their own doors on a board of that sample", () => {
    const root = { name: "app", from: ".", holds: [], serves: [] };
    const top = { ...board, things: [root], connections: [] };
    const [app] = deriveBoardGraph(top, graph, "board.md", ["a", "b"]).things;
    expect(app.files).toHaveLength(6);
    expect([...app.doors, ...app.standsOn, ...app.ghosts]).toEqual([]);
    expect(app.incidental?.doors.map(door => door.file)).toEqual(["a/x.ts"]);
    expect(app.incidental?.standsOn.map(item => item.label)).toEqual(["EntityFramework@6.4.4", "System.Web"]);
    expect(app.incidental?.ghosts.map(item => item.label)).toEqual(["GET api/elsewhere", "dbo.Elsewhere"]);
    const [sample] = deriveBoardGraph(top, graph, "a/board.md", ["a"]).things;
    expect(sample.doors).toEqual(derived.things[0].doors);
    expect(sample.incidental).toBeUndefined();
  });

  it("retains an actual reference to a test file without claiming its route belongs to the system", () => {
    const files = { ...graph.files, "a/x.ts": { ...graph.files["a/x.ts"], archetype: "test" } };
    const joined = deriveBoardGraph(board, { ...graph, files }, "boards/test.md");
    expect(joined.things[0].doors).toEqual([]);
    expect(joined.things[0].incidental?.doors).toEqual(derived.things[0].doors);
    const reference = joined.wires.find(wire => wire.basis === "contract");
    expect(reference?.lines[0]?.to).toBe("a/x.ts");
    expect(reference?.door).toBeUndefined();
    expect(reference?.incidental).toBe(true);
  });

  it("separates a real use and a sample use with the same participants and basis", () => {
    const files = { ...graph.files, "b/y.ts": { ...graph.files["b/y.ts"], archetype: "test" } };
    const { wires } = deriveBoardGraph(board, { ...graph, files }, "boards/test.md");
    const uses = wires.filter(w => w.from === "B" && w.to === "A" && w.basis === "source");
    expect(uses).toHaveLength(2);
    expect(uses.find(w => w.incidental)?.lines.map(l => l.from)).toEqual(["b/y.ts"]);
    expect(uses.find(w => !w.incidental)?.lines.map(l => l.from)).toEqual(["b/z.ts"]);
  });

  it("collects the doors a thing serves from its docs, each with its file, and from its declaration", () => {
    expect(derived.things.find((entry) => entry.thing.name === "A")?.doors).toEqual([{ name: "POST api/x", kind: "route", file: "a/x.ts" }]);
    expect(derived.things.find((entry) => entry.thing.name === "D")?.doors).toEqual([{ name: "usp_Do", kind: "procedure" }]);
  });

  it("lists a thing's ghosts, what its files name under a basis that nothing serves, one per name and basis", () => {
    expect(derived.things.find((entry) => entry.thing.name === "B")?.ghosts).toEqual([
      { label: "GET api/elsewhere", basis: "contract", files: ["b/y.ts"] },
      { label: "dbo.Elsewhere", basis: "contract", files: ["b/y.ts"] }
    ]);
    expect(derived.things.find((entry) => entry.thing.name === "A")?.ghosts).toEqual([]);
  });

  it("collects what a thing stands on from its manifests' externals", () => {
    expect(derived.things.find((entry) => entry.thing.name === "A")?.standsOn).toEqual([
      { label: "EntityFramework@6.4.4", manifest: "a/a.csproj" },
      { label: "System.Web", manifest: "a/a.csproj" }
    ]);
    expect(derived.things.find((entry) => entry.thing.name === "B")?.standsOn).toEqual([]);
  });

  it("implies one wire per pair of things, door and basis, keeping the edges behind it, and adds the declared connections", () => {
    expect(derived.wires).toEqual([
      { from: "A", to: "Q", basis: "source", edges: 1, lines: [{ from: "a/a.csproj", to: "a/inner/q.ts", kind: "import", label: "q" }] },
      { from: "B", to: "A", basis: "source", edges: 2, lines: [{ from: "b/y.ts", to: "a/x.ts", kind: "import", label: "x.helper", toSymbol: "symbol-helper" }, { from: "b/z.ts", to: "a/x.ts", kind: "import", label: "x" }] },
      { from: "B", to: "A", door: { name: "GET api/none" }, basis: "declared", edges: 1, lines: [], over: "HTTPS" },
      { from: "B", to: "A", door: { name: "POST api/x", kind: "route" }, basis: "contract", edges: 1, lines: [{ from: "b/y.ts", to: "a/x.ts", basis: "contract", kind: "import", label: "x.POST api/x", toSymbol: "symbol-post-apix" }] },
      { from: "B", to: "D", door: { name: "usp_Do", kind: "procedure" }, basis: "declared", edges: 1, lines: [] },
      { from: "Q", to: "A", basis: "source", edges: 1, lines: [{ from: "a/inner/q.ts", to: "a/x.ts", kind: "import", label: "x" }] }
    ]);
  });

  it("retains a declared dependency alongside a separate connection between the same pieces", () => {
    const joined = deriveBoardGraph({ ...board, connections: [
      { from: "A", to: "D", dependency: true, over: "bundled library" },
      { from: "A", to: "D", over: "HTTP" }
    ] }, graph, "boards/test.md");
    expect(joined.wires.filter(w => w.basis === "declared")).toEqual(expect.arrayContaining([
      { from: "A", to: "D", basis: "declared", dependency: true, over: "bundled library", edges: 1, lines: [] },
      { from: "A", to: "D", basis: "declared", over: "HTTP", edges: 1, lines: [] }
    ]));
  });

  it("keeps parallel declarations, coalescing only identical statements regardless of order", () => {
    const pair = { from: "B", to: "A" };
    const connections: Board["connections"] = [
      { ...pair, over: "HTTPS" }, { ...pair, over: "SFTP" }, pair, { ...pair, over: "HTTPS" },
      { ...pair, door: "POST api/x", over: "HTTPS" }, { ...pair, door: "POST api/x", over: "SFTP" },
      { ...pair, dependency: true, over: "HTTPS" }, { ...pair, dependency: true, over: "SFTP" }
    ];
    for (const order of [connections, [...connections].reverse()]) {
      const parsed = parseBoard(renderBoard({ ...board, connections: order }));
      expect(lintBoard(parsed)).toEqual([]);
      expect(parsed.connections).toEqual(order);
      const { wires } = deriveBoardGraph(parsed, graph, "boards/test.md");
      const declared = wires.filter(w => w.basis === "declared");
      expect(declared.map(w => [w.door?.name, w.dependency, w.over])).toEqual([
        [undefined, undefined, undefined], [undefined, undefined, "HTTPS"], [undefined, undefined, "SFTP"],
        [undefined, true, "HTTPS"], [undefined, true, "SFTP"],
        ["POST api/x", undefined, "HTTPS"], ["POST api/x", undefined, "SFTP"]
      ]);
      expect(declared.every(w => w.edges === 1 && w.lines.length === 0)).toBe(true);
      expect(wires.filter(w => w.basis !== "declared")).toEqual(derived.wires.filter(w => w.basis !== "declared"));
    }
  });

  it("reports what the join found wanting, without refusing", () => {
    expect(derived.issues.map((issue) => issue.message)).toEqual([
      "F comes from ../../outside, which is outside the workspace",
      "E has no docs under elsewhere",
      "B to A.GET api/none: A serves no such door"
    ]);
  });

  it("says each name the join of several scans left to none, which two or more files of other scans serve", () => {
    const estate = { ...graph, unjoined: [{ file: "a/Proxy.cs", label: "{urn:a}SvcSoap", opening: "service-contract", candidates: ["b/Svc.asmx.cs", "c/Svc.asmx.cs"] }] };
    expect(deriveBoardGraph(board, estate, "board.md").issues.map((issue) => issue.message).at(-1))
      .toBe("a/Proxy.cs names {urn:a}SvcSoap (service-contract), which 2 files of other scans serve (b/Svc.asmx.cs, c/Svc.asmx.cs): joined to none");
  });

  it("never derives World Map wires from or to document-archetype files", () => {
    const withDocs = deriveLiveDocGraph(
      [
        doc("a/x.ts", {}),
        doc("a/README.md", {
          archetype: "document",
          dependencies: [{ label: "y", link: "../b/y.ts.md", qualifiers: [] }]
        }),
        doc("b/y.ts", {
          dependencies: [{ label: "README", link: "../a/README.md.md", qualifiers: [] }]
        })
      ],
      location
    );
    const simpleBoard: Board = {
      title: "Docs Isolation",
      layer: 3,
      authored: "### Purpose\nX.",
      things: [
        { name: "A", kind: "service", from: "a", serves: [], holds: [] },
        { name: "B", kind: "web", from: "b", serves: [], holds: [] }
      ],
      connections: [],
      legend: [],
      layout: []
    };
    const result = deriveBoardGraph(simpleBoard, withDocs, "board.md");
    expect(result.wires).toEqual([]);
  });

  it("preserves every serving file when two files inside a system serve the same (kind, name) door regardless of filename order", () => {
    const build = (firstFile: string, secondFile: string) => {
      const dupGraph = deriveLiveDocGraph(
        [
          doc(`svc/${firstFile}`, {
            symbols: [{ name: "First", slug: "symbol-first", kind: "method", flags: [], openings: [{ name: "POST api/items", kind: "route" }], references: [], sections: [] }]
          }),
          doc(`svc/${secondFile}`, {
            symbols: [{ name: "Second", slug: "symbol-second", kind: "method", flags: [], openings: [{ name: "POST api/items", kind: "route" }], references: [], sections: [] }]
          })
        ],
        location
      );
      const dupBoard: Board = {
        title: "Duplicates",
        layer: 3,
        authored: "### Purpose\nX.",
        things: [{ name: "Svc", kind: "service", from: "svc", serves: [{ name: "POST api/items", kind: "route" }], holds: [] }],
        connections: [],
        legend: [],
        layout: []
      };
      return deriveBoardGraph(dupBoard, dupGraph, "board.md").things[0].doors;
    };

    expect(build("a.cs", "b.cs")).toEqual([
      { name: "POST api/items", kind: "route", file: "svc/a.cs" },
      { name: "POST api/items", kind: "route", file: "svc/b.cs" }
    ]);
    expect(build("z.cs", "a.cs")).toEqual([
      { name: "POST api/items", kind: "route", file: "svc/a.cs" },
      { name: "POST api/items", kind: "route", file: "svc/z.cs" }
    ]);
  });

  it("carries safe authored links on both scanned and dark unscanned pieces, strips hostile URLs, and never fetches", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    try {
      const linkedBoard: Board = {
        title: "External links",
        layer: 3,
        authored: "### Purpose\nX.",
        things: [
          {
            name: "Scanned",
            kind: "service",
            from: "../a",
            serves: [],
            holds: [],
            links: [
              { label: "Repository (main)", url: "https://example.com/org/scanned" },
              { label: "Bad script", url: "javascript:alert(1)" },
              { label: "Bad UNC", url: "//corp/share" }
            ]
          },
          {
            name: "ThirdPartyVendor",
            kind: "service",
            serves: [],
            holds: [],
            links: [
              { label: "Vendor repo", url: "https://example.com/vendor/api" },
              { label: "Runbook", url: "http://intranet.example.com/runbooks/vendor" },
              { label: "Bad file", url: "file:///etc/passwd" },
              { label: "Bad data", url: "data:text/html,<script>alert(1)</script>" },
              { label: "Bad creds", url: "https://user:pass@example.com/private" },
              { label: "Bad CRLF", url: "https://example.com/x\r\ny" }
            ]
          },
          {
            name: "OnlyHostileLinks",
            kind: "service",
            serves: [],
            holds: [],
            links: [
              { label: "XSS", url: "javascript:alert(1)" },
              { label: "Bidi\u202e", url: "https://example.com/ok" }
            ]
          }
        ],
        connections: [],
        legend: [],
        layout: []
      };

      const derived = deriveBoardGraph(linkedBoard, graph, "boards/test.md");
      const scanned = derived.things.find((entry) => entry.thing.name === "Scanned")!;
      const vendor = derived.things.find((entry) => entry.thing.name === "ThirdPartyVendor")!;
      const onlyHostile = derived.things.find((entry) => entry.thing.name === "OnlyHostileLinks")!;

      expect(scanned.files.length).toBeGreaterThan(0);
      expect(scanned.links).toEqual([{ label: "Repository (main)", url: "https://example.com/org/scanned" }]);

      // Dark third-party primitive has no From folder and zero scanned files, yet carries its safe authored links cleanly.
      expect(vendor.folder).toBeUndefined();
      expect(vendor.files).toEqual([]);
      expect(vendor.doors).toEqual([]);
      expect(vendor.ghosts).toEqual([]);
      expect(vendor.standsOn).toEqual([]);
      expect(vendor.links).toEqual([
        { label: "Vendor repo", url: "https://example.com/vendor/api" },
        { label: "Runbook", url: "http://intranet.example.com/runbooks/vendor" }
      ]);

      // Pieces whose links are all unsafe expose no links property.
      expect(onlyHostile.links).toBeUndefined();
      expect(derived.wires).toEqual([]);
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      fetchSpy.mockRestore();
    }
  });
});
