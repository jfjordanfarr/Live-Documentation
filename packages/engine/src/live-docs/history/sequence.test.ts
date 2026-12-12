import { describe, expect, it } from "vitest";

import {
  memoryByteRangeSource,
  openHistoryPack,
  writeHistoryPack
} from "@live-documentation/stored-form/history";

import { DEFAULT_LIVE_DOCUMENTATION_CONFIG } from "../../config/liveDocumentationConfig";
import { HISTORY_VERSION, KEYFRAME_INTERVAL, type CommitInfo, type HistoryLens, type HistorySource } from "./format";
import { rowsDifferences, type Rows } from "./rows";
import {
  changeAt,
  commitAt,
  headOf,
  momentAt,
  packInputOfSequence,
  rowsChangeAt,
  seek,
  SequenceBuilder,
  timelineOfReader
} from "./sequence";
import { edgeKey, shapeDifferences, type Shape } from "./shape";
import { windowOf } from "./window";

const LENS: HistoryLens = { key: "0123456789abcdef", generator: { version: "0.0.0", code: null, commit: null, modified: null }, configuration: DEFAULT_LIVE_DOCUMENTATION_CONFIG };
const SOURCE: HistorySource = { system: "git", root: ".", branch: "main", head: "c9", shallow: false, knowledgeBegins: "c0", sampling: { rule: "every-commit" }, authors: true };

function commit(index: number): CommitInfo {
  return { id: `c${index}`, parents: index === 0 ? [] : [`c${index - 1}`], date: new Date(Date.UTC(2026, 0, 1 + index)).toISOString(), author: "Ada", subject: `change ${index}` };
}

/**
 * The shape after change `index` of a history in which file i is born at change i and grows by one symbol each
 * change, and every file but the first links to the notes at even changes and to its own document from its birth.
 */
function growingShape(index: number): Shape {
  const shape: Shape = { files: new Map(), edges: new Map(), docLinks: new Set() };
  for (let file = 0; file <= index; file += 1) {
    shape.files.set(`src/f${file}.ts`, {
      archetype: file % 2 === 0 ? "implementation" : "test",
      symbols: index - file,
      entry: file === 0,
      fileBytes: 500 + (index - file) * 250
    });
    if (file > 0) {
      shape.edges.set(edgeKey(`src/f${file}.ts`, "src/f0.ts"), 1 + (index % 3));
      shape.docLinks.add(edgeKey(`src/f${file}.ts`, `docs/f${file}.md`));
      if (index % 2 === 0) shape.docLinks.add(edgeKey(`src/f${file}.ts`, "docs/notes.md"));
    }
  }
  return shape;
}

function build(changes: number): ReturnType<SequenceBuilder["finish"]> {
  const builder = new SequenceBuilder({ lens: LENS, source: SOURCE }, commit(0), growingShape(0));
  for (let index = 1; index <= changes; index += 1) {
    builder.add(commit(index), growingShape(index), { renamed: [], modified: [] });
  }
  return builder.finish();
}

