/**
 * A reader says why it drew nothing through `notices` on its analysis result: a short fixed phrase it chooses and the
 * subject it concerns. Since 2026-12-04 the file's doc says it, in a `Left Unlinked` section of its own, each reason once
 * with its names beneath it, and the run counts each reason across files from the docs it wrote, so that the command's
 * last lines and every page that reads the docs say the same. Until then the run said it and no doc held it (the root's
 * ruling of 2026-11-19, for the .NET reader's paths that several projects hold, the SQL reader's computed strings and the
 * PowerShell reader's loads it cannot follow).
 *
 * The analysis is wrapped here, a fake reader giving two reasons across three files, so that the count is held apart
 * from what any one reader says (the PowerShell reader's own notices are held in `powershell.test.ts`).
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it, vi } from "vitest";

import { normalizeLiveDocumentationConfig } from "@live-documentation/engine/config/liveDocumentationConfig";

import { generateLiveDocs } from "./generator";

const FAKE: Record<string, Array<{ reason: string; subject: string }>> = {
  "a.ts": [{ reason: "paths several projects hold, left unlinked", subject: "~/Default.aspx" }],
  "b.ts": [
    { reason: "strings computed in part, not read", subject: "line 4" },
    { reason: "paths several projects hold, left unlinked", subject: "~/Site.master" },
    { reason: "paths several projects hold, left unlinked", subject: "~/Admin.master" },
    { reason: "paths several projects hold, left unlinked", subject: "~/Site.master" }
  ],
  "c.ts": [{ reason: "strings computed in part, not read", subject: "line 9" }]
};

vi.mock("@live-documentation/engine/live-docs/core", async (importOriginal) => {
  const original = await importOriginal<typeof import("@live-documentation/engine/live-docs/core")>();
  return {
    ...original,
    analyzeSourceFile: async (...args: Parameters<typeof original.analyzeSourceFile>) => {
      const analysis = await original.analyzeSourceFile(...args);
      const notices = FAKE[path.basename(args[0])];
      return notices ? { ...analysis, notices } : analysis;
    }
  };
});

const folders: string[] = [];
afterAll(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
});

describe("the notices readers give", () => {
  it("are written into their file's doc, each reason once with its names, and counted across files from the docs", async () => {
    const workspace = mkdtempSync(path.join(tmpdir(), "generator-notices-"));
    folders.push(workspace);
    for (const name of ["a.ts", "b.ts", "c.ts", "d.ts"]) writeFileSync(path.join(workspace, name), `export const ${name[0]} = 1;\n`);

    const result = await generateLiveDocs({ workspaceRoot: workspace, config: normalizeLiveDocumentationConfig({}), logger: { info: () => undefined, warn: () => undefined, error: () => undefined } });

    const doc = (name: string): string => readFileSync(path.join(workspace, ".live-documentation", "source", `${name}.md`), "utf8");
    // Each reason once, in the order of its words, and its names beneath it, each once, in order.
    expect(doc("b.ts")).toContain([
      "<!-- LIVE-DOC:BEGIN Left Unlinked -->",
      "### Left Unlinked",
      "- paths several projects hold, left unlinked",
      "  - `~/Admin.master`",
      "  - `~/Site.master`",
      "- strings computed in part, not read",
      "  - `line 4`",
      "<!-- LIVE-DOC:END Left Unlinked -->"
    ].join("\n"));
    // A file with nothing to say has no section.
    expect(doc("d.ts")).not.toContain("Left Unlinked");
    // The run's count is the docs': a name said twice of one file is one name.
    expect(result.notices).toEqual([
      { reason: "paths several projects hold, left unlinked", subjects: ["a.ts: ~/Default.aspx", "b.ts: ~/Admin.master", "b.ts: ~/Site.master"] },
      { reason: "strings computed in part, not read", subjects: ["b.ts: line 4", "c.ts: line 9"] }
    ]);
  });
});
