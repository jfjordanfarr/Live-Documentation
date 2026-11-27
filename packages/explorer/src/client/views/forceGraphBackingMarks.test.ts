import { describe, expect, it } from "vitest";

import type { RelatedDocLink } from "../../shared/staticExplorerData";
import type { ExplorerGraphPayload, ExplorerNodePayload } from "../../shared/types";
import { buildDocCoverageMap, buildTestCoverageMap, resolveLinkEndpoint } from "../graph-helpers";
import { BACKING_MARKS, type BackingMarks } from "../types";
import { BACKING_FULL_RADIUS, BACKING_GLOW_LINES, BACKING_LEAST_RADIUS, backingFacts, backingGap, backingLine, backingRingCode, backingStrength, legendBacking, NO_BACKING, sphereBacking,
  type BackingScene } from "./forceGraphBackingMarks";

/**
 * A small hand-made graph: `both.ts` is used by a test and cited by a document, `tested.ts` only used by a test,
 * `documented.ts` only cited, `plain.ts` neither; the test file `both.test.ts` is used by another test and cited, and
 * the document itself stands as a node of the graph, as the Show Related Docs switch draws it.
 */
const node = (id: string, archetype = "implementation"): ExplorerNodePayload => ({ id, name: id, archetype } as ExplorerNodePayload);
const nodes = [node("both.ts"), node("tested.ts"), node("documented.ts"), node("plain.ts"), node("both.test.ts", "test"), node("helper.test.ts", "test"),
  node("related:guide.md", "related-doc")];
const graph = { nodes, links: [
  { source: "both.test.ts", target: "both.ts", kind: "import" },
  { source: "helper.test.ts", target: "tested.ts", kind: "import" },
  { source: "helper.test.ts", target: "both.test.ts", kind: "import" }
], stats: {} } as unknown as ExplorerGraphPayload;
const docLinks: RelatedDocLink[] = [
  { sourceId: "both.ts", targetPath: "guide.md", direction: "cites" },
  { sourceId: "documented.ts", targetPath: "guide.md", direction: "cited-by" },
  { sourceId: "both.test.ts", targetPath: "guide.md", direction: "cited-by" },
  { sourceId: "related:guide.md", targetPath: "other.md", direction: "cites" }
];
const tests = buildTestCoverageMap(graph, resolveLinkEndpoint, new Map(nodes.map(each => [each.id, each])));
const docs = buildDocCoverageMap(docLinks);
const facts = (id: string) => backingFacts(id, nodes.find(each => each.id === id)!.archetype, tests, docs);
const today = (choice: BackingMarks, wrappersOff = false): BackingScene => ({ choice, wrappersOff, past: false });

describe("the backing a sphere's marks state", () => {
  it("reads the 2D cards' facts: a test file is never test-backed and a document never documented", () => {
    expect(facts("both.ts")).toEqual({ tested: true, documented: true });
    expect(facts("tested.ts")).toEqual({ tested: true, documented: false });
    expect(facts("documented.ts")).toEqual({ tested: false, documented: true });
    expect(facts("plain.ts")).toEqual({ tested: false, documented: false });
    // A test another test uses is no test-backed file, as on a card; a test a document cites is documented.
    expect(facts("both.test.ts")).toEqual({ tested: false, documented: true });
    expect(facts("related:guide.md")).toEqual({ tested: false, documented: false });
  });

  it("is the same whatever kinds the sidebar's three switches show", () => {
    // Show Tests, Show Related Docs and Show Citing Docs choose which nodes are drawn; the facts are read from today's
    // whole graph, so every file drawn wears the same marks in each of the eight positions.
    const kindsShown = (showTests: boolean, showRelated: boolean, showCiting: boolean) => nodes.filter(each =>
      each.archetype === "test" ? showTests : each.archetype === "related-doc" ? showRelated || showCiting : true);
    const marksOf = (shown: readonly ExplorerNodePayload[], choice: BackingMarks) =>
      Object.fromEntries(shown.map(each => [each.id, sphereBacking(facts(each.id), today(choice))]));
    for (const choice of BACKING_MARKS) {
      const all = marksOf(nodes, choice);
      for (const showTests of [true, false]) for (const showRelated of [true, false]) for (const showCiting of [true, false]) {
        const shown = kindsShown(showTests, showRelated, showCiting);
        expect(marksOf(shown, choice), `${choice}, tests ${showTests}, related ${showRelated}, citing ${showCiting}`)
          .toEqual(Object.fromEntries(shown.map(each => [each.id, all[each.id]])));
      }
    }
  });
});

