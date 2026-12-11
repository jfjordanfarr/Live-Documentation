import { describe, expect, it } from "vitest";

import { reportOf, repositoryOf, stateOf, streakOf } from "./ci-status.mjs";

/** A workflow run as GitHub's API gives it, by the fields the report reads. */
function run(id: number, workflowId: number, name: string, sha: string, created: string, status: string, conclusion: string | null) {
  return { id, workflow_id: workflowId, name, head_sha: sha, created_at: created, status, conclusion, html_url: `https://github.com/o/r/actions/runs/${id}` };
}

const CI = 1;
const PAGES = 2;
const sha = (digit: string): string => digit.repeat(40);

describe("repositoryOf", () => {
  it("reads owner and name from GitHub's https and ssh remotes and refuses any other host", () => {
    expect(repositoryOf("https://github.com/jfjordanfarr/Live-Documentation.git")).toBe("jfjordanfarr/Live-Documentation");
    expect(repositoryOf("https://github.com/jfjordanfarr/Live-Documentation\n")).toBe("jfjordanfarr/Live-Documentation");
    expect(repositoryOf("git@github.com:owner/name.git")).toBe("owner/name");
    expect(repositoryOf("ssh://git@github.com/owner/name.git")).toBe("owner/name");
    expect(repositoryOf("https://gitlab.com/owner/name.git")).toBeNull();
  });
});

describe("stateOf", () => {
  it("calls a run green only when it finished well, and a cancelled or unfinished one neither green nor red", () => {
    expect(stateOf({ status: "completed", conclusion: "success" })).toBe("green");
    expect(stateOf({ status: "completed", conclusion: "skipped" })).toBe("green");
    expect(stateOf({ status: "completed", conclusion: "failure" })).toBe("red");
    expect(stateOf({ status: "completed", conclusion: "timed_out" })).toBe("red");
    expect(stateOf({ status: "completed", conclusion: "startup_failure" })).toBe("red");
    expect(stateOf({ status: "completed", conclusion: "cancelled" })).toBe("pending");
    expect(stateOf({ status: "in_progress", conclusion: null })).toBe("pending");
    expect(stateOf({ status: "queued", conclusion: null })).toBe("pending");
  });
});

describe("streakOf", () => {
  it("finds the oldest red push since the last green one of the same workflow, passing over cancelled and unfinished runs", () => {
    const mainRuns = [
      run(9, CI, "CI", sha("9"), "2026-12-03T10:00:00Z", "in_progress", null),
      run(8, CI, "CI", sha("8"), "2026-12-02T10:00:00Z", "completed", "failure"),
      run(7, PAGES, "Pages", sha("7"), "2026-12-01T12:00:00Z", "completed", "success"),
      run(6, CI, "CI", sha("6"), "2026-12-01T10:00:00Z", "completed", "cancelled"),
      run(5, CI, "CI", sha("5"), "2026-11-29T10:00:00Z", "completed", "failure"),
      run(4, CI, "CI", sha("4"), "2026-11-25T10:00:00Z", "completed", "success"),
      run(3, CI, "CI", sha("3"), "2026-11-24T10:00:00Z", "completed", "failure")
    ];
    const { since, lastGreen } = streakOf(CI, mainRuns);
    expect(since?.id).toBe(5);
    expect(lastGreen?.id).toBe(4);
    expect(streakOf(PAGES, mainRuns)).toEqual({ since: null, lastGreen: mainRuns[2] });
    expect(streakOf(CI, mainRuns.slice(0, 2))).toEqual({ since: mainRuns[1], lastGreen: null });
  });
});

