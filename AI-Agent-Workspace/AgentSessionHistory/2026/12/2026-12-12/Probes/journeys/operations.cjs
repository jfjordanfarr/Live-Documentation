// Compare WCF operation declarations to the evidence available to the actual C# adapter.
const fs=require('node:fs')
const path=require('node:path')
const {isDeepStrictEqual}=require('node:util')
const base=path.resolve('packages/engine/src')
require(path.join(base,'tooling/nodeHost')).registerNodeDiskFallback()
require(path.join(base,'tooling/nodeGrammars')).registerNodeGrammars()
const {csharpAdapter}=require(path.join(base,'live-docs/adapters/csharp'))
const root=path.resolve(process.argv[2],'framework/wcf')
const samples=path.join(root,'Basic/Contract/Service')
const total={files:0,contracts:0,mixedFiles:0,markedFiles:0,operations:0,marked:0}
for(const f of fs.readdirSync(root,{recursive:true})){
  if(!f.toLowerCase().endsWith('/cs/service/service.cs'))continue
  total.files++
  const raw=fs.readFileSync(path.join(root,f),'utf8')
  const operations=raw.match(/^\s*\[OperationContract\b[^\]]*\]/gm)||[]
  const marked=operations.filter(op=>/\bIsOneWay\s*=\s*true\b/.test(op))
  total.contracts+=Number(operations.length>0)
  total.operations+=operations.length
  total.marked+=marked.length
  total.markedFiles+=Number(marked.length>0)
  total.mixedFiles+=Number(marked.length>0&&operations.length!==marked.length)
}
console.log(total)
const dir=fs.mkdtempSync(path.resolve('AI-Agent-Workspace/tmp/operation-check-'))
async function analyze(name,source){
 const workspaceRoot=path.join(dir,name)
 fs.mkdirSync(workspaceRoot)
 const absolutePath=path.join(workspaceRoot,'service.cs')
 fs.writeFileSync(absolutePath,source)
 return csharpAdapter.analyze({workspaceRoot,absolutePath,fileIndex:new Set(['service.cs'])})
}
async function check(){
 try{
  for(const name of ['Oneway','Session','Duplex']){
   const raw=fs.readFileSync(path.join(samples,name,'CS/service/service.cs'),'utf8')
   const control=raw.replace(/\(IsOneWay\s*=\s*true\)/g,s=>' '.repeat(s.length))
   if(raw===control) throw Error(name)
   const a=await analyze(name,raw)
   const b=await analyze(name+'Control',control)
   console.log(name,a.symbols.length,'symbols. Identical analysis after removing one-way declarations?',isDeepStrictEqual(a,b))
  }
 }finally{fs.rmSync(dir,{recursive:true})}
}
check().catch(e=>{console.error(e);process.exitCode=1})
