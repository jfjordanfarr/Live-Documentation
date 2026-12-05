/**
 * A directory typed at the command line in a case that matches two directories, found by the engine review of
 * 2026-11-22. `inspect` takes a directory as an end "found in any case when not as spelled" (`resolveEnd`), and folds
 * every file's path to match it, so that `src/PAY` in a workspace holding both `src/Pay/` and `src/pay/` stands for the
 * files of both: two directories become one end, and the answer is a path from a file of a directory nobody named, told
 * as `src/PAY/`. Such a workspace is ordinary on Linux, where the scan reads names as written, and a person on Windows
 * may still inspect docs generated on Linux. Because Windows NTFS collapses `src/Pay` and `src/pay` into one folder on
 * disk, the fixture writes the Live Docs directly with distinct on-disk doc folders while declaring `src/Pay/p.ts` and
 * `src/pay/q.ts` as their code paths. The answer must not be the union; the honest one says that the name is ambiguous
 * and names both.
 */
import { spawnSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { DEFAULT_AUTHORED_BLOCK, renderLiveDoc, type LiveDoc } from "@live-documentation/engine/live-docs/document";

const repoRoot = path.resolve(__dirname, "..", "..");
const tsxCli = path.join(repoRoot, "node_modules", "tsx", "dist", "cli.mjs");
let workspace = "";

function inspect(args: string[]): { status: number; stdout: string; stderr: string } {
  const result = spawnSync(process.execPath, [tsxCli, "--tsconfig", path.join(repoRoot, "tsconfig.base.json"), path.join(repoRoot, "scripts", "live-docs", "inspect.ts"), "--workspace", workspace, ...args],
    { cwd: workspace, encoding: "utf8" });
  return { status: result.status ?? 0, stdout: result.stdout, stderr: result.stderr };
}

function writeDoc(docRelativePath: string, doc: Omit<LiveDoc, "layer" | "archetype" | "entries" | "authored">): void {
  const fullPath = path.join(workspace, ".live-documentation", "source", docRelativePath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, renderLiveDoc({
    layer: 4,
    archetype: "implementation",
    entries: [],
    authored: DEFAULT_AUTHORED_BLOCK,
    ...doc
  }), "utf8");
}

beforeAll(() => {
  workspace = fs.mkdtempSync(path.join(os.tmpdir(), "case-folded-"));
  // Store the lowercase `src/pay/q.ts` doc under `src/pay-case/` on disk at the same depth so Windows NTFS keeps both
  // docs apart while the graph still holds both `src/Pay/p.ts` and `src/pay/q.ts` and relative links resolve identically.
  writeDoc("src/a.ts.md", {
    codePath: "src/a.ts",
    symbols: [{ name: "a", kind: "const", flags: [], references: [], sections: [] }],
    dependencies: []
  });
  writeDoc("src/Pay/p.ts.md", {
    codePath: "src/Pay/p.ts",
    symbols: [{ name: "p", kind: "const", flags: [], references: [], sections: [] }],
    dependencies: [{ label: "../a", link: "../a.ts.md", qualifiers: [] }]
  });
  writeDoc("src/PaymentService/s.ts.md", {
    codePath: "src/PaymentService/s.ts",
    symbols: [{ name: "s", kind: "const", flags: [], references: [], sections: [] }],
    dependencies: []
  });
  writeDoc("src/pay-case/q.ts.md", {
    codePath: "src/pay/q.ts",
    symbols: [{ name: "q", kind: "const", flags: [], references: [], sections: [] }],
    dependencies: [{ label: "../PaymentService/s", link: "../PaymentService/s.ts.md", qualifiers: [] }]
  });
});

afterAll(() => {
  fs.rmSync(workspace, { recursive: true, force: true });
});

describe("a directory typed in a case two directories share", () => {
  it("is not answered as the files of both: the command says the name is ambiguous, names both, and fails", () => {
    for (const typed of ["src/PAY", "src\\PAY"]) {
      const answer = inspect(["--from", typed, "--to", "src/PaymentService", "--json"]);
      // Seen 2026-11-22: exit 0 and { "kind": "path", ... "src/pay/q.ts" ... }, a path from a directory not named.
      expect(answer.status, typed).not.toBe(0);
      expect(answer.stderr, typed).toContain("src/Pay");
      expect(answer.stderr, typed).toContain("src/pay");
    }
  }, 60_000);

  it("is answered as the one directory when only one matches, as before", () => {
    const answer = inspect(["--from", "src/PAYMENTSERVICE", "--to", "src/pay", "--direction", "inbound", "--json"]);
    expect(answer.status).toBe(0);
    expect(JSON.parse(answer.stdout).kind).toBe("path");
  }, 60_000);
});
