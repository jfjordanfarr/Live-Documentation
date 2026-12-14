// Count potential named local pairs before the Local Map selects and lays out any cards.
const {readStoredFormGraph}=require(process.cwd()+"/scripts/live-documentation/storedFormCli.ts")
;(async()=>{
 const {graph:{files}}=await readStoredFormGraph(process.argv[2])
 const possible=Object.entries(files).map(([path,file])=>[path,file.edges.filter(e=>e.to===path&&e.from&&e.toSymbol&&e.from!==e.toSymbol).length])
 console.log("files",possible.length,"with candidates",possible.filter(([,n])=>n>0).length)
 for(const [path,n] of possible)if(["views/forceGraphLighting.ts","views/worldMap/projection.ts","vitest.config.ts"].some(p=>path.endsWith(p)))console.log(path,n)
})()
