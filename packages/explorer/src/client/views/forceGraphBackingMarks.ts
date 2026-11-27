/**
 * Which marks of its backing a sphere of the 3D Local Map wears (a trial, 2026-11-27): the 3D twins of a 2D card's two
 * marks, each standing where the card's mark stands. A documented card's own edge is in 3D the sphere's own edge, a rim
 * on its silhouette in `hasDocs.mark`; a test-backed card's ring outside the card is in 3D a ring outside the sphere,
 * turned to the viewer, in `hasTests.mark`. Under Backing Marks' Rings a sphere wears one ring for each kind of backing,
 * the tests' inside and the documentation's outside, and no rim. The owner asked for marks that are "the 3D version of
 * what happened to that node in 2D", drawn "even when the docs/tests node types are not selected to be rendered", so
 * that a person keeps their bearings across the switch of perspective.
 *
 * The facts are the 2D cards' facts, read from the same two maps (`buildTestCoverageMap`, `buildDocCoverageMap`): a test
 * file is never test-backed, and a document is never documented, as on a card. A mark is a fact and never a door: it
 * is drawn by its own batch, which takes no pointer, so a marked sphere answers a press as it would unmarked.
 *
 * Pure, so that a unit test can read each rule.
 */

import type { BackingMarks, DocCoverageMap, TestCoverageMap } from "../types";

/** A kind of backing: the tests that use a file, or the hand-authored documentation that cites it or that it cites. */
export type Backing = "tests" | "docs";

/** What a sphere wears for its backing: a rim on its silhouette in the documentation's colour, and its rings, innermost first. */
export interface SphereBacking {
  rim: boolean;
  rings: readonly Backing[];
}

/** No mark at all. */
export const NO_BACKING: SphereBacking = Object.freeze({ rim: false, rings: Object.freeze([]) });

/** What backs a file, by the 2D cards' rule: tests that use it unless it is a test, documentation unless it is a document. */
export function backingFacts(id: string, archetype: string | undefined, tests: TestCoverageMap, docs: DocCoverageMap): { tested: boolean; documented: boolean } {
  const kind = (archetype ?? "").toLowerCase();
  return {
    tested: kind !== "test" && (tests.get(id)?.length ?? 0) > 0,
    documented: kind !== "related-doc" && kind !== "document" && (docs.get(id)?.length ?? 0) > 0
  };
}

/** What the picture is showing, which decides whether a fact is drawn and in what shape. */
export interface BackingScene {
  /** Tuning's Backing Marks, the one lever for both maps. */
  choice: BackingMarks;
  /**
   * Group Wrappers Off, where a ring around a sphere already says "more is connected than the picture shows" (2026-11-02)
   * and a click on it shows them. A ring of backing beside it would be two meanings in one shape, the confusion the owner
   * remembers, so with wrappers Off no ring of backing is drawn and a documented sphere wears its rim under either choice:
   * an open question for the owner.
   */
  wrappersOff: boolean;
  /** A moment of the history before today: backing is today's fact, so none is drawn, as on the 2D cards at a moment. */
  past: boolean;
}

/**
 * The marks a sphere wears, given what backs it, the picture, and whether the history's change rim (in `history.changed`)
 * is drawn on it at today's step: that rim then wins the sphere's edge, and a ring may stay.
 */
export function sphereBacking(facts: { tested: boolean; documented: boolean }, scene: BackingScene, historyRim = false): SphereBacking {
  if (scene.past || (!facts.tested && !facts.documented)) return NO_BACKING;
  const rim = facts.documented && !historyRim;
  if (scene.wrappersOff) return rim ? { rim, rings: [] } : NO_BACKING;
  if (scene.choice === "rings") return { rim: false, rings: [...(facts.tested ? ["tests" as const] : []), ...(facts.documented ? ["docs" as const] : [])] };
  return { rim, rings: facts.tested ? ["tests"] : [] };
}

/*
 * How much a mark weighs on a sphere of a given size on screen (the root's second round of 2026-11-27, "a mark never
 * outweighs what it marks"). The first build held the line at 2 px from 8 px radius and at a quarter of the radius below,
 * so that on a sphere of 6 px the rim took 44% of the disc ("purple with a blue heart") and a ring with its glow reached
 * more than twice the sphere's radius; and it popped in at one size while zooming. Most spheres of a real picture are
 * 5 to 9 px in radius, so the small end is the common case.
 */

/** The on-screen radius, in CSS pixels, under which a sphere wears no mark: 5 px, a sphere 10 px across. */
export const BACKING_LEAST_RADIUS = 5;

/** The on-screen radius from which a sphere's marks stand at full strength; between the two they come in linearly. */
export const BACKING_FULL_RADIUS = 6.5;

/**
 * The width in CSS pixels of a mark's line on a sphere of this on-screen radius, or 0 where none is drawn: 2 px, as a 2D
 * card's marks are at reading size, on a sphere 12 px in radius or more; a sixth of the radius below that, never under
 * 1 px. A sixth keeps the rim under a third of the disc (1 - (5/6)^2, 31%) at every size where it stands at full
 * strength, so the kind's colour, the sphere's first fact, stays the larger part of it.
 */
export function backingLine(radiusPixels: number): number {
  if (!(radiusPixels >= BACKING_LEAST_RADIUS)) return 0;
  return Math.min(2, Math.max(1, radiusPixels / 6));
}

/**
 * How strongly a sphere of this on-screen radius wears its marks, 0 to 1: none under {@link BACKING_LEAST_RADIUS}, full
 * from {@link BACKING_FULL_RADIUS}, linearly between, so that the marks come in as the camera nears rather than pop in.
 * The rim, the rings and the change of perspective's tokens all take it.
 */
export function backingStrength(radiusPixels: number): number {
  if (!(radiusPixels > BACKING_LEAST_RADIUS)) return 0;
  return Math.min(1, (radiusPixels - BACKING_LEAST_RADIUS) / (BACKING_FULL_RADIUS - BACKING_LEAST_RADIUS));
}

/** The room between a sphere's silhouette and its first ring, and between two rings, in lines. */
export const BACKING_GAP_LINES = 1.5;

/** How far a ring's soft glow reaches past its outer line, in lines: 4 px at full size, 2 px on a small sphere. */
export const BACKING_GLOW_LINES = 2;

/** The room between a sphere's silhouette and its first ring, and between two rings, for a line of this width. */
export const backingGap = (line: number): number => BACKING_GAP_LINES * line;

/** What the key says of the picture's backing: whether a sphere wears the tests' ring, and how the documented are marked, if any is. */
export function legendBacking(marks: readonly SphereBacking[]): { tested: boolean; documented: "rim" | "ring" | null } {
  return {
    tested: marks.some(mark => mark.rings.includes("tests")),
    documented: marks.some(mark => mark.rings.includes("docs")) ? "ring" : marks.some(mark => mark.rim) ? "rim" : null
  };
}

/** A ring's code as its batch's shader reads it: the tests' ring alone 1, the documentation's alone 2, the two together 3. */
export function backingRingCode(rings: readonly Backing[]): number {
  return (rings.includes("tests") ? 1 : 0) + (rings.includes("docs") ? 2 : 0);
}
