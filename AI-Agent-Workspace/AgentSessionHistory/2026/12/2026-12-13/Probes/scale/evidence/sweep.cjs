// Compare every saved scan as a single board before and after projection.
const {readStoredFormGraph}=require(process.cwd()+'/scripts/live-documentation/storedFormCli.ts')
const {deriveBoardGraph}=require(process.cwd()+'/packages/engine/src/live-docs/boardGraph.ts')
const {MANIFEST_KINDS}=require(process.cwd()+'/packages/engine/src/live-docs/openings.ts')
const {createHash}=require('node:crypto'), {basename,dirname}=require('node:path')
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
;(async()=>{
 console.log("input\tmarked\tlinked\tin manifests\tlabels\tincidental\tboard")
 for(const path of process.argv.slice(2)){
  const name=basename(dirname(path)),{graph,scan}=await readStoredFormGraph(path)
  const spec={title:name,layer:1,authored:"",things:[{name,from:".",serves:[],holds:[]}],layout:[],connections:[],legend:[]}
  const joined=deriveBoardGraph(spec,graph,"board.md")
  const [{standsOn,incidental}]=joined.things
  let marked=0,linked=0,inManifest=0
  for(const f of scan.files)for(const d of f.dependencies)if(d.qualifiers.includes("left out")){
    marked++
    if(d.to!==undefined)linked++
    if(f.symbols.some(s=>MANIFEST_KINDS.has(s.kind)))inManifest++
  }
  console.log([name,marked,linked,inManifest,standsOn.length,incidental?.standsOn.length??0,digest(joined)].join("\t"))
 }
})()
