/**
 * The exact solver behind the Local Map's placement: a linear program whose
 * constraints are differences, λ(head) − λ(tail) ≥ δ for every edge, and
 * whose objective is the weighted sum of those differences, Σ ω·(λ(head) −
 * λ(tail)). This is the ranking problem of Gansner, Koutsofios, North and Vo
 * ("A technique for drawing directed graphs", 1993), which they solve with the
 * network simplex method and which Graphviz has run since; placing nodes on a
 * line with separation constraints is the same problem on an auxiliary graph.
 *
 * Pure-function module: no DOM. Every λ is an integer; the constraint graph
 * must be acyclic for the initial ranking, as a layered drawing's is.
 *
 * @module network-simplex
 */

/** A difference constraint with its weight: λ(head) − λ(tail) ≥ δ, costing ω per unit of that difference. */
export interface Constraint {
  tail: number;
  head: number;
  /** The least the difference may be; may be negative. */
  delta: number;
  /** What a unit of the difference costs; zero for a pure constraint. */
  weight: number;
}

/** The solution: a position for every node, the objective's value, and whether the search ended on an optimum. */
export interface Ranking {
  position: number[];
  cost: number;
  optimal: boolean;
}

/**
 * Minimizes Σ ω·(λ(head) − λ(tail)) subject to λ(head) − λ(tail) ≥ δ for every
 * constraint, over `count` nodes numbered from zero, and returns positions
 * normalized so the least is zero. Nodes no constraint touches stay at zero.
 */
export function rankByNetworkSimplex(count: number, constraints: readonly Constraint[]): Ranking {
  networkSimplexStats.calls++;
  // A system already solved is solved once (2026-12-03): one arrangement lays out ten starts, and where two starts'
  // orders come out the same their placements ask for the same system; the pin of 223 cards asked for one four times.
  // The system itself is the key, its node count and every constraint with its weight, so an answer is given again only
  // where the solve would give it.
  const key = systemKey(count, constraints);
  const known = solved.get(key);
  if (known) {
    solved.delete(key);
    solved.set(key, known);
    return { position: [...known.position], cost: known.cost, optimal: known.optimal };
  }
  const solve = new NetworkSimplexSolve(count, constraints);
  solve.pivot(Number.POSITIVE_INFINITY);
  networkSimplexStats.solves++;
  networkSimplexStats.pivots += solve.pivots;
  const ranking = solve.ranking();
  solved.set(key, { position: [...ranking.position], cost: ranking.cost, optimal: ranking.optimal });
  if (solved.size > SOLVED_KEPT) solved.delete(solved.keys().next().value!);
  return ranking;
}

/** The systems last solved, the least recently asked for first: a few arrangements' worth. */
const SOLVED_KEPT = 24;
const solved = new Map<string, Ranking>();

/** Forgets every system solved, so that a measurement starts cold. */
export function forgetSolvedSystems(): void {
  solved.clear();
}

/** A system's whole statement as one string: equal strings, equal systems. */
function systemKey(count: number, constraints: readonly Constraint[]): string {
  const parts = new Array<string>(constraints.length + 1);
  parts[0] = String(count);
  for (let index = 0; index < constraints.length; index++) {
    const edge = constraints[index];
    parts[index + 1] = `${edge.tail},${edge.head},${edge.delta},${edge.weight}`;
  }
  return parts.join(";");
}

/** How many systems the page has asked for and how many it solved, and the pivots made: what a measurement reads. */
export const networkSimplexStats = { calls: 0, solves: 0, pivots: 0 };

/**
 * One network simplex solve that can be taken in parts (2026-12-03, the owner, of drawing the valid picture after a
 * short budget and moving it to the best one in the background: "Sounds fine to me, yep!"). Made, it holds the
 * feasible tree: a valid placement, every constraint kept. Each call of {@link pivot} goes on from where the last
 * stopped, until the optimum or a deadline, and {@link ranking} reads the placement as it stands. The pivots are the
 * same ones, in the same order, however the solve is cut, so a solve run to its end gives exactly what
 * {@link rankByNetworkSimplex} gives, which is this solve run without a deadline.
 */
