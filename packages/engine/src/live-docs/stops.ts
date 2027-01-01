/**
 * The closed inventory of where static reading stops: eight fixed reasons covering every reader notice,
 * unanswered name, unreadable or unsupported file, unpublished-code boundary, and left-out connection count.
 *
 * Every engine reader sentence maps into this table so neither the Explorer nor `inspect` invents free-text
 * categories or drops an omission. Left-out entries carry counts only and never name excluded files.
 *
 * @module stops
 */

import { isUnsupported } from "../config/liveDocumentationConfig";
import { compareText } from "../tooling/compareText";
import { lineSpansWords, type LeftUnlinked } from "./document";
import { fileAt, type GraphFile, type LiveDocGraph } from "./graph";

/** The eight closed stop-reason identifiers shared by engine, CLI, and Explorer. */
export type StopReasonCode =
  | "unanswered"
  | "ambiguous"
  | "runtime-value"
  | "internal-code"
  | "not-read"
  | "unsupported"
  | "left-out"
  | "unresolved";

/** Display metadata for one closed stop reason. */
export interface StopReasonInfo {
  readonly code: StopReasonCode;
  /** Concise chip label (at most two words) for UI and CLI summaries. */
  readonly label: string;
  /** Plain-English explanation shown in tooltips and CLI headings. */
  readonly detail: string;
}

/** Canonical display order of the eight closed stop reasons. */
export const STOP_REASON_ORDER: readonly StopReasonCode[] = [
  "unanswered",
  "ambiguous",
  "runtime-value",
  "internal-code",
  "not-read",
  "unsupported",
  "left-out",
  "unresolved"
];

/** Exact metadata table for all eight closed stop reasons. */
export const STOP_REASONS: Readonly<Record<StopReasonCode, StopReasonInfo>> = {
  unanswered: {
    code: "unanswered",
    label: "Unanswered",
    detail: "Name nothing within reach answers"
  },
  ambiguous: {
    code: "ambiguous",
    label: "Ambiguous",
    detail: "Several matches"
  },
  "runtime-value": {
    code: "runtime-value",
    label: "Runtime value",
    detail: "Fixed at runtime or where installed"
  },
  "internal-code": {
    code: "internal-code",
    label: "Internal code",
    detail: "Starts in a file's unpublished part"
  },
  "not-read": {
    code: "not-read",
    label: "Not read",
    detail: "File not read or partly read"
  },
  unsupported: {
    code: "unsupported",
    label: "Unsupported",
    detail: "File kind not supported"
  },
  "left-out": {
    code: "left-out",
    label: "Left out",
    detail: "Left out by your list (count only, never a name)"
  },
  unresolved: {
    code: "unresolved",
    label: "Unresolved",
    detail: "Reader read the line without working out its target"
  }
};

/**
 * Exhaustive mapping from every engine reader notice sentence to its closed {@link StopReasonCode}.
 *
 * Kept as pure string keys (zero imports from `adapters/*`, `openings.ts`, or `leftOutPaths.ts`) so the
 * browser Explorer and scanning page never pull language readers into their page script. Bidirectional
 * 1:1 alignment against every exported adapter constant and every reader file is enforced by `stops.test.ts`.
 */
