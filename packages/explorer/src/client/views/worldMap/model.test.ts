import { describe, expect, it } from "vitest";

import type { Board } from "@live-documentation/engine/live-docs/board";
import { deriveBoardGraph } from "@live-documentation/engine/live-docs/boardGraph";
import { parseLiveDoc, renderLiveDoc, type LiveDoc } from "@live-documentation/engine/live-docs/document";
import { deriveLiveDocGraph } from "@live-documentation/engine/live-docs/graph";

import { buildWorldModel, quietConnections, regionsOf, roadCrosses } from "./model";

const location = { root: ".live-documentation", extension: ".md" };

function doc(codePath: string, parts: Partial<LiveDoc>): { docPath: string; doc: LiveDoc } {
  const text = renderLiveDoc({ codePath, layer: 4, archetype: "implementation", entries: [], authored: "### Purpose\nX.\n\n### Notes\nNone.", symbols: [], dependencies: [], ...parts });
  return { docPath: `${location.root}/${codePath}${location.extension}`, doc: parseLiveDoc(text) };
}

const graph = deriveLiveDocGraph(
  [
    doc("portal/p.js", { dependencies: [{ label: "g.POST api/pay", link: "../gateway/g.cs.md#symbol-post-apipay", qualifiers: ["contract"] }] }),
    doc("portal/portal.csproj", { symbols: [{ name: "Portal", slug: "symbol-portal", kind: "web", flags: [], references: [], sections: [] }], dependencies: [{ label: "Newtonsoft.Json@13.0.3", symbols: [], qualifiers: [] }, { label: "System.Web", symbols: [], qualifiers: [] }] }),
    doc("gateway/g.cs", { symbols: [{ name: "POST api/pay", slug: "symbol-post-apipay", kind: "route", flags: [], references: [], sections: [] }], dependencies: [{ label: "c", link: "../contracts/c.cs.md", qualifiers: [] }] }),
    doc("gateway/gateway.csproj", { symbols: [{ name: "Gateway", slug: "symbol-gateway", kind: "web", flags: [], references: [], sections: [] }], dependencies: [{ label: "Newtonsoft.Json@13.0.3", symbols: [], qualifiers: [] }] }),
    doc("gateway/Web.config", { dependencies: [{ label: "net.tcp://hub.example:8731/PaymentHub", qualifiers: ["configuration"] }] }),
    doc("contracts/c.cs", { symbols: [{ name: "IPay", slug: "symbol-ipay", kind: "interface", flags: [], references: [], sections: [] }] })
  ],
  location
);

const board: Board = {
  title: "Test estate",
  layer: 3,
  authored: "### Purpose\nX.",
  things: [
    { name: "CLOUD", kind: "cloud", serves: [], holds: ["portal", "gateway", "INNER"] },
    { name: "INNER", kind: "office", serves: [], holds: ["contracts"] },
    { name: "ON-PREM", kind: "on-prem", serves: [], holds: ["warehouse"] },
    { name: "portal", kind: "web", from: "portal", serves: [], holds: [] },
    { name: "gateway", kind: "web", from: "gateway", serves: [], holds: [] },
    { name: "contracts", kind: "library", from: "contracts", serves: [], holds: [] },
    { name: "warehouse", kind: "database", serves: [{ name: "usp_Post", kind: "procedure" }], holds: [] },
    { name: "someone", kind: "person", serves: [], holds: [] }
  ],
  connections: [
    { from: "CLOUD", to: "ON-PREM", over: "VPN" },
    { from: "gateway", to: "warehouse", door: "usp_Post" },
    { from: "someone", to: "CLOUD" }
  ],
  legend: [{ kind: "office", as: "violet" }],
  layout: [{ name: "portal", x: 1, y: 1 }, { name: "CLOUD", x: 0, y: 0 }]
};

