// Visit the local index as a recipient. Check rendered file identity, the selected step and what a second reader sees.
const { chromium } = require('playwright')
const { resolve } = require('node:path')
const { pathToFileURL } = require('node:url')
const assert = require('node:assert/strict')
const lz = require('lz-string')
const { browserLaunchOptions } = require(resolve('tests/e2e/browser-launch.ts'))
const here = resolve(process.argv[2] || 'dist/Branches')
const url = file => pathToFileURL(resolve(here, file + '.html')).href
const active = '.pathfind-path-hop.is-active-hop'
const card = (p, file) => p.locator('.node-card[data-id="' + file + '"]')
const pauses = async p => {
  await p.waitForSelector('#view-map.active .node-card')
  await p.waitForTimeout(1500)
}
const checkRows = async p => {
  const rowSets = [
    ['PostPaymentRow.cs', ['PaymentId', 'Status', 'AccountBalance']],
    ['Payment.cs', ['PaymentId', 'AccountNumber', 'Amount', 'Status', 'PostedAt']]
  ]
  const evidence = []
  for (const [file, expected] of rowSets) {
    const box = card(p, 'PaymentService/Data/' + file)
    const names = await box.locator('.symbol-row:not(.internals-row):visible').evaluateAll(nodes => nodes.map(n => n.dataset.symbol))
    const found = names.map(name => name.trim()).filter(name => expected.includes(name))
    assert.deepEqual(found, expected, JSON.stringify(names))
    if (file === 'Payment.cs') assert.ok(!names.join(' ').includes('AccountBalance'))
    const {x, y, width, height} = await box.boundingBox()
    evidence.push([file, ...[x, y, width, height].map(Math.round)])
  }
  return evidence
}
async function run() {
  const b = await chromium.launch(browserLaunchOptions())
  const faults = []
  const open = async (width, file) => {
    const height = width === 390 ? 844 : width === 1280 ? 800 : 900
    const p = await b.newPage({ offline: true, viewport: {width, height} })
    p.on('pageerror', error => faults.push(error.message))
    p.on('request', r => { if (/^https?:/.test(r.url())) faults.push(r.url()) })
    p.setDefaultTimeout(10000)
    await p.goto(url(file))
    return p
  }
  const picture = async (p, file) => {
    if (process.argv[3]) await p.screenshot({ path: resolve(process.argv[3], file + '.jpg'), quality: 90 })
  }
  const share = async p => {
    const address = p.url()
    await p.locator('#share-view-btn').click()
    const field = p.locator('.share-popover [data-section=view-code] input')
    const withLayout = await field.inputValue()
    const setting = p.getByRole('checkbox', { name: 'Include layout settings' })
    assert.ok(await setting.isChecked())
    await setting.uncheck()
    const without = await field.inputValue()
    const read = code => JSON.parse(lz.decompressFromEncodedURIComponent(code.slice(3)))
    const { l, ...rest } = read(withLayout)
    assert.ok(l)
    assert.deepEqual(read(without), rest)
    assert.equal(p.url(), address)
    console.log('Code lengths', withLayout.length, without.length)
    return without
  }
  try {
    for (const width of [1440, 1280, 390]) {
      for (let i = 0; i < (width === 1440 ? 9 : 4); ++i) {
        const p = await open(width, 'Start')
        if (!i) await picture(p, 'start-' + width)
        await p.locator('a').nth(i).click()
        await pauses(p)
        await picture(p, 'question-' + width + '-' + i)
        console.log(width, i, new URL(p.url()).pathname.split('/').pop(), await p.locator('.node-card').count())
        if (!i) {
          const first = await checkRows(p)
          console.log(first)
          const code = await share(p)
          const q = await open(width, 'Estate')
          await q.locator('#share-view-btn').click()
          await q.locator('.share-popover [data-section=open-shared] input').fill(code)
          await q.locator('.share-popover button[type=submit]').click()
          await pauses(q)
          const second = await checkRows(q)
          console.log('After pasting', second)
          await picture(q, 'reopened-' + width)
          await q.close()
        } else if (i === 1) {
          const step = p.locator('.pathfind-step-counter')
          assert.equal(await p.locator(active).getAttribute('data-copy-file'), 'PaymentService/App.config')
          assert.match(await step.textContent(), /8\s*\/\s*12/)
          for (const area of ['Hub','PaymentService']) assert.equal(await card(p, area + '/App.config').count(), 1)
          const connector = p.locator('#map-connections .connection-path[data-source-id="Hub/App.config"][data-target-id="PaymentService/App.config"]')
          assert.equal(await connector.getAttribute('data-source-symbol'), 'PaymentService.Consumer.Production')
          const staging = card(p,'Hub/App.config').locator('.symbol-row[data-symbol="PaymentService.Consumer.Staging"]')
          assert.equal(await staging.count(), 1)
          if (width !== 390) {
            await staging.locator('.symbol-label-text').click()
            const body = p.locator('#detail-panel.visible [data-reader-symbol="PaymentService.Consumer.Staging"].is-inspected')
            await body.waitFor()
            assert.match(await body.innerText(), /payments-staging\.onprem\.example:8732\/PaymentService/)
            await p.waitForTimeout(450)
            await picture(p, 'staging-' + width)
            await p.locator('#detail-close').click()
            await pauses(p)
          }
          await p.getByRole('button', {name:'Next hop in path'}).click()
          await pauses(p)
          assert.equal(await p.locator(active).getAttribute('data-copy-file'), 'PaymentService/PaymentService.cs')
          await picture(p, 'next-' + width)
          await share(p)
        } else if (i === 2) {
          assert.equal(await p.locator('.node-card').count(), 2)
          assert.ok((await card(p, 'packages/stored-form/src/historyPack.ts').innerText()).includes('HistoryPackReader'))
          await share(p)
          await picture(p, 'share-' + width)
        } else if (i === 3) {
          const panel = p.locator('#detail-panel.visible')
          const stage = panel.locator('[data-reader-symbol="PaymentService.Consumer.Staging"].is-inspected')
          const prod = panel.locator('[data-reader-symbol="PaymentService.Consumer.Production"] .reader-symbol-body a')
          assert.match(await stage.innerText(), /payments-staging\.onprem\.example:8732\/PaymentService/)
          assert.equal(await stage.locator('.reader-symbol-body a').count(), 0)
          assert.equal(await prod.textContent(), 'net.tcp://payments.onprem.example:8732/PaymentService')
          await prod.click()
          await panel.locator('[data-reader-symbol="net.tcp://payments.onprem.example:8732/PaymentService"].is-inspected').waitFor()
          await p.goBack()
          await stage.waitFor()
          await p.locator('#detail-close').click()
          await pauses(p)
          assert.match(await p.locator('.pathfind-step-counter').textContent(), /8\s*\/\s*12/)
        } else if (i === 8) {
          assert.match(await p.locator('#detail-panel.visible').innerText(), /exact same incremental runner/)
        } else {
          assert.equal(await p.locator('.choice > button').count(), i === 7 ? 1 : 2)
        }
        await p.close()
      }
    }
    assert.deepEqual(faults, [])
    console.log('No page errors or external requests')
  } finally { await b.close() }
}
run().catch(e => { console.error(e); process.exitCode = 1 })
