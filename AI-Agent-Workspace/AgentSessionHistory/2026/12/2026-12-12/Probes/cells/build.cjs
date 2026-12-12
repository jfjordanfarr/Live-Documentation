// Freeze real file pairs and their two native placements from the same scans as the offline brief.
const fs=require("node:fs")
const {resolve,join,dirname}=require("node:path")
const {createHash}=require("node:crypto")
const assert=require("node:assert/strict")
const {buildSync}=require("esbuild")
const app=resolve("packages/explorer/src/client")
const {hydrateStoredScan}=require(join(app,"stored-scan"))
const {explorerGraphOf}=require(join(app,"../shared/graph"))
const {spatialGraphOf,labelNamesOf}=require(join(app,"views/forceGraphData"))
const {easeSpatialLayout,spatialNodeRadius}=require(join(app,"views/forceGraphLayout"))
const {getDefaultTuning}=require(join(app,"persistence/local-storage"))
const {spatialNodeStyle}=require(join(app,"views/forceGraphAppearance"))
const {activePalette}=require(join(app,"palette"))
const [inputs="dist/Branches",output="dist/Cells/Start.html"]=process.argv.slice(2)
const tune=getDefaultTuning().forceGraph
async function read(name){
  const text=fs.readFileSync(join(inputs,name+".html"),"utf8")
  const bytes=Buffer.from(text.match(/id="live-docs-stored-scan"[^>]*>([^<]+)</)[1],"base64")
  const {data}=await hydrateStoredScan(bytes)
  return {name,sha:createHash("sha256").update(bytes).digest("hex"),graph:explorerGraphOf(data.graph),raw:data.graph.files}
}
function group(scan,key,title,folder,ext=""){
  const accepts=n=>n.id.startsWith(folder+"/")&&n.id.endsWith(ext)
  const {nodes}=spatialGraphOf(scan.graph,accepts)
  const ids=nodes.map(n=>n.id), labels=labelNamesOf(nodes)
  const files=nodes.map(n=>({id:n.id,name:labels.get(n.id),kind:n.archetype,r:spatialNodeRadius(n,tune),...spatialNodeStyle(n.archetype)}))
  // Count every matching stored reference. A pair appears once even with references both ways.
  const links=new Map()
  for(const [i,id] of ids.entries())for(const edge of scan.raw[id].edges){
    const j=ids.indexOf(edge.to)
    if(j<0||i===j)continue
    const a=Math.min(i,j),b=Math.max(i,j),code=a+","+b
    if(!links.has(code))links.set(code,{a,b,forward:0,backward:0})
    links.get(code)[i===a?"forward":"backward"]++
  }
  const poses={}
  for(const mode of ["flow","structure"]){
    const data=spatialGraphOf(scan.graph,accepts,[],mode)
    const room=easeSpatialLayout(data.nodes,data.links,tune,mode)
    assert(room.still)
    const byId=new Map(room.nodes.map(n=>[n.id,[n.x,n.y,n.z]]))
    poses[mode]=ids.map(id=>byId.get(id))
    assert(poses[mode].every(p=>p?.every(Number.isFinite)))
  }
  return {key,title,folder,ext,scan:scan.name,files,links:[...links.values()],poses}
}

async function run(){
  const repo=await read("Repository"), estate=await read("Estate")
  const programs="tests/integration/programs/"
  const groups=[
    group(repo,"c","C · Rosetta",programs+"c/rosetta/src"),
    group(repo,"go","Go · Depot & Rosetta",programs+"go",".go"),
    group(repo,"rust","Rust · Stockroom",programs+"rust/stockroom/src"),
    group(repo,"panels","Explorer · Panels","packages/explorer/src/client/panels"),
    group(estate,"hub","Payments · Hub","Hub"),
    group(estate,"portal","Payments · Portal","Portal")
  ]
  // A second source of wires at unchanged positions. Include the exact same eleven C documents.
  const compiler=JSON.parse(fs.readFileSync(resolve(programs+"c/rosetta/expected/compiler-edges.json"),"utf8"))
  const paths=groups[0].files.map(f=>"../src/"+f.name)
  assert.deepEqual([...compiler.documents].sort(),[...paths].sort())
  const pairs=new Map()
  for(const edge of compiler.edges){
    const i=paths.indexOf(edge.from),j=paths.indexOf(edge.to)
    assert(i>=0&&j>=0)
    if(i===j)continue
    const a=Math.min(i,j),b=Math.max(i,j)
    const code=a+","+b
    if(!pairs.has(code))pairs.set(code,{a,b,forward:0,backward:0})
    pairs.get(code)[i===a?"forward":"backward"]++
  }
  assert.equal(pairs.size,27)
  groups[0].compiler=[...pairs.values()]
  for(const g of groups)console.log(g.title,g.files.length,g.links.length)
  const dataset={groups,role:activePalette().role,digests:{Repository:repo.sha,Estate:estate.sha}}
  if(process.env.CELL_DATA_OUT) fs.writeFileSync(process.env.CELL_DATA_OUT,JSON.stringify(dataset))
  const js=buildSync({entryPoints:[join(__dirname,"cells.js")],bundle:true,write:false,minify:true,target:"es2022",legalComments:"inline",
    define:{CELL_DATA:JSON.stringify(dataset)}}).outputFiles[0].text.replace(/<\/script/gi,"<\\/script")
  const hash=createHash("sha256").update(js).digest("base64")
  const html=fs.readFileSync(join(__dirname,"index.html"),"utf8").replace("%HASH%",hash).replace("%SCRIPT%",()=>js)
  fs.mkdirSync(dirname(resolve(output)),{recursive:true})
  fs.writeFileSync(output,html)
}
run().catch(e=>{console.error(e);process.exitCode=1})
