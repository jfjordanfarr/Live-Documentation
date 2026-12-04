/**
 * The command line's leg of the proof on Windows: every sample folder of this repository (the set the page check
 * scans, which reaches every reader) scanned by the generator under Node into the stored form, three times, as
 * `copies.ts` makes it: as checked out (LF), with CRLF line endings, and under a path past 260 characters with spaces
 * in it. The three must give the same bytes, since a line ending and where a folder lies are no facts of its code; and
 * the LF copy's digest is written, for the comparison with another machine's (`compare.ts`). Folders already scanned
 * by the standing run over real repositories may be added by `--scans`, each `<name>/scan.fpk` digested as it is.
 *
 *   npx tsx --tsconfig tsconfig.base.json scripts/windows-proof/facts.ts --out <file> [--scans <folder>] [--only <name>]
 *
 * Exits 1 when a copy gives other bytes than its LF copy, or a file could not be mapped; the digests are written
 * either way.
 *
 * @module
 */
import * as fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { generateLiveDocs } from "@live-documentation/generator/generator";
import { textOf } from "@live-documentation/stored-form";

import { FIXTURES } from "../../tests/page-scan/fixtures";
import { optionValue, runCommand, typedPath, UsageError } from "../live-docs/cli";
import { copySample, type CopyKind, type SampleCopy } from "./copies";
import { say, sha256, writeDigests } from "./digests";

const COMMAND = "windows-proof:facts";

interface Args {
  out?: string;
  scans?: string;
  only: string[];
  help: boolean;
}

function parseArgs(argv: string[]): Args {
  const args: Args = { only: [], help: false };
  for (let index = 0; index < argv.length; index += 1) {
    const current = argv[index];
    if (current === "--out") args.out = typedPath(optionValue(argv, ++index, current));
    else if (current === "--scans") args.scans = typedPath(optionValue(argv, ++index, current));
    else if (current === "--only") args.only.push(optionValue(argv, ++index, current));
    else if (current === "-h" || current === "--help") args.help = true;
    else throw new UsageError(`${current} is not an option.`);
  }
  if (!args.help && args.out === undefined) throw new UsageError("--out <file> names where the digests are written.");
  return args;
}

/** The stored form the generator writes for a folder, with no doc written into it, and the files it could not map. */
async function scan(folder: string): Promise<{ bytes: Uint8Array; files: number; failed: string[] }> {
  const result = await generateLiveDocs({
    workspaceRoot: folder,
    logger: { info: () => undefined, warn: () => undefined, error: () => undefined },
    storedForm: { scanner: "windows-proof", skipMarkdownOutput: true }
  });
  if (result.storedFormBytes === undefined) throw new Error(`the scan of ${folder} wrote no stored form`);
  return { bytes: result.storedFormBytes, files: result.processed, failed: result.failed.map((entry) => `${entry.sourcePath}: ${entry.reason}`) };
}

