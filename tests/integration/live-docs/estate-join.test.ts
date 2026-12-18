/**
 * Several folders' scans joined, asked the two ways a person can ask: on the scanning page, which keeps each folder's
 * scan as its own bytes and joins them when it opens them, and at the command line, which reads the scans a board's
 * things name. There is one join, the engine's, and this holds both to it on real scans: the same graph, the same list
 * of links the join made, the same list of names it could not join, and the same facts of each scan.
 *
 * @remarks
 * It also holds what a join must never do. A scan says what it left out as a count and never a path; joined to a
 * second scan, it still does, and nothing the second scan holds is drawn to what the first withheld. A saved copy of
 * several folders carries each scan's bytes as the folder's own file has them, one block to a folder, and no block
 * holds a line of another's. A board that is a link to a file outside the workspace is not read by the command.
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { normalizeLiveDocumentationConfig, storedFormPath } from "@live-documentation/engine/config/liveDocumentationConfig";
import { parseBoard } from "@live-documentation/engine/live-docs/board";
import { scanTagOf, type EstateGraph } from "@live-documentation/engine/live-docs/estateGraph";
import { readEstateGraph, readLiveDocScan } from "@live-documentation/engine/live-docs/graphFiles";
import { emptyGitConfigFile } from "@live-documentation/engine/live-docs/history/git";
import { connectionsToLeftOut } from "@live-documentation/engine/live-docs/leftOutPaths";
import { generateLiveDocs } from "@live-documentation/generator/generator";
import { readScan, textOfScan } from "@live-documentation/stored-form";

import { base64ToBytes, fillCopyScans, hydrateEstate, type HydratedEstate, type NamedStoredScan } from "../../../packages/explorer/src/client/stored-scan";
import { gatherPublishedCopy } from "../../../packages/explorer/src/shared/publishedCopy";
import { copyFixture } from "../../../scripts/oracle/fixture";
import { LEAVE_OUT_LIST, PLANTED_PATH_NAMES, writeLeftOutFixture } from "./left-out-fixture";

const REPOSITORY = path.resolve(__dirname, "..", "..", "..");
const ESTATE = path.resolve(__dirname, "../programs/csharp/estate");
const TSX_CLI = path.join(REPOSITORY, "node_modules", "tsx", "dist", "cli.mjs");
const TSCONFIG = path.join(REPOSITORY, "tsconfig.base.json");
const GENERATE = path.join(REPOSITORY, "scripts", "live-documentation", "generate.ts");
const BOARD = path.join(REPOSITORY, "scripts", "live-documentation", "board.ts");
const CONFIG = normalizeLiveDocumentationConfig();
const quiet = { info: () => undefined, warn: () => undefined, error: (message: string) => console.error(message) };

/** A command line script's exit and what it printed, its standard output and its error apart. */
function run(script: string, args: string[], cwd: string): { status: number; stdout: string; stderr: string } {
  const result = spawnSync(process.execPath, [TSX_CLI, "--tsconfig", TSCONFIG, script, ...args], {
    cwd, encoding: "utf8", env: { ...process.env, GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: emptyGitConfigFile() }
  });
  if (result.error) throw result.error;
  return { status: result.status ?? 1, stdout: result.stdout ?? "", stderr: result.stderr ?? "" };
}

/** The scan a folder's own scan left on disk, as the page is handed it: the folder's name and the file's bytes. */
const scanOnDisk = (workspace: string, folderName: string): NamedStoredScan =>
  ({ folderName, bytes: new Uint8Array(fs.readFileSync(storedFormPath(path.join(workspace, folderName), CONFIG))) });

const sha256 = (bytes: Uint8Array): string => createHash("sha256").update(bytes).digest("hex");

/** The first folder of a path from the estate's root: the scan the file is of. */
const scanOf = (file: string): string => file.slice(0, file.indexOf("/"));

/** The graph of a reading without the join's own lists, as the page's bundle holds it. */
function graphAlone(estate: EstateGraph): Pick<EstateGraph, "root" | "files"> {
  return { root: estate.root, files: estate.files };
}

/** What both ways of asking gave for one estate: the page's opening of the scans, and the command line's reading of the board the page wrote. */
interface BothWays {
  workspace: string;
  page: HydratedEstate;
  reading: Awaited<ReturnType<typeof readEstateGraph>>;
}

