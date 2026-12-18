/** Pure unit tests for World Map click safety and exact door-portal frame projection. */
import * as fs from "node:fs";
import * as path from "node:path";
import { describe, expect, it } from "vitest";

import {
  DENSE_DOOR_HIDE_MIN,
  DENSE_L1_MAX_NAMES_PER_REGION,
  DENSE_LABEL_CULL_MIN,
  DENSE_VIEWPORT_CULL_MIN,
  DOOR_PORT_LABEL_PAD,
  DOOR_PORT_RADIUS,
  GROUPED_UNMATCHED_MIN,
  MAX_VISIBLE_STRANDS,
  comparePieceLabelPriority,
  computeDoorPortalFrame,
  countPinsByPiece,
  distinctUnmatchedReferences,
  escapeBreakableText,
  formatPieceCounts,
  hoverAddressLabel,
  resolveBoardClick,
  resolvedDoorPortHalfPx,
  rewriteSvgIds,
  scopeWorldPrintCss,
  shouldIncludeBoardTool,
  unionPrintBoxes,
  type DoorPortalSource
} from "./controller";
import { isCacheableLabelMove, placePiece, shouldResetLabelSlots, wallOf, wallPoint, type LabelMove } from "./layout";
import { offersDoorId, usesDoorId, type WorldFocus, type WorldRoad } from "./model";
import { REST_ELEVATION, WORLD_LOD_BASE_PIECE_PX, screenPointOf3D, worldZoomLodBand, type Camera, type Pivot, type Screen, type WorldZoomLodBand } from "./projection";

describe("World Map safe background click and active-pin toggle", () => {
  const hub: WorldFocus = { kind: "piece", id: "hub" };
  const portal: WorldFocus = { kind: "piece", id: "portal" };
  const door: WorldFocus = { kind: "door", id: "offers:gateway:POST api/payments" };

  it("clears only transient hover on empty background click and never wipes held pins", () => {
    expect(resolveBoardClick(null, null)).toBe("clear-hover");
    expect(resolveBoardClick(null, hub)).toBe("clear-hover");
    expect(resolveBoardClick(null, door)).toBe("clear-hover");
  });

  it("unpins only when clicking the currently active pinned target", () => {
    expect(resolveBoardClick(hub, hub)).toBe("unpin-active");
    expect(resolveBoardClick(door, door)).toBe("unpin-active");
    expect(resolveBoardClick(portal, hub)).toBe("pin");
    expect(resolveBoardClick(hub, null)).toBe("pin");
    expect(resolveBoardClick(door, hub)).toBe("pin");
  });
});

