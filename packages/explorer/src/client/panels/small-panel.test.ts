import { describe, expect, it } from "vitest";

import type { ExplorerLinkPayload } from "../../shared/types";
import { INTERNAL_SYMBOL } from "../views/pin-state";
import { endsOf } from "./small-panel";

const link = (source: string, sourceSymbol: string | undefined, target: string, targetSymbol: string | undefined): ExplorerLinkPayload =>
  ({ source, target, kind: "dependency", ...(sourceSymbol ? { sourceSymbol } : {}), ...(targetSymbol ? { targetSymbol } : {}) }) as ExplorerLinkPayload;
const LINKS = [link("a.ts", "run", "b.ts", "open"), link("a.ts", undefined, "b.ts", "open"), link("a.ts", "run", "b.ts", "close"), link("c.ts", "main", "a.ts", "run"), link("c.ts", "main", "a.ts", "run"), link("d.md", undefined, "a.ts", undefined), link("a.ts", "run", "a.ts", "help")];
const of = (file: string, symbol: string | null, allowed: (file: string) => boolean = () => true) => {
  const { uses, usedBy } = endsOf(LINKS, { file, symbol }, end => end as string, allowed);
  return { uses: Object.fromEntries(uses), usedBy: Object.fromEntries(usedBy) };
};

describe("what the small panel names", () => {
  it("says for a whole file the files at the far ends, each once, and none for itself", () => {
    expect(of("a.ts", null)).toEqual({ uses: { "b.ts": [] }, usedBy: { "c.ts": [], "d.md": [] } });
  });

  it("says for one name the names it is joined to, by their files", () => {
    expect(of("a.ts", "run")).toEqual({ uses: { "b.ts": ["open", "close"] }, usedBy: { "c.ts": ["main"] } });
    expect(of("b.ts", "open").usedBy).toEqual({ "a.ts": ["run", INTERNAL_SYMBOL] });
  });

  it("says for Internals what the file uses under no name of its own", () => {
    expect(of("a.ts", INTERNAL_SYMBOL)).toEqual({ uses: { "b.ts": ["open"] }, usedBy: {} });
  });

  it("leaves out what the filters leave out", () => {
    expect(of("a.ts", null, file => !file.endsWith(".md")).usedBy).toEqual({ "c.ts": [] });
  });
});
