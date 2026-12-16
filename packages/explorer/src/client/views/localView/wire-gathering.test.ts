import { describe, expect, it } from "vitest";

import type { LocalEdge } from "./types";
import { GATHERED_WIDTH, gatheredCount, gatheredDescription, gatheredWidth, gatherWires, hubLine, memberAt, NODE_HUB, ownWires, wireDescription } from "./wire-gathering";

/** A wire from what offers (`target`) to what uses (`source`), by file and symbol. */
const wire = (uses: string, usesSymbol: string | undefined, offers: string, offersSymbol: string | undefined): LocalEdge => ({
  sourceId: uses, targetId: offers, sourceSymbol: usesSymbol, targetSymbol: offersSymbol, direction: "outbound", kind: "import"
});

const wires = [
  wire("spec.ts", "a", "still.ts", "readPicture"),
  wire("spec.ts", "b", "still.ts", "localMapUrl"),
  wire("spec.ts", undefined, "still.ts", "readPicture"),
  wire("still.ts", "readPicture", "types.ts", "Payload"),
  wire("still.ts", "readPicture", "spec.ts", "helper"),
  wire("still.ts", "readPicture", "still.ts", "boxOf")
];

describe("gatherWires", () => {
  it("joins every pair of files once each way, counting and keeping its wires", () => {
    const gathered = gatherWires(wires, () => false);
    expect(gathered.map(each => [each.providerId, each.consumerId, each.members.length])).toEqual([
      ["still.ts", "spec.ts", 3],
      ["types.ts", "still.ts", 1],
      ["spec.ts", "still.ts", 1]
    ]);
    // Membership: the members are the wires themselves, in the order they came.
    expect(gathered[0].members).toEqual(wires.slice(0, 3));
    // Every wire between two files is in exactly one gathered wire; a file's wires to itself are in none.
    const counted = gathered.flatMap(each => each.members);
    expect(counted).toHaveLength(wires.length - 1);
    expect(counted).not.toContain(wires[5]);
  });

  it("gives a pair's keys distinct for each direction, and says when its wires read against the columns", () => {
    const gathered = gatherWires(wires, edge => edge.targetId === "spec.ts");
    expect(new Set(gathered.map(each => each.key)).size).toBe(3);
    expect(gathered.map(each => each.back)).toEqual([false, false, true]);
  });

  it("gathers nothing from no wires", () => {
    expect(gatherWires([], () => false)).toEqual([]);
  });
});

describe("gatheredCount", () => {
  it("counts one for each wire, and for a pair line of an opened directory the links it already stands for", () => {
    const [pair] = gatherWires(wires, () => false);
    expect(gatheredCount(pair)).toBe(3);
    expect(gatheredDescription(pair, id => id)).toBe("still.ts offers spec.ts 3 references");
    // A pair line is alone between its two files, and says its own count.
    const line: LocalEdge = { ...wire("spec.ts", NODE_HUB, "still.ts", NODE_HUB), gathered: 5 };
    const [gathered] = gatherWires([line], () => false);
    expect(gathered.members).toEqual([line]);
    expect(gatheredCount(gathered)).toBe(5);
    expect(gatheredDescription(gathered, id => id)).toBe("still.ts offers spec.ts 5 references");
  });
});

