import { describe, expect, it } from "vitest";

import { addPin } from "../views/pin-state";
import { compressSnapshot, decompressSnapshot, DEFAULT_SNAPSHOT, type UrlStateSnapshot } from "./compressed-url-state";
import { placeOf } from "./place";

const exploration = (snapshot: Partial<UrlStateSnapshot>): string =>
  `?s=${compressSnapshot({ ...DEFAULT_SNAPSHOT, ...snapshot })}`;

describe("placeOf", () => {
  it("tells views and files apart", () => {
    expect(placeOf("?view=world")).not.toBe(placeOf("?view=local&node=a.ts"));
    expect(placeOf("?view=local&node=a.ts")).not.toBe(placeOf("?view=local&node=b.ts"));
  });

  it("reads a node without a view as the Local Map, as the page opens it", () => {
    expect(placeOf("?node=a.ts")).toBe(placeOf("?view=local&node=a.ts"));
  });

  it("counts an opened folder of the Local Map as a move", () => {
    expect(placeOf(exploration({ openDirectories: new Set(["packages"]) })))
      .not.toBe(placeOf(exploration({ openDirectories: new Set(["packages", "packages/engine"]) })));
  });

  it("reads pins as the same place", () => {
    const folders = new Set(["packages", "packages/engine"]);
    const before = exploration({ openDirectories: folders });
    const after = exploration({
      openDirectories: folders,
      pinSet: addPin(DEFAULT_SNAPSHOT.pinSet, "packages/engine/src/a.ts", "run"),
    });
    expect(after).not.toBe(before);
    expect(placeOf(after)).toBe(placeOf(before));
  });

  it("counts opening, changing and closing evidence as places while the map subject stands", () => {
    const base = { selectedNodeId: "src/a.ts" };
    const at = (inspection: UrlStateSnapshot["inspection"]) => placeOf(exploration({ ...base, inspection }));
    expect(at({ kind: "file", nodeId: "src/b.ts" })).not.toBe(at(null));
    expect(at({ kind: "file", nodeId: "src/b.ts", symbol: "run" })).not.toBe(at({ kind: "file", nodeId: "src/b.ts" }));
    expect(at({ kind: "directory", directory: "src" })).not.toBe(at({ kind: "bundled-doc", path: "src/README.md" }));
    expect(at({ kind: "directory", directory: "" })).not.toBe(at(null));
    expect(at({ kind: "bundled-doc", path: "src/README.md", fragment: "purpose" }))
      .not.toBe(at({ kind: "bundled-doc", path: "src/README.md", fragment: "notes" }));
    expect(at({ kind: "file", nodeId: "src/b.ts" })).toBe(placeOf(exploration({ ...base, inspection: { kind: "file", nodeId: "src/b.ts" }, pinSet: addPin(DEFAULT_SNAPSHOT.pinSet, "src/b.ts", "*") })));
  });

  it("returns to the neighbourhood with Back after expanding a connected group in 3D Flow", () => {
    const base = { view: "map", selectedNodeId: "a.ts", perspective: "3d", spatialLayout: "flow" } as const;
    const expanded = { ...base, connectedGroup: true };
    expect(placeOf(exploration(expanded))).not.toBe(placeOf(exploration(base)));
    expect(exploration({ ...expanded, perspective: "2d" })).toBe(exploration({ ...base, perspective: "2d" }));
    expect(exploration({ ...expanded, spatialLayout: "structure" })).toBe(exploration({ ...base, spatialLayout: "structure" }));
  });

  it("keeps explicit representation changes in history within the Local Map", () => {
    expect(placeOf("?view=local&mode=2d&node=a.ts")).not.toBe(placeOf("?view=local&mode=3d&node=a.ts"));
    expect(placeOf(exploration({ perspective: "3d", selectedNodeId: "a.ts" }))).toBe(placeOf("?view=local&mode=3d&node=a.ts"));
    expect(placeOf("?view=sources&mode=2d")).toBe(placeOf("?view=sources&mode=3d"));
  });

  it("counts the end of a path asked for, a file with or without its symbol or a directory, and not the pins it starts from", () => {
    const base: UrlStateSnapshot = { ...DEFAULT_SNAPSHOT, selectedNodeId: "a.ts", pinSet: addPin(DEFAULT_SNAPSHOT.pinSet, "a.ts", "*") };
    const at = (snapshot: UrlStateSnapshot) => placeOf(`?s=${compressSnapshot(snapshot)}`);
    expect(at(base)).toBe(at({ ...base, pinSet: DEFAULT_SNAPSHOT.pinSet }));
    expect(at({ ...base, destination: { kind: "file", nodeId: "b.ts" } })).not.toBe(at(base));
    expect(at({ ...base, destination: { kind: "file", nodeId: "b.ts", symbol: "run" } })).not.toBe(at({ ...base, destination: { kind: "file", nodeId: "b.ts" } }));
    expect(at({ ...base, destination: { kind: "directory", directory: "src" } })).not.toBe(at({ ...base, destination: { kind: "file", nodeId: "b.ts" } }));
    expect(at({ ...base, destination: { kind: "directory", directory: "src" } })).toBe(at({ ...base, destination: { kind: "directory", directory: "src" } }));
  });

  it("lets Back return to another reference between the same two rows", () => {
    const destination = { kind: "file", nodeId: "types.ts", symbol: "Entry" } as const;
    const selected = (parameter: string) => placeOf(exploration({ destination, reference: parameter }));
    expect(selected("before")).not.toBe(selected("after"));
    expect(selected("before")).not.toBe(placeOf(exploration({ destination })));
  });

  it("shares the visit to a particular row without adding a Back step for each Next", () => {
    const destination = { kind: "file", nodeId: "a.ts", symbol: "result" } as const;
    const pathStep = { index: 2, nodeId: "a.ts", symbol: "result" };
    const secondVisit = exploration({ destination, pathStep });
    expect(decompressSnapshot(secondVisit.slice(3)).pathStep).toEqual(pathStep);
    expect(placeOf(secondVisit)).toBe(placeOf(exploration({ destination })));
    expect(exploration({ pathStep })).toBe(exploration({}));
  });

  it("ignores which data file the page was opened on", () => {
    expect(placeOf("?view=world&data=other.json")).toBe(placeOf("?view=world"));
  });
});
