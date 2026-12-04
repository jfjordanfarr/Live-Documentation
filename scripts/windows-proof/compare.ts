/**
 * The last step of the proof on Windows: every leg's digests (`*.digests.json`, from `facts.ts` on each machine and
 * from the scanning page in each browser) held to one another, so that a folder scanned on Windows gives the same
 * stored form, byte for byte, as on Linux, and the page in Edge the same as in Chromium.
 *
 *   npx tsx --tsconfig tsconfig.base.json scripts/windows-proof/compare.ts <folder or file> ...
 *
 * Exits 1 when any folder's digests of one kind disagree, or when there was nothing to compare.
 *
 * @module
 */
import { runCommand, UsageError } from "../live-docs/cli";
import { compareDigests, readDigestFiles, say } from "./digests";

async function main(): Promise<void> {
  const places = process.argv.slice(2);
  if (places.length === 0 || places.includes("--help") || places.includes("-h")) {
    if (places.length === 0) throw new UsageError("name the folders or files of digests to compare.");
    console.log("Usage: npx tsx --tsconfig tsconfig.base.json scripts/windows-proof/compare.ts <folder or file> ...");
    return;
  }
  const files = readDigestFiles(places);
  const legs = files.map((file) => `${file.label} (${Object.keys(file.digests).length})`).join(", ");
  console.log(`[windows-proof:compare] ${files.length} legs: ${legs}.`);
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
  if (disagreed.length === 0) {
    const kinds = (kind: string): number => agreed.filter((entry) => entry.kind === kind).length;
    say("notice", "Same bytes on every machine", `${agreed.length} folders gave one stored form on every leg that scanned them (${kinds("node")} by the command line, ${kinds("page")} by the page); legs: ${legs}.${alone.length > 0 ? ` ${alone.length} folders were scanned by one leg only.` : ""}`);
    return;
  }
  for (const entry of disagreed.slice(0, 9)) {
    say("error", "Same bytes on every machine", `${entry.kind === "node" ? "the command line" : "the page"} gave ${entry.name} different stored forms: ${Object.entries(entry.by).map(([label, digest]) => `${label} ${digest.slice(0, 16)}`).join("; ")}`);
  }
  if (disagreed.length > 9) say("error", "Same bytes on every machine", `and ${disagreed.length - 9} more folders differ; the step's log lists each.`);
  process.exitCode = 1;
}

runCommand("windows-proof:compare", main);
