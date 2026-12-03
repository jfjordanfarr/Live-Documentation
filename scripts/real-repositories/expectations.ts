/**
 * What the standing run holds a corpus to, beyond finishing: for a corpus with an oracle of the places its C# names a
 * stored procedure (`expectations/<name>.procedures.json`, each place read by hand in the source), whether the scan's
 * stored form joins each place's file to a file that creates the procedure, by the procedure's name.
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
