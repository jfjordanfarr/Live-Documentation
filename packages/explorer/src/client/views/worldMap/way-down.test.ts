/** Check what survives entry from a board into a folder, a doorway or the files behind a wire. */
import { describe, expect, it } from "vitest";

import type { GraphFile, LiveDocGraph } from "@live-documentation/engine/live-docs/graph";

import type { WorldPiece, WorldRoad } from "./model";
import {
  WAY_DOWN_CARDS,
  heldFiles,
  resolveDoorAddress,
  resolveDoorSymbol,
  resolveDoorTarget,
  resolveWindowExit,
  resolveWorldThingEntry,
  selectedWindowDoor,
  wireEndsOf,
  wireFilesOf
} from "./way-down";

/** A wire as the board's join gives it: who calls or stands on whom, and the file-level edges behind it, caller first. */
function road(from: string, to: string, kind: WorldRoad["kind"], lines: Array<[string, string]>): WorldRoad {
  return { id: `${from}>${to}:${kind}`, from, to, kind, basis: kind === "call" ? "contract" : "source", count: lines.length, lines: lines.map(([a, b]) => ({ from: a, to: b, kind: "import", label: "" })) };
}

// The estate's hub as the join reads it: called by the gateway and calling the payment service through one
// configuration file, and standing on the shared contracts through three files.
const estate = {
  roads: [
    road("gateway", "contracts", "stands", [["Gateway/Wcf/HubProxy.cs", "Contracts/IPaymentHub.cs"]]),
    road("gateway", "hub", "call", [["Gateway/Web.config", "Hub/App.config"]]),
    road("hub", "contracts", "stands", [
      ["Hub/App.config", "Contracts/IPaymentHub.cs"],
      ["Hub/Hub.csproj", "Contracts/Contracts.csproj"],
      ["Hub/PaymentHub.cs", "Contracts/IPaymentHub.cs"],
      ["Hub/PaymentHub.cs", "Contracts/PaymentQuery.cs"],
      ["Hub/PaymentHub.cs", "Contracts/PaymentRequest.cs"]
    ]),
    road("hub", "payments", "call", [["Hub/App.config", "PaymentService/App.config"]]),
    road("portal", "gateway", "call", [["Portal/Services/GatewayClient.cs", "Gateway/Controllers/PaymentsController.cs"]]),
    road("action", "hub", "call", [])
  ]
};

describe("the files that carry a thing's wires", () => {
  it("are the thing's own ends of its calls: what it serves and what it calls with, each once", () => {
    // Hub/App.config both serves the gateway's call and makes the call to the payment service: one file, named once.
    // What the hub stands on, the contracts, is not a call and brings no file while a call does.
    expect(wireFilesOf(estate, "hub")).toEqual(["Hub/App.config"]);
  });

  it("keeps a host’s samples reachable by their own wire without choosing them when entering the host", () => {
    const sample: WorldRoad = { ...estate.roads[1], incidental: true };
    const roads = [sample, estate.roads[0]];
    expect(wireFilesOf({ roads }, "gateway")).toEqual(["Gateway/Wcf/HubProxy.cs"]);
    expect(wireEndsOf(sample)).toEqual(["Gateway/Web.config", "Hub/App.config"]);
  });

  it("never name a file of another thing", () => {
    for (const thing of ["hub", "gateway", "portal", "contracts", "payments"]) {
      const folder = { hub: "Hub/", gateway: "Gateway/", portal: "Portal/", contracts: "Contracts/", payments: "PaymentService/" }[thing]!;
      expect(wireFilesOf(estate, thing).filter((file) => !file.startsWith(folder)), thing).toEqual([]);
    }
  });

  it("take one file for each wire before a second for any", () => {
    // The gateway: its call to the hub, then the portal's call that it serves.
    expect(wireFilesOf(estate, "gateway")).toEqual(["Gateway/Web.config", "Gateway/Controllers/PaymentsController.cs"]);
    // A thing with two files on one wire and one on another takes the other wire's file before the first's second.
    const two = { roads: [road("a", "b", "call", [["a/one.cs", "b/x.cs"], ["a/one.cs", "b/y.cs"], ["a/two.cs", "b/x.cs"]]), road("c", "a", "call", [["c/z.cs", "a/three.cs"]])] };
    expect(wireFilesOf(two, "a")).toEqual(["a/one.cs", "a/three.cs", "a/two.cs"]);
  });

  it("are, for a thing no call touches, the files others stand on and the files that stand on others'", () => {
    // Within a wire the file behind most of its edges comes first: PaymentHub.cs carries three of the five.
    const stands = { roads: [estate.roads[2]] };
    expect(wireFilesOf(stands, "hub")).toEqual(["Hub/PaymentHub.cs", "Hub/App.config", "Hub/Hub.csproj"]);
    // The contracts serve two things, both first through the same file, which is named once.
    expect(wireFilesOf(estate, "contracts")).toEqual(["Contracts/IPaymentHub.cs", "Contracts/Contracts.csproj", "Contracts/PaymentQuery.cs", "Contracts/PaymentRequest.cs"]);
  });

  it("are none for a thing whose wires are only declared, or that has none", () => {
    expect(wireFilesOf(estate, "action")).toEqual([]);
    expect(wireFilesOf(estate, "oracle")).toEqual([]);
  });
});

