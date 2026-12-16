/**
 * Guards the closed eight-reason stop taxonomy: verifies every exported reader reason constant and every
 * notice string across `packages/engine/src/live-docs/` maps cleanly into `stops.ts`, checks left-out
 * count-only privacy, and verifies `stopsOf` aggregation.
 */
import * as fs from "node:fs";
import * as path from "node:path";
import { describe, expect, it } from "vitest";

import { DIRECTIVE_REASONS } from "./adapters/aspnet";
import {
  ASMX_REASONS,
  SERVICE_CONTRACT_REASONS,
  TYPE_NAME_REASONS,
  VARIABLE_OR_TYPE_REASON,
  WCF_SERVICE_REASONS
} from "./adapters/csharp";
import { ENTITY_MODEL_REASONS, WCF_ADDRESS_REASONS } from "./adapters/dotnetConfig";
import type { GraphEdge, GraphFile, LiveDocGraph } from "./graph";
import { LEFT_OUT_NOTICE } from "./leftOutPaths";
import { ASSEMBLY_REFERENCE_REASON, SQL_SEVERAL_CREATORS } from "./openings";
import {
  classifyReaderReason,
  leftUnlinkedByReason,
  READER_REASON_ENTRIES,
  READER_REASON_MAP,
  STOP_REASON_ORDER,
  STOP_REASONS,
  stopsOf
} from "./stops";

const LIVE_DOCS_DIR = __dirname;

/** Walk non-test `.ts` source files under a directory. */
function sourceFilesUnder(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...sourceFilesUnder(full));
    else if (entry.name.endsWith(".ts") && !entry.name.endsWith(".test.ts")) out.push(full);
  }
  return out.sort();
}

