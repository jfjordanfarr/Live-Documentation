import { describe, expect, it } from "vitest";

import { roadEnds } from "./thing-wires";

describe("the two folders a road runs between", () => {
  const chains = new Map([["app/ui/card.ts", ["", "app", "app/ui"]], ["app/ui/list.ts", ["", "app", "app/ui"]], ["app/data/store.ts", ["", "app", "app/data"]], ["lib/core/log.ts", ["", "lib", "lib/core"]]]);

  it("are the outermost that hold the one end and not the other", () => {
    expect(roadEnds("app/ui/card.ts", "lib/core/log.ts", chains)).toEqual(["app", "lib"]);
    expect(roadEnds("app/ui/card.ts", "app/data/store.ts", chains)).toEqual(["app/ui", "app/data"]);
  });

  it("are the two files themselves where they lie in one folder", () => {
    expect(roadEnds("app/ui/card.ts", "app/ui/list.ts", chains)).toEqual(["app/ui/card.ts", "app/ui/list.ts"]);
  });
});
