// Follow a withheld notice through the board, the CLI and the Explorer's pure model.
const {readStoredFormGraph}=require(process.cwd()+'/scripts/live-documentation/storedFormCli.ts')
const {deriveBoardGraph}=require(process.cwd()+'/packages/engine/src/live-docs/boardGraph.ts')
const {MANIFEST_KINDS}=require(process.cwd()+'/packages/engine/src/live-docs/openings.ts')
const {connectionsToLeftOut}=require(process.cwd()+'/packages/engine/src/live-docs/leftOutPaths.ts')
const {renderBoardReport}=require(process.cwd()+'/scripts/live-documentation/board.ts')
const {buildWorldModel}=require(process.cwd()+'/packages/explorer/src/client/views/worldMap/model.ts')
const assert=require('node:assert/strict')
;(async()=>{
 const {graph,scan}=await readStoredFormGraph(process.argv[2])
 const name='dnn-platform'
 const board={title:name,layer:1,authored:"",things:[{name,from:".",serves:[],holds:[]}],layout:[],connections:[],legend:[]}
 const joined=deriveBoardGraph(board,graph,"board.md")
 const before=process.argv.includes('--before')
 const marked=scan.files.filter(f=>f.symbols.some(s=>MANIFEST_KINDS.has(s.kind)))
    .flatMap(f=>f.dependencies.filter(d=>d.qualifiers.includes('left out')).map(d=>({manifest:f.codePath,label:d.label})))
 assert.equal(marked.length,1)
 const [{manifest,label}]=marked
 const row=d=>d.label===label
 const stored=scan.files.find(f=>f.codePath===manifest).dependencies.filter(row)
 const world=buildWorldModel(board,joined,graph).pieces[0].standsOn
 const cli=renderBoardReport("board.md",name,[""],joined,[]).some(s=>s.includes("stands on ")&&s.includes(label))
 assert.equal(connectionsToLeftOut(graph.files[manifest].dependencies),1)
 assert.equal(cli,before)
 assert.deepEqual(world.filter(row),before?marked:[])
 console.log(JSON.stringify({manifest,stored,edges:graph.files[manifest].edges.filter(row),cli,world:world.filter(row),count:world.length},null,2))
})()
