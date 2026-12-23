/**
 * What a file's author wrote, brought to its card on the 2D map: the first paragraph as plain words, the reader that a
 * name opens, and the menu that names the connections a card returns in a cycle.
 */

import type { GraphFile } from "@live-documentation/engine/live-docs/graph";
import { pathTo, walk } from "@live-documentation/engine/live-docs/pathfind";

import type { ExplorerNodePayload } from "../../../shared/types";
import { createItemMenu } from "../../panels/item-menu";
import type { ReaderLinkContext } from "../../reader-links";
import { authoredSections, isPlaceholderPurpose } from "../../reader-sections";
import type { InspectionTarget } from "../../types";
import type { LocalEdge } from "./types";

/** Canonical text and the actions a card's text can lead to. */
export interface CardReadingOptions {
  links: ReaderLinkContext;
  inspect(target: InspectionTarget): void;
  navigate(node: ExplorerNodePayload): void;
}

/**
 * Split multi-paragraph markdown into its first block (for compact card slots) and whether further blocks remain
 * for the full Evidence Reader. Keeps fenced code blocks intact.
 */
export function firstParagraphOf(markdown: string): { first: string; hasRest: boolean } {
  const normalized = markdown.replace(/\r\n?/gu, "\n").trim();
  if (!normalized) return { first: "", hasRest: false };
  const lines = normalized.split("\n");
  const out: string[] = [];
  let inFence = false;
  let fenceChar = "";
  let fenceLen = 0;
  let splitIndex = -1;
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const fence = line.match(/^ {0,3}(`{3,}|~{3,})/u);
    if (fence) {
      if (!inFence) {
        inFence = true;
        fenceChar = fence[1][0];
        fenceLen = fence[1].length;
      } else if (fence[1][0] === fenceChar && fence[1].length >= fenceLen) {
        inFence = false;
      }
    }
    if (!inFence && line.trim() === "" && out.length > 0) {
      splitIndex = i + 1;
      break;
    }
    out.push(line);
  }
  const hasRest = splitIndex >= 0 && lines.slice(splitIndex).some(l => l.trim().length > 0);
  return { first: out.join("\n").trim(), hasRest };
}

/** Reads the same bundled docs as the full reader; a file the scan holds no docs for says nothing. */
export class CardReading {
  private readonly connectionsMenu = createItemMenu();
  private readonly backReferences = new Map<string, readonly LocalEdge[]>();

  constructor(private readonly options: CardReadingOptions) {}

  /** Release the transient menu with the Local Map. */
  dispose(): void {
    this.reset();
    this.connectionsMenu.dispose();
  }

  /** A structural render replaces cards; nothing of the old cards may act on their successors. */
  reset(): void {
    this.connectionsMenu.close();
    this.backReferences.clear();
  }

  /** What a file's, or one of its symbols', author wrote of it first, as plain words for a card; undefined where nothing is written. */
  aboutOf(node: ExplorerNodePayload, symbol?: string): string | undefined {
    const file = this.options.links.files[node.id];
    if (!file) return node.archetype === "related-doc" ? documentSummaryOf(this.options.links.bundledMarkdown?.[node.codePath]) || undefined : undefined;
    const text = symbol === undefined ? purposeOf(file) : summaryOf(file, symbol);
    return text ? firstParagraphOf(text).first.replace(/\[([^\]]+)\]\([^)]*\)/gu, "$1").replace(/[`*]+/gu, "").replace(/\s+/gu, " ") || undefined : undefined;
  }

  /** Open the whole file's, or symbol's, documentation in the reader; false when nothing of it is recorded. */
  open(node: ExplorerNodePayload, symbol?: string): boolean {
    const file = this.options.links.files[node.id];
    if (node.archetype === "related-doc") this.options.inspect({ kind: "bundled-doc", path: node.codePath });
    else if (file && (symbol === undefined ? purposeOf(file) || file.symbols.length : file.symbols.some(entry => entry.name === symbol))) {
      this.options.inspect({ kind: "file", nodeId: node.id, ...(symbol ? { symbol } : {}), presentation: "reading" });
    } else return false;
    return true;
  }

  /** Return references come from the actual displayed ranking, while file counts remain canonical. */
  setBackReferences(nodeId: string, edges: readonly LocalEdge[]): void {
    this.backReferences.set(nodeId, edges);
  }

  /** Name both ends of each return connection and offer ordinary navigation to its other file. */
  showBackReferences(nodeId: string, anchor: { x: number; y: number }): void {
    const commands = (this.backReferences.get(nodeId) ?? []).flatMap(edge => {
      const consumer = this.options.links.nodesById.get(edge.sourceId), provider = this.options.links.nodesById.get(edge.targetId);
      if (!consumer || !provider) return [];
      const other = nodeId === consumer.id ? provider : consumer;
      return [{ label: `${consumer.name} uses ${edge.targetSymbol ?? provider.name}`,
        detail: `${this.cycleSummary(edge)}\nExplore ${other.codeRelativePath}`, run: () => this.options.navigate(other) }];
    });
    this.connectionsMenu.show(anchor, commands, undefined, "Connections returning in a cycle");
  }

  /** Explain the closing reference with a dependency path from the same canonical graph the CLI walks. */
  private cycleSummary(edge: LocalEdge): string {
    const found = walk([edge.targetId], id => this.options.links.files[id]?.outbound ?? [], Infinity, new Set([edge.sourceId]));
    if (!found.reached) return "Returns in a cycle";
    const ids = [...pathTo(found, edge.sourceId), edge.targetId];
    const identities = new Map<string, Set<string>>();
    for (const id of ids) {
      const name = this.options.links.nodesById.get(id)?.name ?? id;
      if (!identities.has(name)) identities.set(name, new Set());
      identities.get(name)!.add(id);
    }
    const names = ids.map(id => {
      const node = this.options.links.nodesById.get(id), name = node?.name ?? id;
      return identities.get(name)!.size > 1 ? node?.codeRelativePath ?? id : name;
    });
    return `File dependency cycle: ${names.join(" → ")}`;
  }
}