describe("the files at a wire's two ends", () => {
  it("are the file that calls and the file that serves, pair by pair, each once", () => {
    expect(wireEndsOf(estate.roads[1])).toEqual(["Gateway/Web.config", "Hub/App.config"]);
    expect(wireEndsOf(estate.roads[2])).toEqual([
      "Hub/App.config", "Contracts/IPaymentHub.cs", "Hub/Hub.csproj", "Contracts/Contracts.csproj", "Hub/PaymentHub.cs", "Contracts/PaymentQuery.cs", "Contracts/PaymentRequest.cs"
    ]);
    expect(wireEndsOf(estate.roads[5])).toEqual([]);
  });
});

describe("what one way down pins", () => {
  // Each file's neighbours: the files a line joins to it, which the Local Map draws beside it once it is pinned.
  const neighbours: Record<string, string[]> = {
    light: ["n1", "n2"],
    shared: ["n2", "n3"],
    hub: Array.from({ length: 30 }, (_, index) => `h${index}`),
    late: ["n4"]
  };
  const of = (file: string): string[] => neighbours[file] ?? [];

  it("is every file where the cards they bring are few", () => {
    expect(heldFiles(["light", "shared"], of)).toEqual({ files: ["light", "shared"], total: 2 });
    expect(heldFiles([], of)).toEqual({ files: [], total: 0 });
  });

  it("counts the cards a file brings, itself and its neighbours, each once", () => {
    // light, n1, n2; then shared and n3, n2 being there already: five cards.
    expect(heldFiles(["light", "shared", "late"], of, 0, 5).files).toEqual(["light", "shared"]);
    expect(heldFiles(["light", "shared", "late"], of, 0, 7).files).toEqual(["light", "shared", "late"]);
  });

  it("passes over a file that would overrun the picture for the next that fits, and says how many there were", () => {
    const held = heldFiles(["light", "hub", "late"], of);
    expect(held.files).toEqual(["light", "late"]);
    expect(held.total).toBe(3);
    expect(WAY_DOWN_CARDS).toBeLessThan(31);
  });

  it("passes over a much-used first file too, and pins it alone only where nothing fits, so that no way down arrives with nothing", () => {
    // Pinned first whatever it brought, this repository's engine opened with one file of forty-six and forty-three cards.
    expect(heldFiles(["hub", "light"], of).files).toEqual(["light"]);
    expect(heldFiles(["hub"], of)).toEqual({ files: ["hub"], total: 1 });
    expect(heldFiles(["hub", "light"], of, 0, 2).files).toEqual(["hub"]);
  });

  it("pins a wire's first two whatever they bring: the file that calls and the file that serves", () => {
    expect(heldFiles(["hub", "shared", "light"], of, 2).files).toEqual(["hub", "shared"]);
  });
});

function graphFile(codePath: string, symbols: GraphFile["symbols"]): GraphFile {
  return {
    codePath,
    entries: [],
    authored: "",
    symbols,
    dependencies: [],
    edges: [],
    outbound: [],
    inbound: []
  };
}

