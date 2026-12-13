// Add a scale comparison to the frozen two-branch study, keeping all file and connection choices unchanged.
const fs=require("node:fs")
const {resolve,join}=require("node:path")
const {execFileSync}=require("node:child_process")
const prior="../../../2026-12-12/Probes/"
const {savedScan}=require(prior+"journeys/build.cjs")
const revision="3c1d3492ba3e1ffc805783f40f8866effc5f88d7"
async function build(){
  const dir=resolve(__dirname,prior,"path-choices")
  const outputFile=resolve(process.argv[2]||"dist/Quiet/Branches.html")
  const cwd=fs.mkdtempSync(resolve("AI-Agent-Workspace/tmp/fork-"))
  try{
    const archive=execFileSync("git",["archive",revision,"tsconfig.base.json",
      ...["engine","explorer","stored-form"].flatMap(k=>["src","package.json"].map(f=>"packages/"+k+"/"+f))],{maxBuffer:48*1024*1024})
    execFileSync("tar",["-xf","-"],{cwd,input:archive})
    execFileSync("patch",["-p1","-i",join(dir,"study.patch")],{cwd})
    const client=join(cwd,"packages/explorer/src/client")
    const source=join(client,"choices.ts")
    const script=fs.readFileSync(source,"utf8")
    fs.writeFileSync(source,script.replace("  branch.append(before, toggle);",
      "  branch.append(before, toggle);\n  if (fork.original) compare(branch, [fork.ordered[fork.index-1].nodeId, fork.original, fork.via, fork.ordered[fork.index+1].nodeId]);")+
      "\n"+fs.readFileSync(join(__dirname,"zoom.ts"),"utf8"))
    const css=join(client,"styles/search.css")
    fs.writeFileSync(css,fs.readFileSync(css,"utf8")
      .replace("opacity: .55; transition: opacity .2s ease","opacity:var(--peer, .55)")
      .replace("{opacity: .31}","{opacity:var(--other-wire, .31)}"))
    const {buildScannerHtml}=require(join(cwd,"packages/explorer/src/shared/scannerBuilder.ts"))
    await buildScannerHtml({outputFile,readOnly:true,embedScan:savedScan("dist/Branches/Together.html")})
    const code=require(join(dir,"opening.json")).Payments
    fs.writeFileSync(outputFile,fs.readFileSync(outputFile,"utf8").replace("</head>",()=>'<meta name="together"><meta name="opening" content="'+code+'"></head>'))
  } finally {fs.rmSync(cwd,{recursive:true})}
}
build().catch(e=>{console.error(e);process.exitCode=1})
