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
 return input
})
const js=buildSync({entryPoints:[join(__dirname,"scene.js")],bundle:true,platform:"browser",minify:true,write:false,
  define:{DATA:JSON.stringify(records),OFFERS:JSON.stringify(TODAY.role.offers),BASE:JSON.stringify(TODAY.kind.document)}
}).outputFiles[0].text.replace(/<\/script/gi,"<\\/script")
const digest=createHash("sha256").update(js).digest("base64")
const output=readFileSync(join(__dirname,"index.template"),"utf8").replace("DIGEST",digest).replace("OFFERS",TODAY.role.offers)
 .replace("BASE",TODAY.kind.document).replace("CLIENT",()=>js)
mkdirSync("dist/Scale",{recursive:true})
writeFileSync("dist/Scale/Start.html",output)
console.log(Buffer.byteLength(output))