export class NetworkSimplexSolve {
  private readonly edges: Constraint[];
  private readonly tree: SpanningTree;
  private readonly limit: number;
  private iteration = 0;
  private searchFrom = 0;
  /** Whether the solve has ended: on an optimum, or at the iteration limit. */
  done = false;
  /** Whether it ended on an optimum. */
  optimal = false;
  /** The pivots made so far. */
  pivots = 0;

  constructor(count: number, constraints: readonly Constraint[]) {
    this.edges = constraints.filter(edge => edge.tail !== edge.head);
    const position = initialPositions(count, this.edges);
    const inTree = new Array<boolean>(this.edges.length).fill(false);
    feasibleTree(count, this.edges, position, inTree);
    this.tree = new SpanningTree(count, this.edges, inTree, position);
    this.limit = Math.max(50, this.edges.length * 8);
  }

  /**
   * Pivots until the optimum, the iteration limit, the deadline (`performance.now()`) or `most` pivots of this call,
   * whichever is first; true when done. At least one pivot is made whatever the deadline, so that a solve taken in
   * slices always goes on.
   */
  pivot(deadline: number, most = Number.POSITIVE_INFINITY): boolean {
    const { tree } = this;
    let made = 0;
    while (!this.done) {
      if (this.iteration >= this.limit) { this.done = true; break; }
      if (made >= most || (made > 0 && deadline !== Number.POSITIVE_INFINITY && performance.now() >= deadline)) return false;
      made++;
      this.iteration++;
      const leaving = tree.leavingEdge(this.searchFrom);
      if (leaving < 0) { this.optimal = this.done = true; break; }
      this.searchFrom = leaving + 1;
      const entering = tree.enteringEdge(leaving);
      if (entering < 0) { this.optimal = this.done = true; break; }
      tree.raiseHeadSide(leaving, entering);
      tree.exchange(leaving, entering);
      this.pivots++;
    }
    return true;
  }

  /** The placement as it stands, normalized so the least position is zero: the optimum once done, else a valid one. */
  ranking(): Ranking {
    const stood = this.tree.positions();
    const least = stood.reduce((low, value) => Math.min(low, value), Infinity);
    const position = stood.map(value => value - least);
    return { position, cost: costOf(this.edges, position), optimal: this.optimal };
  }
}

const costOf = (edges: readonly Constraint[], position: readonly number[]): number =>
  edges.reduce((sum, edge) => sum + edge.weight * (position[edge.head] - position[edge.tail]), 0);

/** The longest-path positions: each node as low as every constraint into it allows, which is feasible when the graph is acyclic. */
function initialPositions(count: number, edges: readonly Constraint[]): number[] {
  const indegree = new Array<number>(count).fill(0);
  const out = Array.from({ length: count }, () => [] as number[]);
  edges.forEach((edge, index) => { indegree[edge.head]++; out[edge.tail].push(index); });
  const position = new Array<number>(count).fill(0);
  const ready: number[] = [];
  for (let v = 0; v < count; v++) if (indegree[v] === 0) ready.push(v);
  let seen = 0;
  while (ready.length) {
    const v = ready.shift()!;
    seen++;
    for (const index of out[v]) {
      const edge = edges[index];
      position[edge.head] = Math.max(position[edge.head], position[v] + edge.delta);
      if (--indegree[edge.head] === 0) ready.push(edge.head);
    }
  }
  if (seen < count) throw new Error("The placement's constraints form a cycle; the column order and the band rows disagree.");
  return position;
}

/**
 * A spanning tree of tight edges, grown by shifting the tree to meet the nearest outside edge until every node is in it.
 * The nearest outside edge is the one of least slack among the edges with one end in the tree, the lowest-numbered of
 * those that tie. Since 2026-11-19 it is found from two heaps rather than by reading every edge each time the tree grows,
 * and the tree is shifted by one number rather than node by node: a node in the tree stands at its place when it joined,
 * less the shift then, plus the shift now, so an outside edge whose tail is in the tree has a slack of a fixed number
 * less the shift, and one whose head is in the tree a fixed number plus it. Each heap orders its edges by that number and
 * then by edge number, so the least slack of either heap, ties to the lower edge number, is the edge the full reading
 * chose; an edge whose other end has joined since is dropped when it comes to the top. Every node joins once, every
 * edge enters a heap once, and the result is the same tree and the same positions.
 */
