// Choose actual references for paired arrangements using the same joins as the Explorer.
const fs = require("node:fs")
const root = process.cwd()
const {parseBoard} = require(root + "/packages/engine/src/live-docs/board")
const {deriveBoardGraph} = require(root + "/packages/engine/src/live-docs/boardGraph")
const {referenceRowName} = require(root + "/packages/explorer/src/client/reference")
const cases = []
for (const sample of ["","samples/estate/"]) {
  const {graph,board} = require(root + "/dist/explorer/" + sample + "explorer-data.json")
  const model = deriveBoardGraph(parseBoard(board.text),graph,board.path)
  for (const {from,to,lines,basis} of model.wires) {
    if (!["explorer>engine","tests>explorer","gateway>contracts","explorer>generator","scripts>tests","tests>scripts"].includes(from+">"+to)) continue
    const folder = name => model.things.find(t=>t.thing.name===name).folder+"/"
    const folders = {from:folder(from),to:folder(to)}
    const data = lines.map(line=>[
      line.from.slice(folders.from.length),
      line.to.slice(folders.to.length),
      referenceRowName(graph,line.from,line.fromSymbol),
      referenceRowName(graph,line.to,line.toSymbol),
      line.typeOnly?"type import":line.kind, line.parameter,
      graph.files[line.from].archetype === "test", line.label
    ])
    cases.push({from,to,folders,lines:data})
  }
}
fs.writeFileSync(__dirname+"/cases.js","// Derived by cases.cjs. Frozen with these pictures.\nconst examples="+JSON.stringify(cases)+"\n")
