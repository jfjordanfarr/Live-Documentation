/**
 * The standing run's report: its shape as JSON, the cut every message passes through, and the table as Markdown.
 *
 * The report holds paths, counts, reasons and the tool's messages, and no line of any corpus's source text. A message
 * can quote what it read (a parse error naming a token, a refused doc's line), so every message is cut to its first
 * line and to {@link MESSAGE_LIMIT} characters, and marked as cut when anything was taken away. The Markdown is
 * rendered from the JSON alone, so the two say the same. Pure: it is given the report and returns text.
 *
 * @module
 */
import type { RunLimits } from "./corpora";
import type { LineVerdict, ProcedureVerdict } from "./expectations";
import type { Ending } from "./toolOutput";

/** The longest a message's line may be in the table, in characters. */
export const MESSAGE_LIMIT = 240;

/** A message as the table holds it: its first line, and whether anything was cut away. */
export interface CutText {
  text: string;
  cut: boolean;
}

/** The files of one kind the scan mapped, by extension (or by name, for a file without one), and what was found in them. */
export interface KindCount {
  kind: string;
  files: number;
  /** Files of the kind with at least one public symbol. */
  withSymbols: number;
  dependencyLines: number;
  /** Dependency lines that name a file of the corpus, rather than a name kept as written. */
  linkedLines: number;
  /** Files of the kind whose doc says their reader could not read some of their lines (`Unread Lines`). */
  withUnreadLines: number;
}

/** One corpus's row and section. */
export interface CorpusResult {
  name: string;
  url: string;
  commit: string;
  licence: string;
  standsFor: string;
  path?: string;
  fetch: { fromCache: boolean; seconds: number } | { failed: CutText };
  ending: Ending;
  /** Why the scan did not finish, or what stopped it, cut. */
  error?: CutText;
  exitCode?: number | null;
  signal?: string | null;
  wallSeconds?: number;
  /** Peak resident memory of the largest process, in bytes; absent where it cannot be read. */
  peakResidentBytes?: number;
  /** The machine's load averages over one minute, when the scan began and when it ended. */
  loadAverage?: [number, number];
  leaveOut?: {
    kept: number;
    leftOut: number;
    foldersNotLookedInside: number;
    byRule: Array<{ rule: string; files: number; folders: number }>;
    ignoreFiles: number;
    seconds: number;
  };
  /** Every file the scan took up, mapped or not. */
  processed?: number;
  /** The files the stored form holds. */
  mapped?: number;
  couldNotMap: Array<{ path: string; reason: CutText }>;
  couldNotRead: Array<{ path: string; reason: CutText }>;
  unsupportedKinds: Array<{ kind: string; files: number }>;
  readings?: { utf16: number; windows1252: number; notText: Array<{ path: string; reason: CutText }> };
  notices: Array<{ reason: string; count: number }>;
  /** The first lines of the error stream that no other field holds, cut. */
  warnings: CutText[];
  /** How many more such lines there were. */
  warningsNotKept?: number;
  kinds: KindCount[];
  /** Every file whose doc says its reader could not read some of its lines, in path order, with those lines in words (`3-40, 52`). */
  unreadLines?: Array<{ path: string; lines: string }>;
  /** The paths of the corpus that differ from its commit after the scan: none when it wrote nothing there. */
  leftInCorpus?: { count: number; first: string[] };
  /** The scan held to the corpus's oracle of the places its C# names a stored procedure, where it has one. */
  procedures?: ProcedureVerdict;
  /** The scan held to the corpus's lines read by hand, where it has them. */
  lines?: LineVerdict;
}

/** The whole report of one run of the command. */
export interface RunReport {
  format: 1;
  startedAt: string;
  finishedAt: string;
  /** This checkout: its commit, and how many of its files differ from it. */
  ours: { commit?: string; changedFiles?: number };
  machine: { platform: string; arch: string; cpus: number; memoryBytes: number; node: string; git?: string; memoryMeasured: boolean };
  limits: RunLimits;
  /** The two command lines run for every corpus, as a stranger types them, with the folders named in angle brackets. */
  commands: string[];
  corpora: CorpusResult[];
}