export const READER_REASON_ENTRIES: ReadonlyArray<readonly [string, StopReasonCode]> = [
  // 1. Unanswered — name nothing within reach answers
  ["imports of a path where the scan finds no file, left unread and labelled as written", "unanswered"],
  ["re-exports of everything a path offers where the scan finds no file, their names unknown", "unanswered"],
  ["paths no file in the workspace holds, left unlinked", "unanswered"],
  ["paths of a page that a tool made, to what it made beside it and is not kept here, left unlinked", "unanswered"],
  ["loads whose path the text fixes but no file of the workspace holds, left unlinked", "unanswered"],
  ["Entity Framework models no .edmx file in reach answers, left unlinked", "unanswered"],
  ["ASMX services whose code-behind declares no class of the name, left without a door", "unanswered"],
  ["ASMX services whose .asmx names no code-behind file of the scan (none written, one not found, or the class written in the .asmx itself), left without a door", "unanswered"],
  ["WCF services an .svc names that no C# class of the scan declares, left without a door", "unanswered"],
  ["WCF services whose class implements no service contract the scan declares, left without a door", "unanswered"],
  ["type names declared only outside the project's reach, left unlinked", "unanswered"],

  // 2. Ambiguous — several matches
  ["paths several projects hold, left unlinked", "ambiguous"],
  ["paths two files match without regard to case, left unlinked", "ambiguous"],
  ["type names several projects in reach declare, left unlinked", "ambiguous"],
  ["type names several imported namespaces declare, left unlinked", "ambiguous"],
  ["service contracts two or more files of the scan declare, left unlinked", "ambiguous"],
  ["WCF addresses two or more configurations listen on, left unlinked", "ambiguous"],
  ["WCF endpoints without a unique matching host address, left unlinked", "ambiguous"],
  ["Entity Framework models several .edmx files in reach answer, left unlinked", "ambiguous"],
  ["assembly references whose HintPath names no one project's build, of an assembly a project of the scan builds, left unlinked", "ambiguous"],
  ["names several scripts create, left unlinked", "ambiguous"],
  ["gRPC services several programs of the scan answer, left unlinked", "ambiguous"],
  ["names several C or C++ files define, left unlinked", "ambiguous"],
  ["names several Ruby files give something to, left unlinked", "ambiguous"],
  ["ASMX services whose code-behind declares two classes of the name, left without a door", "ambiguous"],
  ["ids of page elements several pages hold, left unlinked", "ambiguous"],

  // 3. Runtime value — fixed at runtime or where installed
  ["dot-sources and imports whose path the text does not fix, left unlinked", "runtime-value"],
  ["paths from the site's root, left unlinked", "runtime-value"],
  ["ids of page elements the script's text does not fix, left unlinked", "runtime-value"],

  // 7. Left out — excluded by the leave-out list (count only, never a name)
  ["connections to files the scan left out, counted and not named", "left-out"],

  // 8. Unresolved — reader read the line without working out its target
  ["names that may be the file's variable or a type, left unlinked", "unresolved"],
  ["ASMX services whose class is partial and carries no [WebService] in its code-behind, left without a door", "unresolved"],
  ["ASMX services whose class gives no contract of its own (a [WebService] name or namespace written otherwise than as a string, a proxy, a WCF contract), left without a door", "unresolved"]
];

/** Lookup map from engine notice reason sentence to closed {@link StopReasonCode}. */
export const READER_REASON_MAP: ReadonlyMap<string, StopReasonCode> = new Map(READER_REASON_ENTRIES);

/** Classify an engine reader notice sentence into one of the eight closed stop reasons, or `undefined` if unknown. */
export function classifyReaderReason(reason: string): StopReasonCode | undefined {
  return READER_REASON_MAP.get(reason);
}

/** One entry in a unified stop group. `left-out` entries carry `count` only and never `name`. */
export interface StopItem {
  /** Kept workspace file where reading stopped. */
  file: string;
  /** Written reference name, expression, or line span when applicable; always absent for `left-out`. */
  name?: string;
  /** Additional context (opening/basis, reader sentence, or whole/partly-read note). */
  detail?: string;
  /** Aggregate count when multiple references collapse into one count-only row (used by `left-out`). */
  count?: number;
}

/** One closed stop reason with its total count and individual items in deterministic order. */
export interface StopGroup {
  reason: StopReasonCode;
  label: string;
  detail: string;
  count: number;
  items: StopItem[];
}

/** Unified stop inventory across a scan or a subset of files. */
export interface StopsReport {
  /** How many files were examined. */
  examined: number;
  /** Total stop count across all eight closed reasons. */
  total: number;
  /** Non-empty stop groups in canonical {@link STOP_REASON_ORDER}. */
  groups: StopGroup[];
}

/**
 * Collect the unified stop inventory across all files in `graph`, or only the subset named in `files`.
 * Every reader sentence is folded into its closed {@link StopReasonCode}, and left-out entries record counts only.
 */
