/**
 * How a history question finds the file a person names at a commit: in any case, as today's questions do, with two
 * files that differ by case alone named back, after the Windows and command-line probe of 2026-11-19 found `--at` with
 * `--from` taking a name only as spelled.
 */
import { describe, expect, it, vi } from "vitest";

import { DEFAULT_LIVE_DOCUMENTATION_CONFIG, normalizeLiveDocumentationConfig } from "@live-documentation/engine/config/liveDocumentationConfig";
import type { CommitInfo } from "@live-documentation/engine/live-docs/history/format";
import { emptyFileRows, type Rows } from "@live-documentation/engine/live-docs/history/rows";
import { packInputOfSequence, SequenceBuilder, type Moment } from "@live-documentation/engine/live-docs/history/sequence";
import { edgeKey, type Shape } from "@live-documentation/engine/live-docs/history/shape";
import { memoryByteRangeSource, openHistoryPack, writeHistoryPack } from "@live-documentation/stored-form/history";

import { codePathOf, count, emitBetween, emitLandmarks, emitPackages, fileNamedAt, HistoryRefusal } from "./history";

/** A moment holding the files named; nothing else of a moment is read here. */
function momentOf(...codePaths: string[]): Moment {
  return { shape: { files: new Map(codePaths.map((codePath) => [codePath, {}])) }, rows: new Map() } as unknown as Moment;
}

describe("codePathOf", () => {
  const config = normalizeLiveDocumentationConfig({});

  it("normalizes backslashes and leading ./ prefixes without stripping mirror prefixes", () => {
    expect(codePathOf("src\\app\\view.ts", config)).toBe("src/app/view.ts");
    expect(codePathOf("./src/app/view.ts", config)).toBe("src/app/view.ts");
    expect(codePathOf(".live-documentation/source/src/app/view.ts.md", config)).toBe(".live-documentation/source/src/app/view.ts.md");
  });
});

describe("fileNamedAt", () => {
  it("is the file as spelled, else the one file that differs by case alone, else the name as given", () => {
    const moment = momentOf("src/app/View.ts", "src/app/main.ts");
    expect(fileNamedAt(moment, "src/app/View.ts")).toBe("src/app/View.ts");
    expect(fileNamedAt(moment, "SRC/APP/view.ts")).toBe("src/app/View.ts");
    expect(fileNamedAt(moment, "src/app/Nowhere.ts")).toBe("src/app/Nowhere.ts");
  });

  it("names back two files that differ by case alone, unless one is named as spelled", () => {
    const twins = momentOf("src/Readme.ts", "src/readme.ts");
    expect(fileNamedAt(twins, "src/readme.ts")).toBe("src/readme.ts");
    expect(() => fileNamedAt(twins, "src/README.ts")).toThrow(HistoryRefusal);
    expect(() => fileNamedAt(twins, "src/README.ts")).toThrow("src/README.ts names 2 files that differ only in case at that commit: src/Readme.ts, src/readme.ts; give one as it is spelled.");
  });
});

describe("count", () => {
  // `--between` printed "Renamed whole: 0 directorys" until 2026-11-22 (the parity probe of that day).
  it("takes the plural a noun is given, and adds an s to one given none", () => {
    expect(count(0, "directory", "directories")).toBe("0 directories");
    expect(count(1, "directory", "directories")).toBe("1 directory");
    expect(count(2, "file")).toBe("2 files");
  });
});

