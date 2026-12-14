// Compile a local comparison using only names and paths from three saved board joins.
const {readFileSync,writeFileSync,mkdirSync}=require("node:fs")
const {join}=require("node:path")
const {createHash}=require("node:crypto")
const {buildSync}=require("esbuild")
const {TODAY}=require(join(process.cwd(),"packages/explorer/src/client/palette.ts"))
const records=["dnn-platform","bitwarden-whole","websitepanel-trunk"].map((source,i)=>{
 const input=JSON.parse(readFileSync(join(process.argv[2],source+".json"),"utf8"))
 const checked=readFileSync(join(__dirname,"counts.tsv"),"utf8").split("\n").find(s=>s.startsWith(source+"\t")).split("\t")
 if(input.hash!==checked[1]||input.doors.length!==+checked[3]||input.declared.length!==+checked[4])throw Error(source)
 input.title=["DNN","Bitwarden","WebsitePanel"][i]
 const byLabel=JSON.parse(readFileSync(join(process.argv[2],source+".labels.json"),"utf8"))
 for(const row of input.declared){
   const [first,...others]=byLabel[row.label]
   if(row.manifest!==first)throw Error(source+" declaration mismatch")
   if(others.length)row.others=others
 }
 if(source==="websitepanel-trunk"){
   const byName=new Map(readFileSync(join(process.argv[2],"procedures.tsv"),"utf8").trim().split("\n").slice(1).map(s=>s.split("\t")))
   for(const row of input.doors.filter(d=>d.kind==="procedure")){
     row.caller=byName.get(row.name)??null
     byName.delete(row.name)
   }
   if(byName.size||input.doors.filter(d=>d.caller).length!==199)throw Error("procedure links do not match this scan")
 }
 return input
})
for(const [client,page,destination] of [["scene.js","index.template","Start.html"],["sky.js","sky.template","Sky.html"]]){
const js=buildSync({entryPoints:[join(__dirname,client)],bundle:true,platform:"browser",minify:true,write:false,
  define:{DATA:JSON.stringify(records),OFFERS:JSON.stringify(TODAY.role.offers),BASE:JSON.stringify(TODAY.kind.document)}
}).outputFiles[0].text.replace(/<\/script/gi,"<\\/script")
const digest=createHash("sha256").update(js).digest("base64")
const output=readFileSync(join(__dirname,page),"utf8").replace("DIGEST",digest).replace("OFFERS",TODAY.role.offers)
 .replace("BASE",TODAY.kind.document).replace("CLIENT",()=>js)
mkdirSync("dist/Scale",{recursive:true})
writeFileSync(join("dist/Scale",destination),output)
console.log(Buffer.byteLength(output))
}
