// Join the independently checked manifest labels to the exact three earlier scans.
// The output includes all the evidence used by this comparison and opens from disk.
const fs=require("node:fs"),path=require("node:path"),{createHash}=require("node:crypto")
const {buildSync}=require("esbuild"),assert=require("node:assert/strict")
const {TODAY}=require(path.resolve("packages/explorer/src/client/palette.ts"))
const read=(name,base=__dirname)=>fs.readFileSync(path.resolve(base,name),"utf8")
const table=(name,base)=>read(name,base).trimEnd().split(/\r?\n/).slice(1).map(line=>line.split("\t"))
const data=process.argv[2],out=process.argv[3]||"dist/Scale"
const classes=table(process.argv[4]||"../evidence/categories.tsv")
const palette={offers:TODAY.role.offers,assembly:TODAY.kind.document,package:TODAY.kind.oneGreyRim}
const records=Object.entries({"dnn-platform":"DNN","bitwarden-whole":"Bitwarden","websitepanel-trunk":"WebsitePanel"}).map(([source,name])=>{
  const {hash,doors,declared}=JSON.parse(read(source+".json",data))
  const [,scan,,total,names]=table("../counts.tsv").find(row=>row[0]===source)
  assert.equal(hash,scan)
  assert.equal(doors.length,Number(total))
  assert.equal(new Set(doors.map(e=>JSON.stringify([e.kind,e.name]))).size,doors.length)
  const files=JSON.parse(read(source+".labels.json",data))
  const lookup=new Map(classes.filter(([board])=>board===source).map(([,label,category,n])=>[label,[category,+n]]))
  // The pinned DNN graph originally counted an exclusion as an assembly.
  // Rebuilding with the repaired reader yields the same comparison.
  const withheld=source==="dnn-platform"?1:0
  const labels=[]
  for(const {label,manifest} of declared){
    const [category,n]=lookup.get(label)
    assert.equal(files[label].length,n)
    assert.equal(files[label][0],manifest)
    assert.equal(new Set(files[label]).size,n)
    assert.ok(["assembly","nuget","cargo","npm","withheld"].includes(category))
    const item={name:label,kind:category,paths:files[label]}
    if(category!=="withheld")labels.push(item)
  }
  assert.equal(labels.length,Number(names)-withheld)
  assert.equal(new Set(labels.map(item=>item.name)).size,labels.length)
  return {name,source,doors,labels,withheld}
})
const js=buildSync({entryPoints:[path.join(__dirname,"orbit.js")],bundle:true,platform:"browser",minify:true,write:false,
  define:{DATA:JSON.stringify(records),COLORS:JSON.stringify(palette)}
}).outputFiles[0].text.replace(/<\/script/gi,"<\\/script")
const digest=createHash("sha256").update(js).digest("base64")
let page=read("orbit.template").replace("DIGEST",digest)
for(const [key,value] of Object.entries(palette))page=page.replaceAll(key.toUpperCase()+"_COLOR",value)
fs.mkdirSync(out,{recursive:true})
fs.writeFileSync(path.join(out,"Orbit.html"),page.replace("CLIENT",()=>js))
