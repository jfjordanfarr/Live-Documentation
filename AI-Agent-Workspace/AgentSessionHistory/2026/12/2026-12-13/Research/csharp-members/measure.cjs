// Insert the observation in the existing Roslyn walk in a disposable directory. Only the measuring tool runs.
const {readFileSync,writeFileSync,mkdirSync}=require("node:fs")
const {resolve,join}=require("node:path")
const {execFileSync}=require("node:child_process")
const assert=require("node:assert/strict")
const [out,...pairs]=process.argv.slice(2)
const input=readFileSync("scripts/oracle/csharp-compiler.cs","utf8")
const body=readFileSync(join(__dirname,"reads.cs.in"),"utf8")
const tag="        var from = Rel(tree.FilePath);"
assert.equal(input.split(tag).length,2)
mkdirSync(out,{recursive:true})
const path=resolve(out,"read.cs")
writeFileSync(path,input.replace(tag,tag+"\n"+body))
for(const arg of pairs){
  const [name,folder]=arg.split("=")
  const reply=execFileSync("dotnet",["run",path,"--",resolve(folder)],{input:'{"references":{}}',maxBuffer:256*1024*1024,encoding:"utf8"})
  const lines=reply.trim().split("\n").filter(line=>line.startsWith("{"))
  const summary=JSON.parse(lines.pop())
  const reads=lines.map(line=>JSON.parse(line))
  console.log(name,summary.tool,summary.files,reads.length,"reads")
  writeFileSync(join(out,name+".json"),JSON.stringify(reads,null,2))
}
