/**
 * The standing run's scan of one folder, end to end, over a small folder made here: the two commands a stranger
 * types, run as child processes, and what the run reads of their output. The run learns what happened only from the
 * lines the tool prints for a person, so this holds that reading to the tool itself: a line whose wording changed
 * would leave a count at nothing here. It also holds that the scan writes nothing into the folder it maps.
 */
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { scanFolder, type ScanFacts } from "../../../scripts/real-repositories/scan";

const repoRoot = path.resolve(__dirname, "..", "..", "..");
const made: string[] = [];

/** Every file under a folder, relative, sorted: what the folder held before the scan is what it holds after. */
function filesUnder(folder: string): string[] {
  return fs.readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(folder, path.join(entry.parentPath, entry.name)).split(path.sep).join("/"))
    .sort();
}

describe("the standing run's scan of a folder", () => {
  let workspace: string;
  let before: string[];
  let facts: ScanFacts;

  beforeAll(async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "real-repositories-"));
    made.push(root);
    workspace = path.join(root, "corpus");
    fs.mkdirSync(workspace);
    const write = (name: string, bytes: string | Buffer): void => fs.writeFileSync(path.join(workspace, name), bytes);
    write(".gitignore", "left-out.txt\n");
    write("left-out.txt", "left out by the folder's own ignore file\n");
    // Windows PowerShell 5.1's own encoding of a script: UTF-16 little-endian after a byte-order mark.
    write("Tools.ps1", Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from("function Get-Thing { 1 }\r\n", "utf16le")]));
    // A script saved as Windows-1252, with an é that is not UTF-8.
    write("Cafe.sql", Buffer.from([...Buffer.from("CREATE TABLE dbo.Caf"), 0xe9, ...Buffer.from(" (a int);\n")]));
    // Zero bytes that are not UTF-16 that can be told: not text.
    write("Blob.sql", Buffer.from([0x41, 0x00, 0x00, 0x42, 0x43, 0x00]));
    write("Db.sqlproj", "<Project />\n");
    write("Program.cs", "namespace Shop { public class Program { } }\n");
    write("README.md", "# A first-class Markdown document\n");
    before = filesUnder(workspace);

    facts = await scanFolder(workspace, {
      checkout: repoRoot,
      runFolder: path.join(root, "run"),
      limits: { residentMegabytes: 8192, heapMegabytes: 2048, ceilingSeconds: 300 }
    });
  }, 180_000);

  afterAll(() => {
    for (const folder of made) fs.rmSync(folder, { recursive: true, force: true });
  });

  it("finishes, and writes nothing into the folder", () => {
    expect(facts.error).toBeUndefined();
    expect(facts.ending).toBe("finished");
    expect(facts.exitCode).toBe(0);
    expect(filesUnder(workspace)).toEqual(before);
  });

  it("counts what the leave-out preview keeps and leaves out, by the folder's own ignore file", () => {
    expect(facts.leaveOut).toMatchObject({ kept: 7, leftOut: 1, ignoreFiles: 1 });
    expect(facts.leaveOut?.byRule).toContainEqual({ rule: "the list's lines", files: 1, folders: 0 });
  });

  it("reads the files the scan took up and the stored form holds, Markdown document included", () => {
    expect(facts.processed).toBe(7);
    expect(facts.mapped).toBe(7);
    expect(facts.couldNotMap).toEqual([]);
    expect(facts.couldNotRead).toEqual([]);
  });

  it("reads which rule read each file's text, from the lines the tool prints", () => {
    expect(facts.readings).toMatchObject({ utf16: 1, windows1252: 1 });
    expect(facts.readings?.notText.map((file) => file.path)).toEqual(["Blob.sql"]);
    expect(facts.readings?.notText[0].reason.text).not.toBe("");
  });

  it("reads the tool's own count of the kinds no reader reads", () => {
    expect(facts.unsupportedKinds).toEqual(expect.arrayContaining([{ kind: ".sqlproj", files: 1 }, { kind: ".gitignore", files: 1 }]));
  });

  it("counts the stored form by kind, the UTF-16 script's function among its symbols", () => {
    expect(facts.kinds).toEqual(expect.arrayContaining([
      { kind: ".md", files: 1, withSymbols: 1, dependencyLines: 0, linkedLines: 0, withUnreadLines: 0 },
      { kind: ".ps1", files: 1, withSymbols: 1, dependencyLines: 0, linkedLines: 0, withUnreadLines: 0 },
      { kind: ".sql", files: 2, withSymbols: 1, dependencyLines: 0, linkedLines: 0, withUnreadLines: 0 },
      { kind: ".cs", files: 1, withSymbols: 1, dependencyLines: 0, linkedLines: 0, withUnreadLines: 0 }
    ]));
  });

  it("measures time and, on Linux, the peak memory of the scan", () => {
    expect(facts.wallSeconds).toBeGreaterThan(0);
    if (process.platform === "linux") {
      expect(facts.peakResidentBytes).toBeGreaterThan(20 * 1048576);
    }
  });
});
