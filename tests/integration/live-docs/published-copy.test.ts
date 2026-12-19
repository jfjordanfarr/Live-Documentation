/**
 * What a published copy takes from a workspace, held over invented workspaces: a site (`buildStaticExplorer`) and a
 * single-file copy are made from one gathering (`publishedCopy.ts`), which reads nothing through a link that leads
 * out of the workspace, reads a document only where today's ignore rules keep it, and gives an account of what the
 * copy carries.
 *
 * @remarks
 * Each of the link cases published another folder's contents until 2026-12-16, when it was measured: a board's `From`
 * that was a link to another project, a workspace whose output folder was such a link, and a board file that was such
 * a link (its first line was quoted in the error). So was a document that an ignore file left out only after the scan
 * was made. Every case plants a name that must not appear and searches every byte written and every line said.
 */
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterAll, describe, expect, it } from "vitest";

import { DEFAULT_LIVE_DOCUMENTATION_CONFIG, normalizeLiveDocumentationConfig, type LiveDocumentationConfigInput } from "@live-documentation/engine/config/liveDocumentationConfig";
import { deriveEstateGraph } from "@live-documentation/engine/live-docs/estateGraph";
import { readLiveDocGraph } from "@live-documentation/engine/live-docs/graphFiles";

import { accountLines, gatherPublishedCopy } from "../../../packages/explorer/src/shared/publishedCopy";
import { buildStaticExplorer, type BuildStaticExplorerResult } from "../../../packages/explorer/src/shared/staticBuilder";
import { generateLiveDocs } from "../../../packages/generator/src/generator";

const posix = process.platform !== "win32";
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "published-copy-"));
afterAll(() => {
  fs.rmSync(scratch, { recursive: true, force: true });
});

let counter = 0;
const folder = (): string => {
  const made = path.join(scratch, `case-${counter++}`);
  fs.mkdirSync(made);
  return made;
};

const write = (root: string, files: Record<string, string>): void => {
  for (const [relative, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, relative)), { recursive: true });
    fs.writeFileSync(path.join(root, relative), text);
  }
};

const configOf = (extra: LiveDocumentationConfigInput = {}) => normalizeLiveDocumentationConfig({ ...DEFAULT_LIVE_DOCUMENTATION_CONFIG, ...extra });
const quiet = { info: () => {}, warn: () => {}, error: () => {} };

/** Scans a folder as the scan command does, with the default configuration. */
async function scan(root: string): Promise<void> {
  await generateLiveDocs({ workspaceRoot: root, config: configOf(), logger: quiet as never });
}

/** A board whose things each come from a folder. */
function boardOf(things: Array<[name: string, from: string]>): string {
  return [
    "# Board", "", "## Metadata", "- Layer: 3", "", "## Authored", "### Purpose", "An invented estate.", "", "### Notes", "None.", "", "## Declared", "", "### Things", "",
    ...things.flatMap(([name, from]) => [`#### \`${name}\``, "- Kind: service", `- From: \`${from}\``, ""]),
    "### Connections", "_No connections declared_", "", "## Layout",
    ...things.map(([name], index) => `- \`${name}\` at ${1 + index * 3}, 1`), ""
  ].join("\n");
}

/**
 * A document whose body is marked. A scan holds a document's headings and its first paragraph itself, so the mark
 * stands further down, in what only a copy's own reading of the whole text carries.
 */
const documentOf = (title: string, mark: string): string => `# ${title}\n\nAn opening paragraph.\n\n## Detail\n\nA second paragraph.\n\n${mark}\n`;

/** Every byte under a folder, as one text, for a search. */
function everyByteUnder(root: string): string {
  let all = "";
  for (const entry of fs.readdirSync(root, { withFileTypes: true, recursive: true })) {
    if (entry.isFile()) all += fs.readFileSync(path.join(entry.parentPath, entry.name), "latin1");
  }
  return all;
}

