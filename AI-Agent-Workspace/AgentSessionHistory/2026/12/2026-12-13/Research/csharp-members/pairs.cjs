// Compare the actual declaration at each end of a method-to-property wire with Roslyn's independently bound source locations.
// Keep labels as written in the scan for the detail table, which distinguishes overloads from missing declarations.
const {readStoredFormGraph}=require(require("node:path").resolve("scripts/live-documentation/storedFormCli.ts"))
const {readFileSync,writeFileSync}=require("node:fs")
const {join}=require("node:path")
const assert=require("node:assert/strict")
const [out]=process.argv.slice(2)
const key=(from,line,to,at)=>[from,line,to,at].join("\t")
const counts=[["scan","oracle distinct pairs","mapped pairs","reader distinct pairs","in both","oracle only","reader only","lost file pairs","new file pairs","public caller pairs","protected caller pairs","internal caller pairs","private caller pairs","occurrences","occurrences with exact pair"]]
const details=[["scan","result","from","line","to","at","caller","property","one use line","access"]]
async function compare(name) {
  const pack=name==="post"||name==="get"?name+".fpk":join(name,"scan.fpk")
  const current=await readStoredFormGraph(join(out,"after",pack))
  const before=await readStoredFormGraph(join(out,"before",pack))
  const files=current.graph.files
  const seen=new Map()
  const oracle=new Map()
  const missing=new Set()
  let lost=0,added=0
  const reads=JSON.parse(readFileSync(join(out,"access",name+".json")))
  const reference=JSON.parse(readFileSync(join(out,"after",name+".json")))
  assert.deepEqual(reads.map(({access,...row})=>row),reference)
  assert.deepEqual(Object.keys(files).sort(),Object.keys(before.graph.files).sort())
  for(const {from,line,caller,to,at,property,use,access} of reads) {
    const k=key(from,line,to,at)
    const previous=oracle.get(k)
    if(previous)assert(previous.caller===caller && previous.property===property && previous.access===access,"two declarations on one line: "+k)
    oracle.set(k,{caller,property,use,access})
    const declared=(file,kind,name,line)=>files[file]?.symbols.some(s=>s.kind===kind&&s.sourceLine===line&&(s.name===name||s.name.startsWith(name+" (")))
    if(!declared(from,"method",caller,line)||!declared(to,"property",property,at))missing.add(k)
  }
  for(const [from,file] of Object.entries(files)) {
    const old=before.graph.files[from]
    assert(old,"unmatched file "+from)
    lost+=old.outbound.filter(n=>!file.outbound.includes(n)).length
    added+=file.outbound.filter(n=>!old.outbound.includes(n)).length
    for(const e of file.edges) {
      if(!from.endsWith(".cs")||e.kind!=="import"||!e.from||!e.to?.endsWith(".cs"))continue
      const source=file.symbols.find(s=>s.slug===e.from)
      const target=files[e.to]?.symbols.find(s=>s.slug===e.toSymbol)
      assert.equal(source?.kind,"method")
      assert.equal(target?.kind,"property")
      const k=key(from,source.sourceLine,e.to,target.sourceLine)
      assert(!seen.has(k),"cannot separate readers on the same line: "+k)
      seen.set(k,{caller:source.name,property:target.name})
    }
  }
  const common=[...oracle.keys()].filter(k=>seen.has(k))
  for(const k of [...new Set([...oracle.keys(),...seen.keys()])].sort()){
    const ref=oracle.get(k),actual=seen.get(k)
    if(ref&&actual) for(const field of ["caller","property"]) assert(actual[field]===ref[field]||actual[field].startsWith(ref[field]+" ("),k)
    const {caller,property}=actual||ref
    details.push([name,!ref?"reader only":!actual?(missing.has(k)?"missing declaration":"missed"):"both",...k.split("\t"),caller,property,ref?.use??"",ref?.access??""])
  }
  const visibility=["Public","Protected","Internal","Private"].map(level=>[...oracle.values()].filter(row=>row.access===level).length)
  const occurrences=reads.filter(({from,line,to,at})=>seen.has(key(from,line,to,at))).length
  counts.push([name,oracle.size,oracle.size-missing.size,seen.size,common.length,oracle.size-common.length,seen.size-common.length,lost,added,...visibility,reads.length,occurrences])
}
async function main(){
  for(const name of ["post","get","eshop-modernizing","subtext"])await compare(name)
  for(const [name,table] of [["pairs",counts],["detail",details]])writeFileSync(join(out,"after",name+".tsv"),table.map(row=>row.join("\t")).join("\n")+"\n")
}
main().catch(err=>{console.error(err);process.exitCode=1})
