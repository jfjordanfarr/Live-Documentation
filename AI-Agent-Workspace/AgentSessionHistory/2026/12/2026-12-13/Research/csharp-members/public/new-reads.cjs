// Check the method-to-property links that changed after the first public comparison.
// Compare the actual names and declaration lines at both ends against Roslyn.
const {snapshot}=require("./compare.cjs")
const {readFileSync,existsSync}=require("node:fs")
const {join}=require("node:path")
const [, ,older,newer,results,...names]=process.argv
const matches=(label,name)=>label===name||label.startsWith(name+" (")
async function changes(name){
  const old=(await snapshot(older,name)).members
  const current=(await snapshot(newer,name)).members
  const path=join(results,name+".json")
  const reads=existsSync(path)?JSON.parse(readFileSync(path,"utf8")):[]
  for(const [change,source,other] of [["added",current,old],["removed",old,current]]){
    for(const id of [...new Set(source.keys()).difference(other)].sort()){
      const link=source.get(id)
      const [from,line,method,to,at,property]=link
      const hits=reads.filter(r=>r.from===from&&r.line===line&&matches(method,r.caller)&&
        r.to===to&&r.at===at&&matches(property,r.property))
      console.log([name,change,...link,hits.map(r=>r.use).join(",")||"unconfirmed"].join("\t"))
    }
  }
}
async function main(){
  console.log("scan\tchange\tcaller file\tline\tmethod\ttarget file\tline\tproperty\tcompiler use lines")
  for(const name of names)await changes(name)
}
main().catch(err=>{console.error(err);process.exitCode=1})
