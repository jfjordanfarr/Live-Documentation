/**
 * What Asciidoctor reads in a folder's AsciiDoc, for the record that holds our reader to it (`documents.ts`). Run at
 * development time only, with an Asciidoctor installed apart from this repository; no test needs one:
 *
 *     npm install --prefix <somewhere> --ignore-scripts @asciidoctor/core@3.0.4
 *
 * For each document: its section titles with their levels, in order, and the files of the folder it leads to: what it
 * includes, its pictures and recordings, and the links and cross references that are relative paths. An include is named
 * and nothing is taken in, since what a file holds is its own, and is read there.
 */
import * as fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

import type { DocumentAnswer, DocumentsRecord } from "./documents";

/** As much of Asciidoctor's interface as is asked here. */
interface Block {
  getBlocks?(): Block[];
  getContext?(): string;
  getLevel(): number;
  getTitle(): string | undefined;
}
interface AsciidoctorDocument extends Block {
  hasHeader(): boolean;
  getDocumentTitle(): unknown;
  convert(): string;
}
interface IncludeReader {
  pushInclude(lines: string[], file: string, path: string, line: number, attributes: unknown): unknown;
}
interface IncludeProcessor {
  handles(takes: () => boolean): void;
  process(run: (document: unknown, reader: IncludeReader, target: string, attributes: unknown) => unknown): void;
}
interface Asciidoctor {
  load(text: string, options: Record<string, unknown>): AsciidoctorDocument;
  getCoreVersion(): string;
  Extensions: { create(): { includeProcessor(define: (this: IncludeProcessor) => void): void } };
  LoggerManager: { setLogger(logger: unknown): void };
  NullLogger: { create(): unknown };
}

const ENTITIES: Readonly<Record<string, string>> = { amp: "&", lt: "<", gt: ">", quot: "\"", nbsp: " " };
/** The marks that Asciidoctor sets for the ones that were typed. */
const TYPED: ReadonlyArray<readonly [set: RegExp, typed: string]> = [
  [/[\u2018\u2019]/gu, "'"], [/[\u201c\u201d]/gu, "\""], [/\u2009?\u2014\u2009?/gu, " -- "], [/\u2026/gu, "..."], [/\u200b/gu, ""],
  [/\u2192/gu, "->"], [/\u2190/gu, "<-"], [/\u21d2/gu, "=>"], [/\u21d0/gu, "<="]
];

/** What a title shows, from the HTML it becomes. */
function shown(html: string): string {
  const text = html.replace(/<[^>]*>/gu, "")
    .replace(/&#(\d+);/gu, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&([a-z]+);/gu, (whole, name: string) => ENTITIES[name] ?? whole);
  return TYPED.reduce((said, [set, typed]) => said.replace(set, typed), text).replace(/\s+/gu, " ").trim();
}

/** Every title of a document, with its level, the document's own first. */
function titlesOf(document: AsciidoctorDocument): DocumentAnswer["titles"] {
  const own = document.hasHeader() ? shown(String(document.getDocumentTitle() ?? "")) : "";
  const under = (block: Block): DocumentAnswer["titles"] => (block.getBlocks?.() ?? [])
    .filter((child) => child.getContext?.() === "section")
    .flatMap((child) => [{ level: child.getLevel() + 1, title: shown(child.getTitle() ?? "") }, ...under(child)]);
  return [...(own ? [{ level: 1, title: own }] : []), ...under(document)];
}

/** Asks the Asciidoctor installed in a folder about these documents of another. */
export function readWithAsciidoctor(root: string, files: readonly string[], installed: string): DocumentsRecord {
  const load = createRequire(path.join(path.resolve(installed), "asked-from-here.js"));
  const asciidoctor = (load("@asciidoctor/core") as () => Asciidoctor)();
  const { version } = JSON.parse(fs.readFileSync(path.join(path.resolve(installed), "node_modules/@asciidoctor/core/package.json"), "utf8")) as { version: string };
  asciidoctor.LoggerManager.setLogger(asciidoctor.NullLogger.create());

  const answers: Record<string, DocumentAnswer> = {};
  for (const file of files) {
    const absolute = path.join(root, file), targets = new Set<string>();
    const leadsTo = (written: string): void => {
      if (written === "" || /^[a-z][a-z0-9+.-]*:|^[/#]/iu.test(written)) return;
      const target = path.resolve(path.dirname(absolute), decodeURIComponent(written.replace(/[?#].*$/u, "")));
      const relative = path.relative(root, target).split(path.sep).join("/");
      if (!relative.startsWith("../") && relative !== file && fs.statSync(target, { throwIfNoEntry: false })?.isFile()) targets.add(relative);
    };
    const registry = asciidoctor.Extensions.create();
    registry.includeProcessor(function () {
      this.handles(() => true);
      this.process((_document, reader, target, attributes) => {
        leadsTo(target);
        return reader.pushInclude([], target, target, 1, attributes);
      });
    });
    const document = asciidoctor.load(fs.readFileSync(absolute, "utf8"), { safe: "safe", extension_registry: registry, attributes: { relfilesuffix: ".adoc" } });
    const titles = titlesOf(document);
    for (const [, address] of document.convert().matchAll(/<(?:a|img|video|audio|source)\b[^>]*?\s(?:href|src)="([^"]*)"/gu)) leadsTo(address.replace(/&amp;/gu, "&"));
    answers[file] = { titles, files: [...targets].sort() };
  }
  return { tool: `Asciidoctor ${asciidoctor.getCoreVersion()}, as @asciidoctor/core ${version} carries it`, files: answers };
}
