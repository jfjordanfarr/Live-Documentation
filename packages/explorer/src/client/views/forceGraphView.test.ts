/**
 * Pure unit tests for 3D Terrarium wall-door tooltip formatting (`formatDoorTooltipParts`) and room opening parity (`computeRoomDoorwayOpenings`).
 */
import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it, vi } from "vitest";

import type { ExplorerNodePayload } from "../../shared/types";
import { executePeekedFilePress, isPeekInspectionKeptInPlace, placeSpatialLabels, updatePeekZoomGate, type PeekedFileSelection } from "./forceGraphLabels";
import { shellPicture } from "./forceGraphShells";
import { chooseActionNotePlacement, fanOverlappingSphereEndpoints, flowIsolates, FOCUSED_WIRE_HOVER_ACTIVE_FLOOR, FOCUSED_WIRE_HOVER_DIM_CAP, FOCUSED_WIRE_HOVER_DIM_FACTOR, focusedWireHoverAlpha, formatDirectoryHubCount, formatPinnedSymbolSuffix, hullLabelStem, isolateHoveredWireEndpoints, isQuietOverviewNode, isQuietPeripheralWrapper, isWithinSpatialHoverCorridor, labelStem, LayoutPoseMemory, nextRememberedLabelSides, partitionPoppedEntries, projectedSphereHalfExtentPx, projectFocusedWireEndpoints, QUIET_STAR_MIN_PX, selectSecondaryFlowLandmarks, shouldHoldRestedHover, shouldOverrideHoverPickInCorridor, computeFlowRootWeights, computeInspectionShiftPx, computeRoomDoorwayOpenings, formatDoorTooltipParts, planRetainedFileActivation, splitLabelCount } from "./forceGraphView";

function makeNode(id: string, patch: Partial<ExplorerNodePayload> = {}): ExplorerNodePayload {
  return {
    id,
    name: id.slice(id.lastIndexOf("/") + 1),
    codePath: id,
    codeRelativePath: id,
    archetype: "implementation",
    dependencies: [],
    dependents: [],
    missingDependencies: [],
    publicSymbols: [],
    ...patch
  };
}

describe("formatDoorTooltipParts", () => {
  it("extracts a clean primary endpoint name and moves verbatim URIs to the muted detail line", () => {
    expect(formatDoorTooltipParts("payments", "net.tcp://payments.internal:9000/PaymentService", 1)).toEqual({
      label: "payments \u00b7 PaymentService (+1)",
      detail: "net.tcp://payments.internal:9000/PaymentService"
    });
    expect(formatDoorTooltipParts("api", "https://api.example.com/v1/orders?expand=items", 0)).toEqual({
      label: "api \u00b7 orders",
      detail: "https://api.example.com/v1/orders?expand=items"
    });
  });

  it("strips XML namespace prefixes onto the detail line while keeping the short contract name primary", () => {
    expect(formatDoorTooltipParts("billing", "{http://contoso.com/billing}IBillingService", 2)).toEqual({
      label: "billing \u00b7 IBillingService (+2)",
      detail: "{http://contoso.com/billing}IBillingService"
    });
  });

  it("omits the detail line when the door name is already a short human-readable route or name", () => {
    expect(formatDoorTooltipParts("portal", "/api/checkout", 0)).toEqual({
      label: "portal \u00b7 /api/checkout"
    });
    expect(formatDoorTooltipParts("portal", "CheckoutController", 1)).toEqual({
      label: "portal \u00b7 CheckoutController (+1)"
    });
  });
});

describe("computeRoomDoorwayOpenings", () => {
  const estateNodes: ExplorerNodePayload[] = [
    makeNode("Gateway/Controllers/PaymentsController.cs", {
      publicSymbolsExtended: [
        { name: "Post", kind: "method", openings: [{ name: "POST api/payments", kind: "route" }] },
        { name: "Get", kind: "method", openings: [{ name: "GET api/payments/{paymentId}", kind: "route" }] }
      ]
    }),
    makeNode("Gateway/Web.config", {
      dependencies: [
        { targetId: "Hub/App.config", label: "net.tcp://hub", raw: "net.tcp://hub", resolved: true, kind: "dependency" }
      ]
    }),
    makeNode("Gateway/Wcf/HubProxy.cs", {
      dependencies: [
        { targetId: "Contracts/IPaymentHub.cs", label: "IPaymentHub", raw: "IPaymentHub", resolved: true, kind: "dependency" }
      ]
    }),
    makeNode("Hub/App.config", {
      publicSymbolsExtended: [
        { name: "net.tcp://hub.onprem.example:8731/PaymentHub", kind: "address" }
      ]
    }),
    makeNode("Contracts/IPaymentHub.cs", {
      publicSymbolsExtended: [
        { name: "IPaymentHub", kind: "interface", contracts: [{ name: "{urn:hub}IPaymentHub", kind: "service-contract" }] }
      ]
    })
  ];

  it("counts Gateway as 3 openings (GET + POST on PaymentsController plus outgoing hub caller) while keeping sealed Contracts at 0", () => {
    const gatewayOpenings = computeRoomDoorwayOpenings(estateNodes, "cube", ["Gateway"], true);
    expect(gatewayOpenings.get("Gateway/Controllers/PaymentsController.cs")).toBe(2);
    expect(gatewayOpenings.get("Gateway/Web.config")).toBe(1);
    expect(gatewayOpenings.has("Gateway/Wcf/HubProxy.cs")).toBe(false);
    const gatewayTotal = [...gatewayOpenings.entries()]
      .filter(([id]) => id.startsWith("Gateway/"))
      .reduce((sum, [, count]) => sum + count, 0);
    expect(gatewayTotal).toBe(3);

    const contractsOpenings = computeRoomDoorwayOpenings(estateNodes, "cube", ["Contracts"], true);
    const contractsTotal = [...contractsOpenings.entries()]
      .filter(([id]) => id.startsWith("Contracts/"))
      .reduce((sum, [, count]) => sum + count, 0);
    expect(contractsTotal).toBe(0);
  });

  it("does not synthesize outgoing cross-room doors when no World Map board is active", () => {
    const standalone = computeRoomDoorwayOpenings(estateNodes, "cube", ["Gateway"], false);
    expect(standalone.get("Gateway/Controllers/PaymentsController.cs")).toBe(2);
    expect(standalone.has("Gateway/Web.config")).toBe(false);
  });
});

