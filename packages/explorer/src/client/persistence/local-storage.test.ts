/** Protect viewer preferences and the active subject when restoring a place from browser storage. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { InspectionTarget } from "../types";
import { DEFAULT_RETURN_COST } from "../views/localView/cycle-order";
import { resolveLink } from "./link-resolve";
import {
  applyPersistedUi,
  changedFromDefaults,
  createPersistNavScheduler,
  createPersistUiScheduler,
  persistedNavKey,
  readPersistedNav,
  getDefaultFilters,
  getDefaultTuning,
  PERSISTED_UI_KEY,
  PERSISTED_UI_VERSION,
  readPersistedUi
} from "./local-storage";

const restoreTuning = (group: string, saved: string) => {
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (key: string) => key === PERSISTED_UI_KEY
        ? `{"version":${PERSISTED_UI_VERSION},"tuning":{"${group}":${saved}}}` : null,
      removeItem: vi.fn()
    }
  });
  return applyPersistedUi(
    { filters: getDefaultFilters(), tuning: getDefaultTuning() },
    readPersistedUi()
  ).tuning;
};

const restoreLocalMap = (saved: string) => restoreTuning("localMap", saved).localMap;

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

describe("persisted Show Unsupported Files", () => {
  const restoreFilters = (saved: string) => {
    vi.stubGlobal("window", {
      localStorage: { getItem: (key: string) => (key === PERSISTED_UI_KEY ? `{"version":${PERSISTED_UI_VERSION},"filters":${saved}}` : null), removeItem: vi.fn() }
    });
    return readPersistedUi()?.filters;
  };

  it("reads the switch under its name, and under the name it was saved by until 2026-12-04", () => {
    expect(restoreFilters('{"showUnsupported":false}')).toEqual({ showUnsupported: false });
    expect(restoreFilters('{"showUnread":false}')).toEqual({ showUnsupported: false });
    expect(restoreFilters('{"showUnsupported":true,"showUnread":false}')).toEqual({ showUnsupported: true });
  });

  it("defaults all five Display checkboxes to checked and persists Show Code and Show Docs cleanly (2026-12-06)", () => {
    expect(getDefaultFilters()).toEqual({
      showCode: true,
      showTests: true,
      showAssets: true,
      showDocs: true,
      showUnsupported: true
    });
    expect(restoreFilters('{"showCode":false,"showDocs":false}')).toEqual({ showCode: false, showDocs: false });
    expect(restoreFilters('{"showCode":true,"showDocs":true}')).toEqual({ showCode: true, showDocs: true });
    expect(restoreFilters('{"showCode":"no","showDocs":"no"}')).toEqual({});
    // Old showRelatedDocs / showCitingDocs keys are ignored cleanly without shims.
    expect(restoreFilters('{"showRelatedDocs":true,"showCitingDocs":true}')).toEqual({});
    const changed = { filters: { ...getDefaultFilters(), showCode: false, showDocs: false }, tuning: getDefaultTuning() };
    expect(changedFromDefaults(changed, { filters: getDefaultFilters(), tuning: getDefaultTuning() }))
      .toEqual({ filters: { showCode: false, showDocs: false } });
  });
});

describe("persisted membrane tuning", () => {
  it("adds the simplicity default to older settings while retaining the independent shape preferences", () => {
    expect(restoreLocalMap('{"membraneEvenness":2.5,"rowLevelness":1.25}')).toMatchObject({
      membraneEvenness: 2.5,
      membraneSimplicity: 200,
      rowLevelness: 1.25
    });
  });

  it.each([0, 50, 100, 1000])("restores a saved simplicity weight of %s", value => {
    expect(restoreLocalMap(`{"membraneSimplicity":${value}}`).membraneSimplicity).toBe(value);
  });

  it.each(["null", '"50"', "true", "{}", "[]", "1e999", "-1e999"])(
    "falls back from an invalid simplicity weight of %s without losing other saved tuning",
    value => {
      expect(restoreLocalMap(`{"membraneSimplicity":${value},"membraneEvenness":3,"rowLevelness":0.5}`))
        .toMatchObject({ membraneSimplicity: 200, membraneEvenness: 3, rowLevelness: 0.5 });
    }
  );
});

describe("persisted return cost (2026-11-16)", () => {
  it("starts at the ranking's default and restores a saved cost without losing other saved tuning", () => {
    expect(getDefaultTuning().localMap.returnCost).toBe(DEFAULT_RETURN_COST);
    expect(restoreLocalMap('{"returnCost":350,"rowLevelness":0.5}')).toMatchObject({ returnCost: 350, rowLevelness: 0.5 });
    expect(restoreLocalMap('{"returnCost":"3","rowLevelness":0.5}')).toMatchObject({ returnCost: DEFAULT_RETURN_COST, rowLevelness: 0.5 });
  });
});

describe("the 2D search's defaults (2026-11-30)", () => {
  // Eight starts before the picture and a least gain of 0.1 per cent since the owner's decision of 2026-11-30; two and
  // none while the two were that evening's trials. Saved Tuning holds only what differs from the defaults, so a browser
  // that never moved either lever saved neither and gets the new defaults; a moved value was saved and is kept.
  it("gives eight starts and 0.1 to a browser that saved neither, and keeps a saved choice of either", () => {
    expect(getDefaultTuning().localMap).toMatchObject({ orderStarts: 8, searchLeastGain: 0.1 });
    expect(restoreLocalMap('{"rowLevelness":0.5}')).toMatchObject({ orderStarts: 8, searchLeastGain: 0.1, rowLevelness: 0.5 });
    expect(restoreLocalMap('{"orderStarts":4}')).toMatchObject({ orderStarts: 4, searchLeastGain: 0.1 });
    expect(restoreLocalMap('{"searchLeastGain":0.5}')).toMatchObject({ orderStarts: 8, searchLeastGain: 0.5 });
    // A browser that chose 8 and 0.1 while they were trials saved them, holds the defaults now, and saves nothing more.
    const chosen = restoreTuning("localMap", '{"orderStarts":8,"searchLeastGain":0.1}');
    expect(chosen.localMap).toMatchObject({ orderStarts: 8, searchLeastGain: 0.1 });
    expect(changedFromDefaults({ filters: getDefaultFilters(), tuning: chosen }, { filters: getDefaultFilters(), tuning: getDefaultTuning() })).toEqual({});
  });
});

describe("persisted history tuning (2026-10-18)", () => {
  // Changed Files defaults to Dim since 2026-11-15, a design change: the owner wished a changed file to keep its kind's
  // colour while drawing the eye, which dimming the rest does. It was Glow, the changed drawn white.
  it("starts from steps laid out by date, linear time, since 2026-10-22, the ticks chosen automatically, two steps a second and the unchanged dimmed", () => {
    expect(getDefaultTuning().history).toEqual({ axis: "time", granularity: "auto", playRate: 2, changeEmphasis: "dim" });
  });

  it("restores a saved axis, granularity and play rate, and keeps the defaults for what is missing", () => {
    expect(restoreTuning("history", '{"axis":"steps","granularity":"month"}').history).toEqual({ axis: "steps", granularity: "month", playRate: 2, changeEmphasis: "dim" });
    expect(restoreTuning("history", '{"playRate":0.5}').history).toEqual({ axis: "time", granularity: "auto", playRate: 0.5, changeEmphasis: "dim" });
    // A saved Glow, the default until 2026-11-15, is kept.
    expect(restoreTuning("history", '{"changeEmphasis":"glow"}').history).toEqual({ axis: "time", granularity: "auto", playRate: 2, changeEmphasis: "glow" });
  });

  it.each(['{"axis":"sideways"}', '{"granularity":"fortnight"}', '{"playRate":0}', '{"playRate":"fast"}', '{"playRate":-2}', '{"changeEmphasis":"sparkle"}'])(
    "falls back from an invalid history setting of %s to the default",
    saved => {
      expect(restoreTuning("history", saved).history).toEqual({ axis: "time", granularity: "auto", playRate: 2, changeEmphasis: "dim" });
    }
  );
});

describe("persisted 3D discovery defaults", () => {
  it("starts with Skin without saved preferences", () => {
    vi.stubGlobal("window", { localStorage: { getItem: () => null, removeItem: vi.fn() } });
    expect(applyPersistedUi({ filters: getDefaultFilters(), tuning: getDefaultTuning() }, readPersistedUi()).tuning.forceGraph)
      .toMatchObject({ groupWrappers: "skin" });
  });

  it.each(['{}', '{"gravity":0.03}', '{"shellDepth":4}'])("fills sparse settings %s with Skin", saved => {
    expect(restoreTuning("forceGraph", saved).forceGraph).toMatchObject({ groupWrappers: "skin", ...JSON.parse(saved) });
  });

  it("retains each explicit choice while filling missing companions from defaults", () => {
    expect(restoreTuning("forceGraph", '{"groupWrappers":"off"}').forceGraph).toMatchObject({ groupWrappers: "off" });
    expect(restoreTuning("forceGraph", '{"groupWrappers":"skin","gravity":0.03}').forceGraph)
      .toMatchObject({ groupWrappers: "skin", gravity: 0.03 });
  });

  it.each(['"cloud"', '"cloud-rim"', '"balloon"', "1", "null", "true"])("falls back from an invalid choice of %s to Skin, keeping the rest", saved => {
    expect(restoreTuning("forceGraph", `{"groupWrappers":${saved},"gravity":0.03}`).forceGraph).toMatchObject({ groupWrappers: "skin", gravity: 0.03 });
  });

  it("defaults directoryLayout to structure, ignores retired structureLines, and clamps veilFrost (2026-12-15)", () => {
    const defaults = getDefaultTuning();
    expect(defaults.localMap.directoryLayout).toBe("structure");
    // Structure was called the grid until 2026-12-04, and was the default then too: a saved "grid" opens as it.
    expect(restoreLocalMap('{"directoryLayout":"grid"}').directoryLayout).toBe("structure");
    expect(restoreLocalMap('{"directoryLayout":"flow"}')).toMatchObject({ directoryLayout: "flow" });
    expect(restoreTuning("forceGraph", '{"structureLines":"none","gravity":0.03}').forceGraph).toEqual({ ...defaults.forceGraph, gravity: 0.03 });
    expect(defaults.forceGraph.veilFrost).toBe(0.65);
    expect(restoreTuning("forceGraph", '{"veilFrost":0.25}').forceGraph.veilFrost).toBe(0.25);
    expect(restoreTuning("forceGraph", '{"veilFrost":1.8}').forceGraph.veilFrost).toBe(1);
    expect(restoreTuning("forceGraph", '{"veilFrost":-0.5}').forceGraph.veilFrost).toBe(0);
  });

  it("defaults settleHold and tuned 3D forces while harmlessly ignoring legacy wireRouting and retired Bucket A values", () => {
    const defaults = getDefaultTuning();
    expect(defaults.forceGraph).toMatchObject({
      linkGap: 110, charge: 160, collisionGap: 8, coupling: 1.6, linkStrength: 0.3, gravity: 0.015, settleHold: 0.02
    });
    expect(restoreTuning("forceGraph", '{"settleHold":0}').forceGraph.settleHold).toBe(0);
    expect(restoreTuning("forceGraph", '{"wireRouting":"straight","gravity":0.03}').forceGraph).toEqual({ ...defaults.forceGraph, gravity: 0.03 });
    expect(restoreTuning("forceGraph", '{"wireRouting":"bundled"}').forceGraph).toEqual(defaults.forceGraph);
    // Legacy palette alias "legacy" resolves to internal key "today".
    expect(restoreTuning("appearance", '{"palette":"legacy"}').appearance.palette).toBe("today");
    expect(restoreTuning("appearance", '{"palette":"today"}').appearance.palette).toBe("today");
  });
});

describe("saving only what a person changed (2026-10-22)", () => {
  const defaults = () => ({ filters: getDefaultFilters(), tuning: getDefaultTuning() });

  it("finds nothing to save at the defaults, and only the settings that differ from them otherwise", () => {
    expect(changedFromDefaults(defaults(), defaults())).toEqual({});
    const state = defaults();
    state.filters.showAssets = false;
    const chosenTether = state.tuning.forceGraph.tether + 0.01;
    state.tuning.forceGraph.tether = chosenTether;
    state.tuning.history.axis = "steps";
    expect(changedFromDefaults(state, defaults())).toEqual({
      filters: { showAssets: false },
      tuning: { forceGraph: { tether: chosenTether }, history: { axis: "steps" } }
    });
  });

  it("writes only the changes, so that a default changed later reaches what was never touched", () => {
    vi.useFakeTimers();
    const store = new Map<string, string>();
    vi.stubGlobal("window", {
      localStorage: { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => store.set(key, value), removeItem: (key: string) => store.delete(key) },
      setTimeout,
      clearTimeout
    });
    const state = defaults();
    state.tuning.forceGraph.gravity = 0.03;
    createPersistUiScheduler(() => state).schedule();
    vi.advanceTimersByTime(149);
    expect(store.size).toBe(0);
    vi.advanceTimersByTime(1);
    expect(JSON.parse(store.get(PERSISTED_UI_KEY)!)).toEqual({ version: PERSISTED_UI_VERSION, tuning: { forceGraph: { gravity: 0.03 } } });
    const restored = applyPersistedUi(defaults(), readPersistedUi());
    expect(restored.tuning.forceGraph.gravity).toBe(0.03);
    expect(restored.tuning.history.axis).toBe(getDefaultTuning().history.axis);
  });

  it("persists per-surface Show Connections overrides only when away from surface defaults (2026-12-15)", () => {
    vi.useFakeTimers();
    const store = new Map<string, string>();
    vi.stubGlobal("window", {
      localStorage: { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => store.set(key, value), removeItem: (key: string) => store.delete(key) },
      setTimeout,
      clearTimeout
    });
    createPersistUiScheduler(() => ({
      ...defaults(),
      showConnections: { "3d-flow": true, "2d-flow": false, "2d-structure": false, "3d-structure": false }
    })).schedule();
    vi.advanceTimersByTime(150);
    expect(JSON.parse(store.get(PERSISTED_UI_KEY)!)).toEqual({
      version: PERSISTED_UI_VERSION,
      showConnections: { "3d-flow": true, "2d-flow": false }
    });
    expect(readPersistedUi()?.showConnections).toEqual({ "3d-flow": true, "2d-flow": false });
  });

  it("keeps explicit Off and gravity through a save and reload without changing the storage version", () => {
    vi.useFakeTimers();
    const store = new Map<string, string>([[PERSISTED_UI_KEY, '{"version":2,"tuning":{"forceGraph":{"groupWrappers":"off","gravity":0.03}}}']]);
    vi.stubGlobal("window", {
      localStorage: { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => store.set(key, value), removeItem: (key: string) => store.delete(key) },
      setTimeout,
      clearTimeout
    });
    const state = applyPersistedUi(defaults(), readPersistedUi());
    expect(state.tuning.forceGraph).toMatchObject({ groupWrappers: "off", gravity: 0.03 });
    const scheduler = createPersistUiScheduler(() => state);
    scheduler.schedule();
    scheduler.flush();
    expect(JSON.parse(store.get(PERSISTED_UI_KEY)!)).toEqual({ version: 2, tuning: { forceGraph: { groupWrappers: "off", gravity: 0.03 } } });
    expect(applyPersistedUi(defaults(), readPersistedUi()).tuning.forceGraph).toMatchObject({ groupWrappers: "off", gravity: 0.03 });
  });

  it("loads a setting no lever holds any more without error, and does not write it back", () => {
    // Retired Bucket A settings and earlier trials: a browser that saved them keeps its active choices, and the next save drops the retired keys.
    vi.useFakeTimers();
    const saved = {
      version: PERSISTED_UI_VERSION,
      tuning: {
        appearance: { marbles: "on", marblePattern: "doc", marbleBend: 0.3 },
        forceGraph: { hops: 2, beyondHops: "everything", structureMembers: "plate", gravity: 0.03 },
        localMap: {
          wireAnswers: "off", moveClock: "every-frame", holdStill: "hover", cardText: "grow", zoomLooks: "stepped",
          flowAncestors: "whole-tree", closedDirectory: "box", hiddenFiles: "count", mirrorTurn: "slide",
          unconnected: "shown", backingMarks: "rings", cutCounted: "off", closedShape: "round", closedCells: "grey",
          overviewFiles: "keep", descriptionsZoomedOut: "hidden", columnGap: 120
        }
      }
    };
    const store = new Map<string, string>([[PERSISTED_UI_KEY, JSON.stringify(saved)]]);
    vi.stubGlobal("window", {
      localStorage: { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => store.set(key, value), removeItem: (key: string) => store.delete(key) },
      setTimeout,
      clearTimeout
    });
    const state = applyPersistedUi(defaults(), readPersistedUi());
    expect(state.tuning.appearance).toEqual({ ...getDefaultTuning().appearance, marbles: "on" });
    expect(state.tuning.forceGraph).toEqual({ ...getDefaultTuning().forceGraph, gravity: 0.03 });
    expect(state.tuning.localMap).toEqual({ ...getDefaultTuning().localMap, columnGap: 120 });
    const scheduler = createPersistUiScheduler(() => state);
    scheduler.schedule();
    scheduler.flush();
    expect(JSON.parse(store.get(PERSISTED_UI_KEY)!)).toEqual({
      version: PERSISTED_UI_VERSION,
      tuning: { appearance: { marbles: "on" }, forceGraph: { gravity: 0.03 }, localMap: { columnGap: 120 } }
    });
  });

  it("loads a saved Drag, either value, without error, keeps the other choices and does not write it back (2026-11-23)", () => {
    // Tuning's Drag, a trial of the 3D map from 2026-11-22, ended when the owner chose Swings: a drag swings what is tied
    // to the held sphere whatever a browser saved, and the next save drops the word.
    for (const drag of ["holds", "swings"]) {
      vi.useFakeTimers();
      const store = new Map<string, string>([[PERSISTED_UI_KEY, JSON.stringify({ version: PERSISTED_UI_VERSION, tuning: { forceGraph: { drag, gravity: 0.03 } } })]]);
      vi.stubGlobal("window", {
        localStorage: { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => store.set(key, value), removeItem: (key: string) => store.delete(key) },
        setTimeout,
        clearTimeout
      });
      const state = applyPersistedUi(defaults(), readPersistedUi());
      expect(state.tuning.forceGraph, drag).toEqual({ ...getDefaultTuning().forceGraph, gravity: 0.03 });
      const scheduler = createPersistUiScheduler(() => state);
      scheduler.schedule();
      scheduler.flush();
      expect(JSON.parse(store.get(PERSISTED_UI_KEY)!), drag).toEqual({ version: PERSISTED_UI_VERSION, tuning: { forceGraph: { gravity: 0.03 } } });
      vi.unstubAllGlobals();
      vi.useRealTimers();
    }
  });

  it("draws no marbles by default, whether a browser saved Off when On was the default or saved nothing", () => {
    // Off is the default again since 2026-11-19; on 2026-11-18 and 19 On was, and Off was saved as a change from it.
    // A browser that saved Off then now holds the default, and one that saved nothing gets it too; a viewer who wants
    // marbles chooses On, which is then saved as their change.
    expect(getDefaultTuning().appearance.marbles).toBe("off");
    for (const stored of ['{"version":2,"tuning":{"appearance":{"marbles":"off"}}}', null]) {
      vi.stubGlobal("window", { localStorage: { getItem: (key: string) => (key === PERSISTED_UI_KEY ? stored : null), removeItem: vi.fn() } });
      expect(applyPersistedUi(defaults(), readPersistedUi()).tuning.appearance.marbles, String(stored)).toBe("off");
    }
    const chosen = defaults();
    chosen.tuning.appearance.marbles = "on";
    expect(changedFromDefaults(chosen, defaults())).toEqual({ tuning: { appearance: { marbles: "on" } } });
    expect(changedFromDefaults(defaults(), defaults())).toEqual({});
  });

  it("removes a version 1 entry unread, since it held every setting and cannot tell a choice from an old default", () => {
    const store = new Map<string, string>([["live-docs-explorer:ui:v1", '{"version":1,"tuning":{"history":{"axis":"steps"}}}']]);
    vi.stubGlobal("window", {
      localStorage: { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => store.set(key, value), removeItem: (key: string) => store.delete(key) }
    });
    expect(readPersistedUi()).toBeNull();
    expect(store.size).toBe(0);
  });

  it("persists showDescriptions: false in UI state and omits it when restored to default true (2026-12-10)", () => {
    vi.useFakeTimers();
    const store = new Map<string, string>();
    vi.stubGlobal("window", {
      localStorage: { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => store.set(key, value), removeItem: (key: string) => store.delete(key) },
      setTimeout,
      clearTimeout
    });
    let showDescriptions = false;
    const scheduler = createPersistUiScheduler(() => ({ ...defaults(), showDescriptions }));
    scheduler.schedule();
    scheduler.flush();
    expect(JSON.parse(store.get(PERSISTED_UI_KEY)!)).toEqual({ version: PERSISTED_UI_VERSION, showDescriptions: false });
    expect(readPersistedUi()?.showDescriptions).toBe(false);

    showDescriptions = true;
    scheduler.schedule();
    scheduler.flush();
    expect(JSON.parse(store.get(PERSISTED_UI_KEY)!)).toEqual({ version: PERSISTED_UI_VERSION });
    expect(readPersistedUi()?.showDescriptions).toBeUndefined();

    // Malformed values are ignored without losing valid preferences.
    store.set(PERSISTED_UI_KEY, JSON.stringify({ version: PERSISTED_UI_VERSION, showDescriptions: "no", filters: { showTests: false } }));
    expect(readPersistedUi()).toEqual({ version: PERSISTED_UI_VERSION, filters: { showTests: false } });
  });
});

describe("remembered map subject and reader evidence", () => {
  const key = persistedNavKey("/explorer-data.json");
  const saved = new Map<string, string>();

  beforeEach(() => {
    saved.clear();
    vi.useFakeTimers();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => saved.get(key) ?? null,
        setItem: (key: string, value: string) => { saved.set(key, value); },
        removeItem: (key: string) => { saved.delete(key); }
      },
      setTimeout,
      clearTimeout
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("saves and restores an independently inspected symbol, then remembers closing it", () => {
    let inspection: InspectionTarget | null = { kind: "file", nodeId: "src/b.ts", symbol: "run" };
    const scheduler = createPersistNavScheduler(key, () => ({
      view: "map",
      perspective: "3d",
      spatialLayout: "structure",
      selectedNodeId: "src/a.ts",
      openDirectories: new Set(["src"]),
      inspection
    }));
    scheduler.schedule();
    scheduler.flush();
    expect(readPersistedNav(key)).toMatchObject({
      nodeId: "src/a.ts",
      inspection: { kind: "file", nodeId: "src/b.ts", symbol: "run" }
    });
    inspection = null;
    scheduler.schedule();
    vi.advanceTimersByTime(150);
    expect(JSON.parse(saved.get(key)!)).toMatchObject({ nodeId: "src/a.ts", inspection: null });
    expect(readPersistedNav(key)?.inspection).toBeNull();
    // A pending final choice survives immediate navigation; flushing twice never writes stale state afterward.
    inspection = { kind: "file", nodeId: "src/c.ts" };
    scheduler.schedule();
    scheduler.flush();
    inspection = null;
    scheduler.flush();
    vi.advanceTimersByTime(150);
    expect(readPersistedNav(key)?.inspection).toEqual({ kind: "file", nodeId: "src/c.ts" });
  });

  it("reads a place saved in the 3D layout called Connections until 2026-12-04 as Flow, and Structure as itself", () => {
    saved.set(key, JSON.stringify({ version: 1, perspective: "3d", spatialLayout: "connections" }));
    expect(readPersistedNav(key)?.spatialLayout).toBe("flow");
    saved.set(key, JSON.stringify({ version: 1, perspective: "3d", spatialLayout: "structure" }));
    expect(readPersistedNav(key)?.spatialLayout).toBe("structure");
  });

  it("reads old places with the reader closed and keeps valid navigation when the evidence shape is invalid", () => {
    for (const inspection of [undefined, null, 7, [], { kind: "file", nodeId: "" }, { kind: "directory", directory: 1 }, { kind: "bundled-doc", path: false }]) {
      saved.set(key, JSON.stringify({ version: 1, view: "map", nodeId: "src/a.ts", inspection }));
      expect(readPersistedNav(key)).toMatchObject({ nodeId: "src/a.ts", inspection: null });
    }
  });

  it("preserves a document section and the scan root while current-bundle resolution removes stale targets", () => {
    const ground = {
      scan: {
        files: { "src/a.ts": { codePath: "src/a.ts", symbols: [{ name: "start", kind: "function", flags: [], references: [], sections: [] }] } },
        documents: new Set(["docs/guide.notes"])
      },
      sections: (doc: string) => (doc === "docs/guide.notes" ? new Set(["turn-24"]) : undefined)
    };
    const checks = [
      {
        inspection: { kind: "directory", directory: "" } as const,
        askRead: { of: "." },
        expectedRead: { of: { kind: "folder", path: "" } }
      },
      {
        inspection: { kind: "bundled-doc", path: "docs/guide.notes", fragment: "turn-24" } as const,
        askRead: { of: "docs/guide.notes", as: "document" as const, section: "turn-24" },
        expectedRead: { of: { kind: "file", path: "docs/guide.notes" }, as: "document", section: "turn-24" }
      }
    ];
    for (const { inspection, askRead, expectedRead } of checks) {
      saved.set(key, JSON.stringify({ version: 1, nodeId: "src/a.ts", inspection }));
      const remembered = readPersistedNav(key)!;
      expect(remembered.inspection).toEqual(inspection);
      const resolved = resolveLink({
        v: 4,
        ask: { subject: remembered.nodeId ?? undefined, read: askRead },
        start: { picture: "cards" }
      }, ground);
      expect(resolved.state.read).toEqual(expectedRead);
      expect(resolved.state.subject).toEqual({ kind: "file", path: "src/a.ts" });
    }
    saved.set(key, JSON.stringify({ version: 1, nodeId: "src/a.ts", inspection: { kind: "file", nodeId: "removed.ts" } }));
    const remembered = readPersistedNav(key)!;
    expect(remembered.inspection).toEqual({ kind: "file", nodeId: "removed.ts" });
    const stale = resolveLink({
      v: 4,
      ask: { subject: remembered.nodeId ?? undefined, read: { of: "removed.ts" } },
      start: { picture: "cards" }
    }, ground);
    expect(stale.state.subject).toEqual({ kind: "file", path: "src/a.ts" });
    expect(stale.state.read).toBeNull();
    expect(stale.notFound).toEqual([{ field: "read", text: "removed.ts", why: "not in this scan" }]);
  });
});
