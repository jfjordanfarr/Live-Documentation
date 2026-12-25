/**
 * Lays held pictures of real scans out at different prices of the forces, without a browser: one line of figures for each,
 * and the drawings beside one another as one page of SVG. Written to choose the prices by eye and by count together.
 *
 *   npx tsx --tsconfig tsconfig.base.json <this file> <out.html> <scan.fpk>=<file>,<file> ... [--prices name:evenness/levelness/steps/tightness/crossing/height ...]
 *
 * Cards have the rows their names take; nothing here measures a font.
 */
import fs from "node:fs";
import { layoutHeld, WEIGHTS, type HeldCard, type HeldLayout, type HeldLine } from "../../../../../../../packages/explorer/src/client/views/localView/held-layout";
import { membranePath } from "../../../../../../../packages/explorer/src/client/views/localView/membrane-outline";
import { gather } from "../../../../../../../packages/explorer/src/client/views/localView/things";
import { getDefaultFilters } from "../../../../../../../packages/explorer/src/client/persistence/local-storage";
import { fileAllowedByFilters } from "../../../../../../../packages/explorer/src/client/types";
import { explorerGraphOf } from "../../../../../../../packages/explorer/src/shared/graph";
import type { ExplorerGraphPayload } from "../../../../../../../packages/explorer/src/shared/types";
import { readStoredFormGraph } from "../../../../../../../scripts/live-documentation/storedFormCli";

const [out = "", ...rest] = process.argv[1].endsWith("contest.mts") ? process.argv.slice(2) : [], at = rest.indexOf("--prices");
const scenes = (at < 0 ? rest : rest.slice(0, at)).map(each => each.split("=") as [string, string]);
const prices = (at < 0 ? ["now"] : rest.slice(at + 1)).map(each => {
  const [name, numbers] = each.split(":"), [evenness, levelness, steps, tightness = 0, crossing = WEIGHTS.crossing, height = WEIGHTS.height] = (numbers ?? "").split("/").map(Number);
  return { name, weights: numbers ? { ...WEIGHTS, evenness, levelness, steps, tightness, crossing, height } : WEIGHTS };
});
const end = (endpoint: string | { id: string }): string => typeof endpoint === "string" ? endpoint : endpoint.id;
const folderOf = (file: string): string => file.includes("/") ? file.slice(0, file.lastIndexOf("/")) : "";
const graphs = new Map<string, ExplorerGraphPayload>();

/** What a held picture stands: each card with its rows, and each line from row to row. */
export function pictureOf(graph: ExplorerGraphPayload, held: string[]): { cards: HeldCard[]; lines: HeldLine[]; rows: Map<string, string[]> } {
  const files = new Map(graph.nodes.map(node => [node.id, node])), isHeld = new Set(held), filters = getDefaultFilters();
  const shown = (id: string): boolean => isHeld.has(id) || files.has(id) && fileAllowedByFilters(files.get(id)!.archetype, filters);
  const nameOn = (id: string, symbol: string | undefined): string => symbol && files.get(id)!.publicSymbols?.includes(symbol) ? symbol : "Internals";
  const touching = graph.links.filter(link => { const [a, b] = [end(link.source), end(link.target)]; return a !== b && (isHeld.has(a) || isHeld.has(b)) && shown(a) && shown(b); });
  const touches = touching.map(link => ({ source: end(link.source), target: end(link.target), sourceName: nameOn(end(link.source), link.sourceSymbol), targetName: nameOn(end(link.target), link.targetSymbol) }));
  const { standsIn, folders } = gather(held, touches, folderOf), rows = new Map<string, string[]>();
  for (const id of held) { const own = files.get(id)!.publicSymbols ?? []; rows.set(id, [...own.length > 30 ? own.slice(0, 30) : own, "Internals"]); }
  for (const [id, thing] of standsIn) if (id === thing && !isHeld.has(id)) rows.set(id, [...new Set(touches.flatMap(({ source, target, sourceName, targetName }) => source === id ? [sourceName] : target === id ? [targetName] : []))]);
  for (const [folder, inside] of folders) { const all = [...inside]; rows.set(folder, all.length > 9 ? [...all.slice(0, 6), "…"] : all); }
  const rowOf = (file: string, name: string): { card: string; row: number } => {
    const card = standsIn.get(file)!, here = rows.get(card)!, found = here.indexOf(card === file ? name : file);
    return { card, row: 1 + (found < 0 ? here.length - 1 : found) };
  };
  const lines = new Map<string, HeldLine>();
  for (const { source, target, sourceName, targetName } of touches) {
    const from = rowOf(target, targetName), to = rowOf(source, sourceName);
    if (from.card !== to.card) lines.set(JSON.stringify([from, to]), { from: from.card, at: from.row, to: to.card, on: to.row });
  }
  return { rows, lines: [...lines.values()], cards: [...rows].map(([id, names]) => ({ id, folder: folders.has(id) ? id : folderOf(id), rows: names.length + 2, held: isHeld.has(id) })) };
}

