/**
 * The C and C++ adapter's include rule, held to the compiler: over the
 * include-directories fixture, whose quoted includes a compiler resolves
 * through `-I include -I src -I .`, every include the generated docs resolve
 * must be the file scip-clang resolved, and nothing else. The compiler's
 * resolutions are the edges of `expected/compiler-edges.json` that carry the
 * included file's own symbol; `npm run oracle:index` writes them. The rule was
 * chosen by measurement on 2026-10-16 (the probe record under
 * `AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-16/Probes/include-rules`); this test keeps it.
 */
import * as fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { normalizeLiveDocumentationConfig } from "@live-documentation/engine/config/liveDocumentationConfig";
import type { LiveDocGraph } from "@live-documentation/engine/live-docs/graph";
import { readLiveDocGraph } from "@live-documentation/engine/live-docs/graphFiles";
import { generateLiveDocs } from "@live-documentation/generator/generator";

const FIXTURE = path.resolve(__dirname, "../fixtures/include-dirs");

interface CompilerEdges {
  documents: string[];
  edges: Array<{ from: string; to: string; symbols: string[] }>;
}

/** A path in the expectation file is relative to the file's own directory, `expected/`. */
const fromExpected = (relative: string): string => path.posix.normalize(path.posix.join("expected", relative));

const config = normalizeLiveDocumentationConfig({ exclude: ["expected/**"] });

let workspace: string;
let graph: LiveDocGraph;
let compiler: CompilerEdges;

beforeAll(async () => {
  workspace = fs.mkdtempSync(path.join(os.tmpdir(), "include-dirs-"));
  fs.cpSync(FIXTURE, workspace, { recursive: true });
  await generateLiveDocs({ workspaceRoot: workspace, config, logger: { info: () => undefined, warn: () => undefined, error: (message) => { throw new Error(message); } } });
  graph = await readLiveDocGraph({ workspaceRoot: workspace, config });
  compiler = JSON.parse(fs.readFileSync(path.join(FIXTURE, "expected", "compiler-edges.json"), "utf8")) as CompilerEdges;
});

afterAll(() => {
  fs.rmSync(workspace, { recursive: true, force: true });
});

/** The headers each source file leads to: those the compiler says it includes, every one the compiler says it uses (an included header's own includes bring names too), and those the docs say. The files behind headers are the linker's to find, not the include rule's. */
function headersOf(): Map<string, { included: string[]; used: Set<string>; documented: string[] }> {
  const headers = new Map<string, { included: string[]; used: Set<string>; documented: string[] }>();
  for (const edge of compiler.edges) {
    const from = fromExpected(edge.from), to = fromExpected(edge.to);
    const of = headers.get(from) ?? headers.set(from, { included: [], used: new Set(), documented: [...new Set(graph.files[from].edges.flatMap((each) => (each.to !== undefined && each.to !== from && /\.h(?:pp)?$/u.test(each.to) ? [each.to] : [])))] }).get(from)!;
    of.used.add(to); if (edge.symbols.some((symbol) => symbol.startsWith("`<file>/"))) of.included.push(to);
  }
  return headers;
}

describe("the include rule against the compiler", () => {
  it("documents every file the compiler compiled, and the decoys nothing includes", () => {
    const documents = compiler.documents.map(fromExpected).sort();
    for (const document of documents) expect(graph.files[document], document).toBeDefined();
    for (const decoy of ["extra/core/engine.hpp", "tests/core/engine.hpp", "vendor/other/util.hpp"]) {
      expect(graph.files[decoy], decoy).toBeDefined();
      expect(graph.files[decoy].inbound, `${decoy} is included by nothing`).toEqual([]);
    }
  });

  it("resolves every quoted include to the file the compiler resolved, and no other", () => {
    const headers = headersOf();
    expect([...headers.values()].some(({ included }) => included.length > 0)).toBe(true);
    for (const [from, { included, used, documented }] of headers) {
      expect(documented, `${from} includes`).toEqual(expect.arrayContaining(included));
      expect(documented.filter((to) => !used.has(to)), `${from} leads to what the compiler does not`).toEqual([]);
    }
  });

  it("leaves a system include as an external dependency", () => {
    const main = graph.files["src/app/main.cpp"];
    const vector = main.dependencies.find((dependency) => dependency.label.includes("vector"));
    expect(vector, "the <vector> include").toBeDefined();
    expect(main.edges.filter((edge) => edge.to === undefined).map((edge) => edge.label)).toContain(vector!.label);
  });
});
