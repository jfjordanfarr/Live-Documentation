/**
 * Shared documentation link resolver used by both inline 2D card prose and the
 * full detail reader so relative paths, symbol anchors, and re-exports resolve
 * identically everywhere.
 *
 * Resolves strictly against the bundled graph and Markdown inventory, follows
 * documented re-exports to their origin file, and renders missing local targets
 * as unavailable spans instead of broken links.
 */

import { symbolName } from "@live-documentation/engine/live-docs/document";
import { fileAt, type GraphFile } from "@live-documentation/engine/live-docs/graph";
import { GitHubSlugger, slugText } from "@live-documentation/engine/tooling/githubSlugger";
import { linkPath } from "@live-documentation/engine/tooling/markdownLinks";

import type { ExplorerNodePayload } from "../shared/types";
import { escapeHtml, filePathOf } from "./graph-helpers";
import type { InspectionTarget } from "./types";

/** The bundled facts against which every documentation surface resolves a link. */
export interface ReaderLinkContext {
  nodesById: ReadonlyMap<string, ExplorerNodePayload>;
  files: Readonly<Record<string, GraphFile>>;
  bundledMarkdown?: Readonly<Record<string, string>>;
}

/** Resolve against the document's real path; neither the docs root nor its extension is special. */
function resolveDocLink(relativePath: string, fromDocPath: string): string | null {
  if (!relativePath) return fromDocPath;
  const parts = relativePath.startsWith("/") ? [] : fromDocPath.split("/").slice(0, -1);
  for (const part of relativePath.split("/")) {
    if (!part || part === ".") continue;
    if (part === "..") {
      if (!parts.length) return null;
      parts.pop();
    } else parts.push(part);
  }
  return parts.join("/");
}


/**
 * Computes GitHub-style heading anchor slugs in document order for a file's symbols, matching the `#id`
 * attributes produced by `renderMarkdown` and the Markdown adapter's `#fragment` resolution.
 */
export function headingSlugsOf(symbols: readonly Pick<GraphFile["symbols"][number], "name">[]): Map<string, string> {
  const slugger = new GitHubSlugger();
  const bySymbolName = new Map<string, string>();
  for (const entry of symbols) {
    const slug = slugger.slug(slugText(symbolName(entry)));
    if (slug) {
      bySymbolName.set(entry.name, slug);
    }
  }
  return bySymbolName;
}

/** Follow a documented re-export to its origin where the bundle carries that evidence. */
export function fileInspection(
  node: ExplorerNodePayload,
  fragment: string | undefined,
  context: ReaderLinkContext,
  visited = new Set<string>()
): Extract<InspectionTarget, { kind: "file" }> {
  const whole: Extract<InspectionTarget, { kind: "file" }> = { kind: "file", nodeId: node.id };
  if (!fragment) return whole;
  const key = `${node.id}#${fragment}`;
  if (visited.has(key)) return whole;
  visited.add(key);
  const file = fileAt(context.files, node.id);
  const anchored = file?.symbols.find(entry => entry.slug === fragment);
  const reExport = file?.reExports?.find(entry => entry.slug === fragment)
    ?? (anchored ? undefined : file?.reExports?.find(entry => entry.name === fragment));
  if (reExport?.from) {
    const origin = resolveReaderTarget(reExport.from.link, node.docPath, context, visited);
    if (origin?.kind === "file") return origin;
  }
  const exact = anchored ?? file?.symbols.find(entry => entry.name === fragment);
  const named = file?.symbols.filter(entry => symbolName(entry) === fragment) ?? [];
  let block = exact ?? (named.length === 1 ? named[0] : undefined);
  if (!block && file && file.symbols.length > 0) {
    const slugs = headingSlugsOf(file.symbols);
    const lower = fragment.toLowerCase();
    block = file.symbols.find(entry => {
      const headingSlug = slugs.get(entry.name);
      return headingSlug === fragment || headingSlug === lower;
    });
  }
  const symbol = block ? block.name : node.publicSymbols.includes(fragment) ? fragment : undefined;
  return symbol ? { ...whole, symbol } : whole;
}

/** Resolve a documentation link to an exact bundled file, symbol, directory or authored document. */
export function resolveReaderTarget(
  href: string,
  fromDocPath: string,
  context: ReaderLinkContext,
  visited?: Set<string>
): InspectionTarget | null {
  href = href.trim();
  if (href.startsWith("<") && href.endsWith(">")) href = href.slice(1, -1);
  if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/iu.test(href)) return null;
  // The path and fragment as the engine reads them, by the markdown link rule's one path rule.
  const target = linkPath(href);
  const fragment = target.fragment || undefined;
  const path = resolveDocLink(target.path, fromDocPath);
  if (path === null) return null;
  for (const node of context.nodesById.values()) {
    if (node.archetype === "related-doc") continue;
    if (node.docPath === path || node.codePath === path || node.id === path) {
      return fileInspection(node, fragment, context, visited);
    }
  }
  if (context.bundledMarkdown && Object.hasOwn(context.bundledMarkdown, path)) {
    return { kind: "bundled-doc", path, ...(fragment ? { fragment } : {}) };
  }
  const directory = path.replace(/\/+$/u, "");
  const prefix = directory ? `${directory}/` : "";
  if ([...context.nodesById.keys()].some(id => filePathOf(id).startsWith(prefix))) return { kind: "directory", directory };
  return null;
}

/** An escaped, inert-until-activated link to known evidence within the bundle. */
export function readerLink(target: InspectionTarget, text: string): string {
  if (target.kind === "file") {
    return `<a href="#" class="node-link" data-node-id="${escapeHtml(target.nodeId)}"${target.symbol ? ` data-symbol="${escapeHtml(target.symbol)}"` : ""}>${text}</a>`;
  }
  if (target.kind === "directory") {
    return `<a href="#" class="directory-link" data-directory="${escapeHtml(target.directory)}">${text}</a>`;
  }
  return `<a href="#" class="bundled-doc-link" data-doc-path="${escapeHtml(target.path)}"${target.fragment ? ` data-fragment="${escapeHtml(target.fragment)}"` : ""}>${text}</a>`;
}

/** Authored Live Doc prose and bundled Markdown use exactly the same navigation rules. */
export function createReaderLinkHandler(fromDocPath: string, context: ReaderLinkContext): (href: string, text: string) => string {
  return (href, text) => {
    href = href.trim();
    if (href.startsWith("<") && href.endsWith(">")) href = href.slice(1, -1);
    const target = resolveReaderTarget(href, fromDocPath, context);
    if (target) {
      // A local authored heading does not name another evidence item or a generated symbol.
      if (href.startsWith("#") && target.kind === "file" && !target.symbol) {
        return `<a href="#" class="reader-anchor" data-fragment="${escapeHtml(linkPath(href).fragment ?? "")}">${text}</a>`;
      }
      return readerLink(target, text);
    }
    if (/^(?:https?:|mailto:|\/\/)/iu.test(href)) {
      return `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${text}</a>`;
    }
    // A source-relative path unavailable in this static bundle has no truthful reader destination.
    return `<span class="unavailable-link" title="Not included in this bundle">${text}</span>`;
  };
}
