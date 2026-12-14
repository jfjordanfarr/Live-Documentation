import { describe, expect, it } from "vitest";

import { DEFAULT_LIVE_DOCUMENTATION_CONFIG } from "@live-documentation/engine/config/liveDocumentationConfig";
import type { CommitInfo, HistorySequence } from "@live-documentation/engine/live-docs/history/format";
import { seek, SequenceBuilder } from "@live-documentation/engine/live-docs/history/sequence";
import { edgeKey, type Shape } from "@live-documentation/engine/live-docs/history/shape";

import { changeCount, countWords, stepCounts, stepSummary } from "./step-summary";

const HEAD = {
  lens: { key: "k", generator: { version: "0.0.0", code: null, commit: null, modified: null }, configuration: DEFAULT_LIVE_DOCUMENTATION_CONFIG },
  source: { system: "git" as const, root: ".", branch: "main", head: "c3", shallow: false, knowledgeBegins: "c0", sampling: { rule: "every-commit" as const }, authors: true }
};

const commit = (index: number): CommitInfo => ({ id: `c${index}`.padEnd(8, "0"), parents: [], date: `2026-01-0${index + 1}T10:00:00Z`, author: "Ada", subject: `change ${index}` });

const shape = (files: Record<string, [string, number]>, edges: Array<[string, string, number]> = [], docLinks: Array<[string, string]> = []): Shape => ({
  files: new Map(Object.entries(files).map(([path, [archetype, symbols]]) => [path, { archetype, symbols, entry: false }])),
  edges: new Map(edges.map(([from, to, count]) => [edgeKey(from, to), count])),
  docLinks: new Set(docLinks.map(([from, doc]) => edgeKey(from, doc)))
});

/**
 * Step 1 renames `core` to `engine` whole and the main file grows; step 2 kills `lib/old.ts`, bears `lib/new.ts`, rewires
 * main to it and counts one wire higher; step 3 touches main's content alone.
 */
function sequence(): HistorySequence {
  const builder = new SequenceBuilder(HEAD, commit(0), shape({ "core/a.ts": ["implementation", 1], "core/b.ts": ["implementation", 2], "main.ts": ["implementation", 1], "lib/old.ts": ["implementation", 0] }, [["main.ts", "core/a.ts", 1], ["main.ts", "lib/old.ts", 1]]));
  builder.add(commit(1), shape({ "engine/a.ts": ["implementation", 1], "engine/b.ts": ["implementation", 2], "main.ts": ["implementation", 3], "lib/old.ts": ["implementation", 0] }, [["main.ts", "engine/a.ts", 1], ["main.ts", "lib/old.ts", 1]]), { renamed: [["core/a.ts", "engine/a.ts"], ["core/b.ts", "engine/b.ts"]], modified: ["main.ts"] });
  builder.add(commit(2), shape({ "engine/a.ts": ["implementation", 1], "engine/b.ts": ["implementation", 2], "main.ts": ["implementation", 3], "lib/new.ts": ["test", 0] }, [["main.ts", "engine/a.ts", 2], ["main.ts", "lib/new.ts", 1]]), { renamed: [], modified: [] });
  builder.add(commit(3), shape({ "engine/a.ts": ["implementation", 1], "engine/b.ts": ["implementation", 2], "main.ts": ["implementation", 3], "lib/new.ts": ["test", 0] }, [["main.ts", "engine/a.ts", 2], ["main.ts", "lib/new.ts", 1]]), { renamed: [], modified: ["main.ts"] });
  return builder.finish();
}

