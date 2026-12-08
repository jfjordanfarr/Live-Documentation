/**
 * A file whose reader could not read some of its lines says so, in the doc, the stored form and the run's result,
 * by name and by line (2026-12-04): a C# file the grammar cannot follow is never shown as one that declares nothing.
 * The file here writes a class's header in each branch of a conditional section, which C# allows and the grammar reads
 * as an error: the reader reads the branch a build that defines no symbol compiles, the `#else`, and says the first's
 * lines unread (the ledger's cause in
 * `knownDifferences.ts`), beside a file the grammar reads whole.
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";

import { normalizeLiveDocumentationConfig } from "@live-documentation/engine/config/liveDocumentationConfig";
import { parseLiveDoc, UNSUPPORTED_NOTE } from "@live-documentation/engine/live-docs/document";
import { readScan } from "@live-documentation/stored-form";

import { generateLiveDocs } from "./generator";

const folders: string[] = [];
afterAll(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
});

const SPLIT = ["#if NETCF", "public sealed class LoggingEvent : Base", "#else", "[Serializable]", "public sealed class LoggingEvent : Base, ISerializable", "#endif", "{", "}", ""].join("\n");
const WHOLE = ["public class Level", "{", "}", ""].join("\n");

describe("a file whose reader could not read some of its lines", () => {
  it("is said so by its doc, its stored form and the run, with those lines; a file read whole is not", async () => {
    const workspace = mkdtempSync(path.join(tmpdir(), "generator-unread-"));
    folders.push(workspace);
    writeFileSync(path.join(workspace, "LoggingEvent.cs"), SPLIT);
    writeFileSync(path.join(workspace, "Level.cs"), WHOLE);
    const quiet = { info: () => undefined, warn: () => undefined, error: () => undefined };

    const result = await generateLiveDocs({ workspaceRoot: workspace, config: normalizeLiveDocumentationConfig({}), logger: quiet, storedForm: { scanner: "live-documentation test" } });

    expect(result.unreadLines).toEqual([{ sourcePath: "LoggingEvent.cs", lines: [{ from: 2, to: 2 }] }]);
    const doc = readFileSync(path.join(workspace, ".live-documentation", "source", "LoggingEvent.cs.md"), "utf8");
    expect(doc).toContain("- Archetype: unsupported\n");
    expect(doc).toContain("- Unread Lines: 2\n");
    expect(doc).not.toContain(UNSUPPORTED_NOTE);
    const parsed = parseLiveDoc(doc);
    expect(parsed.archetype).toBe("unsupported");
    expect(parsed.unreadLines).toEqual([{ from: 2, to: 2 }]);
    expect(parsed.symbols.map((symbol) => symbol.name)).toContain("LoggingEvent");
    const wholeDoc = readFileSync(path.join(workspace, ".live-documentation", "source", "Level.cs.md"), "utf8");
    expect(wholeDoc).toContain("- Archetype: implementation\n");
    expect(wholeDoc).not.toContain("Unread Lines");
    const read = await readScan(result.storedFormBytes!);
    if (!read.ok) throw new Error(read.reason);
    expect(read.value.files.map((file) => [file.codePath, file.archetype, file.unreadLines])).toEqual([
      ["Level.cs", "implementation", undefined],
      ["LoggingEvent.cs", "unsupported", [{ from: 2, to: 2 }]]
    ]);
  });
});