describe("In-Place Interior Peek click continuity", () => {
  it("keeps closed shell membership unchanged and never calls onToggleNode when clicking an interior file", () => {
    const historyNode = makeNode("client/history/moment.ts");
    const indexNode = makeNode("client/index.ts");
    const cursorNode = makeNode("client/cursor.ts");
    const nodes = new Map([historyNode, indexNode, cursorNode].map(n => [n.id, n]));
    const links = [
      { source: historyNode.id, target: indexNode.id, kind: "import" as const, count: 2, forward: 2, backward: 0 },
      { source: historyNode.id, target: cursorNode.id, kind: "import" as const, count: 1, forward: 1, backward: 0 }
    ];
    const shownBefore = new Set([historyNode.id]);
    const hiddenBefore = [indexNode.id, cursorNode.id];
    const pictureBefore = shellPicture({
      rootName: "repo",
      nodes,
      links,
      shown: shownBefore,
      hidden: hiddenBefore,
      depth: 1,
      popped: new Set(),
      beside: new Map([[historyNode.id, new Set([indexNode.id, cursorNode.id])]]),
      expandPops: true,
      bundles: () => true
    });
    expect(pictureBefore.shells).toHaveLength(1);
    expect(pictureBefore.shells[0].files).toEqual(["client/cursor.ts", "client/index.ts"]);

    const onToggleNode = vi.fn();
    const onInspectNode = vi.fn();
    let selectedUnit: PeekedFileSelection | null = null;
    const pinnedIds = new Set([historyNode.id]);

    // Clicking `client/index.ts` inside closed `client` shell inspects it in place without calling onToggleNode.
    const result = executePeekedFilePress({
      fileId: indexNode.id,
      seedId: pictureBefore.shells[0].id,
      hasBundledDoc: () => false,
      resolveFileNode: id => nodes.get(id),
      onShowBundledDoc: () => {},
      onSelectInPlace: sel => { selectedUnit = sel; },
      onInspectNode,
      onShowNodeActions: () => {}
    });

    expect(result.kind).toBe("inspected-in-place");
    expect(onToggleNode).not.toHaveBeenCalled();
    expect(onInspectNode).toHaveBeenCalledTimes(1);
    expect(onInspectNode).toHaveBeenCalledWith(indexNode);

    // Even after openInspection sets state.discovery = { kind: "file", nodeId: "client/index.ts" },
    // `isPeekInspectionKeptInPlace` suppresses discovery promotion so the closed shell's membership stays identical.
    const keepInPlace = isPeekInspectionKeptInPlace({
      selectedUnit,
      discoveredFileId: indexNode.id,
      pinnedIds,
      subjectId: null
    });
    expect(keepInPlace).toBe(true);
    const shownAfter = keepInPlace ? new Set(shownBefore) : new Set([...shownBefore, indexNode.id]);
    const hiddenAfter = keepInPlace ? [...hiddenBefore] : hiddenBefore.filter(id => id !== indexNode.id);
    const pictureAfter = shellPicture({
      rootName: "repo",
      nodes,
      links,
      shown: shownAfter,
      hidden: hiddenAfter,
      depth: 1,
      popped: new Set(),
      beside: new Map([[historyNode.id, new Set([indexNode.id, cursorNode.id])]]),
      expandPops: true,
      bundles: () => true
    });
    expect(pictureAfter.shells).toHaveLength(1);
    expect(pictureAfter.shells[0].files).toEqual(pictureBefore.shells[0].files);
  });

  it("promotes earlier pinned spheres and inspects the active pinned sphere without dropping its symbol pin", () => {
    const entries = [
      { nodeId: "Portal/Program.cs", symbol: "*" },
      { nodeId: "Gateway/Controllers/PaymentsController.cs", symbol: "Get" },
      { nodeId: "Gateway/Controllers/PaymentsController.cs", symbol: "Post" }
    ];
    expect(planRetainedFileActivation(entries, "Portal/Program.cs", "Gateway/Controllers/PaymentsController.cs"))
      .toEqual({ kind: "promote", nodeId: "Portal/Program.cs" });
    expect(planRetainedFileActivation(entries, "Gateway/Controllers/PaymentsController.cs", "Gateway/Controllers/PaymentsController.cs"))
      .toEqual({ kind: "inspect", nodeId: "Gateway/Controllers/PaymentsController.cs", symbol: "Post" });
    expect(planRetainedFileActivation(entries, "Portal/Program.cs", "Portal/Program.cs"))
      .toEqual({ kind: "inspect", nodeId: "Portal/Program.cs" });
  });

  it("caps peripheral speck gravity so massive isolate belts never invert buoyancy over main communities", () => {
    const weights = computeFlowRootWeights({
      qMain: 8.18,
      maxMainCharge: 1.67,
      outerCount: 1036,
      mainExtent: 120,
      forceRatio: 3000,
      maxMainG: 8.5
    });
    const mainG = weights.mainGravityOf(1.67, 1.4);
    const mainBuoyancy = 1.67 / mainG;
    expect(mainG).toBeLessThanOrEqual(8.5);
    expect(weights.qSpeck).toBe(0.05);
    expect(weights.gSpeck).toBeGreaterThanOrEqual(1e-4);
    expect(mainBuoyancy).toBeLessThan(weights.speckBuoyancy);
    expect(weights.speckBuoyancy / mainBuoyancy).toBeGreaterThanOrEqual(2.3 - 1e-9);

    // Even with a tiny maxMainG that forces gSpeck below the old 0.03 floor, buoyancy stays strictly ordered.
    const extreme = computeFlowRootWeights({
      qMain: 2,
      maxMainCharge: 5,
      outerCount: 5000,
      mainExtent: 100,
      forceRatio: 5000,
      maxMainG: 1
    });
    expect(extreme.gSpeck).toBeLessThan(0.03);
    expect(5 / extreme.mainGravityOf(5, 0.5)).toBeLessThan(extreme.speckBuoyancy);
  });

  it("splits trailing count suffixes cleanly without altering textContent and ignores plain names", () => {
    expect(splitLabelCount("packages/explorer · 44")).toEqual(["", "packages/explorer · 44"]);
    expect(splitLabelCount("tests · 1,147")).toEqual(["", "tests · 1,147"]);
    expect(splitLabelCount("packages/explorer · 44")?.join("")).toBe("packages/explorer · 44");
    expect(splitLabelCount("forceGraphView.ts")).toBeNull();
    expect(splitLabelCount("a · b")).toBeNull();
    expect(splitLabelCount("eShopModernizedWebForms / CatalogItem · 44")).toEqual(["eShopModernizedWebForms / ", "CatalogItem · 44"]);
  });

  it("keeps grouped, wired and main files out of the isolate belt", () => {
    const nodes = ["a","b","c","main","group"].map(id => ({ id }));
    expect(flowIsolates([...nodes, { id: "shell", shellFiles: 1 }], new Set(["main"]), new Map([["group", 3]]),
      [{ source: "a", target: "b", forward: 1, backward: 0, count: 1, kind: "cited-by" }])).toEqual(new Set(["c"]));
  });

  it("stops at the nearest edge, omits snug stems below 4 px, and spans concave wrapped-hull gaps", () => {
    const body = { x: 0, y: 0, radius: 10 };
    expect(labelStem(body, { x: 13, y: -5, width: 90, height: 10 })).toBeNull();
    expect(labelStem(body, { x: 15, y: -5, width: 90, height: 10 })).toEqual({ x1: 10, y1: 0, x2: 15, y2: 0 });
    expect(labelStem(body, { x: 18, y: -5, width: 90, height: 10 })).toEqual({ x1: 10, y1: 0, x2: 18, y2: 0 });
    expect(labelStem(body, { x: 58, y: -5, width: 90, height: 10 })).toEqual({ x1: 10, y1: 0, x2: 58, y2: 0 });
    expect(labelStem(body, { x: 12, y: 16, width: 90, height: 10 })).toEqual({ x1: 6, y1: 8, x2: 12, y2: 16 });
    // Concave wrapped hull whose visible left lobe sits at x=366 while the detached pill ends at x=318 (48 px gap).
    const concavePoints = [{ x: 366, y: 420 }, { x: 410, y: 310 }, { x: 410, y: 530 }, { x: 460, y: 420 }];
    expect(hullLabelStem(concavePoints, { x: 218, y: 408, width: 100, height: 24 })).toEqual({ x1: 366, y1: 420, x2: 318, y2: 420 });
    expect(hullLabelStem(concavePoints, { x: 263, y: 408, width: 100, height: 24 })).toBeNull();
    expect(hullLabelStem([], { x: 218, y: 408, width: 100, height: 24 })).toBeNull();
  });

  it("computes minimal shift inside the unobstructed inspection room and falls back to fit only when the union overflows", () => {
    const room = { left: 0, right: 920, top: 0, bottom: 720 };
    expect(computeInspectionShiftPx([{ left: 200, right: 400, top: 200, bottom: 300 }], room, 24)).toEqual({ kind: "none" });
    // Right edge of label at 940 intrudes into 920 - 24 = 896 by 44 px -> shift left by -44 px.
    expect(computeInspectionShiftPx([
      { left: 600, right: 640, top: 250, bottom: 290 },
      { left: 780, right: 940, top: 295, bottom: 320 }
    ], room, 24)).toEqual({ kind: "shift", dx: -44, dy: 0 });
    // Union wider than 920 - 48 = 872 falls back to fit.
    expect(computeInspectionShiftPx([{ left: 0, right: 1000, top: 200, bottom: 300 }], room, 24)).toEqual({ kind: "fit" });
  });

  it("formats pinned symbol suffixes with non-breaking spaces and ignores file-level wildcard pins", () => {
    expect(formatPinnedSymbolSuffix([])).toBe("");
    expect(formatPinnedSymbolSuffix(["*"])).toBe("");
    expect(formatPinnedSymbolSuffix(["Post"])).toBe("\u00A0·\u00A0Post");
    expect(formatPinnedSymbolSuffix(["Post", "Post", "*"])).toBe("\u00A0·\u00A0Post");
    expect(formatPinnedSymbolSuffix(["Post", "Get"])).toBe("\u00A0·\u00A0Post,\u00A0+1");
    expect(formatPinnedSymbolSuffix(["Post", "Get", "Delete"])).toBe("\u00A0·\u00A0Post,\u00A0+2");
  });

  it("preserves camera and settled node poses across Structure <-> Flow round-trips even during async packing, and clears on scope or force-tuning change", () => {
    const memory = new LayoutPoseMemory();
    const structCam = { position: { x: 180, y: 240, z: 320 }, target: { x: 10, y: 20, z: 0 } };
    const flowCam = { position: { x: -400, y: 120, z: 500 }, target: { x: 0, y: 0, z: 0 } };
    let liveCam = structCam;
    let captures = 0;

    memory.updateTuning("forces-v1");
    memory.beginRender({
      hasInstance: true,
      nextScopeKey: "root",
      shownLayout: "structure",
      nextLayout: "structure",
      readCamera: () => liveCam,
      captureNodes: () => { captures++; }
    });
    memory.nodes.set("scope:structure", "filter:default", [{ id: "packages", x: -120, y: 80, z: 0 }]);

    // Depart Structure -> Flow while Flow bodies are still packing: capture once and defer arrival.
    const dep = memory.beginRender({
      hasInstance: true,
      nextScopeKey: "root",
      shownLayout: "structure",
      nextLayout: "flow",
      readCamera: () => liveCam,
      captureNodes: () => { captures++; }
    });
    expect(dep).toBe("departed");
    expect(captures).toBe(1);
    expect(memory.requestArrival(true)).toBe(false);

    // Even if the camera drifts mid-pack before the second render completes, Structure's saved pose is NOT overwritten.
    liveCam = { position: { x: 99, y: 99, z: 99 }, target: { x: 0, y: 0, z: 0 } };
    expect(memory.beginRender({
      hasInstance: true,
      nextScopeKey: "root",
      shownLayout: "structure",
      nextLayout: "flow",
      readCamera: () => liveCam,
      captureNodes: () => { captures++; }
    })).toBe("steady");
    expect(captures).toBe(1);
    expect(memory.cameraFor("structure")?.position).toEqual(structCam.position);

    // Once Flow finishes packing and mounts, deferred arrival fires; force tuning didn't change so Structure nodes stay cached.
    memory.completeLayout("flow");
    expect(memory.consumeArrival(false)).toBe(true);
    expect(memory.consumeArrival(false)).toBe(false);
    expect(memory.cameraFor("flow")).toBeUndefined();
    expect(memory.nodes.get("scope:structure", "filter:default")?.get("packages")).toEqual({ x: -120, y: 80, z: 0 });

    // Settle Flow, then return Flow -> Structure: both poses are preserved.
    liveCam = flowCam;
    memory.nodes.set("scope:flow", "filter:default", [{ id: "comm:0", x: 50, y: -30, z: 12 }]);
    expect(memory.beginRender({
      hasInstance: true,
      nextScopeKey: "root",
      shownLayout: "flow",
      nextLayout: "structure",
      readCamera: () => liveCam,
      captureNodes: () => { captures++; }
    })).toBe("departed");
    memory.completeLayout("structure");
    expect(memory.requestArrival(false)).toBe(true);
    expect(memory.cameraFor("structure")?.position).toEqual(structCam.position);
    expect(memory.cameraFor("flow")?.position).toEqual(flowCam.position);
    expect(memory.nodes.get("scope:structure", "filter:default")?.get("packages")).toEqual({ x: -120, y: 80, z: 0 });

    // Force-tuning change clears cached node poses while scope-change clears both cameras and node poses.
    memory.updateTuning("forces-v2");
    expect(memory.nodes.get("scope:structure", "filter:default")).toBeUndefined();
    expect(memory.cameraFor("structure")?.position).toEqual(structCam.position);
    memory.nodes.set("scope:structure", "filter:default", [{ id: "packages", x: 1, y: 2, z: 3 }]);
    expect(memory.beginRender({
      hasInstance: true,
      nextScopeKey: "pin:a.ts",
      shownLayout: "structure",
      nextLayout: "structure",
      readCamera: () => liveCam,
      captureNodes: () => {}
    })).toBe("scope-changed");
    expect(memory.cameraFor("structure")).toBeUndefined();
    expect(memory.cameraFor("flow")).toBeUndefined();
    expect(memory.nodes.size).toBe(0);
  });

  it("preserves per-layout peek gate state and valid label sides across repeated toggles, rejects overlapping restored sides, and clears on scope change", () => {
    const memory = new LayoutPoseMemory();
    const structCam = { position: { x: 0, y: 0, z: 600 }, target: { x: 0, y: 0, z: 0 } };
    const flowCam = { position: { x: 0, y: 0, z: 1400 }, target: { x: 0, y: 0, z: 0 } };
    let liveCam = structCam;
    let livePeek = { arrivalDistance: 600, zoomEngaged: false, shells: [] as string[] };
    let liveSides = new Map<string, number>([["directory:packages", 1], ["directory:scripts", 2]]);

    memory.updateTuning("forces-v1");
    memory.beginRender({
      hasInstance: true,
      nextScopeKey: "root",
      shownLayout: "structure",
      nextLayout: "structure",
      readCamera: () => liveCam,
      readPeek: () => livePeek,
      readLabelSides: () => liveSides,
      captureNodes: () => {}
    });

    // Structure -> Flow: saves Structure's arrival distance (600, un-peeked) and label sides.
    expect(memory.beginRender({
      hasInstance: true,
      nextScopeKey: "root",
      shownLayout: "structure",
      nextLayout: "flow",
      readCamera: () => liveCam,
      readPeek: () => livePeek,
      readLabelSides: () => liveSides,
      captureNodes: () => {}
    })).toBe("departed");
    memory.completeLayout("flow");

    // Mutate live state to Flow's much farther arrival distance (1400) and different sides.
    liveCam = flowCam;
    livePeek = { arrivalDistance: 1400, zoomEngaged: false, shells: [] };
    liveSides = new Map([["comm:0", 0]]);

    // Without restoring peek state, 600 / 1400 = 0.43 would falsely engage peek on Structure return.
    expect(updatePeekZoomGate(false, 600, 1400)).toBe(true);

    // Flow -> Structure: restores Structure's 600 arrival distance (peek stays disengaged) and valid label sides.
    expect(memory.beginRender({
      hasInstance: true,
      nextScopeKey: "root",
      shownLayout: "flow",
      nextLayout: "structure",
      readCamera: () => liveCam,
      readPeek: () => livePeek,
      readLabelSides: () => liveSides,
      captureNodes: () => {}
    })).toBe("departed");
    memory.completeLayout("structure");

    const restoredPeek = memory.peekFor("structure")!;
    expect(restoredPeek).toEqual({ arrivalDistance: 600, zoomEngaged: false, shells: [] });
    expect(updatePeekZoomGate(restoredPeek.zoomEngaged, 600, restoredPeek.arrivalDistance)).toBe(false);
    const restoredSides = memory.labelSidesFor("structure")!;
    expect([...restoredSides.entries()]).toEqual([["directory:packages", 1], ["directory:scripts", 2]]);
    // Returning a copy prevents external mutation from corrupting cached memory.
    restoredSides.set("directory:packages", 7);
    expect(memory.labelSidesFor("structure")?.get("directory:packages")).toBe(1);

    // Restored side is kept when open, and strictly rejected by fresh collision checks when blocked by a body/obstacle.
    const pkgLabel = { id: "directory:packages", x: 400, y: 300, radius: 14, width: 90, height: 22, priority: 2 };
    const open = placeSpatialLabels([pkgLabel], { width: 800, height: 600 }, [], memory.labelSidesFor("structure")!);
    expect(open.get("directory:packages")?.side).toBe(1);
    const blocker = { x: open.get("directory:packages")!.x, y: open.get("directory:packages")!.y, width: 90, height: 22 };
    const blocked = placeSpatialLabels([pkgLabel], { width: 800, height: 600 }, [blocker], memory.labelSidesFor("structure")!);
    expect(blocked.get("directory:packages")?.side).not.toBe(1);

    // Repeat Structure (now zoomed-in peeking) -> Flow -> Structure: preserves engaged peek state & Flow's state.
    liveCam = { position: { x: 0, y: 0, z: 420 }, target: { x: 0, y: 0, z: 0 } };
    livePeek = { arrivalDistance: 600, zoomEngaged: true, shells: ["directory:packages"] };
    liveSides = new Map([["directory:packages", 3]]);
    memory.beginRender({
      hasInstance: true,
      nextScopeKey: "root",
      shownLayout: "structure",
      nextLayout: "flow",
      readCamera: () => liveCam,
      readPeek: () => livePeek,
      readLabelSides: () => liveSides,
      captureNodes: () => {}
    });
    memory.completeLayout("flow");
    expect(memory.peekFor("flow")).toEqual({ arrivalDistance: 1400, zoomEngaged: false, shells: [] });
    expect(memory.peekFor("structure")).toEqual({ arrivalDistance: 600, zoomEngaged: true, shells: ["directory:packages"] });
    expect(memory.labelSidesFor("structure")?.get("directory:packages")).toBe(3);

    // Tuning change clears cached label sides (nodes will re-settle) while keeping peek/camera.
    memory.updateTuning("forces-v2");
    expect(memory.labelSidesFor("structure")).toBeUndefined();
    expect(memory.peekFor("structure")?.zoomEngaged).toBe(true);

    // Scope change clears camera, peek state, label sides, and nodes.
    expect(memory.beginRender({
      hasInstance: true,
      nextScopeKey: "dir:packages",
      shownLayout: "flow",
      nextLayout: "flow",
      readCamera: () => liveCam,
      readPeek: () => livePeek,
      readLabelSides: () => liveSides,
      captureNodes: () => {}
    })).toBe("scope-changed");
    expect(memory.peekFor("structure")).toBeUndefined();
    expect(memory.peekFor("flow")).toBeUndefined();
    expect(memory.labelSidesFor("flow")).toBeUndefined();
  });

  it("isolates a hovered focused wire and its endpoint glyphs while keeping unhovered and hidden wires unchanged", () => {
    // Inactive (rest / unhovered focused) leaves opacity untouched; hidden wires stay hidden.
    expect(focusedWireHoverAlpha(0.5, "ref|a|b", null)).toBe(0.5);
    expect(focusedWireHoverAlpha(0, "ref|a|b", "ref|a|b")).toBe(0);
    // Hovered wire stays at full emphasis while staying strictly below the 0.85 path-wire threshold.
    const active = focusedWireHoverAlpha(0.5, "ref|a|b", "ref|a|b");
    expect(active).toBe(FOCUSED_WIRE_HOVER_ACTIVE_FLOOR);
    expect(active).toBeLessThan(0.85);
    // Competing focused wires fade cleanly and stay capped.
    expect(focusedWireHoverAlpha(0.5, "ref|a|c", "ref|a|b")).toBeCloseTo(0.5 * FOCUSED_WIRE_HOVER_DIM_FACTOR, 5);
    expect(focusedWireHoverAlpha(0.9, "ref|a|c", "ref|a|b")).toBe(FOCUSED_WIRE_HOVER_DIM_CAP);

    // Endpoint isolation dims competing glyphs, drops a same-role duplicate coincident with a hovered shared endpoint,
    // and emits both hovered endpoints last at full emphasis.
    const hovered = [
      { x: 1, y: 0, z: 0, role: "uses" as const, px: 100, py: 200 },
      { x: 10, y: 0, z: 0, role: "offers" as const, px: 200, py: 200 }
    ];
    const competing = [
      { x: 1, y: 0, z: 0, role: "uses" as const, px: 101, py: 201 }, // coincident shared endpoint -> omitted
      { x: 0, y: 5, z: 0, role: "uses" as const, px: 100, py: 160 }, // distinct angle -> dimmed
      { x: 0, y: 12, z: 0, role: "offers" as const, px: 100, py: 110 } // partner -> dimmed
    ];
    const result = isolateHoveredWireEndpoints(competing, hovered);
    expect(result).toHaveLength(4);
    expect(result[0].opacity).toBe(FOCUSED_WIRE_HOVER_DIM_FACTOR);
    expect(result[1].opacity).toBe(FOCUSED_WIRE_HOVER_DIM_FACTOR);
    expect(result[2]).toEqual({ x: 1, y: 0, z: 0, role: "uses", opacity: 1 });
    expect(result[3]).toEqual({ x: 10, y: 0, z: 0, role: "offers", opacity: 1 });
  });

  it("places focused directional wire endpoints outside each projected sphere silhouette and skips crushed pairs", () => {
    const cam = new PerspectiveCamera(50, 1280 / 800, 1, 5000);
    cam.position.set(0, 0, 300);
    cam.lookAt(0, 0, 0);
    cam.updateMatrixWorld();

    const width = 1280, height = 800;
    const projectPx = (p: { x: number; y: number; z: number }) => {
      const v = new Vector3(p.x, p.y, p.z).project(cam);
      return { x: (v.x + 1) * width * 0.5, y: (1 - v.y) * height * 0.5 };
    };
    const src = { x: -60, y: 0, z: -20, worldRadius: 10, radiusPx: 26 };
    const dst = { x: 60, y: 20, z: 20, worldRadius: 12, radiusPx: 34 };
    const ends = projectFocusedWireEndpoints(src, dst, cam, width, height, true, 5.5);
    expect(ends).toHaveLength(2);
    expect(ends[0].role).toBe("uses");
    expect(ends[1].role).toBe("offers");

    const srcPx = projectPx(src), dstPx = projectPx(dst);
    const e0Px = projectPx(ends[0]), e1Px = projectPx(ends[1]);
    expect(Math.hypot(e0Px.x - srcPx.x, e0Px.y - srcPx.y)).toBeCloseTo(src.radiusPx + 5.5, 1);
    expect(Math.hypot(e1Px.x - dstPx.x, e1Px.y - dstPx.y)).toBeCloseTo(dst.radiusPx + 5.5, 1);
    // Depth remains near the sphere center (only 0.02 * worldRadius forward), so intervening occluders still hide it.
    expect(ends[0].z).toBeLessThan(dst.z);

    // Overlapping/touching projected silhouettes return no buried glyphs.
    const buried = projectFocusedWireEndpoints(
      { x: 0, y: 0, z: 0, worldRadius: 10, radiusPx: 30 },
      { x: 2, y: 0, z: 0, worldRadius: 10, radiusPx: 30 },
      cam, width, height, false
    );
    expect(buried).toEqual([]);
  });

  it("selects the top 4 detached Flow communities with >= 25 files consistently", () => {
    const nodes = [
      { id: "main", size: 200 },
      { id: "iso", size: 1 },
      { id: "small", size: 24 },
      { id: "c30", size: 30 },
      { id: "c44", size: 44 },
      { id: "c31", size: 31 },
      { id: "c25", size: 25 },
      { id: "c50", size: 50 }
    ];
    const picked = selectSecondaryFlowLandmarks(nodes, new Set(["main"]), n => n.size);
    expect(picked.map(n => n.id)).toEqual(["c50", "c44", "c31", "c30"]);
  });

  it("classifies quiet overview isolates solely when unselected, unhovered, and drawn below 8 CSS px", () => {
    expect(QUIET_STAR_MIN_PX).toBe(8);
    expect(isQuietOverviewNode({ hasOverview: true, isIsolate: true, isSelectedOrPinned: false, isHoveredOrPartner: false, drawnRadiusPx: 2.8 })).toBe(true);
    expect(isQuietOverviewNode({ hasOverview: true, isIsolate: true, isSelectedOrPinned: false, isHoveredOrPartner: false, drawnRadiusPx: 8 })).toBe(false);
    expect(isQuietOverviewNode({ hasOverview: true, isIsolate: true, isSelectedOrPinned: true, isHoveredOrPartner: false, drawnRadiusPx: 2.8 })).toBe(false);
    expect(isQuietOverviewNode({ hasOverview: true, isIsolate: true, isSelectedOrPinned: false, isHoveredOrPartner: true, drawnRadiusPx: 2.8 })).toBe(false);
    expect(isQuietOverviewNode({ hasOverview: false, isIsolate: false, isSelectedOrPinned: false, isHoveredOrPartner: false, drawnRadiusPx: 2.8 })).toBe(false);
  });

  it("holds a rested hover target inside the convex-hull corridor across pill, stem/rim, and action strip and releases immediately outside", () => {
    const labelBox = { left: 200, top: 180, right: 300, bottom: 204 };
    const actionBox = { left: 306, top: 178, right: 366, bottom: 206 };
    const body = { x: 250, y: 274, radius: 50 }; // rim top is y = 224 (20 px stem below label bottom 204)

    // Leaving label right edge toward action strip holds across the 6 px gap and releases away/above.
    const fromLabelRight = { x: 300, y: 192 };
    expect(isWithinSpatialHoverCorridor({ at: { x: 303, y: 192 }, from: fromLabelRight, surface: "label", actionBox, labelBox, body })).toBe(true);
    expect(isWithinSpatialHoverCorridor({ at: { x: 303, y: 150 }, from: fromLabelRight, surface: "label", actionBox, labelBox, body })).toBe(false);

    // Leaving label bottom toward shell rim holds across the 20 px stem and releases well off to the side.
    const fromLabelBottom = { x: 250, y: 204 };
    expect(isWithinSpatialHoverCorridor({ at: { x: 250, y: 214 }, from: fromLabelBottom, surface: "label", actionBox, labelBox, body })).toBe(true);
    expect(isWithinSpatialHoverCorridor({ at: { x: 250, y: 180 }, from: fromLabelBottom, surface: "label", actionBox, labelBox, body })).toBe(false);
    expect(isWithinSpatialHoverCorridor({ at: { x: 320, y: 230 }, from: fromLabelBottom, surface: "label", actionBox, labelBox, body })).toBe(false);

    // Leaving shell rim upward toward its label pill holds across the gap and refuses overly distant (> 112 px) pills.
    const fromBodyRim = { x: 250, y: 224 };
    expect(isWithinSpatialHoverCorridor({ at: { x: 250, y: 214 }, from: fromBodyRim, surface: "body", actionBox, labelBox, body })).toBe(true);
    const farLabel = { left: 200, top: 80, right: 300, bottom: 104 };
    expect(isWithinSpatialHoverCorridor({ at: { x: 250, y: 180 }, from: fromBodyRim, surface: "body", labelBox: farLabel, body })).toBe(false);
  });

  it("preserves resting label sides for unrelated labels hidden during temporary hover isolation", () => {
    const resting = new Map<string, number>([["packages", 1], ["tests", 1], ["scripts", 2]]);
    const duringHover = new Map([["scripts", { side: 2 }], ["neighbor", { side: 0 }]]);
    const kept = nextRememberedLabelSides(resting, duringHover, true);
    expect([...kept.entries()]).toEqual([["packages", 1], ["tests", 1], ["scripts", 2], ["neighbor", 0]]);
    // Outside hover isolation, stale keys are dropped cleanly.
    const replaced = nextRememberedLabelSides(kept, new Map([["scripts", { side: 3 }]]), false);
    expect([...replaced.entries()]).toEqual([["scripts", 3]]);
  });

  it("overrides corridor picks only over empty/quiet space and hands off cleanly when resting on a different real target", () => {
    // Empty space or a quiet star inside the corridor stays on the active hovered node upstream of `restAt`.
    expect(shouldOverrideHoverPickInCorridor({ activeHoverId: "a.cs", rawId: null, rawIsEmptyOrQuiet: true, onDifferentLabel: false, inCorridor: true })).toBe(true);
    expect(shouldOverrideHoverPickInCorridor({ activeHoverId: "a.cs", rawId: "star.env", rawIsEmptyOrQuiet: true, onDifferentLabel: false, inCorridor: true })).toBe(true);
    // A different real target (e.g. `shell:Hub`) passes through so `restAt` can start its dwell timer on it.
    expect(shouldOverrideHoverPickInCorridor({ activeHoverId: "a.cs", rawId: "shell:Hub", rawIsEmptyOrQuiet: false, onDifferentLabel: false, inCorridor: true })).toBe(false);
    // A direct hover on a different HTML label pill or outside the corridor never overrides.
    expect(shouldOverrideHoverPickInCorridor({ activeHoverId: "a.cs", rawId: null, rawIsEmptyOrQuiet: true, onDifferentLabel: true, inCorridor: true })).toBe(false);
    expect(shouldOverrideHoverPickInCorridor({ activeHoverId: "a.cs", rawId: null, rawIsEmptyOrQuiet: true, onDifferentLabel: false, inCorridor: false })).toBe(false);

    // Downstream `settleRest`: hold during swift transit inside corridor (while `nextRested === null`), hold on direct
    // re-entry onto `restedId`, release outside the corridor, and hand off once `nextRested` resolves to `shell:Hub`.
    expect(shouldHoldRestedHover({ restedId: "a.cs", nextRested: null, currentRestTarget: "shell:Hub", nearActionStrip: false, inCorridor: true })).toBe(true);
    expect(shouldHoldRestedHover({ restedId: "a.cs", nextRested: null, currentRestTarget: "a.cs", nearActionStrip: false, inCorridor: false })).toBe(true);
    expect(shouldHoldRestedHover({ restedId: "a.cs", nextRested: null, currentRestTarget: "shell:Hub", nearActionStrip: false, inCorridor: false })).toBe(false);
    expect(shouldHoldRestedHover({ restedId: "a.cs", nextRested: "shell:Hub", currentRestTarget: "shell:Hub", nearActionStrip: true, inCorridor: true })).toBe(false);
  });

  it("computes exact off-axis perspective sphere silhouette half-extent and returns null near the camera", () => {
    const cam = new PerspectiveCamera(45, 1280 / 702, 1, 5000);
    const m00 = cam.projectionMatrix.elements[0];
    const m11 = cam.projectionMatrix.elements[5];
    const onAxis = projectedSphereHalfExtentPx(0, 0, -1000, 100, m00, m11, 1280, 702)!;
    const expectedOnAxis = (m11 * 100 / Math.sqrt(1000 * 1000 - 100 * 100)) * 702 * 0.5;
    expect(onAxis).toBeCloseTo(expectedOnAxis, 6);

    // Off-axis right sphere stretches horizontally beyond the on-axis tangent-cone radius.
    const offAxis = projectedSphereHalfExtentPx(500, 0, -1000, 100, m00, m11, 1280, 702)!;
    const kCenter = 0.5;
    const kRight = (500 * 1000 + 100 * Math.sqrt(500 * 500 + 1000 * 1000 - 100 * 100)) / (1000 * 1000 - 100 * 100);
    expect(offAxis).toBeCloseTo((kRight - kCenter) * m00 * 1280 * 0.5, 6);
    expect(offAxis).toBeGreaterThan(onAxis + 10);

    expect(projectedSphereHalfExtentPx(0, 0, -100, 100, m00, m11, 1280, 702)).toBeNull();
    expect(projectedSphereHalfExtentPx(0, 0, 50, 100, m00, m11, 1280, 702)).toBeNull();
  });

  it("routes hullLabelStem to the closest unobstructed hull vertex when a nearer lobe would cross another pill", () => {
    const box = { x: 200, y: 100, width: 100, height: 22 };
    // Closer left lobe (`x = 220`, gap 28) shoots straight through the neighbouring pill at `x = 160..226, y = 132..146`.
    // Slightly farther right lobe (`x = 270`, gap 36) clears the neighbour cleanly.
    const points = [{ x: 220, y: 150 }, { x: 270, y: 158 }];
    const neighbour = { x: 160, y: 132, width: 66, height: 14 };
    expect(hullLabelStem(points, box, 4)).toEqual({ x1: 220, y1: 150, x2: 220, y2: 122 });
    expect(hullLabelStem(points, box, 4, [neighbour])).toEqual({ x1: 270, y1: 158, x2: 270, y2: 122 });
    // Still omits the stem when the pill is flush (< minGap) against the closest hull vertex.
    expect(hullLabelStem([{ x: 220, y: 124 }, { x: 270, y: 158 }], box, 4, [neighbour])).toBeNull();
  });

  it("fans overlapping focused wire endpoints symmetrically across the ±π seam while leaving separated glyphs untouched", () => {
    const cx = 640, cy = 422, orbitPx = 24;
    const mk = (nodeId: string, angle: number) => ({
      nodeId,
      cx,
      cy,
      orbitPx,
      angle,
      px: cx + Math.cos(angle) * orbitPx,
      py: cy + Math.sin(angle) * orbitPx
    });
    // Two endpoints straddling the left edge (`±π`), ~5.8 px apart (< 12 px).
    const a = mk("payments", Math.PI - 0.12);
    const b = mk("payments", -Math.PI + 0.12);
    // One well-separated endpoint on the right edge (`0 rad`), plus an endpoint on another sphere.
    const right = mk("payments", 0);
    const other = mk("hub", Math.PI - 0.12);
    const fanned = fanOverlappingSphereEndpoints([a, b, right, other], 12);
    expect(fanned[0].moved).toBe(true);
    expect(fanned[1].moved).toBe(true);
    expect(fanned[2].moved).toBe(false);
    expect(fanned[3].moved).toBe(false);
    // Exact perimeter orbit radius preserved and symmetric angular separation reaches >= 12 px arc (`~11.87 px` chord).
    expect(Math.hypot(fanned[0].px - cx, fanned[0].py - cy)).toBeCloseTo(orbitPx, 6);
    expect(Math.hypot(fanned[1].px - cx, fanned[1].py - cy)).toBeCloseTo(orbitPx, 6);
    const chord = Math.hypot(fanned[0].px - fanned[1].px, fanned[0].py - fanned[1].py);
    const expectedChord = 2 * orbitPx * Math.sin(12 / (2 * orbitPx));
    expect(chord).toBeCloseTo(expectedChord, 5);
    // Mean `y` remains centered at `cy` (symmetric across `±π`).
    expect((fanned[0].py + fanned[1].py) * 0.5).toBeCloseTo(cy, 5);
  });

  it("places the action note outward and clears neighbor pills and viewport edges without moving the strip", () => {
    const viewport = { width: 1280, height: 605 };
    const note = { width: 200, height: 54 };
    const clientPill = { x: 767, y: 328, width: 117, height: 23 };
    const localViewPill = { x: 729, y: 400, width: 156, height: 22 };
    const strip = { x: 891, y: 319, width: 41, height: 41 };

    // Outward right side is wide open and clears both `client` and `localView`.
    expect(chooseActionNotePlacement(strip, note, viewport, [clientPill, localViewPill], "right")).toEqual({
      side: "right",
      shiftX: 0,
      shiftY: 0
    });

    // Even when `below` is preferred, a blocking neighbor pill pushes the note onto the clear right side.
    expect(chooseActionNotePlacement(strip, note, viewport, [clientPill, localViewPill], "below")).toEqual({
      side: "right",
      shiftX: 0,
      shiftY: 0
    });

    // Near the right viewport edge, `right` overflows so it falls back to `below` clamped horizontally inside the 8 px margin.
    const edgeStrip = { x: 1220, y: 300, width: 41, height: 41 };
    expect(chooseActionNotePlacement(edgeStrip, note, viewport, [], "right")).toEqual({
      side: "below",
      shiftX: -68.5,
      shiftY: 0
    });

    // Near the top viewport edge on the outward right side, it stays `right` and shifts down into the 8 px margin.
    const topStrip = { x: 200, y: 4, width: 41, height: 20 };
    expect(chooseActionNotePlacement(topStrip, note, viewport, [], "right")).toEqual({
      side: "right",
      shiftX: 0,
      shiftY: 21
    });
  });

  it("treats only tiny unselected non-main, non-landmark peripheral wrappers as quiet for picking", () => {
    const base = {
      scanRootFlow: true,
      hasMain: true,
      isMain: false,
      isSecondaryLandmark: false,
      isWrapped: true,
      groupFiles: 2,
      isSelectedOrPinned: false,
      isHoveredOrPartner: false,
      drawnRadiusPx: QUIET_STAR_MIN_PX - 1
    };
    expect(isQuietPeripheralWrapper(base)).toBe(true);
    expect(isQuietPeripheralWrapper({ ...base, groupFiles: 11 })).toBe(true);
    expect(isQuietPeripheralWrapper({ ...base, groupFiles: 12 })).toBe(false);
    expect(isQuietPeripheralWrapper({ ...base, drawnRadiusPx: QUIET_STAR_MIN_PX })).toBe(false);
    expect(isQuietPeripheralWrapper({ ...base, isMain: true })).toBe(false);
    expect(isQuietPeripheralWrapper({ ...base, isSecondaryLandmark: true })).toBe(false);
    expect(isQuietPeripheralWrapper({ ...base, isWrapped: false })).toBe(false);
    expect(isQuietPeripheralWrapper({ ...base, scanRootFlow: false })).toBe(false);
    expect(isQuietPeripheralWrapper({ ...base, isSelectedOrPinned: true })).toBe(false);
    expect(isQuietPeripheralWrapper({ ...base, isHoveredOrPartner: true })).toBe(false);
  });

  it("partitions popped directory paths from emergent community and sub-community shell IDs", () => {
    const result = partitionPoppedEntries(["src/client", "community:src/a.ts", "subcommunity:src/b.ts", "docs"]);
    expect([...result.directories]).toEqual(["src/client", "docs"]);
    expect([...result.communities]).toEqual(["community:src/a.ts", "subcommunity:src/b.ts"]);
  });

  it("formats directory-hub tooltip counts honestly for docs-only, mixed, and empty folders", () => {
    expect(formatDirectoryHubCount(0, 1)).toBe("1 visible document");
    expect(formatDirectoryHubCount(0, 3)).toBe("3 visible documents");
    expect(formatDirectoryHubCount(1, 0)).toBe("1 visible file");
    expect(formatDirectoryHubCount(2, 4)).toBe("2 visible files");
    expect(formatDirectoryHubCount(0, 0)).toBe("0 visible files");
  });
});
