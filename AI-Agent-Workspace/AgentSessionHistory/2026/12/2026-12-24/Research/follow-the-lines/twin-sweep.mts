/**
 * What twins do to held pictures, over many of them: how many have a line that leads back, and what the picture pays when
 * the file at one end stands a second time instead, in three ways of standing among the folders. Without a browser; cards
 * have the lines their names take, and lines are the ways the map itself finds.
 *
 *   npx tsx --tsconfig tsconfig.base.json twin-sweep.mts <held files, 1 to 4> <scan.fpk> ...
 */
import { layoutHeld, linesBack, WEIGHTS, type HeldCard, type HeldLayout, type HeldLine } from "../../../../../../../packages/explorer/src/client/views/localView/held-layout";
import { drawWay, findWay, isClear, roomBetween, type Port } from "../../../../../../../packages/explorer/src/client/views/localView/line-ways";
import { gather } from "../../../../../../../packages/explorer/src/client/views/localView/things";
import { cheapestSplit, originOf, splitCircles, twinFolder, type Split, type Thread, type TwinHome } from "../../../../../../../packages/explorer/src/client/views/localView/twins";
import { getDefaultFilters } from "../../../../../../../packages/explorer/src/client/persistence/local-storage";
import { fileAllowedByFilters } from "../../../../../../../packages/explorer/src/client/types";
import { explorerGraphOf } from "../../../../../../../packages/explorer/src/shared/graph";
import type { ExplorerGraphPayload } from "../../../../../../../packages/explorer/src/shared/types";
import { readStoredFormGraph } from "../../../../../../../scripts/live-documentation/storedFormCli";

const end = (endpoint: string | { id: string }): string => typeof endpoint === "string" ? endpoint : endpoint.id;
const folderOf = (file: string): string => file.includes("/") ? file.slice(0, file.lastIndexOf("/")) : "";
export interface Pictured { cards: HeldCard[]; lines: HeldLine[]; twins: number; twinRows: number; split: number }

/** The cards and lines of a held picture; `home` says where twins stand, null that there are none. */
export function pictured(graph: ExplorerGraphPayload, held: string[], home: TwinHome | null, choice: "rows" | "price" | "held" = "price"): Pictured {
  const files = new Map(graph.nodes.map(node => [node.id, node])), isHeld = new Set(held), filters = getDefaultFilters();
  const shown = (id: string): boolean => isHeld.has(id) || files.has(id) && fileAllowedByFilters(files.get(id)!.archetype, filters);
  const nameOn = (id: string, symbol: string | undefined): string => symbol && files.get(id)!.publicSymbols?.includes(symbol) ? symbol : "Internals";
  const touches = graph.links.filter(link => { const [a, b] = [end(link.source), end(link.target)]; return a !== b && (isHeld.has(a) || isHeld.has(b)) && shown(a) && shown(b); })
    .map(link => ({ source: end(link.source), target: end(link.target), sourceName: nameOn(end(link.source), link.sourceSymbol), targetName: nameOn(end(link.target), link.targetSymbol) }));
  const { standsIn, folders } = gather(held, touches, folderOf), byKey = new Map<string, Thread>();
  for (const { source, target, sourceName, targetName } of touches) {
    const thread: Thread = { from: { thing: standsIn.get(target)!, file: target, name: targetName }, to: { thing: standsIn.get(source)!, file: source, name: sourceName } };
    if (thread.from.thing !== thread.to.thing) byKey.set(JSON.stringify([target, targetName, source, sourceName]), thread);
  }
  let threads = [...byKey.values()], twins = new Map<string, { of: string; list: boolean }>();
  /** Lay the names out in cards: what each card says, and the row each line ends at. */
  const laid = (): Pick<Pictured, "cards" | "lines"> => {
    const rows = new Map<string, string[]>(), partners = new Map<string, Set<string>>();
    const isList = (thing: string): boolean => folders.has(thing) || twins.get(thing)?.list === true;
    for (const { from, to } of threads) for (const [one, other] of [[from, to], [to, from]] as const) {
      const key = isList(one.thing) ? one.file : one.name!, own = rows.get(one.thing) ?? rows.set(one.thing, []).get(one.thing)!;
      if (!own.includes(key)) own.push(key);
      (partners.get(one.thing) ?? partners.set(one.thing, new Set()).get(one.thing)!).add(folderOf(other.file));
    }
    for (const id of held) { const own = files.get(id)!.publicSymbols ?? []; rows.set(id, [...own.length > 30 ? own.slice(0, 30) : own, "Internals"]); }
    for (const [thing, own] of rows) if (isList(thing) && own.length > 9) rows.set(thing, [...own.slice(0, 6), "\u2026"]);
    const rowOf = (at: Thread["from"]): number => { const here = rows.get(at.thing)!, found = here.indexOf(isList(at.thing) ? at.file : at.name!); return 1 + (found < 0 ? here.length - 1 : found); };
    const lines = new Map<string, HeldLine>();
    for (const { from, to } of threads) { const line = { from: from.thing, at: rowOf(from), to: to.thing, on: rowOf(to) }; lines.set(JSON.stringify(line), line); }
    return { lines: [...lines.values()], cards: [...rows].map(([id, names]): HeldCard => {
      const list = isList(id), own = list ? originOf(id) : folderOf(originOf(id));
      return { id, rows: names.length + 2, held: isHeld.has(id), folder: twins.has(id) ? twinFolder(own, [...partners.get(id)!], home!) : own };
    }) };
  };
  if (!home) return { ...laid(), twins: 0, twinRows: 0, split: 0 };
  const plain = laid(), indexOf = new Map(plain.lines.map((line, index) => [JSON.stringify([line.from, line.to]), index])), back = linesBack(plain.cards, plain.lines), backPairs = new Set([...back].map(index => JSON.stringify([plain.lines[index].from, plain.lines[index].to])));
  void indexOf;
  const runsBack = (thread: Thread): boolean => backPairs.has(JSON.stringify([thread.from.thing, thread.to.thing]));
  const take = (split: Split<Thread>): void => { threads = split.threads; twins = split.twins; }, before = threads;
  const priceOf = (split: Split<Thread>): number => { take(split); const { cards, lines } = laid(), { price, folders } = layoutHeld(cards, lines, [], null, { starts: Number(process.env.STARTS ?? 2), turns: 0, straightened: 0 }); threads = before; twins = new Map(); return price + 5 * folders[0].width; };
  // "held": what is held may be split before a neighbour is.
  take(choice === "price" ? cheapestSplit(threads, runsBack, id => isHeld.has(id), new Set(), priceOf) : splitCircles(threads, runsBack, id => choice === "rows" && isHeld.has(id)));
  const made = laid();
  return { ...made, twins: twins.size, twinRows: made.cards.filter(({ id }) => twins.has(id)).reduce((sum, { rows }) => sum + rows, 0), split: 0 };
}

