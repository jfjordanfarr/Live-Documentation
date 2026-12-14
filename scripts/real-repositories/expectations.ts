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

import type { Ending } from "./toolOutput";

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
    byPath.set(file.codePath, file.dependencies.filter((dependency) => dependency.to !== undefined).map((dependency) => ({
      to: dependency.to!,
      // A stored dependency line names one symbol in its label, `<target's stem>.<symbol>`.
      symbols: [...(dependency.symbols ?? []), dependency.label]
    })));
  }
  return byPath;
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
  /** Which false lines the map still draws. */
  falseLines: Array<{ from: string; to: string; at: string }>;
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
  const verdict: LineVerdict = { lines: oracle.lines.length, held: 0, falseDrawn: 0, falseLines: [], falseUndrawn: 0, expectedMissing: 0, outOfDate: [], broken: [] };
  for (const place of oracle.lines) {
    const isDrawn = drawn(place);
    if (place.truth === "true") {
      if (isDrawn) verdict.held += 1;
      else verdict.broken.push({ from: place.from, to: place.to, at: place.at });
    } else if (place.truth === "false") {
      if (isDrawn) {
        verdict.falseDrawn += 1;
        verdict.falseLines.push({ from: place.from, to: place.to, at: place.at });
      } else {
        verdict.falseUndrawn += 1;
      }
    } else if (isDrawn) {
      verdict.outOfDate.push({ from: place.from, to: place.to, truth: place.truth });
    } else {
      verdict.expectedMissing += 1;
    }
  }
  return verdict;
}

/** One corpus's verdict inputs checked by {@link strictFindings}. */
export interface StrictCorpus {
  name: string;
  ending: Ending;
  error?: { text: string; cut?: boolean };
  fetch?: { failed: { text: string; cut?: boolean } } | { fromCache: boolean; seconds: number };
  leftInCorpus?: { count: number; first: string[] };
  procedures?: ProcedureVerdict;
  lines?: LineVerdict;
}

/**
 * What `--strict` holds a run to: every corpus must finish cleanly without mutating the scanned folder, every
 * hand-checked procedure place and true line must hold, zero known-false lines may be drawn, and any known miss or
 * expected line now satisfied must be updated in its oracle rather than fixed in silence. Empty when every check holds.
 */
export function strictFindings(corpora: ReadonlyArray<StrictCorpus>): string[] {
  const findings: string[] = [];
  for (const corpus of corpora) {
    if (corpus.ending !== "finished") {
      const detail = corpus.error?.text ?? (corpus.fetch !== undefined && "failed" in corpus.fetch ? corpus.fetch.failed.text : undefined);
      findings.push(`${corpus.name}: scan did not finish (${corpus.ending}${detail ? `: ${detail}` : ""})`);
    }
    if ((corpus.leftInCorpus?.count ?? 0) > 0) {
      const sample = corpus.leftInCorpus!.first.join(", ");
      findings.push(`${corpus.name}: left ${corpus.leftInCorpus!.count} ${corpus.leftInCorpus!.count === 1 ? "path" : "paths"} in the corpus${sample ? ` (${sample})` : ""}`);
    }
    if ((corpus.procedures?.broken.length ?? 0) > 0) {
      findings.push(`${corpus.name}: ${corpus.procedures!.broken.length} places read by hand broken (${corpus.procedures!.broken.map((place) => place.id).join(", ")})`);
    }
    if ((corpus.procedures?.knownMissesJoined.length ?? 0) > 0) {
      findings.push(`${corpus.name}: ${corpus.procedures!.knownMissesJoined.length} known procedure misses now joined — update expectations (${corpus.procedures!.knownMissesJoined.join(", ")})`);
    }
    if ((corpus.lines?.broken.length ?? 0) > 0) {
      findings.push(`${corpus.name}: ${corpus.lines!.broken.length} true lines read by hand no longer drawn`);
    }
    if ((corpus.lines?.falseDrawn ?? 0) > 0) {
      const sample = corpus.lines!.falseLines?.map((line) => `${line.from} -> ${line.to}`).join(", ");
      findings.push(`${corpus.name}: ${corpus.lines!.falseDrawn} false lines read by hand still drawn${sample ? ` (${sample})` : ""}`);
    }
    if ((corpus.lines?.outOfDate.length ?? 0) > 0) {
      const sample = corpus.lines!.outOfDate.map((line) => `${line.from} -> ${line.to}`).join(", ");
      findings.push(`${corpus.name}: ${corpus.lines!.outOfDate.length} expected lines now drawn — update expectations (${sample})`);
    }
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
    const fileLinks = links.get(place.file) ?? [];
    const matchedSql = fileLinks.filter((link) => link.symbols.some((symbol) => lastPart(symbol) === lastPart(name)) && /\.sql$/iu.test(link.to));
    // A join to the procedure: a line from the place's file to a file that creates it, naming it.
    const joinedTo = fileLinks.filter((link) => definers.has(link.to) && link.symbols.some((symbol) => lastPart(symbol) === lastPart(name)));
    const wrongSql = matchedSql.filter((link) => !definers.has(link.to));
    const wantsJoin = place.truth.kind === "call" && definers.size > 0;
    if (wantsJoin) {
      if (wrongSql.length > 0) {
        verdict.broken.push({
          id: place.id,
          file: place.file,
          line: place.line,
          wanted: joinedTo.length > 0 ? `joined only to ${[...definers].join(", ")}` : `joined to ${[...definers].join(", ")}`,
          found: joinedTo.length > 0 ? `also joined to ${wrongSql.map((link) => link.to).join(", ")}` : `joined to wrong file ${wrongSql.map((link) => link.to).join(", ")}`
        });
      } else if (joinedTo.length > 0) {
        if (isKnownMiss(place.id)) verdict.knownMissesJoined.push(place.id);
        verdict.joined += 1;
      } else if (isKnownMiss(place.id)) {
        verdict.knownMisses += 1;
      } else {
        verdict.broken.push({ id: place.id, file: place.file, line: place.line, wanted: `joined to ${[...definers].join(", ")}`, found: "not joined" });
      }
    } else if (matchedSql.length > 0) {
      // No call, or a procedure no file creates: a line to any SQL file naming it is false.
      const why = place.truth.kind === "not-a-call" ? "which names no procedure" : "which no file creates";
      verdict.broken.push({ id: place.id, file: place.file, line: place.line, wanted: `no line for "${name}", ${why}`, found: `joined to ${matchedSql.map((link) => link.to).join(", ")}` });
    } else {
      verdict.leftAlone += 1;
    }
  }
  return verdict;
}