/** A static site of a workspace, with no client bundle built: what is under test is what it takes from the workspace. */
async function site(workspaceRoot: string, config: LiveDocumentationConfigInput = {}, history: { rule: "all" | "none" } | "as a site decides" = { rule: "none" }): Promise<{ bytes: string; said: string; result: BuildStaticExplorerResult }> {
  const output = path.join(folder(), "site");
  const said: string[] = [];
  const result = await buildStaticExplorer({
    workspaceRoot,
    outputDir: output,
    config: configOf(config),
    ...(history === "as a site decides" ? {} : { history }),
    prebuiltAssets: { outDir: folder(), htmlTemplate: "" },
    logger: { log: (line: string) => said.push(line), error: (line: string) => said.push(line) }
  });
  return { bytes: everyByteUnder(output), said: said.join("\n"), result };
}

/** Another project beside the workspaces, with a scan of its own and a file no workspace may publish. */
function otherProject(): { root: string; secret: string } {
  const root = path.join(folder(), "other-project");
  write(root, { "src/OutsideMarkerFile.ts": "/** Another project. */\nexport const OutsideMarkerSymbol = 1;\n" });
  const secret = path.join(path.dirname(root), "secret.txt");
  fs.writeFileSync(secret, "CREDENTIAL-MARKER-LINE\nmore\n");
  return { root, secret };
}