describe("reportOf", () => {
  const repository = "o/r";

  it("names each red workflow's failed job, step and failure annotations once, and how long main has been red", () => {
    const runs = [
      run(20, CI, "CI", sha("a"), "2026-12-03T10:00:00Z", "completed", "failure"),
      run(21, 3, "CodeQL", sha("a"), "2026-12-03T10:00:00Z", "completed", "success")
    ];
    const jobs = new Map([
      [
        20,
        [
          {
            id: 200,
            name: "ci-check",
            status: "completed",
            conclusion: "failure",
            steps: [
              { number: 4, name: "Install dependencies", status: "completed", conclusion: "success" },
              { number: 5, name: "Run CI checks", status: "completed", conclusion: "failure" }
            ]
          }
        ]
      ]
    ]);
    const annotations = new Map([
      [
        200,
        [
          { annotation_level: "warning", title: "", message: "Node.js 20 is deprecated." },
          { annotation_level: "failure", title: "", message: "Process completed with exit code 1." },
          { annotation_level: "failure", title: "", message: "Process completed with exit code 1." }
        ]
      ]
    ]);
    const mainRuns = [runs[0], run(19, CI, "CI", sha("b"), "2026-11-29T10:00:00Z", "completed", "failure"), run(18, CI, "CI", sha("c"), "2026-11-25T10:00:00Z", "completed", "success")];
    const { lines, verdict } = reportOf({ repository, sha: sha("a"), label: "main on GitHub", runs, jobs, annotations, mainRuns });
    expect(verdict).toBe("red");
    const text = lines.join("\n");
    expect(lines[0]).toBe("o/r aaaaaaaaa (main on GitHub): 2 workflow runs");
    expect(text).toContain('step 5 "Run CI checks": failure');
    expect(text).not.toContain("Install dependencies");
    expect(text).not.toContain("deprecated");
    expect(text.split("Process completed with exit code 1.").length).toBe(2);
    expect(text).toContain("red on every finished push to main since bbbbbbbbb (2026-11-29); last green ccccccccc (2026-11-25)");
    expect(text).toMatch(/green\s+CodeQL/u);
    expect(lines.at(-1)).toBe("Verdict: red");
  });

  it("is pending while any run is unfinished and none is red, green when all are, and pending with no runs at all", () => {
    const running = [run(30, CI, "CI", sha("d"), "2026-12-04T10:00:00Z", "in_progress", null), run(31, PAGES, "Pages", sha("d"), "2026-12-04T10:00:00Z", "completed", "success")];
    const pending = reportOf({ repository, sha: sha("d"), label: undefined, runs: running, jobs: new Map(), annotations: new Map(), mainRuns: [] });
    expect(pending.verdict).toBe("pending");
    expect(pending.lines.join("\n")).toMatch(/in_progress\s+CI/u);

    const done = [running[1]];
    expect(reportOf({ repository, sha: sha("d"), label: undefined, runs: done, jobs: new Map(), annotations: new Map(), mainRuns: [] }).verdict).toBe("green");

    const none = reportOf({ repository, sha: sha("d"), label: undefined, runs: [], jobs: new Map(), annotations: new Map(), mainRuns: [] });
    expect(none.verdict).toBe("pending");
    expect(none.lines.join("\n")).toContain("No runs yet");
  });

  it("preserves multi-line failure summaries and surfaces Core proof fault notices and titled warnings while suppressing runner noise", () => {
    const runs = [run(40, CI, "Windows proof", sha("e"), "2026-12-11T01:00:00Z", "completed", "failure")];
    const jobs = new Map([
      [
        40,
        [
          {
            id: 400,
            name: "Scanning page in msedge on windows-latest",
            status: "completed",
            conclusion: "failure",
            steps: [{ number: 9, name: "Run proof", status: "completed", conclusion: "failure" }]
          }
        ]
      ]
    ]);
    const annotations = new Map([
      [
        400,
        [
          { annotation_level: "warning", title: "Node.js 20 actions are deprecated", message: "Please update actions." },
          { annotation_level: "notice", title: "The machine of the page", message: "Windows 11; Edge 158." },
          {
            annotation_level: "notice",
            title: "Core proof fault: csharp/estate in msedge on win32",
            message: "dropped, as checked out: walk-timeout (state=welcome)"
          },
          {
            annotation_level: "warning",
            title: "Long path refusal",
            message: "msedge refused dropped folder at 280 chars"
          },
          {
            annotation_level: "failure",
            title: "history-workers.test.ts",
            message: "\nError: EPERM: operation not permitted, rename 'a.partial' -> 'a'\n    at async Object.rename (node:internal/fs/promises:1618:10)\n    at async putTexts (textStore.ts:63:5)\n    at extra line that should be truncated"
          }
        ]
      ]
    ]);

    const { lines, verdict } = reportOf({ repository, sha: sha("e"), label: undefined, runs, jobs, annotations, mainRuns: runs });
    expect(verdict).toBe("red");
    const text = lines.join("\n");
    expect(text).not.toContain("deprecated");
    expect(text).not.toContain("The machine of the page");
    expect(text).toContain("Core proof fault: csharp/estate in msedge on win32: dropped, as checked out: walk-timeout (state=welcome)");
    expect(text).toContain("Long path refusal: msedge refused dropped folder at 280 chars");
    expect(text).toContain("history-workers.test.ts: Error: EPERM: operation not permitted, rename 'a.partial' -> 'a'");
    expect(text).toContain("  at async Object.rename (node:internal/fs/promises:1618:10)");
    expect(text).toContain("  at async putTexts (textStore.ts:63:5)");
    expect(text).not.toContain("extra line that should be truncated");
  });
});