function feasibleTree(count: number, edges: readonly Constraint[], position: number[], inTree: boolean[]): void {
  if (count === 0) return;
  const inSet = new Array<boolean>(count).fill(false);
  const base = new Array<number>(count).fill(0);
  const incident = Array.from({ length: count }, () => [] as number[]);
  edges.forEach((edge, index) => { incident[edge.tail].push(index); incident[edge.head].push(index); });
  // The shift of every node in the tree since the tree began; a node in the tree stands at `base + shift`.
  let shift = 0, size = 0, firstOutside = 0;
  const at = (node: number): number => inSet[node] ? base[node] + shift : position[node];
  const tailIn = new EdgeHeap(), headIn = new EdgeHeap();
  const join = (node: number): void => {
    inSet[node] = true;
    base[node] = position[node] - shift;
    size++;
    for (const index of incident[node]) {
      const edge = edges[index];
      if (edge.tail === node && !inSet[edge.head]) tailIn.push(position[edge.head] - base[node] - edge.delta, index);
      else if (edge.head === node && !inSet[edge.tail]) headIn.push(base[node] - position[edge.tail] - edge.delta, index);
    }
  };
  const grow = (start: number): void => {
    const queue = [start];
    join(start);
    for (let next = 0; next < queue.length; next++) {
      const v = queue[next];
      for (const index of incident[v]) {
        const edge = edges[index];
        const other = edge.tail === v ? edge.head : edge.tail;
        if (!inSet[other] && at(edge.head) - at(edge.tail) - edge.delta === 0) { join(other); inTree[index] = true; queue.push(other); }
      }
    }
  };
  const crossing = (index: number): boolean => inSet[edges[index].tail] !== inSet[edges[index].head];
  grow(0);
  while (size < count) {
    while (tailIn.size && !crossing(tailIn.topIndex())) tailIn.pop();
    while (headIn.size && !crossing(headIn.topIndex())) headIn.pop();
    if (!tailIn.size && !headIn.size) {
      // A node no constraint reaches: it joins at its own position.
      while (inSet[firstOutside]) firstOutside++;
      grow(firstOutside);
      continue;
    }
    const tailSlack = tailIn.size ? tailIn.topKey() - shift : Infinity, headSlack = headIn.size ? headIn.topKey() + shift : Infinity;
    const fromTail = tailSlack < headSlack || (tailSlack === headSlack && tailIn.topIndex() < headIn.topIndex());
    const best = fromTail ? tailIn.topIndex() : headIn.topIndex();
    const edge = edges[best];
    // The tree moves toward the edge by its slack: up when the edge leaves the tree from its tail, down when from its head.
    shift += fromTail ? tailSlack : -headSlack;
    inTree[best] = true;
    grow(fromTail ? edge.head : edge.tail);
  }
  for (let v = 0; v < count; v++) position[v] = base[v] + shift;
}

/** A binary heap of edges by a key and then by edge number, the least first. */
class EdgeHeap {
  private readonly keys: number[] = [];
  private readonly indices: number[] = [];
  get size(): number { return this.keys.length; }
  topKey(): number { return this.keys[0]; }
  topIndex(): number { return this.indices[0]; }
  private less(a: number, b: number): boolean {
    return this.keys[a] < this.keys[b] || (this.keys[a] === this.keys[b] && this.indices[a] < this.indices[b]);
  }
  private swap(a: number, b: number): void {
    [this.keys[a], this.keys[b]] = [this.keys[b], this.keys[a]];
    [this.indices[a], this.indices[b]] = [this.indices[b], this.indices[a]];
  }
  push(key: number, index: number): void {
    this.keys.push(key);
    this.indices.push(index);
    let at = this.keys.length - 1;
    while (at > 0) {
      const up = (at - 1) >> 1;
      if (!this.less(at, up)) break;
      this.swap(at, up);
      at = up;
    }
  }
  pop(): void {
    const last = this.keys.length - 1;
    this.swap(0, last);
    this.keys.pop();
    this.indices.pop();
    let at = 0;
    for (;;) {
      const left = 2 * at + 1, right = left + 1;
      let least = at;
      if (left < this.keys.length && this.less(left, least)) least = left;
      if (right < this.keys.length && this.less(right, least)) least = right;
      if (least === at) break;
      this.swap(at, least);
      at = least;
    }
  }
}

