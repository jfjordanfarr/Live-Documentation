import { describe, expect, it } from "vitest";

import { applyLayoutPreset, applyLayoutSettings, layoutSettingsOf, readLayoutSettings } from "./layout-presets";
import { compressSnapshot, decompressSnapshot, DEFAULT_SNAPSHOT, payloadToSnapshot, snapshotToPayload, type CompressedPayload } from "./persistence/compressed-url-state";
import { getDefaultTuning } from "./persistence/local-storage";

describe("shared packing preferences", () => {
  it("sets both layouts together while preserving coupling, symbol sizes and unrelated controls", () => {
    const original = getDefaultTuning();
    original.forceGraph.coupling = 1.7;
    original.forceGraph.symbolScale = 0.6;
    original.localMap.moveMs = 900;
    original.bezier.stubFactor = 0.4;
    const before = JSON.stringify(original);
    const compact = applyLayoutPreset(original, "compact");
    expect(compact.localMap.columnGap).toBeLessThan(original.localMap.columnGap);
    expect(compact.forceGraph.linkGap).toBeLessThan(original.forceGraph.linkGap);
    expect(compact.forceGraph).toMatchObject({ coupling: 1.7, symbolScale: 0.6 });
    expect(compact.localMap.moveMs).toBe(900);
    expect(compact.bezier.stubFactor).toBe(0.4);
    expect(applyLayoutPreset(compact, "relaxed")).toEqual(original);
    expect(JSON.stringify(original)).toBe(before);
  });

  it("shares custom values exactly and keeps older addresses free of invented overrides", () => {
    const tuning = applyLayoutPreset(getDefaultTuning(), "compact");
    tuning.forceGraph.coupling = 1.7;
    tuning.localMap.itemGap = 18;
    const layout = layoutSettingsOf(tuning);
    const restored = decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, perspective: "3d", layout,
      filters: { ...DEFAULT_SNAPSHOT.filters, showDocs: false } }));
    expect(restored.layout).toEqual(layout);
    expect(restored.filters.showDocs).toBe(false);
    expect(applyLayoutSettings(getDefaultTuning(), restored.layout)).toEqual(tuning);
    expect(decompressSnapshot(compressSnapshot(DEFAULT_SNAPSHOT)).layout).toBeUndefined();
    expect(decompressSnapshot(compressSnapshot(DEFAULT_SNAPSHOT)).filters.showDocs).toBe(true);
  });

  it("carries the Return Cost in a link, in pixels of wire bounded to its control, since the search's choice depends on it (2026-11-16)", () => {
    const tuning = getDefaultTuning();
    tuning.localMap.returnCost = 350;
    const layout = layoutSettingsOf(tuning);
    expect(layout.localMap?.returnCost).toBe(350);
    const restored = decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, layout }));
    expect(applyLayoutSettings(getDefaultTuning(), restored.layout).localMap.returnCost).toBe(350);
    expect(readLayoutSettings({ localMap: { returnCost: 99999 } })).toEqual({ localMap: { returnCost: 5000 } });
    expect(readLayoutSettings({ localMap: { returnCost: 330 } })).toEqual({ localMap: { returnCost: 325 } });
  });

  it("rejects malformed groups and nonnumeric values and bounds public controls", () => {
    expect(readLayoutSettings(null)).toBeUndefined();
    expect(readLayoutSettings({ localMap: [], forceGraph: { charge: Infinity, coupling: "2", nodeSize: null } })).toBeUndefined();
    expect(readLayoutSettings({ localMap: { itemGap: -1, unknown: 99 }, forceGraph: { nodeSize: 0, coupling: 100 } }))
      .toEqual({ localMap: { itemGap: 8 }, forceGraph: { nodeSize: 1, coupling: 3 } });
    expect(readLayoutSettings({ localMap: { columnGap: 73 }, forceGraph: { nodeSize: 4.1 } }))
      .toEqual({ localMap: { columnGap: 72 }, forceGraph: { nodeSize: 4 } });
  });

  it("carries the wrappers' look beside the numbers, for a link or a saved tuning, and drops an unknown one", () => {
    expect(readLayoutSettings({ forceGraph: { gravity: 0.1, groupWrappers: "off" } })).toEqual({ forceGraph: { gravity: 0.1, groupWrappers: "off" } });
    expect(readLayoutSettings({ forceGraph: { groupWrappers: "skin" } })).toEqual({ forceGraph: { groupWrappers: "skin" } });
    expect(readLayoutSettings({ forceGraph: { groupWrappers: "cloud-rim" } })).toBeUndefined();
    expect(readLayoutSettings({ forceGraph: { groupWrappers: "balloon" } })).toBeUndefined();
    expect(readLayoutSettings({ localMap: { groupWrappers: "off" } })).toBeUndefined();
    const tuning = getDefaultTuning();
    tuning.forceGraph.groupWrappers = "skin";
    expect(layoutSettingsOf(tuning).forceGraph?.groupWrappers).toBe("skin");
    const restored = decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, perspective: "3d", layout: layoutSettingsOf(tuning) }));
    expect(applyLayoutSettings(getDefaultTuning(), restored.layout).forceGraph.groupWrappers).toBe("skin");
  });

  it("silently ignores all retired Bucket A tuning keys in legacy links and layout settings without corrupting active settings (2026-12-06)", () => {
    const base = snapshotToPayload({ ...DEFAULT_SNAPSHOT, perspective: "3d" });
    const legacyLayout = {
      forceGraph: {
        hops: 3,
        beyondHops: "everything",
        structureMembers: "plate",
        gravity: 0.1
      },
      localMap: {
        wireAnswers: "off",
        moveClock: "every-frame",
        holdStill: "hover",
        cardText: "grow",
        zoomLooks: "stepped",
        flowAncestors: "whole-tree",
        closedDirectory: "box",
        hiddenFiles: "count",
        mirrorTurn: "slide",
        unconnected: "shown",
        backingMarks: "rings",
        cutCounted: "off",
        closedShape: "square",
        closedCells: "grey",
        overviewFiles: "keep",
        descriptionsZoomedOut: "hidden",
        columnGap: 72
      }
    };
    const opened = payloadToSnapshot({ ...base, l: legacyLayout as CompressedPayload["l"] });
    expect(opened.perspective).toBe("3d");
    expect(opened.layout).toEqual({
      forceGraph: { gravity: 0.1 },
      localMap: { columnGap: 72 }
    });
    const applied = applyLayoutSettings(getDefaultTuning(), opened.layout);
    expect(applied.forceGraph).toEqual({ ...getDefaultTuning().forceGraph, gravity: 0.1 });
    expect(applied.localMap).toEqual({ ...getDefaultTuning().localMap, columnGap: 72 });
    // Purely retired objects return undefined rather than empty partial groups.
    expect(readLayoutSettings({
      forceGraph: { hops: 2, beyondHops: "everything", structureMembers: "around" },
      localMap: { closedDirectory: "stack", backingMarks: "rings", zoomLooks: "stepped", unconnected: "dimmed" }
    })).toBeUndefined();
  });

  it("opens a link that says a Drag, either value, with the value unread, since a drag swings since 2026-11-23", () => {
    // Links made while Tuning's Drag was on trial (2026-11-22 and 23) carry "swings"; none carried "holds", the default,
    // but a hand-made one might. Either opens, with the link's other settings and without the word.
    const base = snapshotToPayload({ ...DEFAULT_SNAPSHOT, perspective: "3d" });
    for (const drag of ["holds", "swings"]) {
      const opened = payloadToSnapshot({ ...base, l: { forceGraph: { drag, gravity: 0.1 } } as CompressedPayload["l"] });
      expect(opened.perspective, drag).toBe("3d");
      expect(opened.layout, drag).toEqual({ forceGraph: { gravity: 0.1 } });
      expect(applyLayoutSettings(getDefaultTuning(), opened.layout).forceGraph, drag).toEqual({ ...getDefaultTuning().forceGraph, gravity: 0.1 });
      expect(readLayoutSettings({ forceGraph: { drag } }), drag).toBeUndefined();
    }
  });

  it("opens a link in Structure unless it says Flow, which it carries only when chosen (2026-11-25)", () => {
    // The default is Structure (the grid, Folder Grid until 2026-12-04), and a link made with it does not write it.
    const grid = getDefaultTuning();
    expect(grid.localMap.directoryLayout).toBe("structure");
    expect(layoutSettingsOf(grid).localMap).not.toHaveProperty("directoryLayout");
    expect(readLayoutSettings({ localMap: { directoryLayout: "spiral" } })).toBeUndefined();
    // Nor does a link that names the default, by its old name or its new one: the default is what it opens in.
    expect(readLayoutSettings({ localMap: { directoryLayout: "grid" } })).toBeUndefined();
    expect(readLayoutSettings({ localMap: { directoryLayout: "structure" } })).toBeUndefined();
    // The unwrapped flow was a second trial value for one afternoon; a link that names it carries nothing.
    expect(readLayoutSettings({ localMap: { directoryLayout: "flow-tall" } })).toBeUndefined();
    // A link with Flow chosen carries it through the address and opens in it, whatever the browser last held.
    const flow = getDefaultTuning();
    flow.localMap.directoryLayout = "flow";
    expect(readLayoutSettings({ localMap: { directoryLayout: "flow" } })).toEqual({ localMap: { directoryLayout: "flow" } });
    const restored = decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, layout: layoutSettingsOf(flow) }));
    expect(restored.layout?.localMap?.directoryLayout).toBe("flow");
    expect(applyLayoutSettings(getDefaultTuning(), restored.layout).localMap.directoryLayout).toBe("flow");
    // A link with the 2D map's settings and no Opened Directory opens in Structure even in a browser whose own tuning holds
    // Flow; one that explicitly says "grid", its name before 2026-12-04, likewise reads as the default.
    const unsaid = decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, layout: layoutSettingsOf(grid) }));
    expect(applyLayoutSettings(flow, unsaid.layout).localMap.directoryLayout).toBe("structure");
    expect(applyLayoutSettings(flow, readLayoutSettings({ localMap: { columnGap: 72, directoryLayout: "grid" } })).localMap.directoryLayout).toBe("structure");
    // An address that carries no layout at all leaves the browser's own choice alone.
    expect(applyLayoutSettings(flow, undefined).localMap.directoryLayout).toBe("flow");
  });

  it("carries Step only when away from lines (default since 2026-11-24)", () => {
    const plain = getDefaultTuning();
    expect(plain.localMap.step).toBe("lines");
    expect(layoutSettingsOf(plain).localMap).not.toHaveProperty("step");
    expect(readLayoutSettings({ localMap: { step: "lines" } })).toBeUndefined();
    for (const step of ["whole", "least"] as const) {
      const chosen = getDefaultTuning();
      chosen.localMap.step = step;
      const carried = decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, layout: layoutSettingsOf(chosen) }));
      expect(carried.layout?.localMap).toMatchObject({ step });
      expect(applyLayoutSettings(getDefaultTuning(), carried.layout).localMap).toMatchObject({ step });
      const unsaid = decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, layout: layoutSettingsOf(plain) }));
      expect(applyLayoutSettings(chosen, unsaid.layout).localMap).toMatchObject({ step: "lines" });
    }
  });

  it("carries Arrival only when away from then-neighbours (the default), and normalizes legacy then-neighbours-after/before to default", () => {
    const plain = getDefaultTuning();
    expect(plain.localMap.arrival).toBe("then-neighbours");
    expect(layoutSettingsOf(plain).localMap).not.toHaveProperty("arrival");
    expect(readLayoutSettings({ localMap: { arrival: "then-neighbours" } })).toBeUndefined();
    expect(readLayoutSettings({ localMap: { arrival: "then-neighbours-after" } })).toBeUndefined();
    expect(readLayoutSettings({ localMap: { arrival: "then-neighbours-before" } })).toBeUndefined();
    expect(readLayoutSettings({ localMap: { arrival: "everywhere" } })).toBeUndefined();
    for (const value of ["reading", "neighbours"] as const) {
      const chosen = getDefaultTuning();
      chosen.localMap.arrival = value;
      const carried = decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, layout: layoutSettingsOf(chosen) }));
      expect(carried.layout?.localMap?.arrival).toBe(value);
      expect(applyLayoutSettings(getDefaultTuning(), carried.layout).localMap.arrival).toBe(value);
      // A link made with the default shows the default in a browser whose own tuning holds another choice.
      const unsaid = decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, layout: layoutSettingsOf(plain) }));
      expect(applyLayoutSettings(chosen, unsaid.layout).localMap.arrival).toBe("then-neighbours");
    }
  });

  it("carries Arrival Waits only when it is not its default since 2026-11-22, waiting while attended", () => {
    const plain = getDefaultTuning();
    expect(plain.localMap.arrivalWaits).toBe("attended");
    expect(layoutSettingsOf(plain).localMap).not.toHaveProperty("arrivalWaits");
    expect(readLayoutSettings({ localMap: { arrivalWaits: "attended" } })).toBeUndefined();
    for (const waits of ["never", "pointed"] as const) {
      const chosen = getDefaultTuning();
      chosen.localMap.arrivalWaits = waits;
      const carried = decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, layout: layoutSettingsOf(chosen) }));
      expect(carried.layout?.localMap).toMatchObject({ arrivalWaits: waits });
      expect(applyLayoutSettings(getDefaultTuning(), carried.layout).localMap).toMatchObject({ arrivalWaits: waits });
      const unsaid = decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, layout: layoutSettingsOf(plain) }));
      expect(applyLayoutSettings(chosen, unsaid.layout).localMap).toMatchObject({ arrivalWaits: "attended" });
    }
  });

  it("carries the arrival's rest, held to its lever's range and step", () => {
    const chosen = getDefaultTuning();
    chosen.localMap.arrivalRest = 3;
    const carried = decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, layout: layoutSettingsOf(chosen) }));
    expect(applyLayoutSettings(getDefaultTuning(), carried.layout).localMap.arrivalRest).toBe(3);
    expect(readLayoutSettings({ localMap: { arrivalRest: 0.1 } })?.localMap?.arrivalRest).toBe(0.5);
    expect(readLayoutSettings({ localMap: { arrivalRest: 99 } })?.localMap?.arrivalRest).toBe(6);
    expect(readLayoutSettings({ localMap: { arrivalRest: 1.7 } })?.localMap?.arrivalRest).toBe(1.75);
  });

  it("carries the arrival's rest only where it is not its default, and reads its absence as the default", () => {
    // A share of the defaults said arrivalRest 1.5 (the gate of 2026-11-22, local-map-packing.spec.ts): a lever of the
    // arrival, it is carried as Arrival and Arrival Waits are.
    expect(layoutSettingsOf(getDefaultTuning()).localMap).not.toHaveProperty("arrivalRest");
    expect(readLayoutSettings({ localMap: { arrivalRest: 1.5, columnGap: 72 } })?.localMap).toEqual({ columnGap: 72 });
    const chosen = getDefaultTuning();
    chosen.localMap.arrivalRest = 3;
    // A link that carries Local Map settings and says nothing of the rest shows the default in a browser that chose another.
    expect(applyLayoutSettings(chosen, { localMap: { columnGap: 72 } }).localMap.arrivalRest).toBe(1.5);
    expect(applyLayoutSettings(chosen, undefined).localMap.arrivalRest).toBe(3);
  });

  it("carries Framing only when it follows the pins, and reads its absence as by hand (2026-11-19)", () => {
    const plain = getDefaultTuning();
    expect(plain.localMap.framing).toBe("hand");
    expect(layoutSettingsOf(plain).localMap).not.toHaveProperty("framing");
    expect(readLayoutSettings({ localMap: { framing: "hand" } })).toBeUndefined();
    const chosen = getDefaultTuning();
    chosen.localMap.framing = "follows";
    const carried = decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, layout: layoutSettingsOf(chosen) }));
    expect(carried.layout?.localMap?.framing).toBe("follows");
    expect(applyLayoutSettings(getDefaultTuning(), carried.layout).localMap.framing).toBe("follows");
    const unsaid = decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, layout: layoutSettingsOf(plain) }));
    expect(applyLayoutSettings(chosen, unsaid.layout).localMap.framing).toBe("hand");
  });

  it("carries Way Down only when it carries the question, and reads its absence as the folder alone (2026-11-22)", () => {
    const plain = getDefaultTuning();
    expect(plain.localMap.wayDown).toBe("alone");
    expect(layoutSettingsOf(plain).localMap).not.toHaveProperty("wayDown");
    expect(readLayoutSettings({ localMap: { wayDown: "alone" } })).toBeUndefined();
    expect(readLayoutSettings({ localMap: { wayDown: "everything" } })).toBeUndefined();
    const chosen = getDefaultTuning();
    chosen.localMap.wayDown = "question";
    // A path asked on the board says what it is by the lever's word, so the link made there carries the lever.
    const carried = decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, layout: layoutSettingsOf(chosen) }));
    expect(carried.layout?.localMap?.wayDown).toBe("question");
    expect(applyLayoutSettings(getDefaultTuning(), carried.layout).localMap.wayDown).toBe("question");
    const unsaid = decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, layout: layoutSettingsOf(plain) }));
    expect(applyLayoutSettings(chosen, unsaid.layout).localMap.wayDown).toBe("alone");
  });

  it("carries Structure Lines only when away from its default, and restores the default when omitted (2026-11-25)", () => {
    const plain = getDefaultTuning();
    expect(plain.forceGraph.structureLines).toBe("hover-file");
    expect(layoutSettingsOf(plain).forceGraph).not.toHaveProperty("structureLines");
    expect(readLayoutSettings({ forceGraph: { structureLines: "hover-file" } })).toBeUndefined();
    expect(readLayoutSettings({ forceGraph: { structureLines: "all" } })).toBeUndefined();

    for (const mode of ["on-demand", "none"] as const) {
      const chosen = getDefaultTuning();
      chosen.forceGraph.structureLines = mode;
      const carried = decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, perspective: "3d", layout: layoutSettingsOf(chosen) }));
      expect(carried.layout?.forceGraph?.structureLines).toBe(mode);
      expect(applyLayoutSettings(getDefaultTuning(), carried.layout).forceGraph.structureLines).toBe(mode);
      expect(applyLayoutSettings(chosen, layoutSettingsOf(plain)).forceGraph.structureLines).toBe("hover-file");
      expect(applyLayoutSettings(chosen, undefined).forceGraph.structureLines).toBe(mode);
    }
  });

  it("harmlessly ignores legacy Wire Routing values in links and settings now that 3D wires are always straight (2026-11-25)", () => {
    const base = snapshotToPayload({ ...DEFAULT_SNAPSHOT, perspective: "3d" });
    for (const wireRouting of ["bundled", "straight", "curved"]) {
      const opened = payloadToSnapshot({ ...base, l: { forceGraph: { wireRouting, gravity: 0.1 } } as CompressedPayload["l"] });
      expect(opened.perspective, wireRouting).toBe("3d");
      expect(opened.layout, wireRouting).toEqual({ forceGraph: { gravity: 0.1 } });
      expect(applyLayoutSettings(getDefaultTuning(), opened.layout).forceGraph, wireRouting).toEqual({ ...getDefaultTuning().forceGraph, gravity: 0.1 });
      expect(readLayoutSettings({ forceGraph: { wireRouting } }), wireRouting).toBeUndefined();
    }
  });

  it("carries 3D Flow Polarity only when away from its default and restores default when omitted (2026-12-07)", () => {
    const plain = getDefaultTuning();
    expect(plain.forceGraph.flowPolarity).toBe("hyphae");
    expect(layoutSettingsOf(plain).forceGraph).not.toHaveProperty("flowPolarity");
    expect(readLayoutSettings({ forceGraph: { flowPolarity: "hyphae" } })).toBeUndefined();
    expect(readLayoutSettings({ forceGraph: { flowPolarity: "unknown" } })).toBeUndefined();

    for (const mode of ["gentle", "outward", "off"] as const) {
      const chosen = getDefaultTuning();
      chosen.forceGraph.flowPolarity = mode;
      const carried = decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, perspective: "3d", layout: layoutSettingsOf(chosen) }));
      expect(carried.layout?.forceGraph?.flowPolarity).toBe(mode);
      expect(applyLayoutSettings(getDefaultTuning(), carried.layout).forceGraph.flowPolarity).toBe(mode);
      expect(applyLayoutSettings(chosen, layoutSettingsOf(plain)).forceGraph.flowPolarity).toBe("hyphae");
      expect(applyLayoutSettings(chosen, undefined).forceGraph.flowPolarity).toBe(mode);
    }
  });
});
