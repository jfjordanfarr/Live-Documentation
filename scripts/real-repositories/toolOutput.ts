/**
 * Reads what the tool's commands printed, as a stranger would read it, into facts the table can hold.
 *
 * The run uses the command line and nothing else, so these are the lines `live-documentation:generate` prints for a person
 * (`scripts/live-documentation/generate.ts`) and the JSON `live-documentation:leave-out --json` prints. A line this does not know is
 * kept as a warning when it was written to the error stream, and otherwise passed over: a new line of the tool's
 * cannot be lost silently where it says something went wrong. Pure: it is given text and returns facts.
 *
 * @module
 */

/** One file the tool named with its reason: a path of the corpus and the tool's own words. */
export interface NamedFile {
  path: string;
  reason: string;
}

/** What `live-documentation:generate` said about one run, read from its two streams. */
export interface GeneratorReport {
  /** "Processed N file(s)" (or earlier "Base layer processed N file(s)"): every file the run took up, mapped or not. */
  processed?: number;
  /** "Unsupported, so their docs hold no symbols or links": the kinds of the files no reader read, with their counts. */
  unsupportedKinds: Array<{ kind: string; files: number }>;
  /** How many files were read as UTF-16 and as Windows-1252. */
  utf16: number;
  windows1252: number;
  /** The files not read as text at all, with the tool's reason. */
  notText: NamedFile[];
  /** "Could not map": the files the tool's own fault left out of the map. */
  couldNotMap: NamedFile[];
  /** "Could not read": the files the machine refused it. */
  couldNotRead: NamedFile[];
  /** What the readers said they left undrawn: a reason and how many times. */
  notices: Array<{ reason: string; count: number }>;
  /** Every other line written to the error stream, in order. */
  warnings: string[];
  /** The command's own line when it stopped with an error: "live-documentation:generate failed: …". */
  failure?: string;
  /** Whether the stored form was written. */
  storedFormWritten: boolean;
}

/** What `live-documentation:leave-out --json` said a scan of the folder keeps and leaves out. */
export interface LeaveOutReport {
  kept: number;
  leftOut: number;
  /** Folders left out whole, whose files are not counted: version control's own among them. */
  foldersNotLookedInside: number;
  /** The files left out by each of the tool's fixed rules ("version control", "own output") and by the list's lines. */
  byRule: Array<{ rule: string; files: number; folders: number }>;
  /** The ignore files the folder holds, which seeded the list. */
  ignoreFiles: number;
  /** Lines the tool proposed and the run did not take. */
  proposals: number;
}

const PREFIX = "[live-documentation] ";

/** Reads the two streams of one `live-documentation:generate` run. */
export function readGeneratorOutput(stdout: string, stderr: string): GeneratorReport {
  const report: GeneratorReport = {
    unsupportedKinds: [],
    utf16: 0,
    windows1252: 0,
    notText: [],
    couldNotMap: [],
    couldNotRead: [],
    notices: [],
    warnings: [],
    storedFormWritten: false
  };

  for (const line of lines(stdout)) {
    if (!line.startsWith(PREFIX)) continue;
    readCommonLine(line.slice(PREFIX.length), report, false);
  }

  let block: NamedFile[] | undefined;
  for (const line of lines(stderr)) {
    if (line.trim() === "") continue;
    if (line.startsWith(PREFIX)) {
      block = undefined;
      const body = line.slice(PREFIX.length);
      if (/^Could not map \d+ files?;/u.test(body)) {
        block = report.couldNotMap;
      } else if (/^Could not read \d+ files?,/u.test(body)) {
        block = report.couldNotRead;
      } else {
        readCommonLine(body, report, true);
      }
      continue;
    }
    // A warning of Node's own, which it prints wherever it falls, ends a block: no reason begins that way.
    if (/^\(node:\d+\) /u.test(line)) {
      block = undefined;
      report.warnings.push(line);
      continue;
    }
    // A named file of the block above: two spaces, the path, a colon and the reason. A line indented further, or not
    // at all, continues the reason before it: a reason may hold several lines, and its later lines may quote what was
    // read, so they are kept with it for the cut and never said apart.
    const named = /^ {2}(\S.*?): (.*)$/u.exec(line);
    if (block !== undefined && named !== null) {
      block.push({ path: named[1], reason: named[2] });
      continue;
    }
    if (block !== undefined && block.length > 0) {
      block[block.length - 1].reason += `\n${line}`;
      continue;
    }
    if (/^live-documentation:generate failed: /u.test(line) && report.failure === undefined) {
      report.failure = line;
      continue;
    }
    if (/^To see where it failed, run the command again with --stack\.$/u.test(line)) continue;
    report.warnings.push(line);
  }

  return report;
}