/** Opens `folders`' scans as the page does, writes the board the page made into the workspace, and reads the estate from it as the command line does. */
async function askBothWays(workspace: string, folders: readonly string[]): Promise<BothWays> {
  const page = await hydrateEstate(folders.map((folder) => scanOnDisk(workspace, folder)));
  const boardText = page.bundle.board!.text;
  fs.writeFileSync(path.join(workspace, "board.md"), boardText, "utf8");
  const reading = await readEstateGraph({ workspaceRoot: workspace, config: CONFIG, board: parseBoard(boardText), boardPath: "board.md" });
  return { workspace, page, reading };
}

const made: string[] = [];
afterAll(() => {
  for (const folder of made) fs.rmSync(folder, { recursive: true, force: true });
});

describe("the estate sample, each folder scanned alone and the scans joined", () => {
  const FOLDERS = ["Contracts", "Gateway", "Hub", "Oracle", "Other", "PaymentService", "Portal", "SqlServer"];
  let both: BothWays;

  beforeAll(async () => {
    const workspace = copyFixture(ESTATE, "estate-join-");
    made.push(workspace);
    // The page is handed folders by name, so the two database folders stand beside the rest, as a person adds them.
    for (const database of ["Oracle", "SqlServer"]) fs.renameSync(path.join(workspace, "Database", database), path.join(workspace, database));
    fs.rmSync(path.join(workspace, "Database"), { recursive: true });
    fs.rmSync(path.join(workspace, "board.md"));
    // A second listener on the hub's address, in a folder of its own: one name with two answers.
    fs.mkdirSync(path.join(workspace, "Other"));
    fs.writeFileSync(path.join(workspace, "Other", "App.config"), `${fs.readFileSync(path.join(workspace, "Hub", "App.config"), "utf8")}\n<!-- a second listener on the same address -->\n`, "utf8");
    for (const folder of FOLDERS) {
      const result = await generateLiveDocs({ workspaceRoot: path.join(workspace, folder), config: CONFIG, logger: quiet });
      expect(result.failed, folder).toEqual([]);
    }
    both = await askBothWays(workspace, FOLDERS);
  }, 600_000);

  it("gives the page and the command line one graph, one list of joined links and one list of names left unjoined", () => {
    const { page, reading } = both;
    expect(reading.issues).toEqual([]);
    expect([...reading.scans].sort()).toEqual(FOLDERS);
    expect(page.bundle.graph).toEqual(graphAlone(reading.graph));
    expect(page.joined).toEqual(reading.graph.joined);
    expect(page.unjoined).toEqual(reading.graph.unjoined);
    expect(page.bundle.scans).toEqual(reading.graph.scans);
    // Not an agreement of two empty lists: the sample's remote calls are joined, and the doubled listener is not.
    expect(page.joined.length).toBeGreaterThan(5);
    expect(page.joined).toContainEqual(expect.objectContaining({ from: "Hub/App.config", to: "PaymentService/App.config" }) as unknown);
    expect(page.joined).toContainEqual(expect.objectContaining({ from: "SqlServer/dbo.usp_PostPayment.sql", to: "Oracle/CENTRAL.ACCOUNT.sql" }) as unknown);
    expect(page.unjoined).toContainEqual(expect.objectContaining({ file: "Gateway/Web.config", candidates: ["Hub/App.config", "Other/App.config"] }) as unknown);
  });

  it("gives the same answer whatever order the folders were added in", async () => {
    const reversed = await hydrateEstate([...FOLDERS].reverse().map((folder) => scanOnDisk(both.workspace, folder)));
    expect(reversed.bundle.graph).toEqual(both.page.bundle.graph);
    expect(reversed.joined).toEqual(both.page.joined);
    expect(reversed.unjoined).toEqual(both.page.unjoined);
    expect(reversed.bundle.scans).toEqual(both.page.bundle.scans);
  });

  it("marks every link between two scans as the join's, and no link inside one scan", () => {
    const edges = Object.values(both.page.bundle.graph.files).flatMap((file) => file.edges.filter((edge) => edge.to !== undefined).map((edge) => ({ from: file.codePath, to: edge.to!, across: edge.across })));
    const between = edges.filter((edge) => scanOf(edge.from) !== scanOf(edge.to));
    const within = edges.filter((edge) => scanOf(edge.from) === scanOf(edge.to));
    expect(between.length).toBe(both.page.joined.length);
    expect(between.filter((edge) => edge.across !== true)).toEqual([]);
    expect(within.length).toBeGreaterThan(0);
    expect(within.filter((edge) => edge.across !== undefined)).toEqual([]);
  });

  it("leaves each folder's own scan as it was: the file on disk still holds no link to another folder", async () => {
    for (const folder of FOLDERS) {
      const scan = await readScan(scanOnDisk(both.workspace, folder).bytes);
      if (!scan.ok) throw new Error(scan.reason);
      const text = textOfScan(scan.value);
      for (const other of FOLDERS.filter((each) => each !== folder)) expect(text, `${folder}'s scan names ${other}`).not.toContain(`${other}/`);
    }
  });

  it("prints from the board command each scan with its files, the links joined, and in --json the lists themselves", () => {
    const { workspace, reading } = both;
    const asJson = run(BOARD, ["board.md", "--workspace", workspace, "--json"], workspace);
    expect(asJson.status, asJson.stderr).toBe(0);
    const printed = JSON.parse(asJson.stdout) as { scans: unknown; joined: unknown; unjoined: unknown };
    expect(printed.scans).toEqual(reading.graph.scans);
    expect(printed.joined).toEqual(reading.graph.joined);
    expect(printed.unjoined).toEqual(reading.graph.unjoined);

    const asText = run(BOARD, ["board.md", "--workspace", workspace], workspace);
    expect(asText.status, asText.stderr).toBe(0);
    const scans = reading.graph.scans.map((scan) => `${scan.folder} (${scan.files} file${scan.files === 1 ? "" : "s"})`).join(", ");
    expect(asText.stdout).toContain(`Scans (${FOLDERS.length}): ${scans}`);
    expect(asText.stdout).toContain(`Joined between scans: ${reading.graph.joined!.length} links`);
  });

  it("computes the same 8-character scanHash across page, CLI estate reader, and published copy, distinct from a lone scan, and never exposes full hashes in scans[]", async () => {
    const namesByFolder = Object.fromEntries(await Promise.all(FOLDERS.map(async (folder) => {
      const scan = await readScan(scanOnDisk(both.workspace, folder).bytes);
      if (!scan.ok) throw new Error(scan.reason);
      return [folder, scan.value.name] as const;
    })));
    const expectedEstateTag = scanTagOf(FOLDERS.map((folder) => ({ folder, name: namesByFolder[folder] })));
    expect(expectedEstateTag).toMatch(/^[0-9a-f]{8}$/u);

    // Multi-scan estate tag agrees across page hydration, CLI estate reading, and published copy gathering, regardless of input order.
    expect(both.page.bundle.scanHash).toBe(expectedEstateTag);
    expect(both.reading.graph.scanHash).toBe(expectedEstateTag);
    const estateCopy = await gatherPublishedCopy({
      workspaceRoot: both.workspace,
      config: CONFIG,
      boardPath: "board.md",
      documents: false
    });
    expect(estateCopy.scanHash).toBe(expectedEstateTag);
    const reversed = await hydrateEstate([...FOLDERS].reverse().map((folder) => scanOnDisk(both.workspace, folder)));
    expect(reversed.bundle.scanHash).toBe(expectedEstateTag);

    // Lone scan at its own root takes the first 8 hex characters of its scan name across every reader,
    // distinct from both the multi-scan estate tag and a prefixed single-folder tag.
    const loneName = namesByFolder.Gateway;
    const expectedLoneTag = loneName.slice(0, 8);
    const loneDir = path.join(both.workspace, "Gateway");
    const loneCli = await readLiveDocScan({ workspaceRoot: loneDir, config: CONFIG });
    const lonePage = await hydrateEstate([scanOnDisk(both.workspace, "Gateway")]);
    const loneCopy = await gatherPublishedCopy({ workspaceRoot: loneDir, config: CONFIG, documents: false });
    expect(loneCli.scanHash).toBe(expectedLoneTag);
    expect(lonePage.bundle.scanHash).toBe(expectedLoneTag);
    expect(loneCopy.scanHash).toBe(expectedLoneTag);
    expect(expectedLoneTag).not.toBe(expectedEstateTag);
    expect(expectedLoneTag).not.toBe(scanTagOf([{ folder: "Gateway", name: loneName }]));

    // Never expose any scan's full 64-character name (or even a 16-character prefix) in scans[], bundles, estate readings, or board --json.
    for (const scanList of [both.page.bundle.scans!, both.reading.graph.scans]) {
      for (const entry of scanList) {
        expect("name" in entry, entry.folder).toBe(false);
        expect(Object.keys(entry).every((key) => ["folder", "files", "scanner", "leftOut"].includes(key)), entry.folder).toBe(true);
      }
    }
    const boardJson = run(BOARD, ["board.md", "--workspace", both.workspace, "--json"], both.workspace);
    expect(boardJson.status, boardJson.stderr).toBe(0);
    const serialized = [
      JSON.stringify(both.page.bundle),
      JSON.stringify(both.reading.graph),
      JSON.stringify(estateCopy),
      boardJson.stdout
    ];
    for (const fullName of Object.values(namesByFolder)) {
      for (const text of serialized) {
        expect(text).not.toContain(fullName);
        expect(text).not.toContain(fullName.slice(0, 16));
      }
    }
  });
});

