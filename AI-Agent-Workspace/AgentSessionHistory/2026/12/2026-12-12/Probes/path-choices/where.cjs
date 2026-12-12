// Compare the scanned answers with file-only links and with the rows that the XML names.
// All three use the same search and drawing code. Pass a screenshot directory to see the difference.
const { resolve } = require('node:path')
const { execFileSync } = require('node:child_process')
const { chromium } = require('playwright')
const { browserLaunchOptions } = require(resolve('tests/e2e/browser-launch.ts'))
const { routeBetween } = require(resolve('packages/engine/src/live-docs/pathfind.ts'))
const { compressSnapshot, DEFAULT_SNAPSHOT } = require(resolve('packages/explorer/src/client/persistence/compressed-url-state.ts'))
const base = resolve(process.argv[3] || 'dist/explorer/samples/estate')
const { graph, ...rest } = require(resolve(base, 'explorer-data.json'))
const assert = require('node:assert/strict')
const hub = 'Hub/App.config'
const input = JSON.parse(execFileSync('python3', ['-c', `
import xml.etree.ElementTree as ET
import json
from pathlib import Path
root=Path("tests/integration/programs/csharp/estate")
listeners={node.get("address"):f.relative_to(root).as_posix() for f in root.rglob("*.config")
           for node in ET.parse(f).findall(".//service/endpoint") if node.get("address")}
print(json.dumps([[f.relative_to(root).as_posix(),node.get("name"),node.get("address"),listeners.get(node.get("address"))]
                  for f in sorted(root.rglob("*.config")) for node in ET.parse(f).findall(".//client/endpoint")]))
`], {encoding:'utf8'}))
const trial = structuredClone(graph)
const unnamed = structuredClone(graph)
const queries = []
for (const [from, symbol, address, to] of input) {
  if (!to) continue
  const file = trial.files[from]
  const source = file.symbols.filter(s => s.kind === 'endpoint' && s.name === symbol)
  const target = trial.files[to].symbols.filter(s => s.name === address)
  assert.equal(source.length, 1)
  assert.equal(target.length, 1)
  const links = file.edges.filter(e => e.basis === 'configuration' && e.to === to && e.toSymbol === target[0].slug)
  assert.equal(links.length, 1)
  links[0].from = source[0].slug
  delete unnamed.files[from].edges[file.edges.indexOf(links[0])].from
  queries.push([{codePath:from,symbol},{codePath:to,symbol:address}])
}
assert.equal(queries.length, 2)
const incorrect = ['Gateway.Environment', 'PaymentService.Consumer.Staging']
const cases = [['unassigned',unnamed],['assigned',trial],['scan',graph]]
for (const [tag, view] of cases) {
  for (const [i,[from,to]] of queries.entries()) {
    const negative = {...from,symbol:incorrect[i]}
    console.log(tag,from.symbol,'to address',routeBetween(view,from,to).match,
      'reversed',routeBetween(view,to,from).match,negative.symbol,routeBetween(view,negative,to).match)
  }
}
if (process.argv[2]) compare().catch(error => { console.error(error); process.exitCode = 1 })
async function compare() {
  const browser = await chromium.launch(browserLaunchOptions())
  try {
    for (const [tag, source] of cases) {
      const p = await browser.newPage({viewport:{width:1280,height:800}})
      p.setDefaultTimeout(10000)
      const misses = []
      await p.route('**/*', async route => {
        const { origin, pathname } = new URL(route.request().url())
        const file = pathname === '/' ? 'index.html' : pathname.slice(1)
        if (origin === 'http://localhost' && file === 'explorer-data.json') return route.fulfill({json:{...rest,graph:source}})
        if (origin === 'http://localhost' && (file === 'index.html' || file.startsWith('static/'))) return route.fulfill({path:resolve(base, file)})
        misses.push(file)
        return route.abort()
      })
      const start = 'Portal/Scripts/portal.js'
      const state = {...DEFAULT_SNAPSHOT,view:'map',selectedNodeId:start,localLayout:'flow',
        pinSet:{entries:[{nodeId:start,symbol:'*'}]},destination:{kind:'file',nodeId:'Database/Oracle/CENTRAL.ACCOUNT.sql'},
        pathStep:{index:7,nodeId:'PaymentService/App.config'}, expandedCards:new Map([[hub,'all']])}
      await p.goto('http://localhost/?'+new URLSearchParams({s:compressSnapshot(state)}))
      await p.waitForSelector('.node-card[data-id="Hub/App.config"]')
      await p.waitForTimeout(1200)
      const box = p.locator('.node-card[data-id="Hub/App.config"]')
      const hidden = box.locator('[data-disclosure-target=all]')
      if (await hidden.count()) {
        await hidden.click()
        await p.waitForTimeout(1200)
      }
      const row = await p.locator('#map-connections .connection-path[data-source-id="Hub/App.config"][data-target-id="PaymentService/App.config"]').first().getAttribute('data-source-symbol')
      console.log(tag,'wire from',row)
      await p.screenshot({path:resolve(process.argv[2],tag+'.jpg'), quality:90})
      assert.deepEqual(misses,[])
      await p.close()
    }
  } finally { await browser.close() }
}
