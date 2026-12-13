// Reduce the two losses to independent C# receivers. Contrast the same spelling
// and an inherited member whose type comes from a different file or namespace.
const fs=require("node:fs"),{resolve,join}=require("node:path")
const {execFileSync}=require("node:child_process")
const out=resolve(process.argv[2]),folder=join(out,"sample")
fs.mkdirSync(folder,{recursive:true})
const files={
 "Config.cs":"namespace Features { public class Config { public static bool Active => true; } }",
 "Other.cs":"namespace Options { public class Config { public bool Active => false; } }",
 "Base.cs":"using Features; public class Base { protected Config Config { get; } }",
 "OtherBase.cs":"using Options; public class OtherBase { protected Config Config { get; } }",
 "Reader.cs":"using Features; public class Reader : Base { public bool Run() => Config.Active; }",
 "OtherReader.cs":"using Features; public class OtherReader : OtherBase { public bool Run() => Config.Active; }",
 "Outer.cs":"using Features; namespace Test; using Defaults = Config; public class Outer { public bool Run() => Defaults.Active; }",
 "Same.cs":"namespace App { using Features; using Defaults = Config; public class Same { public bool Run() => Defaults.Active; } }"
}
for(const [name,text] of Object.entries(files))fs.writeFileSync(join(folder,name),text+"\n")
const tag="        var from = Rel(tree.FilePath);"
const base=fs.readFileSync("scripts/oracle/csharp-compiler.cs","utf8")
if(base.split(tag).length!==2)throw Error("oracle changed")
const report=`
        foreach(var member in tree.GetRoot().DescendantNodes().OfType<MemberAccessExpressionSyntax>()){
            if(member.Name.Identifier.ValueText!="Active") continue;
            var receiver=model.GetSymbolInfo(member.Expression);
            var selected=model.GetSymbolInfo(member);
            var property=selected.Symbol as IPropertySymbol;
            Console.WriteLine(string.Join("\\t",from,member.Expression.ToString(),
                receiver.Symbol?.Kind.ToString() ?? receiver.CandidateReason.ToString(),
                property?.ToString() ?? "unbound", property?.IsStatic.ToString() ?? "–"));
        }
`
const script=join(out,"control.cs")
fs.writeFileSync(script,base.replace(tag,tag+report))
const lines=execFileSync("dotnet",["run",script,"--",folder],{input:'{"references":{}}',encoding:"utf8"}).split("\n").filter(s=>s.includes(".cs\t"))
if(lines.length!==4)throw Error("missing case")
console.log(["file\treceiver\tkind\tmember\tstatic",...lines.sort()].join("\n"))
