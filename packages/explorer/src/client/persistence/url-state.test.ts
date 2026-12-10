import { afterEach, describe, expect, it, vi } from "vitest";

import { compressSnapshot, DEFAULT_SNAPSHOT } from "./compressed-url-state";
import { parseInitialState, parseNavigation, updateUrlState } from "./url-state";

describe("navigation and representation", () => {
  it("leaves an omitted layout to the remembered choice or the default while preserving explicit, legacy and shared choices", () => {
    expect(parseNavigation("?view=local&mode=3d").spatialLayout).toBeNull();
    expect(parseNavigation("?view=local&mode=3d&layout=flow").spatialLayout).toBe("flow");
    expect(parseNavigation("?view=local&layout=structure").spatialLayout).toBe("structure");
    // Flow was called Connections until 2026-12-04; an address written before then opens as what it meant.
    expect(parseNavigation("?view=local&mode=3d&layout=connections").spatialLayout).toBe("flow");
    expect(parseNavigation("?view=graph").spatialLayout).toBe("flow");
    expect(parseNavigation("?view=local&mode=3d&node=src/a.ts").spatialLayout).toBe("flow");
    expect(parseNavigation("?view=local&mode=3d&dir=src").spatialLayout).toBe("flow");
    // A shared link that omits its layout meant Flow before Structure became the default, and means it still.
    expect(parseNavigation(`?s=${compressSnapshot(DEFAULT_SNAPSHOT)}`).spatialLayout).toBe("flow");
    expect(parseNavigation(`?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, spatialLayout: "structure" })}`).spatialLayout).toBe("structure");
  });

  it.each(["local", "map", "membrane", "circuit"])("migrates %s to the 2D Local Map", view => {
    expect(parseNavigation(`?view=${view}&node=src/a.ts`)).toMatchObject({ view: "map", perspective: "2d", nodeId: "src/a.ts", hasUrlState: true });
  });
  it.each(["force", "graph"])("migrates %s to the 3D Local Map", view => {
    expect(parseNavigation(`?view=${view}`)).toMatchObject({ view: "map", perspective: "3d" });
  });
  it("explicit mode overrides a legacy name, and unknown modes fall back safely", () => {
    expect(parseNavigation("?view=force&mode=2d").perspective).toBe("2d");
    expect(parseNavigation("?view=local&mode=nonsense").perspective).toBe("2d");
  });
  it("retains mode while another navigable view is active", () => {
    expect(parseNavigation("?view=sources&mode=3d")).toMatchObject({ view: "sources", perspective: "3d" });
    expect(parseNavigation("?view=world").perspective).toBeNull();
    expect(parseNavigation("").hasUrlState).toBe(false);
  });
  it("opens a named folder or the scan root without inventing a focused file", () => {
    expect(parseNavigation("?view=local&dir=src%2F").openDirectories).toEqual(new Set(["src"]));
    expect(parseNavigation("?dir=")).toMatchObject({ view: "map", perspective: "2d", nodeId: null, openDirectories: new Set([""]) });
  });
  it("gives the exploration snapshot priority over supplementary query parameters", () => {
    const s = compressSnapshot({ ...DEFAULT_SNAPSHOT, perspective: "3d", selectedNodeId: "src/a.ts" });
    expect(parseNavigation(`?s=${s}&view=world&mode=2d&node=elsewhere.ts`)).toMatchObject({ view: "map", perspective: "3d", nodeId: "src/a.ts" });
  });

  it("falls back passively to hash parameters (#s=, #?s=, #view=local&node=) when search has no Explorer params", () => {
    const s = compressSnapshot({ ...DEFAULT_SNAPSHOT, perspective: "3d", spatialLayout: "structure", selectedNodeId: "src/a.ts" });
    expect(parseNavigation("", `#s=${s}`)).toMatchObject({
      view: "map",
      perspective: "3d",
      spatialLayout: "structure",
      nodeId: "src/a.ts",
      hasUrlState: true
    });
    expect(parseNavigation("?csf=1&web=1&e=abc", `#s=${s}`)).toMatchObject({
      view: "map",
      perspective: "3d",
      spatialLayout: "structure",
      nodeId: "src/a.ts",
      hasUrlState: true
    });
    expect(parseNavigation("?csf=1&web=1", `#?s=${s}`)).toMatchObject({
      view: "map",
      perspective: "3d",
      nodeId: "src/a.ts",
      hasUrlState: true
    });
    expect(parseNavigation("", "#view=local&node=src/b.ts&mode=3d")).toMatchObject({
      view: "map",
      perspective: "3d",
      nodeId: "src/b.ts",
      hasUrlState: true
    });
    expect(parseNavigation("", "#dir=")).toMatchObject({
      view: "map",
      perspective: "2d",
      nodeId: null,
      openDirectories: new Set([""]),
      hasUrlState: true
    });
    // Plain anchor fragments never register as Explorer navigation state.
    expect(parseNavigation("?csf=1", "#overview").hasUrlState).toBe(false);
  });

  it("keeps query Explorer parameters ahead of any hash parameters", () => {
    const s = compressSnapshot({ ...DEFAULT_SNAPSHOT, perspective: "3d", selectedNodeId: "src/from-hash.ts" });
    expect(parseNavigation("?view=world", `#s=${s}`)).toMatchObject({
      view: "world",
      perspective: null,
      nodeId: null,
      hasUrlState: true
    });
    expect(parseNavigation("?view=local&node=src/from-query.ts", "#view=local&node=src/from-hash.ts")).toMatchObject({
      view: "map",
      nodeId: "src/from-query.ts",
      hasUrlState: true
    });
  });
});