describe("a scan that left files out, joined to a scan beside it", () => {
  const FOLDERS = ["Beside", "Site"];
  let both: BothWays;
  /** Everything the join, the board command and a saved copy of the two folders write, by what it is. */
  const surfaces: Record<string, string> = {};
  let copy: string;

  beforeAll(async () => {
    const workspace = fs.mkdtempSync(path.join(os.tmpdir(), "estate-join-left-out-"));
    made.push(workspace);
    // Site: the left-out fixture, scanned with its list. Its left-out files hold a procedure, `dbo.DeclaredIota`.
    writeLeftOutFixture(path.join(workspace, "Site"));
    const list = path.join(workspace, "leave-out.txt");
    fs.writeFileSync(list, LEAVE_OUT_LIST, "utf8");
    const scanned = run(GENERATE, ["--workspace", path.join(workspace, "Site"), "--leave-out", list, "--ignore-case"], REPOSITORY);
    expect(scanned.status, scanned.stdout + scanned.stderr).toBe(0);
    // Beside: a folder with no list, which calls what Site keeps and what Site left out.
    fs.mkdirSync(path.join(workspace, "Beside"));
    fs.writeFileSync(path.join(workspace, "Beside", "caller.sql"), [
      "CREATE PROCEDURE dbo.BesideCaller",
      "AS",
      "BEGIN",
      "    EXEC dbo.DeclaredIota;",
      "    EXEC dbo.KeptCaller;",
      "END",
      "GO",
      ""
    ].join("\r\n"), "utf8");
    const beside = await generateLiveDocs({ workspaceRoot: path.join(workspace, "Beside"), config: CONFIG, logger: quiet });
    expect(beside.failed).toEqual([]);

    both = await askBothWays(workspace, FOLDERS);
    surfaces["the page's joined graph"] = JSON.stringify(both.page.bundle);
    surfaces["the page's lists of joined and unjoined"] = JSON.stringify([both.page.joined, both.page.unjoined]);
    surfaces["the command line's reading"] = JSON.stringify(both.reading);
    for (const flags of [[], ["--files"], ["--json"]]) {
      const printed = run(BOARD, ["board.md", "--workspace", workspace, ...flags], workspace);
      expect(printed.status, printed.stderr).toBe(0);
      surfaces[`board ${flags.join(" ")}`] = printed.stdout + printed.stderr;
    }
    // A saved copy of the two folders, filled as the page fills one.
    const blank = '<!DOCTYPE html>\n<html><head><title>Live Documentation</title></head><body><script id="live-docs-stored-scan" type="application/octet-stream"></script><script id="live-docs-scan-meta" type="application/json"></script><script>void 0;</script></body></html>';
    copy = fillCopyScans(blank, both.page.scans, { folders: both.page.scans.map((scan) => scan.folderName), board: both.page.bundle.board });
    surfaces["the saved copy's text"] = copy;
  }, 600_000);

  /** The saved copy's data blocks in the page's order: each block's bytes, and the scan read from them as text. */
  async function blocks(): Promise<Array<{ bytes: Uint8Array; text: string }>> {
    const found = [...copy.matchAll(/<script id="live-docs-stored-scan(?:-\d+)?" type="application\/octet-stream">([^<]*)<\/script>/gu)];
    return Promise.all(found.map(async (match) => {
      const bytes = base64ToBytes(match[1]);
      const scan = await readScan(bytes);
      if (!scan.ok) throw new Error(scan.reason);
      return { bytes, text: textOfScan(scan.value) };
    }));
  }

  it("joins what the two scans keep, and draws nothing to what one of them left out", () => {
    const { page, reading } = both;
    expect(reading.issues).toEqual([]);
    expect(page.bundle.graph).toEqual(graphAlone(reading.graph));
    // Beside's call of the procedure Site keeps is joined. Its call of the one in Site's left-out file is not, and
    // neither is Site's own: no scan holds that file, so there is nothing for the join to land on.
    expect(page.joined).toEqual([expect.objectContaining({ from: "Beside/caller.sql", label: "dbo.KeptCaller", to: "Site/App/schema.sql" })]);
    expect(page.joined).toEqual(reading.graph.joined);
    expect(page.unjoined).toEqual([]);
    const unlinked = (file: string): string[] => page.bundle.graph.files[file].edges.filter((edge) => edge.to === undefined).map((edge) => edge.label);
    expect(unlinked("Beside/caller.sql")).toEqual(["dbo.DeclaredIota"]);
    expect(unlinked("Site/App/schema.sql")).toContain("dbo.DeclaredIota");
  });

  it("keeps every connection Site withheld as it was: counted, unnamed and unlinked", async () => {
    const own = await readScan(scanOnDisk(both.workspace, "Site").bytes);
    if (!own.ok) throw new Error(own.reason);
    const withheld = (edges: ReadonlyArray<{ leftOut?: unknown; to?: string; label: string; across?: true }>) => edges.filter((edge) => edge.leftOut !== undefined && edge.leftOut !== false);
    const inTheJoin = Object.values(both.page.bundle.graph.files).filter((file) => file.codePath.startsWith("Site/")).flatMap((file) => withheld(file.edges));
    expect(inTheJoin.length).toBeGreaterThan(0);
    expect(inTheJoin.filter((edge) => edge.to !== undefined || edge.across !== undefined)).toEqual([]);
    expect(new Set(inTheJoin.map((edge) => edge.label))).toEqual(new Set(["a file left out"]));
    expect(Object.values(both.page.bundle.graph.files).filter((file) => file.codePath.startsWith("Beside/")).flatMap((file) => withheld(file.edges))).toEqual([]);
  });

  it("says of each scan its own facts, and counts Site's connections to left-out files as Site's own scan does", async () => {
    const own = Object.fromEntries(await Promise.all(FOLDERS.map(async (folder) => {
      const scan = await readScan(scanOnDisk(both.workspace, folder).bytes);
      if (!scan.ok) throw new Error(scan.reason);
      return [folder, scan.value] as const;
    })));
    for (const scans of [both.page.bundle.scans!, both.reading.graph.scans]) {
      expect(scans.map((scan) => scan.folder)).toEqual(FOLDERS);
      for (const scan of scans) {
        expect(scan.files, scan.folder).toBe(own[scan.folder].files.length);
        expect(scan.scanner, scan.folder).toBe(own[scan.folder].head.scanner);
        expect(scan.leftOut, scan.folder).toEqual(own[scan.folder].head.leftOut);
      }
    }
    const counted = (files: ReadonlyArray<{ dependencies: Parameters<typeof connectionsToLeftOut>[0] }>): number => files.reduce((sum, file) => sum + connectionsToLeftOut(file.dependencies), 0);
    const inTheJoin = (folder: string): number => counted(Object.values(both.page.bundle.graph.files).filter((file) => file.codePath.startsWith(`${folder}/`)));
    expect(counted(own.Site.files)).toBe(15);
    expect(inTheJoin("Site")).toBe(15);
    expect(inTheJoin("Beside")).toBe(0);
  });

  it("writes no left-out path of Site's in the join, the board command's output, or a saved copy of the two folders", async () => {
    for (const [index, block] of (await blocks()).entries()) surfaces[`the saved copy's block ${index + 1}`] = block.text;
    const found: string[] = [];
    for (const [surface, text] of Object.entries(surfaces)) {
      const lower = text.toLowerCase();
      for (const name of PLANTED_PATH_NAMES) {
        const at = lower.indexOf(name.toLowerCase());
        if (at !== -1) found.push(`${surface}: ${name} in «${text.slice(Math.max(0, at - 40), at + name.length + 20).replace(/\s+/gu, " ")}»`);
      }
    }
    expect(found).toEqual([]);
    // The list's own lines travel in no copy either.
    for (const line of LEAVE_OUT_LIST.split("\n").filter((each) => each.trim() && !each.startsWith("#"))) expect(copy, line).not.toContain(line);
  });

  it("carries in a saved copy each folder's scan as its own file has it, one block to a folder, with no line of another's", async () => {
    const saved = await blocks();
    expect(saved.length).toBe(FOLDERS.length);
    for (const [index, folder] of both.page.scans.map((scan) => scan.folderName).entries()) {
      expect(sha256(saved[index].bytes), folder).toBe(sha256(fs.readFileSync(storedFormPath(path.join(both.workspace, folder), CONFIG))));
    }
    const [beside, site] = saved;
    expect(beside.text).toContain("caller.sql");
    expect(beside.text).not.toContain("schema.sql");
    expect(beside.text).not.toContain("Site/");
    expect(site.text).toContain("App/schema.sql");
    expect(site.text).not.toContain("caller.sql");
    expect(site.text).not.toContain("Beside/");
  });

  it("tags the joined estate with scanHash matching both readers and keeps full scan hashes out of scans[]", async () => {
    const names = await Promise.all(FOLDERS.map(async (folder) => {
      const scan = await readScan(scanOnDisk(both.workspace, folder).bytes);
      if (!scan.ok) throw new Error(scan.reason);
      return { folder, name: scan.value.name };
    }));
    const expected = scanTagOf(names);
    expect(expected).toMatch(/^[0-9a-f]{8}$/u);
    expect(both.page.bundle.scanHash).toBe(expected);
    expect(both.reading.graph.scanHash).toBe(expected);
    for (const { name } of names) {
      expect(JSON.stringify(both.page.bundle)).not.toContain(name);
      expect(JSON.stringify(both.reading.graph)).not.toContain(name);
    }
    expect(both.page.bundle.scans!.every((entry) => !("name" in entry))).toBe(true);
    expect(both.reading.graph.scans.every((entry) => !("name" in entry))).toBe(true);
  });
});