/** The first thing written of a symbol. */
const summaryOf = (file: GraphFile, symbol: string): string =>
  file.symbols.find(entry => entry.name === symbol)?.sections.find(section => section.title === "Summary")?.body.join("\n").trim() ?? "";

/**
 * A text's width in its element's font, without laying anything out: a canvas measures it in the font's own pixels.
 */
export function textMeasure(style: CSSStyleDeclaration): (text: string) => number {
  const font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const spacing = style.letterSpacing === "normal" ? "0px" : style.letterSpacing;
  const key = `${font}|${spacing}`;
  let widths = measured.get(key);
  if (!widths) measured.set(key, widths = new Map<string, number>());
  const known = widths;
  return text => {
    let width = known.get(text);
    if (width === undefined) {
      measuring ??= document.createElement("canvas").getContext("2d")!;
      measuring.font = font;
      measuring.letterSpacing = spacing;
      known.set(text, width = measuring.measureText(text).width);
    }
    return width;
  };
}
let measuring: CanvasRenderingContext2D | undefined;
const measured = new Map<string, Map<string, number>>();

/** Extracts the first authored summary paragraph (or heading) from a bundled Markdown document for its 2D card slot. */
function documentSummaryOf(markdown: string | undefined): string {
  if (!markdown) return "";
  let text = markdown.replace(/^\uFEFF/, "").trim();
  if (text.startsWith("---")) {
    const end = text.indexOf("\n---", 3);
    if (end !== -1) text = text.slice(end + 4).trim();
  }
  const lines = text.split(/\r?\n/);
  let headingFallback = "";
  const paragraph: string[] = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      if (paragraph.length > 0) break;
      continue;
    }
    if (/^#{1,6}\s+/u.test(line)) {
      if (!headingFallback) headingFallback = line.replace(/^#{1,6}\s+/u, "").trim();
      if (paragraph.length > 0) break;
      continue;
    }
    if (/^([-*_])\1{2,}$/u.test(line) || /^!\[/u.test(line) || /^<[^>]+>$/u.test(line)) {
      if (paragraph.length > 0) break;
      continue;
    }
    paragraph.push(line.replace(/^>\s?/u, ""));
  }
  const chosen = (paragraph.join(" ").trim() || headingFallback)
    .replace(/\[([^\]]+)\]\([^)]+\)/gu, "$1")
    .replace(/`([^`]+)`/gu, "$1")
    .replace(/[*_]{1,3}([^*_]+)[*_]{1,3}/gu, "$1")
    .replace(/\s+/gu, " ")
    .trim();
  return chosen.length > 240 ? `${chosen.slice(0, 239).replace(/\.+$/u, "").trimEnd()}…` : chosen;
}

/**
 * What a file is for: its authored Purpose, else what its own top comment says. An empty generated placeholder is no
 * description.
 */
export function purposeOf(file: GraphFile): string {
  const purpose = authoredSections(file.authored).find(section => section.heading?.toLowerCase() === "purpose");
  if (purpose && !isPlaceholderPurpose(purpose)) return purpose.markdown.replace(/^###[^\n]*\n?/u, "").trim();
  return file.description?.trim() ?? "";
}
