import { afterEach, describe, expect, it, vi } from "vitest";

import { entryFor, type HistoryWrite } from "./history";

const move: HistoryWrite = {
  fromPlace: "a",
  toPlace: "b",
  sameUrl: false,
  armed: true,
  restoring: false,
  joining: false
};

describe("entryFor", () => {
  it("adds an entry for a move to another place once the person has touched the page", () => {
    expect(entryFor(move)).toBe("push");
  });

  it("rewrites the entry when the place is the same, as for a pin, a card or a pan", () => {
    expect(entryFor({ ...move, toPlace: "a" })).toBe("replace");
  });

  it("does nothing when the address is unchanged", () => {
    expect(entryFor({ ...move, sameUrl: true })).toBe("none");
  });

  it("never adds an entry while the page starts up or restores an entry", () => {
    expect(entryFor({ ...move, armed: false })).toBe("replace");
    expect(entryFor({ ...move, restoring: true })).toBe("replace");
  });

  it("joins a write made in the same task as a new entry to it, so one click is one step back", () => {
    expect(entryFor({ ...move, joining: true })).toBe("replace");
  });

  it("adds an entry within a place for a step Back must take back, as Unpin others, under the same conditions as a move", () => {
    const within = { ...move, toPlace: "a", step: true };
    expect(entryFor(within)).toBe("push");
    expect(entryFor({ ...within, step: false })).toBe("replace");
    expect(entryFor({ ...within, sameUrl: true })).toBe("none");
    expect(entryFor({ ...within, armed: false })).toBe("replace");
    expect(entryFor({ ...within, restoring: true })).toBe("replace");
    expect(entryFor({ ...within, joining: true })).toBe("replace");
  });
});