describe("wireDescription", () => {
  const name = (id: string): string => id.split("/").pop()!;
  it("names a reference's two ends in the scan's own names, a row's symbol in its file, Internals and a hub by the file alone", () => {
    expect(wireDescription(wire("a/App.config", undefined, "a/PaymentService.cs", "PaymentService"), name)).toBe("PaymentService in PaymentService.cs offers App.config");
    expect(wireDescription(wire("a/Hub.cs", "Send", "a/Gateway.cs", "IGateway"), name)).toBe("IGateway in Gateway.cs offers Send in Hub.cs");
    expect(wireDescription(wire("a/Hub.cs", NODE_HUB, "a/Gateway.cs", NODE_HUB), name)).toBe("Gateway.cs offers Hub.cs");
  });

  it("names a pair line of an opened directory as a gathered wire is named, by its files and its count", () => {
    expect(wireDescription({ ...wire("a/App.config", NODE_HUB, "a/PaymentService.cs", NODE_HUB), gathered: 1 }, name)).toBe("PaymentService.cs offers App.config 1 reference");
    expect(wireDescription({ ...wire("a/App.config", NODE_HUB, "a/PaymentService.cs", NODE_HUB), gathered: 3 }, name)).toBe("PaymentService.cs offers App.config 3 references");
  });
});

describe("ownWires", () => {
  it("keeps every wire with a pinned symbol at either end, and a self-reference only with both ends pinned", () => {
    const pinned = new Set(["still.ts readPicture"]);
    const own = ownWires(wires, (nodeId, symbol) => pinned.has(`${nodeId} ${symbol}`));
    expect(own).toEqual([wires[0], wires[2], wires[3], wires[4]]);
    pinned.add("still.ts boxOf");
    expect(ownWires(wires, (nodeId, symbol) => pinned.has(`${nodeId} ${symbol}`))).toContain(wires[5]);
  });
});

describe("gatheredWidth", () => {
  it("is one wire's width for one, grows with the count and stops at its ceiling", () => {
    expect(gatheredWidth(1)).toBe(GATHERED_WIDTH.least);
    expect(gatheredWidth(0)).toBe(GATHERED_WIDTH.least);
    const widths = [1, 2, 5, 10, 30, 60].map(gatheredWidth);
    for (let index = 1; index < widths.length; index += 1) expect(widths[index]).toBeGreaterThan(widths[index - 1]);
    expect(gatheredWidth(10_000)).toBe(GATHERED_WIDTH.greatest);
    for (const count of [1, 3, 59, 1e6]) {
      expect(gatheredWidth(count)).toBeGreaterThanOrEqual(GATHERED_WIDTH.least);
      expect(gatheredWidth(count)).toBeLessThanOrEqual(GATHERED_WIDTH.greatest);
    }
  });
});

describe("gatheredDescription", () => {
  it("names the two files and the count", () => {
    const [first, second] = gatherWires(wires, () => false);
    const name = (id: string): string => id;
    expect(gatheredDescription(first, name)).toBe("still.ts offers spec.ts 3 references");
    expect(gatheredDescription(second, name)).toBe("types.ts offers still.ts 1 reference");
  });
});

describe("hubLine", () => {
  it("stands the hubs at the middle of the header's first line: the shared line of a one-line name and the controls' room, else a line of the name", () => {
    // A name of one line beside the room of 24: one line 24 tall.
    expect(hubLine(24, 14.95, 24)).toBe(12);
    // A name of one line too long for the room beside it: the room takes a line of its own below.
    expect(hubLine(14.95 + 24, 14.95, 24)).toBeCloseTo(7.475);
    // A name of three lines, the room on the last.
    expect(hubLine(2 * 14.95 + 24, 14.95, 24)).toBeCloseTo(7.475);
    // No room at all: the name's own line.
    expect(hubLine(14.95, 14.95, 0)).toBeCloseTo(7.475);
  });

});

it("finds the member behind 137 of 199 without double counting a pair line", () => {
  const members = [{ ...wires[0], referenceCount: 136 }, wires[1], { ...wires[2], gathered: 62 }];
  expect(gatheredCount({ members })).toBe(199);
  expect(memberAt(members, 135)).toBe(members[0]);
  expect(memberAt(members, 136)).toBe(members[1]);
  expect(memberAt(members, 137)).toBe(members[2]);
  expect(memberAt(members, 198)).toBe(members[2]);
  expect(memberAt(members, 199)).toBeUndefined();
  expect(memberAt(members, -1)).toBeUndefined();
});
