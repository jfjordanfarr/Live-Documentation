// Test whether a single outline can truthfully mean both a folder and a connected group.
const {readFileSync}=require('node:fs')
const {resolve,posix}=require('node:path')
const {createHash}=require('node:crypto')
const assert=require('node:assert/strict')
const app=resolve('packages/explorer/src/client')
const {hydrateStoredScan}=require(app+'/stored-scan')
const {explorerGraphOf}=require(app+'/../shared/graph')
const {spatialGraphOf}=require(app+'/views/forceGraphData')
const {connectedNeighbours,componentMembers,emergentCommunities}=require(app+'/views/forceGraphScope')
const {linkPulls}=require(app+'/views/forceGraphLayout')
const {parseBoard}=require('@live-documentation/engine/live-docs/board')
const {deriveBoardGraph}=require('@live-documentation/engine/live-docs/boardGraph')
const path=new Set(require('../steps.json').map(([id])=>id))
const pulls=l=>linkPulls(l,'flow')
const components=({nodes,links})=>[...componentMembers(connectedNeighbours(nodes,links,pulls)).values()]
  .sort((a,b)=>b.length-a.length||a[0].localeCompare(b[0]))
const folders=files=>Map.groupBy(files,id=>posix.dirname(id))

async function compare(name){
  const text=readFileSync('dist/Branches/'+name+'.html','utf8')
  const block=k=>text.match(new RegExp('id="live-docs-'+k+'"[^>]*>([^<]+)'))[1]
  const bytes=Buffer.from(block('stored-scan'),'base64')
  const {data}=await hydrateStoredScan(bytes)
  const graph=explorerGraphOf(data.graph)
  const {nodes,links}=spatialGraphOf(graph,()=>true)
  console.log(name,createHash('sha256').update(bytes).digest('hex'),nodes.length,'files')
  const [main]=components({nodes,links})
  const groups=emergentCommunities(nodes,links,main,pulls)
  const files=groups.flatMap(g=>g.files)
  assert.deepEqual(files.slice().sort(),main.slice().sort())
  const owner=new Map(groups.flatMap((g,i)=>g.files.map(id=>[id,i])))
  const direct=[...folders(files)].filter(([,ids])=>ids.length>1)
  const splits=direct.filter(([,ids])=>new Set(ids.map(id=>owner.get(id))).size>1)
  console.log(main.length,'in largest connected component.',groups.length,'communities.',
    splits.length,'of',direct.length,'folders with multiple direct members split across communities.')
  console.log(groups.filter(g=>folders(g.files).size>1).length,'communities span multiple direct parents.')
  if(name!=='Estate')return
  const {text:board,path:source}=JSON.parse(block('scan-meta')).board
  const {things}=deriveBoardGraph(parseBoard(board),data.graph,source)
  for(const {folder,files} of things){
    if(!files.some(f=>path.has(f)))continue
    const section=spatialGraphOf(graph,n=>files.includes(n.id))
    const pieces=components(section)
    const connections=pieces.map(g=>g.length).join('+')
    console.log(folder,files.length,'files.',files.filter(f=>path.has(f)).length,'cards on path.',
      connections,'in internal components.',new Set(files.map(id=>owner.get(id)).filter(n=>n!==undefined)).size,'communities touched.')
    for(const id of files)console.log(' ',path.has(id)?'*':' ',id,groups[owner.get(id)]?.hub||'outside main')
  }
}
compare('Estate').then(()=>compare('Repository')).catch(e=>{console.error(e);process.exitCode=1})