/** The first line of a message, at most {@link MESSAGE_LIMIT} characters, and whether anything was cut away. */
export function cutMessage(message: string): CutText {
  const lines = message.split(/\r?\n|\r/u);
  const at = lines.findIndex((line) => line.trim() !== "");
  if (at === -1) return { text: "", cut: false };
  let cut = lines.slice(at + 1).some((line) => line.trim() !== "");
  // Control characters would break a table's line, and say nothing a person can read.
  let characters = [...lines[at].trim()].map((character) => {
    const code = character.codePointAt(0) ?? 0;
    return code < 0x20 || code === 0x7f ? " " : character;
  });
  if (characters.length > MESSAGE_LIMIT) {
    characters = characters.slice(0, MESSAGE_LIMIT);
    cut = true;
  }
  return { text: characters.join(""), cut };
}

const ENDING_WORDS: Record<Ending, string> = {
  "not-run": "not run",
  "time-ceiling": "stopped at the time ceiling",
  "memory-cap": "stopped at the memory cap",
  "out-of-heap": "ran out of heap",
  finished: "finished",
  "unmapped-files": "finished, some files not mapped",
  signal: "ended by a signal",
  failed: "stopped with an error"
};

/** How many files with lines not read a corpus's section lists; the JSON holds them all. */
const UNREAD_LISTED = 20;

/** The report as Markdown: a summary of every corpus, then a section for each. */
export function renderTable(report: RunReport): string {
  const out: string[] = [];
  out.push("# Proven on real repositories: the table");
  out.push("");
  out.push(`Run from ${report.startedAt} to ${report.finishedAt}, by this repository at ${report.ours.commit === undefined ? "a commit git could not name" : `\`${report.ours.commit}\``}${report.ours.changedFiles ? `, with ${count(report.ours.changedFiles)} changed file${report.ours.changedFiles === 1 ? "" : "s"} not committed` : ""}.`);
  out.push(`On ${report.machine.platform} ${report.machine.arch}, ${report.machine.cpus} processors, ${mebibytes(report.machine.memoryBytes)} MiB of memory, Node ${report.machine.node}${report.machine.git === undefined ? ", without git" : `, ${report.machine.git}`}.`);
  out.push(`Each scan was held to ${count(report.limits.residentMegabytes)} MiB of resident memory, ${count(report.limits.heapMegabytes)} MiB of heap and ${count(report.limits.ceilingSeconds)} seconds.${report.machine.memoryMeasured ? "" : " **On this platform memory is not measured and the memory cap is not held.**"}`);
  out.push("");
  out.push("For every corpus, as a stranger types them, with nothing written into the corpus:");
  out.push("");
  out.push("```");
  out.push(...report.commands);
  out.push("```");
  out.push("");
  out.push("No score is given and none is implied: these are what the tool did and said. MiB is 1,048,576 bytes; memory is the largest process's peak, which is the scan's.");
  out.push("");
  out.push("| Corpus | Ended | Seconds | Peak MiB | Kept | Left out | Mapped | Not mapped | Unsupported | Lines not read |");
  out.push("| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |");
  for (const corpus of report.corpora) {
    const notMapped = corpus.couldNotMap.length + corpus.couldNotRead.length;
    out.push(`| ${cell(corpus.name)} | ${ENDING_WORDS[corpus.ending]} | ${seconds(corpus.wallSeconds)} | ${corpus.peakResidentBytes === undefined ? "" : mebibytes(corpus.peakResidentBytes)} | ${optional(corpus.leaveOut?.kept)} | ${optional(corpus.leaveOut?.leftOut)} | ${optional(corpus.mapped)} | ${corpus.processed === undefined ? "" : count(notMapped)} | ${corpus.processed === undefined ? "" : count(sum(corpus.unsupportedKinds.map((kind) => kind.files)))} | ${corpus.unreadLines === undefined ? "" : count(corpus.unreadLines.length)} |`);
  }
  out.push("");
  out.push("*Kept* and *left out* are the leave-out preview's counts. Of the kept files the scan gives no doc to documents (Markdown, a readme, a licence) and lock files, which it reads as documentation, so *mapped*, what the stored form holds, is smaller by those and by the files it could not map. *Not mapped* is what the tool named as not mapped or not read; *unsupported* is its own count of the files whose docs say no reader read them, pictures, fonts and recordings apart. *Lines not read* counts the files whose docs say their reader could not read some of their lines.");

  for (const corpus of report.corpora) {
    out.push("");
    out.push(...renderCorpus(corpus, report.limits));
  }
  out.push("");
  return out.join("\n");
}