describe("a board that is a link to a file outside the workspace", () => {
  it("is refused by the board command before a line of it is read", () => {
    const top = fs.mkdtempSync(path.join(os.tmpdir(), "estate-join-board-link-"));
    made.push(top);
    const workspace = path.join(top, "workspace");
    fs.mkdirSync(workspace);
    // A file elsewhere that reads as a board, with a mark no output may carry.
    const outside = path.join(top, "elsewhere.md");
    fs.writeFileSync(outside, fs.readFileSync(path.join(ESTATE, "board.md"), "utf8").replace("# Payments estate", "# OutsideBoardMark").replaceAll("portal", "OutsideThingMark"), "utf8");
    try {
      fs.symlinkSync(outside, path.join(workspace, "board.md"));
    } catch {
      // A machine that cannot make a link (Windows without the right) has nothing to refuse here.
      return;
    }
    for (const flags of [[], ["--json"]]) {
      const printed = run(BOARD, ["board.md", "--workspace", workspace, ...flags], workspace);
      expect(printed.status).not.toBe(0);
      expect(printed.stderr).toContain("is a link that leads out of the workspace, and is not read");
      expect(printed.stdout + printed.stderr).not.toContain("OutsideBoardMark");
      expect(printed.stdout + printed.stderr).not.toContain("OutsideThingMark");
      expect(printed.stdout + printed.stderr).not.toContain("elsewhere");
    }
    // The same file inside the workspace is read: the refusal is of the link, not of the text.
    fs.rmSync(path.join(workspace, "board.md"));
    fs.copyFileSync(outside, path.join(workspace, "board.md"));
    const read = run(BOARD, ["board.md", "--workspace", workspace], workspace);
    expect(read.status, read.stderr).toBe(0);
    expect(read.stdout).toContain("OutsideBoardMark");
  });
});