/**
 * The spanning tree, or one tree for each part of the system that no constraint ties to the rest, and what a pivot asks
 * of it: which edge across a cut has the least slack, that side moved by it, and the one edge exchanged for the other.
 *
 * Until 2026-12-24 the tree was kept in postorder numbers, as Gansner et al. and Graphviz keep it: every pivot numbered
 * the whole subtree around the exchange again, and read every edge of the nodes below the leaving edge. With twelve
 * files held in the 2D Local Map (74 cards, 717 lines, 93,834 pivots) that was 15.5 of 17 seconds. Nothing a pivot
 * decides needs the numbers. So each node keeps its parent, how many nodes hang from it and the sum of their balances;
 * an exchange changes these only along the ring of tree edges that the entering edge closes; and a cut is read, and
 * moved, from whichever of its two sides holds fewer nodes. Every pivot chooses the edges it chose before, so every
 * answer is the same.
 */
class SpanningTree {
  private readonly tail: Int32Array;
  private readonly head: Int32Array;
  private readonly delta: Float64Array;
  /** The tree edges, in edge order: the order in which a leaving edge is looked for. */
  private readonly treeEdges: number[] = [];
  /** The tree edges of each node. */
  private readonly adjacency: number[][];
  /** The edges out of each node, and those into it: `edges[starts[v]]` up to `edges[starts[v + 1]]`. */
  private readonly out: { starts: Int32Array; edges: Int32Array };
  private readonly into: { starts: Int32Array; edges: Int32Array };
  /** The edge to each node's parent, or -1 at a root. */
  private readonly parentEdge: Int32Array;
  /** The root of the tree each node is in; an exchange never carries a node from one tree to another. */
  private readonly rootOf: Int32Array;
  /** How many nodes each node's subtree holds, itself among them, and the sum of their balances. */
  private readonly size: Int32Array;
  private readonly balance: Float64Array;
  private readonly cut: Float64Array;
  /** The nodes of the side of a cut last gathered, how many they are, and the mark that says a node is one of them. */
  private readonly side: Int32Array;
  private sideCount = 0;
  private readonly marked: Int32Array;
  private mark = 0;
  /** What every node of a tree is to be moved by yet, and every node of the system. */
  private readonly treeShift: Float64Array;
  private shift = 0;

  constructor(private readonly count: number, edges: readonly Constraint[], inTree: readonly boolean[], private readonly position: number[]) {
    this.tail = Int32Array.from(edges, edge => edge.tail);
    this.head = Int32Array.from(edges, edge => edge.head);
    this.delta = Float64Array.from(edges, edge => edge.delta);
    this.adjacency = Array.from({ length: count }, () => [] as number[]);
    this.parentEdge = new Int32Array(count).fill(-1);
    this.rootOf = new Int32Array(count).fill(-1);
    this.size = new Int32Array(count).fill(1);
    this.balance = new Float64Array(count);
    this.cut = new Float64Array(edges.length);
    this.side = new Int32Array(count);
    this.marked = new Int32Array(count);
    this.treeShift = new Float64Array(count);
    edges.forEach((edge, index) => {
      this.balance[edge.head] += edge.weight;
      this.balance[edge.tail] -= edge.weight;
      if (!inTree[index]) return;
      this.treeEdges.push(index);
      this.adjacency[edge.tail].push(index);
      this.adjacency[edge.head].push(index);
    });
    this.out = byNode(count, this.tail);
    this.into = byNode(count, this.head);
    this.hang();
  }

