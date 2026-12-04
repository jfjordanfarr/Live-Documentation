// The held measure of members over the corpora: every member Roslyn sees a C# file declare that the C# reader draws
// (`roslyn-members.cs`: public, protected or internal, or in an interface) is drawn in the corpus's scan by its name on
// its line, or that line is among the file's unread lines; any other is a member lost silently. For the census of
// files the readers could not read (README.md beside this).
//
// Usage (from the repository root):
//   npx tsx --tsconfig ./tsconfig.base.json <this folder>/members-held.mts <members.jsonl> <runs folder> <folder=corpus>…
// where each `<folder=corpus>` maps a folder given to roslyn-members.cs to the corpus whose `<runs>/<corpus>/scan.fpk` holds its scan.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const REPO = process.cwd();
const { readScan } = await import(pathToFileURL(path.join(REPO, "packages/stored-form/src/storedForm.ts")).href);
const [membersFile, runs, ...mapping] = process.argv.slice(2);
const corpusOf = new Map(mapping.map((pair) => pair.split("=") as [string, string]));
const byCorpus = new Map<string, Array<{ path: string; members: Array<[string, number]> }>>();
for (const line of fs.readFileSync(membersFile, "utf8").split("\n")) {
  if (!line.trim()) continue;
  const row = JSON.parse(line) as { folder: string; path: string; members: Array<[string, number]> };
  const corpus = corpusOf.get(row.folder);
  if (!corpus) continue;
  byCorpus.set(corpus, [...(byCorpus.get(corpus) ?? []), row]);
}
for (const [corpus, rows] of byCorpus) {
  const read = await readScan(new Uint8Array(fs.readFileSync(path.join(runs, corpus, "scan.fpk"))));
  if (!read.ok) throw new Error(`${corpus}: ${read.reason}`);
  const files = new Map<string, any>(read.value.files.map((file: any) => [file.codePath, file]));
  let members = 0, drawn = 0, unread = 0;
  const lost: string[] = [];
  for (const row of rows) {
    const file = files.get(row.path);
    if (!file) continue;
    const symbols = new Set<string>(file.symbols.map((symbol: any) => `${symbol.name.replace(/ \([^()]*\)$/u, "").replace(/^@/u, "")}\u0000${symbol.source?.line}`));
    const isUnread = (line: number): boolean => (file.unreadLines ?? []).some((run: any) => run.from <= line && line <= run.to);
    for (const [name, line] of row.members) {
      members += 1;
      if (symbols.has(`${name}\u0000${line}`)) drawn += 1;
      else if (isUnread(line)) unread += 1;
      else lost.push(`${row.path}:${line} ${name}`);
    }
  }
  console.log(`## ${corpus}: ${members} members Roslyn sees; ${drawn} drawn on their line, ${unread} on a line said unread, ${lost.length} neither`);
  for (const item of lost.slice(0, 40)) console.log(`  ${item}`);
  if (lost.length > 40) console.log(`  and ${lost.length - 40} more`);
}
