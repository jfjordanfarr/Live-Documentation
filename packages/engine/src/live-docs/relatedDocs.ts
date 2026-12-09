/**
 * A file's related documents, both ways: the documents a Live Doc's authored
 * words link to, its related documents since 2026-01-06, the Explorer's purple
 * Related Docs and, since 2026-10-20, a part of every step of the history; and
 * the documents whose own markdown links name the file or its doc, the `Cited
 * By` section the generator writes since 2026-10-22.
 *
 * @remarks
 * A related document is a markdown file, other than a Live Doc, inside the
 * workspace and not excluded by the configuration's bundle exclusions. Only
 * authored words link to one: the generated sections link to Live Docs alone
 * (measured over this repository on 2026-10-20, 876 such links, every one
 * authored). The graph carries each doc's authored block verbatim, so the
 * forward rule reads the graph, never the docs on disk; whether the document
 * stands is for the caller, who can see the tree. The reverse rule reads the
 * documents themselves, which the generator discovers and hands over as text,
 * so that the section it writes is what the Explorer and the CLI read back. In
 * either direction a link is read by CommonMark's rule, which the Explorer's
 * renderer and the markdown link audit read by too (`tooling/markdownLinks.ts`):
 * a link inside fenced or inline code is not one. Kept apart from `graph.ts`,
 * which the browser client loads, so that the glob matcher stays out of it.
 *
 * @module
 */

import { minimatch } from "minimatch";

import { readMarkdownLinks } from "../tooling/markdownLinks";
import { linkTarget, resolveDocLink, type DocLocation } from "./graph";

/** The suffixes of a markdown document, whose links are markdown links. */
const MARKDOWN_SUFFIXES = [".md", ".markdown"];

/**
 * The destinations of every link and image in a markdown text, inline (`[text](destination)`) or by reference
 * (`[text][label]` with `[label]: destination` elsewhere in the text), in order, as CommonMark reads them: their
 * backslash escapes and character references resolved, their percent-encoding and fragments kept. A document that
 * cites a file by a reference cites it (the root's ruling, 2026-11-19). An autolink is an absolute URL, which names no
 * file of the workspace.
 */
export function markdownLinkTargets(text: string): string[] {
  return readMarkdownLinks(text).links.filter((link) => link.kind !== "autolink").map((link) => link.destination);
}

/** True for a markdown document by its suffix, whatever its case. */
export function isMarkdownDocument(relativePath: string): boolean {
  const lower = relativePath.toLowerCase();
  return MARKDOWN_SUFFIXES.some((suffix) => lower.endsWith(suffix));
}

/**
 * The workspace-relative paths of the documents a file's authored Live Doc words
 * or composed top-level source description link to, each once, sorted: what the
 * file cites. Both `authored` and `description` live in the Live Doc's relative
 * coordinate frame (`composeDescription` rebases source-relative links to `docPath`).
 *
 * @param file - The file: its doc path and authored block, plus optional code path and composed description.
 * @param location - Where the Live Docs are, so that a link to one is told from a link to a document.
 * @param exclude - Workspace-relative glob patterns of documents that are neither bundled nor linked (`bundleExclude`).
 */
export function relatedDocsOf(
  file: { docPath: string; authored: string; codePath?: string; description?: string },
  location: DocLocation,
  exclude: readonly string[] = []
): string[] {
  const documents = new Set<string>();
  const collect = (text: string): void => {
    for (const link of markdownLinkTargets(text)) {
      if (!isMarkdownDocument(link.split("#", 2)[0])) {
        continue;
      }
      const resolved = resolveDocLink(file.docPath, link);
      // A Live Doc is a file of the graph, wired by its own edges, not a document beside it.
      if (resolved === undefined || resolved === file.docPath || (file.codePath !== undefined && resolved === file.codePath) || linkTarget(file.docPath, link, location)) {
        continue;
      }
      if (excluded(resolved, exclude)) {
        continue;
      }
      documents.add(resolved);
    }
  };
  collect(file.authored);
  if (file.description) {
    collect(file.description);
  }
  return [...documents].sort(compare);
}

/** A document as the generator hands it over: its workspace-relative path, with forward slashes, and its text. */
export interface DocumentText {
  path: string;
  text: string;
}

/**
 * The documents that cite each file: for every documented file that a
 * document's markdown links name, by its own path or its doc's, the citing
 * documents' workspace-relative paths, each once, sorted, by the file's path.
 * A document that cites no file is in no entry, as a document no doc cites is
 * in no bundle: a document is related to the code by a link, one way or the
 * other, or not at all.
 *
 * @param documents - The workspace's markdown documents, as discovery finds them; another kind of document has no markdown links.
 * @param files - The workspace-relative paths of the documented files, the generator's file index.
 * @param location - Where the Live Docs are, so that a link to a doc names its file.
 * @param exclude - Workspace-relative glob patterns of documents that are neither bundled nor linked (`bundleExclude`).
 */
export function citingDocuments(documents: Iterable<DocumentText>, files: ReadonlySet<string>, location: DocLocation, exclude: readonly string[] = []): Map<string, string[]> {
  const cited = new Map<string, Set<string>>();
  for (const document of documents) {
    // A scanned Markdown file is already in `files` with first-class outbound edges in the graph; skip writing a duplicate `Cited By` entry.
    if (!isMarkdownDocument(document.path) || files.has(document.path) || excluded(document.path, exclude)) {
      continue;
    }
    for (const link of markdownLinkTargets(document.text)) {
      const file = citedFile(document.path, link, files, location);
      if (file === undefined) {
        continue;
      }
      const citers = cited.get(file) ?? new Set<string>();
      citers.add(document.path);
      cited.set(file, citers);
    }
  }
  return new Map([...cited].sort(([a], [b]) => compare(a, b)).map(([file, citers]) => [file, [...citers].sort(compare)]));
}

/** The documented file a document's link names, by the file's own path or its doc's; undefined for anything else. */
function citedFile(documentPath: string, link: string, files: ReadonlySet<string>, location: DocLocation): string | undefined {
  const doc = linkTarget(documentPath, link, location);
  if (doc) {
    return files.has(doc.codePath) ? doc.codePath : undefined;
  }
  const resolved = resolveDocLink(documentPath, link);
  return resolved !== undefined && files.has(resolved) ? resolved : undefined;
}

/** Whether the configuration's bundle exclusions (`bundleExclude`) name a document, by its workspace-relative path. */
export function excluded(workspacePath: string, exclude: readonly string[]): boolean {
  return exclude.some((pattern) => minimatch(workspacePath, pattern, { dot: true }));
}

function compare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
