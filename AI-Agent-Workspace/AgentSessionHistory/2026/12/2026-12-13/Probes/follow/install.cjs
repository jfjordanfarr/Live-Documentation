// Try selecting an individual call using the window study's layout, file map and chamber.
const fs=require("node:fs"),{join}=require("node:path")
const {execFileSync}=require("node:child_process")
module.exports=cwd=>{
  require("../windows/install.cjs")(cwd)
  execFileSync("patch",["-p1","--fuzz=0","-i",join(__dirname,"follow.patch")],{cwd,stdio:"inherit"})
  const client=join(cwd,"packages/explorer/src/client")
  fs.copyFileSync(join(__dirname,"thread.ts"),join(client,"views/thread.ts"))
  fs.appendFileSync(join(client,"styles/journey.css"),"\n"+fs.readFileSync(join(__dirname,"follow.css"),"utf8"))
}