type Point = [number, number];
/** A drawn path as short straight pieces. */
function pieces(path: string): Point[] {
  const out: Point[] = []; let at: Point = [0, 0];
  for (const [, letter, rest] of path.matchAll(/([MLCQ])([^MLCQ]*)/gu)) {
    const n = rest.trim().split(/[\s,]+/u).map(Number);
    if (letter === "M" || letter === "L") { at = [n[0], n[1]]; out.push(at); continue; }
    const from = at, last: Point = [n.at(-2)!, n.at(-1)!], steps = letter === "C" ? 14 : 5;
    for (let i = 1; i <= steps; i++) { const t = i / steps, u = 1 - t; out.push(letter === "C" ? [u ** 3 * from[0] + 3 * u * u * t * n[0] + 3 * u * t * t * n[2] + t ** 3 * last[0], u ** 3 * from[1] + 3 * u * u * t * n[1] + 3 * u * t * t * n[3] + t ** 3 * last[1]] : [u * u * from[0] + 2 * u * t * n[0] + t * t * last[0], u * u * from[1] + 2 * u * t * n[1] + t * t * last[1]]); }
    at = last;
  }
  return out;
}
export interface Drawn { path: Point[]; from: string; to: string; ends: [string, string]; back: boolean }
export function drawnLines({ places, folders }: HeldLayout, lines: readonly HeldLine[]): Drawn[] {
  const items = new Map([...places].map(([id, box]) => [id, { id, host: "", ...box, above: 13 }])), rooms = new Map<string, ReturnType<typeof roomBetween>>();
  return lines.map(({ from, at, to, on }): Drawn => {
    const a = places.get(from)!, b = places.get(to)!, start: Port = { x: a.left + a.width, y: a.top + at * 24 + 20, edge: "right" }, finish: Port = { x: b.left, y: b.top + on * 24 + 20, edge: "left" }, key = `${from}\0${to}`;
    if (!rooms.has(key)) rooms.set(key, roomBetween(from, to, folders, { left: 0, top: 0 }, items as never));
    const room = rooms.get(key), way = isClear(start, finish, [from, to], items as never, room) ? null : ((room && (findWay(start, finish, items as never, room) ?? findWay(start, finish, items as never, { ...room, narrow: true }))) ?? findWay(start, finish, items as never))?.way ?? null;
    return { path: pieces(drawWay(start, finish, way, items as never)), from, to, ends: [`${from}:${at}`, `${to}:${on}`], back: a.left >= b.left };
  });
}
/** How often two lines cross that share no pin, how often at less than 25 degrees, and how long all are. */
export function crossingsOf(lines: readonly Drawn[]): { all: number; flat: number; length: number } {
  let all = 0, flat = 0, length = 0;
  const box = lines.map(({ path }) => [Math.min(...path.map(p => p[0])), Math.min(...path.map(p => p[1])), Math.max(...path.map(p => p[0])), Math.max(...path.map(p => p[1]))]);
  for (const { path } of lines) for (let i = 1; i < path.length; i++) length += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
  for (let m = 0; m < lines.length; m++) for (let n = m + 1; n < lines.length; n++) {
    if (box[m][0] > box[n][2] || box[n][0] > box[m][2] || box[m][1] > box[n][3] || box[n][1] > box[m][3] || lines[m].ends.some(e => lines[n].ends.includes(e))) continue;
    const [p, q] = [lines[m].path, lines[n].path];
    for (let i = 1; i < p.length; i++) for (let j = 1; j < q.length; j++) {
      const [a, b, c, d] = [p[i - 1], p[i], q[j - 1], q[j]], r = [b[0] - a[0], b[1] - a[1]], s = [d[0] - c[0], d[1] - c[1]], by = r[0] * s[1] - r[1] * s[0];
      if (Math.abs(by) < 1e-6) continue;
      const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / by, u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / by;
      if (t <= 0 || t > 1 || u <= 0 || u > 1) continue;
      all++; if (Math.abs(by) / (Math.hypot(...r) * Math.hypot(...s)) < Math.sin(25 * Math.PI / 180)) flat++;
    }
  }
  return { all, flat, length };
}
/** Lines that pass, between two neighbouring columns, through a folder that holds neither end. */
const passings = ({ places, folders }: HeldLayout, lines: readonly HeldLine[]): number => lines.reduce((sum, { from, at, to, on }) => {
  const a = places.get(from)!, b = places.get(to)!; if (b.left <= a.left || b.left - a.left > 440) return sum;
  const [y0, y1] = [a.top + at * 24, b.top + on * 24];
  return sum + folders.filter(folder => { if (folder.holds.includes(from) || folder.holds.includes(to)) return false; const p = folder.segments.find(one => Math.abs(one.right - (a.left + 288)) < 60), q = folder.segments.find(one => Math.abs(one.left - b.left) < 60); return p && q && p !== q && Math.min(y0, y1) < Math.max(p.top, q.top) && Math.max(y0, y1) > Math.min(p.bottom, q.bottom); }).length;
}, 0);
const stepsOf = ({ folders }: HeldLayout): number => folders.reduce((sum, { segments }) => sum + segments.slice(1).filter((one, at) => one.top !== segments[at].top).length + segments.slice(1).filter((one, at) => one.bottom !== segments[at].bottom).length, 0);

