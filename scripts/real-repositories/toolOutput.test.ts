import type { StoredFile } from "@live-documentation/stored-form";

import { kindsOf, unreadLinesOf } from "./scan";
import { endingOf, readGeneratorOutput, readLeaveOutOutput } from "./toolOutput";

// Lines as `scripts/live-documentation/generate.ts` prints them; the integration test of the run holds this reading to the
// command itself.
const STDOUT = [
  "[live-documentation] Built file index with 465 workspace paths",
  "[live-documentation] Built symbol index with 1628 unique symbol names and an entry index with 0 declared files",
  "[live-documentation] Read the documents' links: 0 citations of 0 files",
  "[live-documentation] Wrote stored form to /cache/runs/tsqlt/scan.fpk (94.8 KB).",
  "[live-documentation] Processed 465 file(s): 465 mapped, 0 skipped.",
  "[live-documentation] Unsupported, so their docs hold no symbols or links: 37 .sqlpromptsnippet, 11 .txt, 1 CNAME.",
  "[live-documentation] 2 files read as UTF-16: a.sql, b.ps1.",
  "[live-documentation] 1 file read as Windows-1252, since it is not UTF-8: ansi.sql.",
  "[live-documentation] dot-sources and imports whose path the text does not fix, left unlinked: 3.",
  "[live-documentation] paths several projects hold, left unlinked: 149.",
  ""
].join("\n");

const STDERR = [
  "[live-documentation] 2 files not read, since their bytes are not text in UTF-8, UTF-16 or Windows-1252: bin/x.sql (a zero byte at 12); odd (name).cs (control characters).",
  "[live-documentation] Could not map 2 files; the rest of the map was written. The fault is Live Documentation's, not the file's; to leave a file out until it is mended, name it in the configuration's \"exclude\".",
  "  Tests/Run_Methods_Tests.class.sql: Live Documentation wrote a doc for it that its own reader refuses: line 68: expected \"\"",
  "a second line of the reason",
  "  src/b.ps1: Maximum call stack size exceeded",
  "[live-documentation] Could not read 1 file, or something it needs, and went on without it; the rest of the map was written. The system's reason:",
  "  locked.cs: EACCES: permission denied, open '/w/locked.cs'",
  "(node:123) Warning: something Node said",
  ""
].join("\r\n");

describe("reading what the generator printed", () => {
  const report = readGeneratorOutput(STDOUT, STDERR);

  it("reads the counts it prints for a person", () => {
    expect(report.processed).toBe(465);
    expect(report.storedFormWritten).toBe(true);
    expect(report.unsupportedKinds).toEqual([{ kind: ".sqlpromptsnippet", files: 37 }, { kind: ".txt", files: 11 }, { kind: "CNAME", files: 1 }]);
    expect(report.utf16).toBe(2);
    expect(report.windows1252).toBe(1);
  });

  it("reads the readers' reasons for what they left undrawn, and takes no progress line for one", () => {
    expect(report.notices).toEqual([
      { reason: "dot-sources and imports whose path the text does not fix, left unlinked", count: 3 },
      { reason: "paths several projects hold, left unlinked", count: 149 }
    ]);
  });

  it("reads each file not read as text with its reason, a parenthesis in a name among them", () => {
    expect(report.notText).toEqual([
      { path: "bin/x.sql", reason: "a zero byte at 12" },
      { path: "odd (name).cs", reason: "control characters" }
    ]);
  });

  it("reads each file it could not map or read, a reason over two lines kept whole for the cut", () => {
    expect(report.couldNotMap).toEqual([
      { path: "Tests/Run_Methods_Tests.class.sql", reason: "Live Documentation wrote a doc for it that its own reader refuses: line 68: expected \"\"\na second line of the reason" },
      { path: "src/b.ps1", reason: "Maximum call stack size exceeded" }
    ]);
    expect(report.couldNotRead).toEqual([{ path: "locked.cs", reason: "EACCES: permission denied, open '/w/locked.cs'" }]);
  });

  it("keeps any other line of the error stream as a warning", () => {
    expect(report.warnings).toEqual(["(node:123) Warning: something Node said"]);
    expect(report.failure).toBeUndefined();
  });

  it("reads the command's own failure line, and passes over its advice to run again", () => {
    const failed = readGeneratorOutput("", "live-documentation:generate failed: cannot read the configuration at /w/.live-documentation.config.json\nTo see where it failed, run the command again with --stack.\n");
    expect(failed.failure).toBe("live-documentation:generate failed: cannot read the configuration at /w/.live-documentation.config.json");
    expect(failed.warnings).toEqual([]);
  });
});

