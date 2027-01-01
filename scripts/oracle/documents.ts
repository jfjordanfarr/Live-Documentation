#!/usr/bin/env node
/**
 * Holds the readers of reStructuredText and AsciiDoc to the programs that read them for a living: docutils with Sphinx
 * (`documents-sphinx.py`) and Asciidoctor (`documents-asciidoctor.ts`). Each says of every document of a folder which
 * section titles it has, in which section each lies, and which files of the folder it leads to; what our reader says is
 * set beside it, and each difference is put in words.
 *
 * A folder that keeps `expected/restructuredtext.json` or `expected/asciidoc.json` is compared with that, so that a test
 * needs neither program; `--write` keeps the record there, each document it was made from named with its digest.
 *
 * What Sphinx does not answer without running a project's code is left out of the comparison: the modules that
 * `automodule` names. Nor does Asciidoctor know the addresses of Antora.
 *
 * Usage (the two files say how to install what they run):
 *   npm run oracle:documents -- <folder> [--python <python with Sphinx>] [--asciidoctor <folder it is installed in>] [--write]
 */
import { spawnSync } from "node:child_process";
import * as fs from "node:fs";
import path from "node:path";

import { analyzeWithLanguageAdapters, type WorkspaceFileIndex } from "@live-documentation/engine/live-docs/adapters";
import { registerNodeDiskFallback } from "@live-documentation/engine/tooling/nodeHost";

import { readWithAsciidoctor } from "./documents-asciidoctor";
import { listFixtureFiles } from "./fixture";
import { sourceDigests } from "./sources";

/** What a program said of one document: its titles with their levels, in order, and the files it leads to, by their paths from the folder. */
export interface DocumentAnswer {
  titles: Array<{ level: number; title: string }>;
  files: string[];
}

/** The record of a folder: the program that made it, its answers, and the documents it was made from with their digests. */
export interface DocumentsRecord {
  tool: string;
  files: Record<string, DocumentAnswer>;
  sources?: Record<string, string>;
}

/** The two formats, each with the files it is written in, where a folder keeps its record, and what makes that. */
export const DOCUMENT_ORACLES = {
  restructuredtext: { ending: /\.rst$/u, record: "expected/restructuredtext.json", madeBy: "documents-sphinx.py" },
  asciidoc: { ending: /\.(?:adoc|asciidoc)$/u, record: "expected/asciidoc.json", madeBy: "documents-asciidoctor.ts" }
} as const;

/** The name of a format whose reader has a program to be held to. */
export type DocumentFormatName = keyof typeof DOCUMENT_ORACLES;

/** Asks Sphinx about a folder, through the Python it is installed for. */
function readWithSphinx(root: string, python: string): DocumentsRecord {
  const run = spawnSync(python, ["-W", "ignore", path.join(__dirname, DOCUMENT_ORACLES.restructuredtext.madeBy), root], { encoding: "utf8", maxBuffer: 1 << 28 });
  if (run.status !== 0) throw new Error(`Sphinx stopped: ${run.stderr || run.error?.message}`);
  return JSON.parse(run.stdout) as DocumentsRecord;
}

/** The documents of a folder in one format, folder-relative. */
export const documentSources = (folder: string, format: DocumentFormatName): string[] =>
  listFixtureFiles(folder).filter((file) => DOCUMENT_ORACLES[format].ending.test(file)).sort();

/** How many sections each title lies in, by the levels of those before it. */
function depths(titles: DocumentAnswer["titles"]): number[] {
  const around: number[] = [];
  return titles.map(({ level }) => {
    while (around.length > 0 && around[around.length - 1] >= level) around.pop();
    return around.push(level) - 1;
  });
}

/** Every way the reader's answers differ from the record, in words. */
export async function compareDocuments(folder: string, record: DocumentsRecord): Promise<string[]> {
  const root = path.resolve(folder), fileIndex: WorkspaceFileIndex = new Set(listFixtureFiles(root));
  const found: string[] = [];
  for (const [file, answer] of Object.entries(record.files)) {
    const ours = await analyzeWithLanguageAdapters({ absolutePath: path.join(root, file), workspaceRoot: root, fileIndex });
    const said = (titles: Array<[title: string, depth: number]>): string[] => titles.map(([title, depth]) => `${">".repeat(depth)}${title}`);
    const expected = said(depths(answer.titles).map((depth, index) => [answer.titles[index].title, depth]));
    const titles = said((ours?.symbols ?? []).map((symbol) => [symbol.name, symbol.owner === undefined ? 0 : symbol.owner.split(".").length]));
    for (const title of expected) if (!titles.includes(title)) found.push(`${file}: the title ${JSON.stringify(title)} is not read`);
    for (const title of titles) if (!expected.includes(title)) found.push(`${file}: the title ${JSON.stringify(title)} is read, and is none`);
    if (titles.length === expected.length && titles.every((title) => expected.includes(title)) && titles.join("\n") !== expected.join("\n")) found.push(`${file}: the titles are read in another order`);
    const linked = (ours?.dependencies ?? []).flatMap(({ resolvedPath }) => resolvedPath ? [resolvedPath] : []);
    for (const target of answer.files) if (!linked.includes(target)) found.push(`${file}: the link to ${target} is not read`);
    for (const target of linked) if (!answer.files.includes(target)) found.push(`${file}: the link to ${target} is read, and is none`);
  }
  return found.sort();
}

function main(): Promise<void> {
  const args = process.argv.slice(2);
  const valueOf = (name: string): string | undefined => args.includes(name) ? args[args.indexOf(name) + 1] : undefined;
  const folder = args[0];
  if (folder === undefined || folder.startsWith("--")) {
    console.log("Usage: npm run oracle:documents -- <folder> [--python <python with Sphinx>] [--asciidoctor <folder it is installed in>] [--write]");
    process.exit(1);
  }
  registerNodeDiskFallback();
  const root = path.resolve(folder), write = args.includes("--write");
  return (async () => {
    for (const format of Object.keys(DOCUMENT_ORACLES) as DocumentFormatName[]) {
      const { record: kept, madeBy } = DOCUMENT_ORACLES[format], sources = documentSources(root, format), keptFile = path.join(root, kept);
      const program = format === "restructuredtext" ? valueOf("--python") : valueOf("--asciidoctor");
      if (sources.length === 0) continue;
      let record: DocumentsRecord;
      if (program === undefined) {
        if (!fs.existsSync(keptFile)) {
          console.log(`${format}: ${sources.length} documents, not compared: name the program that reads them (see ${madeBy})`);
          continue;
        }
        record = JSON.parse(fs.readFileSync(keptFile, "utf8")) as DocumentsRecord;
      } else {
        const answers = format === "restructuredtext" ? readWithSphinx(root, program) : readWithAsciidoctor(root, sources, program);
        record = { ...answers, sources: sourceDigests(root, sources) };
        if (write) {
          fs.mkdirSync(path.dirname(keptFile), { recursive: true });
          fs.writeFileSync(keptFile, `${JSON.stringify(record, null, 2)}\n`);
        }
      }
      const answers = Object.values(record.files), differences = await compareDocuments(root, record);
      console.log(`${format} against ${record.tool}: ${answers.length} documents, ${answers.reduce((sum, { titles }) => sum + titles.length, 0)} titles, ${answers.reduce((sum, { files }) => sum + files.length, 0)} links; ${differences.length} differences`);
      for (const difference of differences) console.log(`  ${difference}`);
    }
  })();
}

if (require.main === module) void main();