describe("parseInitialState and updateUrlState with browser location", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("parseInitialState reads passive hash fallback from window.location", () => {
    const s = compressSnapshot({ ...DEFAULT_SNAPSHOT, perspective: "3d", selectedNodeId: "src/hash-node.ts" });
    vi.stubGlobal("window", {
      location: {
        href: `https://contoso.sharepoint.com/sites/eng/map.html?csf=1&web=1#s=${s}`,
        pathname: "/sites/eng/map.html",
        search: "?csf=1&web=1",
        hash: `#s=${s}`
      }
    });
    expect(parseInitialState()).toMatchObject({
      view: "map",
      perspective: "3d",
      nodeId: "src/hash-node.ts",
      hasUrlState: true
    });
  });

  it("updateUrlState preserves foreign query parameters while updating Explorer navigation keys", () => {
    const replaceState = vi.fn();
    const pushState = vi.fn();
    vi.stubGlobal("window", {
      location: {
        href: "https://contoso.sharepoint.com/sites/eng/map.html?csf=1&web=1&e=tok&utm_source=teams&view=world&node=old.ts",
        pathname: "/sites/eng/map.html",
        search: "?csf=1&web=1&e=tok&utm_source=teams&view=world&node=old.ts",
        hash: ""
      },
      history: {
        state: null,
        replaceState,
        pushState
      }
    });

    updateUrlState("map", "src/new.ts", "3d", "structure");

    expect(replaceState).toHaveBeenCalledTimes(1);
    const committedUrl = replaceState.mock.calls[0]?.[2] as string;
    const parsed = new URL(committedUrl, "https://contoso.sharepoint.com");
    expect(parsed.pathname).toBe("/sites/eng/map.html");
    expect(parsed.searchParams.get("csf")).toBe("1");
    expect(parsed.searchParams.get("web")).toBe("1");
    expect(parsed.searchParams.get("e")).toBe("tok");
    expect(parsed.searchParams.get("utm_source")).toBe("teams");
    expect(parsed.searchParams.get("view")).toBe("local");
    expect(parsed.searchParams.get("mode")).toBe("3d");
    expect(parsed.searchParams.get("layout")).toBe("structure");
    expect(parsed.searchParams.get("node")).toBe("src/new.ts");
  });
});