  /** Hangs every node from the first node of its tree, and sums the subtrees from the leaves up. */
  private hang(): void {
    const { adjacency, parentEdge, rootOf, size, balance } = this, order: number[] = [];
    for (let root = 0; root < this.count; root++) {
      if (rootOf[root] >= 0) continue;
      rootOf[root] = root;
      const first = order.push(root) - 1;
      for (let next = first; next < order.length; next++) {
        for (const index of adjacency[order[next]]) {
          const child = this.across(index, order[next]);
          if (rootOf[child] >= 0) continue;
          rootOf[child] = root;
          parentEdge[child] = index;
          order.push(child);
        }
      }
    }
    for (let next = order.length - 1; next >= 0; next--) {
      const node = order[next], index = parentEdge[node];
      if (index < 0) continue;
      const parent = this.across(index, node);
      size[parent] += size[node];
      balance[parent] += balance[node];
      this.price(node);
    }
  }

  /** The other end of an edge. */
  private across(index: number, node: number): number {
    return this.tail[index] === node ? this.head[index] : this.tail[index];
  }

  /** The cut value of the edge to a node's parent: the balances on its head's side of the cut, summed. */
  private price(node: number): void {
    const index = this.parentEdge[node];
    if (index >= 0) this.cut[index] = this.head[index] === node ? this.balance[node] : -this.balance[node];
  }

  /** A tree edge whose cut value is negative, searched from `from` round the list so that no edge is favoured. */
  leavingEdge(from: number): number {
    const { treeEdges, cut } = this;
    for (let i = 0; i < treeEdges.length; i++) {
      const index = treeEdges[(from + i) % treeEdges.length];
      if (cut[index] < 0) return index;
    }
    return -1;
  }

  /** The end of a tree edge that hangs from the other. */
  private lowerEnd(index: number): number {
    return this.parentEdge[this.head[index]] === index ? this.head[index] : this.tail[index];
  }

  /**
   * The edge from the head's side to the tail's of the leaving edge's cut with the least slack, the lowest-numbered of
   * those that tie. Every such edge has one end on each side, so the side with fewer nodes is gathered and read: its
   * edges out when it is the head's side, else its edges in.
   */
  enteringEdge(leaving: number): number {
    const { tail, head, delta, position, side, marked, adjacency } = this, mark = ++this.mark;
    const lower = this.lowerEnd(leaving), below = this.size[lower] * 2 <= this.size[this.rootOf[lower]];
    const from = below ? lower : this.across(leaving, lower);
    side[0] = from;
    marked[from] = mark;
    let count = 1;
    for (let next = 0; next < count; next++) {
      const node = side[next];
      for (const index of adjacency[node]) {
        const other = this.across(index, node);
        if (index === leaving || marked[other] === mark) continue;
        marked[other] = mark;
        side[count++] = other;
      }
    }
    this.sideCount = count;
    const { starts, edges } = from === head[leaving] ? this.out : this.into, far = from === head[leaving] ? head : tail;
    let best = -1, bestSlack = Infinity;
    for (let next = 0; next < count; next++) {
      const node = side[next];
      for (let at = starts[node]; at < starts[node + 1]; at++) {
        const index = edges[at];
        if (marked[far[index]] === mark) continue;
        const slack = position[head[index]] - position[tail[index]] - delta[index];
        if (slack < bestSlack || (slack === bestSlack && index < best)) { bestSlack = slack; best = index; }
      }
    }
    return best;
  }

  /**
   * Raises the head's side of the leaving edge's cut by the entering edge's slack, which makes the entering edge tight
   * and lowers the cost. Only the side {@link enteringEdge} gathered is touched: where that is the tail's side it is
   * lowered instead, and the whole raised by as much. The other trees go with the side that does not hang from the
   * leaving edge, as they always have.
   */
  raiseHeadSide(leaving: number, entering: number): void {
    const { head, tail, position, side } = this, slack = position[head[entering]] - position[tail[entering]] - this.delta[entering];
    const gathered = this.marked[head[leaving]] === this.mark, headBelow = this.lowerEnd(leaving) === head[leaving];
    for (let next = 0; next < this.sideCount; next++) position[side[next]] += gathered ? slack : -slack;
    // Where the head hangs from the leaving edge the other trees stay, else they are raised with its side.
    if (!headBelow) this.shift += slack;
    this.treeShift[this.rootOf[head[leaving]]] += (gathered ? 0 : slack) - (headBelow ? 0 : slack);
  }