export function stopsOf(graph: LiveDocGraph, files?: Iterable<string>): StopsReport {
  const buckets = new Map<StopReasonCode, StopItem[]>(STOP_REASON_ORDER.map((code) => [code, []]));
  const targets = files ? [...new Set(files)].sort(compareText) : Object.keys(graph.files).sort(compareText);
  let examined = 0;

  for (const id of targets) {
    const file = fileAt(graph.files, id);
    if (!file) continue;
    examined += 1;
    collectFileStops(file, buckets);
  }

  const groups: StopGroup[] = [];
  let total = 0;
  for (const code of STOP_REASON_ORDER) {
    const items = buckets.get(code)!;
    if (items.length === 0) continue;
    const count = code === "left-out"
      ? items.reduce((sum, item) => sum + (item.count ?? 0), 0)
      : items.length;
    if (count === 0) continue;
    const info = STOP_REASONS[code];
    groups.push({ reason: code, label: info.label, detail: info.detail, count, items });
    total += count;
  }

  return { examined, total, groups };
}

function collectFileStops(file: GraphFile, buckets: Map<StopReasonCode, StopItem[]>): void {
  const id = file.codePath;

  // 1. Parse failures (whole or partial) vs. unsupported file kinds — same priority as `reachability` and `notReadOn`.
  if ((file.unreadLines?.length ?? 0) > 0) {
    buckets.get("not-read")!.push({
      file: id,
      name: `lines ${lineSpansWords(file.unreadLines!)}`,
      detail: file.unreadWhole === true ? "whole file" : "partly read"
    });
  } else if (isUnsupported(file)) {
    buckets.get("unsupported")!.push({ file: id });
  }

  // 2. Unanswered edges and count-only left-out connections.
  let leftOutCount = 0;
  const unansweredSeen = new Map<string, StopItem>();
  for (const edge of file.edges) {
    if (edge.to !== undefined) continue;
    if (edge.leftOut) {
      leftOutCount += 1;
    } else if (edge.basis !== undefined || edge.unresolved) {
      const detailParts = [edge.basis, edge.opening].filter(Boolean).join(", ");
      const key = `${edge.label}\0${detailParts}`;
      unansweredSeen.set(key, {
        file: id,
        name: edge.label,
        ...(detailParts ? { detail: detailParts } : {})
      });
    }
  }
  const unansweredItems = [...unansweredSeen.values()].sort(
    (left, right) => compareText(left.name ?? "", right.name ?? "") || compareText(left.detail ?? "", right.detail ?? "")
  );
  buckets.get("unanswered")!.push(...unansweredItems);

  // 3. Reader `leftUnlinked` groups classified strictly into the eight closed stop reasons.
  for (const group of file.leftUnlinked ?? []) {
    const code = classifyReaderReason(group.reason) ?? "unresolved";
    if (code === "left-out") {
      // Never record names for left-out entries.
      leftOutCount += group.names.length;
      continue;
    }
    const target = buckets.get(code)!;
    for (const name of group.names) {
      target.push({ file: id, name, detail: group.reason });
    }
  }

  if (leftOutCount > 0) {
    buckets.get("left-out")!.push({ file: id, count: leftOutCount });
  }
}

/** One reason, in the run's own words, with how many names it holds across the scan and the files that hold them. */
export interface LeftUnlinkedReason {
  reason: string;
  /** The names it holds, counted once a file. */
  names: number;
  /** Each file whose doc gives the reason, in path order, with the names its doc lists under it. */
  files: { path: string; names: string[] }[];
}

/**
 * The scan's reasons left unlinked, the reason holding the most names first (ties by its words), each with its files in
 * path order.
 */
export function leftUnlinkedByReason(files: Iterable<{ codePath: string; leftUnlinked?: readonly LeftUnlinked[] }>): LeftUnlinkedReason[] {
  const byReason = new Map<string, LeftUnlinkedReason>();
  for (const file of files) {
    for (const group of file.leftUnlinked ?? []) {
      const entry = byReason.get(group.reason) ?? { reason: group.reason, names: 0, files: [] };
      entry.names += group.names.length;
      entry.files.push({ path: file.codePath, names: [...group.names] });
      byReason.set(group.reason, entry);
    }
  }
  for (const entry of byReason.values()) entry.files.sort((left, right) => compareText(left.path, right.path));
  return [...byReason.values()].sort((left, right) => right.names - left.names || compareText(left.reason, right.reason));
}
