// Compare bearings against every internal file reference and separately the consecutive pairs on the route.
const {resolve}=require('node:path')
const {Vector3}=require('three')
const app=resolve(process.argv[2],'packages/explorer/src/client')
const {hydrateStoredScan}=require(app+'/stored-scan')
const {explorerGraphOf}=require(app+'/../shared/graph')
const {getDefaultTuning}=require(app+'/persistence/local-storage')
const {arrangement,rightOf}=require(app+'/views/field')
const {spatialNodeRadius}=require(app+'/views/forceGraphLayout')
const {hasExternalDoorway}=require(app+'/views/forceGraphLighting')
const {parseBoard}=require('@live-documentation/engine/live-docs/board')
const {deriveBoardGraph}=require('@live-documentation/engine/live-docs/boardGraph')
const {savedScan}=require('../build.cjs')
const steps=require('../steps.json').map(([id])=>id)
const {bytes,meta:{board}}=savedScan("dist/Branches/Estate.html")
const tuning=getDefaultTuning().forceGraph
async function survey(){
  const {data}=await hydrateStoredScan(bytes)
  const graph=explorerGraphOf(data.graph)
  const {things}=deriveBoardGraph(parseBoard(board.text),data.graph,board.path)
  const pieces=things.filter(p=>p.files.length)
  const path=steps.slice(1).map((b,i)=>[steps[i],b])
  const places=process.env.CENTRES==='1'
  if(places)console.log('gravity\troom\tfile\tentry\tpolarity\tx\ty\tz\tradius')
  else console.log('gravity\troom\tfiles\tsettled\tright\tforward\tclear\tall\tpathForward\tpathClear\tpathAll\tlength\tsumCos\tpathCos')
  for(const gravity of ['free','off','gentle','hyphae','outward','singles','estate']){
    const field=arrangement(graph,tuning,gravity)
    for(const p of pieces){
      const {nodes,pairs,delta,direction,still}=field.room({...p,name:p.thing.name})
      const along=path.filter(pair=>pair.every(id=>p.files.includes(id)))
      const map=new Map(nodes.map(n=>[n.id,n]))
      const radius=id=>spatialNodeRadius(map.get(id),tuning)
      if(places){
        for(const n of nodes.slice().sort((a,b)=>b.y-a.y)){
          const lit=hasExternalDoorway(n,{roomShape:p.folder?.startsWith('Database/')?'drum':'cube'})
          const value=field.profile.get(n.id)?.vertical
          console.log([gravity,p.folder,n.id,lit,value?.toFixed(3),...[n.x,n.y,n.z,radius(n.id)].map(v=>v.toFixed(2))].join('\t'))
        }
        continue
      }
      for(const [name,right] of Object.entries({
        east:new Vector3(1,0,0),down:new Vector3(0,-1,0),
        level:rightOf(direction,0),lean:rightOf(direction,45),steep:rightOf(direction,65),along:direction.clone().normalize()
      })){
        function metrics(set){
          let ahead=0,clear=0,cos=0
          for(const pair of set){
            const diff=delta(pair), x=right.dot(diff)
            ahead+=Number(x>0)
            clear+=Number(x>radius(pair[0])+radius(pair[1]))
            cos+=right.dot(diff.normalize())
          }
          return [ahead,clear,set.length,cos]
        }
        const [f,c,n,m]=metrics(pairs),[a,b,l,z]=metrics(along)
        const length=pairs.reduce((s,e)=>s+delta(e).length(),0)
        console.log([gravity,p.folder,nodes.length,still,name,f,c,n,a,b,l,length.toFixed(2),m.toFixed(3),z.toFixed(3)].join('\t'))
      }
    }
  }
}
survey().catch(e=>{console.error(e);process.exitCode=1})