describe("opaque-origin and about:srcdoc iframe sandbox resilience", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  function stubSandboxedWindow(options: { origin: string; href: string; protocol: string; throwOnState?: boolean }) {
    const listeners = new Map<string, Set<EventListener>>();
    const historyCalls: Array<{ method: string; url: unknown; state: unknown }> = [];
    const securityError = (): DOMException => new DOMException("Blocked in sandboxed iframe", "SecurityError");

    const fakeHistory = {
      get state(): unknown {
        if (options.throwOnState) throw securityError();
        return null;
      },
      replaceState(state: unknown, _unused: string, url?: string | URL | null): void {
        historyCalls.push({ method: "replaceState", url, state });
        throw securityError();
      },
      pushState(state: unknown, _unused: string, url?: string | URL | null): void {
        historyCalls.push({ method: "pushState", url, state });
        throw securityError();
      }
    };

    const fakeWindow = {
      origin: options.origin,
      location: {
        href: options.href,
        protocol: options.protocol,
        pathname: options.protocol === "about:" ? "srcdoc" : new URL(options.href).pathname,
        search: options.protocol === "about:" ? "" : new URL(options.href).search
      },
      history: fakeHistory,
      addEventListener(type: string, listener: EventListener): void {
        const set = listeners.get(type) ?? new Set<EventListener>();
        set.add(listener);
        listeners.set(type, set);
      },
      removeEventListener(type: string, listener: EventListener): void {
        listeners.get(type)?.delete(listener);
      },
      dispatch(type: string, state?: unknown): void {
        for (const listener of listeners.get(type) ?? []) {
          listener({ state } as PopStateEvent);
        }
      }
    };

    vi.stubGlobal("window", fakeWindow);
    return { fakeWindow, historyCalls };
  }

  it("remembers the departure only during a return to the same address, entry and scan", async () => {
    const { fakeWindow, historyCalls } = stubSandboxedWindow({
      origin: "null", href: "https://preview.example/explorer/?view=world", protocol: "https:"
    });
    vi.resetModules();
    const history = await import("./history.js");
    history.beginLocalNavigation();
    const returned: boolean[] = [];
    const returning = history.rememberHistoryEntry();
    const start = () => history.startHistory({
      placeOf: search => search,
      restore: () => { returned.push(returning()); }
    });
    const stop = start();
    const here = historyCalls.at(-1)!.state;
    expect(returning()).toBe(false);
    fakeWindow.dispatch("keydown");
    history.stepWithinPlace();
    history.commitUrl("?view=map");
    history.commitUrl("?view=world");
    fakeWindow.dispatch("popstate", historyCalls.at(-1)!.state);
    fakeWindow.dispatch("popstate", here);
    expect(returning()).toBe(false);
    history.commitUrl("?view=world&changed=1");
    fakeWindow.dispatch("popstate", here);
    stop();
    history.beginLocalNavigation();
    const stopNext = start();
    fakeWindow.dispatch("popstate", historyCalls.at(-1)!.state);
    stopNext();
    expect(returned).toEqual([false, true, false, false]);
  });

  it.each(["keydown", "pointerdown"])("keeps a second reader visit on %s even before pending timers run", async type => {
    const { fakeWindow, historyCalls } = stubSandboxedWindow({
      origin: "null", href: "https://preview.example/explorer/?map", protocol: "https:"
    });
    vi.resetModules();
    const history = await import("./history.js");
    history.beginLocalNavigation();
    const stop = history.startHistory({ placeOf: search => search, restore: () => {} });
    fakeWindow.dispatch("keydown");
    history.commitUrl("?read=client");
    history.commitUrl("?read=client&section=uses");
    fakeWindow.dispatch(type);
    history.commitUrl("?read=result");
    history.commitUrl("?read=result&section=type");
    stop();
    expect(historyCalls.map(call => call.method)).toEqual([
      "replaceState", "pushState", "replaceState", "pushState", "replaceState"
    ]);
  });

  it("keeps navigation in memory without throwing SecurityError inside a sandboxed opaque-origin iframe", async () => {
    const { fakeWindow, historyCalls } = stubSandboxedWindow({
      origin: "null",
      href: "https://preview.example/explorer/?view=world",
      protocol: "https:",
      throwOnState: true
    });
    vi.resetModules();
    const history = await import("./history.js");

    const stop = history.startHistory({
      placeOf: (search) => search,
      restore: () => {}
    });
    expect(history.usesLocalNavigation()).toBe(true);
    expect(history.historyAddress().search).toBe("?view=world");

    // Arm via user gesture, then commit a navigation change even though replaceState/pushState throw SecurityError.
    fakeWindow.dispatch("pointerdown");
    expect(() => history.commitUrl("?s=next-view")).not.toThrow();
    expect(history.historyAddress().search).toBe("?s=next-view");
    expect(history.canGoBack()).toBe(true);
    // Opaque origins never pass a URL argument to pushState/replaceState.
    expect(historyCalls.every((call) => call.url === undefined)).toBe(true);
    stop();
  });

  it("handles about:srcdoc without TypeError in URL resolution or SecurityError on history writes", async () => {
    const { fakeWindow } = stubSandboxedWindow({
      origin: "null",
      href: "about:srcdoc",
      protocol: "about:"
    });
    vi.resetModules();
    const history = await import("./history.js");

    expect(() => history.beginLocalNavigation()).not.toThrow();
    const stop = history.startHistory({
      placeOf: (search) => search,
      restore: () => {}
    });
    expect(history.usesLocalNavigation()).toBe(true);
    expect(history.historyAddress().protocol).toBe("https:");

    fakeWindow.dispatch("keydown");
    expect(() => history.commitUrl("?s=from-srcdoc")).not.toThrow();
    expect(history.historyAddress().search).toBe("?s=from-srcdoc");
    stop();
  });

  it("keeps writing query URLs for top-level file:// documents whose origin string is 'null'", async () => {
    const { historyCalls } = stubSandboxedWindow({
      origin: "null",
      href: "file:///tmp/copy.html?view=world",
      protocol: "file:"
    });
    vi.resetModules();
    const history = await import("./history.js");

    const stop = history.startHistory({
      placeOf: (search) => search,
      restore: () => {}
    });
    expect(history.usesLocalNavigation()).toBe(false);
    history.commitUrl("?s=updated");
    expect(historyCalls.some((call) => call.url === "?s=updated")).toBe(true);
    stop();
  });
});