describe("how a scan ended", () => {
  const quiet = readGeneratorOutput("[live-documentation] Wrote stored form to /x.fpk (1 KB).\n", "");
  const unmapped = readGeneratorOutput("[live-documentation] Wrote stored form to /x.fpk (1 KB).\n", "[live-documentation] Could not map 1 file; the rest.\n  a.sql: refused\n");
  const outOfHeap = readGeneratorOutput("", "\n<--- Last few GCs --->\nFATAL ERROR: Reached heap limit Allocation failed - JavaScript heap out of memory\n 1: 0xb0 node::Abort()\n");

  it.each([
    ["finished", { exitCode: 0, signal: null }, quiet, { ending: "finished" }],
    ["finished but for files it named", { exitCode: 1, signal: null }, unmapped, { ending: "unmapped-files" }],
    ["stopped at the ceiling, whatever it printed", { exitCode: null, signal: "SIGKILL", stoppedAt: "time" as const }, unmapped, { ending: "time-ceiling" }],
    ["stopped at the memory cap", { exitCode: null, signal: "SIGKILL", stoppedAt: "memory" as const }, quiet, { ending: "memory-cap" }],
    ["out of heap, by V8's own words", { exitCode: 134, signal: null }, outOfHeap, { ending: "out-of-heap", error: "FATAL ERROR: Reached heap limit Allocation failed - JavaScript heap out of memory" }],
    ["ended by a signal", { exitCode: null, signal: "SIGSEGV" }, readGeneratorOutput("", ""), { ending: "signal", error: "ended by SIGSEGV" }],
    ["not started", { exitCode: null, signal: null, startError: "spawn npm ENOENT" }, quiet, { ending: "not-run", error: "the command could not be started: spawn npm ENOENT" }]
  ])("%s", (_label, child, report, expected) => {
    expect(endingOf(child, report)).toEqual(expected);
  });

  it("stopped with an error when it named no file and wrote no stored form, giving its failure line", () => {
    const failed = readGeneratorOutput("", "live-documentation:generate failed: boom\nTo see where it failed, run the command again with --stack.\n");
    expect(endingOf({ exitCode: 1, signal: null }, failed)).toEqual({ ending: "failed", error: "live-documentation:generate failed: boom" });
    expect(endingOf({ exitCode: 1, signal: null }, readGeneratorOutput("", ""))).toEqual({ ending: "failed", error: "exit code 1, and nothing on the error stream" });
  });

  it("is not finished when it named files but wrote no stored form", () => {
    const named = readGeneratorOutput("", "[live-documentation] Could not map 1 file; the rest.\n  a.sql: refused\n");
    expect(endingOf({ exitCode: 1, signal: null }, named).ending).toBe("failed");
  });
});

describe("reading the leave-out preview", () => {
  it("reads its totals and counts its rules, keeping no line of the corpus's ignore files", () => {
    const json = JSON.stringify({
      totals: { read: 1996, leftOutFiles: 6, notLookedInside: 1, restCode: 2 },
      foundIgnoreFiles: [{ path: ".gitignore", kind: ".gitignore" }],
      proposals: [],
      leftOutByRule: [
        { fixed: "version control", leftOut: 0, folders: [{ path: ".git", files: null }] },
        { line: { number: 7, text: ".vscode/*" }, leftOut: 3, folders: [] },
        { line: { number: 52, text: "docs/" }, leftOut: 2, folders: [{ path: "docs", files: 2 }] }
      ]
    });
    const report = readLeaveOutOutput(json);
    expect(report).toEqual({
      kept: 1996,
      leftOut: 6,
      foldersNotLookedInside: 1,
      byRule: [{ rule: "version control", files: 0, folders: 1 }, { rule: "the list's lines", files: 5, folders: 1 }],
      ignoreFiles: 1,
      proposals: 0
    });
    expect(JSON.stringify(report)).not.toContain(".vscode");
  });

  it("refuses JSON without its totals", () => {
    expect(() => readLeaveOutOutput("{}")).toThrow("without its totals");
    expect(() => readLeaveOutOutput("not json")).toThrow();
  });
});

describe("counting a stored form by kind", () => {
  const file = (codePath: string, symbols: number, targets: Array<string | undefined>): StoredFile => ({
    codePath,
    entries: [],
    authored: "",
    symbols: Array.from({ length: symbols }, (_, index) => ({ name: `s${index}`, kind: "function", flags: [], references: [], sections: [], documentation: [] })),
    dependencies: targets.map((to) => ({ label: "x", qualifiers: [], ...(to !== undefined ? { to } : {}) }))
  });

  it("counts files, files with symbols, dependency lines and those linked to a file, by kind in lower case", () => {
    expect(kindsOf([
      file("a/One.PS1", 2, ["b.ps1", undefined]),
      file("b.ps1", 0, []),
      file("Dockerfile", 0, []),
      file(".gitignore", 0, []),
      file("x.sql", 1, [undefined])
    ])).toEqual([
      { kind: ".ps1", files: 2, withSymbols: 1, dependencyLines: 2, linkedLines: 1, withUnreadLines: 0 },
      { kind: ".gitignore", files: 1, withSymbols: 0, dependencyLines: 0, linkedLines: 0, withUnreadLines: 0 },
      { kind: ".sql", files: 1, withSymbols: 1, dependencyLines: 1, linkedLines: 0, withUnreadLines: 0 },
      { kind: "dockerfile", files: 1, withSymbols: 0, dependencyLines: 0, linkedLines: 0, withUnreadLines: 0 }
    ]);
  });

  it("counts and names the files whose docs say their reader could not read some of their lines", () => {
    const files = [
      { ...file("a/Proxy.cs", 0, []), unreadLines: [{ from: 1, to: 350 }] },
      file("a/Other.cs", 3, []),
      { ...file("b/Script.ps1", 1, []), unreadLines: [{ from: 3, to: 3 }, { from: 9, to: 12 }] }
    ];
    expect(kindsOf(files).map((kind) => [kind.kind, kind.withUnreadLines])).toEqual([[".cs", 1], [".ps1", 1]]);
    expect(unreadLinesOf(files)).toEqual([{ path: "a/Proxy.cs", lines: "1-350" }, { path: "b/Script.ps1", lines: "3, 9-12" }]);
  });
});