describe("the sequence", () => {
  it("replays to every shape it was built from, by seek", () => {
    const sequence = build(20);
    for (let step = 0; step <= 20; step += 1) {
      expect(shapeDifferences(growingShape(step), seek(sequence, step)), `step ${step}`).toEqual([]);
      expect(commitAt(sequence, step).id).toBe(`c${step}`);
    }
  });

  it("seeks cleanly across multiple chunk boundaries both in memory and through history.fpk", async () => {
    const total = KEYFRAME_INTERVAL * 2 + 3;
    const sequence = build(total);
    for (const step of [0, KEYFRAME_INTERVAL - 1, KEYFRAME_INTERVAL, KEYFRAME_INTERVAL + 1, KEYFRAME_INTERVAL * 2 - 1, KEYFRAME_INTERVAL * 2, total]) {
      expect(shapeDifferences(growingShape(step), seek(sequence, step)), `memory step ${step}`).toEqual([]);
    }
    const packed = await writeHistoryPack(packInputOfSequence(sequence));
    expect(packed.ok).toBe(true);
    if (!packed.ok) return;
    const opened = await openHistoryPack(memoryByteRangeSource(packed.value));
    expect(opened.ok).toBe(true);
    if (!opened.ok) return;
    expect(opened.value.index.shapeChunks).toHaveLength(3);
    await opened.value.ensureAllShapeChunks();
    const timeline = timelineOfReader(opened.value);
    for (const step of [0, KEYFRAME_INTERVAL - 1, KEYFRAME_INTERVAL, KEYFRAME_INTERVAL + 1, KEYFRAME_INTERVAL * 2 - 1, KEYFRAME_INTERVAL * 2, total]) {
      expect(shapeDifferences(growingShape(step), seek(timeline, step)), `pack step ${step}`).toEqual([]);
    }
  });

  it("holds to the shapes where the version control's word contradicts them", () => {
    const builder = new SequenceBuilder({ lens: LENS, source: SOURCE }, commit(0), growingShape(1));
    const change = builder.add(commit(1), growingShape(2), { renamed: [["src/f1.ts", "src/f2.ts"]], modified: [] });
    expect(change.renamed).toEqual([]);
    expect(change.born.map(([path]) => path)).toEqual(["src/f2.ts"]);
    expect(shapeDifferences(growingShape(2), seek(builder.finish(), 1))).toEqual([]);
  });

  it("says what it holds in its head", () => {
    const sequence = build(4);
    expect(headOf(sequence)).toMatchObject({ version: HISTORY_VERSION, commits: 5, first: { id: "c0" }, last: { id: "c4" }, lens: LENS, source: SOURCE });
    expect(changeAt(sequence, 0).born).toEqual([]);
    expect(() => seek(sequence, 5)).toThrow(RangeError);
  });

  it("returns stable change objects for a step, one sequence apart from another", () => {
    const sequence = build(3);
    const again = build(3);
    expect(changeAt(sequence, 2)).toBe(changeAt(sequence, 2));
    expect(changeAt(sequence, 2)).not.toBe(changeAt(again, 2));
    expect(changeAt(sequence, 2)).toEqual(changeAt(again, 2));
    expect(rowsChangeAt(sequence, 2)).toBe(rowsChangeAt(sequence, 2));
  });
});

function smallShape(index: number): Shape {
  const shape = growingShape(index);
  const kept = (path: string): boolean => Number(/f(\d+)/u.exec(path)![1]) < 20;
  return {
    files: new Map([...shape.files].filter(([path]) => kept(path)).map(([path, file]) => [path, { ...file, symbols: Math.min(file.symbols, 5 + (index % 2)) }])),
    edges: new Map([...shape.edges].filter(([key]) => kept(key.split("\u0000")[0]))),
    docLinks: new Set([...shape.docLinks].filter((key) => kept(key.split("\u0000")[0])))
  };
}

function growingRows(index: number): Rows {
  const shape = smallShape(index);
  const rows: Rows = new Map();
  for (const [path, file] of shape.files) {
    const born = Number(/f(\d+)/u.exec(path)![1]);
    rows.set(path, {
      entries: file.entry ? [{ reason: "declared" }] : [],
      symbols: Array.from({ length: file.symbols }, (_, age) => ({ name: `s${age}`, slug: `s${age}`, kind: "function", flags: [], references: [], ...(age === 0 ? { text: index } : {}) })).reverse(),
      dependencies: [],
      reExports: [],
      citedBy: [],
      authored: born === 0 && index < 3 ? "unread" : born
    });
    if (index % 5 === 4) rows.get(path)!.symbols.reverse();
  }
  for (const [key, count] of shape.edges) {
    const [from, to] = key.split("\u0000");
    rows.get(from)!.dependencies.push(...Array.from({ length: count }, () => ({ label: to, kind: "import" as const, to })));
  }
  return rows;
}