if (process.argv[1].endsWith("twin-sweep.mts")) {
  const [many, ...scans] = process.argv.slice(2), each = Math.ceil(60 / scans.length), forms: Array<string | null> = (process.env.FORMS ?? "none,own,shared,again,own rows,own held").split(",").map(each => each === "none" ? null : each);
  const found = new Map(forms.map(form => [form, [] as Array<Record<string, number>>]));
  for (const scan of scans) {
    const graph = explorerGraphOf((await readStoredFormGraph(scan)).graph), files = graph.nodes.filter(node => (node.publicSymbols?.length ?? 0) > 0 && node.dependents.length + node.dependencies.length > 3);
    const users = new Map(files.map(node => [node.id, new Set([...node.dependencies, ...node.dependents].map(id => typeof id === "string" ? id : (id as { id?: string; target?: string }).id ?? ""))]));
    for (let index = 0; index < each; index++) {
      const held = [files[Math.floor(index * files.length / each)].id];
      while (held.length < Number(many)) { const next = [...users.get(held.at(-1)!) ?? []].find(id => users.has(id) && !held.includes(id)); if (!next) break; held.push(next); }
      if (held.length < Number(many)) continue;
      for (const form of forms) {
        const from = performance.now(), { cards, lines, twins, twinRows } = pictured(graph, held, form && form.split(" ")[0] as TwinHome, form?.split(" ")[1] as "rows" | undefined), layout = layoutHeld(cards, lines, [], null, { weights: WEIGHTS }), ms = performance.now() - from, drawn = drawnLines(layout, lines), crossed = crossingsOf(drawn);
        found.get(form)!.push({ back: drawn.filter(line => line.back).length, twins, twinRows, steps: stepsOf(layout), height: layout.folders[0].height, width: layout.folders[0].width, crossings: crossed.all, flat: crossed.flat, length: crossed.length, through: passings(layout, lines), cards: cards.length, ms, price: layout.price + 5 * layout.folders[0].width });
      }
    }
  }
  const base = found.get(null)!, circle = base.map(({ back }) => back > 0), mean = (all: number[]): number => all.reduce((a, b) => a + b, 0) / Math.max(1, all.length);
  console.log(`${many} held: ${base.length} pictures, ${circle.filter(Boolean).length} with lines that lead back. Of those, means:`);
  for (const [form, all] of found) { const some = all.filter((_, at) => circle[at]), of = (key: string): string => mean(some.map(one => one[key])).toFixed(key === "steps" || key === "twins" || key === "through" ? 2 : key === "back" ? 1 : 0).padStart(6);
    console.log(`${(form ?? "none").padEnd(9)} back ${of("back")}  twins ${of("twins")}  cards ${of("cards")}  steps ${of("steps")}  height ${of("height")}  width ${of("width")}  crossings ${of("crossings")}  flat ${of("flat")}  length ${of("length")}  through ${of("through")}  ms ${of("ms")}  price ${of("price")}`); }
}
