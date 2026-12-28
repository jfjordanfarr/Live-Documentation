/**
 * The reader's own settings, held apart from what the page shows (2026-11-29).
 *
 * The owner's rule of 2026-11-16: "Opening a sent link shouldn't cause your local settings to change." An address, a
 * link someone sent or an entry Back or Forward returns to, may carry layout settings and Display switches; the page
 * shows them, and they are never saved. Only the reader's own act on a control is saved, and only for what that act
 * changed. Until this module the page saved everything it showed at the reader's next touch, the address's values among
 * them, so one touch after opening a link made the sender's settings the reader's own.
 *
 * The page keeps one set of settings on screen (`state.filters`, `state.tuning`), changed in place by every control and
 * replaced by an address. This bookkeeping holds the reader's own beside it, and a copy of the screen as it stood after
 * the last act or address (the baseline). An act is told as it happens: what differs between the screen and the
 * baseline is what the act changed, and only that is written into the reader's own. An address is told when it has
 * been shown: the baseline moves to the screen and the reader's own is untouched. Reset to defaults is the reader's act
 * on every Tuning setting, and taking the reset back gives them their own Tuning as it was before it.
 *
 * Pure: it reads and writes no page and no storage; `index.ts` tells it what happened and saves {@link OwnSettings.own}.
 *
 * @module own-settings
 */

import { changedSettings, takeTuning } from "../panels/tuning-changes";
import { CONNECTION_SURFACES, isShowConnectionsEnabled, type ExplorerFilters, type ShowConnectionsMap, type TuningConfig } from "../types";

/** The settings a person can keep: the Display switches and the Tuning. */
export interface Settings {
  filters: ExplorerFilters;
  tuning: TuningConfig;
}

/** The board keeps its own connections switch separately. Include its effective value here alongside the map's. */
interface Display extends Settings {
  showDescriptions?: boolean;
  showConnections?: ShowConnectionsMap;
  board?: "light" | "dark";
}

/** Name only effective differences. The starting picture, its arrangement and individual disclosures travel with it. */
export function sharedDisplayChanges(own: Display, shown: Display): string[] {
  const changes: string[] = [];
  const filters = Object.keys(shown.filters) as Array<keyof ExplorerFilters>;
  if (filters.some(key => (shown.filters[key] !== false) !== (own.filters[key] !== false))) changes.push("file filters");
  if (changedSettings(shown.tuning, own.tuning).some(({ group }) => group === "localMap" || group === "forceGraph")) {
    changes.push("layout settings");
  }
  if ((own.showDescriptions !== false) !== (shown.showDescriptions !== false)) changes.push("descriptions");
  if (CONNECTION_SURFACES.some(surface =>
    isShowConnectionsEnabled(own.showConnections, surface) !== isShowConnectionsEnabled(shown.showConnections, surface)
  )) changes.push("connections");
  if (own.board !== shown.board) changes.push(shown.board === "dark" ? "dark board" : "light board");
  return changes;
}

/** The reader's own settings beside what the page shows. */
export interface OwnSettings {
  /** The reader's own settings, as they are to be saved. */
  own(): Settings;
  /** The page shows `shown` because an address said so: nothing of what it brought becomes the reader's. */
  shownByAddress(shown: Settings): void;
  /** The reader acted on a control: what of `shown` the act changed becomes the reader's own; the rest of theirs stands. */
  act(shown: Settings): void;
  /**
   * Reset to defaults was pressed, and the page now shows `shown`: an act on every Tuning setting, so the reader's own
   * Tuning goes to `defaults` as the screen's did, what it was kept for the taking back.
   */
  resetTuning(defaults: TuningConfig, shown: Settings): void;
  /** The reset was taken back, and the page shows `shown`: the reader's own Tuning is again what it was before the reset. */
  undoResetTuning(shown: Settings): void;
}

/** True when two settings hold the same value: numbers, strings, booleans, null, or plain data of them. */
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** A group of settings as the plain record of named values it is. */
const fields = (group: object): Record<string, unknown> => group as Record<string, unknown>;

/** Writes into `into` each setting of `after` that differs from `before`; true when any did. */
function carryChanged(into: Record<string, unknown>, after: Record<string, unknown>, before: Record<string, unknown>): boolean {
  let changed = false;
  for (const key of Object.keys(after)) {
    if (same(after[key], before[key])) continue;
    into[key] = structuredClone(after[key]);
    changed = true;
  }
  return changed;
}

/**
 * The reader's own settings, starting from `own` (what they saved, over the defaults) while the page shows `shown`
 * (their own with the first address's overlay). Both are copied, so that no later change to the screen reaches the
 * reader's own except through {@link OwnSettings.act}.
 */
export function createOwnSettings(own: Settings, shown: Settings): OwnSettings {
  const mine: Settings = structuredClone(own);
  let baseline: Settings = structuredClone(shown);
  /** The reader's Tuning before a reset, while the reset stands to be taken back. */
  let beforeReset: TuningConfig | null = null;

  return {
    own: () => mine,
    shownByAddress: next => { baseline = structuredClone(next); },
    act: next => {
      carryChanged(fields(mine.filters), fields(next.filters), fields(baseline.filters));
      for (const group of Object.keys(next.tuning) as Array<keyof TuningConfig>) {
        carryChanged(fields(mine.tuning[group]), fields(next.tuning[group]), fields(baseline.tuning[group]));
      }
      baseline = structuredClone(next);
    },
    // The reset does to the reader's own Tuning what it does to the screen's (`takeTuning`): every lever to its default,
    // the frame and the picture's reading kept. Whether a reset stands to be taken back is the panel's to say; a lever
    // moved after it ends it there, and the next press is a reset of its own.
    resetTuning: (defaults, next) => {
      beforeReset = structuredClone(mine.tuning);
      takeTuning(mine.tuning, structuredClone(defaults));
      baseline = structuredClone(next);
    },
    undoResetTuning: next => {
      if (beforeReset) takeTuning(mine.tuning, beforeReset);
      beforeReset = null;
      baseline = structuredClone(next);
    }
  };
}
