// Rebuild the comparisons in a temporary checkout. Keep the original snapshots intact.
const fs = require('node:fs')
const { join, resolve } = require('node:path')
const { execFileSync } = require('node:child_process')
const assert = require('node:assert/strict')
const { question } = require('./entry.cjs')
const { step, reading, route } = require('./views.json')
const answer = JSON.parse(fs.readFileSync(join(__dirname,'reader.jsonl'),'utf8').split('\n')[15]).address
const input = resolve('dist/Branches')
const out = resolve(process.argv[2] || 'dist/Panels')
const bench = process.argv[3]
assert.notEqual(input, out)
const revision = 'ddf7a32aeed3c536c9cd633e9fb32c5f12b3e455'
const current = question.replace('Repository', 'Original')
const drawer = step.replace('Estate', 'Drawer')
const one = step.replace('Estate','OnlyDrawer')
const cases = [
  ['Which two tests refer to the error handler?',[[current,'Sidebar'],[question,'File types above the map'],[answer,'What the reader sent back']]],
  ['Where does the Hub send a payment?',[[drawer,'Both side panels'],[one,'Side drawer'],[step,'On the file'],[reading,'Full reader']]],
  ['Which wire leaves Production?',[[route,'Open at the listener and pick Staging']]]
]
const index = `<!doctype html>
<html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>Live Documentation · Side panels</title>
<style>
:root{color-scheme:light dark;font:16px/1.45 system-ui}
body{max-width:36rem;margin:6vh auto;padding:0 1rem}
h2{margin:2.1em 0 .5em;font-weight:600;font-size:1.1rem}
a{display:block;padding:.7em 0;border-top:1px solid color-mix(in srgb,currentColor 20%,transparent);color:inherit;text-decoration:none}
a:after{content:"↗" / "";float:right}
a:hover,a:focus-visible{background:color-mix(in srgb,currentColor 8%,transparent);text-decoration:underline}
</style>
<main>${cases.map(([heading, links]) => {
  const items = links.map(([url,label]) => {
    assert.match(url,/^(Original|Repository|Drawer|OnlyDrawer|Estate)\.html\?s=[a-zA-Z0-9%$+-]+$/)
    return '<a href="' + url + '">' + label + '</a>'
  })
  return '<section><h2>' + heading + '</h2>\n' + items.join('\n') + '</section>'
}).join('\n')}</main></html>
`
async function build(){
  fs.mkdirSync('AI-Agent-Workspace/tmp',{recursive:true})
  const temp = fs.mkdtempSync(resolve('AI-Agent-Workspace/tmp/panels-'))
  try {
    const archive = execFileSync('git',['archive',revision,'tsconfig.base.json','packages/engine/grammars',
      ...['engine','explorer','stored-form','generator'].flatMap(pkg => ['src','package.json'].map(file=>join('packages',pkg,file)))],
      {maxBuffer: 48*1024*1024})
    execFileSync('tar',['-xf','-'],{input:archive,cwd:temp})
    const apply = file => execFileSync('patch',['-p1','-i',join(__dirname,file)],{cwd:temp})
    apply('left.patch')
    const { buildScannerHtml } = require(join(temp,'packages/explorer/src/shared/scannerBuilder.ts'))
    fs.mkdirSync(out,{recursive:true})
    for (const [example,control] of [['Estate','Drawer'],['Repository','Original']]){
      const source = join(input,example+'.html')
      fs.copyFileSync(source,join(out,control+'.html'))
      const html = fs.readFileSync(source,'utf8')
      const block = name=>html.match(new RegExp('id="live-docs-'+name+'"[^>]*>([^<]+)'))[1]
      const meta = JSON.parse(block("scan-meta"))
      delete meta.source
      delete meta.readOnly
      const bytes = Buffer.from(block("stored-scan"),"base64")
      if(example === 'Estate'){
        // Build this copy with only the left column changed, isolating the cost of the right drawer.
        await buildScannerHtml({outputFile:join(out,'OnlyDrawer.html'),readOnly:true,embedScan:{bytes,meta}})
        apply('right.patch')
      }
      const outputFile = join(out,example+'.html')
      await buildScannerHtml({outputFile,readOnly:true,embedScan:{bytes,meta}})
      if(bench && example==='Estate'){
        await buildScannerHtml({outputFile:resolve(bench,'Bench.html'),embedScan:{bytes,meta}})
      }
    }
    fs.writeFileSync(join(out,'Start.html'),index)
  } finally {
    fs.rmSync(temp,{recursive:true})
  }
}
build().catch(e=>{console.error(e);process.exitCode=1})
