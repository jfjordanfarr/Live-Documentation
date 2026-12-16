import { describe, expect, it } from "vitest";

import { DEFAULT_LIVE_DOCUMENTATION_CONFIG } from "@live-documentation/engine/config/liveDocumentationConfig";
import type { CommitInfo } from "@live-documentation/engine/live-docs/history/format";
import { SequenceBuilder } from "@live-documentation/engine/live-docs/history/sequence";
import type { Shape } from "@live-documentation/engine/live-docs/history/shape";

import { historicalFiles, historicalNodeAt } from "./history-control";

const commit = (n: number): CommitInfo => ({ id: `c${n}`, parents: [], date: `2026-01-0${n + 1}T10:00:00Z`, subject: `change ${n}` });
const shape = (files: Record<string, number>): Shape => ({
  files: new Map(Object.entries(files).map(([path, symbols]) => [path, { archetype: "implementation", symbols, entry: false }])),
  edges: new Map(),
  docLinks: new Set()
});

describe("plain-path historical indexing in history-control", () => {
  const builder = new SequenceBuilder({
    lens: { key: "k", generator: { version: "0", code: null, commit: null, modified: null }, configuration: DEFAULT_LIVE_DOCUMENTATION_CONFIG },
    source: { system: "git", root: ".", branch: "main", head: "c3", shallow: false, knowledgeBegins: "c0", sampling: { rule: "every-commit" }, authors: false }
  }, commit(0), shape({ "lib/legacy.ts": 2, "src/old.ts": 1 }));
  builder.add(commit(1), shape({ "lib/legacy.ts": 2, "src/new.ts": 1, "tmp/ephemeral.ts": 4 }), { renamed: [["src/old.ts", "src/new.ts"]], modified: [] });
  builder.add(commit(2), shape({ "src/new.ts": 1 }), { renamed: [], modified: [] });
  builder.add(commit(3), shape({ "src/new.ts": 1 }), { renamed: [], modified: [] });
  const sequence = builder.finish();

  it("records the latest living step for every plain file path across renames and deletions without any prefix", () => {
    const files = historicalFiles(sequence);
    expect(files.get("lib/legacy.ts")).toBe(1);
    expect(files.get("src/old.ts")).toBe(0);
    expect(files.get("tmp/ephemeral.ts")).toBe(1);
    expect(files.get("src/new.ts")).toBe(3);
    expect(files.has("never/existed.ts")).toBe(false);
  });

  it("recovers a past-only file's node payload under its plain path", () => {
    const node = historicalNodeAt(sequence, "lib/legacy.ts", 1);
    expect(node).toMatchObject({ id: "lib/legacy.ts", name: "legacy.ts", codeRelativePath: "lib/legacy.ts", symbolCount: 2 });
    expect(historicalNodeAt(sequence, "lib/legacy.ts", 2)).toBeUndefined();
    expect(historicalNodeAt(sequence, "never/existed.ts", 0)).toBeUndefined();
  });
});
