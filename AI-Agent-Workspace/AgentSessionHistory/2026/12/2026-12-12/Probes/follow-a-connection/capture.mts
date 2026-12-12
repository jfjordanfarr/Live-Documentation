// Record the file bodies Three actually drew and the matching cards after pressing 2D.
// From the repo root, pass the 38-file estate scan followed by a scratch folder, then optional case indexes.
import { chromium } from 'playwright'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const { observeGraph, renderedNodes } = await import(pathToFileURL(resolve('tests/e2e/force-graph-observation.ts')).href)
const [estate, scratch, ...selection] = process.argv.slice(2)
const subjects = [
  'Gateway/Web.config', 'PaymentService/Data/PaymentsContext.cs', 'Gateway/Controllers/PaymentsController.cs',
  'Gateway/Wcf/HubProxy.cs', 'Hub/PaymentHub.cs', 'PaymentService/PaymentService.cs',
  'scripts/live-documentation/generate.ts', 'packages/explorer/src/client/pathfind.ts',
  'packages/stored-form/src/storedForm.ts', 'packages/engine/src/live-docs/boardGraph.ts',
  'packages/explorer/src/client/palette.ts', 'packages/explorer/src/client/views/forceGraphLayout.ts'
]
mkdirSync(scratch, {recursive:true})
const browser = await chromium.launch({args:['--enable-unsafe-swiftshader']})
try {
  for (const [index, subject] of subjects.entries()) {
    if (selection.length && !selection.includes(String(index))) continue
    const sample = index < 6
    const site = sample ? 'samples/estate/' : ''
    const file = JSON.parse(readFileSync('dist/explorer/'+site+'explorer-data.json','utf8')).graph.files[subject]
    const pops = new Set(['.'])
    for (const id of [...file.inbound,...file.outbound]) {
      const parts = id.split('/').slice(0,-1)
      for (let i=1;i<=parts.length;i++) pops.add(parts.slice(0,i).join('/'))
    }
    const url = execFileSync('node_modules/.bin/tsx', [
      '--tsconfig', 'tsconfig.base.json', 'scripts/live-documentation/link.ts',
      ...(sample ? ['--from-stored-form', estate] : []),
      '--base', 'http://127.0.0.1:8999/' + site,
      ...[...pops].flatMap(dir=>['--pop',dir]), '--pin',subject,'--layout','flow','--3d'
    ], {encoding:'utf8'}).trim()
    const p = await browser.newPage({viewport:{width:1440,height:900}})
    try {
      await observeGraph(p)
      await p.goto(url)
      await p.waitForFunction(()=>window.renderedGraph && document.querySelector('#graph-svg')?.getAttribute('aria-busy')==='false')
      await p.waitForTimeout(1200)
      await p.waitForSelector('#graph-svg[aria-busy="false"]')
      const bodies = (await renderedNodes(p)).filter(n=>n.opacity>0)
      const mode = () => p.locator('.perspective-controls button[aria-pressed="true"]:visible').evaluateAll(els=>els.map(e=>e.ariaLabel || e.textContent))
      const before = await mode()
      await p.screenshot({path:resolve(scratch,index+'-3d.jpg'),quality:90})
      await p.getByRole("button",{name:"2D",exact:true}).click()
      await p.waitForSelector('.node-card[data-id]')
      await p.waitForTimeout(3000)
      const after = await mode()
      const cards = await p.locator('#map-container .node-card[data-id]').evaluateAll(els=>els.map(c=>{
        const r=c.getBoundingClientRect()
        return {id:c.dataset.id,column:c.closest('[data-column]')?.dataset.column,
          x:r.left+r.width/2,y:r.top+r.height/2,w:c.offsetWidth,h:c.offsetHeight,zoom:r.width/c.offsetWidth}
      }))
      await p.screenshot({path:resolve(scratch,index+'-2d.jpg'),quality:90})
      const common = cards.filter(c=>bodies.some(n=>n.id===c.id))
      console.log(index, subject, before, after, bodies.length, cards.length, common.length)
      writeFileSync(resolve(scratch,index+'.json'),JSON.stringify({index,subject,before,after,bodies,cards,url}))
    } finally {await p.close()}
  }
} finally {await browser.close()}