describe("the marks a sphere wears", () => {
  it("under Edge and ring: the documentation's rim and the tests' ring, both for a file with both", () => {
    expect(sphereBacking(facts("both.ts"), today("edge"))).toEqual({ rim: true, rings: ["tests"] });
    expect(sphereBacking(facts("tested.ts"), today("edge"))).toEqual({ rim: false, rings: ["tests"] });
    expect(sphereBacking(facts("documented.ts"), today("edge"))).toEqual({ rim: true, rings: [] });
    expect(sphereBacking(facts("plain.ts"), today("edge"))).toBe(NO_BACKING);
  });

  it("under Rings: a ring for each kind, the tests' inside and the documentation's outside, and no rim", () => {
    expect(sphereBacking(facts("both.ts"), today("rings"))).toEqual({ rim: false, rings: ["tests", "docs"] });
    expect(sphereBacking(facts("tested.ts"), today("rings"))).toEqual({ rim: false, rings: ["tests"] });
    expect(sphereBacking(facts("documented.ts"), today("rings"))).toEqual({ rim: false, rings: ["docs"] });
    expect(backingRingCode(["tests"])).toBe(1);
    expect(backingRingCode(["docs"])).toBe(2);
    expect(backingRingCode(["tests", "docs"])).toBe(3);
    expect(backingRingCode([])).toBe(0);
  });

  it("with Group Wrappers Off, where a ring means more, wears no ring of backing under either choice", () => {
    for (const choice of BACKING_MARKS) {
      expect(sphereBacking(facts("both.ts"), today(choice, true))).toEqual({ rim: true, rings: [] });
      expect(sphereBacking(facts("tested.ts"), today(choice, true))).toBe(NO_BACKING);
      expect(sphereBacking(facts("documented.ts"), today(choice, true))).toEqual({ rim: true, rings: [] });
    }
  });

  it("at a moment of the history before today wears none", () => {
    for (const choice of BACKING_MARKS) for (const wrappersOff of [false, true]) {
      for (const id of ["both.ts", "tested.ts", "documented.ts"]) expect(sphereBacking(facts(id), { choice, wrappersOff, past: true })).toBe(NO_BACKING);
    }
  });

  it("gives the sphere's edge to the history's rim at today's step, and keeps its ring", () => {
    expect(sphereBacking(facts("both.ts"), today("edge"), true)).toEqual({ rim: false, rings: ["tests"] });
    expect(sphereBacking(facts("documented.ts"), today("edge"), true)).toEqual({ rim: false, rings: [] });
    expect(sphereBacking(facts("both.ts"), today("rings"), true)).toEqual({ rim: false, rings: ["tests", "docs"] });
  });
});

describe("a mark's weight on screen: a mark never outweighs what it marks", () => {
  it("is a line of 2 px on a sphere 12 px in radius or more, a sixth of the radius below, never under 1 px, none under the least radius", () => {
    expect(BACKING_LEAST_RADIUS).toBe(5);
    expect(backingLine(4.99)).toBe(0);
    expect(backingLine(0)).toBe(0);
    expect(backingLine(Number.NaN)).toBe(0);
    expect(backingLine(5)).toBe(1);
    expect(backingLine(6)).toBe(1);
    expect(backingLine(9)).toBe(1.5);
    expect(backingLine(12)).toBe(2);
    expect(backingLine(400)).toBe(2);
    expect(backingLine(Infinity)).toBe(2);
  });

  it("comes in linearly: no strength under 5 px, full from 6.5 px", () => {
    expect(BACKING_FULL_RADIUS).toBe(6.5);
    for (const radius of [Number.NaN, 0, 3, 4.99, 5]) expect(backingStrength(radius)).toBe(0);
    expect(backingStrength(5.75)).toBeCloseTo(.5, 9);
    for (const radius of [6.5, 7, 12, 400, Infinity]) expect(backingStrength(radius)).toBe(1);
    for (let radius = 5; radius < 6.5; radius += .05) expect(backingStrength(radius + .05)).toBeGreaterThan(backingStrength(radius));
  });

  it("keeps the rim to at most 31% of the disc wherever it stands at full strength, and the ring and glow close to the sphere", () => {
    for (let radius = BACKING_FULL_RADIUS; radius <= 60; radius += .05) {
      expect(backingStrength(radius)).toBe(1);
      const line = backingLine(radius), share = 1 - ((radius - line) / radius) ** 2;
      expect(share, `the rim's share of the disc at ${radius.toFixed(2)} px`).toBeLessThanOrEqual(.31);
      expect(line).toBeGreaterThanOrEqual(1);
    }
    // A lone ring with its glow reaches gap, line and glow past the silhouette: 1.5 + 1 + 2 lines.
    expect(backingGap(1) + 1 + BACKING_GLOW_LINES * 1).toBe(4.5);
    expect(backingGap(2) + 2 + BACKING_GLOW_LINES * 2).toBe(9);
  });
});

describe("the key", () => {
  it("names the marks the picture's spheres wear, in the shapes they wear them", () => {
    const of = (choice: BackingMarks, wrappersOff = false) => legendBacking(["both.ts", "tested.ts", "documented.ts", "plain.ts"].map(id => sphereBacking(facts(id), today(choice, wrappersOff))));
    expect(of("edge")).toEqual({ tested: true, documented: "rim" });
    expect(of("rings")).toEqual({ tested: true, documented: "ring" });
    expect(of("rings", true)).toEqual({ tested: false, documented: "rim" });
    expect(legendBacking([sphereBacking(facts("plain.ts"), today("edge"))])).toEqual({ tested: false, documented: null });
  });
});