function renderCorpus(corpus: CorpusResult, limits: RunLimits): string[] {
  const out: string[] = [];
  out.push(`## ${corpus.name}`);
  out.push("");
  out.push(`${cell(corpus.standsFor)}. <${corpus.url}> at \`${corpus.commit}\`${corpus.path === undefined ? "" : `, the folder \`${corpus.path}\``}; ${cell(corpus.licence)}.`);
  out.push("");

  const facts: string[] = [];
  if ("failed" in corpus.fetch) {
    facts.push(`Fetch: failed: ${message(corpus.fetch.failed)}`);
  } else {
    facts.push(`Fetch: ${corpus.fetch.fromCache ? "already in the cache, unchanged" : `fetched in ${seconds(corpus.fetch.seconds)} s`}.`);
  }
  facts.push(`Ended: ${endingSentence(corpus, limits)}${corpus.error === undefined ? "" : ` ${message(corpus.error)}`}`);
  if (corpus.wallSeconds !== undefined) {
    facts.push(`Time and memory: ${seconds(corpus.wallSeconds)} s${corpus.peakResidentBytes === undefined ? "" : `, ${mebibytes(corpus.peakResidentBytes)} MiB at the peak`}${corpus.loadAverage === undefined ? "" : `, the machine's load average ${corpus.loadAverage[0].toFixed(1)} when it began and ${corpus.loadAverage[1].toFixed(1)} when it ended`}.`);
  }
  if (corpus.leaveOut !== undefined) {
    const rules = corpus.leaveOut.byRule.filter((rule) => rule.files > 0 || rule.folders > 0)
      .map((rule) => `${rule.rule}: ${count(rule.files)} file${rule.files === 1 ? "" : "s"}${rule.folders > 0 ? ` and ${count(rule.folders)} folder${rule.folders === 1 ? "" : "s"}` : ""}`);
    facts.push(`The leave-out preview, seeded from the corpus's ${count(corpus.leaveOut.ignoreFiles)} ignore file${corpus.leaveOut.ignoreFiles === 1 ? "" : "s"}: ${count(corpus.leaveOut.kept)} kept, ${count(corpus.leaveOut.leftOut)} left out${rules.length > 0 ? ` (${rules.join("; ")})` : ""}, ${count(corpus.leaveOut.foldersNotLookedInside)} folder${corpus.leaveOut.foldersNotLookedInside === 1 ? "" : "s"} not looked inside; ${seconds(corpus.leaveOut.seconds)} s.`);
  }
  if (corpus.processed !== undefined) {
    facts.push(`The scan took up ${count(corpus.processed)} files and its stored form holds ${optional(corpus.mapped)}.`);
  }
  if (corpus.leftInCorpus !== undefined) {
    facts.push(`Left in the corpus by the run: ${corpus.leftInCorpus.count === 0 ? "nothing" : `${count(corpus.leftInCorpus.count)} paths, among them ${corpus.leftInCorpus.first.map(code).join(", ")}`}.`);
  }
  if (corpus.unsupportedKinds.length > 0) {
    facts.push(`Unsupported, as the tool says: ${corpus.unsupportedKinds.map((kind) => `${count(kind.files)} ${cell(kind.kind)}`).join(", ")}.`);
  }
  if (corpus.readings !== undefined && (corpus.readings.utf16 > 0 || corpus.readings.windows1252 > 0 || corpus.readings.notText.length > 0)) {
    facts.push(`Read by a rule other than UTF-8: ${count(corpus.readings.utf16)} as UTF-16, ${count(corpus.readings.windows1252)} as Windows-1252; not text: ${corpus.readings.notText.length === 0 ? "none" : corpus.readings.notText.map((file) => `${code(file.path)} (${message(file.reason)})`).join("; ")}.`);
  }
  if (corpus.notices.length > 0) {
    facts.push(`Left undrawn, as the readers say: ${corpus.notices.map((notice) => `${cell(notice.reason)}: ${count(notice.count)}`).join("; ")}.`);
  }
  if (corpus.procedures !== undefined) {
    const verdict = corpus.procedures;
    facts.push(`Held to its oracle of ${count(verdict.places)} places where C# names a stored procedure, each read by hand: ${count(verdict.joined)} joined to the file that creates the procedure, ${count(verdict.leftAlone)} rightly joined to nothing, ${count(verdict.knownMisses)} known misses, ${verdict.broken.length === 0 ? "none broken" : `${count(verdict.broken.length)} broken`}.${verdict.knownMissWhy === undefined || verdict.knownMisses === 0 ? "" : ` The known misses: ${cell(verdict.knownMissWhy)}.`}${verdict.knownMissesJoined.length === 0 ? "" : ` Joined now though listed as known misses, so the list is out of date: ${verdict.knownMissesJoined.map(code).join(", ")}.`}`);
  }
  if (corpus.lines !== undefined) {
    const verdict = corpus.lines;
    facts.push(`Held to ${count(verdict.lines)} lines read by hand in the source: ${count(verdict.held)} true lines drawn, ${count(verdict.falseDrawn)} false lines still drawn, ${count(verdict.falseUndrawn)} false lines no longer drawn, ${count(verdict.expectedMissing)} expected lines still not drawn (known misses), ${verdict.broken.length === 0 ? "no true line lost" : `${count(verdict.broken.length)} true lines no longer drawn`}.${verdict.outOfDate.length === 0 ? "" : ` Drawn otherwise than read, so the reading is out of date: ${verdict.outOfDate.map((line) => `${code(line.from)} to ${code(line.to)} (read as ${line.truth})`).join(", ")}.`}`);
  }
  for (const warning of corpus.warnings) {
    facts.push(`Said on the error stream: ${message(warning)}`);
  }
  if (corpus.warningsNotKept !== undefined) {
    facts.push(`And ${count(corpus.warningsNotKept)} more lines on the error stream, not kept here.`);
  }
  out.push(...facts.map((fact) => `- ${fact}`));

  if (corpus.procedures !== undefined && corpus.procedures.broken.length > 0) {
    out.push("");
    out.push("| Place | File and line | Wanted | Found |");
    out.push("| --- | --- | --- | --- |");
    for (const place of corpus.procedures.broken) {
      out.push(`| ${place.id} | ${code(`${place.file}:${place.line}`)} | ${cell(place.wanted)} | ${cell(place.found)} |`);
    }
  }

  if (corpus.lines !== undefined && corpus.lines.broken.length > 0) {
    out.push("");
    out.push("| True line no longer drawn | Where the source shows it |");
    out.push("| --- | --- |");
    for (const line of corpus.lines.broken) {
      out.push(`| ${code(line.from)} to ${code(line.to)} | ${cell(line.at)} |`);
    }
  }

  if (corpus.lines !== undefined && (corpus.lines.falseLines?.length ?? 0) > 0) {
    out.push("");
    out.push("| False line still drawn | Where the source shows it |");
    out.push("| --- | --- |");
    for (const line of corpus.lines.falseLines) {
      out.push(`| ${code(line.from)} to ${code(line.to)} | ${cell(line.at)} |`);
    }
  }

  const unmapped = [...corpus.couldNotMap.map((file) => ({ ...file, how: "not mapped" })), ...corpus.couldNotRead.map((file) => ({ ...file, how: "not read" }))];
  if (unmapped.length > 0) {
    out.push("");
    out.push("| File | | The tool's reason |");
    out.push("| --- | --- | --- |");
    for (const file of unmapped) {
      out.push(`| ${code(file.path)} | ${file.how} | ${message(file.reason)} |`);
    }
  }

  if (corpus.unreadLines !== undefined && corpus.unreadLines.length > 0) {
    out.push("");
    out.push("| File with lines its reader could not read | Lines |");
    out.push("| --- | --- |");
    for (const file of corpus.unreadLines.slice(0, UNREAD_LISTED)) {
      out.push(`| ${code(file.path)} | ${cell(file.lines)} |`);
    }
    if (corpus.unreadLines.length > UNREAD_LISTED) out.push(`| and ${count(corpus.unreadLines.length - UNREAD_LISTED)} more, in the JSON | |`);
  }

  if (corpus.kinds.length > 0) {
    out.push("");
    out.push("| Kind | Files | With symbols | Dependency lines | Linked to a file | With lines not read |");
    out.push("| --- | ---: | ---: | ---: | ---: | ---: |");
    for (const kind of corpus.kinds) {
      out.push(`| ${cell(kind.kind)} | ${count(kind.files)} | ${count(kind.withSymbols)} | ${count(kind.dependencyLines)} | ${count(kind.linkedLines)} | ${count(kind.withUnreadLines)} |`);
    }
  }
  return out;
}

