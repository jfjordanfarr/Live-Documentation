import { describe, expect, it } from "vitest";

import { applyLayoutSettings } from "../layout-presets";
import { changedFromDefaults, getDefaultFilters, getDefaultTuning } from "./local-storage";
import { createOwnSettings, sharedDisplayChanges, type Settings } from "./own-settings";

/**
 * The owner's rule (2026-11-16, "Opening a sent link shouldn't cause your local settings to change"): what an address
 * brings is shown and never saved; only the reader's own act on a control is saved, and only for what it changes.
 * The screen is changed here as the page changes it: in place by a control, replaced by an address.
 */

const defaults = (): Settings => ({ filters: getDefaultFilters(), tuning: getDefaultTuning() });

/** A reader whose own settings are Docs hidden and a column gap of 140. */
const readersOwn = (): Settings => {
  const own = defaults();
  own.filters.showDocs = false;
  own.tuning.localMap.columnGap = 140;
  return own;
};

/** The page as it starts on a link: the reader's own with the link's layout and switches over them. */
const onLink = (own: Settings): Settings => ({
  filters: { ...own.filters, showTests: false, showDocs: true },
  tuning: applyLayoutSettings(own.tuning, { localMap: { columnGap: 60, bandGap: 40 } })
});

const saved = (settings: Settings) => changedFromDefaults(settings, defaults());

describe("the reader's own settings beside what the page shows", () => {
  it("names only effective overrides, including an explicit connection default over an opposite preference", () => {
    const own = readersOwn();
    const shown = onLink(own);
    expect(sharedDisplayChanges(
      { ...own, showConnections: { "2d": false } },
      { ...shown, showDescriptions: false, showConnections: { "2d": true } }
    )).toEqual(["file filters", "layout settings", "descriptions", "connections"]);
    expect(sharedDisplayChanges(own, { ...own, showConnections: { world: true } })).toEqual(["connections"]);
    expect(sharedDisplayChanges({ ...own, board: "light" }, { ...own, board: "dark" })).toEqual(["dark board"]);
    expect(sharedDisplayChanges({ ...own, board: "dark" }, { ...own, board: "light" })).toEqual(["light board"]);
    expect(sharedDisplayChanges({ ...own, showConnections: { "2d": true } },
      { ...own, showConnections: { "2d": false } })).toEqual(["connections"]);
  });

  it("stays quiet for equivalent defaults and viewer-only preferences", () => {
    const own = readersOwn();
    const shown = structuredClone(own);
    shown.tuning.appearance.palette = "slateStructure";
    expect(sharedDisplayChanges(own, {
      ...shown, showDescriptions: true, showConnections: { "2d": false, "3d-flow": false, world: false }
    })).toEqual([]);
  });

  it("saves nothing of a link's settings when the reader moves one lever, only that lever", () => {
    const own = readersOwn();
    const shown = onLink(own);
    const settings = createOwnSettings(own, shown);
    shown.tuning.localMap.itemGap = 40;
    settings.act(shown);
    expect(saved(settings.own())).toEqual({ filters: { showDocs: false }, tuning: { localMap: { columnGap: 140, itemGap: 40 } } });
  });

  it("saves only the Display switch the reader turned", () => {
    const own = readersOwn();
    const shown = onLink(own);
    const settings = createOwnSettings(own, shown);
    shown.filters.showAssets = false;
    settings.act(shown);
    expect(saved(settings.own())).toEqual({ filters: { showDocs: false, showAssets: false }, tuning: { localMap: { columnGap: 140 } } });
  });

  it("takes a lever moved to a link's own value as the reader's choice", () => {
    const own = readersOwn();
    const shown = onLink(own);
    const settings = createOwnSettings(own, shown);
    shown.tuning.localMap.columnGap = 100;
    settings.act(shown);
    expect(settings.own().tuning.localMap.columnGap).toBe(100);
    expect(settings.own().tuning.localMap.bandGap).toBe(getDefaultTuning().localMap.bandGap);
  });

  it("holds its own copy, so a change to the screen reaches the reader's own only through an act", () => {
    const own = readersOwn();
    const shown = onLink(own);
    const settings = createOwnSettings(own, shown);
    shown.tuning.bezier.stubMin = 30;
    own.tuning.bezier.stubMin = 31;
    expect(settings.own().tuning.bezier.stubMin).toBe(getDefaultTuning().bezier.stubMin);
  });

  it("an entry Back returns to is shown without becoming the reader's, and the next act saves only what it changes", () => {
    const own = readersOwn();
    let shown = onLink(own);
    const settings = createOwnSettings(own, shown);
    shown.tuning.localMap.columnGap = 120;
    settings.act(shown);
    // Back: the page replaces what it shows with what the entry carries.
    shown = { filters: { ...shown.filters, showTests: false }, tuning: applyLayoutSettings(shown.tuning, { localMap: { columnGap: 60, bandGap: 40 } }) };
    settings.shownByAddress(shown);
    expect(settings.own().tuning.localMap.columnGap, "the entry's value is not the reader's").toBe(120);
    shown.tuning.localMap.itemGap = 40;
    settings.act(shown);
    expect(saved(settings.own())).toEqual({ filters: { showDocs: false }, tuning: { localMap: { columnGap: 120, itemGap: 40 } } });
  });

  it("Reset to defaults is the reader's act on every Tuning setting, the palette and reading kept, the switches untouched", () => {
    const own = readersOwn();
    own.tuning.appearance.palette = "slateStructure";
    own.tuning.appearance.reads = "usesFirst";
    const shown = onLink(own);
    const settings = createOwnSettings(own, shown);
    // The panel's reset: every lever to its default on screen, the palette and the reading as they stand.
    Object.assign(shown.tuning.localMap, getDefaultTuning().localMap);
    settings.resetTuning(getDefaultTuning(), shown);
    settings.act(shown);
    expect(saved(settings.own())).toEqual({ filters: { showDocs: false }, tuning: { appearance: { palette: "slateStructure", reads: "usesFirst" } } });
  });

  it("a reset taken back gives the reader their own Tuning as it was, not the link's", () => {
    const own = readersOwn();
    const shown = onLink(own);
    const settings = createOwnSettings(own, shown);
    const before = structuredClone(shown.tuning);
    Object.assign(shown.tuning.localMap, getDefaultTuning().localMap);
    settings.resetTuning(getDefaultTuning(), shown);
    // The panel puts the screen back as it was, the link's picture.
    Object.assign(shown.tuning.localMap, before.localMap);
    settings.undoResetTuning(shown);
    settings.act(shown);
    expect(saved(settings.own())).toEqual({ filters: { showDocs: false }, tuning: { localMap: { columnGap: 140 } } });
  });

  it("a reset taken back keeps a change of the reading made while the reset stood", () => {
    const own = readersOwn();
    const shown = onLink(own);
    const settings = createOwnSettings(own, shown);
    settings.resetTuning(getDefaultTuning(), shown);
    shown.tuning.appearance.reads = "usesFirst";
    settings.act(shown);
    settings.undoResetTuning(shown);
    expect(settings.own().tuning.appearance.reads).toBe("usesFirst");
    expect(settings.own().tuning.localMap.columnGap).toBe(140);
  });
});
