// Reads a V8 heap snapshot and prints (1) self size by node type and name, and (2) the dominator tree down to the
// nodes that retain at least a threshold, each with the edge its dominator reaches it by when the edge is direct.
// Usage: node --max-old-space-size=24000 heap.mjs <file.heapsnapshot> [thresholdMB=5] [depth=14]
import fs from "node:fs";
const [file, thresholdArg = "5", depthArg = "14"] = process.argv.slice(2);
const threshold = Number(thresholdArg) * 1048576;
const maxDepth = Number(depthArg);
const snap = JSON.parse(fs.readFileSync(file, "utf8"));
const meta = snap.snapshot.meta;
const NF = meta.node_fields.length, EF = meta.edge_fields.length;
const nTypeOff = meta.node_fields.indexOf("type"), nNameOff = meta.node_fields.indexOf("name"), nSizeOff = meta.node_fields.indexOf("self_size"), nEdgeCountOff = meta.node_fields.indexOf("edge_count");
const eTypeOff = meta.edge_fields.indexOf("type"), eNameOff = meta.edge_fields.indexOf("name_or_index"), eToOff = meta.edge_fields.indexOf("to_node");
const nodeTypes = meta.node_types[nTypeOff], edgeTypes = meta.edge_types[eTypeOff];
const nodes = snap.nodes, edges = snap.edges, strings = snap.strings;
const N = nodes.length / NF;
const firstEdge = new Uint32Array(N + 1);
for (let i = 0, e = 0; i < N; i++) { firstEdge[i] = e; e += nodes[i * NF + nEdgeCountOff] * EF; firstEdge[i + 1] = e; }
const weak = edgeTypes.indexOf("weak"), shortcut = edgeTypes.indexOf("shortcut");
const typeOf = (i) => nodeTypes[nodes[i * NF + nTypeOff]];
const nameOf = (i) => strings[nodes[i * NF + nNameOff]];
const selfOf = (i) => nodes[i * NF + nSizeOff];
const edgeName = (e) => { const t = edgeTypes[edges[e + eTypeOff]]; const v = edges[e + eNameOff]; return t === "element" || t === "hidden" ? `[${v}]` : String(strings[v]); };
// Self size by type and name.
const byKey = new Map();
let total = 0;
for (let i = 0; i < N; i++) {
  const t = typeOf(i); const key = t === "string" || t === "concatenated string" || t === "sliced string" ? `(${t})` : `${t} ${nameOf(i)}`.slice(0, 90);
  const s = selfOf(i); total += s;
  const v = byKey.get(key) ?? [0, 0]; v[0] += s; v[1] += 1; byKey.set(key, v);
}
console.log(`nodes ${N} total self ${(total / 1048576).toFixed(1)} MB`);
for (const [k, [s, c]] of [...byKey].sort((a, b) => b[1][0] - a[1][0]).slice(0, 40)) console.log(`${(s / 1048576).toFixed(1).padStart(8)} MB ${String(c).padStart(9)}  ${k}`);
// Dominators (Cooper, Harvey and Kennedy) over the reverse postorder from node 0, weak edges left out.
const order = new Int32Array(N).fill(-1); const post = new Int32Array(N); let count = 0;
{
  const stack = new Int32Array(N * 2); let sp = 0; const visited = new Uint8Array(N);
  stack[sp++] = 0; stack[sp++] = firstEdge[0]; visited[0] = 1;
  while (sp > 0) {
    const e = stack[sp - 1], v = stack[sp - 2];
    if (e < firstEdge[v + 1]) {
      stack[sp - 1] = e + EF;
      const t = edges[e + eTypeOff]; if (t === weak || t === shortcut) continue;
      const w = edges[e + eToOff] / NF;
      if (!visited[w]) { visited[w] = 1; stack[sp++] = w; stack[sp++] = firstEdge[w]; }
    } else { sp -= 2; order[v] = count; post[count++] = v; }
  }
}
// Predecessors.
const predCount = new Uint32Array(N + 1);
for (let v = 0; v < N; v++) { if (order[v] < 0) continue; for (let e = firstEdge[v]; e < firstEdge[v + 1]; e += EF) { const t = edges[e + eTypeOff]; if (t === weak || t === shortcut) continue; predCount[edges[e + eToOff] / NF + 1]++; } }
for (let i = 0; i < N; i++) predCount[i + 1] += predCount[i];
const preds = new Int32Array(predCount[N]); const fill = predCount.slice(0, N);
for (let v = 0; v < N; v++) { if (order[v] < 0) continue; for (let e = firstEdge[v]; e < firstEdge[v + 1]; e += EF) { const t = edges[e + eTypeOff]; if (t === weak || t === shortcut) continue; preds[fill[edges[e + eToOff] / NF]++] = v; } }
const idom = new Int32Array(N).fill(-1); idom[0] = 0;
const intersect = (a, b) => { while (a !== b) { while (order[a] < order[b]) a = idom[a]; while (order[b] < order[a]) b = idom[b]; } return a; };
for (let changed = true, pass = 0; changed; pass++) {
  changed = false;
  for (let k = count - 1; k >= 0; k--) {
    const v = post[k]; if (v === 0) continue;
    let nd = -1;
    for (let p = predCount[v]; p < predCount[v + 1]; p++) { const u = preds[p]; if (idom[u] < 0) continue; nd = nd < 0 ? u : intersect(u, nd); }
    if (nd >= 0 && idom[v] !== nd) { idom[v] = nd; changed = true; }
  }
  process.stderr.write(`dominator pass ${pass}\n`);
}
const retained = new Float64Array(N);
for (let k = 0; k < count; k++) { const v = post[k]; retained[v] += selfOf(v); if (v !== 0) retained[idom[v]] += retained[v]; }
console.log(`retained by root ${(retained[0] / 1048576).toFixed(1)} MB; unreachable from root ${N - count} nodes`);
const children = new Map();
for (let k = 0; k < count; k++) { const v = post[k]; if (v === 0 || retained[v] < threshold) continue; const d = idom[v]; if (!children.has(d)) children.set(d, []); children.get(d).push(v); }
const via = (d, v) => { for (let e = firstEdge[d]; e < firstEdge[d + 1]; e += EF) if (edges[e + eToOff] / NF === v) return edgeName(e); return "~"; };
const print = (v, depth) => {
  const kids = (children.get(v) ?? []).sort((a, b) => retained[b] - retained[a]);
  for (const c of kids) {
    console.log(`${"  ".repeat(depth)}${(retained[c] / 1048576).toFixed(1)} MB  .${via(v, c)} -> ${typeOf(c)} ${String(nameOf(c)).slice(0, 80)} (self ${selfOf(c)}, @${c})`);
    if (depth < maxDepth) print(c, depth + 1);
  }
};
print(0, 0);
// SIGNATURE=<id>: aggregates the nodes <id> directly dominates by the names of their first properties, with what they retain.
if (process.env.SIGNATURE) for (const id of process.env.SIGNATURE.split(",").map(Number)) {
  const agg = new Map();
  for (let k = 0; k < count; k++) {
    const v = post[k]; if (idom[v] !== id || v === id) continue;
    const names = [];
    for (let e = firstEdge[v]; e < firstEdge[v + 1] && names.length < 8; e += EF) { const t = edgeTypes[edges[e + eTypeOff]]; if (t === "property" || t === "context") names.push(edgeName(e)); }
    const key = `${typeOf(v)} ${String(nameOf(v)).slice(0, 30)} {${names.join(",")}}`;
    const a = agg.get(key) ?? [0, 0, v]; a[0] += retained[v]; a[1]++; agg.set(key, a);
  }
  console.log(`-- signatures under @${id}`);
  for (const [k, [s, c, ex]] of [...agg].sort((a, b) => b[1][0] - a[1][0]).slice(0, 25)) console.log(`${(s / 1048576).toFixed(1).padStart(8)} MB ${String(c).padStart(8)} e.g. @${ex} ${k.slice(0, 220)}`);
}
// FIELDS=<id>: over every node of the same shape as <id> (the same first eight property names), what each property
// retains when the node dominates its value, summed.
if (process.env.FIELDS) for (const id of process.env.FIELDS.split(",").map(Number)) {
  const sig = (v) => { const n = []; for (let e = firstEdge[v]; e < firstEdge[v + 1] && n.length < 8; e += EF) { const t = edgeTypes[edges[e + eTypeOff]]; if (t === "property") n.push(edgeName(e)); } return n.join(","); };
  const want = sig(id); const agg = new Map(); let nodesOfShape = 0;
  for (let k = 0; k < count; k++) {
    const v = post[k]; if (typeOf(v) !== typeOf(id) || sig(v) !== want) continue; nodesOfShape++;
    for (let e = firstEdge[v]; e < firstEdge[v + 1]; e += EF) { const w = edges[e + eToOff] / NF; if (idom[w] !== v) continue; const key = edgeName(e); agg.set(key, (agg.get(key) ?? 0) + retained[w]); }
  }
  console.log(`-- fields of ${nodesOfShape} nodes shaped as @${id} {${want}}`);
  for (const [k, s] of [...agg].sort((a, b) => b[1] - a[1]).slice(0, 30)) console.log(`${(s / 1048576).toFixed(1).padStart(8)} MB  ${k}`);
}
if (process.env.SHAPES) {
  const agg = new Map();
  for (let v = 0; v < N; v++) {
    const t = typeOf(v); if (t !== "object" && t !== "array") continue;
    const n = []; for (let e = firstEdge[v]; e < firstEdge[v + 1] && n.length < 6; e += EF) { const et = edgeTypes[edges[e + eTypeOff]]; if (et === "property") n.push(edgeName(e)); }
    const k = `${t} ${String(nameOf(v)).slice(0, 30)} {${n.join(",")}}`; const a = agg.get(k) ?? [0, 0]; a[0] += selfOf(v); a[1]++; agg.set(k, a);
  }
  console.log("-- shapes by self size");
  for (const [k, [s, c]] of [...agg].sort((a, b) => b[1][0] - a[1][0]).slice(0, 25)) console.log(`${(s / 1048576).toFixed(1).padStart(8)} MB ${String(c).padStart(9)}  ${k.slice(0, 160)}`);
  // Strings: how many distinct values, and how much would one copy of each save.
  const seen = new Map(); let strBytes = 0, dupBytes = 0;
  for (let v = 0; v < N; v++) { if (typeOf(v) !== "string") continue; const s = nameOf(v); const sz = selfOf(v); strBytes += sz; if (seen.has(s)) dupBytes += sz; else seen.set(s, 1); }
  console.log(`strings ${(strBytes / 1048576).toFixed(1)} MB; of them repeats of an equal string ${(dupBytes / 1048576).toFixed(1)} MB`);
}
// DEDUPE=1: over every C# file's facts (an object with `nameUses` and `peerMemberUses`), how many of its name uses are
// the same chain in the same scope with the same arities as an earlier one of the same file.
if (process.env.DEDUPE) {
  const prop = (v, name) => { for (let e = firstEdge[v]; e < firstEdge[v + 1]; e += EF) if (edgeTypes[edges[e + eTypeOff]] === "property" && edgeName(e) === name) return edges[e + eToOff] / NF; return -1; };
  const elementsOf = (arr) => { const store = prop(arr, "elements") >= 0 ? prop(arr, "elements") : -1; const out = []; const src = store >= 0 ? store : arr; for (let e = firstEdge[src]; e < firstEdge[src + 1]; e += EF) if (edgeTypes[edges[e + eTypeOff]] === "element") out.push(edges[e + eToOff] / NF); return out; };
  const arrayElems = (arr) => { for (let e = firstEdge[arr]; e < firstEdge[arr + 1]; e += EF) { const t = edgeTypes[edges[e + eTypeOff]]; if (t === "internal" && edgeName(e) === "elements") { const st = edges[e + eToOff] / NF; const out = []; for (let f = firstEdge[st]; f < firstEdge[st + 1]; f += EF) out.push(edges[f + eToOff] / NF); return out; } } return elementsOf(arr); };
  let files = 0, uses = 0, unique = 0, peers = 0, peerUnique = 0, idents = 0; const distinctIdents = new Set();
  for (let v = 0; v < N; v++) {
    if (typeOf(v) !== "object") continue; const nu = prop(v, "nameUses"); const pu = prop(v, "peerMemberUses"); if (nu < 0 || pu < 0) continue; files++;
    const count = (arr) => { const seen = new Set(); let n = 0; for (const use of arrayElems(arr)) { if (typeOf(use) !== "object") continue; n++; const chain = prop(use, "chain"); const names = chain >= 0 ? arrayElems(chain).map((s) => { idents++; distinctIdents.add(nameOf(s)); return nameOf(s); }) : []; const ar = prop(use, "arities"); const arn = ar >= 0 ? arrayElems(ar).map((x) => nameOf(x)).join(",") : ""; seen.add(`${prop(use, "scope")}|${names.join(".")}|${arn}`); } return [n, seen.size]; };
    const [a, b] = count(nu); uses += a; unique += b; const [c, d] = count(pu); peers += c; peerUnique += d;
  }
  console.log(`files ${files}: name uses ${uses}, distinct in their file ${unique}; peer member uses ${peers}, distinct ${peerUnique}; identifiers held ${idents}, distinct ${distinctIdents.size}`);
}
// RETAINERS=<id,...>: for each node, every direct retainer (non-weak edges) with the edge name, and then a chain up
// through the retainer nearest the root in the depth-first order.
if (process.env.RETAINERS) for (const id of process.env.RETAINERS.split(",").map(Number)) {
  console.log(`-- retainers of @${id} ${typeOf(id)} ${String(nameOf(id)).slice(0, 50)}`);
  let v = id; const seen = new Set();
  for (let step = 0; step < 30 && v !== 0 && !seen.has(v); step++) {
    seen.add(v);
    let best = -1, bestEdge = "";
    for (let p = predCount[v]; p < predCount[v + 1]; p++) {
      const u = preds[p];
      if (best < 0 || order[u] > order[best]) best = u;
    }
    if (best < 0) break;
    for (let e = firstEdge[best]; e < firstEdge[best + 1]; e += EF) if (edges[e + eToOff] / NF === v) { bestEdge = edgeName(e); break; }
    console.log(`   <- ${typeOf(best)} ${String(nameOf(best)).slice(0, 50)} .${bestEdge} (@${best}, ${predCount[v + 1] - predCount[v]} retainers)`);
    v = best;
  }
}
// Summarize, for each large node's direct dominated children, by type and name, what it retains.
if (process.env.EXPAND) for (const id of process.env.EXPAND.split(",").map(Number)) {
  const agg = new Map();
  for (let k = 0; k < count; k++) { const v = post[k]; if (idom[v] !== id || v === id) continue; const key = `${typeOf(v)} ${String(nameOf(v)).slice(0, 60)}`; const a = agg.get(key) ?? [0, 0]; a[0] += retained[v]; a[1]++; agg.set(key, a); }
  console.log(`-- children of @${id} ${typeOf(id)} ${nameOf(id)}`);
  for (const [k, [s, c]] of [...agg].sort((a, b) => b[1][0] - a[1][0]).slice(0, 15)) console.log(`${(s / 1048576).toFixed(1).padStart(8)} MB ${String(c).padStart(9)}  ${k}`);
}