/** The lines of one stored form's text that the other's lacks, a few each way, for a person to see what moved. */
async function linesApart(a: Uint8Array, b: Uint8Array): Promise<string> {
  const [textA, textB] = await Promise.all([textOf(a), textOf(b)]);
  if (!textA.ok || !textB.ok) return "one of the two could not be read back as text";
  const linesA = textA.value.split("\n");
  const linesB = textB.value.split("\n");
  const inA = new Set(linesA);
  const inB = new Set(linesB);
  const onlyA = linesA.filter((line) => !inB.has(line));
  const onlyB = linesB.filter((line) => !inA.has(line));
  const cut = (line: string): string => (line.length > 200 ? `${line.slice(0, 200)}…` : line);
  return [`${onlyA.length} lines only in the LF copy's, ${onlyB.length} only in this one's`, ...onlyA.slice(0, 3).map((line) => `- ${cut(line)}`), ...onlyB.slice(0, 3).map((line) => `+ ${cut(line)}`)].join("\n");
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log([
      "Usage: npx tsx --tsconfig tsconfig.base.json scripts/windows-proof/facts.ts --out <file> [--scans <folder>] [--only <name>]",
      "",
      "Scans every sample folder as checked out, with CRLF line endings, and under a path past 260 characters,",
      "holds the three to the same stored form, and writes the LF copy's digest of each to <file>.",
      "--scans adds each <name>/scan.fpk under the folder (the standing run's own scans) as real/<name>.",
      "--only scans only the sample folders whose name holds the text (can repeat)."
    ].join("\n"));
    return;
  }
  const label = `node on ${process.platform}`;
  const digests: Record<string, string> = {};
  const faults: string[] = [];
  const chosen = args.only.length === 0 ? FIXTURES : FIXTURES.filter((fixture) => args.only.some((text) => fixture.name.includes(text)));
  if (chosen.length === 0) throw new UsageError(`no sample folder's name holds ${args.only.join(" or ")}.`);
  console.log(`[${COMMAND}] ${chosen.length} sample folders, each scanned as checked out, with CRLF line endings, and under a long path; ${label}, Node ${process.version}, temporary folder ${os.tmpdir()}.`);

  for (const fixture of chosen) {
    const scans: Partial<Record<CopyKind, Awaited<ReturnType<typeof scan>>>> = {};
    const notes: string[] = [];
    for (const kind of ["lf", "crlf", "long"] as const) {
      let copy: SampleCopy;
      try {
        copy = copySample(fixture.absolute, kind);
      } catch (error) {
        faults.push(`${fixture.name}: this proof's own step could not make the ${kind} copy, so it says nothing of the tool: ${error instanceof Error ? error.message : String(error)}`);
        continue;
      }
      try {
        scans[kind] = await scan(copy.folder);
        if (kind === "crlf") notes.push(`${copy.converted} files made CRLF`);
        if (kind === "long") notes.push(`path ${copy.folder.length} characters`);
      } catch (error) {
        faults.push(`${fixture.name} (${kind} copy): ${error instanceof Error ? error.message : String(error)}`);
      } finally {
        copy.remove();
      }
    }
    const lf = scans.lf;
    if (lf === undefined) continue;
    digests[fixture.name] = sha256(lf.bytes);
    if (lf.failed.length > 0) faults.push(`${fixture.name}: could not map ${lf.failed.length} files, first ${lf.failed[0]}`);
    const verdicts: string[] = [];
    for (const kind of ["crlf", "long"] as const) {
      const other = scans[kind];
      if (other === undefined) continue;
      if (Buffer.compare(Buffer.from(lf.bytes), Buffer.from(other.bytes)) === 0) {
        verdicts.push(`${kind} same`);
      } else {
        verdicts.push(`${kind} DIFFERS`);
        faults.push(`${fixture.name}: the ${kind === "crlf" ? "CRLF" : "long-path"} copy gives other bytes than the LF copy; ${await linesApart(lf.bytes, other.bytes)}`);
      }
    }
    console.log(`  ${fixture.name}: ${lf.files} files, ${lf.bytes.byteLength} bytes, sha256 ${digests[fixture.name].slice(0, 16)}; ${verdicts.join(", ")} (${notes.join("; ")})`);
  }

  if (args.scans !== undefined && fs.existsSync(args.scans)) {
    for (const entry of fs.readdirSync(args.scans, { withFileTypes: true })) {
      const file = path.join(args.scans, entry.name, "scan.fpk");
      if (!entry.isDirectory() || !fs.existsSync(file)) continue;
      digests[`real/${entry.name}`] = sha256(fs.readFileSync(file));
      console.log(`  real/${entry.name}: the standing run's scan, ${fs.statSync(file).size} bytes, sha256 ${digests[`real/${entry.name}`].slice(0, 16)}`);
    }
  }

  writeDigests(args.out!, { kind: "node", label }, digests);
  console.log(`[${COMMAND}] Wrote ${Object.keys(digests).length} digests to ${args.out}.`);
  if (faults.length === 0) {
    say("notice", `Command line on ${process.platform}`, `${chosen.length} sample folders scanned three ways each (as checked out, CRLF, a ${">"}260-character path with spaces): every copy gave the same stored form as its LF copy, and no file failed to map.`);
    return;
  }
  for (const fault of faults.slice(0, 9)) say("error", `Command line on ${process.platform}`, fault);
  if (faults.length > 9) say("error", `Command line on ${process.platform}`, `and ${faults.length - 9} more faults; the step's log has each.`);
  for (const fault of faults.slice(9)) console.log(`  ${fault}`);
  process.exitCode = 1;
}

runCommand(COMMAND, main);