describe("the sequence's rows", () => {
  function buildWithRows(changes: number): ReturnType<SequenceBuilder["finish"]> {
    const builder = new SequenceBuilder({ lens: LENS, source: SOURCE }, commit(0), smallShape(0), growingRows(0));
    for (let index = 1; index <= changes; index += 1) {
      builder.add(commit(index), smallShape(index), { renamed: [], modified: [] }, growingRows(index));
    }
    return builder.finish();
  }

  it("replays to every step's rows across chunk boundaries and round-trips through history.fpk", async () => {
    const sequence = buildWithRows(KEYFRAME_INTERVAL + 4);
    for (const step of [0, 1, 2, 3, 4, 5, KEYFRAME_INTERVAL - 1, KEYFRAME_INTERVAL, KEYFRAME_INTERVAL + 4]) {
      const moment = momentAt(sequence, step);
      expect(rowsDifferences(growingRows(step), moment.rows), `step ${step}`).toEqual([]);
      expect(shapeDifferences(smallShape(step), moment.shape), `step ${step}`).toEqual([]);
    }
    expect(rowsChangeAt(sequence, 3).authored).toEqual([["src/f0.ts", 0], ["src/f3.ts", 3]]);
    const packed = await writeHistoryPack(packInputOfSequence(sequence));
    expect(packed.ok).toBe(true);
    if (!packed.ok) return;
    const opened = await openHistoryPack(memoryByteRangeSource(packed.value));
    expect(opened.ok).toBe(true);
    if (!opened.ok) return;
    for (const step of [0, 3, KEYFRAME_INTERVAL, KEYFRAME_INTERVAL + 4]) {
      expect(rowsDifferences(growingRows(step), await opened.value.rowsAt(step)), `pack rows ${step}`).toEqual([]);
    }
  });

  it("refuses rows that disagree with the shape they come with", () => {
    const rows = growingRows(1);
    rows.get("src/f1.ts")!.dependencies.push({ label: "x", kind: "import", to: "src/f0.ts" });
    expect(() => new SequenceBuilder({ lens: LENS, source: SOURCE }, commit(0), smallShape(1), rows)).toThrow("disagree with its shape");
    const builder = new SequenceBuilder({ lens: LENS, source: SOURCE }, commit(0), smallShape(0), growingRows(0));
    expect(() => builder.add(commit(1), smallShape(1), { renamed: [], modified: [] }, rows)).toThrow("does not give its moment");
    expect(() => builder.add(commit(1), smallShape(1), { renamed: [], modified: [] })).toThrow("gives no rows");
  });

  it("continues from an existing sequence or tail moment to reproduce identical moments", () => {
    const end = KEYFRAME_INTERVAL + 5;
    const whole = buildWithRows(end);
    for (const stop of [3, KEYFRAME_INTERVAL - 1, KEYFRAME_INTERVAL, KEYFRAME_INTERVAL + 2]) {
      const written = buildWithRows(stop);
      const builder = SequenceBuilder.continuing({ lens: LENS, source: SOURCE }, written, smallShape(stop), growingRows(stop));
      for (let index = stop + 1; index <= end; index += 1) {
        builder.add(commit(index), smallShape(index), { renamed: [], modified: [] }, growingRows(index));
      }
      const continued = builder.finish();
      expect(continued.steps).toHaveLength(whole.steps.length);
      expect(shapeDifferences(smallShape(end), momentAt(continued, end).shape), `stopped at ${stop}`).toEqual([]);
      expect(rowsDifferences(growingRows(end), momentAt(continued, end).rows), `stopped at ${stop}`).toEqual([]);
    }
  }, 30_000);

  it("refuses to go on from a sequence whose last moment is not the one it is given", () => {
    const written = buildWithRows(6);
    expect(() => SequenceBuilder.continuing({ lens: LENS, source: SOURCE }, written, smallShape(5), growingRows(5))).toThrow("replaying the written sequence to c6 does not give its moment");
  });

  it("carries the rows through a window re-based on its first change", () => {
    const sequence = buildWithRows(12);
    const window = windowOf(sequence, { rule: "last", count: 4 });
    for (let step = 0; step < 4; step += 1) {
      expect(rowsDifferences(growingRows(9 + step), momentAt(window, step).rows), `step ${step}`).toEqual([]);
    }
  });
});
