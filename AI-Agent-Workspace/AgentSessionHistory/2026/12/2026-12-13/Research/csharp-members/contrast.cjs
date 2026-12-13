// Hold the receiver, property, route names, and folder constant. Change only the body enclosing the read.
const {copyFixture}=require(require("node:path").resolve("scripts/oracle/fixture.ts"))
const {readFileSync,writeFileSync,rmSync}=require("node:fs")
const {join,resolve}=require("node:path")
const {execFileSync}=require("node:child_process")
const assert=require("node:assert/strict")
const dir=resolve(process.argv[2])
const root=copyFixture("tests/integration/programs/csharp/estate","member-")
const file=join(root,"Portal/Controllers/PaymentsController.cs")
try{
  const source=readFileSync(file,"utf8")
  const a=source.indexOf("            if (!Globals.PaymentsEnabled)")
  const b=source.indexOf("            PaymentResultModel",a)
  const c=source.indexOf("            PaymentResultModel",b+1)
  assert(a>=0&&a<b&&b<c)
  // Swap the block with four blank lines. Length, line count and declaration positions are identical.
  const blank="\n".repeat(source.slice(a,b).split("\n").length-1)
  const first=source.slice(0,c)+blank+source.slice(c)
  const other=source.slice(0,a)+blank+source.slice(b,c)+source.slice(a,b)+source.slice(c)
  assert.equal(first.length,other.length)
  for(const [name,code] of [["post",first],["get",other]]){
    writeFileSync(file,code)
    execFileSync("npm",["run","-s","live-documentation:generate","--","--workspace",root,"--stored-form",join(dir,name+".fpk"),"--no-cache"],{stdio:"inherit"})
    execFileSync(process.execPath,[join(__dirname,"measure.cjs"),dir,name+"="+root],{stdio:"inherit"})
  }
  for(const ext of ["fpk","json"])console.log(ext,"identical",readFileSync(join(dir,"get."+ext)).equals(readFileSync(join(dir,"post."+ext))))
  // Keep one genuine read amid similar-looking uses. These controls have no product scan.
  writeFileSync(file, `class Control {
    public bool Enabled() => Switch.Enabled;
    public void Disable() { Switch.Enabled = false; }
    public string Name() => nameof(Switch.Enabled);
    public bool Missing() => Unresolved.Enabled;
    public bool Nested() { bool Read() => Switch.Enabled; return Read(); }
    public bool Shadow(Other Switch) => Switch.Enabled;
  }
  class Other { public bool Enabled { get; set; } }`)
  writeFileSync(join(root,"Portal/App_Code/Globals.cs"), "class Switch { public static bool Enabled { get; set; } }")
  execFileSync(process.execPath,[join(__dirname,"measure.cjs"),dir,"control="+root],{stdio:"inherit"})
  const seen=JSON.parse(readFileSync(join(dir,"control.json"))).filter(r=>r.from==="Portal/Controllers/PaymentsController.cs")
  assert.deepEqual(seen.map(r=>[r.caller,r.type,r.property]),[["Enabled","Switch","Enabled"]])
  console.log("Controls passed")
}finally{rmSync(root,{recursive:true})}