describe("eight closed stop reasons", () => {
  it("defines exactly eight stop reasons with short chip labels and zero banned words", () => {
    expect(STOP_REASON_ORDER).toEqual([
      "unanswered",
      "ambiguous",
      "runtime-value",
      "internal-code",
      "not-read",
      "unsupported",
      "left-out",
      "unresolved"
    ]);
    for (const code of STOP_REASON_ORDER) {
      const info = STOP_REASONS[code];
      expect(info.code).toBe(code);
      expect(info.label.split(/\s+/u).length, `${code} chip label should be <= 2 words`).toBeLessThanOrEqual(2);
      expect(info.label).not.toMatch(/\b(?:absent|proved|unused|safe|no connection)\b/iu);
      expect(info.detail).not.toMatch(/\b(?:absent|proved|unused|safe|no connection)\b/iu);
    }
  });

  it("maps every exported engine reader reason constant exhaustively with no duplicate entries", () => {
    const exportedReasons: string[] = [
      ...Object.values(DIRECTIVE_REASONS),
      ...Object.values(TYPE_NAME_REASONS),
      VARIABLE_OR_TYPE_REASON,
      ...Object.values(SERVICE_CONTRACT_REASONS),
      ...Object.values(ASMX_REASONS),
      ...Object.values(WCF_SERVICE_REASONS),
      ...Object.values(WCF_ADDRESS_REASONS),
      ...Object.values(ENTITY_MODEL_REASONS),
      ASSEMBLY_REFERENCE_REASON,
      SQL_SEVERAL_CREATORS,
      LEFT_OUT_NOTICE
    ];

    expect(READER_REASON_MAP.size).toBe(READER_REASON_ENTRIES.length);
    for (const sentence of exportedReasons) {
      expect(classifyReaderReason(sentence), `Missing mapping for: ${sentence}`).toBeDefined();
    }
    expect(classifyReaderReason("some invented free-text reason")).toBeUndefined();
  });

  it("guards every reader source file against adding an unmapped free-text notice reason", () => {
    const files = sourceFilesUnder(LIVE_DOCS_DIR);
    const foundSentences: Array<{ file: string; reason: string }> = [];

    for (const file of files) {
      const rel = path.relative(LIVE_DOCS_DIR, file);
      if (rel === "stops.ts") continue;
      const text = fs.readFileSync(file, "utf8");

      // Catch bare string literals passed directly into `notices.push({ reason: "..." })`.
      for (const match of text.matchAll(/notices\.push\(\s*\{[^}]*?\breason\s*:\s*"([^"]+)"/gu)) {
        foundSentences.push({ file: rel, reason: match[1] });
      }
      // Catch `left unlinked` / `left without a door` / `left unread` / `counted and not named` reason constants.
      for (const match of text.matchAll(/(?:const\s+\w+\s*=\s*|:\s*)"([^"]+(?:left unlinked|left without a door|left unread and labelled as written|their names unknown|counted and not named))"/gu)) {
        foundSentences.push({ file: rel, reason: match[1] });
      }
    }

    expect(foundSentences.length).toBeGreaterThanOrEqual(25);
    const liveSentences = new Set<string>([
      ...Object.values(DIRECTIVE_REASONS),
      ...Object.values(TYPE_NAME_REASONS),
      VARIABLE_OR_TYPE_REASON,
      ...Object.values(SERVICE_CONTRACT_REASONS),
      ...Object.values(ASMX_REASONS),
      ...Object.values(WCF_SERVICE_REASONS),
      ...Object.values(WCF_ADDRESS_REASONS),
      ...Object.values(ENTITY_MODEL_REASONS),
      ASSEMBLY_REFERENCE_REASON,
      SQL_SEVERAL_CREATORS,
      LEFT_OUT_NOTICE
    ]);
    for (const { file, reason } of foundSentences) {
      liveSentences.add(reason);
      expect(classifyReaderReason(reason), `Unmapped reader reason in ${file}: "${reason}"`).toBeDefined();
    }
    // Bidirectional guard: every key in `READER_REASON_ENTRIES` must still match a live engine reader sentence.
    for (const [mappedReason] of READER_REASON_ENTRIES) {
      expect(liveSentences.has(mappedReason), `Stale or mistyped mapping in stops.ts: "${mappedReason}"`).toBe(true);
    }
    // Keep `stops.ts` free of language-adapter imports so the browser page never bundles readers.
    const stopsSource = fs.readFileSync(path.join(LIVE_DOCS_DIR, "stops.ts"), "utf8");
    expect(stopsSource).not.toMatch(/from\s+["']\.\/(?:adapters\/|openings|leftOutPaths)/u);
  });

  it("aggregates all stop categories cleanly via stopsOf and keeps left-out entries count-only", () => {
    const file = (codePath: string, overrides: Partial<GraphFile> = {}): GraphFile => ({
      codePath,
      archetype: "implementation",
      entries: [],
      authored: "",
      dependencies: [],
      edges: [],
      outbound: [],
      inbound: [],
      symbols: [],
      ...overrides
    });

    const graph: LiveDocGraph = {
      root: ".live-documentation",
      files: {
        "App/Orders.cs": file("App/Orders.cs", {
          edges: [
            { kind: "import", label: "POST api/missing", basis: "contract", opening: "route" } as GraphEdge,
            { kind: "import", label: "a file left out", leftOut: true } as GraphEdge,
            { kind: "import", label: "a file left out", leftOut: true } as GraphEdge
          ],
          leftUnlinked: [
            { reason: SQL_SEVERAL_CREATORS, names: ["dbo.usp_Purge"] },
            { reason: VARIABLE_OR_TYPE_REASON, names: ["Widget"] },
            { reason: DIRECTIVE_REASONS.siteRoot, names: ["/Content/app.js"] }
          ]
        }),
        "Broken/Parse.cs": file("Broken/Parse.cs", {
          unreadLines: [{ from: 10, to: 18 }]
        }),
        "Broken/Whole.json": file("Broken/Whole.json", {
          archetype: "unsupported",
          unreadLines: [{ from: 1, to: 5 }],
          unreadWhole: true
        }),
        "Scripts/deploy.sh": file("Scripts/deploy.sh", {
          archetype: "unsupported"
        })
      }
    };

    const report = stopsOf(graph);
    expect(report.examined).toBe(4);
    expect(report.groups.map((group) => [group.reason, group.label, group.count])).toEqual([
      ["unanswered", "Unanswered", 1],
      ["ambiguous", "Ambiguous", 1],
      ["runtime-value", "Runtime value", 1],
      ["not-read", "Not read", 2],
      ["unsupported", "Unsupported", 1],
      ["left-out", "Left out", 2],
      ["unresolved", "Unresolved", 1]
    ]);
    expect(report.total).toBe(9);

    const leftOutGroup = report.groups.find((group) => group.reason === "left-out")!;
    expect(leftOutGroup.items).toEqual([{ file: "App/Orders.cs", count: 2 }]);
    expect(leftOutGroup.items[0]).not.toHaveProperty("name");

    // Scoped subset inspects only requested files.
    const scoped = stopsOf(graph, ["Scripts/deploy.sh"]);
    expect(scoped.examined).toBe(1);
    expect(scoped.groups.map((group) => group.reason)).toEqual(["unsupported"]);
  });

  it("preserves leftUnlinkedByReason ordering and classifies each reason into its closed stop code", () => {
    const grouped = leftUnlinkedByReason([
      {
        codePath: "b/Orders.cs",
        leftUnlinked: [
          { reason: SQL_SEVERAL_CREATORS, names: ["dbo.A"] },
          { reason: DIRECTIVE_REASONS.siteRoot, names: ["/a.js", "/b.js"] }
        ]
      }
    ]);
    expect(grouped.map((entry) => [entry.reason, classifyReaderReason(entry.reason), entry.names])).toEqual([
      [DIRECTIVE_REASONS.siteRoot, "runtime-value", 2],
      [SQL_SEVERAL_CREATORS, "ambiguous", 1]
    ]);
  });
});
