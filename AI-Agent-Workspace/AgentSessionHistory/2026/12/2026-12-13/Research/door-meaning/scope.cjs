// Does naming the exact route determine the file? Keep the scan and both implementations fixed.
const { readFileSync, copyFileSync, mkdtempSync, rmSync } = require('node:fs')
const { execFileSync } = require('node:child_process')
const { tmpdir } = require('node:os')
const { resolve, join } = require('node:path')
const { strict: assert } = require('node:assert')
const { readStoredFormGraph } = require(resolve('scripts/live-documentation/storedFormCli.ts'))
const { parseBoard, lintBoard, renderBoard } = require(resolve('packages/engine/src/live-docs/board.ts'))
const { deriveBoardGraph, doorsOf } = require(resolve('packages/engine/src/live-docs/boardGraph.ts'))
const { buildWorldModel } = require(resolve('packages/explorer/src/client/views/worldMap/model.ts'))
const { resolveDoorTarget } = require(resolve('packages/explorer/src/client/views/worldMap/way-down.ts'))
const out = resolve(process.argv[2])
;(async () => {
  const {graph} = await readStoredFormGraph(join(out,'estate.fpk'))
  const template = parseBoard(readFileSync(join(out,'One.md'),'utf8'))
  const client = template.things.find(t=>t.name==='client')
  const route = template.connections.find(c=>c.from==='client').door
  console.log('scan\tscope\tdeclared target\toffer looked up\tfiles declaring it\tfiles in offer list\tresolved file\tresolved symbol\tissues')
  for (const from of ['Portal','Gateway','.']) check(graph,from,'estate')
  // Isolate the two unchanged controller texts. Alternate which one has the first path.
  for(const [first,last] of [['Gateway','Portal'],['Portal','Gateway']]) {
    const temp = mkdtempSync(join(tmpdir(),'two-controllers-'))
    try {
      for(const [owner,file] of [[first,'a.cs'],[last,'b.cs']]) {
        copyFileSync(resolve('tests/integration/programs/csharp/estate',owner,'Controllers/PaymentsController.cs'),join(temp,file))
      }
      const pack = join(out,first+'-first.fpk')
      execFileSync('npm',['run','-s','live-documentation:generate','--','--workspace',temp,'--stored-form',pack,'--no-cache'])
      const two = await readStoredFormGraph(pack)
      assert.deepEqual(Object.keys(two.graph.files).sort(),['a.cs','b.cs'])
      check(two.graph,'.','a.cs = '+first)
    } finally {rmSync(temp,{recursive:true})}
  }
  function check(graph,from,scan) {
    for(const name of [undefined,route,route+'/unknown']) {
      const boundary = {name:'system',from,holds:[],serves:[]}
      const statement = {from:'client',to:'system',over:'HTTPS',door:name}
      const text = renderBoard({...template, things:[client,boundary],connections:[statement],layout:[]})
      const board = parseBoard(text)
      assert.deepEqual(lintBoard(board),[])
      const joined = deriveBoardGraph(board,graph,'board.md')
      const piece = joined.things.find(t=>t.thing.name==='system')
      const wire = joined.wires.find(w=>w.from==='client')
      assert.equal(wire.door?.name,name)
      const match = d => d.kind==='route' && d.name===(name??route)
      const files = piece.files.filter(path=>doorsOf(graph.files[path]).some(match))
      const offered = piece.doors.filter(match).map(d=>d.file)
      assert.equal(files.length,name && name!==route?0:from==='.'?2:1)
      const model = buildWorldModel(board,joined,graph)
      const road = model.roads.find(r=>r.from==='client')
      assert.equal(road.lines.length,0)
      const result = resolveDoorTarget(model,graph,{
        piece:road.to,role:'offers',label:road.door?.name??'from client',roads:[road.id]
      })
      console.log([scan,from,name||'(system only)',name??route,files.join(' | ')||'-',offered.join(' | ')||'-',result?.file??'-',result?.symbol??'-',joined.issues.map(i=>i.message).join(' | ')||'-'].join('\t'))
    }
  }
})()