function symbol(
  name: string,
  kind: string,
  openings?: Array<{ name: string; kind: string }>
): GraphFile["symbols"][number] {
  return {
    name,
    kind,
    flags: [],
    ...(openings ? { openings } : {}),
    references: [],
    sections: []
  };
}

describe("resolving a World Map door to its declaring symbol and file", () => {
  const controller = graphFile("Gateway/Controllers/PaymentsController.cs", [
    symbol("PaymentsController", "class"),
    symbol("Post", "method", [{ name: "POST api/payments", kind: "route" }]),
    symbol("Get", "method", [{ name: "GET api/payments/{paymentId}", kind: "route" }])
  ]);
  const hubService = graphFile("Hub/PaymentHub.cs", [
    symbol("PaymentHub", "class", [{ name: "{http://estate.example/payments/hub}IPaymentHub", kind: "service-contract" }]),
    symbol("PostPayment", "method")
  ]);
  const hubConfig = graphFile("Hub/App.config", [
    symbol("Estate.Hub.PaymentHub", "service"),
    symbol("net.tcp://hub.onprem.example:8731/PaymentHub", "address")
  ]);
  const storedProc = graphFile("Database/SqlServer/dbo.usp_PostPayment.sql", [
    symbol("dbo.usp_PostPayment", "procedure")
  ]);
  const overloaded = graphFile("Api/OverloadsController.cs", [
    symbol("Send (method overload 1)", "method", [{ name: "POST api/send", kind: "route" }]),
    symbol("Send (method overload 2)", "method", [{ name: "POST api/send/batch", kind: "route" }])
  ]);
  const caller = graphFile("Portal/Services/GatewayClient.cs", [symbol("GatewayClient (class)", "class")]);
  const graph: Pick<LiveDocGraph, "files"> = {
    files: {
      [controller.codePath]: controller,
      [hubService.codePath]: hubService,
      [hubConfig.codePath]: hubConfig,
      [storedProc.codePath]: storedProc,
      [overloaded.codePath]: overloaded,
      [caller.codePath]: caller
    }
  };

  it("matches symbol-attached openings (routes, WCF contracts, overloaded methods) to their real declaring symbol", () => {
    expect(resolveDoorSymbol(controller, "POST api/payments", "route")).toBe("Post");
    expect(resolveDoorSymbol(controller, "GET api/payments/{paymentId}", "route")).toBe("Get");
    expect(resolveDoorSymbol(hubService, "{http://estate.example/payments/hub}IPaymentHub", "service-contract")).toBe("PaymentHub");
    expect(resolveDoorSymbol(overloaded, "POST api/send/batch", "route")).toBe("Send (method overload 2)");
  });

  it("names no row when two rows of one file serve the same door, whichever comes first in the file", () => {
    // Two methods of one controller each serve POST api/test. Before 2026-12-16 the first in file order was taken,
    // so reversing the two rows changed the answer from First to Second.
    const first = symbol("First", "method", [{ name: "POST api/test", kind: "route" }]);
    const second = symbol("Second", "method", [{ name: "POST api/test", kind: "route" }]);
    const other = symbol("Third", "method", [{ name: "GET api/test", kind: "route" }]);
    for (const rows of [[first, second, other], [second, first, other], [other, second, first]]) {
      const twice = graphFile("Api/TestController.cs", rows);
      expect(resolveDoorSymbol(twice, "POST api/test", "route")).toBeUndefined();
      expect(resolveDoorSymbol(twice, "POST api/test")).toBeUndefined();
      expect(resolveDoorSymbol(twice, "GET api/test", "route")).toBe("Third");
    }
    // The door's own kind still decides between a route and another opening of the same name.
    const mixed = graphFile("Api/Mixed.cs", [
      symbol("Listen", "method", [{ name: "payments", kind: "address" }]),
      symbol("Serve", "method", [{ name: "payments", kind: "route" }])
    ]);
    expect(resolveDoorSymbol(mixed, "payments", "route")).toBe("Serve");
    expect(resolveDoorSymbol(mixed, "payments", "address")).toBe("Listen");
    expect(resolveDoorSymbol(mixed, "payments")).toBeUndefined();
    // One serving row whose heading another row shares cannot be pinned by that heading.
    const namesakes = graphFile("Api/Namesakes.cs", [
      symbol("Send", "method", [{ name: "POST api/send", kind: "route" }]),
      symbol("Send", "method")
    ]);
    expect(resolveDoorSymbol(namesakes, "POST api/send", "route")).toBeUndefined();
  });

  it("opens the file without a row when a door's two serving rows cannot be told apart", () => {
    const twice = graphFile("Api/TestController.cs", [
      symbol("First", "method", [{ name: "POST api/test", kind: "route" }]),
      symbol("Second", "method", [{ name: "POST api/test", kind: "route" }])
    ]);
    const files = { ...graph.files, [twice.codePath]: twice };
    const model = {
      pieces: [{ name: "api", doors: [{ name: "POST api/test", kind: "route", file: twice.codePath }] }],
      roads: []
    } as unknown as Parameters<typeof resolveDoorTarget>[0];
    expect(resolveDoorTarget(model, { files }, { piece: "api", role: "offers", label: "POST api/test", roads: [] })).toEqual({
      name: "POST api/test", kind: "route", piece: "api", role: "offers", file: twice.codePath
    });
  });

  it("matches standalone opening symbols (SQL procedures, config addresses) directly", () => {
    expect(resolveDoorSymbol(hubConfig, "net.tcp://hub.onprem.example:8731/PaymentHub", "address")).toBe("net.tcp://hub.onprem.example:8731/PaymentHub");
    expect(resolveDoorSymbol(storedProc, "dbo.usp_PostPayment", "procedure")).toBe("dbo.usp_PostPayment");
    expect(resolveDoorSymbol(undefined, "POST api/payments", "route")).toBeUndefined();
    expect(resolveDoorSymbol(controller, "DELETE api/missing", "route")).toBeUndefined();
  });

  it("returns through the drawn opening for the selected row on this window only", () => {
    const post = {
      pieceName: "gateway", pieceFolder: "Gateway", filePath: controller.codePath,
      doorKey: "offers:gateway:POST api/payments", doorName: "POST api/payments", doorKind: "route", drawn: true
    };
    const get = { ...post, doorKey: "offers:gateway:GET api/payments/{paymentId}", doorName: "GET api/payments/{paymentId}" };
    const row = { nodeId: controller.codePath, symbol: "Post" };
    expect(selectedWindowDoor([get, post], graph.files, row)).toBe(post);
    expect(selectedWindowDoor([post, get], graph.files, { ...row, symbol: "Get" })).toBe(get);
    expect(selectedWindowDoor([get], graph.files, row)).toBeUndefined();
    expect(selectedWindowDoor([{ ...post, drawn: false }, get], graph.files, row)).toBeUndefined();
    expect(selectedWindowDoor([{ ...post, doorKind: "address" }], graph.files, row)).toBeUndefined();
    expect(selectedWindowDoor([{ ...post, filePath: caller.codePath }], graph.files, row)).toBeUndefined();
    expect(selectedWindowDoor([get, post], graph.files, { nodeId: controller.codePath })).toBeUndefined();
    expect(selectedWindowDoor([get, post], graph.files, { ...row, symbol: "*" })).toBeUndefined();

    const both = symbol("Post", "method", [post, get].map(door => ({ name: door.doorName, kind: door.doorKind })));
    for (const symbols of [[both], [both, symbol("Post", "method")]]) {
      const files = { [row.nodeId]: graphFile(row.nodeId, symbols) };
      expect(selectedWindowDoor([get, post], files, row)).toBeUndefined();
    }
  });

  it("resolves offers doors, uses doors, and refuses ghost or board-declared doors without code", () => {
    const piece = (name: string, doors: WorldPiece["doors"]): WorldPiece => ({
      name,
      shape: "cube",
      files: [],
      symbols: 0,
      doors,
      standsOn: [],
      ghosts: [],
      imagined: false
    });
    const model = {
      pieces: [
        piece("gateway", [
          { name: "POST api/payments", kind: "route", file: controller.codePath },
          { name: "GET api/payments/{paymentId}", kind: "route", file: controller.codePath }
        ]),
        piece("sqlserver", [{ name: "dbo.usp_PostPayment", kind: "procedure", file: storedProc.codePath }]),
        piece("portal", []),
        piece("pages", [{ name: "https://example.test/", kind: "address" }])
      ],
      roads: [
        {
          id: "portal>gateway:POST api/payments:contract",
          from: "portal",
          to: "gateway",
          kind: "call" as const,
          door: { name: "POST api/payments", kind: "route" },
          basis: "contract" as const,
          count: 1,
          lines: [{ from: caller.codePath, to: controller.codePath, kind: "import" as const, label: "PaymentsController.POST api/payments" }]
        }
      ]
    };

    expect(resolveDoorTarget(model, graph, {
      piece: "gateway",
      role: "offers",
      label: "POST api/payments",
      roads: ["portal>gateway:POST api/payments:contract"]
    })).toEqual({
      name: "POST api/payments",
      kind: "route",
      piece: "gateway",
      role: "offers",
      file: controller.codePath,
      symbol: "Post"
    });

    expect(resolveDoorTarget(model, graph, {
      piece: "sqlserver",
      role: "offers",
      label: "dbo.usp_PostPayment",
      roads: []
    })).toEqual({
      name: "dbo.usp_PostPayment",
      kind: "procedure",
      piece: "sqlserver",
      role: "offers",
      file: storedProc.codePath,
      symbol: "dbo.usp_PostPayment"
    });

    expect(resolveDoorTarget(model, graph, {
      piece: "portal",
      role: "uses",
      label: "to gateway",
      roads: ["portal>gateway:POST api/payments:contract"]
    })).toEqual({
      name: "to gateway",
      piece: "portal",
      role: "uses",
      file: caller.codePath
    });

    expect(resolveDoorTarget(model, graph, {
      piece: "pages",
      role: "offers",
      label: "https://example.test/",
      roads: [],
      declared: { name: "https://example.test/", kind: "address" }
    })).toBeNull();

    expect(resolveDoorTarget(model, graph, {
      piece: "hub",
      role: "uses",
      label: "net.tcp://missing",
      roads: [],
      ghost: { label: "net.tcp://missing", basis: "configuration", files: [hubConfig.codePath] }
    })).toBeNull();
  });

  it("uses wire-line evidence first for duplicate-route doors and refuses alphabetical guessing when ambiguous", () => {
    const fileA = graphFile("svc/a.cs", [symbol("CreateA", "method", [{ name: "POST api/items", kind: "route" }])]);
    const fileB = graphFile("svc/b.cs", [symbol("CreateB", "method", [{ name: "POST api/items", kind: "route" }])]);
    const callerFile = graphFile("web/client.cs", []);
    const dupGraph: Pick<LiveDocGraph, "files"> = {
      files: {
        [fileA.codePath]: fileA,
        [fileB.codePath]: fileB,
        [callerFile.codePath]: callerFile
      }
    };
    const makeModel = (lines: Array<{ from: string; to: string; kind: "import"; label: string }>, doors: WorldPiece["doors"]) => ({
      pieces: [
        { name: "svc", shape: "cube" as const, files: [fileA.codePath, fileB.codePath], symbols: 2, doors, standsOn: [], ghosts: [], imagined: false },
        { name: "web", shape: "cube" as const, files: [callerFile.codePath], symbols: 0, doors: [], standsOn: [], ghosts: [], imagined: false }
      ],
      roads: lines.length
        ? [{
            id: "web>svc:POST api/items:contract",
            from: "web",
            to: "svc",
            kind: "call" as const,
            door: { name: "POST api/items", kind: "route" },
            basis: "contract" as const,
            count: lines.length,
            lines
          }]
        : []
    });

    const bothDoors: WorldPiece["doors"] = [
      { name: "POST api/items", kind: "route", file: fileA.codePath },
      { name: "POST api/items", kind: "route", file: fileB.codePath }
    ];

    // Unambiguous wire into b.cs MUST open b.cs even though a.cs comes first alphabetically in piece.doors!
    const wiredToB = makeModel([{ from: callerFile.codePath, to: fileB.codePath, kind: "import", label: "CreateB.POST api/items" }], bothDoors);
    expect(resolveDoorTarget(wiredToB, dupGraph, {
      piece: "svc",
      role: "offers",
      label: "POST api/items",
      roads: ["web>svc:POST api/items:contract"]
    })).toEqual({
      name: "POST api/items",
      kind: "route",
      piece: "svc",
      role: "offers",
      file: fileB.codePath,
      symbol: "CreateB"
    });

    // Swapping door order MUST produce the exact same target (b.cs).
    const wiredToBSwapped = makeModel([{ from: callerFile.codePath, to: fileB.codePath, kind: "import", label: "CreateB.POST api/items" }], [...bothDoors].reverse());
    expect(resolveDoorTarget(wiredToBSwapped, dupGraph, {
      piece: "svc",
      role: "offers",
      label: "POST api/items",
      roads: ["web>svc:POST api/items:contract"]
    })?.file).toBe(fileB.codePath);

    // Wire hitting BOTH a.cs and b.cs is genuinely ambiguous -> refuse alphabetical guess (null).
    const wiredToBoth = makeModel([
      { from: callerFile.codePath, to: fileA.codePath, kind: "import", label: "CreateA.POST api/items" },
      { from: callerFile.codePath, to: fileB.codePath, kind: "import", label: "CreateB.POST api/items" }
    ], bothDoors);
    expect(resolveDoorTarget(wiredToBoth, dupGraph, {
      piece: "svc",
      role: "offers",
      label: "POST api/items",
      roads: ["web>svc:POST api/items:contract"]
    })).toBeNull();

    // Unwired/declared door backed by two files is ambiguous -> refuse alphabetical guess (null).
    const unwired = makeModel([], bothDoors);
    expect(resolveDoorTarget(unwired, dupGraph, {
      piece: "svc",
      role: "offers",
      label: "POST api/items",
      roads: []
    })).toBeNull();
  });

  it("preserves exact POST vs GET operations through a grouped controller and never invents a row for file-only or system-only selection", () => {
    const postDoor = {
      pieceName: "gateway", pieceFolder: "Gateway", filePath: controller.codePath,
      doorKey: "offers:gateway:POST api/payments", doorName: "POST api/payments", doorKind: "route", drawn: true
    };
    const getDoor = {
      pieceName: "gateway", pieceFolder: "Gateway", filePath: controller.codePath,
      doorKey: "offers:gateway:GET api/payments/{paymentId}", doorName: "GET api/payments/{paymentId}", doorKind: "route", drawn: true
    };
    const groupedDoors = [getDoor, postDoor];

    const multiOpModel = {
      pieces: [
        {
          name: "gateway", shape: "cube" as const, files: [controller.codePath], symbols: 3,
          doors: [
            { name: "POST api/payments", kind: "route", file: controller.codePath },
            { name: "GET api/payments/{paymentId}", kind: "route", file: controller.codePath }
          ],
          standsOn: [], ghosts: [], imagined: false
        },
        { name: "portal", shape: "cube" as const, files: [caller.codePath], symbols: 1, doors: [], standsOn: [], ghosts: [], imagined: false }
      ],
      roads: [
        {
          id: "portal>gateway:POST api/payments:contract",
          from: "portal", to: "gateway", kind: "call" as const,
          door: { name: "POST api/payments", kind: "route" },
          basis: "contract" as const, count: 1,
          lines: [{ from: caller.codePath, to: controller.codePath, kind: "import" as const, label: "POST api/payments" }]
        },
        {
          id: "portal>gateway:GET api/payments/{paymentId}:contract",
          from: "portal", to: "gateway", kind: "call" as const,
          door: { name: "GET api/payments/{paymentId}", kind: "route" },
          basis: "contract" as const, count: 1,
          lines: [{ from: caller.codePath, to: controller.codePath, kind: "import" as const, label: "GET api/payments/{paymentId}" }]
        }
      ]
    };

    // World -> Local: POST and GET resolve to their exact distinct operations regardless of list order.
    expect(resolveDoorTarget(multiOpModel, graph, {
      piece: "gateway", role: "offers", label: "POST api/payments", roads: ["portal>gateway:POST api/payments:contract"]
    })).toEqual({
      name: "POST api/payments", kind: "route", piece: "gateway", role: "offers", file: controller.codePath, symbol: "Post"
    });
    expect(resolveDoorTarget(multiOpModel, graph, {
      piece: "gateway", role: "offers", label: "GET api/payments/{paymentId}", roads: ["portal>gateway:GET api/payments/{paymentId}:contract"]
    })).toEqual({
      name: "GET api/payments/{paymentId}", kind: "route", piece: "gateway", role: "offers", file: controller.codePath, symbol: "Get"
    });

    // Grouped consumer ("uses") door carrying both POST and GET stays at calling file level without inventing a row.
    const groupedUses = resolveDoorTarget(multiOpModel, graph, {
      piece: "portal", role: "uses", label: "to gateway",
      roads: ["portal>gateway:POST api/payments:contract", "portal>gateway:GET api/payments/{paymentId}:contract"]
    });
    expect(groupedUses).toEqual({ name: "to gateway", piece: "portal", role: "uses", file: caller.codePath });
    expect(groupedUses?.symbol).toBeUndefined();

    // Local -> World exit through grouped window: POST and GET stay cleanly distinct.
    expect(resolveWindowExit(groupedDoors, graph.files, { kind: "row", nodeId: controller.codePath, symbol: "Post" })).toEqual({
      kind: "door", pieceName: "gateway", doorKey: postDoor.doorKey, door: postDoor
    });
    expect(resolveWindowExit(groupedDoors, graph.files, { kind: "row", nodeId: controller.codePath, symbol: "Get" })).toEqual({
      kind: "door", pieceName: "gateway", doorKey: getDoor.doorKey, door: getDoor
    });

    // File-only, wildcard, Internals, or non-route class selection stays at file level and NEVER invents GET or POST.
    expect(resolveWindowExit(groupedDoors, graph.files, { kind: "file", nodeId: controller.codePath })).toEqual({
      kind: "file", pieceName: "gateway", filePath: controller.codePath
    });
    expect(resolveWindowExit(groupedDoors, graph.files, { kind: "row", nodeId: controller.codePath, symbol: "*" })).toEqual({
      kind: "file", pieceName: "gateway", filePath: controller.codePath
    });
    expect(resolveWindowExit(groupedDoors, graph.files, { kind: "row", nodeId: controller.codePath, symbol: "__internals__" })).toEqual({
      kind: "file", pieceName: "gateway", filePath: controller.codePath
    });
    expect(resolveWindowExit(groupedDoors, graph.files, { kind: "row", nodeId: controller.codePath, symbol: "PaymentsController" })).toEqual({
      kind: "file", pieceName: "gateway", filePath: controller.codePath
    });

    // System-only selection stays at building level and NEVER invents a file or row.
    expect(resolveWindowExit(groupedDoors, graph.files, { kind: "system", pieceName: "gateway" })).toEqual({
      kind: "system", pieceName: "gateway"
    });
    expect(resolveWindowExit(groupedDoors, graph.files, undefined)).toBeNull();
  });

  it("preserves canonical row addresses for overloaded operations sharing one bare name", () => {
    const overloadedRoutes = graphFile("Gateway/Controllers/OverloadedPaymentsController.cs", [
      {
        ...symbol("Post", "method", [{ name: "POST api/payments", kind: "route" }]),
        reducedParameters: "(PaymentRequest)"
      },
      {
        ...symbol("Post", "method", [{ name: "POST api/payments/refund", kind: "route" }]),
        reducedParameters: "(RefundRequest)"
      }
    ]);
    const files = { [overloadedRoutes.codePath]: overloadedRoutes };
    const payDoor = {
      pieceName: "gateway", pieceFolder: "Gateway", filePath: overloadedRoutes.codePath,
      doorKey: "offers:gateway:POST api/payments", doorName: "POST api/payments", doorKind: "route", drawn: true
    };
    const refundDoor = {
      pieceName: "gateway", pieceFolder: "Gateway", filePath: overloadedRoutes.codePath,
      doorKey: "offers:gateway:POST api/payments/refund", doorName: "POST api/payments/refund", doorKind: "route", drawn: true
    };

    const payAddr = resolveDoorAddress(overloadedRoutes, "POST api/payments", "route");
    const refundAddr = resolveDoorAddress(overloadedRoutes, "POST api/payments/refund", "route");
    expect(payAddr).toBeDefined();
    expect(refundAddr).toBeDefined();
    expect(payAddr).not.toEqual(refundAddr);
    expect(payAddr?.kind).toBe("row");
    expect(refundAddr?.kind).toBe("row");

    if (payAddr?.kind === "row" && refundAddr?.kind === "row") {
      expect(selectedWindowDoor([refundDoor, payDoor], files, { nodeId: overloadedRoutes.codePath, symbol: payAddr.row })).toBe(payDoor);
      expect(selectedWindowDoor([payDoor, refundDoor], files, { nodeId: overloadedRoutes.codePath, symbol: refundAddr.row })).toBe(refundDoor);
    }
    // Ambiguous bare name "Post" never guesses between the two overloads.
    expect(selectedWindowDoor([payDoor, refundDoor], files, { nodeId: overloadedRoutes.codePath, symbol: "Post" })).toBeUndefined();
    // Empty door name never invents a row.
    expect(resolveDoorAddress(overloadedRoutes, "", "route")).toBeUndefined();
  });

  it("refuses road-order bias when multiple roads on one door disagree on opening kind", () => {
    const mixed = graphFile("Api/Mixed.cs", [
      symbol("Listen", "method", [{ name: "payments", kind: "address" }]),
      symbol("Serve", "method", [{ name: "payments", kind: "route" }])
    ]);
    const callerFile = graphFile("Web/Client.cs", []);
    const mixedGraph = { files: { [mixed.codePath]: mixed, [callerFile.codePath]: callerFile } };
    const roadA = {
      id: "web>api:payments:contract", from: "web", to: "api", kind: "call" as const,
      door: { name: "payments", kind: "route" }, basis: "contract" as const, count: 1,
      lines: [{ from: callerFile.codePath, to: mixed.codePath, kind: "import" as const, label: "payments" }]
    };
    const roadB = {
      id: "web>api:payments:configuration", from: "web", to: "api", kind: "call" as const,
      door: { name: "payments", kind: "address" }, basis: "configuration" as const, count: 1,
      lines: [{ from: callerFile.codePath, to: mixed.codePath, kind: "import" as const, label: "payments" }]
    };
    const modelForward = { pieces: [], roads: [roadA, roadB] };
    const modelReversed = { pieces: [], roads: [roadB, roadA] };
    const descriptor = { piece: "api", role: "offers" as const, label: "payments", roads: [roadA.id, roadB.id] };

    // Conflicting kinds must not pick Serve or Listen depending on road order: stays at file level.
    expect(resolveDoorTarget(modelForward, mixedGraph, descriptor)).toEqual({
      name: "payments", piece: "api", role: "offers", file: mixed.codePath
    });
    expect(resolveDoorTarget(modelReversed, mixedGraph, { ...descriptor, roads: [roadB.id, roadA.id] })).toEqual({
      name: "payments", piece: "api", role: "offers", file: mixed.codePath
    });
  });
});

