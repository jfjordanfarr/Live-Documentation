// Reuse the original checked source and scan. Apply the same menu to any of the journey comparisons.
const {join}=require('node:path')
const fs=require('node:fs')
const {execFileSync}=require('node:child_process')
const {build}=require('../../../2026-12-12/Probes/journeys/build.cjs')
build(cwd=>{
  // The early cameras centred on a door and the later one on a room. Remove the
  // obsolete preview flight from either before installing their common replacement.
  const file=join(cwd,'packages/explorer/src/client/views/semantic-travel.ts')
  const source=fs.readFileSync(file,'utf8')
    .replace(', preview=false)',')')
    .replace(/    if \(preview\) \{[^]*?\n    \}\n/,'')
    .replace(/  function preview\(file:string\|null\) \{[^]*?\n  \}/,'  // Menu preview')
  fs.writeFileSync(file,source)
  for(const name of ['menu',...(process.argv[3]==='glass'?['window']:[])])
    execFileSync('patch',['-p1','--fuzz=0','-i',join(__dirname,name+'.patch')],{cwd,stdio:'inherit'})
}).catch(error=>{console.error(error);process.exitCode=1})
