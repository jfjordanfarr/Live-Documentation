import { afterEach, describe, expect, it, vi } from "vitest";

import { compressSnapshot, DEFAULT_SNAPSHOT } from "./compressed-url-state";
import { localMapHref, parseInitialState, parseNavigation } from "./url-state";

describe("navigation and representation", () => {
  it("leaves an omitted layout to the remembered choice or the default while respecting explicit and shared choices", () => {
    expect(parseNavigation("?view=local&mode=3d").spatialLayout).toBeNull();
    expect(parseNavigation("?view=local&mode=3d&layout=flow").spatialLayout).toBe("flow");
    expect(parseNavigation("?view=local&layout=structure").spatialLayout).toBe("structure");
    expect(parseNavigation("?view=local&mode=3d&node=src/a.ts").spatialLayout).toBe("flow");
    expect(parseNavigation("?view=local&mode=3d&dir=src").spatialLayout).toBe("flow");
    // Shared links encode Flow by omitting the layout.
    expect(parseNavigation(`?s=${compressSnapshot(DEFAULT_SNAPSHOT)}`).spatialLayout).toBe("flow");
    expect(parseNavigation(`?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, spatialLayout: "structure" })}`).spatialLayout).toBe("structure");
  });

  it("opens a named file in 2D unless the address specifies 3D", () => {
    expect(parseNavigation("?view=local&node=src/a.ts")).toMatchObject({
      view: "map", perspective: "2d", nodeId: "src/a.ts", hasUrlState: true
    });
    expect(parseNavigation("?view=local&mode=3d").perspective).toBe("3d");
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

describe("parseInitialState with browser location", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("a file link keeps the host's parameters and the active perspective, leaving the previous map behind", () => {
    const s = compressSnapshot({ ...DEFAULT_SNAPSHOT, view: "world", perspective: "3d" });
    vi.stubGlobal("window", { location: new URL(`https://example.invalid/map/?csf=1&from=host&dir=old&s=${s}`) });
    const href = localMapHref("src/a & b.ts");
    expect(href).toBe("/map/?csf=1&from=host&view=local&node=src%2Fa+%26+b.ts&mode=3d");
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
});
