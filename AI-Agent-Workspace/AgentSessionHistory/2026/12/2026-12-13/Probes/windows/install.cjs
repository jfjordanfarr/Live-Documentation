// Install the window and skin study in the same isolated source tree used by Frost.
const {execFileSync}=require("node:child_process")
const fs=require("node:fs"),{join}=require("node:path")
module.exports=cwd=>{
  require("../frost/install.cjs")(cwd)
  execFileSync("patch",["-p1","--fuzz=0","-i",join(__dirname,"windows.patch")],{cwd,stdio:"inherit"})
  const client=join(cwd,"packages/explorer/src/client")
  for(const file of fs.readdirSync(__dirname)) if(file.endsWith(".ts"))fs.copyFileSync(join(__dirname,file),join(client,"views",file))
  fs.appendFileSync(join(client,"styles/journey.css"),"\n"+fs.readFileSync(join(__dirname,"windows.css"),"utf8"))
}
