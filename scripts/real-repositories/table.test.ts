import { cutMessage, MESSAGE_LIMIT, renderTable, type CorpusResult, type RunReport } from "./table";

describe("the cut of a message", () => {
  it("keeps a one-line message whole, and says nothing was cut", () => {
    expect(cutMessage("git fetch failed: repository not found")).toEqual({ text: "git fetch failed: repository not found", cut: false });
  });

  it("keeps only the first line of a message that quotes what it read on the next", () => {
    expect(cutMessage("line 3: unexpected token\n  CREATE PROC [a'b]\n  AS SELECT 1")).toEqual({ text: "line 3: unexpected token", cut: true });
  });

  it("takes the first line that holds anything, and calls blank lines around it no cut", () => {
    expect(cutMessage("\n\n  FATAL ERROR: heap  \r\n\n")).toEqual({ text: "FATAL ERROR: heap", cut: false });
  });

  it("cuts an overlong line at the limit, by characters and not by halves of one", () => {
    const long = `${"é".repeat(MESSAGE_LIMIT)}😀tail`;
    const cut = cutMessage(long);
    expect([...cut.text]).toHaveLength(MESSAGE_LIMIT);
    expect(cut).toEqual({ text: "é".repeat(MESSAGE_LIMIT), cut: true });
  });

  it("puts a space for a control character, which would break the table's line", () => {
    expect(cutMessage("a\tb\u0007c")).toEqual({ text: "a b c", cut: false });
  });

  it("gives empty text for an empty message", () => {
    expect(cutMessage("")).toEqual({ text: "", cut: false });
  });
});

function corpus(overrides: Partial<CorpusResult>): CorpusResult {
  return {
    name: "sample",
    url: "https://example.org/sample",
    commit: "0123456789abcdef0123456789abcdef01234567",
    licence: "MIT, in LICENSE",
    standsFor: "SQL Server scripts",
    fetch: { fromCache: false, seconds: 1.25 },
    ending: "finished",
    exitCode: 0,
    signal: null,
    couldNotMap: [],
    couldNotRead: [],
    unsupportedKinds: [],
    notices: [],
    warnings: [],
    kinds: [],
    ...overrides
  };
}

function report(corpora: CorpusResult[]): RunReport {
  return {
    format: 1,
    startedAt: "2026-11-27T10:00:00.000Z",
    finishedAt: "2026-11-27T10:05:00.000Z",
    ours: { commit: "fedcba9876543210fedcba9876543210fedcba98", changedFiles: 0 },
    machine: { platform: "linux", arch: "x64", cpus: 4, memoryBytes: 8 * 1073741824, node: "v26.0.0", git: "git version 2.50.0", memoryMeasured: true },
    limits: { residentMegabytes: 8192, heapMegabytes: 2048, ceilingSeconds: 1800 },
    commands: ["npm run live-documentation:generate -- --workspace <corpus>"],
    corpora
  };
}