function endingSentence(corpus: CorpusResult, limits: RunLimits): string {
  switch (corpus.ending) {
    case "not-run":
      return "failed" in corpus.fetch ? "not run, since the fetch failed." : "not run.";
    case "time-ceiling":
      return `stopped at the time ceiling, after ${count(limits.ceilingSeconds)} second${limits.ceilingSeconds === 1 ? "" : "s"}.`;
    case "memory-cap":
      return `stopped at the memory cap, when its processes held more than ${count(limits.residentMegabytes)} MiB.`;
    case "unmapped-files":
      return `finished, with exit code 1 for the files below that it could not map.`;
    case "finished":
      return "finished, with exit code 0.";
    default:
      return `${ENDING_WORDS[corpus.ending]}${corpus.exitCode === undefined || corpus.exitCode === null ? "" : `, with exit code ${corpus.exitCode}`}${corpus.signal ? `, by ${corpus.signal}` : ""}.`;
  }
}

/** A cut message as table text: marked when it was cut. */
function message(text: CutText): string {
  return `${cell(text.text)}${text.cut ? " *(cut)*" : ""}`;
}

/** Text made safe for one line of a Markdown table: Markdown's punctuation escaped, so that nothing is read as markup. */
function cell(text: string): string {
  return text.replace(/[\\`*_[\]<>|#~&]/gu, (character) => `\\${character}`);
}

/**
 * A path as a code span safe in a table: fenced by one backtick more than the longest run it holds, padded where it
 * begins or ends with one, and its `|` escaped, which a table splits on even inside a code span.
 */
function code(text: string): string {
  const longest = Math.max(0, ...[...text.matchAll(/`+/gu)].map((run) => run[0].length));
  const fence = "`".repeat(longest + 1);
  const pad = text.startsWith("`") || text.endsWith("`") ? " " : "";
  return `${fence}${pad}${text.replace(/\|/gu, "\\|")}${pad}${fence}`;
}

function count(value: number): string {
  return value.toLocaleString("en-US");
}

function optional(value: number | undefined): string {
  return value === undefined ? "" : count(value);
}

function seconds(value: number | undefined): string {
  return value === undefined ? "" : value.toFixed(1);
}

function mebibytes(bytes: number): string {
  return count(Math.round(bytes / 1048576));
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}
