/**
 * What the standing run holds a corpus to, beyond finishing: for a corpus with an oracle of the places its C# names a
 * stored procedure (`expectations/<name>.procedures.json`, each place read by hand in the source), whether the scan's
 * stored form joins each place's file to a file that creates the procedure, by the procedure's name; and for a corpus
 * with lines read by hand (`expectations/<name>.lines.json`, since 2026-12-04), whether each is drawn as it was read.
 *
 * The oracles were drawn and read on 2026-12-03 (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/
 * csharp-to-procedures/README.md). Their truth is never trimmed to fit the reader: a place the reader is known to miss
 * is listed as a known miss, with why, and is said as a miss in the table; it is not dropped. Pure: it reads nothing.
 *
 * @module
 */
import type { StoredFile } from "@live-documentation/stored-form";

/** One place of the oracle: where it is, and what was read there by hand. */
export interface OraclePlace {
  id: string;
  file: string;
  line: number;
  form: string;
  /** The expression at the place as written, a string with its quotes. */
  expression: string;
  truth: {
    /** A call that names a procedure, or a string that names none. */
    kind: "call" | "not-a-call";
    procedure: string | null;
    /** Every file and line that creates the procedure; empty when none does. */
    definedAt: Array<{ file: string; line: number; schema?: string | null }>;
    note?: string;
  };
}

/** A corpus's oracle of procedure places, with the misses the reader is known to have. */
export interface ProcedureOracle {
  repository: string;
  sample: OraclePlace[];
  /** Places the reader is known not to join, each list with why; `all` for every call the oracle holds. */
  knownMisses?: Array<{ why: string; ids: string[] | "all" }>;
}

/** What the scan did at each place, held to the oracle. */
export interface ProcedureVerdict {
  places: number;
  /** Calls joined to a file that creates the procedure they name, as the oracle wants. */
  joined: number;
  /** Places that must join nothing (no call, or a procedure no file creates) and join nothing. */
  leftAlone: number;
  /** Known misses, said as misses. */
  knownMisses: number;
  /** Known misses the scan now joins rightly: the oracle's list of misses is out of date, and says so. */
  knownMissesJoined: string[];
  /** Places where the scan differs from the oracle: each a call not joined, or a join where none is wanted. */
  broken: Array<{ id: string; file: string; line: number; wanted: string; found: string }>;
  knownMissWhy?: string;
}

/** The stored form's files by path, each with the files and names its dependency lines link. */
function linksOf(files: readonly StoredFile[]): Map<string, Array<{ to: string; symbols: string[] }>> {
  const byPath = new Map<string, Array<{ to: string; symbols: string[] }>>();
  for (const file of files) {
    const folder = file.codePath.includes("/") ? file.codePath.slice(0, file.codePath.lastIndexOf("/")) : "";
    byPath.set(file.codePath, file.dependencies.filter((dependency) => dependency.link !== undefined).map((dependency) => ({
      to: resolveDocLink(folder, dependency.link!),
      // A stored dependency line names one symbol in its label, `<target's stem>.<symbol>`.
      symbols: [...(dependency.symbols ?? []), dependency.label]
    })));
  }
  return byPath;
}

/**
 * The code path a dependency's link lands on. A link runs from one file's doc to another's, and a doc stands where
 * its file does with `.md` after the name, so the link resolved from the file's folder, its anchor and `.md` taken
 * off, is the target's code path.
 */
