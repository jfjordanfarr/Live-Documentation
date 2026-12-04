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
      filters: { ...DEFAULT_SNAPSHOT.filters, showRelatedDocs: true } }));
    expect(restored.layout).toEqual(layout);
    expect(restored.filters.showRelatedDocs).toBe(true);
    expect(applyLayoutSettings(getDefaultTuning(), restored.layout)).toEqual(tuning);
    expect(decompressSnapshot(compressSnapshot(DEFAULT_SNAPSHOT)).layout).toBeUndefined();
    expect(decompressSnapshot(compressSnapshot(DEFAULT_SNAPSHOT)).filters.showRelatedDocs).toBeUndefined();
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
    expect(readLayoutSettings({ forceGraph: { gravity: 0.1, groupWrappers: "cloud-rim" } })).toEqual({ forceGraph: { gravity: 0.1, groupWrappers: "cloud-rim" } });
    expect(readLayoutSettings({ forceGraph: { groupWrappers: "cloud-rim" } })).toEqual({ forceGraph: { groupWrappers: "cloud-rim" } });
    expect(readLayoutSettings({ forceGraph: { groupWrappers: "balloon" } })).toBeUndefined();
    expect(readLayoutSettings({ localMap: { groupWrappers: "cloud-rim" } })).toBeUndefined();
    const tuning = getDefaultTuning();
    tuning.forceGraph.groupWrappers = "skin";
    expect(layoutSettingsOf(tuning).forceGraph?.groupWrappers).toBe("skin");
    const restored = decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, perspective: "3d", layout: layoutSettingsOf(tuning) }));
    expect(applyLayoutSettings(getDefaultTuning(), restored.layout).forceGraph.groupWrappers).toBe("skin");
  });

  it("carries Beyond the Hops only at everything, and opens a link that does not say it at next-step (default since 2026-11-24)", () => {
    const horizon = getDefaultTuning();
    expect(horizon.forceGraph.beyondHops).toBe("next-step");
    expect(layoutSettingsOf(horizon).forceGraph).not.toHaveProperty("beyondHops");
    expect(readLayoutSettings({ forceGraph: { beyondHops: "next-step" } })).toBeUndefined();
    expect(readLayoutSettings({ forceGraph: { beyondHops: "far" } })).toBeUndefined();
    const everything = getDefaultTuning();
    everything.forceGraph.beyondHops = "everything";
    expect(layoutSettingsOf(everything).forceGraph?.beyondHops).toBe("everything");
    const restored = decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, perspective: "3d", layout: layoutSettingsOf(everything) }));
    expect(applyLayoutSettings(getDefaultTuning(), restored.layout).forceGraph.beyondHops).toBe("everything");
    // A link made at next-step opens at next-step in a browser whose own tuning holds everything.
    expect(applyLayoutSettings(everything, layoutSettingsOf(horizon)).forceGraph.beyondHops).toBe("next-step");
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

  it("carries a closed directory's look only when it is not the skin with cells, and reads its absence as the skin (2026-11-15)", () => {
    const cells = getDefaultTuning();
    expect(cells.localMap.closedDirectory).toBe("cells");
    expect(layoutSettingsOf(cells).localMap).not.toHaveProperty("closedDirectory");
    expect(readLayoutSettings({ localMap: { closedDirectory: "cells" } })).toBeUndefined();
    expect(readLayoutSettings({ localMap: { closedDirectory: "balloon" } })).toBeUndefined();
    // The folded membrane was deleted on 2026-11-15: a link or a stored choice that names it shows the default.
    expect(readLayoutSettings({ localMap: { closedDirectory: "folded" } })).toBeUndefined();
    for (const look of ["box", "stack"] as const) {
      const tuning = getDefaultTuning();
      tuning.localMap.closedDirectory = look;
      expect(readLayoutSettings({ localMap: { closedDirectory: look } })).toEqual({ localMap: { closedDirectory: look } });
      const restored = decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, layout: layoutSettingsOf(tuning) }));
      expect(applyLayoutSettings(getDefaultTuning(), restored.layout).localMap.closedDirectory).toBe(look);
      // A link made with the skin shows the skin in a browser whose own tuning last held another look.
      const plain = decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, layout: layoutSettingsOf(cells) }));
      expect(applyLayoutSettings(tuning, plain.layout).localMap.closedDirectory).toBe("cells");
      // An address that carries no layout at all leaves the browser's own choice alone.
      expect(applyLayoutSettings(tuning, undefined).localMap.closedDirectory).toBe(look);
    }
  });

  it("carries Descriptions Zoomed Out only when away from first-line, and reads its absence as first-line (default since 2026-11-24)", () => {
    const kept = getDefaultTuning();
    expect(kept.localMap.descriptionsZoomedOut).toBe("first-line");
    expect(layoutSettingsOf(kept).localMap).not.toHaveProperty("descriptionsZoomedOut");
    expect(readLayoutSettings({ localMap: { descriptionsZoomedOut: "first-line" } })).toBeUndefined();
    expect(readLayoutSettings({ localMap: { descriptionsZoomedOut: "all" } })).toBeUndefined();
    const hidden = getDefaultTuning();
    hidden.localMap.descriptionsZoomedOut = "hidden";
    const restored = decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, layout: layoutSettingsOf(hidden) }));
    expect(applyLayoutSettings(getDefaultTuning(), restored.layout).localMap.descriptionsZoomedOut).toBe("hidden");
    // A link made with the default shows first-line in a browser whose own tuning hides descriptions.
    const plain = decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, layout: layoutSettingsOf(kept) }));
    expect(applyLayoutSettings(hidden, plain.layout).localMap.descriptionsZoomedOut).toBe("first-line");
    expect(applyLayoutSettings(hidden, undefined).localMap.descriptionsZoomedOut).toBe("hidden");
  });

  it("carries Step and Cut Counted only when away from lines and on (defaults since 2026-11-24)", () => {
    const plain = getDefaultTuning();
    expect([plain.localMap.step, plain.localMap.cutCounted]).toEqual(["lines", "on"]);
    expect(layoutSettingsOf(plain).localMap).not.toHaveProperty("step");
    expect(layoutSettingsOf(plain).localMap).not.toHaveProperty("cutCounted");
    expect(readLayoutSettings({ localMap: { step: "lines", cutCounted: "on" } })).toBeUndefined();
    for (const step of ["whole", "least"] as const) {
      const chosen = getDefaultTuning();
      chosen.localMap.step = step;
      chosen.localMap.cutCounted = "off";
      const carried = decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, layout: layoutSettingsOf(chosen) }));
      expect(carried.layout?.localMap).toMatchObject({ step, cutCounted: "off" });
      expect(applyLayoutSettings(getDefaultTuning(), carried.layout).localMap).toMatchObject({ step, cutCounted: "off" });
      const unsaid = decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, layout: layoutSettingsOf(plain) }));
      expect(applyLayoutSettings(chosen, unsaid.layout).localMap).toMatchObject({ step: "lines", cutCounted: "on" });
    }
  });

  it("carries the skin's shape and its cells' colour only when they are not the defaults: the tab, and the kinds' colours, the owner's choice of 2026-11-16", () => {
    const plain = getDefaultTuning();
    expect([plain.localMap.closedShape, plain.localMap.closedCells]).toEqual(["tab", "kind"]);
    expect(layoutSettingsOf(plain).localMap).not.toHaveProperty("closedShape");
    expect(layoutSettingsOf(plain).localMap).not.toHaveProperty("closedCells");
    expect(readLayoutSettings({ localMap: { closedShape: "tab", closedCells: "kind" } })).toBeUndefined();
    expect(readLayoutSettings({ localMap: { closedShape: "triangle", closedCells: "rainbow" } })).toBeUndefined();
    for (const shape of ["round", "square"] as const) {
      const tuning = getDefaultTuning();
      tuning.localMap.closedShape = shape;
      tuning.localMap.closedCells = "grey";
      const restored = decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, layout: layoutSettingsOf(tuning) }));
      expect(restored.layout?.localMap).toMatchObject({ closedShape: shape, closedCells: "grey" });
      expect(applyLayoutSettings(getDefaultTuning(), restored.layout).localMap).toMatchObject({ closedShape: shape, closedCells: "grey" });
      // A link made with the defaults shows them in a browser whose own tuning holds the other choices.
      const unsaid = decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, layout: layoutSettingsOf(plain) }));
      expect(applyLayoutSettings(tuning, unsaid.layout).localMap).toMatchObject({ closedShape: "tab", closedCells: "kind" });
      expect(applyLayoutSettings(tuning, undefined).localMap).toMatchObject({ closedShape: shape, closedCells: "grey" });
    }
  });

  it("carries Hidden Files only when it is not Cells under name, the default since 2026-11-18, and reads its absence as the default", () => {
    const plain = getDefaultTuning();
    expect(plain.localMap.hiddenFiles).toBe("under");
    expect(layoutSettingsOf(plain).localMap).not.toHaveProperty("hiddenFiles");
    expect(readLayoutSettings({ localMap: { hiddenFiles: "under" } })).toBeUndefined();
    expect(readLayoutSettings({ localMap: { hiddenFiles: "sparkles" } })).toBeUndefined();
    // Cells beside name and the count, the default until 2026-11-18, are each carried.
    for (const value of ["cells", "count"] as const) {
      const chosen = getDefaultTuning();
      chosen.localMap.hiddenFiles = value;
      const carried = decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, layout: layoutSettingsOf(chosen) }));
      expect(carried.layout?.localMap?.hiddenFiles).toBe(value);
      expect(applyLayoutSettings(getDefaultTuning(), carried.layout).localMap.hiddenFiles).toBe(value);
    }
    const count = getDefaultTuning();
    count.localMap.hiddenFiles = "count";
    // A link made with the default shows it in a browser whose own tuning holds the count; no link keeps the browser's own.
    const unsaid = decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, layout: layoutSettingsOf(plain) }));
    expect(applyLayoutSettings(count, unsaid.layout).localMap.hiddenFiles).toBe("under");
    expect(applyLayoutSettings(count, undefined).localMap.hiddenFiles).toBe("count");
  });

  it("carries Arrival only when it is not the pull-back with its look changed after, the default since 2026-11-22, and reads its absence as that", () => {
    const plain = getDefaultTuning();
    expect(plain.localMap.arrival).toBe("then-neighbours-after");
    expect(layoutSettingsOf(plain).localMap).not.toHaveProperty("arrival");
    expect(readLayoutSettings({ localMap: { arrival: "then-neighbours-after" } })).toBeUndefined();
    expect(readLayoutSettings({ localMap: { arrival: "everywhere" } })).toBeUndefined();
    // Reading size, the default until 2026-11-22, and every other choice are each carried.
    for (const value of ["reading", "then-neighbours", "then-neighbours-before", "neighbours"] as const) {
      const chosen = getDefaultTuning();
      chosen.localMap.arrival = value;
      const carried = decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, layout: layoutSettingsOf(chosen) }));
      expect(carried.layout?.localMap?.arrival).toBe(value);
      expect(applyLayoutSettings(getDefaultTuning(), carried.layout).localMap.arrival).toBe(value);
      // A link made with the default shows the default in a browser whose own tuning holds another choice.
      const unsaid = decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, layout: layoutSettingsOf(plain) }));
      expect(applyLayoutSettings(chosen, unsaid.layout).localMap.arrival).toBe("then-neighbours-after");
    }
  });

  it("carries Arrival Waits and Wire Answers only when they are not their defaults since 2026-11-22, waiting while attended and on", () => {
    const plain = getDefaultTuning();
    expect([plain.localMap.arrivalWaits, plain.localMap.wireAnswers]).toEqual(["attended", "on"]);
    expect(layoutSettingsOf(plain).localMap).not.toHaveProperty("arrivalWaits");
    expect(layoutSettingsOf(plain).localMap).not.toHaveProperty("wireAnswers");
    expect(readLayoutSettings({ localMap: { arrivalWaits: "attended", wireAnswers: "on" } })).toBeUndefined();
    for (const waits of ["never", "pointed"] as const) {
      const chosen = getDefaultTuning();
      chosen.localMap.arrivalWaits = waits;
      chosen.localMap.wireAnswers = "off";
      const carried = decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, layout: layoutSettingsOf(chosen) }));
      expect(carried.layout?.localMap).toMatchObject({ arrivalWaits: waits, wireAnswers: "off" });
      expect(applyLayoutSettings(getDefaultTuning(), carried.layout).localMap).toMatchObject({ arrivalWaits: waits, wireAnswers: "off" });
      const unsaid = decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, layout: layoutSettingsOf(plain) }));
      expect(applyLayoutSettings(chosen, unsaid.layout).localMap).toMatchObject({ arrivalWaits: "attended", wireAnswers: "on" });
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

  it("carries Unconnected only when it dims or shows, and reads its absence as folded (2026-11-24)", () => {
    const plain = getDefaultTuning();
    expect(plain.localMap.unconnected).toBe("folded");
    expect(layoutSettingsOf(plain).localMap).not.toHaveProperty("unconnected");
    expect(readLayoutSettings({ localMap: { unconnected: "folded" } })).toBeUndefined();
    expect(readLayoutSettings({ localMap: { unconnected: "hidden" } })).toBeUndefined();
    for (const choice of ["dimmed", "shown"] as const) {
      const chosen = getDefaultTuning();
      chosen.localMap.unconnected = choice;
      const carried = decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, layout: layoutSettingsOf(chosen) }));
      expect(carried.layout?.localMap?.unconnected).toBe(choice);
      expect(applyLayoutSettings(getDefaultTuning(), carried.layout).localMap.unconnected).toBe(choice);
      const unsaid = decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, layout: layoutSettingsOf(plain) }));
      expect(applyLayoutSettings(chosen, unsaid.layout).localMap.unconnected).toBe("folded");
    }
  });

  it("carries Backing Marks only when it is the Rings trial, and reads its absence as Edge and Ring (2026-11-27)", () => {
    const plain = getDefaultTuning();
    expect(plain.localMap.backingMarks).toBe("edge");
    expect(layoutSettingsOf(plain).localMap).not.toHaveProperty("backingMarks");
    expect(readLayoutSettings({ localMap: { backingMarks: "edge" } })).toBeUndefined();
    expect(readLayoutSettings({ localMap: { backingMarks: "halo" } })).toBeUndefined();
    const chosen = getDefaultTuning();
    chosen.localMap.backingMarks = "rings";
    const carried = decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, layout: layoutSettingsOf(chosen) }));
    expect(carried.layout?.localMap?.backingMarks).toBe("rings");
    expect(applyLayoutSettings(getDefaultTuning(), carried.layout).localMap.backingMarks).toBe("rings");
    const unsaid = decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, layout: layoutSettingsOf(plain) }));
    expect(applyLayoutSettings(chosen, unsaid.layout).localMap.backingMarks).toBe("edge");
  });

  it("opens a link in the three looks unless it says the ladder, which it carries only when chosen (2026-11-13)", () => {
    // The default is the three looks, and a link made with it does not write it.
    const three = getDefaultTuning();
    expect(three.localMap.zoomLooks).toBe("three");
    expect(layoutSettingsOf(three).localMap).not.toHaveProperty("zoomLooks");
    // A link with the ladder chosen carries it through the address and opens in it, whatever the browser last held.
    const stepped = getDefaultTuning();
    stepped.localMap.zoomLooks = "stepped";
    const ladder = decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, layout: layoutSettingsOf(stepped) }));
    expect(ladder.layout?.localMap?.zoomLooks).toBe("stepped");
    expect(applyLayoutSettings(getDefaultTuning(), ladder.layout).localMap.zoomLooks).toBe("stepped");
    // A link with the 2D map's settings and no Zoom Looks, made before the trial or since with the default, opens in
    // the three looks even in a browser whose own tuning holds the ladder; one that says "three", as links of November
    // 10 to 13 may, likewise.
    const unsaid = decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, layout: { localMap: { columnGap: 72 } } }));
    expect(applyLayoutSettings(stepped, unsaid.layout).localMap.zoomLooks).toBe("three");
    expect(applyLayoutSettings(stepped, readLayoutSettings({ localMap: { columnGap: 72, zoomLooks: "three" } })).localMap.zoomLooks).toBe("three");
    expect(readLayoutSettings({ localMap: { zoomLooks: "three" } })).toBeUndefined();
    expect(readLayoutSettings({ localMap: { zoomLooks: "ladder" } })).toBeUndefined();
    // An address that carries no layout at all leaves the browser's own choice alone.
    expect(applyLayoutSettings(stepped, undefined).localMap.zoomLooks).toBe("stepped");
  });

  it("opens a link with files only when zoomed out fully unless it says the cards keep their size, carried only when chosen", () => {
    // Files only is the default since 2026-11-15, a design change by the owner's eye and a comparison with the cards'
    // rows drawn as bars; until then the default kept the cards' size and a link wrote files only. A link made with the
    // default does not write it.
    const files = getDefaultTuning();
    expect(files.localMap.overviewFiles).toBe("files");
    expect(layoutSettingsOf(files).localMap).not.toHaveProperty("overviewFiles");
    // A link with the cards' size chosen carries it through the address and opens in it, whatever the browser last held.
    const keep = getDefaultTuning();
    keep.localMap.overviewFiles = "keep";
    const restored = decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, layout: layoutSettingsOf(keep) }));
    expect(restored.layout?.localMap?.overviewFiles).toBe("keep");
    expect(applyLayoutSettings(getDefaultTuning(), restored.layout).localMap.overviewFiles).toBe("keep");
    // A link with the 2D map's settings and no choice opens with files only even in a browser whose own tuning holds the
    // cards' size; a link of the trial's days that says files only says nothing now, and a value the control does not
    // offer carries nothing.
    const unsaid = decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, layout: { localMap: { columnGap: 72 } } }));
    expect(applyLayoutSettings(keep, unsaid.layout).localMap.overviewFiles).toBe("files");
    expect(readLayoutSettings({ localMap: { overviewFiles: "files" } })).toBeUndefined();
    expect(readLayoutSettings({ localMap: { overviewFiles: "flow" } })).toBeUndefined();
    // An address that carries no layout at all leaves the browser's own choice alone.
    expect(applyLayoutSettings(keep, undefined).localMap.overviewFiles).toBe("keep");
  });

  it("carries Flow Ancestors and Structure Lines only when away from their defaults, and restores defaults when omitted (2026-11-25)", () => {
    const plain = getDefaultTuning();
    expect(plain.localMap.flowAncestors).toBe("local");
    expect(plain.forceGraph.structureLines).toBe("hover-file");
    expect(layoutSettingsOf(plain).localMap).not.toHaveProperty("flowAncestors");
    expect(layoutSettingsOf(plain).forceGraph).not.toHaveProperty("structureLines");
    expect(readLayoutSettings({ localMap: { flowAncestors: "local" } })).toBeUndefined();
    expect(readLayoutSettings({ localMap: { flowAncestors: "unknown" } })).toBeUndefined();
    expect(readLayoutSettings({ forceGraph: { structureLines: "hover-file" } })).toBeUndefined();
    expect(readLayoutSettings({ forceGraph: { structureLines: "all" } })).toBeUndefined();

    const wholeTree = getDefaultTuning();
    wholeTree.localMap.flowAncestors = "whole-tree";
    const wholeCarried = decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, layout: layoutSettingsOf(wholeTree) }));
    expect(wholeCarried.layout?.localMap?.flowAncestors).toBe("whole-tree");
    expect(applyLayoutSettings(getDefaultTuning(), wholeCarried.layout).localMap.flowAncestors).toBe("whole-tree");
    expect(applyLayoutSettings(wholeTree, layoutSettingsOf(plain)).localMap.flowAncestors).toBe("local");
    expect(applyLayoutSettings(wholeTree, undefined).localMap.flowAncestors).toBe("whole-tree");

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

  it("carries Structure Members in a link only away from Around, and reads its absence as Around (2026-12-02)", () => {
    const plain = getDefaultTuning();
    expect(plain.forceGraph.structureMembers).toBe("around");
    expect(layoutSettingsOf(plain).forceGraph).not.toHaveProperty("structureMembers");
    expect(readLayoutSettings({ forceGraph: { structureMembers: "around" } })).toBeUndefined();
    expect(readLayoutSettings({ forceGraph: { structureMembers: "fan" } })).toBeUndefined();
    for (const members of ["hand", "plate"] as const) {
      const chosen = getDefaultTuning();
      chosen.forceGraph.structureMembers = members;
      const carried = decompressSnapshot(compressSnapshot({ ...DEFAULT_SNAPSHOT, perspective: "3d", layout: layoutSettingsOf(chosen) }));
      expect(carried.layout?.forceGraph?.structureMembers).toBe(members);
      expect(applyLayoutSettings(getDefaultTuning(), carried.layout).forceGraph.structureMembers).toBe(members);
      expect(applyLayoutSettings(chosen, layoutSettingsOf(plain)).forceGraph.structureMembers).toBe("around");
      expect(applyLayoutSettings(chosen, undefined).forceGraph.structureMembers).toBe(members);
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
});
