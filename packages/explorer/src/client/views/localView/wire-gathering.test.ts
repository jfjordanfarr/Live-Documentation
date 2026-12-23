import { describe, expect, it } from "vitest";

import type { LocalEdge } from "./types";
import { GATHERED_WIDTH, gatheredWidth, hubLine, memberAt, NODE_HUB, referencesOf, wireDescription } from "./wire-gathering";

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

describe("wireDescription", () => {
  const name = (id: string): string => id.split("/").pop()!;
  it("names a reference's two ends in the scan's own names, a row's symbol in its file, Internals and a hub by the file alone", () => {
    expect(wireDescription(wire("a/App.config", undefined, "a/PaymentService.cs", "PaymentService"), name)).toBe("PaymentService in PaymentService.cs offers App.config");
    expect(wireDescription(wire("a/Hub.cs", "Send", "a/Gateway.cs", "IGateway"), name)).toBe("IGateway in Gateway.cs offers Send in Hub.cs");
    expect(wireDescription(wire("a/Hub.cs", NODE_HUB, "a/Gateway.cs", NODE_HUB), name)).toBe("Gateway.cs offers Hub.cs");
  });

  it("names a pair line of an opened directory by its files and its count", () => {
    expect(wireDescription({ ...wire("a/App.config", NODE_HUB, "a/PaymentService.cs", NODE_HUB), gathered: 1 }, name)).toBe("PaymentService.cs offers App.config 1 reference");
    expect(wireDescription({ ...wire("a/App.config", NODE_HUB, "a/PaymentService.cs", NODE_HUB), gathered: 3 }, name)).toBe("PaymentService.cs offers App.config 3 references");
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
  expect(members.reduce((sum, member) => sum + referencesOf(member), 0)).toBe(199);
  expect(memberAt(members, 135)).toBe(members[0]);
  expect(memberAt(members, 136)).toBe(members[1]);
  expect(memberAt(members, 137)).toBe(members[2]);
  expect(memberAt(members, 198)).toBe(members[2]);
  expect(memberAt(members, 199)).toBeUndefined();
  expect(memberAt(members, -1)).toBeUndefined();
});
