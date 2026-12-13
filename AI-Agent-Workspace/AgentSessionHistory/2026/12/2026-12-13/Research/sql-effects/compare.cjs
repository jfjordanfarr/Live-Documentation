// Hold file names, length and schema still. Do two opposite operations survive the public scan differently?
const fs=require("node:fs")
const {join}=require("node:path")
const {tmpdir}=require("node:os")
const {execFileSync}=require("node:child_process")
const {createHash}=require("node:crypto")
const verbs=["SELECT * FROM dbo.Payment","INSERT INTO dbo.Payment VALUES (1)"]
const size=Math.max(...verbs.map(s=>s.length))
function run(statement){
  const dir=fs.mkdtempSync(join(tmpdir(),"payment-"))
  try{
    fs.writeFileSync(join(dir,"table.sql"),"CREATE TABLE dbo.Payment (Id int);\n")
    fs.writeFileSync(join(dir,"procedure.sql"),"CREATE PROCEDURE dbo.Example AS\n"+statement.padEnd(size)+";\n")
    const cli=(name,...args)=>execFileSync("npm",["run","-s","live-documentation:"+name,"--",...args],{encoding:"utf8"})
    const file=join(dir,".live-documentation","scan.fpk")
    console.log(statement)
    cli("generate","--workspace",dir)
    const scan=fs.readFileSync(file)
    const md=cli("export-markdown","--from-stored-form",file,"--file","procedure.sql")
    if(!md.includes("dbo.Payment")||!md.includes("dbo.Example"))throw Error(md)
    console.log(scan.length,"bytes",createHash("sha256").update(scan).digest("hex"))
    return {scan,md}
  }finally{ fs.rmSync(dir,{recursive:true}) }
}
const [read,write]=verbs.map(run)
console.log("Identical exported Markdown",read.md===write.md)
console.log("Identical stored forms",read.scan.equals(write.scan))
console.log(read.md)
if(read.md!==write.md)console.log(write.md)
