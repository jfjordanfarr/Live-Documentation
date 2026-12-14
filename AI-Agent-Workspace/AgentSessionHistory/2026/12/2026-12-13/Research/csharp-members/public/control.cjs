// Reduce the two losses to independent C# receivers. Contrast the same spelling
// and an inherited member whose type comes from a different file or namespace.
const fs=require("node:fs"),{resolve,join}=require("node:path")
const {execFileSync}=require("node:child_process")
const out=resolve(process.argv[2]),folder=join(out,"sample")
fs.mkdirSync(folder,{recursive:true})
// The recorded controls live in the integration test. Read its string literals as data.
const ts=require("typescript")
const source=fs.readFileSync("tests/integration/live-docs/csharp-members.test.ts","utf8")
const file=ts.createSourceFile("controls.ts",source,ts.ScriptTarget.Latest,true)
const files={}
function visit(node){
 if(ts.isPropertyAssignment(node)&&ts.isStringLiteral(node.name)&&node.name.text.endsWith(".cs")&&ts.isStringLiteralLike(node.initializer)){
   const name=node.name.text
   if(Object.hasOwn(files,name))throw Error("repeated sample "+name)
   files[name]=node.initializer.text
 }
 ts.forEachChild(node,visit)
}
visit(file)
if(Object.keys(files).length!==20)throw Error("control inputs changed")
for(const [name,text] of Object.entries(files))fs.writeFileSync(join(folder,name),text+"\n")
const tag="        var from = Rel(tree.FilePath);"
const base=fs.readFileSync("scripts/oracle/csharp-compiler.cs","utf8")
if(base.split(tag).length!==2)throw Error("oracle changed")
const report=`
        foreach(var id in tree.GetRoot().DescendantNodes().OfType<IdentifierNameSyntax>()){
            if(!(id.Identifier.ValueText is "Config" or "Active" or "OrganizationPlan" or "PremiumPlan" or "Plan")) continue;
            var sym=model.GetSymbolInfo(id);
            Console.WriteLine(string.Join("\\t",from,id.GetLocation().GetLineSpan().StartLinePosition.Line+1,id.Identifier.ValueText,sym.Symbol?.Kind.ToString() ?? sym.CandidateReason.ToString(),sym.Symbol?.ToString() ?? "unbound",sym.Symbol?.IsStatic.ToString()??"–"));
        }
`
const script=join(out,"control.cs")
fs.writeFileSync(script,base.replace(tag,tag+report))
const lines=execFileSync("dotnet",["run",script,"--",folder],{input:'{"references":{}}',encoding:"utf8"}).split("\n").filter(s=>s.includes(".cs\t"))
if(lines.length!==46)throw Error("missing case")
console.log(["file\tline\tword\tkind or reason\tbound name\tstatic",...lines.sort()].join("\n"))
