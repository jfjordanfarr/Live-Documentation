// Replay each line offered to a reader of either board against both the engine and the 2D drawing.
const root = process.cwd()
const client = root + "/packages/explorer/src/client/"
const { parseBoard } = require(root + "/packages/engine/src/live-docs/board")
const { deriveBoardGraph } = require(root + "/packages/engine/src/live-docs/boardGraph")
const { explorerGraphOf } = require(client + "../shared/graph")
const { pathSteps } = require(client + "views/localView/subgraph-builder")
const { findPath } = require(client + "pathfind")
const { todayGround } = require(client + "history/moment-paths")
const { referenceRowName, referenceKey } = require(client + "reference")
for (const sample of ["/samples/estate", ""]) {
  const { board, graph } = require(root + "/dist/explorer" + sample + "/explorer-data.json")
  const { wires } = deriveBoardGraph(parseBoard(board.text), graph, board.path)
  const { nodes, links } = explorerGraphOf(graph)
  const byId = new Map(nodes.map(n => [n.id,n]))
  const ground = todayGround(byId, links, graph)
  const pin = (nodeId, symbol = "*") => ({ kind: "pin", pin: { nodeId, symbol } })
  const lines = wires.flatMap(w => w.lines)
  const mismatches = []
  let parallel = 0
  const seen = new Set()
  for (const line of lines) {
    seen.add(referenceKey(line))
    const first = referenceRowName(graph, line.from, line.fromSymbol)
    const last = referenceRowName(graph, line.to, line.toSymbol)
    const { drawn, against, unproved } = findPath(pin(line.from, first), pin(line.to, last), ground)
    const steps = pathSteps({ nodeIds:drawn.map(d=>d.nodeId), rows:drawn.map(d=>d.symbol), exact:true }, byId)
    const matches = links.filter(l => steps?.follows(l.source,l.target,l.sourceSymbol,l.targetSymbol))
    if (!against || drawn.length !== 2 || unproved.length || matches.length !== 1 || matches[0].sourceSymbol !== first || matches[0].targetSymbol !== last) {
      mismatches.push({ line, unproved, matches, drawn: drawn.map(h=>[h.nodeId,h.symbol]) })
    } else if (matches[0].referenceCount > 1) parallel++
  }
  console.log(board.path,{ lines: lines.length, distinctKeys:seen.size, parallel, mismatches:mismatches.length })
  if (mismatches.length) {
    console.log(JSON.stringify(mismatches.slice(0,3),null,2))
    process.exitCode = 1
  }
}
