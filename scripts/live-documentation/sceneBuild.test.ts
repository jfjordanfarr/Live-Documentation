/** The scene's days: a building has its own past, also from before its folder got the path it has now. */
import { describe, expect, it } from "vitest";

import { DEFAULT_LIVE_DOCUMENTATION_CONFIG } from "@live-documentation/engine/config/liveDocumentationConfig";
import type { CommitInfo } from "@live-documentation/engine/live-docs/history/format";
import { graphOfShape } from "@live-documentation/engine/live-docs/history/queries";
import { packInputOfSequence, SequenceBuilder } from "@live-documentation/engine/live-docs/history/sequence";
import { edgeKey, type Shape } from "@live-documentation/engine/live-docs/history/shape";
import { writeHistoryPack } from "@live-documentation/stored-form/history";

import { buildScene } from "./sceneBuild";

const BOARD = "# Board\n\n## Metadata\n- Layer: 3\n\n## Authored\n### Purpose\nA sample.\n\n### Notes\nNone.\n\n## Declared\n\n### Things\n\n#### `glob`\n- Kind: library\n- From: `crates/glob`\n\n#### `rest`\n- Kind: tools\n- From: `.`\n\n### Connections\n_No connections declared_\n";
const day = (index: number): CommitInfo => ({ id: `c${index}`, parents: index ? [`c${index - 1}`] : [], date: new Date(Date.UTC(2026, 0, 1 + index)).toISOString(), author: "Ada", subject: `change ${index}` });
const shapeOf = (sizes: Record<string, number>, edges: [string, string][] = []): Shape => ({ files: new Map(Object.entries(sizes).map(([path, fileBytes]) => [path, { archetype: "implementation", symbols: 1, entry: false, fileBytes }])), edges: new Map(edges.map(([a, b]) => [edgeKey(a, b), 1])), docLinks: new Set() });

describe("buildScene", () => {
  it("follows a folder that was moved whole, and keeps what its files were called until then", async () => {
    const first = shapeOf({ "glob/lib.rs": 500, "glob/old.rs": 300, "glob/walk.rs": 400, "main.rs": 200 }, [["glob/lib.rs", "glob/walk.rs"], ["main.rs", "glob/lib.rs"]]);
    const second = shapeOf({ "glob/lib.rs": 900, "glob/walk.rs": 400, "main.rs": 200 }, [["glob/lib.rs", "glob/walk.rs"], ["main.rs", "glob/lib.rs"]]);
    const third = shapeOf({ "crates/glob/lib.rs": 900, "crates/glob/walk.rs": 400, "main.rs": 200 }, [["crates/glob/lib.rs", "crates/glob/walk.rs"], ["main.rs", "crates/glob/lib.rs"]]);
    const builder = new SequenceBuilder({ lens: { key: "0123456789abcdef", generator: { version: "0.0.0", code: null, commit: null, modified: null }, configuration: DEFAULT_LIVE_DOCUMENTATION_CONFIG }, source: { system: "git", root: ".", branch: "main", head: "c2", shallow: false, knowledgeBegins: "c0", sampling: { rule: "every-commit" }, authors: true } }, day(0), first);
    builder.add(day(1), second, { renamed: [], modified: ["glob/lib.rs"] }); builder.add(day(2), third, { renamed: [["glob/lib.rs", "crates/glob/lib.rs"], ["glob/walk.rs", "crates/glob/walk.rs"]], modified: [] });
    const packed = await writeHistoryPack(packInputOfSequence(builder.finish())); if (!packed.ok) throw new Error(packed.reason);
    const data = await buildScene({ graph: graphOfShape(third), board: { text: BOARD, path: "board.md" }, history: packed.value }), paths = data.paths!, name = (places: number[]): string[] => places.map(i => paths[i]);
    expect(paths).toEqual(["crates/glob/lib.rs", "crates/glob/old.rs", "crates/glob/walk.rs", "main.rs"]);
    const [begun, grown, moved] = data.days!;
    expect(name(begun.came)).toEqual(paths); expect(name(grown.left)).toEqual(["crates/glob/old.rs"]); expect(name(grown.changed)).toEqual(["crates/glob/lib.rs"]);
    // Nothing came and nothing left on the day the folder was moved: its two files are the same files under another name.
    expect([name(moved.came), name(moved.left), name(moved.changed), moved.moved]).toEqual([[], [], ["crates/glob/lib.rs", "crates/glob/walk.rs"], 2]);
    expect(data.was!.map(([i, before, path]) => [paths[i], before, path])).toEqual([["crates/glob/old.rs", 1, "glob/old.rs"], ["crates/glob/lib.rs", 2, "glob/lib.rs"], ["crates/glob/walk.rs", 2, "glob/walk.rs"]]);
    // The library stands on the first day already.
    expect(data.systems.find(system => system.name === "glob")!.days!.map(({ room }) => room > 0.01)).toEqual([true, true, true]);
  });
  it("gives a file that is newer than the history its place on the last day, and lets one go that is no more", async () => {
    const first = shapeOf({ "glob/lib.rs": 500, "main.rs": 200 }, [["main.rs", "glob/lib.rs"]]), second = shapeOf({ "glob/lib.rs": 500, "glob/old.rs": 300, "main.rs": 200 }, [["main.rs", "glob/lib.rs"], ["main.rs", "glob/old.rs"]]);
    const scanned = shapeOf({ "glob/lib.rs": 500, "glob/new.rs": 100, "main.rs": 200 }, [["main.rs", "glob/lib.rs"], ["main.rs", "glob/new.rs"]]);
    const builder = new SequenceBuilder({ lens: { key: "0123456789abcdef", generator: { version: "0.0.0", code: null, commit: null, modified: null }, configuration: DEFAULT_LIVE_DOCUMENTATION_CONFIG }, source: { system: "git", root: ".", branch: "main", head: "c1", shallow: false, knowledgeBegins: "c0", sampling: { rule: "every-commit" }, authors: true } }, day(0), first); builder.add(day(1), second, { renamed: [], modified: [] });
    const packed = await writeHistoryPack(packInputOfSequence(builder.finish())); if (!packed.ok) throw new Error(packed.reason);
    // The new file is a manifest that asks for a package, which hangs under its building on that day.
    type File = (typeof graph.files)[string]; const graph = graphOfShape(scanned), made = graph.files["glob/new.rs"]; made.symbols = [{ name: "glob", kind: "package" } as File["symbols"][number]]; made.edges.push({ label: "memchr@2", kind: "import" } as File["edges"][number]);
    const data = await buildScene({ graph, board: { text: BOARD, path: "board.md" }, history: packed.value }), paths = data.paths!, name = (places: number[]): string[] => places.map(i => paths[i]), last = data.days!.at(-1)!;
    // The one that came and went between the last day and the scan was never there as far as the days can tell.
    expect(name(last.came)).toEqual(["glob/new.rs"]); expect(name(last.left)).toEqual([]);
    expect(Object.fromEntries(last.uses.map(([at, ...to]) => [paths[at], name(to)]))).toEqual({ "main.rs": ["glob/lib.rs", "glob/new.rs"], "glob/new.rs": [] });
    expect(data.files.map(([path]) => path)).toContain("glob/new.rs");
    expect(data.packages).toEqual(["memchr"]);
  });
});
