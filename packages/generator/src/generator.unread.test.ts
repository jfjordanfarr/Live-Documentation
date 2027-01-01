/**
 * A file whose reader could not read some of its lines says so, in the stored form, exported Markdown, and the run's
 * result, by name and by line (2026-12-04): a C# file the grammar cannot follow is never shown as one that declares
 * nothing.
 */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";

import { normalizeLiveDocumentationConfig } from "@live-documentation/engine/config/liveDocumentationConfig";
import { parseLiveDoc, UNSUPPORTED_NOTE } from "@live-documentation/engine/live-docs/document";
import { readScan } from "@live-documentation/stored-form";

import { generateLiveDocs } from "./generator";
import { renderStoredFileMarkdown } from "./storedFormExport";

const folders: string[] = [];
afterAll(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
});

const SPLIT = ["#if NETCF", "public sealed class LoggingEvent : Base", "#else", "[Serializable]", "public sealed class LoggingEvent : Base, ISerializable", "#endif", "{", "}", ""].join("\n");
const WHOLE = ["public class Level", "{", "}", ""].join("\n");

describe("a file whose reader could not read some of its lines", () => {
  it("is said so by its stored form, exported Markdown, and the run, with those lines; a file read whole is not", async () => {
    const workspace = mkdtempSync(path.join(tmpdir(), "generator-unread-"));
    folders.push(workspace);
    writeFileSync(path.join(workspace, "LoggingEvent.cs"), SPLIT);
    writeFileSync(path.join(workspace, "Level.cs"), WHOLE);
    const quiet = { info: () => undefined, warn: () => undefined, error: () => undefined };

    const result = await generateLiveDocs({ workspaceRoot: workspace, config: normalizeLiveDocumentationConfig({}), logger: quiet, storedForm: { scanner: "live-documentation test" } });

    expect(result.unreadLines).toEqual([{ sourcePath: "LoggingEvent.cs", lines: [{ from: 2, to: 2 }] }]);
    const read = await readScan(result.storedFormBytes);
    if (!read.ok) throw new Error(read.reason);
    expect(read.value.files.map((file) => [file.codePath, file.archetype, file.unreadLines])).toEqual([
      ["Level.cs", "implementation", undefined],
      ["LoggingEvent.cs", "implementation", [{ from: 2, to: 2 }]]
    ]);

    const loggingStored = read.value.files.find((f) => f.codePath === "LoggingEvent.cs")!;
    const wholeStored = read.value.files.find((f) => f.codePath === "Level.cs")!;
    const doc = renderStoredFileMarkdown(loggingStored, { root: read.value.head.root, extension: ".md" });
    expect(doc).toContain("- Archetype: implementation\n");
    expect(doc).toContain("- Unread Lines: 2\n");
    expect(doc).not.toContain(UNSUPPORTED_NOTE);
    const parsed = parseLiveDoc(doc);
    expect(parsed.archetype).toBe("implementation");
    expect(parsed.unreadLines).toEqual([{ from: 2, to: 2 }]);
    expect(parsed.symbols.map((symbol) => symbol.name)).toContain("LoggingEvent");

    const wholeDoc = renderStoredFileMarkdown(wholeStored, { root: read.value.head.root, extension: ".md" });
    expect(wholeDoc).toContain("- Archetype: implementation\n");
    expect(wholeDoc).not.toContain("Unread Lines");
  });
});
