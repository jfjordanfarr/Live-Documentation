/**
 * What each leg of the proof on Windows writes, and how the legs are held to one another: for each folder scanned,
 * the SHA-256 of the stored form it gave, under a label that says who scanned it where ("node on win32", "page in
 * msedge on win32"). Node's command line and the scanning page each promise the same bytes for the same folder on any
 * machine; they write different heads (the page records what its list left out and names itself), so a digest is
 * held only to digests of its own kind.
 *
 * And how a result is said so that it can be read where the run's log cannot: GitHub serves a public run's
 * annotations to anyone (`GET /repos/<owner>/<repo>/check-runs/<id>/annotations`), where its log and its artifacts
 * ask for an account (measured 2026-12-04: the log answered 403). So every verdict is one annotation line as well as
 * a line of the log.
 *
 * @module
 */
import { createHash } from "node:crypto";
import * as fs from "node:fs";
import path from "node:path";

/** Who wrote a digest: the command line under Node, or the scanning page in a browser. */
export type DigestKind = "node" | "page";

/** One leg's digests, as written to a file. */
export interface DigestFile {
  format: 1;
  kind: DigestKind;
  /** Who scanned, where: "node on linux", "page in msedge on win32". */
  label: string;
  /** Folder name (as `csharp/estate`, or `real/dnn-platform`) to the SHA-256 of its stored form, in hex. */
  digests: Record<string, string>;
}

/** The SHA-256 of the bytes, in hex. */
export function sha256(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

/** A folder whose digests of one kind are not all the same, with each label's. */
export interface Disagreement {
  kind: DigestKind;
  name: string;
  by: Record<string, string>;
}

/** Every folder of every kind, sorted into those the legs agree on, those they do not, and those one leg alone scanned. */
export interface Comparison {
  /** Folders of each kind that two or more legs scanned and agree on. */
  agreed: Array<{ kind: DigestKind; name: string; labels: string[] }>;
  disagreed: Disagreement[];
  /** Folders only one leg of their kind scanned, so held to nothing. */
  alone: Array<{ kind: DigestKind; name: string; label: string }>;
}

/** Holds every leg's digest of a folder to every other leg's of the same kind. */
export function compareDigests(files: readonly DigestFile[]): Comparison {
  const byKindAndName = new Map<string, { kind: DigestKind; name: string; by: Record<string, string> }>();
  for (const file of files) {
    for (const [name, digest] of Object.entries(file.digests)) {
      const key = `${file.kind}\u0000${name}`;
      const entry = byKindAndName.get(key) ?? { kind: file.kind, name, by: {} };
      entry.by[file.label] = digest;
      byKindAndName.set(key, entry);
    }
  }
  const comparison: Comparison = { agreed: [], disagreed: [], alone: [] };
  const ordered = [...byKindAndName.values()].sort((a, b) => (a.kind + a.name < b.kind + b.name ? -1 : a.kind + a.name > b.kind + b.name ? 1 : 0));
  for (const entry of ordered) {
    const labels = Object.keys(entry.by).sort();
    if (labels.length === 1) comparison.alone.push({ kind: entry.kind, name: entry.name, label: labels[0] });
    else if (new Set(Object.values(entry.by)).size === 1) comparison.agreed.push({ kind: entry.kind, name: entry.name, labels });
    else comparison.disagreed.push(entry);
  }
  return comparison;
}

/** Every digest file in the folders and files given, a folder searched to any depth for `*.digests.json`. */
export function readDigestFiles(places: readonly string[]): DigestFile[] {
  const found: string[] = [];
  for (const place of places) {
    if (fs.statSync(place).isDirectory()) {
      for (const entry of fs.readdirSync(place, { recursive: true, withFileTypes: true })) {
        if (entry.isFile() && entry.name.endsWith(".digests.json")) found.push(path.join(entry.parentPath, entry.name));
      }
    } else {
      found.push(place);
    }
  }
  return found.sort().map((file) => {
    const read = JSON.parse(fs.readFileSync(file, "utf8")) as DigestFile;
    if (read.format !== 1 || (read.kind !== "node" && read.kind !== "page") || typeof read.label !== "string" || typeof read.digests !== "object") {
      throw new Error(`${file} is not a digest file of format 1`);
    }
    return read;
  });
}

/** Writes a leg's digests, merging into what the same file already holds (the page's cases each add their folder). */
export function writeDigests(file: string, leg: Omit<DigestFile, "format" | "digests">, digests: Record<string, string>): void {
  let held: Record<string, string> = {};
  if (fs.existsSync(file)) held = (JSON.parse(fs.readFileSync(file, "utf8")) as DigestFile).digests;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const merged: DigestFile = { format: 1, ...leg, digests: { ...held, ...digests } };
  fs.writeFileSync(file, `${JSON.stringify(merged, null, 2)}\n`);
}

type Level = "notice" | "warning" | "error";

/** Escapes a value for a workflow command, as GitHub's toolkit does: a property also loses its `:` and `,`. */
function escapeCommand(text: string, property: boolean): string {
  const escaped = text.replace(/%/gu, "%25").replace(/\r/gu, "%0D").replace(/\n/gu, "%0A");
  return property ? escaped.replace(/:/gu, "%3A").replace(/,/gu, "%2C") : escaped;
}

/**
 * Says a verdict: in a GitHub run, as an annotation that anyone can read through the API; elsewhere, as a plain line.
 * GitHub keeps at most ten annotations of each level from one step, so a step says its verdicts in few lines.
 */
export function say(level: Level, title: string, message: string, environment: NodeJS.ProcessEnv = process.env): string {
  const line = environment.GITHUB_ACTIONS === "true"
    ? `::${level} title=${escapeCommand(title, true)}::${escapeCommand(message, false)}`
    : `${level === "notice" ? "" : `${level.toUpperCase()}: `}${title}: ${message}`;
  console.log(line);
  return line;
}