/** Reads one `[live-documentation]` line, prefix removed, that either stream may carry; an unknown line of the error stream is a warning. */
function readCommonLine(body: string, report: GeneratorReport, fromErrorStream: boolean): void {
  let match: RegExpExecArray | null;
  if ((match = /^(?:Base layer )?[Pp]rocessed (\d+) file\(s\)/u.exec(body)) !== null) {
    report.processed = Number(match[1]);
  } else if ((match = /^Unsupported, so their docs hold no symbols or links: (.*)\.$/u.exec(body)) !== null) {
    for (const part of match[1].split(", ")) {
      const kind = /^(\d+) (.+)$/u.exec(part);
      if (kind !== null) report.unsupportedKinds.push({ kind: kind[2], files: Number(kind[1]) });
    }
  } else if ((match = /^(\d+) files? read as UTF-16: /u.exec(body)) !== null) {
    report.utf16 = Number(match[1]);
  } else if ((match = /^(\d+) files? read as Windows-1252, /u.exec(body)) !== null) {
    report.windows1252 = Number(match[1]);
  } else if ((match = /^\d+ files? not read, since (?:its|their) bytes are not text in [^:]*: (.*)\.$/u.exec(body)) !== null) {
    for (const part of match[1].split("; ")) {
      const open = part.lastIndexOf(" (");
      report.notText.push(open > 0 && part.endsWith(")")
        ? { path: part.slice(0, open), reason: part.slice(open + 2, -1) }
        : { path: part, reason: "" });
    }
  } else if (/^Wrote stored form to /u.test(body)) {
    report.storedFormWritten = true;
  } else if (/^(?:Built (?:file|symbol) index |Read the documents' links: |Would write stored form )/u.test(body)) {
    // The run's progress, which says nothing of the corpus.
  } else if (!fromErrorStream && (match = /^(.+): (\d+)\.$/u.exec(body)) !== null) {
    report.notices.push({ reason: match[1], count: Number(match[2]) });
  } else if (fromErrorStream) {
    report.warnings.push(`${PREFIX}${body}`);
  }
}

/** How a scan ended, in words a pipeline can match: the first that holds of the list below. */
export type Ending =
  | "not-run"
  | "time-ceiling"
  | "memory-cap"
  | "out-of-heap"
  | "finished"
  | "unmapped-files"
  | "signal"
  | "failed";

/** How a child process ended, as far as {@link endingOf} needs it. */
export interface ChildEnd {
  exitCode: number | null;
  signal: string | null;
  stoppedAt?: "time" | "memory";
  startError?: string;
}

/**
 * How one `live-documentation:generate` run ended, and the line that says why when it did not finish: stopped at a limit;
 * out of heap, by V8's own last words; finished; finished but for files it named as not mapped (its exit code 1 with
 * those files and no failure of its own); ended by a signal; or stopped with an error.
 */
export function endingOf(child: ChildEnd, report: GeneratorReport): { ending: Ending; error?: string } {
  if (child.startError !== undefined) return { ending: "not-run", error: `the command could not be started: ${child.startError}` };
  if (child.stoppedAt === "time") return { ending: "time-ceiling" };
  if (child.stoppedAt === "memory") return { ending: "memory-cap" };
  const heap = report.warnings.find((line) => /JavaScript heap out of memory|Reached heap limit/u.test(line));
  if (heap !== undefined) return { ending: "out-of-heap", error: heap.trim() };
  if (child.exitCode === 0) return { ending: "finished" };
  const named = report.couldNotMap.length + report.couldNotRead.length;
  if (child.exitCode === 1 && named > 0 && report.failure === undefined && report.storedFormWritten) {
    return { ending: "unmapped-files" };
  }
  if (child.signal !== null) return { ending: "signal", error: `ended by ${child.signal}` };
  const said = report.failure ?? report.warnings.find((line) => line.trim() !== "");
  return { ending: "failed", error: said?.trim() ?? `exit code ${child.exitCode}, and nothing on the error stream` };
}

/** Reads the JSON of one `live-documentation:leave-out --json` run; throws when it is not that JSON. */
export function readLeaveOutOutput(stdout: string): LeaveOutReport {
  const parsed: unknown = JSON.parse(stdout);
  if (!isRecord(parsed) || !isRecord(parsed.totals) || !Array.isArray(parsed.leftOutByRule)) {
    throw new Error("the leave-out preview printed JSON without its totals and rules");
  }
  const { totals } = parsed;
  const byRule = new Map<string, { rule: string; files: number; folders: number }>();
  for (const group of parsed.leftOutByRule as unknown[]) {
    if (!isRecord(group)) continue;
    // A line's own text is a line of the corpus's ignore file, and the table holds none of the corpus's lines.
    const rule = typeof group.fixed === "string" ? group.fixed : "the list's lines";
    const tally = byRule.get(rule) ?? { rule, files: 0, folders: 0 };
    tally.files += typeof group.leftOut === "number" ? group.leftOut : 0;
    tally.folders += Array.isArray(group.folders) ? group.folders.length : 0;
    byRule.set(rule, tally);
  }
  return {
    kept: numberOf(totals.read),
    leftOut: numberOf(totals.leftOutFiles),
    foldersNotLookedInside: numberOf(totals.notLookedInside),
    byRule: [...byRule.values()],
    ignoreFiles: Array.isArray(parsed.foundIgnoreFiles) ? parsed.foundIgnoreFiles.length : 0,
    proposals: Array.isArray(parsed.proposals) ? parsed.proposals.length : 0
  };
}

function lines(text: string): string[] {
  return text.split(/\r?\n/u);
}

function numberOf(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error("the leave-out preview's totals are not numbers");
  }
  return value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
