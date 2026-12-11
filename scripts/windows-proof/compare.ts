/**
 * The last step of the proof on Windows: every leg's digests (`*.digests.json`, from `facts.ts` on each machine and
 * from the scanning page in each browser) held to one another, so that a folder scanned on Windows gives the same
 * stored form, byte for byte, as on Linux, and the page in Edge the same as in Chromium.
 *
 *   npm run proof:windows:compare -- <folder or file> ...
 *
 * Exits 1 when any folder's digests of one kind disagree, when an expected leg is absent or omitted committed sample
 * folders that another leg of its kind scanned, or when there was nothing to compare.
 *
 * @module
 */
import { optionValue, runCommand, UsageError } from "../live-documentation/cli";
import { compareDigests, readDigestFiles, say, type DigestFile, type DigestKind } from "./digests";

/** An expected leg that wrote some digests, but left out committed sample folders another leg of its kind scanned. */
export interface IncompleteLeg {
  kind: DigestKind;
  label: string;
  missing: string[];
}

/**
 * Finds any expected leg that omitted non-`real/` folders scanned by another leg of the same kind.
 *
 * Every committed sample folder (under Node, and both chosen and dropped roads in the page) is local and deterministic
 * on every machine. A leg missing any of them stopped short (for example a browser job that wrote `chosen` digests and
 * never ran `dropped`, or timed out partway through Edge) and must not report green. External `real/` repositories are
 * excluded because a transient fetch failure on one OS is already reported by `real-verdict.ts`.
 */
export function incompleteExpectedLegs(files: readonly DigestFile[], expected: readonly string[]): IncompleteLeg[] {
  if (expected.length === 0) return [];
  const expectedSet = new Set(expected);
  const namesByKind = new Map<DigestKind, Set<string>>();
  for (const file of files) {
    let names = namesByKind.get(file.kind);
    if (names === undefined) {
      names = new Set();
      namesByKind.set(file.kind, names);
    }
    for (const name of Object.keys(file.digests)) {
      if (!name.startsWith("real/")) names.add(name);
    }
  }
  const incomplete: IncompleteLeg[] = [];
  for (const file of files) {
    if (!expectedSet.has(file.label)) continue;
    const expectedNames = namesByKind.get(file.kind);
    if (!expectedNames) continue;
    const missing = [...expectedNames].filter((name) => !(name in file.digests)).sort();
    if (missing.length > 0) incomplete.push({ kind: file.kind, label: file.label, missing });
  }
  return incomplete.sort((a, b) => (a.label < b.label ? -1 : a.label > b.label ? 1 : 0));
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  if (argv.includes("--help") || argv.includes("-h")) {
    console.log("Usage: npm run proof:windows:compare -- [--expect <label>]... <folder or file> ...");
    console.log("--expect names a leg that must be among those read, as \"page in msedge on win32\" (can repeat).");
    return;
  }
  const places: string[] = [];
  const expected: string[] = [];
  for (let index = 0; index < argv.length; index += 1) {
    if (argv[index] === "--expect") expected.push(optionValue(argv, ++index, "--expect"));
    else places.push(argv[index]);
  }
  if (places.length === 0) throw new UsageError("name the folders or files of digests to compare.");
  const files = readDigestFiles(places);
  const legs = files.map((file) => `${file.label} (${Object.keys(file.digests).length})`).join(", ");
  console.log(`[windows-proof:compare] ${files.length} legs: ${legs}.`);
  // A leg that never ran writes nothing, and the others would agree without it: so the legs a run must have are named.
  const missing = expected.filter((label) => !files.some((file) => file.label === label));
  for (const label of missing) say("error", "Same bytes on every machine", `no digests from ${label}: that leg did not run or wrote nothing, so nothing of it was compared.`);
  const incomplete = incompleteExpectedLegs(files, expected);
  for (const leg of incomplete) {
    console.log(`  MISSING ${leg.kind} ${leg.label}: missing ${leg.missing.length} (${leg.missing.join(", ")})`);
  }
  if (missing.length > 0 || incomplete.length > 0) process.exitCode = 1;
  const { agreed, disagreed, alone } = compareDigests(files);
  for (const entry of agreed) console.log(`  same    ${entry.kind} ${entry.name}: ${entry.labels.join(", ")}`);
  for (const entry of alone) console.log(`  alone   ${entry.kind} ${entry.name}: only ${entry.label} scanned it`);
  for (const entry of disagreed) {
    console.log(`  DIFFER  ${entry.kind} ${entry.name}: ${Object.entries(entry.by).map(([label, digest]) => `${label} ${digest.slice(0, 16)}`).join(", ")}`);
  }
  if (agreed.length + disagreed.length === 0) {
    say("error", "Same bytes on every machine", `nothing was scanned by two legs, so nothing could be compared (legs: ${legs || "none"}).`);
    process.exitCode = 1;
    return;
  }
  if (disagreed.length === 0 && missing.length === 0 && incomplete.length === 0) {
    const kinds = (kind: string): number => agreed.filter((entry) => entry.kind === kind).length;
    say("notice", "Same bytes on every machine", `${agreed.length} folders gave one stored form on every leg that scanned them (${kinds("node")} by the command line, ${kinds("page")} by the page); legs: ${legs}.${alone.length > 0 ? ` ${alone.length} folders were scanned by one leg only.` : ""}`);
    return;
  }
  let errorsEmitted = missing.length;
  for (const leg of incomplete) {
    if (errorsEmitted >= 9) break;
    const shown = leg.missing.slice(0, 4).join(", ");
    const rest = leg.missing.length > 4 ? `, and ${leg.missing.length - 4} more` : "";
    const noun = leg.missing.length === 1 ? "digest" : "digests";
    say("error", "Same bytes on every machine", `${leg.label} missed ${leg.missing.length} sample ${noun} present on another ${leg.kind} leg (${shown}${rest}).`);
    errorsEmitted += 1;
  }
  const room = Math.max(1, 9 - errorsEmitted);
  for (const entry of disagreed.slice(0, room)) {
    say("error", "Same bytes on every machine", `${entry.kind === "node" ? "the command line" : "the page"} gave ${entry.name} different stored forms: ${Object.entries(entry.by).map(([label, digest]) => `${label} ${digest.slice(0, 16)}`).join("; ")}`);
  }
  if (disagreed.length > room) say("error", "Same bytes on every machine", `and ${disagreed.length - room} more folders differ; the step's log lists each.`);
  process.exitCode = 1;
}

if (require.main === module) {
  runCommand("windows-proof:compare", main);
}