describe("stepSummary's documents", () => {
  it("names the documents a step linked and unlinked, a dead file's links with its shape before the step", () => {
    const builder = new SequenceBuilder(HEAD, commit(0), shape({ "main.ts": ["implementation", 1], "lib/old.ts": ["implementation", 0] }, [], [["lib/old.ts", "docs/old.md"]]));
    builder.add(commit(1), shape({ "main.ts": ["implementation", 1], "lib/old.ts": ["implementation", 0] }, [], [["main.ts", "docs/plan.md"], ["lib/old.ts", "docs/old.md"]]), { renamed: [], modified: ["main.ts"] });
    builder.add(commit(2), shape({ "main.ts": ["implementation", 1] }, [], [["main.ts", "docs/notes.md"]]), { renamed: [], modified: [] });
    const history = builder.finish();
    const has = (path: string): boolean => path === "main.ts";

    const linked = stepSummary(history, 1, seek(history, 1), has);
    expect(linked.docLinksAdded).toEqual([{ file: { at: 1, path: "main.ts", name: "main.ts", archetype: "implementation", symbols: 1, today: { kind: "today", path: "main.ts" } }, doc: "docs/plan.md" }]);
    expect(linked.docLinksRemoved).toEqual([]);
    // main.ts was modified in Git to add the doc link, so it appears in edited (not dropped!).
    expect(linked.edited.map((file) => file.path)).toEqual(["main.ts"]);
    expect(linked.affectedNeighbours).toEqual([]);
    expect(changeCount(linked)).toBe(2);

    const unlinked = stepSummary(history, 2, seek(history, 2), has);
    expect(unlinked.docLinksAdded.map((link) => [link.file.path, link.doc])).toEqual([["main.ts", "docs/notes.md"]]);
    expect(unlinked.docLinksRemoved).toEqual([
      { file: { at: 1, path: "lib/old.ts", name: "old.ts", archetype: "implementation", symbols: 0, today: { kind: "gone", since: expect.objectContaining({ subject: "change 2" }) } }, doc: "docs/old.md" },
      { file: expect.objectContaining({ path: "main.ts" }), doc: "docs/plan.md" }
    ]);
    // main.ts was not modified in Git in step 2, yet its doc links shifted -> affected neighbour!
    expect(unlinked.edited).toEqual([]);
    expect(unlinked.affectedNeighbours.map((file) => file.path)).toEqual(["main.ts"]);
    expect(changeCount(unlinked)).toBe(5);
  });
});

describe("stepSummary", () => {
  const today = new Set(["engine/a.ts", "engine/b.ts", "main.ts", "lib/new.ts"]);
  const has = (path: string): boolean => today.has(path);

  it("says what a rename step did: the files under their new names, pinnable today, the directory renamed whole, the growth", () => {
    const history = sequence();
    const summary = stepSummary(history, 1, seek(history, 1), has);
    expect(summary.base).toBe(false);
    expect(summary.commit.subject).toBe("change 1");
    expect([summary.files, summary.edges]).toEqual([4, 2]);
    expect(summary.renamed).toEqual([
      { from: "core/a.ts", file: { at: 1, path: "engine/a.ts", name: "a.ts", archetype: "implementation", symbols: 1, today: { kind: "today", path: "engine/a.ts" } } },
      { from: "core/b.ts", file: { at: 1, path: "engine/b.ts", name: "b.ts", archetype: "implementation", symbols: 2, today: { kind: "today", path: "engine/b.ts" } } }
    ]);
    expect(summary.directoriesRenamed).toEqual([{ from: "core", to: "engine" }]);
    expect(summary.resized).toEqual([{ file: expect.objectContaining({ path: "main.ts", symbols: 3 }), before: 1, after: 3 }]);
    // main.ts is already listed under Resized, so it is not duplicated in Edited.
    expect(summary.edited).toEqual([]);
    expect(summary.edgesAdded).toEqual([]);
    expect(changeCount(summary)).toBe(3);
  });

  it("says a dead file is gone since the step that killed it, with its shape before, and a born file where it stands today", () => {
    const history = sequence();
    const summary = stepSummary(history, 2, seek(history, 2), has);
    expect(summary.dead).toEqual([{ at: 1, path: "lib/old.ts", name: "old.ts", archetype: "implementation", symbols: 0, today: { kind: "gone", since: expect.objectContaining({ subject: "change 2" }) } }]);
    expect(summary.born).toEqual([{ at: 2, path: "lib/new.ts", name: "new.ts", archetype: "test", symbols: 0, today: { kind: "today", path: "lib/new.ts" } }]);
    expect(summary.edgesAdded).toEqual([{ from: "main.ts", to: "lib/new.ts", count: 1 }]);
    expect(summary.edgesRemoved).toEqual([{ from: "main.ts", to: "lib/old.ts", count: 0 }]);
    expect(summary.edgesChanged).toEqual([{ from: "main.ts", to: "engine/a.ts", count: 2, before: 1 }]);
  });

  it("reads a file of an earlier step under its name today, and says it is gone when today's bundle lacks it", () => {
    const history = sequence();
    const atBase = stepSummary(history, 0, seek(history, 0), has);
    expect(atBase.base).toBe(true);
    expect(atBase.born).toEqual([]);
    expect([atBase.files, atBase.edges]).toEqual([4, 2]);
    // A file of the base, followed to today: renamed with its directory, so pinnable under the new name.
    const touched = stepSummary(history, 3, seek(history, 3), (path) => path !== "main.ts");
    expect(touched.edited).toEqual([{ at: 3, path: "main.ts", name: "main.ts", archetype: "implementation", symbols: 3, today: { kind: "gone", since: null } }]);
    expect(changeCount(touched)).toBe(1);
  });
});

