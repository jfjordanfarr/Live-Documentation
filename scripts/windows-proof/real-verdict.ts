/**
 * Says what the standing run over real repositories (`npm run proof:real-repositories`) found, from the JSON it wrote,
 * as annotations a person can read without an account (`digests.ts` says why), and ends red when a corpus did not
 * finish cleanly: the run itself exits 0 whenever it wrote its table, which is right for a person reading the table
 * and wrong for a job whose colour is read first.
 *
 *   npx tsx --tsconfig tsconfig.base.json scripts/windows-proof/real-verdict.ts <real-repositories.json>
 *
 * @module
 */
import * as fs from "node:fs";

import { runCommand, UsageError } from "../live-docs/cli";
import type { CorpusResult, RunReport } from "../real-repositories/table";
import { say } from "./digests";

/** One corpus in a few words: how it ended, its time, the files mapped, and what could not be. */
export function corpusLine(corpus: CorpusResult): string {
  const parts = [`${corpus.name} ${corpus.ending}`];
  if (corpus.wallSeconds !== undefined) parts.push(`${corpus.wallSeconds.toFixed(0)} s`);
  if (corpus.mapped !== undefined) parts.push(`${corpus.mapped} mapped`);
  const notMapped = corpus.couldNotMap.length + corpus.couldNotRead.length;
  if (notMapped > 0) parts.push(`${notMapped} not mapped`);
  if (corpus.procedures !== undefined && corpus.procedures.broken.length > 0) parts.push(`${corpus.procedures.broken.length} procedure places broken`);
  if ("failed" in corpus.fetch) parts.push(`fetch failed: ${corpus.fetch.failed.text}`);
  if (corpus.error !== undefined) parts.push(corpus.error.text);
  return parts.join(", ");
}

/** Whether a corpus finished with every file mapped and its oracle, where it has one, unbroken. */
export function corpusClean(corpus: CorpusResult): boolean {
  return corpus.ending === "finished" && (corpus.procedures === undefined || corpus.procedures.broken.length === 0);
}

async function main(): Promise<void> {
  const file = process.argv[2];
  if (file === undefined) throw new UsageError("name the real-repositories.json the run wrote.");
  const report = JSON.parse(fs.readFileSync(file, "utf8")) as RunReport;
  const where = `${report.machine.platform}, ${report.machine.cpus} cores, Node ${report.machine.node}`;
  const unclean = report.corpora.filter((corpus) => !corpusClean(corpus));
  const title = `Real repositories on ${report.machine.platform}`;
  if (unclean.length === 0) {
    say("notice", title, `${report.corpora.length} corpora, every one finished with every file mapped (${where}): ${report.corpora.map(corpusLine).join("; ")}`);
    return;
  }
  for (const corpus of unclean.slice(0, 9)) say("error", title, corpusLine(corpus));
  say("notice", title, `${report.corpora.length - unclean.length} of ${report.corpora.length} corpora finished cleanly (${where}): ${report.corpora.filter(corpusClean).map(corpusLine).join("; ")}`);
  process.exitCode = 1;
}

runCommand("windows-proof:real-verdict", main);
