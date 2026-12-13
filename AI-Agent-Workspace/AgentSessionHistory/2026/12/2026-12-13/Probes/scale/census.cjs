// Compare wall capacity and declared dependencies using the World Map's own board join.
// Treat each input as one piece. Tests are kept apart by deriveBoardGraph.
const {readStoredFormGraph}=require(process.cwd()+'/scripts/live-documentation/storedFormCli.ts')
const {deriveBoardGraph}=require(process.cwd()+'/packages/engine/src/live-docs/boardGraph.ts')
const {join,dirname,basename}=require('node:path')
const {writeFileSync}=require("node:fs")
const [, ,directory,...inputs]=process.argv
async function measure(input){
 const {scan,graph}=await readStoredFormGraph(input)
 const name=basename(dirname(input))
 const {things:[thing],issues}=deriveBoardGraph({
   title:name,layer:1,authored:"",things:[{name,from:".",serves:[],holds:[]}],layout:[],connections:[],legend:[]
 },graph,"board.md")
 if(issues.length||thing.files.length!==Object.keys(graph.files).length)throw Error(name+JSON.stringify(issues))
 const kinds=new Map()
 for(const d of thing.doors)kinds.set(d.kind,(kinds.get(d.kind)??0)+1)
 const outputs={name,hash:scan.name,files:thing.files.length,doors:thing.doors,declared:thing.standsOn,unmatched:thing.ghosts.length}
 writeFileSync(join(directory,name+'.json'),JSON.stringify(outputs))
 console.log([name,scan.name,thing.files.length,thing.doors.length,thing.standsOn.length,thing.ghosts.length,[...kinds].sort().map(([n,v])=>n+'='+v).join(' ')||'–'].join('\t'))
}
;(async()=>{
 console.log("input\tscan\tfiles\tserved\tmanifest labels\tunmatched\tkinds")
 for(const file of inputs)await measure(file)
})()
