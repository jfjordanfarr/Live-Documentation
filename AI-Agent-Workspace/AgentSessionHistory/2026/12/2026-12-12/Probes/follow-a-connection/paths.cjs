// Ask the engine the same one-hop question with a stored anchor and a displayed name.
// Work from the static Explorer's graph so the drawing and the questions have the same evidence.
const { readFileSync } = require("node:fs")
const { searchSymbolPath } = require(process.cwd() + "/packages/engine/dist/live-docs/pathfind.js")

for (const folder of ["dist/explorer/samples/estate", "dist/explorer"]) {
  const { graph } = JSON.parse(readFileSync(folder + "/explorer-data.json", "utf8"))
  const pairs = new Map()
  let edges = 0, bothEnds = 0, targetOnly = 0
  for (const [source, file] of Object.entries(graph.files)) {
    for (const edge of file.edges) {
      if (!edge.to || edge.to === source || !Object.hasOwn(graph.files, edge.to)) continue
      edges++
      if (edge.toSymbol) {
        if (edge.from) bothEnds++
        else targetOnly++
      }
      const key = JSON.stringify([source, edge.to])
      if (!pairs.has(key)) pairs.set(key, { source, target: edge.to, edges: [] })
      pairs.get(key).edges.push(edge)
    }
  }
  console.log(folder, { files: Object.keys(graph.files).length, edges, bothEnds, targetOnly })
  for (const direction of ["outbound", "inbound"]) {
    const forward = direction === "outbound"
    const found = (from, to) => searchSymbolPath(graph, from, to, direction, 1).found
    const counts = {
      distinctTargets: 0, ambiguousOrMissing: 0, anchorFound: 0, nameMiss: 0, anchorMiss: 0,
      noNamedStartPairs: 0, distinctStartingNames: 0, startsAccepted: 0, acceptedInReverse: 0
    }
    const examples = []
    for (const { source, target, edges } of pairs.values()) {
      const [start, end] = forward ? [source, target] : [target, source]
      const anchors = new Set(edges.map(e => forward ? e.toSymbol : e.from).filter(Boolean))
      const symbols = graph.files[end].symbols
      for (const anchor of anchors) {
        counts.distinctTargets++
        const hits = symbols.filter(s => s.slug === anchor)
        if (hits.length !== 1 || symbols.filter(s => s.name === hits[0].name).length !== 1) {
          counts.ambiguousOrMissing++
          continue
        }
        const name = hits[0].name
        const ask = symbol => found({ codePath: start }, { codePath: end, symbol })
        if (!ask(anchor)) {
          counts.anchorMiss++
          continue
        }
        counts.anchorFound++
        if (!ask(name)) {
          counts.nameMiss++
          if (examples.length < 2) examples.push({ start, end, name, anchor })
        }
      }

      // Could a row be credited even though none of this pair's edges names a starting row?
      const rows = graph.files[start].symbols
      if (!rows.length || edges.some(e => forward ? e.from : e.toSymbol)) continue
      counts.noNamedStartPairs++
      for (const symbol of new Set(rows.map(s => s.name))) {
        counts.distinctStartingNames++
        const a = { codePath: start, symbol }, b = { codePath: end }
        if (!found(a, b)) continue
        counts.startsAccepted++
        if (searchSymbolPath(graph, b, a, forward ? "inbound" : "outbound", 1).found) {
          counts.acceptedInReverse++
        }
      }
    }
    console.log(direction, counts, examples)
  }
}
