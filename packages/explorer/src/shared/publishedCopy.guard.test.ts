/** Keep every read for a published copy accountable to the same workspace boundaries. */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * One place reads the workspace for a published copy (`publishedCopy.ts`), so that its rules cannot be met by one kind
 * of copy and missed by another, as they were while a site and a single file each gathered their own. A read added
 * anywhere else in the site builder or the visualize commands fails here.
 */

const repositoryRoot = path.resolve(__dirname, "..", "..", "..", "..");

/** The modules that make a published copy, tests aside: the site builder's folder and the visualize commands. */
function copyMakers(): string[] {
  const shared = "packages/explorer/src/shared";
  const scripts = "scripts/live-documentation";
  return [
    ...readdirSync(path.join(repositoryRoot, shared)).filter((name) => name.endsWith(".ts") && !name.endsWith(".test.ts")).map((name) => `${shared}/${name}`),
    ...readdirSync(path.join(repositoryRoot, scripts)).filter((name) => /^(?:visualize.*|sample-build)\.ts$/u.test(name) && !name.endsWith(".test.ts")).map((name) => `${scripts}/${name}`)
  ].sort();
}

const textOf = (module: string): string => readFileSync(path.join(repositoryRoot, module), "utf8");

describe("what a published copy takes from a workspace", () => {
  it("is gathered by one module: no other names a reader of the workspace's scans, history or ignore rules", () => {
    // Each reads a scan from a folder, opens a history, or asks the ignore rules: the gathering module's work.
    const readers = /(?<![.\w$])(?:readLiveDocGraph|readLiveDocScan|readEstateGraph|readStoredFormGraph|readBoardWithin|realPathWithin|withNodeHistoryPack|openHistoryPack|windowHistoryPack|leftOutByIgnoreRules|gitIgnores|parseBoard)\b/gu;
    const naming: Record<string, string[]> = {};
    for (const module of copyMakers()) {
      const names = [...new Set(textOf(module).match(readers) ?? [])].sort();
      if (names.length > 0) naming[module] = names;
    }
    expect(naming).toEqual({
      "packages/explorer/src/shared/publishedCopy.ts": ["leftOutByIgnoreRules", "openHistoryPack", "parseBoard", "readBoardWithin", "readEstateGraph", "readLiveDocScan", "realPathWithin", "windowHistoryPack", "withNodeHistoryPack"]
    });
  });

  it("is read from the disk by that module alone: every other read in these modules is of the tool's own files, each for its reason", () => {
    const reads: Record<string, number> = {};
    for (const module of copyMakers()) {
      const count = textOf(module).match(/(?<![\w$])(?:readFile|readFileSync|copyFile|copyFileSync|createReadStream|\bcp)\s*\(/gu)?.length ?? 0;
      if (count > 0) reads[module] = count;
    }
    expect(reads).toEqual({
      // The Explorer's own pre-built page template and manifest shared by the site and scanner.
      "packages/explorer/src/shared/buildAssets.ts": 2,
      // Each document and the history, each from inside the workspace. The board is read by the engine's one reader of
      // board files (`readBoardWithin`), which the `board` command shares.
      "packages/explorer/src/shared/publishedCopy.ts": 3,
      // The scanning page's own pre-built styles, template body, page script, metafile, worker, and grammars.
      "packages/explorer/src/shared/scannerBuilder.ts": 6,
      // The built Explorer assets, copied into the site.
      "packages/explorer/src/shared/staticBuilder.ts": 1,
      // The Rosetta sample's own manifest, a file of this repository.
      "scripts/live-documentation/visualize-rosetta.ts": 1
    });
  });

  it("names a scan outright only where the person did, on the command line", () => {
    // `--from-stored-form <file>` is the person's own word, and is read wherever it lies (`storedFormCli.ts`).
    const naming = copyMakers().filter((module) => /(?<![.\w$])readStoredFormFile\s*\(/u.test(textOf(module)));
    expect(naming).toEqual(["scripts/live-documentation/visualize-static.ts"]);
  });
});
