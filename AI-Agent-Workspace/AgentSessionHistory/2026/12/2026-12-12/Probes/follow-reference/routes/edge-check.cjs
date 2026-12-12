// Place the labels from six pre-change measurements. Also move the whole arrangement
// one CSS pixel at a time, with each layout remembering only its own previous choice.
const { resolve } = require("node:path")
const { placeSpatialLabels: current } = require(resolve(process.argv[3] || "packages/explorer/src/client/views/forceGraphLabels.ts"))
const { placeSpatialLabels: original } = require(resolve(process.argv[2]))
const web = "Gateway/Web.config", app = "Hub/App.config"
const gap = (box, body) => Math.hypot(
  Math.max(box.x - body.x, body.x - box.x - box.width, 0),
  Math.max(box.y - body.y, body.y - box.y - box.height, 0)
) - body.radius
const both = boxes => boxes.has(web) && boxes.has(app)
const sides = boxes => new Map([...boxes].map(([id, box]) => [id, box.side]))
const stats = { tested: 0, gainedPair: 0, lostPair: 0, missingInBoth: 0, lostAnyName: 0 }

for (const { width, labels: [labels, view, obstacles, previous, bodies] } of require("./edge-inputs.json")) {
  function replay(place) {
    const boxes = place(labels, view, obstacles, new Map(previous), bodies)
    const name = boxes.get(web)
    const hidden = labels.filter(l => !boxes.has(l.id)).map(l => l.id)
    const tooClose = name && bodies.filter(b => b.id !== web && gap(name, b) < 2).map(b => b.id)
    return { hidden, webSide: name?.side, tooClose }
  }
  console.log(width, { before: replay(original), after: replay(current) })

  // Vary the previous choice independently of the measured frame, including no previous choice.
  for (const mode of ["recorded", "empty", "right", "left"]) {
    let before = new Map(previous), after = new Map(previous)
    const start = labels.find(l => l.id === web).x
    for (let i = 10; i <= view.width - 10; i++) {
      const dx = (mode === "left" ? view.width - i : i) - start
      const move = item => ({ ...item, x: item.x + dx })
      const moved = labels.map(move).filter(l => l.x >= 0 && l.x <= view.width)
      if (!moved.some(l => l.id === app)) continue
      const visible = bodies.map(move).filter(b => b.x + b.radius >= 0 && b.x - b.radius <= view.width)
      const draw = (place, saved) => place(moved, view, obstacles, mode === "empty" ? new Map() : saved, visible)
      const a = draw(original, before), b = draw(current, after)
      if (mode === "right" || mode === "left") {
        before = sides(a)
        after = sides(b)
      }
      stats.tested++
      if (!both(a) && both(b)) stats.gainedPair++
      if (both(a) && !both(b)) stats.lostPair++
      if (!both(a) && !both(b)) stats.missingInBoth++
      if ([...a.keys()].some(id => !b.has(id))) stats.lostAnyName++
    }
  }
}
console.log(stats)
