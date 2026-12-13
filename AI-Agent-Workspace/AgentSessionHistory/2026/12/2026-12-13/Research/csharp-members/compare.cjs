// Compare the compiler's observations with the names, endpoints and connections available to the Explorer.
const {readStoredFormGraph}=require(require("node:path").resolve("scripts/live-documentation/storedFormCli.ts"))
const {explorerGraphOf}=require(require("node:path").resolve("packages/explorer/src/shared/graph.ts"))
const {readFileSync,writeFileSync}=require("node:fs")
const {join}=require("node:path")
const assert=require("node:assert/strict")
const [out,runs]=process.argv.slice(2)
async function study(){
  const grouped=[["scan","method-property pairs","by caller name only","by calling file only","file-property pairs with multiple callers","methods in those groups"]]
  const totals=[["scan","occurrences","distinct method-property pairs","both names","edge to file","edge to type","edge to property","both ends"]]
  const rows=[["scan","from","line","method","use","to","at","class","property","both names","edge to file","edge to type","edge to property","both ends"]]
  for(const name of ["post","get","eshop-modernizing","subtext"]){
    const sample=name==="post"||name==="get"
    const {graph}=await readStoredFormGraph(sample?join(out,name+".fpk"):join(runs,name,"scan.fpk"))
    const {nodes,links}=explorerGraphOf(graph)
    const files=new Map(nodes.map(n=>[n.id,n.publicSymbols]))
    const pairs=new Map()
    for(const link of links){
      const pair=JSON.stringify([link.source,link.target])
      if(!pairs.has(pair))pairs.set(pair,[])
      pairs.get(pair).push(link)
    }
    const reads=JSON.parse(readFileSync(join(out,name+".json")))
    if(sample){
      const access=reads.filter(r=>r.from==="Portal/Controllers/PaymentsController.cs"&&r.property==="PaymentsEnabled")
      assert.deepEqual(access.map(r=>r.caller),[name==="post"?"Post":"Get"])
      assert.deepEqual(reads.filter(r=>r.property==="PaymentsEnabled"&&r.from!==access[0].from).map(r=>r.caller),["Page_Load"])
      assert.equal(reads.filter(r=>r.type==="GatewaySettings").length,4)
    }
    for(const {from,line,caller,use,to,at,type,property} of reads){
      const edges=pairs.get(JSON.stringify([from,to]))??[]
      const endpoints=!!files.get(from)?.includes(caller)&&!!files.get(to)?.includes(property)
      const checks=[endpoints,!!edges.length,edges.some(e=>e.targetSymbol===type),edges.some(e=>e.targetSymbol===property),
        edges.some(e=>e.sourceSymbol===caller&&e.targetSymbol===property)]
      rows.push([name,from,line,caller,use,to,at,type,property,...checks.map(Number)])
    }
    const part=rows.filter(row=>row[0]===name)
    const callers=new Map()
    const sameName=new Set()
    for(const [,from,line,method,,to,at,type,property] of part){
      const key=JSON.stringify([from,to,at,type,property])
      if(!callers.has(key))callers.set(key,new Set())
      callers.get(key).add(JSON.stringify([line,method]))
      sameName.add(JSON.stringify([key,method]))
    }
    const sizes=Array.from(callers.values(),set=>set.size)
    const distinct=sizes.reduce((a,b)=>a+b,0)
    const shared=sizes.filter(n=>n>1)
    grouped.push([name,distinct,sameName.size,callers.size,shared.length,shared.reduce((a,b)=>a+b,0)])
    totals.push([name,part.length,distinct,...[9,10,11,12,13].map(k=>part.reduce((sum,row)=>sum+row[k],0))])
  }
  for(const [name,table] of [["references",rows],["grouped",grouped],["counts",totals],["payment",rows.filter(r=>!["subtext","eshop-modernizing"].includes(r[0]))]]){
    writeFileSync(join(out,name+".tsv"),table.map(row=>row.join("\t")).join("\n")+"\n")
  }
  console.table(totals)
}
study().catch(err=>{console.error(err);process.exitCode=1})
