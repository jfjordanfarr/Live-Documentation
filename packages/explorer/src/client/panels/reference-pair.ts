/**
 * One pair of endpoints at reading size, including the evidence for each reference they share.
 * Each map supplies its own file controls and action, so the diagram works as a peek or a place to move on.
 */
import type { WireLine } from "@live-documentation/engine/live-docs/boardGraph";
import type { LiveDocGraph } from "@live-documentation/engine/live-docs/graph";

import { referenceRowName } from "../reference";

interface ReferencePairOptions {
  graph: Pick<LiveDocGraph, "files">;
  from: HTMLElement;
  to: HTMLElement;
  usesFirst?: boolean;
  action?: (line: WireLine, description: string) => HTMLElement;
}

/** What distinguishes several references between the same two rows, including the parameter name. */
function referenceLabel(line: WireLine): string {
  if (line.basis) return `From ${line.basis}`;
  const kind = line.typeOnly ? "Type import" : line.kind[0].toUpperCase() + line.kind.slice(1);
  return line.parameter ? `${kind} · ${line.parameter}` : kind;
}

function part(name: string, text?: string): HTMLDivElement {
  const element = document.createElement("div");
  element.className = `reference-pair-${name}`;
  if (text) element.textContent = text;
  return element;
}

/** Give a long address a place to wrap without splitting its final name or changing what a reader copies. */
function end(file: HTMLElement, symbol?: string): HTMLDivElement {
  const column = part("end");
  column.append(file);
  if (!symbol) {
    file.classList.add("reference-pair-file");
    return column;
  }
  const row = part("row");
  for (const piece of symbol.split(/(?<=\/)/u)) {
    if (row.lastChild) row.append(document.createElement("wbr"));
    row.append(piece);
  }
  column.append(row);
  return column;
}

/** All references between the same two rows share one diagram. The drawing and reading order follow the map. */
export function referencePair(lines: readonly WireLine[], { graph, from, to, usesFirst, action }: ReferencePairOptions): HTMLDivElement {
  const pair = document.createElement("div");
  pair.className = "reference-pair";
  const main = part("main");
  const first = lines[0];
  const source = referenceRowName(graph, first.from, first.fromSymbol) ?? "Internals";
  const target = referenceRowName(graph, first.to, first.toSymbol);
  const uses = end(from, source);
  const offers = end(to, target);
  const join = part("join", usesFirst ? "uses" : "is used by");
  join.append(part("wire"));
  if (usesFirst) {
    pair.dataset.usesFirst = "true";
    main.append(uses, join, offers);
  } else {
    main.append(offers, join, uses);
  }
  pair.append(main);
  const ends = `${from.textContent} · ${source} → ${to.textContent}${target ? ` · ${target}` : ""}`;
  for (const line of lines) {
    const detail = part("detail");
    const extra = line.label && line.label !== target && !(target && line.label.endsWith(`.${target}`));
    const label = extra ? `${referenceLabel(line)} · ${line.label}` : referenceLabel(line);
    detail.append(part("label", label));
    if (action) detail.append(action(line, `${ends} (${label})`));
    pair.append(detail);
  }
  return pair;
}
