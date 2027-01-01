/**
 * What lies at a path, asked in every way a reader may spell it: a clean path is answered without normalising it, and
 * must be answered as any other spelling of the same place is.
 */
import { describe, expect, it } from "vitest";

import { workspaceListing } from "./workspaceListing";

describe("the listing of a scan's files", () => {
  it.each(["/r/project", "C:\\r\\project", "/"])("answers one place the same however it is written, under %s", (root) => {
    const at = (relative: string): string => `${root === "/" ? "" : root}/${relative}`;
    const { kindOf, childrenOf } = workspaceListing(root, ["a.ts", "src/b.ts", "src/.hidden/c.ts", "src/..odd/d.ts"]);
    for (const file of ["a.ts", "src/b.ts", "src/.hidden/c.ts", "src/..odd/d.ts", "./a.ts", "src//b.ts", "src/./b.ts", "src/.hidden/../b.ts", "src/x/../../a.ts"]) expect(kindOf(at(file)), file).toBe("file");
    for (const folder of ["src", "src/", "src/.hidden", "src/..odd/", "src/.", "src/.hidden/..", "", "."]) expect(kindOf(at(folder)), folder).toBe("folder");
    for (const nothing of ["b.ts", "src/b", "src/B.ts", "src/.hidden/b.ts", "srcs"]) expect(kindOf(at(nothing)), nothing).toBeUndefined();
    expect(childrenOf(at("src"))).toEqual({ files: new Set(["b.ts"]), folders: new Set([".hidden", "..odd"]) });
    if (root !== "/") for (const outside of ["../a.ts", "../project2/a.ts", "src/../../a.ts"]) expect(kindOf(at(outside)), outside).toBeUndefined();
  });
});