describe("emitBetween", () => {
  it("prints kind, entry, edit, wire-count, and affected-neighbour groups in parity with the step panel", async () => {
    const head = {
      lens: {
        key: "k",
        generator: { version: "0.0.0", code: null, commit: null, modified: null },
        configuration: DEFAULT_LIVE_DOCUMENTATION_CONFIG
      },
      source: {
        system: "git" as const,
        root: ".",
        branch: "main",
        head: "c1000000",
        shallow: false,
        knowledgeBegins: "c0000000",
        sampling: { rule: "every-commit" as const },
        authors: false
      }
    };
    const commit = (id: string): CommitInfo => ({ id, parents: [], date: "2026-01-01T00:00:00Z", subject: id });
    const shape0: Shape = {
      files: new Map([
        ["a.ts", { archetype: "implementation", symbols: 1, entry: false }],
        ["b.ts", { archetype: "implementation", symbols: 1, entry: false }],
        ["c.ts", { archetype: "implementation", symbols: 1, entry: false }],
        ["d.ts", { archetype: "implementation", symbols: 1, entry: false }],
        ["gone.ts", { archetype: "implementation", symbols: 1, entry: false }]
      ]),
      edges: new Map([
        [edgeKey("a.ts", "b.ts"), 1],
        [edgeKey("c.ts", "gone.ts"), 1]
      ]),
      docLinks: new Set()
    };
    const shape1: Shape = {
      files: new Map([
        ["a.ts", { archetype: "implementation", symbols: 1, entry: true }],
        ["b.ts", { archetype: "test", symbols: 1, entry: false }],
        ["c.ts", { archetype: "implementation", symbols: 1, entry: false }],
        ["d.ts", { archetype: "implementation", symbols: 1, entry: false }]
      ]),
      edges: new Map([[edgeKey("a.ts", "b.ts"), 3]]),
      docLinks: new Set()
    };
    const builder = new SequenceBuilder(head, commit("c0000000"), shape0);
    builder.add(commit("c1000000"), shape1, { renamed: [], modified: ["a.ts", "d.ts"] });
    const built = await writeHistoryPack(packInputOfSequence(builder.finish()));
    if (!built.ok) throw new Error(built.reason);
    const opened = await openHistoryPack(memoryByteRangeSource(built.value));
    if (!opened.ok) throw new Error(opened.reason);

    const lines: string[] = [];
    const spy = vi.spyOn(console, "log").mockImplementation((line: unknown) => {
      lines.push(String(line));
    });
    try {
      await emitBetween(opened.value, 0, 1, false);
    } finally {
      spy.mockRestore();
    }
    const output = lines.join("\n");
    expect(output).toContain("Kind changed: 1 file\n  b.ts  implementation -> test");
    expect(output).toContain("Entry changed: 1 file\n  a.ts  marked as entry");
    expect(output).toContain("Edited: 1 file\n  d.ts");
    expect(output).toContain("Wires changed: 1 wire\n  a.ts -> b.ts  1 -> 3");
    expect(output).toContain("Affected neighbours: 1 file\n  c.ts");
  });
});

describe("emitLandmarks", () => {
  /** Six files come one by one and on the last day their folder gets another name. */
  async function history() {
    const file = (fileBytes: number) => ({ archetype: "implementation" as const, symbols: 2, entry: false, fileBytes }), commit = (index: number): CommitInfo => ({ id: `c${index}000000`, parents: [], date: new Date(Date.UTC(2026, 0, 1 + index)).toISOString(), subject: `step ${index}` });
    const shapeOf = (sizes: Record<string, number>): Shape => ({ files: new Map(Object.entries(sizes).map(([path, bytes]) => [path, file(bytes)])), edges: new Map(), docLinks: new Set() });
    const head = { lens: { key: "k", generator: { version: "0.0.0", code: null, commit: null, modified: null }, configuration: DEFAULT_LIVE_DOCUMENTATION_CONFIG }, source: { system: "git" as const, root: ".", branch: "main", head: "c3000000", shallow: false, knowledgeBegins: "c0000000", sampling: { rule: "every-commit" as const }, authors: false } };
    const builder = new SequenceBuilder(head, commit(0), shapeOf({ "main.ts": 900 })), few = { "main.ts": 900, "old/a.ts": 800 }, many = { ...few, "old/b.ts": 700, "old/c.ts": 900, "old/d.ts": 800 };
    builder.add(commit(1), shapeOf(few), { renamed: [], modified: [] }); builder.add(commit(2), shapeOf(few), { renamed: [], modified: ["main.ts"] }); builder.add(commit(3), shapeOf(many), { renamed: [], modified: [] }); builder.add(commit(4), shapeOf(many), { renamed: [], modified: ["main.ts"] });
    const names = ["a", "b", "c", "d"].map((name): [string, string] => [`old/${name}.ts`, `new/${name}.ts`]); builder.add(commit(5), shapeOf({ "main.ts": 900, "new/a.ts": 800, "new/b.ts": 700, "new/c.ts": 900, "new/d.ts": 800 }), { renamed: names, modified: [] });
    const built = await writeHistoryPack(packInputOfSequence(builder.finish())); if (!built.ok) throw new Error(built.reason); const opened = await openHistoryPack(memoryByteRangeSource(built.value)); if (!opened.ok) throw new Error(opened.reason); return opened.value;
  }
  async function said(under: string | undefined): Promise<{ landmarks: { step: number; created: number; renamed: number }[] }> {
    const lines: string[] = [], spy = vi.spyOn(console, "log").mockImplementation((line: unknown) => { lines.push(String(line)); });
    try { await emitLandmarks(await history(), under, true); } finally { spy.mockRestore(); } return JSON.parse(lines.join("\n")) as { landmarks: { step: number; created: number; renamed: number }[] };
  }

  it("names the first step and the largest, no two side by side", async () => {
    expect((await said(undefined)).landmarks.map(({ step }) => step)).toEqual([0, 1, 3, 5]);
  });

  it("follows a folder to where it was before it was moved whole", async () => {
    expect((await said("new")).landmarks.map(({ step, created, renamed }) => [step, created, renamed])).toEqual([[1, 1, 0], [3, 3, 0], [5, 0, 4]]);
    await expect(said("nowhere")).rejects.toThrow("Nothing in this history lay under nowhere.");
  });
});