describe.skipIf(!posix)("a published copy reads nothing through a link that leads out of the workspace", () => {
  it("not a folder its board names: the other project's scan stays out, and the build says the folder was not read", async () => {
    const other = otherProject();
    await scan(other.root);
    const workspace = path.join(folder(), "estate");
    write(workspace, { "app/src/kept.ts": "export const kept = 1;\n", "board.md": boardOf([["app", "app"], ["partner", "partner"]]) });
    fs.symlinkSync(other.root, path.join(workspace, "partner"));
    await scan(path.join(workspace, "app"));

    const built = await site(workspace, { board: "board.md" });
    expect(built.bytes).not.toContain("OutsideMarker");
    expect(built.said).not.toContain("OutsideMarker");
    expect(built.result.account.scans).toEqual([{ folder: "app", files: 1 }]);
    expect(built.result.account.notRead).toEqual(["the folder partner is a link that leads out of the workspace and is not read"]);
    expect(built.said).toContain("Not read: the folder partner is a link that leads out of the workspace and is not read");

    // A folder inside the workspace whose scan is such a link is passed over the same way, and said.
    fs.rmSync(path.join(workspace, "partner"));
    write(workspace, { "partner/src/own.ts": "export const own = 1;\n" });
    fs.symlinkSync(path.join(other.root, ".live-documentation"), path.join(workspace, "partner", ".live-documentation"));
    const again = await site(workspace, { board: "board.md" });
    expect(again.bytes).not.toContain("OutsideMarker");
    expect(again.result.account.notRead).toEqual(["the scan of partner is reached through a link that leads out of that folder and is not read"]);
  });

  it("not the board file: the copy is refused, a site and a single file alike, and nothing of the file is said", async () => {
    const other = otherProject();
    const workspace = path.join(folder(), "ws");
    write(workspace, { "src/kept.ts": "export const kept = 1;\n" });
    fs.symlinkSync(other.secret, path.join(workspace, "board.md"));
    await scan(workspace);

    const refusal = await site(workspace, { board: "board.md" }).then(() => "built", (error: Error) => error.message);
    expect(refusal).toContain(`Board "board.md" is a link that leads out of the workspace, and is not read.`);
    expect(refusal).not.toContain("CREDENTIAL");
    // As the single-file copy asks: a scan named outright, a board from the workspace, no documents.
    const graph = await readLiveDocGraph({ workspaceRoot: workspace, config: configOf() });
    const single = await gatherPublishedCopy({ workspaceRoot: workspace, config: configOf(), graph, boardPath: "board.md", history: { rule: "none" }, documents: false })
      .then(() => "gathered", (error: Error) => error.message);
    expect(single).toContain("is a link that leads out of the workspace");
    expect(single).not.toContain("CREDENTIAL");
  });

  it("not the workspace's own scan: a site is refused, and so is every command that reads the folder's scan", async () => {
    const other = otherProject();
    await scan(other.root);
    const workspace = path.join(folder(), "ws");
    write(workspace, { "src/kept.ts": "export const kept = 1;\n" });
    fs.symlinkSync(path.join(other.root, ".live-documentation"), path.join(workspace, ".live-documentation"));

    const refusal = await site(workspace).then(() => "built", (error: Error) => error.message);
    expect(refusal).toMatch(/is reached through a link that leads out of .*, so it is another folder's scan and is not read as this one's/u);
    expect(refusal).not.toContain("OutsideMarker");
    await expect(readLiveDocGraph({ workspaceRoot: workspace, config: configOf() })).rejects.toThrow(/another folder's scan/u);
    // Named outright, the same scan is the person's own word, and a copy of it carries it.
    const named = await readLiveDocGraph({ workspaceRoot: other.root, config: configOf() });
    const copy = await gatherPublishedCopy({ config: configOf(), graph: named, documents: false });
    expect(Object.keys(copy.graph.files)).toEqual(["src/OutsideMarkerFile.ts"]);
    expect(copy.account.scanNamedOutright).toBe(true);
  });

  it("not the history: it is left out and said where none was asked for, and the copy is refused where one was", async () => {
    const other = otherProject();
    write(other.root, { ".live-documentation/history/history.fpk": "OUTSIDE-HISTORY-MARKER" });
    const workspace = path.join(folder(), "ws");
    write(workspace, { "src/kept.ts": "export const kept = 1;\n" });
    await scan(workspace);
    fs.symlinkSync(path.join(other.root, ".live-documentation", "history"), path.join(workspace, ".live-documentation", "history"));

    const byDefault = await site(workspace, {}, "as a site decides");
    expect(byDefault.bytes).not.toContain("OUTSIDE-HISTORY-MARKER");
    expect(byDefault.result.account.history).toBeUndefined();
    expect(byDefault.result.account.notRead).toEqual(["the history at .live-documentation/history/history.fpk is reached through a link that leads out of the workspace and is not carried"]);
    const asked = await site(workspace, {}, { rule: "all" }).then(() => "built", (error: Error) => error.message);
    expect(asked).toContain("is reached through a link that leads out of the workspace, so it is another folder's history and is not exported");
  });

  it("not a document: one reached through a link out is counted and not read", async () => {
    const other = otherProject();
    write(other.root, { "docs/plan.md": documentOf("Plan", "OUTSIDE-DOCUMENT-BODY-MARKER") });
    const workspace = path.join(folder(), "ws");
    write(workspace, { "src/kept.ts": "export const kept = 1;\n", "docs/inside.md": documentOf("Inside", "INSIDE-DOCUMENT-BODY") });
    fs.symlinkSync(path.join(other.root, "docs", "plan.md"), path.join(workspace, "docs", "plan.md"));
    // The link stands inside the workspace when the scan is made, so the scan holds its path; then it is pointed out.
    fs.rmSync(path.join(workspace, "docs", "plan.md"));
    write(workspace, { "docs/plan.md": "# Plan\n\nA plan of the workspace's own.\n" });
    await scan(workspace);
    fs.rmSync(path.join(workspace, "docs", "plan.md"));
    fs.symlinkSync(path.join(other.root, "docs", "plan.md"), path.join(workspace, "docs", "plan.md"));

    const built = await site(workspace);
    expect(built.bytes).toContain("INSIDE-DOCUMENT-BODY");
    expect(built.bytes).not.toContain("OUTSIDE-DOCUMENT-BODY-MARKER");
    expect(built.result.account.documents).toMatchObject({ carried: 1, outsideTheWorkspace: 1 });
    expect(built.said).toContain("1 lead out of the workspace and were not read");
  });
});

describe("a published copy carries what its scans hold and today's rules keep", () => {
  it("leaves out a folder's own scan that lies inside the workspace's scan, whatever the board names, and says so", async () => {
    const workspace = path.join(folder(), "ws");
    write(workspace, {
      ".gitignore": "private/\n",
      "src/kept.ts": "export const kept = 1;\n",
      "private/LeftOutMarkerFile.ts": "export const LeftOutMarkerSymbol = 1;\n",
      "board.md": boardOf([["app", "src"], ["vault", "private"]])
    });
    await scan(path.join(workspace, "private"));
    await scan(workspace);

    const built = await site(workspace, { board: "board.md" });
    expect(built.bytes).not.toContain("LeftOutMarker");
    expect(built.result.account.scans.map((each) => each.folder)).toEqual([""]);
    expect(built.result.account.notRead).toEqual(["the scan at private lies inside the scan at the workspace root and is not read; a scan never lies inside another scan"]);
  });

  it("carries each folder an estate's board names, scanned one by one, counts each, and reads each folder's documents by that folder's own ignore rules", async () => {
    const workspace = path.join(folder(), "estate");
    write(workspace, {
      // The folder above ignores one of them, as a folder of sibling checkouts does: the board names it all the same.
      ".gitignore": "vault/\n",
      "app/src/kept.ts": "export const kept = 1;\n",
      "vault/src/held.ts": "export const NamedByTheBoard = 1;\n",
      "vault/notes/kept.md": documentOf("Kept", "VAULT-DOCUMENT-KEPT-BODY"),
      "vault/notes/later.md": documentOf("Later", "VAULT-DOCUMENT-IGNORED-LATER-BODY"),
      "board.md": boardOf([["app", "app"], ["vault", "vault"]])
    });
    await scan(path.join(workspace, "app"));
    await scan(path.join(workspace, "vault"));
    // After its scan, the vault's own ignore file leaves one document out.
    write(workspace, { "vault/.gitignore": "notes/later.md\n" });

    const built = await site(workspace, { board: "board.md" });
    expect(built.result.account.scans).toEqual([{ folder: "app", files: 1 }, { folder: "vault", files: 3 }]);
    expect(built.said).toContain("Scans: app (1 file), vault (3 files)");
    expect(built.bytes).toContain("NamedByTheBoard");
    expect(built.bytes).toContain("VAULT-DOCUMENT-KEPT-BODY");
    expect(built.bytes).not.toContain("VAULT-DOCUMENT-IGNORED-LATER-BODY");
    expect(built.result.account.documents).toMatchObject({ carried: 1, ignoredSinceTheScan: 1 });
  });

  it("asks the supplied list before bringing a linked document back from disk, including case-dependent exceptions", async () => {
    const workspaceRoot = path.join(folder(), "mixed");
    write(workspaceRoot, {
      "app.ts": "/** See [the guide](./docs/Guide.md). */\n\nexport function hello() {}\n",
      "docs/Guide.md": documentOf("Guide", "FULL-CASE-TEST-BODY"),
      "README.md": documentOf("Readme", "KEPT-README")
    });
    const config = configOf({ exclude: ["docs/**"] });
    await generateLiveDocs({ workspaceRoot, config, logger: quiet as never });
    const gather = async (list: string, ignoreCase?: boolean) => {
      const copy = await gatherPublishedCopy({ workspaceRoot, config, documents: true, leaveOut: { list, ignoreCase } });
      expect(copy.bundledMarkdown["README.md"]).toContain("KEPT-README");
      expect(copy.graph.files["docs/Guide.md"]).toBeUndefined();
      return JSON.stringify(copy.bundledMarkdown);
    };
    const pattern = "docs/guide.md\n";
    const exception = "docs/*.md\n!" + pattern;
    expect(await gather(pattern, false)).toContain("FULL-CASE-TEST-BODY");
    expect(await gather(pattern, true)).not.toContain("FULL-CASE-TEST-BODY");
    expect(await gather(exception, true)).toContain("FULL-CASE-TEST-BODY");
    expect(await gather(exception, false)).not.toContain("FULL-CASE-TEST-BODY");
    for (const list of [pattern, exception]) expect(await gather(list)).not.toContain("FULL-CASE-TEST-BODY");

    const graph = await readLiveDocGraph({ workspaceRoot, config });
    const copy = await gatherPublishedCopy({
      workspaceRoot, config, graph, documents: true,
      leftOut: [{ reason: "leave-out list, folders not looked inside", count: 1, detail: "1 folder" }]
    });
    expect(copy.bundledMarkdown["docs/Guide.md"]).toBeUndefined();
    expect(copy.bundledMarkdown["README.md"]).toContain("KEPT-README");
    expect(accountLines(copy.account).join("\n")).toContain("Repeat --leave-out");
  });

  it("does not read a document that an ignore file leaves out after the scan was made, and counts it", async () => {
    const workspace = path.join(folder(), "ws");
    write(workspace, { "src/kept.ts": "export const kept = 1;\n", "notes/plan.md": documentOf("Plan", "DRIFT-DOCUMENT-BODY-MARKER"), "README.md": documentOf("Readme", "README-BODY") });
    await scan(workspace);
    const before = await site(workspace);
    expect(before.bytes).toContain("DRIFT-DOCUMENT-BODY-MARKER");
    expect(before.result.account.documents).toEqual({ carried: 2, outsideTheScan: 0, ignoredSinceTheScan: 0, outsideTheWorkspace: 0, unreadable: 0 });

    write(workspace, { ".gitignore": "notes/\n" });
    const after = await site(workspace);
    expect(after.bytes).toContain("README-BODY");
    expect(after.bytes).not.toContain("DRIFT-DOCUMENT-BODY-MARKER");
    expect(after.result.account.documents).toEqual({ carried: 1, outsideTheScan: 0, ignoredSinceTheScan: 1, outsideTheWorkspace: 0, unreadable: 0 });
    expect(after.said).toContain("Bundled 1 documents; 1 document of the scan is left out by an ignore rule today and was not read (scan again to take it off the map)");
  });

  it("preserves per-folder ignore boundaries when gathering documents for a supplied joined EstateGraph", async () => {
    const workspace = path.join(folder(), "estate-direct");
    write(workspace, {
      "alpha/src/index.ts": "export const alpha = 1;\n",
      "alpha/docs/kept.md": documentOf("Alpha Kept", "ALPHA-KEPT-DOC-BODY"),
      "beta/src/index.ts": "export const beta = 2;\n",
      "beta/docs/kept.md": documentOf("Beta Kept", "BETA-KEPT-DOC-BODY"),
      "beta/docs/later.md": documentOf("Beta Later", "BETA-IGNORED-LATER-BODY")
    });
    await scan(path.join(workspace, "alpha"));
    await scan(path.join(workspace, "beta"));
    write(workspace, { "beta/.gitignore": "docs/later.md\n" });

    const alphaGraph = await readLiveDocGraph({ workspaceRoot: path.join(workspace, "alpha"), config: configOf() });
    const betaGraph = await readLiveDocGraph({ workspaceRoot: path.join(workspace, "beta"), config: configOf() });
    const joined = deriveEstateGraph([
      { folder: "alpha", graph: alphaGraph },
      { folder: "beta", graph: betaGraph }
    ], { root: ".live-documentation" });

    const copy = await gatherPublishedCopy({
      workspaceRoot: workspace,
      config: configOf(),
      graph: joined,
      documents: true,
      history: { rule: "none" }
    });
    expect(copy.account.scans).toEqual([
      { folder: "alpha", files: 2 },
      { folder: "beta", files: 3 }
    ]);
    expect(Object.keys(copy.bundledMarkdown).sort()).toEqual(["alpha/docs/kept.md", "beta/docs/kept.md"]);
    expect(JSON.stringify(copy.bundledMarkdown)).toContain("ALPHA-KEPT-DOC-BODY");
    expect(JSON.stringify(copy.bundledMarkdown)).toContain("BETA-KEPT-DOC-BODY");
    expect(JSON.stringify(copy.bundledMarkdown)).not.toContain("BETA-IGNORED-LATER-BODY");
    expect(copy.account.documents).toMatchObject({ carried: 2, ignoredSinceTheScan: 1 });
  });

  it("gives its account in lines: the scans with their files, the board, the documents and the history", async () => {
    const workspace = path.join(folder(), "ws");
    write(workspace, { "src/kept.ts": "export const kept = 1;\n", "src/other.ts": "export const other = 1;\n", "README.md": "# Readme\n" });
    await scan(workspace);
    const built = await site(workspace);
    expect(accountLines(built.result.account)).toEqual(["Scans: the workspace root (3 files)", "Bundled 1 documents", "History: none"]);
    expect(accountLines({ ...built.result.account, board: "board.md", notRead: ["the folder x is a link that leads out of the workspace and is not read"], history: { commits: 2, authors: true }, documents: { carried: 4, outsideTheScan: 2, ignoredSinceTheScan: 0, outsideTheWorkspace: 0, unreadable: 1 } })).toEqual([
      "Scans: the workspace root (3 files)",
      "Not read: the folder x is a link that leads out of the workspace and is not read",
      "Board: board.md",
      "Left 2 linked documents out of the bundle: the scan does not hold them.",
      "Bundled 4 documents; 1 document could not be read",
      "History: 2 commits, with their authors' names"
    ]);
  });
});
