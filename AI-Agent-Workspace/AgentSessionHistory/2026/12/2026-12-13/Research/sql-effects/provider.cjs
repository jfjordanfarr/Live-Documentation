// Keep the query, available table, public signatures and source length fixed.
// A C# call using MySQL cannot run against this SQL Server table directly.
const fs=require("node:fs"),os=require("node:os"),{join}=require("node:path")
const {createHash}=require("node:crypto"),{execFileSync}=require("node:child_process")
const {readStoredFormGraph}=require(process.cwd()+"/scripts/live-documentation/storedFormCli.ts")
const {deriveBoardGraph}=require(process.cwd()+"/packages/engine/src/live-docs/boardGraph.ts")
const width="MySql".length
async function scan(driver,table="Domains"){
 const folder=fs.mkdtempSync(join(os.tmpdir(),"provider-contrast-"))
 try{
  fs.mkdirSync(join(folder,"db"))
  fs.writeFileSync(join(folder,"db/table.sql"),"CREATE TABLE [dbo].[Domains] ([Id] int IDENTITY(1,1), [name] nvarchar(80));\nGO\n")
  fs.writeFileSync(join(folder,"Lookup.cs"),`using System.Data.SqlClient;
using MySql.Data.MySqlClient;
public class Lookup
{
    public object Read(string address)
    {
        using var connection = new ${(driver+"Connection").padEnd(width+10)}(address);
        connection.Open();
        using var command = new ${(driver+"Command").padEnd(width+7)}("SELECT name FROM ${table}", connection);
        return command.ExecuteScalar();
    }
}
`)
  const file=join(folder,".live-documentation","scan.fpk")
  execFileSync("npm",["run","-s","live-documentation:generate","--","--workspace",folder,"--no-cache"],{encoding:"utf8"})
  const {graph}=await readStoredFormGraph(file)
  const {wires,issues}=deriveBoardGraph({title:"Control",layer:1,authored:"",things:[".","db"].map(from=>({name:from,from,serves:[],holds:[]})),layout:[],connections:[],legend:[]},graph,"board.md")
  if(issues.length||Object.keys(graph.files).length!==2)throw Error(JSON.stringify(issues))
  const buf=fs.readFileSync(file)
  console.log([driver,table,fs.statSync(join(folder,"Lookup.cs")).size,buf.length,createHash("sha256").update(buf).digest("hex"),wires.map(w=>w.door?.name??"(file)").join(",")||"(none)"].join("\t"))
  return buf
 }finally{fs.rmSync(folder,{recursive:true})}
}
;(async()=>{
 console.log("C# provider\ttable\tC# bytes\tpack bytes\tSHA-256\tboard links")
 const mssql=await scan("Sql")
 const mysql=await scan("MySql")
 const other=await scan("Sql","Members")
 if(other.equals(mssql))throw Error("Table control lost")
 console.error("Identical stored forms across providers",mssql.equals(mysql))
})()