export function resolveDocLink(folder: string, link: string): string {
  const target = decodeURI(link.replace(/#.*$/u, "")).replace(/\.md$/u, "");
  const parts = folder === "" ? [] : folder.split("/");
  for (const segment of target.split("/")) {
    if (segment === "" || segment === ".") continue;
    if (segment === "..") parts.pop();
    else parts.push(segment);
  }
  return parts.join("/");
}

/** The last part of a SQL name, brackets off, lower case: how SQL Server compares a procedure's name. */
function lastPart(name: string): string {
  const parts = name.replace(/ \([^()]*\)$/u, "").split(".");
  return parts[parts.length - 1].replace(/^\[|\]$/gu, "").toLowerCase();
}

/**
 * One line between two files of a corpus, read by hand in the source (2026-12-04, AI-Agent-Workspace/
 * AgentSessionHistory/2026/12/2026-12-04/Probes/wild-and-legacy/README.md):
 * - `true`: a line the map drew, chosen at random, and a use in the source;
 * - `false`: a line the map drew that is no use of the other file, said as a false line while the map draws it, and
 *   counted as rightly undrawn once it no longer does; the entry stays, so that the line drawn again is said again;
 * - `expected`: a use in the source that a colleague expects a line for and the map did not draw, said as a known miss
 *   with why while it stays undrawn.
 */
export interface LinePlace {
  from: string;
  to: string;
  truth: "true" | "false" | "expected";
  /** Where the source shows it, `file:line`, and what is there. */
  at: string;
  why?: string;
}

/** A corpus's lines read by hand. */
export interface LineOracle {
  repository: string;
  /** How the drawn lines were chosen. */
  sampled: string;
  lines: LinePlace[];
}

/** What the scan drew, held to the lines read by hand. */
export interface LineVerdict {
  lines: number;
  /** True lines still drawn. */
  held: number;
  /** False lines the map still draws: said, never dropped from the oracle. */
  falseDrawn: number;
  /** False lines the map no longer draws, as it should not. */
  falseUndrawn: number;
  /** Expected lines still undrawn: the known misses. */
  expectedMissing: number;
  /** Expected lines now drawn: the oracle is out of date, and says so. */
  outOfDate: Array<{ from: string; to: string; truth: LinePlace["truth"] }>;
  /** True lines no longer drawn. */
  broken: Array<{ from: string; to: string; at: string }>;
}

/** Holds a scan's stored form to a corpus's lines read by hand. A line is drawn when `from` links any dependency to `to`. */
export function checkLines(oracle: LineOracle, files: readonly StoredFile[]): LineVerdict {
  const links = linksOf(files);
  const drawn = (place: LinePlace): boolean => (links.get(place.from) ?? []).some((link) => link.to === place.to);
  const verdict: LineVerdict = { lines: oracle.lines.length, held: 0, falseDrawn: 0, falseUndrawn: 0, expectedMissing: 0, outOfDate: [], broken: [] };
  for (const place of oracle.lines) {
    const isDrawn = drawn(place);
    if (place.truth === "true") {
      if (isDrawn) verdict.held += 1;
      else verdict.broken.push({ from: place.from, to: place.to, at: place.at });
    } else if (place.truth === "false") {
      if (isDrawn) verdict.falseDrawn += 1;
      else verdict.falseUndrawn += 1;
    } else if (isDrawn) {
      verdict.outOfDate.push({ from: place.from, to: place.to, truth: place.truth });
    } else {
      verdict.expectedMissing += 1;
    }
  }
  return verdict;
}

/**
 * What `--strict` holds a run to: each corpus whose oracle says a place broken, or a true line read by hand no longer
 * drawn, as one line a person can read. Empty when every oracle holds. Known misses, said as misses, are no finding.
 */
export function strictFindings(corpora: ReadonlyArray<{ name: string; procedures?: ProcedureVerdict; lines?: LineVerdict }>): string[] {
  const findings: string[] = [];
  for (const corpus of corpora) {
    if ((corpus.procedures?.broken.length ?? 0) > 0) findings.push(`${corpus.name}: ${corpus.procedures!.broken.length} places read by hand broken (${corpus.procedures!.broken.map((place) => place.id).join(", ")})`);
    if ((corpus.lines?.broken.length ?? 0) > 0) findings.push(`${corpus.name}: ${corpus.lines!.broken.length} true lines read by hand no longer drawn`);
  }
  return findings;
}

/** Holds a scan's stored form to a corpus's procedure oracle. */
export function checkProcedures(oracle: ProcedureOracle, files: readonly StoredFile[]): ProcedureVerdict {
  const links = linksOf(files);
  const misses = oracle.knownMisses ?? [];
  const isKnownMiss = (id: string): boolean => misses.some((list) => list.ids === "all" || list.ids.includes(id));
  const verdict: ProcedureVerdict = { places: oracle.sample.length, joined: 0, leftAlone: 0, knownMisses: 0, knownMissesJoined: [], broken: [], ...(misses.length > 0 ? { knownMissWhy: misses.map((list) => list.why).join("; ") } : {}) };
  for (const place of oracle.sample) {
    // The procedure a call names; for a string that names none, the string itself, which equals some procedure's name.
    const name = place.truth.procedure ?? place.expression.replace(/^"|"$/gu, "");
    const definers = new Set(place.truth.definedAt.map((definition) => definition.file));
    // A join to the procedure: a line from the place's file to a file that creates it, naming it.
    const joinedTo = (links.get(place.file) ?? []).filter((link) => definers.has(link.to) && link.symbols.some((symbol) => lastPart(symbol) === lastPart(name)));
    const wantsJoin = place.truth.kind === "call" && definers.size > 0;
    if (wantsJoin && joinedTo.length > 0) {
      if (isKnownMiss(place.id)) verdict.knownMissesJoined.push(place.id);
      verdict.joined += 1;
    } else if (wantsJoin && isKnownMiss(place.id)) {
      verdict.knownMisses += 1;
    } else if (wantsJoin) {
      verdict.broken.push({ id: place.id, file: place.file, line: place.line, wanted: `joined to ${[...definers].join(", ")}`, found: "not joined" });
    } else {
      // No call, or a procedure no file creates: a line to any file that creates a procedure of that name is false.
      const named = (links.get(place.file) ?? []).filter((link) => link.symbols.some((symbol) => lastPart(symbol) === lastPart(name)) && /\.sql$/iu.test(link.to));
      if (place.truth.kind === "not-a-call" && named.length > 0) {
        verdict.broken.push({ id: place.id, file: place.file, line: place.line, wanted: `no line for "${name}", which names no procedure`, found: `joined to ${named.map((link) => link.to).join(", ")}` });
      } else {
        verdict.leftAlone += 1;
      }
    }
  }
  return verdict;
}
