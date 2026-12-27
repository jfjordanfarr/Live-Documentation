/**
 * Scans one folder as a stranger would, from this checkout's command line, and gathers what the table says of it.
 *
 * Two commands, each in a child process held to the machine's limits: the leave-out preview, seeded from the folder's
 * own ignore files, which writes the list it would use; then the generator, reading that list and writing only the
 * stored form, so that nothing is written into the folder. Both lists and the stored form go to a run folder outside
 * it. What the table holds of the files mapped is counted from that stored form, the facts the tool itself wrote; a
 * corpus with an oracle of its procedure places, or of lines read by hand, is held to it there (`expectations.ts`).
 *
 * @module
 */
import * as fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import process from "node:process";

import { unreadLinesWords } from "@live-documentation/engine/live-docs/document";
import { readScan, type StoredFile } from "@live-documentation/stored-form";

import { npmInvocation } from "../steps.mjs";
import { runChild, type ChildOutcome } from "./child";
import type { RunLimits } from "./corpora";
import { checkLines, checkProcedures, type LineOracle, type LineVerdict, type ProcedureOracle, type ProcedureVerdict } from "./expectations";
import { cutMessage, type CorpusResult, type KindCount } from "./table";
import { endingOf, readGeneratorOutput, readLeaveOutOutput, type LeaveOutReport } from "./toolOutput";

/** The facts of one scan: a corpus's result from the leave-out preview on. */
export type ScanFacts = Pick<CorpusResult,
  "ending" | "error" | "exitCode" | "signal" | "wallSeconds" | "peakResidentBytes" | "loadAverage" | "leaveOut" | "processed" | "mapped" |
  "couldNotMap" | "couldNotRead" | "unsupportedKinds" | "readings" | "notices" | "warnings" | "warningsNotKept" | "kinds" | "procedures" | "lines">;

/** The two command lines of a scan, as a stranger types them, with the folders named in angle brackets. */
export const STRANGER_COMMANDS = [
  "npm run live-documentation:leave-out -- --workspace <corpus> --use-gitignore --case-sensitive --write <run>/leave-out.txt --json",
  "npm run live-documentation:generate -- --workspace <corpus> --leave-out <run>/leave-out.txt --case-sensitive --stored-form <run>/scan.fpk"
];

/**
 * The names of a leave-out list are matched one way on every machine. Left unsaid, a scan follows the machine's git:
 * on Windows `*.ldf` also leaves out `log.LDF`, and on Linux it does not. Two machines were then asked two questions
 * and gave two scans of the same folder, and the daily comparison of their bytes was red from 2026-12-17 to 12-26 over
 * the seven repositories where it makes a difference.
 */
const NAMES_MATCHED = "--case-sensitive";

/** How many lines of the error stream the table keeps; a crash's trace beyond them is counted, and kept in the run folder. */
const WARNINGS_KEPT = 12;

/**
 * Scans `workspace` with the tool of `checkout`, keeping its lists, its output and its stored form in `runFolder`,
 * which is emptied first. Every outcome of the tool's is a result; this throws only for a fault of its own.
 */