describe("buildWorldModel", () => {
  const model = buildWorldModel(board, deriveBoardGraph(board, graph, "board.md"), graph);

  it("makes regions of the things that hold things, nested, with their pieces at every depth", () => {
    expect(model.regions.map((region) => [region.name, region.tint, region.parent, region.depth, region.pieces])).toEqual([
      ["CLOUD", "blue", undefined, 0, ["portal", "gateway", "contracts"]],
      ["INNER", "violet", "CLOUD", 1, ["contracts"]],
      ["ON-PREM", "orange", undefined, 0, ["warehouse"]]
    ]);
  });

  it("makes pieces of the rest, shaped by the legend, counted from their docs", () => {
    expect(model.pieces.map((piece) => [piece.name, piece.shape, piece.region, piece.files.length, piece.symbols, piece.imagined])).toEqual([
      ["portal", "cube", "CLOUD", 2, 1, false],
      ["gateway", "cube", "CLOUD", 3, 2, false],
      ["contracts", "tile", "INNER", 1, 1, false],
      ["warehouse", "drum", "ON-PREM", 0, 0, true],
      ["someone", "figure", undefined, 0, 0, true]
    ]);
    expect(model.pieces.find((piece) => piece.name === "gateway")?.doors).toEqual([{ name: "POST api/pay", kind: "route", file: "gateway/g.cs" }]);
    expect(model.pieces.find((piece) => piece.name === "contracts")?.files).toEqual(["contracts/c.cs"]);
    expect(model.pieces.find((piece) => piece.name === "portal")?.standsOn.map((item) => item.label)).toEqual(["Newtonsoft.Json@13.0.3", "System.Web"]);
  });

  it("gives a piece its ghosts, what its files call that nothing on the board serves", () => {
    expect(model.pieces.find((piece) => piece.name === "gateway")?.ghosts).toEqual([{ label: "net.tcp://hub.example:8731/PaymentHub", basis: "configuration", files: ["gateway/Web.config"] }]);
    expect(model.pieces.find((piece) => piece.name === "portal")?.ghosts).toEqual([]);
  });

  it("keeps sample evidence inside a root piece and out of its external doors", () => {
    const root: Board = {
      ...board, things: [{ name: "app", from: ".", serves: [], holds: [] }], connections: [], layout: []
    };
    const joined = deriveBoardGraph(root, graph, "board.md", ["gateway"]);
    const [app] = buildWorldModel(root, joined, graph).pieces;
    expect(app.folder).toBe("");
    expect(app.files).toContain("gateway/g.cs");
    expect(app.doors).toEqual([]);
    expect(app.ghosts).toEqual([]);
    expect(app.incidental?.doors).toEqual([{ name: "POST api/pay", kind: "route", file: "gateway/g.cs" }]);
    expect(app.incidental?.ghosts[0].files).toEqual(["gateway/Web.config"]);
    expect(app.incidental?.standsOn[0].manifest).toBe("gateway/gateway.csproj");
  });

  it("keeps references from a sample distinct without mounting a service on the host", () => {
    const plan: Board = {
      ...board, things: [{ name: "app", from: ".", serves: [], holds: [] }, board.things[4]], connections: [], layout: []
    };
    const joined = deriveBoardGraph(plan, graph, "board.md", ["portal"]);
    const { roads } = buildWorldModel(plan, joined, graph);
    expect(roads.find(road => road.from === "app")).toMatchObject({
      id: "app>gateway:POST api/pay:contract:incidental", kind: "stands", incidental: true,
      lines: [{ from: "portal/p.js", to: "gateway/g.cs" }]
    });
  });

  it("makes roads in the air of calls and on the board of what stands on what, and crossings of declared connections between regions", () => {
    expect(model.roads.map((road) => [road.from, road.to, road.kind, road.door?.name, road.basis, road.count])).toEqual([
      ["gateway", "contracts", "stands", undefined, "source", 1],
      ["gateway", "warehouse", "call", "usp_Post", "declared", 1],
      ["portal", "gateway", "call", "POST api/pay", "contract", 1]
    ]);
    expect(model.crossings).toEqual([{ id: expect.any(String), from: "CLOUD", to: "ON-PREM", over: "VPN" }]);
    expect(model.issues).toEqual(["someone to CLOUD joins a thing and a region, which is not drawn yet"]);
  });

  it("keeps an authored dependency on the ground without inventing a pair of files", () => {
    const plan: Board = { ...board, connections: [{ from: "warehouse", to: "contracts", dependency: true }] };
    const joined = deriveBoardGraph(plan, graph, "board.md");
    const declared = buildWorldModel(plan, joined, graph).roads.filter(road => road.basis === "declared");
    expect(declared).toMatchObject([{ from: "warehouse", to: "contracts", kind: "stands", lines: [] }]);
  });

  it("gives each declared destination and transport its own pin, even on the same regional boundary", () => {
    const pair = { from: "gateway", to: "warehouse" };
    const crossing = { from: "CLOUD", to: "ON-PREM" };
    const connections: Board["connections"] = [
      pair, { ...pair, over: "HTTPS" }, { ...pair, over: "SFTP" },
      { ...pair, dependency: true, over: "HTTPS" }, { ...pair, dependency: true, over: "SFTP" },
      { ...pair, door: "usp_Post", over: 'a:declared:ñ & "b"' },
      { ...pair, door: "usp_Post:declared:a", over: 'ñ & "b"' },
      { ...crossing, over: "VPN" }, { ...crossing, over: "IPsec tunnel" }
    ];
    // Join the statements one at a time so a lost wire in the join cannot conceal a pin collision here.
    const joined = deriveBoardGraph(board, graph, "board.md");
    const wires = connections.map(connection =>
      deriveBoardGraph({ ...board, connections: [connection] }, graph, "board.md").wires.find(w => w.basis === "declared")!
    );
    const view = buildWorldModel(board, { ...joined, wires }, graph);
    const ids = [...view.roads, ...view.crossings].map(w => w.id);
    expect(new Set(ids).size).toBe(connections.length);
    for (const [index, wire] of wires.entries()) {
      const alone = buildWorldModel(board, { ...joined, wires: [wire] }, graph);
      expect([...alone.roads, ...alone.crossings][0].id).toBe(ids[index]);
    }
    expect(quietConnections(view, false, false, null).size).toBe(view.roads.length);
  });

  it("makes a token of what two or more pieces stand on", () => {
    expect(model.tokens).toEqual([{ key: "Newtonsoft.Json@13.0.3", label: "Newtonsoft.Json@13.0.3", kind: "package", users: ["portal", "gateway"] }]);
  });

  it("keeps the layout's positions for pieces only", () => {
    expect([...model.positions.entries()]).toEqual([["portal", [1, 1]]]);
  });

  it("lists a piece's regions nearest first", () => {
    expect(regionsOf(model, "contracts").map((region) => region.name)).toEqual(["INNER", "CLOUD"]);
    expect(regionsOf(model, "someone")).toEqual([]);
  });

  it("tells whether a road crosses between two regions", () => {
    const crossing = model.crossings[0];
    const callAcross = model.roads.find((road) => road.from === "gateway" && road.to === "warehouse")!;
    const callInside = model.roads.find((road) => road.from === "portal" && road.to === "gateway")!;
    expect(roadCrosses(model, callAcross, crossing)).toBe(true);
    expect(roadCrosses(model, callInside, crossing)).toBe(false);
  });
});