  /**
   * Exchanges the leaving tree edge for the entering one. The subtree that hung from the leaving edge is turned about to
   * hang from the entering one, and the sums change only along the ring the entering edge closes: up from each of the two
   * edges' outer ends to where those two ways meet, and down through the subtree from one edge to the other.
   */
  exchange(leaving: number, entering: number): void {
    const { parentEdge, size, balance } = this;
    const cutOff = this.lowerEnd(leaving), held = this.across(leaving, cutOff);
    // The subtree's end of the entering edge is the one from which the way up passes the leaving edge.
    const inner = this.hangsFrom(this.tail[entering], cutOff) ? this.tail[entering] : this.head[entering], outer = this.across(entering, inner);
    const moved = size[cutOff], sum = balance[cutOff], meet = this.meetingOf(held, outer);
    for (let node = held; node !== meet; node = this.across(parentEdge[node], node)) { size[node] -= moved; balance[node] -= sum; this.price(node); }
    for (let node = outer; node !== meet; node = this.across(parentEdge[node], node)) { size[node] += moved; balance[node] += sum; this.price(node); }
    // Turned about, a node of the way from the entering edge to the leaving one holds all but what the node before it held.
    let node = inner, up = parentEdge[inner], hangs = entering, sizeBefore = 0, balanceBefore = 0;
    for (;;) {
      const next = node === cutOff ? -1 : this.across(up, node), upNext = next < 0 ? -1 : parentEdge[next];
      const ownSize = size[node], ownBalance = balance[node];
      parentEdge[node] = hangs;
      size[node] = moved - sizeBefore;
      balance[node] = sum - balanceBefore;
      this.price(node);
      if (next < 0) break;
      hangs = up; sizeBefore = ownSize; balanceBefore = ownBalance;
      node = next; up = upNext;
    }
    for (const list of [this.treeEdges, this.adjacency[this.tail[leaving]], this.adjacency[this.head[leaving]]]) list.splice(list.indexOf(leaving), 1);
    this.adjacency[this.tail[entering]].push(entering);
    this.adjacency[this.head[entering]].push(entering);
    let low = 0, high = this.treeEdges.length;
    while (low < high) {
      const middle = (low + high) >>> 1;
      if (this.treeEdges[middle] < entering) low = middle + 1;
      else high = middle;
    }
    this.treeEdges.splice(low, 0, entering);
  }

  /** Whether a node hangs from another, or is it: known from the side last gathered, which is that one's or all but it. */
  private hangsFrom(node: number, top: number): boolean {
    return (this.marked[node] === this.mark) === (this.marked[top] === this.mark);
  }

  /** Where the ways up from two nodes of one tree meet: climbed by turns, so the climb is no longer than the longer way. */
  private meetingOf(a: number, b: number): number {
    const { marked, parentEdge } = this, fromA = ++this.mark, fromB = ++this.mark;
    for (let one = a, other = b; ;) {
      if (one >= 0) {
        if (marked[one] === fromB) return one;
        marked[one] = fromA;
        one = parentEdge[one] < 0 ? -1 : this.across(parentEdge[one], one);
      }
      if (other >= 0) {
        if (marked[other] === fromA) return other;
        marked[other] = fromB;
        other = parentEdge[other] < 0 ? -1 : this.across(parentEdge[other], other);
      }
    }
  }

  /** Every node's place as it stands. */
  positions(): number[] {
    return this.position.map((at, node) => at + this.treeShift[this.rootOf[node]] + this.shift);
  }
}

/** The edges of each node by one of their ends, in edge order, as one list and where each node's part of it starts. */
function byNode(count: number, end: Int32Array): { starts: Int32Array; edges: Int32Array } {
  const starts = new Int32Array(count + 1), edges = new Int32Array(end.length);
  for (const node of end) starts[node + 1]++;
  for (let node = 0; node < count; node++) starts[node + 1] += starts[node];
  const next = starts.slice();
  end.forEach((node, index) => { edges[next[node]++] = index; });
  return { starts, edges };
}