describe("emitPackages", () => {
  /** A folder with a manifest that asks for more, for less and for something newer, and is moved whole at last. */
  async function said(under: string | undefined): Promise<{ changes: { step: number; all: number; came: { name: string; version: string }[]; left: string[]; other: { name: string; from: string; to: string }[] }[] }> {
    const commit = (index: number): CommitInfo => ({ id: `c${index}000000`, parents: [], date: new Date(Date.UTC(2026, 0, 1 + index)).toISOString(), subject: `step ${index}` });
    const row = (labels: readonly string[], kind?: string) => ({ ...emptyFileRows(), symbols: kind ? [{ name: "app", slug: "app", kind, flags: [], references: [] }] : [], dependencies: labels.map((label) => ({ label, kind: "import" as const })) });
    const at = (folder: string, asks: readonly string[]): { shape: Shape; rows: Rows } => { const rows: Rows = new Map([[`${folder}/package.json`, row(asks, "package")], [`${folder}/a.ts`, row(["web/part"])], ["package.json", row(["tool@1"], "package")]]); return { rows, shape: { files: new Map([...rows].map(([file, { symbols }]) => [file, { archetype: "implementation", symbols: symbols.length, entry: false, fileBytes: 100 }])), edges: new Map(), docLinks: new Set() } }; };
    const head = { lens: { key: "k", generator: { version: "0.0.0", code: null, commit: null, modified: null }, configuration: DEFAULT_LIVE_DOCUMENTATION_CONFIG }, source: { system: "git" as const, root: ".", branch: "main", head: "c3000000", shallow: false, knowledgeBegins: "c0000000", sampling: { rule: "every-commit" as const }, authors: false } };
    const first = at("old", ["web@^1", "@x/kit@2"]), builder = new SequenceBuilder(head, commit(0), first.shape, first.rows), days = [at("old", ["web@^1", "@x/kit@2"]), at("old", ["web@^2", "more"]), at("new", ["web@^2", "more"])];
    days.forEach(({ shape, rows }, i) => builder.add(commit(i + 1), shape, { renamed: i === 2 ? [["old/a.ts", "new/a.ts"], ["old/package.json", "new/package.json"]] : [], modified: [] }, rows));
    const built = await writeHistoryPack(packInputOfSequence(builder.finish())); if (!built.ok) throw new Error(built.reason); const opened = await openHistoryPack(memoryByteRangeSource(built.value)); if (!opened.ok) throw new Error(opened.reason);
    const lines: string[] = [], spy = vi.spyOn(console, "log").mockImplementation((line: unknown) => { lines.push(String(line)); });
    try { await emitPackages(opened.value, under, true); } finally { spy.mockRestore(); } return JSON.parse(lines.join("\n")) as Awaited<ReturnType<typeof said>>;
  }

  it("tells what came, what left and what is asked for at another version, on the steps on which that changed", async () => {
    expect((await said("new")).changes.map(({ step, all, came, left, other }) => ({ step, all, came, left, other }))).toEqual([
      { step: 0, all: 2, came: [{ name: "@x/kit", version: "2" }, { name: "web", version: "^1" }], left: [], other: [] },
      { step: 2, all: 2, came: [{ name: "more", version: "" }], left: ["@x/kit"], other: [{ name: "web", from: "^1", to: "^2" }] }
    ]);
    expect((await said(undefined)).changes.map(({ step, all }) => [step, all])).toEqual([[0, 3], [2, 3]]);
  });

  it("says so where nothing was asked for", async () => { await expect(said("elsewhere")).rejects.toThrow("No manifest in this history asked for a package under elsewhere."); });
});