describe("scale-consistent World Map → Local Map entry routing for system tiles", () => {
  it("lands in 2D Flow whenever Tuning's Way Down carries wire-bearing files, even from 3D", () => {
    expect(resolveWorldThingEntry({
      wireFilesCount: 2,
      currentPerspective: "3d",
      currentSpatialLayout: "structure",
      directoryLayout: "structure"
    })).toEqual({
      perspective: "2d",
      localLayout: "flow",
      spatialLayout: "structure"
    });

    expect(resolveWorldThingEntry({
      wireFilesCount: 1,
      currentPerspective: "3d",
      currentSpatialLayout: "flow",
      directoryLayout: "structure"
    })).toEqual({
      perspective: "2d",
      localLayout: "flow",
      spatialLayout: "flow"
    });
  });

  it("preserves remembered perspective and viewer layout under Folder Alone without wire files", () => {
    expect(resolveWorldThingEntry({
      wireFilesCount: 0,
      currentPerspective: "2d",
      currentSpatialLayout: "structure",
      directoryLayout: "structure"
    })).toEqual({
      perspective: "2d",
      localLayout: "structure",
      spatialLayout: "structure"
    });

    expect(resolveWorldThingEntry({
      wireFilesCount: 0,
      currentPerspective: "3d",
      currentSpatialLayout: "flow",
      directoryLayout: "structure"
    })).toEqual({
      perspective: "3d",
      localLayout: "structure",
      spatialLayout: "flow"
    });
  });
});