export async function scanFolder(workspace: string, options: { checkout: string; runFolder: string; limits: RunLimits; procedures?: ProcedureOracle; lines?: LineOracle }): Promise<ScanFacts> {
  const { checkout, runFolder, limits } = options;
  await fs.rm(runFolder, { recursive: true, force: true });
  await fs.mkdir(runFolder, { recursive: true });
  const leaveOutFile = path.join(runFolder, "leave-out.txt");
  const storedForm = path.join(runFolder, "scan.fpk");
  const childLimits = { ceilingSeconds: limits.ceilingSeconds, residentBytes: limits.residentMegabytes * 1048576 };
  // The heap V8 would give itself on the owner's machine, for every Node process of the command, npm's among them.
  const env: NodeJS.ProcessEnv = { ...process.env, NODE_OPTIONS: `--max-old-space-size=${limits.heapMegabytes}` };
  const run = async (script: string, args: string[], name: string): Promise<ChildOutcome> => {
    const npm = npmInvocation(["run", "-s", script, "--", ...args]);
    const outcome = await runChild(npm.command, npm.args, { cwd: checkout, env, limits: childLimits, shell: npm.shell });
    await fs.writeFile(path.join(runFolder, `${name}.stdout.txt`), outcome.stdout);
    await fs.writeFile(path.join(runFolder, `${name}.stderr.txt`), outcome.stderr);
    return outcome;
  };
  const empty = { couldNotMap: [], couldNotRead: [], unsupportedKinds: [], notices: [], warnings: [], kinds: [] };

  const preview = await run("live-documentation:leave-out", ["--workspace", workspace, "--use-gitignore", NAMES_MATCHED, "--write", leaveOutFile, "--json"], "leave-out");
  let leaveOut: LeaveOutReport;
  try {
    if (preview.stoppedAt !== undefined || preview.exitCode !== 0) throw new Error(firstSaid(preview));
    leaveOut = readLeaveOutOutput(preview.stdout);
  } catch (error) {
    return {
      ...empty,
      ending: preview.stoppedAt === "time" ? "time-ceiling" : preview.stoppedAt === "memory" ? "memory-cap" : "failed",
      error: cutMessage(`the leave-out preview failed: ${error instanceof Error ? error.message : String(error)}`),
      exitCode: preview.exitCode,
      signal: preview.signal,
      wallSeconds: preview.wallSeconds,
      ...(preview.peakResidentBytes !== undefined ? { peakResidentBytes: preview.peakResidentBytes } : {})
    };
  }

  const loadBefore = os.loadavg()[0];
  const scan = await run("live-documentation:generate", ["--workspace", workspace, "--leave-out", leaveOutFile, NAMES_MATCHED, "--stored-form", storedForm], "generate");
  const loadAfter = os.loadavg()[0];
  const said = readGeneratorOutput(scan.stdout, scan.stderr);
  const ended = endingOf(scan, said);
  let ending = ended.ending;
  let error = ended.error;

  const allWarnings = said.warnings.filter((line) => line.trim() !== error);
  const warnings = allWarnings.slice(0, WARNINGS_KEPT).map(cutMessage);
  let kinds: KindCount[] = [];
  let unreadLines: CorpusResult["unreadLines"];
  let mapped: number | undefined;
  let procedures: ProcedureVerdict | undefined;
  let lines: LineVerdict | undefined;
  if (said.storedFormWritten) {
    const read = await readScan(new Uint8Array(await fs.readFile(storedForm)));
    if (read.ok) {
      kinds = kindsOf(read.value.files);
      unreadLines = unreadLinesOf(read.value.files);
      mapped = read.value.files.length;
      if (options.procedures !== undefined) procedures = checkProcedures(options.procedures, read.value.files);
      if (options.lines !== undefined) lines = checkLines(options.lines, read.value.files);
    } else {
      const reason = `the stored form the scan wrote could not be read back: ${read.reason}`;
      warnings.push(cutMessage(reason));
      if (ending === "finished") {
        ending = "failed";
        error = reason;
      }
    }
  } else if (ending === "finished") {
    ending = "failed";
    error = "the scan exited 0 without writing its stored form";
  }

  return {
    ending,
    ...(error !== undefined ? { error: cutMessage(error) } : {}),
    exitCode: scan.exitCode,
    signal: scan.signal,
    wallSeconds: scan.wallSeconds,
    ...(scan.peakResidentBytes !== undefined ? { peakResidentBytes: scan.peakResidentBytes } : {}),
    loadAverage: [loadBefore, loadAfter],
    leaveOut: { ...leaveOut, seconds: preview.wallSeconds },
    ...(said.processed !== undefined ? { processed: said.processed } : {}),
    ...(mapped !== undefined ? { mapped } : {}),
    couldNotMap: said.couldNotMap.map((file) => ({ path: file.path, reason: cutMessage(file.reason) })),
    couldNotRead: said.couldNotRead.map((file) => ({ path: file.path, reason: cutMessage(file.reason) })),
    unsupportedKinds: said.unsupportedKinds,
    readings: { utf16: said.utf16, windows1252: said.windows1252, notText: said.notText.map((file) => ({ path: file.path, reason: cutMessage(file.reason) })) },
    notices: said.notices,
    warnings,
    ...(allWarnings.length > WARNINGS_KEPT ? { warningsNotKept: allWarnings.length - WARNINGS_KEPT } : {}),
    kinds,
    ...(unreadLines !== undefined ? { unreadLines } : {}),
    ...(procedures !== undefined ? { procedures } : {}),
    ...(lines !== undefined ? { lines } : {})
  };
}

/**
 * The files of a stored form counted by kind: the extension in lower case, or the whole name of a file without one,
 * as the tool's own count of what no reader reads names a kind. Most files first.
 */
export function kindsOf(files: readonly StoredFile[]): KindCount[] {
  const kinds = new Map<string, KindCount>();
  for (const file of files) {
    const name = file.codePath.slice(file.codePath.lastIndexOf("/") + 1);
    const dot = name.lastIndexOf(".");
    const kind = (dot > 0 ? name.slice(dot) : name).toLowerCase();
    const tally = kinds.get(kind) ?? { kind, files: 0, withSymbols: 0, dependencyLines: 0, linkedLines: 0, withUnreadLines: 0 };
    tally.files += 1;
    tally.withSymbols += file.symbols.length > 0 ? 1 : 0;
    tally.dependencyLines += file.dependencies.length;
    tally.linkedLines += file.dependencies.filter((dependency) => dependency.to !== undefined).length;
    tally.withUnreadLines += file.unreadLines !== undefined ? 1 : 0;
    kinds.set(kind, tally);
  }
  return [...kinds.values()].sort((a, b) => b.files - a.files || (a.kind < b.kind ? -1 : a.kind > b.kind ? 1 : 0));
}

/** The files whose docs say their reader could not read some of their lines, in path order, each with those lines in words. */
export function unreadLinesOf(files: readonly StoredFile[]): NonNullable<CorpusResult["unreadLines"]> {
  return files.filter((file) => file.unreadLines !== undefined).map((file) => ({ path: file.codePath, lines: unreadLinesWords(file.unreadLines!, file.unreadWhole) }));
}

/** What a failed child said first, for a refusal's reason. */
function firstSaid(outcome: ChildOutcome): string {
  if (outcome.startError !== undefined) return `the command could not be started: ${outcome.startError}`;
  if (outcome.stoppedAt === "time") return "stopped at the time ceiling";
  if (outcome.stoppedAt === "memory") return "stopped at the memory cap";
  const line = outcome.stderr.split(/\r?\n/u).find((text) => text.trim() !== "");
  return line ?? `exit code ${outcome.exitCode}`;
}