describe("quietConnections", () => {
  const model = buildWorldModel(board, deriveBoardGraph(board, graph, "board.md"), graph);
  const standsRoad = model.roads.find((road) => road.kind === "stands")!;
  const callAcross = model.roads.find((road) => road.from === "gateway" && road.to === "warehouse")!;
  const callInside = model.roads.find((road) => road.from === "portal" && road.to === "gateway")!;
  const doorRoads = new Map<string, readonly string[]>([["offers:gateway:POST api/pay", [callInside.id]]]);

  it("draws every road and crossing when Show Connections is On", () => {
    expect([...quietConnections(model, true, false, null, doorRoads)]).toEqual([]);
    expect([...quietConnections(model, true, true, { kind: "piece", id: "portal" }, doorRoads)]).toEqual([]);
  });

  it("hides every road when Show Connections is Off at rest, without double-counting crossings already carried by a call", () => {
    // CLOUD>ON-PREM is carried by gateway>warehouse, so only the three roads are quiet (exact count = 3).
    expect([...quietConnections(model, false, false, null, doorRoads)].sort()).toEqual(
      [standsRoad.id, callAcross.id, callInside.id].sort()
    );
  });

  it("also hides a standalone declared crossing that no call road carries", () => {
    const standalone = { ...model, roads: [standsRoad, callInside] };
    expect([...quietConnections(standalone, false, false, null)].sort()).toEqual(
      [model.crossings[0].id, standsRoad.id, callInside.id].sort()
    );
  });

  it("reveals only the focused piece's own roads when Show Connections is Off, including shared-library stand lines", () => {
    // Hovering or pinning contracts (a shared library) reveals its stand line and leaves call roads hidden.
    expect([...quietConnections(model, false, false, { kind: "piece", id: "contracts" }, doorRoads)].sort()).toEqual(
      [callAcross.id, callInside.id].sort()
    );
    // Hovering or pinning portal reveals only portal>gateway.
    expect([...quietConnections(model, false, false, { kind: "piece", id: "portal" }, doorRoads)].sort()).toEqual(
      [standsRoad.id, callAcross.id].sort()
    );
  });

  it("keeps earlier hops' roads un-quiet across a multi-pin trail so hop dimming never snaps prior context off", () => {
    // Trail [portal, contracts]: portal>gateway and gateway>contracts stay un-quiet; gateway>warehouse remains hidden.
    expect([...quietConnections(model, false, false, [{ kind: "piece", id: "portal" }, { kind: "piece", id: "contracts" }], doorRoads)].sort()).toEqual(
      [callAcross.id]
    );
  });

  it("reveals a focused door's, road's or crossing's own roads, and keeps regions/tokens calm", () => {
    expect([...quietConnections(model, false, false, { kind: "door", id: "offers:gateway:POST api/pay" }, doorRoads)].sort()).toEqual(
      [standsRoad.id, callAcross.id].sort()
    );
    expect([...quietConnections(model, false, false, { kind: "road", id: callAcross.id }, doorRoads)].sort()).toEqual(
      [standsRoad.id, callInside.id].sort()
    );
    expect([...quietConnections(model, false, false, { kind: "crossing", id: model.crossings[0].id }, doorRoads)].sort()).toEqual(
      [standsRoad.id, callInside.id].sort()
    );
    expect([...quietConnections(model, false, false, { kind: "region", id: "CLOUD" }, doorRoads)].sort()).toEqual(
      [standsRoad.id, callAcross.id, callInside.id].sort()
    );
  });

  it("keeps stand lines visible when Show Connections is Off while Built on is pressed", () => {
    expect([...quietConnections(model, false, true, null, doorRoads)].sort()).toEqual(
      [callAcross.id, callInside.id].sort()
    );
  });
});
