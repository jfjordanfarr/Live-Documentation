import { describe, expect, it } from "vitest";

import { formatHeld, parseHeld, type Held } from "@live-documentation/engine/live-docs/address";
import type { Board } from "@live-documentation/engine/live-docs/board";
import { declaredWireId, deriveBoardGraph } from "@live-documentation/engine/live-docs/boardGraph";
import { parseLiveDoc, renderLiveDoc, type LiveDoc } from "@live-documentation/engine/live-docs/document";
import { deriveLiveDocGraph } from "@live-documentation/engine/live-docs/graph";

import {
  buildWorldModel,
  focusConnectionIds,
  focusHeld,
  ghostDoorId,
  ghostGroupDoorId,
  heldFocus,
  isSafeExternalUrl,
  offersDoorId,
  onThisBoard,
  pieceFilterAction,
  quietConnections,
  regionsOf,
  roadCrosses,
  sanitizeExternalLinks,
  sliceWorldModel,
  usesDoorId,
  type WorldFocus,
  type WorldModel
} from "./model";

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
    expect(model.pieces.map((piece) => [piece.name, piece.shape, piece.region, piece.files.length, piece.symbols, piece.sealed])).toEqual([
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

  it("tells what is there and was not read from what is only proposed, and keeps the author's words for each", () => {
    const planned: Board = {
      ...board,
      things: [...board.things, { name: "letters", kind: "service", proposed: true, about: "Writes one letter.", serves: [], holds: [] }],
      connections: [...board.connections, { from: "letters", to: "warehouse", over: "read only", proposed: true }]
    };
    const drawn = buildWorldModel(planned, deriveBoardGraph(planned, graph, "board.md"), graph);
    const of = (name: string) => { const { proposed, sealed, about } = drawn.pieces.find((piece) => piece.name === name)!; return { proposed, sealed, about }; };
    expect(of("letters")).toEqual({ proposed: true, sealed: false, about: "Writes one letter." });
    expect(of("warehouse")).toEqual({ proposed: false, sealed: true, about: undefined });
    expect(of("portal")).toEqual({ proposed: false, sealed: false, about: undefined });
    expect(drawn.roads.filter((road) => road.proposed).map((road) => road.id)).toEqual(['letters>warehouse:["to",null,"read only"]']);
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

  it("reveals a focused door's, road's or crossing's own roads, and keeps tokens calm", () => {
    expect([...quietConnections(model, false, false, { kind: "door", id: "offers:gateway:POST api/pay" }, doorRoads)].sort()).toEqual(
      [standsRoad.id, callAcross.id].sort()
    );
    expect([...quietConnections(model, false, false, { kind: "road", id: callAcross.id }, doorRoads)].sort()).toEqual(
      [standsRoad.id, callInside.id].sort()
    );
    expect([...quietConnections(model, false, false, { kind: "crossing", id: model.crossings[0].id }, doorRoads)].sort()).toEqual(
      [standsRoad.id, callInside.id].sort()
    );
    expect([...quietConnections(model, false, false, { kind: "token", id: "pkg:Newtonsoft.Json" }, doorRoads)].sort()).toEqual(
      [standsRoad.id, callAcross.id, callInside.id].sort()
    );
  });

  it("reveals every road touching a focused region's pieces and its region crossings (including standalone crossings)", () => {
    expect([...focusConnectionIds(model, { kind: "region", id: "CLOUD" }, doorRoads)].sort()).toEqual(
      [model.crossings[0].id, standsRoad.id, callAcross.id, callInside.id].sort()
    );
    expect([...quietConnections(model, false, false, { kind: "region", id: "CLOUD" }, doorRoads)]).toEqual([]);

    expect([...focusConnectionIds(model, { kind: "region", id: "INNER" }, doorRoads)].sort()).toEqual([standsRoad.id]);
    expect([...quietConnections(model, false, false, { kind: "region", id: "INNER" }, doorRoads)].sort()).toEqual(
      [callAcross.id, callInside.id].sort()
    );

    expect([...focusConnectionIds(model, { kind: "region", id: "ON-PREM" }, doorRoads)].sort()).toEqual(
      [model.crossings[0].id, callAcross.id].sort()
    );
    expect([...quietConnections(model, false, false, { kind: "region", id: "ON-PREM" }, doorRoads)].sort()).toEqual(
      [standsRoad.id, callInside.id].sort()
    );

    // Standalone declared crossing (no carrying call road) is revealed when focusing either endpoint region, and stays quiet otherwise.
    const standalone = { ...model, roads: [standsRoad, callInside] };
    expect([...quietConnections(standalone, false, false, { kind: "region", id: "CLOUD" })]).toEqual([]);
    expect([...quietConnections(standalone, false, false, { kind: "region", id: "ON-PREM" })].sort()).toEqual(
      [standsRoad.id, callInside.id].sort()
    );
    expect([...quietConnections(standalone, false, false, { kind: "region", id: "INNER" })].sort()).toEqual(
      [model.crossings[0].id, callInside.id].sort()
    );

    expect([...focusConnectionIds(model, { kind: "region", id: "NO-SUCH-REGION" })]).toEqual([]);
  });

  it("keeps stand lines visible when Show Connections is Off while Built on is pressed", () => {
    expect([...quietConnections(model, false, true, null, doorRoads)].sort()).toEqual(
      [callAcross.id, callInside.id].sort()
    );
  });
});

describe("board focus and held address round-trip laws", () => {
  const model = buildWorldModel(board, deriveBoardGraph(board, graph, "board.md"), graph);

  const readHeld = (text: string): Held => {
    const parsed = parseHeld(text);
    if (!parsed.ok) throw new Error(`${JSON.stringify(text)}: ${parsed.reason}`);
    return parsed.value;
  };

  it("spells every focus kind according to the canonical table", () => {
    expect(formatHeld(focusHeld({ kind: "piece", id: "gateway" })!)).toBe("system:gateway");
    expect(formatHeld(focusHeld({ kind: "region", id: "CLOUD" })!)).toBe("region:CLOUD");
    expect(formatHeld(focusHeld({ kind: "token", id: "Newtonsoft.Json@13.0.3" })!)).toBe("token:Newtonsoft.Json@13.0.3");
    expect(formatHeld(focusHeld({ kind: "door", id: offersDoorId("gateway", "POST api/payments") })!)).toBe("door:gateway.POST api/payments");
    expect(formatHeld(focusHeld({ kind: "door", id: offersDoorId("gateway", "from portal") })!)).toBe("door:gateway.from portal");
    expect(formatHeld(focusHeld({ kind: "door", id: usesDoorId("portal", "gateway") })!)).toBe("door:portal>gateway");
    expect(formatHeld(focusHeld({ kind: "door", id: ghostDoorId("gateway", "configuration", "net.tcp://hub.example:8731/PaymentHub") })!))
      .toBe("door:gateway?configuration.net.tcp://hub.example:8731/PaymentHub");
    expect(focusHeld({ kind: "door", id: ghostGroupDoorId("gateway", "W") })).toBeUndefined();

    expect(formatHeld(focusHeld({ kind: "road", id: "hub>contracts::source" })!)).toBe("system:hub -> system:contracts -> source");
    expect(formatHeld(focusHeld({ kind: "road", id: "portal>gateway:POST api/payments:contract" })!))
      .toBe("system:portal -> door:gateway.POST api/payments -> contract");
    expect(formatHeld(focusHeld({ kind: "road", id: "explorer>engine::source:incidental" })!))
      .toBe("system:explorer -> system:engine -> source incidental");
    expect(formatHeld(focusHeld({
      kind: "road",
      id: declaredWireId({ from: "a", to: "b", basis: "declared", edges: 1, lines: [], door: { name: "N" }, over: "https" })
    })!)).toBe("system:a -> door:b.N -> declared over https");
    expect(formatHeld(focusHeld({
      kind: "road",
      id: declaredWireId({ from: "a", to: "b", basis: "declared", edges: 1, lines: [], dependency: true })
    })!)).toBe("system:a -> system:b -> declared depends on");
    expect(formatHeld(focusHeld({
      kind: "crossing",
      id: declaredWireId({ from: "x", to: "y", basis: "declared", edges: 1, lines: [] })
    })!)).toBe("region:x -> region:y -> declared");
  });

  it("satisfies round-trip and non-collision laws across board focuses and awkward ids", () => {
    const modelFocuses: WorldFocus[] = [
      ...model.pieces.map((piece): WorldFocus => ({ kind: "piece", id: piece.name })),
      ...model.regions.map((region): WorldFocus => ({ kind: "region", id: region.name })),
      ...model.tokens.map((token): WorldFocus => ({ kind: "token", id: token.key })),
      ...model.roads.map((road): WorldFocus => ({ kind: "road", id: road.id })),
      ...model.crossings.map((crossing): WorldFocus => ({ kind: "crossing", id: crossing.id })),
      ...model.pieces.flatMap((piece) => [
        ...piece.doors.map((door): WorldFocus => ({ kind: "door", id: offersDoorId(piece.name, door.name) })),
        ...piece.ghosts.map((ghost): WorldFocus => ({ kind: "door", id: ghostDoorId(piece.name, ghost.basis, ghost.label) }))
      ]),
      ...model.roads
        .filter((road) => road.kind === "call")
        .flatMap((road): WorldFocus[] => [
          { kind: "door", id: offersDoorId(road.to, road.door?.name ?? `from ${road.from}`) },
          { kind: "door", id: usesDoorId(road.from, road.to) }
        ])
    ];

    const awkwardFocuses: WorldFocus[] = [
      { kind: "piece", id: "a-" },
      { kind: "region", id: "R-1_" },
      { kind: "door", id: offersDoorId("a-", "net.tcp://host:8731/x") },
      { kind: "door", id: offersDoorId("a-", "api:source") },
      { kind: "door", id: offersDoorId("a-", "x>y?contract.z") },
      { kind: "door", id: offersDoorId("a-", "from b-") },
      { kind: "door", id: usesDoorId("a-", "b-") },
      { kind: "door", id: ghostDoorId("a-", "configuration", "net.tcp://host:8731/x") },
      { kind: "door", id: ghostDoorId("a-", "contract", "POST a -> b") },
      { kind: "road", id: "a->b-:net.tcp://host:8731/x:configuration" },
      { kind: "road", id: "a->b-:api:source:contract" },
      { kind: "road", id: "a->b-:api:source:contract:incidental" },
      { kind: "road", id: "a->b-::source:incidental" },
      { kind: "road", id: declaredWireId({ from: "a-", to: "b-", basis: "declared", edges: 1, lines: [] }) },
      { kind: "road", id: declaredWireId({ from: "a-", to: "b-", basis: "declared", edges: 1, lines: [], over: "IPsec tunnel" }) },
      { kind: "road", id: declaredWireId({ from: "a-", to: "b-", basis: "declared", edges: 1, lines: [], dependency: true, over: "over HTTPS" }) },
      { kind: "road", id: declaredWireId({ from: "a-", to: "b-", basis: "declared", edges: 1, lines: [], door: { name: 'usp_Post:declared:a' }, over: 'ñ & "b"' }) },
      { kind: "crossing", id: declaredWireId({ from: "CLOUD", to: "ON-PREM", basis: "declared", edges: 1, lines: [], over: "IPsec tunnel" }) },
      { kind: "crossing", id: declaredWireId({ from: "CLOUD", to: "ON-PREM", basis: "declared", edges: 1, lines: [], dependency: true, door: { name: "gate:1" }, over: "mTLS" }) }
    ];

    // Deduplicate identical focuses that may arise from overlapping road/piece door lists.
    const unique = new Map<string, WorldFocus>();
    for (const focus of [...modelFocuses, ...awkwardFocuses]) {
      unique.set(`${focus.kind}:${focus.id}`, focus);
    }

    const seenTexts = new Set<string>();
    for (const focus of unique.values()) {
      const held = focusHeld(focus);
      expect(held, `focusHeld(${focus.kind}:${focus.id})`).toBeDefined();
      const text = formatHeld(held!);
      // Law 3: two different focuses never give one text.
      expect(seenTexts.has(text), `collision on ${text}`).toBe(false);
      seenTexts.add(text);
      // Text round-trips cleanly through address/reference parser.
      const reparsed = readHeld(text);
      expect(reparsed, text).toEqual(held);
      // Law 1: heldFocus(focusHeld(f)) is f.
      const back = heldFocus(reparsed);
      expect(back, `heldFocus(${text})`).toEqual(focus);
      // Law 2: formatHeld(focusHeld(heldFocus(h))) is formatHeld(h).
      expect(formatHeld(focusHeld(back!)!), `round-trip ${text}`).toBe(text);
    }
  });

  it("returns undefined for malformed focuses, non-board addresses, crossing: prefixes, and loose references", () => {
    for (const bad of [
      { kind: "piece", id: "bad.name" },
      { kind: "region", id: "" },
      { kind: "token", id: "" },
      { kind: "door", id: "offers:bad.name:x" },
      { kind: "door", id: "offers:gateway:" },
      { kind: "door", id: "uses:portal:bad.name" },
      { kind: "door", id: "ghost:gateway:source:x" },
      { kind: "door", id: "ghost:gateway:contract:" },
      { kind: "door", id: "unknown:gateway:x" },
      { kind: "road", id: "portal>gateway:x:unknown" },
      { kind: "road", id: 'portal>gateway:[ "to", null, null ]' },
      { kind: "crossing", id: "CLOUD>ON-PREM::source" }
    ] as WorldFocus[]) {
      expect(focusHeld(bad), `${bad.kind}:${bad.id}`).toBeUndefined();
    }

    for (const text of [
      "src/app.ts",
      "src/",
      "src/app.ts#Run",
      "internals:src/app.ts",
      "crossing:CLOUD>ON-PREM",
      "system:bad.name",
      "door:gateway",
      "door:portal>bad.name",
      "door:gateway?source.x",
      "door:gateway?contract.",
      "system:portal -> system:gateway",
      "system:portal -> region:CLOUD -> declared",
      "region:CLOUD -> region:ON-PREM -> source",
      "system:portal -> system:gateway -> source extra",
      "system:portal -> system:gateway -> declared bogus",
      "system:portal -> door:portal>gateway -> contract"
    ]) {
      expect(heldFocus(readHeld(text)), text).toBeUndefined();
    }
  });

  it("resolves exact focuses and loose kind-free board references on a live board via onThisBoard", () => {
    const doorIds = new Set<string>([
      offersDoorId("gateway", "POST api/pay"),
      usesDoorId("portal", "gateway"),
      ghostDoorId("gateway", "configuration", "net.tcp://hub.example:8731/PaymentHub")
    ]);
    const callInside = model.roads.find((road) => road.from === "portal" && road.to === "gateway")!;

    expect(onThisBoard(model, doorIds, readHeld("system:gateway"))).toEqual({ outcome: "one", focus: { kind: "piece", id: "gateway" } });
    expect(onThisBoard(model, doorIds, readHeld("system:missing"))).toEqual({ outcome: "not on this board" });
    expect(onThisBoard(model, doorIds, readHeld("region:CLOUD"))).toEqual({ outcome: "one", focus: { kind: "region", id: "CLOUD" } });
    expect(onThisBoard(model, doorIds, readHeld("token:Newtonsoft.Json@13.0.3"))).toEqual({ outcome: "one", focus: { kind: "token", id: "Newtonsoft.Json@13.0.3" } });
    expect(onThisBoard(model, doorIds, readHeld("door:gateway.POST api/pay"))).toEqual({ outcome: "one", focus: { kind: "door", id: offersDoorId("gateway", "POST api/pay") } });
    expect(onThisBoard(model, doorIds, readHeld("door:portal>gateway"))).toEqual({ outcome: "one", focus: { kind: "door", id: usesDoorId("portal", "gateway") } });
    expect(onThisBoard(model, doorIds, readHeld("door:gateway?configuration.net.tcp://hub.example:8731/PaymentHub")))
      .toEqual({ outcome: "one", focus: { kind: "door", id: ghostDoorId("gateway", "configuration", "net.tcp://hub.example:8731/PaymentHub") } });
    expect(onThisBoard(model, doorIds, readHeld("door:gateway.absent"))).toEqual({ outcome: "not on this board" });
    expect(onThisBoard(model, doorIds, readHeld("src/app.ts"))).toEqual({ outcome: "not on this board" });

    // Loose kind-free reference resolves to one when a single road/crossing connects the ends.
    expect(onThisBoard(model, doorIds, readHeld("system:portal -> system:gateway"))).toEqual({
      outcome: "one",
      focus: { kind: "road", id: callInside.id }
    });
    expect(onThisBoard(model, doorIds, readHeld("system:portal -> door:gateway.POST api/pay"))).toEqual({
      outcome: "one",
      focus: { kind: "road", id: callInside.id }
    });
    expect(onThisBoard(model, doorIds, readHeld("region:CLOUD -> region:ON-PREM"))).toEqual({
      outcome: "one",
      focus: { kind: "crossing", id: model.crossings[0].id }
    });
    expect(onThisBoard(model, doorIds, readHeld("system:contracts -> system:portal"))).toEqual({
      outcome: "not on this board"
    });

    // When multiple roads join the same pair, a loose reference offers every matching road.
    const secondRoad = { ...callInside, id: "portal>gateway::source", basis: "source" as const, door: undefined };
    const multiModel = { ...model, roads: [...model.roads, secondRoad] };
    expect(onThisBoard(multiModel, doorIds, readHeld("system:portal -> system:gateway"))).toEqual({
      outcome: "several",
      candidates: [{ kind: "road", id: callInside.id }, { kind: "road", id: secondRoad.id }]
    });
    // Narrowing to the door singles out the door-bearing road.
    expect(onThisBoard(multiModel, doorIds, readHeld("system:portal -> door:gateway.POST api/pay"))).toEqual({
      outcome: "one",
      focus: { kind: "road", id: callInside.id }
    });
  });
});

describe("external board links", () => {
  it("accepts clean http/https links and rejects unsafe schemes, credentials, and control characters", () => {
    expect(isSafeExternalUrl("https://github.com/org/repo")).toBe(true);
    expect(isSafeExternalUrl("http://docs.internal.example/runbook")).toBe(true);
    expect(isSafeExternalUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeExternalUrl("data:text/html,<script>alert(1)</script>")).toBe(false);
    expect(isSafeExternalUrl("file:///etc/passwd")).toBe(false);
    expect(isSafeExternalUrl("https://user:secret@github.com/org/repo")).toBe(false);
    expect(isSafeExternalUrl("https://github.com/org/repo\nLocation: evil")).toBe(false);

    expect(sanitizeExternalLinks([
      { label: "Repository", url: "https://github.com/org/repo" },
      { label: "Bad JS", url: "javascript:void(0)" },
      { label: "   ", url: "https://example.com" },
      { label: "Runbook", url: "http://runbooks.example/payments" }
    ])).toEqual([
      { label: "Repository", url: "https://github.com/org/repo" },
      { label: "Runbook", url: "http://runbooks.example/payments" }
    ]);
  });

  it("carries safe authored links onto both scanned pieces and sealed third-party pieces", () => {
    const withLinks: Board = {
      ...board,
      things: board.things.map((thing) => {
        if (thing.name === "portal") {
          return { ...thing, links: [{ label: "Portal repo", url: "https://github.com/org/portal" }] };
        }
        if (thing.name === "warehouse") {
          return {
            ...thing,
            links: [
              { label: "SQL Server docs", url: "https://learn.microsoft.com/sql/" },
              { label: "Unsafe", url: "javascript:alert(1)" }
            ]
          };
        }
        return thing;
      })
    };
    const model = buildWorldModel(withLinks, deriveBoardGraph(withLinks, graph, "board.md"), graph);
    expect(model.pieces.find((p) => p.name === "portal")?.links).toEqual([
      { label: "Portal repo", url: "https://github.com/org/portal" }
    ]);
    const warehouse = model.pieces.find((p) => p.name === "warehouse");
    expect(warehouse?.sealed).toBe(true);
    expect(warehouse?.links).toEqual([
      { label: "SQL Server docs", url: "https://learn.microsoft.com/sql/" }
    ]);
    expect(model.pieces.find((p) => p.name === "gateway")?.links).toBeUndefined();
  });

  it("carries safe authored links onto regions while stripping unsafe URLs", () => {
    const withRegionLinks: Board = {
      ...board,
      things: board.things.map((thing) => (
        thing.name === "CLOUD"
          ? {
            ...thing,
            links: [
              { label: "Cloud ops", url: "https://example.com/wiki/cloud-ops" },
              { label: "Bad link", url: "javascript:alert(1)" }
            ]
          }
          : thing
      ))
    };
    const model = buildWorldModel(withRegionLinks, deriveBoardGraph(withRegionLinks, graph, "board.md"), graph);
    expect(model.regions.find((r) => r.name === "CLOUD")?.links).toEqual([
      { label: "Cloud ops", url: "https://example.com/wiki/cloud-ops" }
    ]);
    expect(model.regions.find((r) => r.name === "ON-PREM")?.links).toBeUndefined();
  });
});

describe("sliceWorldModel derived board subsets", () => {
  const full = buildWorldModel(board, deriveBoardGraph(board, graph, "board.md"), graph);

  it("derives region-only slices, prunes empty regions, and reports honest boundary roads", () => {
    const sliced = sliceWorldModel(full, { of: ["region:CLOUD"], show: "only" });
    expect(sliced.totalCount).toBe(5);
    expect(sliced.shownCount).toBe(3);
    expect(sliced.hiddenCount).toBe(2);
    expect(sliced.model.pieces.map((p) => p.name)).toEqual(["portal", "gateway", "contracts"]);
    expect(sliced.model.regions.map((r) => r.name)).toEqual(["CLOUD", "INNER"]);
    expect(sliced.model.crossings).toEqual([]);
    expect(sliced.model.positions.get("portal")).toEqual([1, 1]);
    expect(sliced.boundaryRoads).toHaveLength(1);
    expect(sliced.boundaryRoads[0]).toMatchObject({ inside: "gateway", outside: "warehouse", direction: "outgoing" });
  });

  it("walks directed uses and usedBy closures accurately", () => {
    const uses = sliceWorldModel(full, { of: ["system:portal"], show: "uses" });
    expect(uses.model.pieces.map((p) => p.name)).toEqual(["portal", "gateway", "contracts", "warehouse"]);
    expect(uses.hiddenCount).toBe(1);
    expect(uses.boundaryRoads).toEqual([]);

    const usedBy = sliceWorldModel(full, { of: ["warehouse"], show: "usedBy" });
    expect(usedBy.model.pieces.map((p) => p.name)).toEqual(["portal", "gateway", "warehouse"]);
    expect(usedBy.hiddenCount).toBe(2);
    expect(usedBy.model.regions.map((r) => r.name)).toEqual(["CLOUD", "ON-PREM"]);
    expect(usedBy.boundaryRoads).toHaveLength(1);
    expect(usedBy.boundaryRoads[0]).toMatchObject({ inside: "gateway", outside: "contracts", direction: "outgoing" });
  });

  it("computes bidirectional closure without sideways bleed through a shared hub", () => {
    const hubModel: WorldModel = {
      title: "Hub",
      pieces: ["clientA", "clientB", "hub", "db", "isolated"].map((name) => ({
        name, shape: "cube", files: [], doors: [], standsOn: [], ghosts: [], symbols: 0, proposed: false, sealed: false
      })),
      regions: [],
      roads: [
        { id: "clientA>hub", from: "clientA", to: "hub", kind: "call", basis: "contract", count: 1, lines: [] },
        { id: "clientB>hub", from: "clientB", to: "hub", kind: "call", basis: "contract", count: 1, lines: [] },
        { id: "hub>db", from: "hub", to: "db", kind: "call", basis: "contract", count: 1, lines: [] }
      ],
      crossings: [],
      tokens: [],
      positions: new Map([["clientA", [0, 0]], ["hub", [2, 0]], ["db", [4, 0]]]),
      issues: []
    };
    const both = sliceWorldModel(hubModel, { of: ["clientA"], show: "both" });
    expect(both.model.pieces.map((p) => p.name)).toEqual(["clientA", "hub", "db"]);
    expect(both.hiddenCount).toBe(2);
    expect(both.boundaryRoads).toHaveLength(1);
    expect(both.boundaryRoads[0]).toMatchObject({ inside: "hub", outside: "clientB", direction: "incoming" });
  });

  it("reports shownCount 0 cleanly when no seed matches the board", () => {
    const empty = sliceWorldModel(full, { of: ["system:nonexistent"], show: "both" });
    expect(empty.shownCount).toBe(0);
    expect(empty.hiddenCount).toBe(full.pieces.length);
  });

  it("picks Only connected, Filter connections (uses/usedBy), or hides the button cleanly by piece reachability", () => {
    // Chain portal -> gateway -> {contracts, hub -> oracle} (all 5 systems connected through portal and gateway).
    const chain: WorldModel = {
      title: "Chain",
      pieces: ["portal", "gateway", "contracts", "hub", "oracle"].map((name) => ({
        name, shape: "cube", files: [], doors: [], standsOn: [], ghosts: [], symbols: 0, proposed: false, sealed: false
      })),
      regions: [],
      roads: [
        { id: "portal>gateway", from: "portal", to: "gateway", kind: "call", basis: "contract", count: 1, lines: [] },
        { id: "gateway>contracts", from: "gateway", to: "contracts", kind: "stands", basis: "source", count: 1, lines: [] },
        { id: "gateway>hub", from: "gateway", to: "hub", kind: "call", basis: "contract", count: 1, lines: [] },
        { id: "hub>oracle", from: "hub", to: "oracle", kind: "call", basis: "contract", count: 1, lines: [] }
      ],
      crossings: [],
      tokens: [],
      positions: new Map(),
      issues: []
    };
    // Root entry `portal`: both=5, uses=5, usedBy=1 -> hidden (no no-op filter button).
    expect(pieceFilterAction(chain, "portal")).toBeNull();
    // Middle hub `gateway`: both=5, uses=4 (<5 and >1) -> Filter connections (uses).
    expect(pieceFilterAction(chain, "gateway")).toEqual({ label: "Filter connections", show: "uses" });
    // Branch leaf `contracts`: both=3 (<5) -> Only connected (both).
    expect(pieceFilterAction(chain, "contracts")).toEqual({ label: "Only connected", show: "both" });
    // Downstream sink `oracle`: both=4 (<5, excludes contracts) -> Only connected (both).
    expect(pieceFilterAction(chain, "oracle")).toEqual({ label: "Only connected", show: "both" });
  });
});