describe("the table", () => {
  const finished = corpus({
    name: "finished-one",
    wallSeconds: 37.04,
    peakResidentBytes: 877 * 1048576,
    leaveOut: { kept: 1996, leftOut: 6, foldersNotLookedInside: 1, byRule: [{ rule: "version control", files: 0, folders: 1 }, { rule: "the list's lines", files: 6, folders: 1 }], ignoreFiles: 1, seconds: 0.8 },
    processed: 1977,
    mapped: 1977,
    unsupportedKinds: [{ kind: ".yml", files: 28 }, { kind: ".sh", files: 22 }],
    kinds: [{ kind: ".ps1", files: 1790, withSymbols: 970, dependencyLines: 8000, linkedLines: 7400, withUnreadLines: 0 }],
    leftInCorpus: { count: 0, first: [] }
  });
  const crashed = corpus({
    name: "crashed-one",
    ending: "failed",
    exitCode: 1,
    error: cutMessage("live-documentation:generate failed: line 7: expected \"\"\n- Entry: opening [a'b] CREATE PROC"),
    wallSeconds: 16.1,
    couldNotMap: [{ path: "Tests/a|b `odd`.sql", reason: cutMessage("Live Documentation wrote a doc for it that its own reader refuses: line 68\nSELECT secret FROM t") }]
  });

  it("gives each corpus one row of the summary, with what it did", () => {
    const text = renderTable(report([finished, crashed]));
    expect(text).toContain("| finished-one | finished | 37.0 | 877 | 1,996 | 6 | 1,977 | 0 | 50 |");
    expect(text).toContain("| crashed-one | stopped with an error | 16.1 |  |  |  |  |  |  |");
  });

  it("gives a crash its first line, marked as cut, and none of the lines after it", () => {
    const text = renderTable(report([crashed]));
    expect(text).toContain("Ended: stopped with an error, with exit code 1. live-documentation:generate failed: line 7: expected \"\" *(cut)*");
    expect(text).not.toContain("CREATE PROC");
    expect(text).not.toContain("SELECT secret");
  });

  it("writes a path holding a bar and backticks so that the table's line is not split", () => {
    const text = renderTable(report([crashed]));
    expect(text).toContain("| ``Tests/a\\|b `odd`.sql`` | not mapped | Live Documentation wrote a doc for it that its own reader refuses: line 68 *(cut)* |");
  });

  it("says each corpus's kinds, leave-out and what it left in the corpus", () => {
    const text = renderTable(report([finished]));
    expect(text).toContain("| .ps1 | 1,790 | 970 | 8,000 | 7,400 |");
    expect(text).toContain("1,996 kept, 6 left out (version control: 0 files and 1 folder; the list's lines: 6 files and 1 folder), 1 folder not looked inside");
    expect(text).toContain("Left in the corpus by the run: nothing.");
    expect(text).toContain("Unsupported, as the tool says: 28 .yml, 22 .sh.");
  });

  it("says a corpus that was not fetched was not run, with the fetch's reason", () => {
    const text = renderTable(report([corpus({ name: "gone", ending: "not-run", fetch: { failed: { text: "git fetch failed: not found", cut: false } }, exitCode: undefined, signal: undefined })]));
    expect(text).toContain("| gone | not run |");
    expect(text).toContain("Fetch: failed: git fetch failed: not found");
    expect(text).toContain("Ended: not run, since the fetch failed.");
  });

  it("says where memory is not measured, rather than leave the column to be read as nothing", () => {
    const unmeasured = report([finished]);
    unmeasured.machine.memoryMeasured = false;
    expect(renderTable(unmeasured)).toContain("**On this platform memory is not measured and the memory cap is not held.**");
    expect(renderTable(report([finished]))).not.toContain("not measured");
  });

  it("is the same when rendered from the JSON written beside it", () => {
    const whole = report([finished, crashed]);
    expect(renderTable(JSON.parse(JSON.stringify(whole)) as RunReport)).toBe(renderTable(whole));
  });

  it("escapes Markdown in the tool's words, so that a reason is never read as markup", () => {
    const text = renderTable(report([corpus({ notices: [{ reason: "names like *this* and <tag>", count: 2 }] })]));
    expect(text).toContain("names like \\*this\\* and \\<tag\\>: 2");
  });

  it("renders a culprit table when a hand-checked false line is drawn", () => {
    const text = renderTable(report([corpus({
      lines: {
        lines: 1,
        held: 0,
        falseDrawn: 1,
        falseLines: [{ from: "Db/Setup.sql", to: "Db/Old/Setup.sql", at: "Db/Setup.sql:3 duplicate create" }],
        falseUndrawn: 0,
        expectedMissing: 0,
        outOfDate: [],
        broken: []
      }
    })]));
    expect(text).toContain("| False line still drawn | Where the source shows it |");
    expect(text).toContain("| `Db/Setup.sql` to `Db/Old/Setup.sql` | Db/Setup.sql:3 duplicate create |");
  });
});
