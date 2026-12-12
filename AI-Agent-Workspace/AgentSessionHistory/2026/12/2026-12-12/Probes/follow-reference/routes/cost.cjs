// Compare building the first prototype's entire row index with asking a single direct question.
// Then reach all 50,000 incoming rows and check every file and folder count in the destination search.
const assert = require("node:assert/strict")
const root = process.cwd()
const { routeBetween, symbolReach } = require(root + "/packages/engine/src/live-docs/pathfind.ts")
const { destinationScope, searchIndexOf, directoryOf } = require(root + "/packages/explorer/src/client/search/graph-search.ts")
const { todayGround } = require(root + "/packages/explorer/src/client/history/moment-paths.ts")
const { reachOf } = require(root + "/packages/explorer/src/client/pathfind.ts")

const count = Number(process.argv[2] || 50000)
const graph = { files: Object.create(null) }
const file = codePath => graph.files[codePath] = {
  codePath, edges: [], outbound: [], inbound: [],
  symbols: Array.from({ length: 5 }, (_, i) => ({ name: "R" + i, slug: "row-" + i }))
}
const center = file("root/hub")
for (let i = 0; i < count; i++) {
  const user = file("a/folder-" + i + "/b/f")
  center.inbound.push(user.codePath)
  user.outbound.push(center.codePath)
  user.edges.push({ to: center.codePath, from: "row-0", toSymbol: "row-1" })
}
center.inbound.sort()
const leaf = { codePath: center.inbound[0], symbol: "R0" }
const hub = { codePath: center.codePath, symbol: "R1" }
const nodes = Object.keys(graph.files).map(id => ({ id }))
const ground = todayGround(new Map(nodes.map(node => [node.id, node])), [], graph)
const index = searchIndexOf(nodes)
const result = { node: process.version, files: nodes.length, symbols: nodes.length * 5, edges: count, folders: index.directories.length }

// The retired eager prototype. Only the construction cost is measured, before any walk.
function eagerIndex() {
  const positions = new Map()
  for (const { codePath, symbols } of Object.values(graph.files)) {
    const rows = new Map([[undefined, { codePath }]])
    for (const { slug, name } of symbols) if (slug) rows.set(slug, { codePath, symbol: name })
    positions.set(codePath, rows)
  }
  for (const file of Object.values(graph.files)) {
    const source = positions.get(file.codePath)
    for (const edge of file.edges) {
      if (!edge.to || edge.to === file.codePath || (!edge.from && !edge.toSymbol)) continue
      const target = positions.get(edge.to)
      if (!target) continue
      const from = source.get(edge.from) ?? source.get(undefined)
      const to = target.get(edge.toSymbol) ?? target.get(undefined)
      if (from.symbol !== undefined) (from.outbound ??= []).push(to)
      if (to.symbol !== undefined) (to.inbound ??= []).push(from)
    }
  }
  return positions
}

function measure(name, operation) {
  const start = performance.now()
  const answer = operation()
  result[name + "Ms"] = Number((performance.now() - start).toFixed(2))
  return answer
}
function heap() {
  global.gc()
  return process.memoryUsage().heapUsed
}
const baseline = heap()
let eager = measure("wholeIndex", eagerIndex)
assert.equal(eager.get(hub.codePath).get("row-1").inbound.length, count)
result.wholeIndexMB = Number(((heap() - baseline) / 1e6).toFixed(2))
eager = null
const cold = heap()
const plain = measure("fileRoute", () => routeBetween(graph, { codePath: leaf.codePath }, { codePath: hub.codePath }))
assert.equal(plain.match, "files")
const direct = measure("namedRoute", () => routeBetween(graph, leaf, hub))
assert.equal(direct.match, "symbols")
assert.deepEqual(direct.steps, [leaf, hub])
result.directMB = Number(((heap() - cold) / 1e6).toFixed(2))
const beforeReach = heap()
for (let i = 0; i < 4; i++) {
  const users = measure(i ? "repeatReach" + i : "firstReach", () => symbolReach(graph, hub, "inbound").files)
  assert.equal(users.size, count)
  for (const id of center.inbound) assert.equal(users.get(id), 1)
}
result.moreAfterReachMB = Number(((heap() - beforeReach) / 1e6).toFixed(2))
const origin = { kind: "pin", pin: { nodeId: hub.codePath, symbol: hub.symbol } }
const reach = measure("fileReach", () => reachOf(origin, ground))
const named = measure("namedReach", () => reach.named())
reach.named = () => named
// The initial folder prototype split and sorted every path a second time for the field. Preserve that trial here.
const old = measure("rebuildScope", () => {
  const connected = id => reach.forward.has(id) || reach.reverse.has(id)
  const offered = searchIndexOf(index.nodes.filter(node => connected(node.id)))
  const reached = new Set(offered.directories)
  const apart = searchIndexOf(index.nodes.filter(node => !connected(node.id)))
  const directories = apart.directories.filter(dir => !reached.has(dir))
  const nearest = new Map()
  for (const way of [named.reverse, named.forward, reach.reverse, reach.forward]) {
    for (const [id, count] of way) {
      for (let dir = directoryOf(id); !nearest.has(dir); dir = directoryOf(dir)) nearest.set(dir, count)
    }
  }
  return { offered, directories, nearest }
})
const scope = measure("reuseIndex", () => destinationScope(index, reach))
assert.deepEqual(scope.index.directories, old.offered.directories)
assert.deepEqual(scope.apart.index.directories, old.directories)
assert.equal(old.nearest.size, count * 2 + 2)
assert.equal(scope.index.nodes.length, count)
assert.equal(scope.index.directories.length, count * 2 + 2)
measure("readEveryFolder", () => {
  for (const directory of scope.index.directories) assert.equal(scope.badge({ kind: "directory", directory }), "2 files")
})
console.log(JSON.stringify(result))
