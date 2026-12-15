/**
 * Browser history for the Explorer. Every write to the address bar goes through {@link commitUrl}.
 *
 * A move from one place to another, another view, another file, another folder opened or a path between two files,
 * becomes an entry that Back returns to. A change within a place, pins, an expanded card, pan and zoom, rewrites the
 * current entry, so Back never walks through pin toggles; an action that releases many pins in one press, Unpin others,
 * is made an entry of its own by {@link stepWithinPlace}. Which kind a write is comes from the parsed address, not
 * from the raw one, because the Local Map packs its pins and its folders into one compressed parameter.
 */

/** What a write does to the history: a new entry, a rewrite of the current one, or nothing. */
export type HistoryEntry = "push" | "replace" | "none";

/** Everything {@link entryFor} weighs. */
export interface HistoryWrite {
  /** The place the address names now, and the place the new address names, as comparable keys. */
  fromPlace: string;
  toPlace: string;
  sameUrl: boolean;
  /** Whether the person has touched the page yet; writes made while the page starts up never add an entry. */
  armed: boolean;
  /** Whether the page is restoring an entry that Back or Forward returned to. */
  restoring: boolean;
  /** Whether a new entry was made earlier in the same task: one action that writes twice is one step back. */
  joining: boolean;
  /**
   * Whether the action writing is one that Back must take back although it stays in the place, as Unpin others releases
   * many pins at once (2026-11-19); see {@link stepWithinPlace}.
   */
  step?: boolean;
}

/** Decides what one write to the address bar does to the history. */
export function entryFor(write: HistoryWrite): HistoryEntry {
  if (write.sameUrl) {
    return "none";
  }
  const move = write.fromPlace !== write.toPlace || !!write.step;
  if (!move || !write.armed || write.restoring || write.joining) {
    return "replace";
  }
  return "push";
}

let placeOf: (search: string) => string = (search) => search;
let armed = false;
let restoring = false;
let joining = false;
/** The position of the current entry among this page's entries, and the furthest one Forward can reach. */
let position = 0;
let furthest = 0;
const listeners = new Set<() => void>();

interface EntryState {
  liveDocsPosition: number;
  liveDocsScan?: string;
}

// The server that supplied a blank scanner knows nothing of the files chosen in it. Even a replaceState
// would send the current query to that server on Reload. Keep the addresses in this document alone.
let local: { id: string; addresses: URL[] } | undefined;
let stepping = false;

/** Begin again for each newly chosen scan, before even the first view records its position. */
export function beginLocalNavigation(): void {
  local = { id: crypto.getRandomValues(new Uint32Array(2)).join("-"), addresses: [new URL(window.location.href)] };
  position = furthest = 0;
  armed = restoring = joining = stepping = false;
  notify();
}

/** Whether a link to another page would leave this scan behind. */
export function usesLocalNavigation(): boolean {
  return !!local;
}

/** The address for reading and comparing views, including Back and Forward within the current scan. */
export function historyAddress(): Location | URL {
  return local ? local.addresses[position] : window.location;
}

function entryState(at: number): EntryState {
  return { liveDocsPosition: at, ...(local ? { liveDocsScan: local.id } : {}) };
}

function belongsToScan(state: unknown): boolean {
  return !local || (state as Partial<EntryState> | null)?.liveDocsScan === local.id;
}

function positionOf(state: unknown): number {
  const value = (state as Partial<EntryState> | null)?.liveDocsPosition;
  return typeof value === "number" ? value : 0;
}

/**
 * Makes the next write in this task a new entry even though it stays in the place: for an action that changes so much
 * within a place in one press that a person must be able to take it back by Back, as Unpin others does (2026-11-19).
 * A single pin's toggle never calls this, so Back still does not walk through pin toggles.
 */
export function stepWithinPlace(): void {
  stepping = true;
  setTimeout(() => {
    stepping = false;
  }, 0);
}

/** Joins writes in this task to the current entry, including a reader following a step on the same path. */
export function joinRestOfTask(): void {
  joining = true;
  setTimeout(() => {
    joining = false;
  }, 0);
}

function notify(): void {
  for (const listener of listeners) {
    listener();
  }
}

/**
 * Starts the history for this page: how to read a place from an address, and what to do when Back or Forward lands on
 * an entry. Returns a function that stops listening.
 */
export function startHistory(options: { placeOf: (search: string) => string; restore: () => void | Promise<void> }): () => void {
  placeOf = options.placeOf;
  position = local ? 0 : positionOf(window.history.state);
  furthest = position;
  window.history.replaceState({ ...(window.history.state as object | null), ...entryState(position) }, "");
  const arm = (): void => {
    armed = true;
  };
  let restoration = 0;
  const onPop = (event: PopStateEvent): void => {
    // Browser Back can cross a remount (Add Folder). Earlier entries belong to a different graph.
    if (!belongsToScan(event.state) || (local && !local.addresses[positionOf(event.state)])) return;
    position = positionOf(event.state);
    joinRestOfTask();
    restoring = true;
    const own = ++restoration;
    const finished = (): void => {
      if (own !== restoration) return;
      restoring = false;
      notify();
    };
    try {
      const pending = options.restore();
      if (pending) void pending.finally(finished);
      else finished();
    } catch (error) {
      finished();
      throw error;
    }
  };
  const inputs = ["pointerdown", "keydown", "wheel"] as const;
  for (const type of inputs) {
    window.addEventListener(type, arm, { capture: true, passive: true });
  }
  window.addEventListener("popstate", onPop);
  return () => {
    restoration++;
    for (const type of inputs) {
      window.removeEventListener(type, arm, { capture: true });
    }
    window.removeEventListener("popstate", onPop);
  };
}

/** Writes an address: a new entry when it names another place, a rewrite of the current entry when it does not. */
export function commitUrl(url: string): void {
  const current = historyAddress();
  const next = new URL(url, current.href);
  const entry = entryFor({
    fromPlace: placeOf(current.search),
    toPlace: placeOf(next.search),
    // Attaching a history pack can leave the view unchanged. Give that first entry its new scan ID too.
    sameUrl: next.pathname === current.pathname && next.search === current.search
      && belongsToScan(window.history.state),
    armed,
    restoring,
    joining,
    step: stepping
  });
  if (entry !== "none") {
    stepping = false;
  }
  if (entry === "none") {
    return;
  }
  const at = entry === "push" ? position + 1 : position;
  const method = entry === "push" ? "pushState" : "replaceState";
  window.history[method](entryState(at), "", local ? undefined : url);
  if (local) {
    local.addresses[at] = next;
    if (entry === "push") local.addresses.length = at + 1;
  }
  if (entry === "push") {
    position = furthest = at;
    joinRestOfTask();
    notify();
  }
}

/** Whether Back would return to an earlier place on this page. */
export function canGoBack(): boolean {
  return position > 0;
}

/** Whether Forward would return to a place this page left by Back. */
export function canGoForward(): boolean {
  return position < furthest;
}

/** Calls `listener` whenever the current entry changes. */
export function onHistoryChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
