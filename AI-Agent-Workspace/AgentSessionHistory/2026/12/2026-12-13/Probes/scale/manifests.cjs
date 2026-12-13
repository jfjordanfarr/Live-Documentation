// Compare the board's single representative per label with all the manifest
// files that supply it. Let the production join decide what each file declares.
const {readStoredFormGraph}=require(process.cwd()+'/scripts/live-documentation/storedFormCli.ts')
const {deriveBoardGraph}=require(process.cwd()+'/packages/engine/src/live-docs/boardGraph.ts')
const {MANIFEST_KINDS}=require(process.cwd()+'/packages/engine/src/live-docs/openings.ts')
const {join}=require('node:path'),fs=require("node:fs"),assert=require("node:assert/strict")
const [, ,root,directory]=process.argv
async function measure(name){
 const {scan,graph}=await readStoredFormGraph(join(root,name,"scan.fpk"))
 const data=JSON.parse(fs.readFileSync(join(directory,name+".json")))
 assert.equal(data.hash,scan.name)
 const spec={title:name,layer:1,authored:"",things:[{name,from:".",serves:[],holds:[]}],layout:[],connections:[],legend:[]}
 const byLabel=new Map()
 for(const [file,g] of Object.entries(graph.files).sort(([a],[b])=>a<b?-1:a>b?1:0)){
   if(!g.symbols.some(s=>MANIFEST_KINDS.has(s.kind)))continue
   // Keep just the outward names. Edges with a local destination cannot
   // supply a standsOn result. Preserve the original file's test status.
   const local={...g,edges:g.edges.filter(e=>e.to===undefined)}
   const single=deriveBoardGraph(spec,{files:{[file]:local}},"board.md")
   for(const {label} of single.things[0].standsOn){
     if(!byLabel.has(label))byLabel.set(label,[])
     byLabel.get(label).push(file)
   }
 }
 assert.equal(byLabel.size,data.declared.length)
 for(const {label,manifest} of data.declared)assert.equal(byLabel.get(label)?.[0],manifest)
 const groups=rows=>{
  const n=Object.values(Object.groupBy(rows,r=>r))
  return [n.length,n.reduce((sum,g)=>sum+Math.ceil(g.length/16),0)]
 }
 const paths=[...byLabel.values()].flat()
 const [[most,files]]=[...byLabel.entries()].sort((a,b)=>b[1].length-a[1].length)
 fs.writeFileSync(join(directory,name+".labels.json"),JSON.stringify(Object.fromEntries(byLabel)))
 console.log([name,byLabel.size,...groups(data.declared.map(d=>d.manifest)),paths.length,...groups(paths),[...byLabel.values()].filter(r=>r.length>1).length,most,files.length].join("\t"))
}
;(async()=>{
 console.log("input\tdistinct labels\tfirst files\tfirst groups\tfile + label pairs\tall files\tall groups\trepeated labels\tmost frequent\tfiles for it")
 for(const name of ["dnn-platform","bitwarden-whole","websitepanel-trunk"])await measure(name)
})()
