// Count named crossings under two explicit partitions. Independently check the
// procedure pairs against literal arguments and declarations in the public files.
const {readStoredFormGraph}=require(process.cwd()+'/scripts/live-documentation/storedFormCli.ts')
const {deriveBoardGraph}=require(process.cwd()+'/packages/engine/src/live-docs/boardGraph.ts')
const {join,basename}=require("node:path"),fs=require("node:fs"),assert=require("node:assert/strict")
const [root,dest,isolated]=process.argv.slice(2)
const text=path=>fs.readFileSync(path,"utf8")
const rows=[]
function line(...vals){rows.push(vals.join("\t"))}
async function split(key,folder,pack){
 const {scan,graph}=await readStoredFormGraph(pack??join(root,"runs",key,"scan.fpk"))
 if(!pack)assert.ok(text(join(__dirname,"counts.tsv")).includes(key+"\t"+scan.name+"\t"))
 const {things,wires,issues}=deriveBoardGraph({
   title:key,layer:1,authored:"",things:[".",folder].map(from=>({name:from,from,serves:[],holds:[]})),layout:[],connections:[],legend:[]
 },graph,"board.md")
 assert.deepEqual(issues,[])
 assert.equal(things[0].files.length+things[1].files.length,Object.keys(graph.files).length)
 const [outer,inner]=things
 const keys=new Set(outer.doors.map(d=>d.kind+"\t"+d.name))
 const shared=inner.doors.filter(d=>keys.has(d.kind+"\t"+d.name))
 const crossings=wires.filter(w=>!w.incidental&&w.to===folder)
 line(key,folder,inner.files.length,inner.doors.length,shared.length,crossings.filter(w=>!w.door).length,
  ...['procedure','table'].map(kind=>crossings.filter(w=>w.door?.kind===kind).length),
  new Set(crossings.filter(w=>w.door).map(w=>w.door.kind+"\t"+w.door.name)).size)
 return {crossings,inner}
}
const trim=s=>s.replace(/^dbo\./i,"").toLowerCase()
const project="websitepanel-trunk",folder="Database"
function inspect({crossings,inner}){
 const source=p=>text(join(root,project,"WebsitePanel/Trunk",p))
 const installation="Database/install_db.sql"
 const names=new Set(Array.from(source(installation).matchAll(/^\s*CREATE\s+PROC(?:EDURE)?\s+(?:\[?dbo\]?\.)?\[?(\w+)/gmi),m=>trim(m[1])))
 assert.deepEqual(names,new Set(inner.doors.filter(d=>d.kind==="procedure").map(d=>trim(d.name))))
 const pairs=new Map()
 for(const file of ['DataProvider','EcommerceProvider']){
   const from="Sources/WebsitePanel.EnterpriseServer/Code/Data/"+file+".cs"
   const literals=Array.from(source(from).matchAll(/CommandType\.StoredProcedure\s*,\s*"([^"]+)"/g),m=>trim(m[1]))
   const hits=new Set(literals.filter(n=>names.has(n)))
   const matched=crossings.filter(w=>w.door?.kind==="procedure"&&w.lines.some(e=>e.from===from&&e.to===installation))
   assert.deepEqual(new Set(matched.map(w=>trim(w.door.name))),hits)
   for(const w of matched){
     assert.equal(w.lines.length,1)
     assert.ok(!pairs.has(w.door.name))
     pairs.set(w.door.name,from)
   }
   console.log(basename(from),literals.length,"literals",hits.size,"distinct matched",literals.filter(n=>!names.has(n)))
 }
 assert.equal(crossings.filter(w=>w.door?.kind==="procedure").length,pairs.size)
 const domain=crossings.find(w=>w.door?.name==="dbo.Domains")
 console.log("PowerDNS candidate",domain?.lines[0])
 return [...pairs].sort(([a],[b])=>a.localeCompare(b,"en"))
}
;(async()=>{
 line("scan","boundary","files inside","offers inside","also offered outside","unnamed incoming wires","procedure wires","table wires","distinct incoming names with kind")
 const bit=await split("bitwarden-whole","src/Sql")
 console.log(bit.crossings.flatMap(w=>w.lines).slice(0,2))
 const evidence=inspect(await split(project,folder))
 if(isolated)assert.deepEqual(inspect(await split("four-file control",folder,isolated)),evidence)
 fs.writeFileSync(join(dest,"matched.tsv"),rows.join("\n")+"\n")
 fs.writeFileSync(join(dest,"procedures.tsv"),["offered name\tcaller",...evidence.map(v=>v.join("\t"))].join("\n")+"\n")
})()
