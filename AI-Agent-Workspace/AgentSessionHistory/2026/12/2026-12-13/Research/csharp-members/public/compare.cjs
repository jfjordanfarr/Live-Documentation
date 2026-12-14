// Compare the same public projects across the C# change without running any project.
// The old and new paths both point at the run directories, each with a scan per name.
const {readStoredFormGraph}=require(process.cwd()+'/scripts/live-documentation/storedFormCli.ts')
const {join}=require('node:path'),fs=require("node:fs"),assert=require("node:assert/strict")
const [, ,before,after,output,...names]=process.argv
const rows=[["project","files","lost pairs","new pairs","before method to property","after method to property"]]
async function snapshot(root,name){
 const {graph:{files}}=await readStoredFormGraph(join(root,name,"scan.fpk"))
 const pairs=new Set(),members=new Map()
 for(const [path,f] of Object.entries(files)){
   for(const target of f.outbound)pairs.add(path+"\t"+target)
   if(!path.endsWith(".cs"))continue
   for(const e of f.edges){
     if(e.kind!=="import"||!e.from||!e.to?.endsWith(".cs"))continue
     const a=f.symbols.find(s=>s.slug===e.from),b=files[e.to]?.symbols.find(s=>s.slug===e.toSymbol)
     if(a?.kind==="method"&&b?.kind==="property"){
       const id=[path,e.from,e.to,e.toSymbol].join("\t")
       members.set(id,[path,a.sourceLine,a.name,e.to,b.sourceLine,b.name])
     }
   }
 }
 return {files:Object.keys(files).sort(),pairs,members}
}
module.exports={snapshot}
if(require.main===module)(async()=>{
 for(const name of names){
   const a=await snapshot(before,name)
   const b=await snapshot(after,name)
   assert.deepEqual(a.files,b.files)
   const lost=a.pairs.difference(b.pairs),added=b.pairs.difference(a.pairs)
   const row=[name,a.files.length,lost.size,added.size,a.members.size,b.members.size]
   rows.push(row)
   console.log(row.join("\t"))
   if(lost.size+added.size>0){
     fs.writeFileSync(join(output,name+".changes.tsv"),[["change","from","to"],...[...lost].map(p=>["lost",p]),...[...added].map(p=>["new",p])].map(row=>row.join("\t")).join("\n")+"\n")
   }
   fs.writeFileSync(join(output,"comparison.tsv"),rows.map(row=>row.join("\t")).join("\n")+"\n")
 }
})()