const escape = (text: string): string => text.replace(/&/gu, "&amp;").replace(/</gu, "&lt;");
export function drawingOf({ places, folders }: HeldLayout, lines: readonly HeldLine[], rows: ReadonlyMap<string, string[]>, held: ReadonlySet<string>): string {
  const left = Math.min(...folders.map(each => each.left)) - 8, top = Math.min(...folders.map(each => each.top)) - 8;
  const right = Math.max(...folders.map(each => each.left + each.width)) + 8, bottom = Math.max(...folders.map(each => each.top + each.height)) + 8;
  const parts = folders.map(each => `<path d="${membranePath(each.segments, 12)}" fill="#ffffff" fill-opacity=".04" stroke="#6b7384" stroke-width="${each.depth ? 1.4 : 0.9}"/><text x="${each.segments[0].left + 12}" y="${each.segments[0].top + 15}" fill="#a7b0c0" font-size="12">${escape(each.name || "/")}</text>`);
  for (const { from, at, to, on } of lines) {
    const a = places.get(from)!, b = places.get(to)!, x = a.left + a.width, y = a.top + at * 24 + 22, u = b.left, v = b.top + on * 24 + 22, r = Math.max(40, Math.min(190, Math.abs(u - x) / 2));
    parts.push(`<path d="M${x} ${y}C${x + r} ${y} ${u - r} ${v} ${u} ${v}" fill="none" stroke="${u > x ? "#5aa9e6" : "#e6a45a"}" stroke-opacity=".6" stroke-width="1.4"/>`);
  }
  for (const [id, box] of places) parts.push(`<rect x="${box.left}" y="${box.top}" width="${box.width}" height="${box.height}" rx="8" fill="${held.has(id) ? "#28344a" : "#23262d"}" stroke="${held.has(id) ? "#9db7e8" : "#444a57"}"/>`,
    `<text x="${box.left + 12}" y="${box.top + 21}" fill="#eee" font-size="14" font-weight="650">${escape(id.split("/").pop()!)}</text>`,
    ...rows.get(id)!.map((name, index) => `<text x="${box.left + 24}" y="${box.top + 24 * (index + 1) + 21}" fill="#b9c0cc" font-size="12">${escape(name.split("/").pop()!).slice(0, 34)}</text>`));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${left} ${top} ${right - left} ${bottom - top}" font-family="sans-serif">${parts.join("")}</svg>`;
}

const page: string[] = [];
for (const [scan, names] of scenes) {
  if (!graphs.has(scan)) graphs.set(scan, explorerGraphOf((await readStoredFormGraph(scan)).graph));
  const graph = graphs.get(scan)!, held = names.split(",").map(name => graph.nodes.find(node => node.id === name)?.id ?? graph.nodes.find(node => node.id.endsWith(`/${name}`))!.id);
  const { cards, lines, rows } = pictureOf(graph, held), cells: string[] = [];
  for (const { name, weights } of prices) {
    const from = performance.now(), layout = layoutHeld(cards, lines, [], null, { weights }), ms = performance.now() - from;
    const climb = lines.reduce((sum, { from, at, to, on }) => sum + Math.abs(layout.places.get(from)!.top + at * 24 - layout.places.get(to)!.top - on * 24), 0);
    const steps = layout.folders.reduce((sum, { segments }) => sum + segments.slice(1).filter((each, index) => each.top !== segments[index].top).length + segments.slice(1).filter((each, index) => each.bottom !== segments[index].bottom).length, 0);
    const wide = Math.max(...layout.folders.map(each => each.width)), high = Math.max(...layout.folders.map(each => each.height));
    const figures = { cards: cards.length, lines: lines.length, climb, steps, back: lines.filter(line => layout.places.get(line.from)!.left >= layout.places.get(line.to)!.left).length, size: `${wide}x${high}`, ms: Math.round(ms) };
    console.log(held.map(id => id.split("/").pop()).join("+").padEnd(44), name.padEnd(8), JSON.stringify(figures));
    cells.push(`<figure><figcaption>${escape(held.map(id => id.split("/").pop()).join(" + "))} · ${name} · climb ${climb} · steps ${steps} · ${wide}×${high}</figcaption>${drawingOf(layout, lines, rows, new Set(held))}</figure>`);
  }
  page.push(`<section>${cells.join("")}</section>`);
}
if (out) fs.writeFileSync(out, `<!doctype html><meta charset="utf-8"><style>body{background:#16181d;color:#ccc;font:13px sans-serif;margin:12px}section{display:flex;gap:16px;margin-bottom:24px;align-items:flex-start}figure{margin:0;flex:1;min-width:0}svg{width:100%;max-height:980px}</style>${page.join("")}`);
