// Inspect C# names on both sides of changed file pairs. The text of each
// project is read by the compiler oracle. No scanned program is built or run.
const {join}=require("node:path"),fs=require("node:fs")
const {execFileSync}=require("node:child_process")
const [dir,root]=process.argv.slice(2)
const run=join(dir,"binding.cs")
const read=p=>fs.readFileSync(p,'utf8')
const tag='        var from = Rel(tree.FilePath);'
const oracle=read("scripts/oracle/csharp-compiler.cs")
if(oracle.split(tag).length!==2)throw Error("compiler walk changed")
for(const file of fs.readdirSync(dir).filter(p=>p.endsWith(".changes.tsv"))){
 const name=file.split(".")[0]
 const tests=read(join(dir,file)).trim().split("\n").slice(1).map(r=>r.split("\t"))
 const paths=[...new Set(tests.map(row=>row[1]))]
 const labels=[...new Set(tests.map(row=>row[2].split("/").pop().slice(0,-3)))]
 const quote=s=>JSON.stringify(s)
 const snippet=`
        if (from is ${paths.map(quote).join(" or ")}) {
          foreach (var id in tree.GetRoot().DescendantNodes().OfType<IdentifierNameSyntax>()){
            if(!(id.Identifier.ValueText is ${labels.map(quote).join(" or ")}))continue;
            var infoHere = model.GetSymbolInfo(id);
            var chosen = infoHere.Symbol;
            var sources = (chosen==null ? infoHere.CandidateSymbols.AsEnumerable() : new[]{chosen})
               .SelectMany(s=>s.DeclaringSyntaxReferences).Select(d=>Rel(d.SyntaxTree.FilePath)).Distinct().ToArray();
            Console.WriteLine(JsonSerializer.Serialize(new {from, line=id.GetLocation().GetLineSpan().StartLinePosition.Line+1,
              word=id.Identifier.ValueText,kind=chosen?.Kind.ToString(),name=chosen?.ToString(),reason=infoHere.CandidateReason.ToString(),sources}));
          }
        }
`
 fs.writeFileSync(run,oracle.replace(tag,tag+snippet))
 const output=execFileSync('dotnet',['run',run,'--',join(root,name)],{input:'{"references":{}}',encoding:'utf8',maxBuffer:512*1024*1024})
 const lines=output.trim().split("\n").filter(l=>l.startsWith("{"))
 const summary=JSON.parse(lines.pop()),reads=lines.map(l=>JSON.parse(l))
 fs.writeFileSync(join(dir,name+".bindings.json"),JSON.stringify(reads))
 console.log(name,summary.tool,summary.files,reads.length)
 for(const [status,from,to] of tests){
   const r=reads.filter(e=>e.from===from&&to.endsWith("/"+e.word+".cs"))
   console.log(status,from.split("/").pop(),r.length,r.filter(e=>e.kind&&e.sources.includes(to)).length,[...new Set(r.map(e=>e.kind??e.reason))].join(","))
 }
}
