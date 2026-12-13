// Keep the test repository and generator source fixed. Vary only the revision recorded in the generator's metadata.
const {resolve,join}=require("node:path")
const fs=require("node:fs")
const {tmpdir}=require("node:os")
const {createHash}=require("node:crypto")
const {execFileSync}=require("node:child_process")
const {buildRepository}=require(resolve("tests/integration/live-docs/scripted-repository.ts"))
const {withNodeHistoryPack}=require(resolve("packages/engine/src/live-docs/history/nodeSource.ts"))
const id=resolve("packages/generator/src/history/generatorIdentity.ts")
const original=require(id)
const revision=rev=>execFileSync("git",["rev-parse",rev],{encoding:"utf8"}).trim()
const [a,b]=["cce49fd98","6f92e5ff7"].map(revision)
let commit=a
require.cache[require.resolve(id)].exports={...original,generatorIdentity:async()=>({...await original.generatorIdentity(),commit})}
const {computeHistory}=require(resolve("packages/generator/src/history/computeHistory.ts"))
const run=async()=>{
 const workspace=fs.mkdtempSync(join(tmpdir(),"history-revision-"))
 try{
  buildRepository(workspace)
  const path=join(workspace,".mdmd/history")
  console.log("revision\tdamage\tbytes\trecorded revision\tsha256")
  for(const [revision,damage] of [[a,false],[a,false],[a,true],[b,true],[b,true],[a,true]]){
   commit=revision
   if(damage){
     const record=join(path,"history-resume.json")
     const data=JSON.parse(fs.readFileSync(record))
     data.texts[0]=createHash("sha256").update("a text no summary writes").digest("hex")
     fs.writeFileSync(record, JSON.stringify(data))
   }
   const messages=[]
   await computeHistory({workspace,sampling:{rule:"every-commit"},jobs:2,keepIndex:true,authors:true,progress:line=>messages.push(line)})
   if(damage && !messages.some(line=>line.includes("its record does not read")))throw new Error("damage missed")
   const pack=fs.readFileSync(join(path,"history.fpk"))
   const found=await withNodeHistoryPack(join(path,"history.fpk"),async reader=>reader.head.lens.generator.commit)
   if(found!==commit)throw new Error("expected generator commit "+commit+", got "+found)
   console.log([commit.slice(0,9),damage,pack.length,found.slice(0,9),createHash("sha256").update(pack).digest("hex")].join("\t"))
  }
 }finally{fs.rmSync(workspace,{recursive:true})}
}
run().catch(e=>{console.error(e);process.exitCode=1})
