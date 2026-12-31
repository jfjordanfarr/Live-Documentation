import { describe, expect, it } from "vitest";

import { packLink, readLinkText, type Format4Payload } from "./link-format";
import { placeOf } from "./place";

const link = (payload: Omit<Format4Payload, "v">): string => `?s=${packLink(payload)}`;
const cards = (ask: Format4Payload["ask"] = {}, look?: Format4Payload["look"]): string =>
  link({ ask, start: { picture: "cards" }, ...(look ? { look } : {}) });

describe("placeOf", () => {
  it("tells views and files apart", () => {
    expect(placeOf("?view=world")).not.toBe(placeOf("?view=local&node=a.ts"));
    expect(placeOf("?view=local&node=a.ts")).not.toBe(placeOf("?view=local&node=b.ts"));
  });

  it("reads a node without a view as the Local Map, as the page opens it", () => {
    expect(placeOf("?node=a.ts")).toBe(placeOf("?view=local&node=a.ts"));
  });

  it("counts an opened folder of the Local Map as a move regardless of folder order", () => {
    expect(placeOf(cards({ held: ["packages/"] })))
      .not.toBe(placeOf(cards({ held: ["packages/", "packages/engine/"] })));
    expect(placeOf(cards({ held: ["packages/", "packages/engine/"] })))
      .toBe(placeOf(cards({ held: ["packages/engine/", "packages/"] })));
  });

  it("treats held files, rows, board items, open names, filters, and 2D card arrangement as the same place", () => {
    const before = cards({ held: ["packages/", "packages/engine/"] });
    const afterPin = cards({ held: ["packages/", "packages/engine/", "packages/engine/src/a.ts#run", "system:hub"] });
    expect(afterPin).not.toBe(before);
    expect(placeOf(afterPin)).toBe(placeOf(before));

    // Arranging 2D cards by Structure vs Flow stays in the same place (while 3D room arrangement is a move).
    const cardsStruct = link({ ask: { subject: "src/a.ts" }, start: { picture: "cards", arranged: "structure" } });
    const cardsFlow = link({ ask: { subject: "src/a.ts" }, start: { picture: "cards", arranged: "flow" } });
    expect(placeOf(cardsStruct)).toBe(placeOf(cardsFlow));

    const roomStruct = link({ ask: { subject: "src/a.ts" }, start: { picture: "room", arranged: "structure" } });
    const roomFlow = link({ ask: { subject: "src/a.ts" }, start: { picture: "room", arranged: "flow" } });
    expect(placeOf(roomStruct)).not.toBe(placeOf(roomFlow));

    // Display filters, open names, folded descriptions, and resting connections do not create Back steps.
    const tweaked = cards(
      { held: ["packages/", "packages/engine/"], hidden: ["tests"], open: [{ of: "src/a.ts#Payment", way: ["amount"] }] },
      { descriptions: false, connections: { map: false } }
    );
    expect(placeOf(tweaked)).toBe(placeOf(before));
  });

  it("counts opening, changing, dialog presentation, and closing evidence as places while the map subject stands", () => {
    const at = (read?: Format4Payload["ask"]["read"], dialog?: true) =>
      cards({ subject: "src/a.ts", ...(read ? { read } : {}) }, dialog ? { dialog } : undefined);
    expect(placeOf(at({ of: "src/b.ts" }))).not.toBe(placeOf(at()));
    expect(placeOf(at({ of: "src/b.ts#run" }))).not.toBe(placeOf(at({ of: "src/b.ts" })));
    expect(placeOf(at({ of: "src/b.ts" }, true))).not.toBe(placeOf(at({ of: "src/b.ts" })));
    expect(placeOf(at({ of: "src/" }))).not.toBe(placeOf(at({ of: "src/README.md", as: "document" })));
    expect(placeOf(at({ of: "." }))).not.toBe(placeOf(at()));
    expect(placeOf(at({ of: "src/README.md", as: "document", section: "purpose" })))
      .not.toBe(placeOf(at({ of: "src/README.md", as: "document", section: "notes" })));
    expect(placeOf(at({ of: "src/b.ts" })))
      .toBe(placeOf(cards({ subject: "src/a.ts", held: ["src/b.ts"], read: { of: "src/b.ts" } })));
  });

  it("counts expanding a connected group as a move", () => {
    const base = link({ ask: { subject: "a.ts" }, start: { picture: "room", arranged: "flow" } });
    const expanded = link({ ask: { subject: "a.ts", group: true }, start: { picture: "room", arranged: "flow" } });
    expect(placeOf(expanded)).not.toBe(placeOf(base));
  });

  it("keeps explicit representation changes in history within the Local Map and ignores them in Knowledge Center", () => {
    expect(placeOf("?view=local&mode=2d&node=a.ts")).not.toBe(placeOf("?view=local&mode=3d&node=a.ts"));
    expect(placeOf(link({ ask: { subject: "a.ts" }, start: { picture: "room", arranged: "flow" } })))
      .toBe(placeOf("?view=local&mode=3d&node=a.ts"));
    expect(placeOf("?view=sources&mode=2d")).toBe(placeOf("?view=sources&mode=3d"));
  });

  it("counts the path destination and chosen reference, and not the pins it starts from or step-by-step walks", () => {
    const base = cards({ subject: "a.ts", held: ["a.ts"] });
    expect(placeOf(base)).toBe(placeOf(cards({ subject: "a.ts" })));
    const toFile = cards({ subject: "a.ts", held: ["a.ts"], to: "b.ts" });
    const toRow = cards({ subject: "a.ts", held: ["a.ts"], to: "b.ts#run" });
    const toFolder = cards({ subject: "a.ts", held: ["a.ts"], to: "src/" });
    expect(placeOf(toFile)).not.toBe(placeOf(base));
    expect(placeOf(toRow)).not.toBe(placeOf(toFile));
    expect(placeOf(toFolder)).not.toBe(placeOf(toFile));

    const viaA = cards({ held: ["a.ts"], to: "types.ts#Entry", via: "a.ts -> types.ts#Entry -> parameter before" });
    const viaB = cards({ held: ["a.ts"], to: "types.ts#Entry", via: "a.ts -> types.ts#Entry -> parameter after" });
    expect(placeOf(viaA)).not.toBe(placeOf(viaB));
    expect(placeOf(viaA)).not.toBe(placeOf(cards({ held: ["a.ts"], to: "types.ts#Entry" })));

    // Stepping Next/Prev along a path (`at`) does not push a Back step.
    const stepped = cards({ held: ["a.ts"], to: "b.ts#result", at: { step: 2, address: "b.ts#result" } });
    const reading = readLinkText(stepped.slice(3));
    expect(reading.ok && reading.payload.ask.at).toEqual({ step: 2, address: "b.ts#result" });
    expect(placeOf(stepped)).toBe(placeOf(cards({ held: ["a.ts"], to: "b.ts#result" })));
  });

  it("counts opening or changing a row comparison as a move while toggling front stays in place", () => {
    const held = ["src/Pay.cs#Post", "src/Pay.cs#Get", "src/Client.cs"];
    const base = cards({ held });
    const front0 = cards({ held, compare: { rows: ["src/Pay.cs#Post", "src/Pay.cs#Get"], with: "src/Client.cs", front: 0 } });
    const front1 = cards({ held, compare: { rows: ["src/Pay.cs#Post", "src/Pay.cs#Get"], with: "src/Client.cs", front: 1 } });
    const otherTarget = cards({
      held: [...held, "src/Other.cs"],
      compare: { rows: ["src/Pay.cs#Post", "src/Pay.cs#Get"], with: "src/Other.cs", front: 0 }
    });

    expect(placeOf(front0)).not.toBe(placeOf(base));
    expect(placeOf(front1)).toBe(placeOf(front0));
    expect(placeOf(otherTarget)).not.toBe(placeOf(front0));
  });

  it("in the one scene is where one stands there, whatever else the address carries, and its day is none of it", () => {
    expect(placeOf("?scene=packages/engine")).not.toBe(placeOf("?scene=/"));
    expect(placeOf("?view=world&scene=packages/engine&above&day=2026-11-20")).toBe(placeOf("?scene=packages/engine"));
    expect(placeOf("?view=world&scene")).toBe(placeOf("?view=world"));
  });

  it("ignores foreign query parameters and handles empty or malformed queries cleanly", () => {
    expect(placeOf("?view=world&data=other.json")).toBe(placeOf("?view=world"));
    expect(placeOf("")).toBe(placeOf("?s=not-a-valid-link"));
  });
});