describe("stepCounts and countWords, the compact panel's one line", () => {
  const all = (): boolean => true;

  it("counts a file renamed and resized in the same step once, and says the directory renamed whole", () => {
    const builder = new SequenceBuilder(HEAD, commit(0), shape({ "core/a.ts": ["implementation", 1], "core/b.ts": ["implementation", 2], "main.ts": ["implementation", 1] }, [["main.ts", "core/a.ts", 1]]));
    builder.add(commit(1), shape({ "engine/a.ts": ["implementation", 3], "engine/b.ts": ["implementation", 2], "main.ts": ["implementation", 1] }, [["main.ts", "engine/a.ts", 1]]), { renamed: [["core/a.ts", "engine/a.ts"], ["core/b.ts", "engine/b.ts"]], modified: ["engine/a.ts"] });
    const history = builder.finish();
    const summary = stepSummary(history, 1, seek(history, 1), all);
    // The groups name a.ts twice, renamed and resized; the count names it once.
    expect(summary.renamed.map(rename => rename.file.path)).toEqual(["engine/a.ts", "engine/b.ts"]);
    expect(summary.resized.map(resized => resized.file.path)).toEqual(["engine/a.ts"]);
    expect(stepCounts(summary)).toEqual({ files: 2, affectedNeighbours: 0, wires: 0, documentLinks: 0, directoriesRenamed: 1 });
    expect(countWords(stepCounts(summary))).toBe("Changed: 2 files, 1 directory renamed whole");
  });

  it("counts the files created, deleted and edited, the wires added, removed and changed, affected neighbours, and says only the nonzero", () => {
    const history = sequence();
    const deathAndBirth = stepSummary(history, 2, seek(history, 2), all);
    // In step 2, modified was [] so engine/a.ts and main.ts are unchanged affected neighbours of the 3 wire changes.
    expect(stepCounts(deathAndBirth)).toEqual({ files: 2, affectedNeighbours: 2, wires: 3, documentLinks: 0, directoriesRenamed: 0 });
    expect(countWords(stepCounts(deathAndBirth))).toBe("Changed: 2 files, 3 wires · 2 neighbours affected");
    const touched = stepSummary(history, 3, seek(history, 3), all);
    expect(countWords(stepCounts(touched))).toBe("Changed: 1 file");
    // The base changed nothing, and nothing is said.
    const base = stepSummary(history, 0, seek(history, 0), all);
    expect(stepCounts(base)).toEqual({ files: 0, affectedNeighbours: 0, wires: 0, documentLinks: 0, directoriesRenamed: 0 });
    expect(countWords(stepCounts(base))).toBe("");
  });

  it("counts the document links linked and unlinked, a dead file's link with them", () => {
    const builder = new SequenceBuilder(HEAD, commit(0), shape({ "main.ts": ["implementation", 1], "lib/old.ts": ["implementation", 0] }, [], [["lib/old.ts", "docs/old.md"]]));
    builder.add(commit(1), shape({ "main.ts": ["implementation", 1] }, [], [["main.ts", "docs/notes.md"]]), { renamed: [], modified: [] });
    const history = builder.finish();
    const summary = stepSummary(history, 1, seek(history, 1), all);
    expect(stepCounts(summary)).toEqual({ files: 1, affectedNeighbours: 1, wires: 0, documentLinks: 2, directoriesRenamed: 0 });
    expect(countWords(stepCounts(summary))).toBe("Changed: 1 file, 2 document links · 1 neighbour affected");
  });

  it("writes large counts with their thousands separated and every noun in the singular for one", () => {
    expect(countWords({ files: 1234, affectedNeighbours: 0, wires: 1, documentLinks: 1, directoriesRenamed: 2 })).toBe("Changed: 1,234 files, 1 wire, 1 document link, 2 directories renamed whole");
    expect(countWords({ files: 1234, affectedNeighbours: 1, wires: 1, documentLinks: 1, directoriesRenamed: 2 })).toBe("Changed: 1,234 files, 1 wire, 1 document link, 2 directories renamed whole · 1 neighbour affected");
  });

  it("counts a file edited by 4 bytes with a new wire as 1 changed file and 1 affected neighbour, never 0 files", () => {
    const before: Shape = {
      files: new Map([
        ["a.ts", { archetype: "implementation", symbols: 1, entry: false, fileBytes: 100 }],
        ["b.ts", { archetype: "implementation", symbols: 1, entry: false, fileBytes: 200 }]
      ]),
      edges: new Map(),
      docLinks: new Set()
    };
    const after: Shape = {
      files: new Map([
        ["a.ts", { archetype: "implementation", symbols: 1, entry: false, fileBytes: 104 }],
        ["b.ts", { archetype: "implementation", symbols: 1, entry: false, fileBytes: 200 }]
      ]),
      edges: new Map([[edgeKey("a.ts", "b.ts"), 1]]),
      docLinks: new Set()
    };
    const builder = new SequenceBuilder(HEAD, commit(0), before);
    builder.add(commit(1), after, { renamed: [], modified: ["a.ts"] });
    const history = builder.finish();
    const summary = stepSummary(history, 1, seek(history, 1), all);
    expect(summary.edited.map((file) => file.path)).toEqual(["a.ts"]);
    expect(summary.affectedNeighbours.map((file) => file.path)).toEqual(["b.ts"]);
    expect(stepCounts(summary)).toEqual({ files: 1, affectedNeighbours: 1, wires: 1, documentLinks: 0, directoriesRenamed: 0 });
    expect(countWords(stepCounts(summary))).toBe("Changed: 1 file, 1 wire · 1 neighbour affected");
  });

  it("counts rekinded-only, entry-only, and bytes-only commits as 1 changed file, never empty", () => {
    const baseShape: Shape = {
      files: new Map([["a.ts", { archetype: "implementation", symbols: 1, entry: false, fileBytes: 100 }]]),
      edges: new Map(),
      docLinks: new Set()
    };
    const rekindedShape: Shape = {
      files: new Map([["a.ts", { archetype: "test", symbols: 1, entry: false, fileBytes: 100 }]]),
      edges: new Map(),
      docLinks: new Set()
    };
    const entryShape: Shape = {
      files: new Map([["a.ts", { archetype: "test", symbols: 1, entry: true, fileBytes: 100 }]]),
      edges: new Map(),
      docLinks: new Set()
    };
    const bytesOnlyShape: Shape = {
      files: new Map([["a.ts", { archetype: "test", symbols: 1, entry: true, fileBytes: 120 }]]),
      edges: new Map(),
      docLinks: new Set()
    };
    const builder = new SequenceBuilder(HEAD, commit(0), baseShape);
    builder.add(commit(1), rekindedShape, { renamed: [], modified: [] });
    builder.add(commit(2), entryShape, { renamed: [], modified: [] });
    builder.add(commit(3), bytesOnlyShape, { renamed: [], modified: [] });
    builder.add(commit(4), bytesOnlyShape, { renamed: [], modified: [] });
    const history = builder.finish();

    const rekinded = stepSummary(history, 1, seek(history, 1), all);
    expect(rekinded.rekinded).toEqual([{ file: expect.objectContaining({ path: "a.ts", archetype: "test" }), before: "implementation", after: "test" }]);
    expect(rekinded.edited).toEqual([]);
    expect(changeCount(rekinded)).toBe(1);
    expect(stepCounts(rekinded)).toEqual({ files: 1, affectedNeighbours: 0, wires: 0, documentLinks: 0, directoriesRenamed: 0 });
    expect(countWords(stepCounts(rekinded))).toBe("Changed: 1 file");

    const entryChanged = stepSummary(history, 2, seek(history, 2), all);
    expect(entryChanged.entries).toEqual([{ file: expect.objectContaining({ path: "a.ts" }), before: false, after: true }]);
    expect(entryChanged.edited).toEqual([]);
    expect(changeCount(entryChanged)).toBe(1);
    expect(stepCounts(entryChanged)).toEqual({ files: 1, affectedNeighbours: 0, wires: 0, documentLinks: 0, directoriesRenamed: 0 });
    expect(countWords(stepCounts(entryChanged))).toBe("Changed: 1 file");

    const bytesOnly = stepSummary(history, 3, seek(history, 3), all);
    expect(bytesOnly.edited.map((file) => file.path)).toEqual(["a.ts"]);
    expect(changeCount(bytesOnly)).toBe(1);
    expect(stepCounts(bytesOnly)).toEqual({ files: 1, affectedNeighbours: 0, wires: 0, documentLinks: 0, directoriesRenamed: 0 });
    expect(countWords(stepCounts(bytesOnly))).toBe("Changed: 1 file");

    // Step 4 changed nothing tracked -> genuinely empty.
    const unchanged = stepSummary(history, 4, seek(history, 4), all);
    expect(changeCount(unchanged)).toBe(0);
    expect(countWords(stepCounts(unchanged))).toBe("");
  });

  it("distinguishes deleting b.ts (untouched a.ts loses wire) from editing a.ts at the same byte length", () => {
    const baseShape: Shape = {
      files: new Map([
        ["a.ts", { archetype: "implementation", symbols: 1, entry: false, fileBytes: 100 }],
        ["b.ts", { archetype: "implementation", symbols: 1, entry: false, fileBytes: 100 }],
        ["c.ts", { archetype: "implementation", symbols: 1, entry: false, fileBytes: 100 }]
      ]),
      edges: new Map([[edgeKey("a.ts", "b.ts"), 1]]),
      docLinks: new Set()
    };
    const afterDelete: Shape = {
      files: new Map([
        ["a.ts", { archetype: "implementation", symbols: 1, entry: false, fileBytes: 100 }],
        ["c.ts", { archetype: "implementation", symbols: 1, entry: false, fileBytes: 100 }]
      ]),
      edges: new Map(),
      docLinks: new Set()
    };
    const afterSameByteEdit: Shape = {
      files: new Map([
        ["a.ts", { archetype: "implementation", symbols: 1, entry: false, fileBytes: 100 }],
        ["c.ts", { archetype: "implementation", symbols: 1, entry: false, fileBytes: 100 }]
      ]),
      edges: new Map([[edgeKey("a.ts", "c.ts"), 1]]),
      docLinks: new Set()
    };
    const builder = new SequenceBuilder(HEAD, commit(0), baseShape);
    builder.add(commit(1), afterDelete, { renamed: [], modified: [] });
    builder.add(commit(2), afterSameByteEdit, { renamed: [], modified: ["a.ts"] });
    const history = builder.finish();

    const deletedStep = stepSummary(history, 1, seek(history, 1), all);
    expect(deletedStep.dead.map((file) => file.path)).toEqual(["b.ts"]);
    expect(deletedStep.edited).toEqual([]);
    expect(deletedStep.affectedNeighbours.map((file) => file.path)).toEqual(["a.ts"]);
    expect(stepCounts(deletedStep)).toEqual({ files: 1, affectedNeighbours: 1, wires: 1, documentLinks: 0, directoriesRenamed: 0 });
    expect(countWords(stepCounts(deletedStep))).toBe("Changed: 1 file, 1 wire · 1 neighbour affected");

    const sameByteStep = stepSummary(history, 2, seek(history, 2), all);
    expect(sameByteStep.edited.map((file) => file.path)).toEqual(["a.ts"]);
    expect(sameByteStep.affectedNeighbours.map((file) => file.path)).toEqual(["c.ts"]);
    expect(stepCounts(sameByteStep)).toEqual({ files: 1, affectedNeighbours: 1, wires: 1, documentLinks: 0, directoriesRenamed: 0 });
    expect(countWords(stepCounts(sameByteStep))).toBe("Changed: 1 file, 1 wire · 1 neighbour affected");
  });
});