describe("World Map door-portal screen frame projection", () => {
  const camera: Camera = { theta: 0, phi: REST_ELEVATION };
  const pivot: Pivot = { x: 400, y: 300 };
  const screen: Screen = { x: 320, y: 180, k: 0.92 };
  const origin: [number, number] = [18, 44];

  const portalPiece = placePiece("portal", "cube", [180, 240]);
  const gatewayPiece = placePiece("gateway", "cube", [540, 240]);

  const postRoadId = "portal>gateway:POST api/payments:contract";
  const getRoadId = "portal>gateway:GET api/payments/{paymentId}:contract";
  const standsRoadId = "gateway>contracts::source";

  const roads: Array<Pick<WorldRoad, "id" | "from" | "to" | "kind" | "door">> = [
    { id: postRoadId, from: "portal", to: "gateway", kind: "call", door: { name: "POST api/payments", kind: "route" } },
    { id: getRoadId, from: "portal", to: "gateway", kind: "call", door: { name: "GET api/payments/{paymentId}", kind: "route" } },
    { id: standsRoadId, from: "gateway", to: "contracts", kind: "stands" }
  ];

  const postWall = wallOf(camera, gatewayPiece, [portalPiece.cx, portalPiece.cy]);
  const postAnchor = wallPoint(camera, gatewayPiece, postWall, [portalPiece.cx, portalPiece.cy], 1 / 3);
  const getAnchor = wallPoint(camera, gatewayPiece, postWall, [portalPiece.cx, portalPiece.cy], 2 / 3);
  const usesWall = wallOf(camera, portalPiece, [gatewayPiece.cx, gatewayPiece.cy]);
  const usesAnchor = wallPoint(camera, portalPiece, usesWall, [gatewayPiece.cx, gatewayPiece.cy], 0.5);

  const postKey = offersDoorId("gateway", "POST api/payments");
  const getKey = offersDoorId("gateway", "GET api/payments/{paymentId}");
  const usesKey = usesDoorId("portal", "gateway");
  const ghostKey = "ghost:gateway:configuration:net.tcp://missing";

  const doors: DoorPortalSource[] = [
    { key: postKey, piece: "gateway", role: "offers", roads: [postRoadId], anchor: postAnchor },
    { key: getKey, piece: "gateway", role: "offers", roads: [getRoadId], anchor: getAnchor },
    { key: usesKey, piece: "portal", role: "uses", roads: [postRoadId, getRoadId], anchor: usesAnchor },
    { key: ghostKey, piece: "gateway", role: "uses", roads: [], anchor: wallPoint(camera, gatewayPiece, "E", [700, 240], 0.5) }
  ];

  it("projects an offers door with exact 4 corners, wall normal, camera bearing, and far calling-circle anchor", () => {
    const frame = computeDoorPortalFrame({ kind: "door", id: postKey }, doors, roads, camera, pivot, screen, origin);
    expect(frame).not.toBeNull();
    expect(frame!.doorKey).toBe(postKey);
    expect(frame!.piece).toBe("gateway");
    expect(frame!.role).toBe("offers");
    expect(frame!.shape).toBe("square");
    expect(frame!.portRadiusPx).toBe(DOOR_PORT_RADIUS);
    expect(frame!.camera).toEqual({ theta: camera.theta, phi: camera.phi, k: screen.k });
    expect(frame!.wallNormal).toEqual([postAnchor.out[0], postAnchor.out[1], 0]);
    expect(frame!.roadId).toBe(postRoadId);

    const expectedCenter = screenPointOf3D(camera, pivot, screen, postAnchor.p, origin);
    const expectedFar = screenPointOf3D(camera, pivot, screen, usesAnchor.p, origin);
    expect(frame!.center[0]).toBeCloseTo(expectedCenter[0], 10);
    expect(frame!.center[1]).toBeCloseTo(expectedCenter[1], 10);
    expect(frame!.farAnchor![0]).toBeCloseTo(expectedFar[0], 10);
    expect(frame!.farAnchor![1]).toBeCloseTo(expectedFar[1], 10);
    expect(frame!.farDoor).toEqual({ doorKey: usesKey, piece: "portal", role: "uses", shape: "circle" });

    // Centroid of both wall-plane corners and fixed-size glyph corners matches center to sub-pixel precision.
    const [tl, tr, br, bl] = frame!.corners;
    expect((tl[0] + tr[0] + br[0] + bl[0]) / 4).toBeCloseTo(expectedCenter[0], 10);
    expect((tl[1] + tr[1] + br[1] + bl[1]) / 4).toBeCloseTo(expectedCenter[1], 10);
    expect(frame!.glyphCorners[1][0] - frame!.glyphCorners[0][0]).toBeCloseTo(DOOR_PORT_RADIUS * 2, 10);
    expect(frame!.glyphCorners[3][1] - frame!.glyphCorners[0][1]).toBeCloseTo(DOOR_PORT_RADIUS * 2, 10);
  });

  it("matches the exact same opening corners and far endpoint when queried by call road id", () => {
    const byDoor = computeDoorPortalFrame({ kind: "door", id: postKey }, doors, roads, camera, pivot, screen, origin);
    const byRoad = computeDoorPortalFrame({ kind: "road", id: postRoadId }, doors, roads, camera, pivot, screen, origin);
    expect(byRoad).toEqual(byDoor);

    const byGetRoad = computeDoorPortalFrame({ kind: "road", id: getRoadId }, doors, roads, camera, pivot, screen, origin);
    expect(byGetRoad?.doorKey).toBe(getKey);
    expect(byGetRoad?.center).not.toEqual(byDoor?.center);
    expect(byGetRoad?.farAnchor).toEqual(byDoor?.farAnchor);
  });

  it("projects a uses circle door and prefers the active pinned road when multiple calls share it", () => {
    const defaultUses = computeDoorPortalFrame({ kind: "door", id: usesKey }, doors, roads, camera, pivot, screen, origin);
    expect(defaultUses?.role).toBe("uses");
    expect(defaultUses?.shape).toBe("circle");
    expect(defaultUses?.farDoor?.doorKey).toBe(postKey);

    const pinnedGetUses = computeDoorPortalFrame(
      { kind: "door", id: usesKey }, doors, roads, camera, pivot, screen, origin, { kind: "road", id: getRoadId }
    );
    expect(pinnedGetUses?.roadId).toBe(getRoadId);
    expect(pinnedGetUses?.farDoor?.doorKey).toBe(getKey);
  });

  it("returns null farAnchor for unwired ghost doors and null frame for stand roads or non-door focuses", () => {
    const ghost = computeDoorPortalFrame({ kind: "door", id: ghostKey }, doors, roads, camera, pivot, screen, origin);
    expect(ghost).not.toBeNull();
    expect(ghost!.farAnchor).toBeNull();
    expect(ghost!.farDoor).toBeUndefined();

    expect(computeDoorPortalFrame({ kind: "road", id: standsRoadId }, doors, roads, camera, pivot, screen, origin)).toBeNull();
    expect(computeDoorPortalFrame({ kind: "piece", id: "gateway" }, doors, roads, camera, pivot, screen, origin)).toBeNull();
    expect(computeDoorPortalFrame({ kind: "region", id: "CLOUD" }, doors, roads, camera, pivot, screen, origin)).toBeNull();
    expect(computeDoorPortalFrame({ kind: "door", id: "offers:gateway:missing" }, doors, roads, camera, pivot, screen, origin)).toBeNull();
  });

  it("scales wall-plane and glyph corners cleanly when an L3 close-up passes an enlarged portRadiusPx", () => {
    const closeUpRadius = 12;
    const baseFrame = computeDoorPortalFrame({ kind: "door", id: postKey }, doors, roads, camera, pivot, screen, origin);
    const scaledFrame = computeDoorPortalFrame(
      { kind: "door", id: postKey }, doors, roads, camera, pivot, screen, origin, null, closeUpRadius
    );
    expect(scaledFrame).not.toBeNull();
    expect(scaledFrame!.portRadiusPx).toBe(closeUpRadius);
    expect(scaledFrame!.center[0]).toBeCloseTo(baseFrame!.center[0], 10);
    expect(scaledFrame!.center[1]).toBeCloseTo(baseFrame!.center[1], 10);
    expect(scaledFrame!.glyphCorners[1][0] - scaledFrame!.glyphCorners[0][0]).toBeCloseTo(closeUpRadius * 2, 10);
    expect(scaledFrame!.glyphCorners[3][1] - scaledFrame!.glyphCorners[0][1]).toBeCloseTo(closeUpRadius * 2, 10);
    const [tl, tr, br, bl] = scaledFrame!.corners;
    expect((tl[0] + tr[0] + br[0] + bl[0]) / 4).toBeCloseTo(scaledFrame!.center[0], 10);
    expect((tl[1] + tr[1] + br[1] + bl[1]) / 4).toBeCloseTo(scaledFrame!.center[1], 10);
    const ratio = closeUpRadius / DOOR_PORT_RADIUS;
    expect(tr[0] - tl[0]).toBeCloseTo((baseFrame!.corners[1][0] - baseFrame!.corners[0][0]) * ratio, 10);
    expect(bl[1] - tl[1]).toBeCloseTo((baseFrame!.corners[3][1] - baseFrame!.corners[0][1]) * ratio, 10);
  });

  it("never retains stale L3 off-screen label offsets across a 56 -> 300 -> 56 px zoom round-trip", () => {
    const startK = 56.07 / WORLD_LOD_BASE_PIECE_PX;
    const peakK = 300.85 / WORLD_LOD_BASE_PIECE_PX;
    const slots = new Map<string, LabelMove>();
    let lastSlotK = Number.NaN;
    let lastSlotLod: WorldZoomLodBand = "L2";

    const step = (k: number, candidateMove: LabelMove): LabelMove => {
      const lod = worldZoomLodBand(WORLD_LOD_BASE_PIECE_PX * k, lastSlotLod);
      if (shouldResetLabelSlots(lastSlotK, k, lastSlotLod, lod)) {
        slots.clear();
        lastSlotK = k;
        lastSlotLod = lod;
      }
      const chosen = slots.get("payments") ?? candidateMove;
      if (isCacheableLabelMove(chosen)) {
        slots.set("payments", chosen);
      } else {
        slots.delete("payments");
      }
      return chosen;
    };

    // Start settled at resting home at 56.07 px.
    expect(step(startK, { rise: 0, shift: 0 })).toEqual({ rise: 0, shift: 0 });
    // Zoom into gateway at 300.85 px where off-screen payments picks an extreme side move.
    const atL3 = step(peakK, { rise: 264, shift: -4.2 });
    expect(atL3).toEqual({ rise: 264, shift: -4.2 });
    expect(slots.has("payments")).toBe(false);
    // Wheel back out to 56.07 px: label settles straight back to resting home with 0 px detachment.
    expect(step(startK, { rise: 0, shift: 0 })).toEqual({ rise: 0, shift: 0 });
  });

  it("deduplicates unmatched references by distinct (basis, kind, name) and groups >= 4 on one wall", () => {
    expect(GROUPED_UNMATCHED_MIN).toBe(4);
    const list = distinctUnmatchedReferences([
      { label: "sp_helptext", basis: "contract", opening: "procedure", files: ["a.cs"] },
      { label: "sp_helptext", basis: "contract", opening: "procedure", files: ["b.cs"] },
      { label: "sp_helptext", basis: "configuration", opening: "procedure", files: ["c.cs"] },
      { label: "usp_Post", basis: "contract", opening: "procedure", files: ["a.cs"] },
      { label: "usp_Audit", basis: "contract", opening: "procedure", files: ["a.cs"] },
      { label: "usp_Refund", basis: "contract", opening: "procedure", files: ["a.cs"] }
    ]);
    expect(list).toHaveLength(5);
    expect(list.length).toBeGreaterThanOrEqual(GROUPED_UNMATCHED_MIN);
    expect(list.map((g) => `${g.basis}:${g.label}`)).toEqual([
      "contract:sp_helptext",
      "configuration:sp_helptext",
      "contract:usp_Post",
      "contract:usp_Audit",
      "contract:usp_Refund"
    ]);
  });

  it("namespaces every print SVG defs ID and url(#...) reference without prefix collisions", () => {
    const input = `<svg><defs><linearGradient id="world-grad-1"/><linearGradient id="world-grad-10"/><filter id="world-blur"/><clipPath id="world-excl-3"><path d="M0,0"/></clipPath></defs>`
      + `<path stroke="url(#world-grad-1)"/><path style="stroke: url(#world-grad-10)"/><path style="stroke: url(&quot;#world-grad-10&quot;);"/>`
      + `<g clip-path="url(#world-excl-3)"/><polygon filter="url(#world-blur)"/><use href="#world-grad-1"/></svg>`;
    const output = rewriteSvgIds(input, "world-print-");
    expect(output).toContain('id="world-print-world-grad-1"');
    expect(output).toContain('id="world-print-world-grad-10"');
    expect(output).toContain('id="world-print-world-blur"');
    expect(output).toContain('id="world-print-world-excl-3"');
    expect(output).toContain('clip-path="url(#world-print-world-excl-3)"');
    expect(output).not.toContain('id="world-excl-');
    expect(output).not.toContain("url(#world-excl-");
    expect(output).toContain('stroke="url(#world-print-world-grad-1)"');
    expect(output).toContain('style="stroke: url(#world-print-world-grad-10)"');
    expect(output).toContain('style="stroke: url(&quot;#world-print-world-grad-10&quot;);"');
    expect(output).toContain('filter="url(#world-print-world-blur)"');
    expect(output).toContain('href="#world-print-world-grad-1"');
    expect(output).not.toContain('id="world-grad-');
    expect(output).not.toContain("url(#world-grad-");
    expect(output).not.toContain("url(&quot;#world-grad-");
    expect(output).not.toContain("url(#world-blur)");
  });

  it("formats World Map piece file and symbol counts with en-US thousands commas and singular/plural nouns", () => {
    expect(formatPieceCounts(2089, 9108)).toBe("2,089 files · 9,108 symbols");
    expect(formatPieceCounts(1, 1)).toBe("1 file · 1 symbol");
    expect(formatPieceCounts(0, 12)).toBe("0 files · 12 symbols");
    expect(formatPieceCounts(1234567, 0)).toBe("1,234,567 files · 0 symbols");
  });

  it("omits Save board on read-only snapshots while preserving all other World Map toolbar actions", () => {
    expect(shouldIncludeBoardTool("save", true)).toBe(false);
    expect(shouldIncludeBoardTool("save", false)).toBe(true);
    for (const act of ["rotl", "rotr", "tilt", "connections", "under", "snap", "theme", "fit", "reset"]) {
      expect(shouldIncludeBoardTool(act, true), act).toBe(true);
      expect(shouldIncludeBoardTool(act, false), act).toBe(true);
    }
  });

  it("scopes exported World Map print CSS under .world-print-svg so rules cannot leak onto the host sheet", () => {
    const raw = `
      svg { font-size: 13px; }
      .w-road.declared, .w-stand.declared { stroke-dasharray: 6 6; }
      text { paint-order: normal; stroke: none; }
      .w-shadow { opacity: 0.45; } .w-strands, text.w-sub { display: none; }
    `;
    const scoped = scopeWorldPrintCss(raw);
    expect(scoped).toContain(".world-print-svg { font-size: 13px; }");
    expect(scoped).toContain(".world-print-svg .w-road.declared, .world-print-svg .w-stand.declared { stroke-dasharray: 6 6; }");
    expect(scoped).toContain(".world-print-svg text { paint-order: normal; stroke: none; }");
    expect(scoped).toContain(".world-print-svg .w-shadow { opacity: 0.45; } .world-print-svg .w-strands, .world-print-svg text.w-sub { display: none; }");
    expect(scoped).not.toMatch(/(?:^|\n)\s*text\s*\{/u);
    // Idempotent when applied twice.
    expect(scopeWorldPrintCss(scoped)).toBe(scoped);
  });

  it("resets pinned evidence scrollTop on slice changes and avoids paint-order: stroke in printed World Map SVG", () => {
    const source = fs.readFileSync(path.join(__dirname, "controller.ts"), "utf8");
    expect(source).toContain("this.evidence.scrollTop = 0;");
    expect(source).toContain("box.scrollTop = 0;");
    expect(source).toContain('clone.setAttribute("class", "world-print-svg");');
    expect(source).toContain("styleNode.textContent = scopeWorldPrintCss(`");
    expect(source).toContain("w-print-halo");
    expect(source).toContain("paint-order: normal; stroke: none;");
    expect(source).not.toMatch(/paint-order:\s*stroke\s*;/u);
    expect(source).toContain("nothing on this board provides it");
    expect(source).toContain('<span class="k">offers</span>');
    expect(source).not.toContain('<span class="k">provides</span>');
    expect(source).toContain('isFocusedSlice ? "" : \' · <button type="button" class="world-slice-inline" data-slice-reset="1">Show all</button>\'');
    expect(source).toContain("formatFileCount(piece.files.length)");
    expect(source).toContain('<div class="h" id="world-evidence-title">${name} <span class="tier">${tier}</span></div>');
    expect(source).toContain('<span class="k">Declared between regions</span> ${');
    expect(source).toContain(".w-print-halo { fill: ${bg}; fill-opacity: 1; stroke: none; }");
    expect(source).toContain(".w-print-halo.board { fill: ${boardFill}; fill-opacity: 1; }");
    expect(source).toContain('clip-path", "url(#w-print-bench-clip)');
    expect(source).toContain('clip-path", "url(#w-print-outside-clip)');
    expect(source).toContain('backing.setAttribute("rx", "3.5");');
    expect(source).toContain(".w-pin-badge-bg { fill: ${ink}; stroke: ${boardFill}; stroke-width: 1.5; }");
    expect(source).toContain('class: "w-ghost-arm", "data-fixed"');
    expect(source).toContain("Math.abs(move.shift) * 1.5");
    expect(source).toContain("wires > 0 ? 48 + wires * 18 : 0");
    expect(source).toContain("const foreignPad = ownPiece ? 4 : 0;");
    expect(source).toContain("event.target === document.body || event.target === document.documentElement");
    expect(source).not.toContain("maybeEnter");
    expect(source).not.toContain("advanceZoomEntry");
    expect(MAX_VISIBLE_STRANDS).toBe(8);
    expect(source).toContain("const visible = Math.min(n, MAX_VISIBLE_STRANDS);");
    expect(source).toContain("Stands on ${n} ${n === 1 ? \"dependency\" : \"dependencies\"}");
    expect(source).toContain("sortWallDoors(wallList, placed, wall)");
    expect(source).toContain("clampStubArmLength(");
    expect(source).toContain('class: "w-root-cap"');
    expect(source).toContain("foreignOverlap * 2");
    expect(source).toContain("#world-add-folder-lot");
    expect(source).toContain("data-overlaps-add-lot");
    expect(source).toContain("this.onThemeChange?.(this.theme);");
    expect(source).toContain('box.style.display = pinned ? "flex" : "block";');
    expect(source).toContain("const benchTop = Math.min");
    expect(source).toContain("this.rebuildDrawCache(placedByPiece, silhouettes);");
    expect(source).toContain("updateFixedList(this.fixedNodes);");
    expect(source).toContain("createSpatialPointGrid(wirePoints, 64)");
    expect(source).toContain("createSpatialBoxGrid<OutlineEntry>(128)");
    expect(source).toContain('name.setAttribute("data-lod-culled", "true")');
    expect(source).toContain('this.world.dataset.dense = "true"');
    expect(source).toContain("clampDoorPortRadiusPx(");
    expect(source).toContain("const shouldCullNames = denseCull && !isL0;");
    expect(source).toContain("const nameZonePadX = isL1 && denseCull ? 18 : 8;");
    expect(source).toContain("const nameZonePadY = isL1 && denseCull ? 12 : 4;");
    expect(source).toContain("DENSE_L1_MAX_NAMES_PER_REGION");
    expect(source).toContain("zoneBundleEndpoints(");
    expect(source).toContain("zoneHeaderAnchor(");
    expect(source).toContain("isBarelyPeekingPiece(");
    expect(source).toContain("nearerOccludingPieces(");
    expect(source).toContain('class: "w-door-clip"');
    expect(source).toContain("doorHostFor(door.piece)");
    expect(source).toContain("doorHostFor(first.placed.name)");
    expect(source).toContain("hasZoneOverlap(");
    expect(source).toContain("clipsViewport(");
    expect(source).toContain("w-nowrap");
    expect(source).not.toContain("syncEvidenceScrollFade()");
    expect(source).toContain("visW < 18 || visW < resting.width * 0.25");
    expect(source).not.toContain('<span aria-hidden="true">· </span>${bundle.count}');
    expect(source).toContain("w-nested-glyph");
    expect(source).toContain("w-nested-glyph-offset");
    expect(source).toContain("NESTED_REPO_GLYPH_PATHS");
    expect(source).not.toContain('svgElement("tspan", { class: "w-nested-glyph"');
    expect(source).toContain("formatNestedRepoStatus(");
    expect(source).toContain("data-open-directory");
    expect(source).toContain("world-nested-btn");
    expect(source).toContain("world-nested-status--empty");
    expect(source).toContain('this.layers.bundles.classList.toggle("has-focus"');
    expect(source).toContain("this.externalChromeNodes");
    expect(source).toContain('document.querySelector<HTMLElement>(".pin-tray-toggle")');
    expect(source).toContain("this.fixedNodesSkippedOffscreen = skippedAny;");
    expect(source).toContain("text.w-sub { font-weight: 400; font-size: 12px; fill: ${muted}; paint-order: normal; stroke: none; }");
    const methodBody = (startSig: string, nextSig: string): string =>
      source.slice(source.indexOf(startSig), source.indexOf(nextSig));
    expect(methodBody("private placeCamera(", "private updateGhostArms(")).not.toContain("querySelectorAll");
    expect(methodBody("private syncBundleMode(", "private applyCamera(")).not.toContain("querySelectorAll");
    expect(methodBody("private applyHover(", "private quietRoads(")).not.toContain("querySelectorAll");
    expect(methodBody("private quietRoads(", "private syncConnectionsCue(")).not.toContain("querySelectorAll");
    expect(methodBody("private panelAvoid(", "private pointOnWire(")).not.toContain("querySelectorAll");
    expect(methodBody("private pieceBox(", "private evidenceFor(")).not.toContain("querySelectorAll");
    const wheelBody = methodBody('on(this.root, "wheel",', 'on(svg, "dblclick",');
    expect(wheelBody).toContain("window.clearTimeout(this.restTimer);");
    expect(wheelBody).toContain("window.clearTimeout(this.bundleRestTimer);");
    expect(wheelBody).toContain("this.rest = NO_REST;");
    expect(source).toContain("w-layer-roads-front");
    expect(source).toContain("splitFrontWallRoadSegments(");
    expect(source).toContain("dashPhaseOffsetPx(");
    expect(source).toContain("buildZoneRoadBundles(");
    expect(source).toContain("shouldCollapseWallPorts(");
    expect(source).toContain("w-wall-capsule");

    const worldCss = fs.readFileSync(path.resolve(__dirname, "../../styles/world.css"), "utf8");
    expect(worldCss).toContain('.world[data-dense="true"][data-lod="L0"] text.w-zone');
    expect(worldCss).toContain('.world[data-dense="true"][data-lod="L1"] text.w-zone');
    expect(worldCss).toContain("font-size: 13px;");
    expect(worldCss).toContain('.world[data-dense="true"][data-lod="L2"] text.w-zone');
    expect(worldCss).toContain('.world[data-dense="true"][data-lod="L3"] text.w-zone');
    expect(worldCss).toContain('.world[data-lod="L1"][data-dense="true"] .w-door-group:not(.is-focused)');
    expect(worldCss).toContain('.world[data-lod="L2"][data-dense="true"] .w-door-group.dim-soft');
    expect(worldCss).toContain('.world text.w-name[data-lod-culled="true"]');
    expect(worldCss).toContain(".world .w-label.dim-soft text.w-sub");
    expect(worldCss).toContain('.world text.w-zone.dim-soft');
    expect(worldCss).toContain('.world[data-dense="true"] .w-road-group.is-focused .w-road.declared');
    expect(worldCss).toContain(".world .w-road-front");
    expect(worldCss).toContain(".w-layer-bundles");
    expect(worldCss).toContain(".w-layer-bundles.has-focus");
    expect(worldCss).toContain("opacity: 0.22;");
    expect(worldCss).toContain(".w-road-group.w-bundled");
    expect(worldCss).toContain(".w-wall-capsule-active");
    expect(worldCss).toContain(".world[data-dense=\"true\"] .w-door-group.w-port-collapsed {");
    expect(worldCss).toContain(".world-evidence .w-nowrap");
    expect(worldCss).not.toContain(".world-evidence.pinned[data-can-scroll-down]::after");
    expect(worldCss).not.toContain("filter: brightness(1.38)");
    expect(worldCss).toContain(".world-evidence .relations .wire-link");
    expect(worldCss).toContain(".world-evidence .list .f.world-nested-row");
    expect(worldCss).toContain(".world-evidence button.file.world-nested-btn");
    expect(worldCss).toContain(".world .w-nested-glyph");
    expect(worldCss).not.toContain("tspan.w-nested-glyph");
    expect(worldCss).toContain("align-items: first baseline;");
    expect(worldCss).toContain('.world text.w-zone[data-lod-culled="true"]');
    expect(worldCss).toContain(".world-evidence .relation > span:not(.k)");
    expect(worldCss).toMatch(/\.world text\.w-sub\s*\{[^}]*stroke:\s*var\(--w-halo\);/u);

    const shellCss = fs.readFileSync(path.resolve(__dirname, "../../styles/shell.css"), "utf8");
    expect(shellCss).toContain("#view-sources.sources-overlay.is-overlay::after");
    expect(shellCss).toContain("height: 32px;");

    const scannerCss = fs.readFileSync(path.resolve(__dirname, "../../styles/scanner.css"), "utf8");
    expect(scannerCss).toMatch(/\.scanner-trust-lead\s*\{[^}]*text-wrap:\s*balance;/u);
    expect(scannerCss).toMatch(/\.scanner-welcome-stage \.scanner-secondary-actions\s*\{[^}]*max-width:\s*420px;/u);
    expect(scannerCss).toMatch(/#scanner-choose-folder\s*\{[^}]*color:\s*var\(--text-secondary\);/u);
  });

  it("orders dense-board piece labels by focus tier, connection degree, then nearer depth", () => {
    expect(DENSE_LABEL_CULL_MIN).toBe(16);
    expect(DENSE_DOOR_HIDE_MIN).toBe(20);
    expect(DENSE_VIEWPORT_CULL_MIN).toBe(24);
    expect(DENSE_L1_MAX_NAMES_PER_REGION).toBe(6);
    const entries = [
      { id: "far-leaf", tier: 2 as const, degree: 1, depth: 10 },
      { id: "near-leaf", tier: 2 as const, degree: 1, depth: 50 },
      { id: "hub", tier: 2 as const, degree: 12, depth: -20 },
      { id: "neighbor", tier: 1 as const, degree: 1, depth: -100 },
      { id: "focused", tier: 0 as const, degree: 0, depth: -500 }
    ];
    expect(entries.sort(comparePieceLabelPriority).map((entry) => entry.id)).toEqual([
      "focused",
      "neighbor",
      "hub",
      "near-leaf",
      "far-leaf"
    ]);
  });

  it("inserts <wbr> break opportunities only after structural address separators while escaping HTML", () => {
    expect(escapeBreakableText("net.tcp://hub.onprem.example:8731/PaymentHub")).toBe(
      "net.<wbr>tcp://<wbr>hub.<wbr>onprem.<wbr>example:<wbr>8731/<wbr>PaymentHub"
    );
    expect(escapeBreakableText("<a&b>")).toBe("&lt;a&amp;b&gt;");
  });

  it("counts retained Local Map pins per World Map piece using longest-prefix folder ownership", () => {
    const pieces = [
      { name: "repo", folder: "." },
      { name: "gateway", folder: "Gateway" },
      { name: "gateway-wcf", folder: "Gateway/Wcf" },
      { name: "portal", folder: "Portal/" }
    ];
    const counts = countPinsByPiece(pieces, [
      "Gateway/Controllers/PaymentsController.cs",
      "Gateway/Controllers/PaymentsController.cs",
      "Gateway/Wcf/HubClient.cs",
      "Portal\\Program.cs",
      "README.md",
      "GatewayExtra/Other.cs",
      ""
    ]);
    expect(Object.fromEntries(counts)).toEqual({
      gateway: 2,
      "gateway-wcf": 1,
      portal: 1,
      repo: 2
    });
  });

  it("unions visible label line boxes into one tight backing rectangle while ignoring empty boxes", () => {
    expect(unionPrintBoxes([])).toBeNull();
    expect(unionPrintBoxes([{ x: 0, y: 0, width: 0, height: 12 }, { x: 1, y: 1, width: 10, height: 0 }])).toBeNull();
    expect(unionPrintBoxes([
      { x: -24, y: -32, width: 48, height: 14 },
      { x: -42, y: -16, width: 84, height: 11 }
    ])).toEqual({ x: -42, y: -32, width: 84, height: 27 });
  });

  it("compacts scheme-prefixed URIs inside transient hover peeks while leaving plain text intact", () => {
    expect(hoverAddressLabel("net.tcp://payments-staging.onprem.example:8732/PaymentService")).toBe("PaymentService");
    expect(hoverAddressLabel("https://jfjordanfarr.github.io/Live-Documentation/")).toBe("Live-Documentation");
    expect(hoverAddressLabel("https://nowhere.example/")).toBe("nowhere.example");
    expect(hoverAddressLabel("over net.tcp://hub.onprem.example:8731/PaymentHub")).toBe("over PaymentHub");
    expect(hoverAddressLabel("POST api/payments")).toBe("POST api/payments");
  });

  it("computes consistent door-port obstacle half-sizes across sparse and dense LOD bands", () => {
    expect(DOOR_PORT_LABEL_PAD).toBe(3);
    expect(resolvedDoorPortHalfPx("L2", false, DOOR_PORT_RADIUS, 1)).toBe(DOOR_PORT_RADIUS);
    expect(resolvedDoorPortHalfPx("L2", false, DOOR_PORT_RADIUS, 0.72, { wallHeightBoard: 32, wallSpanBoard: 60, wallCount: 1 })).toBe(DOOR_PORT_RADIUS);
    const denseTight = resolvedDoorPortHalfPx("L2", true, DOOR_PORT_RADIUS, 0.72, { wallHeightBoard: 12, wallSpanBoard: 40, wallCount: 4 });
    expect(denseTight).toBeGreaterThanOrEqual(1.6);
    expect(denseTight).toBeLessThan(DOOR_PORT_RADIUS);
    const l3Clamped = resolvedDoorPortHalfPx("L3", false, 8, 3, { wallHeightBoard: 6, wallSpanBoard: 40, wallCount: 2 });
    expect(l3Clamped).toBeLessThanOrEqual(12);
    expect(l3Clamped).toBeGreaterThan(0);
  });
});
