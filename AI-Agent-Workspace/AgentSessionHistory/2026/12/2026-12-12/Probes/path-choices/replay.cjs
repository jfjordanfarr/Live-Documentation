// Open the reader's replies and pass actual Share codes to an offline copy in a fresh browser context.
const { readFileSync, writeFileSync } = require('node:fs')
const { resolve } = require('node:path')
const { pathToFileURL } = require('node:url')
const { chromium } = require('playwright')
const { browserLaunchOptions } = require(resolve('tests/e2e/browser-launch.ts'))
const assert = require('node:assert/strict')
const lz = require('lz-string')
const folder = process.argv[2] || 'dist/Branches'
const log = readFileSync(__dirname + '/second-reader.jsonl', 'utf8').trim().split('\n').map(JSON.parse)
const encode = v => lz.compressToEncodedURIComponent(JSON.stringify(v))
const decode = code => JSON.parse(lz.decompressFromEncodedURIComponent(code))
const view = (file, code) => {
  const url = pathToFileURL(resolve(folder, file + '.html'))
  if (code) url.searchParams.set('s', code)
  return url.href
}
const active = '.pathfind-path-hop.is-active-hop'
const choice = '.choice > button:last-child'
const reader = '#detail-panel.visible'
const settled = async p => {
  await p.waitForSelector('#view-map.active.has-path .node-card')
  await p.waitForTimeout(1200)
}

async function run() {
  const browser = await chromium.launch(browserLaunchOptions())
  const errors = []
  async function open(url, width = 1440) {
    const p = await browser.newPage({offline: true, viewport: {width, height: width === 390 ? 844 : 900}})
    p.on('pageerror', error => errors.push(error.message))
    p.on('request', request => { if (/^https?:/.test(request.url())) errors.push(request.url()) })
    p.setDefaultTimeout(10000)
    await p.goto(url)
    return p
  }
  try {
    for (const [n, title, text] of [[7, 'layout-worker-client.ts', 'exact same incremental runner'], [25, 'layout-worker.ts', 'minimal in-process fallback']]) {
      const code = new URLSearchParams(log[n - 1].address.split('?')[1]).get('s')
      const p = await open(n === 7 ? view('Reply') : view('Worker', code))
      assert.equal(new URL(p.url()).searchParams.get('s'), code)
      await settled(p)
      const description = await p.locator(reader).innerText()
      console.log(n, title, await p.locator(active).textContent(), await p.locator('.pathfind-step-counter').textContent())
      assert.ok(description.includes(title) && description.includes(text))
      assert.equal(await p.locator('.node-card').count(), 6)
      if (process.argv[3]) await p.screenshot({path: resolve(process.argv[3], 'reply-' + n + '.jpg'), quality: 90})
      await p.close()
    }
    const sizes = {}
    for (const [file, start, other] of [['Worker', 'branch-renderer.ts', 'layout-worker-client.ts'], ['Payments', 'GatewaySettings.cs', 'HubProxy.cs']]) {
      const p = await open(view(file))
      await settled(p)
      assert.equal(await p.locator(active).textContent(), start)
      const before = await p.locator('.choice').boundingBox()
      const initial = new URL(p.url()).searchParams.get('s')
      await p.locator(choice).click()
      await settled(p)
      assert.equal(await p.locator(active).textContent(), other)
      const after = await p.locator('.choice').boundingBox()
      assert.ok(Math.abs(before.x - after.x) < 1 && Math.abs(before.y - after.y) < 1)
      await p.locator('#share-view-btn').click()
      const code = await p.locator('.share-popover [data-section="view-code"] input').inputValue()
      assert.ok(code.startsWith('ld:'))
      const v = decode(code.slice(3))
      const { via, ...rest } = v
      assert.equal(via.length, 3)
      const { l, ...lean } = v
      assert.ok(l)
      sizes[file] = { original: 3 + initial.length, branch: code.length, omitTripleOnly: 3 + encode(rest).length, omitLayoutOnly: 3 + encode(lean).length, via }
      console.log(file, sizes[file])
      const otherPage = await open(view(file))
      await settled(otherPage)
      await otherPage.locator('#share-view-btn').click()
      await otherPage.locator('.share-popover [data-section="open-shared"] input').fill(code)
      await otherPage.locator(".share-popover .share-popover-section--open button[type='submit']").click()
      await settled(otherPage)
      assert.equal(await otherPage.locator(active).textContent(), other)
      await otherPage.locator('.choice .pathfind-path-hop').click()
      assert.ok((await otherPage.locator(reader).innerText()).includes(other))
      await otherPage.goBack()
      await settled(otherPage)
      assert.equal(await otherPage.locator(reader).count(), 0)
      await otherPage.close()
      await p.keyboard.press('Escape')
      await p.getByRole('button', {name: 'Next hop in path'}).click()
      await settled(p)
      const next = await p.locator(active).textContent()
      assert.notEqual(next, other)
      await p.goBack()
      await settled(p)
      assert.equal(await p.locator(active).textContent(), start)
      await p.goForward()
      await settled(p)
      assert.equal(await p.locator(active).textContent(), next)
      await p.close()
      const phone = await open(view(file, code.slice(3)), 390)
      await settled(phone)
      assert.equal(await phone.locator(active).textContent(), other)
      const button = await phone.locator(choice).boundingBox()
      assert.ok(button.x >= 0 && button.x + button.width <= 390)
      await phone.close()
      v.via = [via[0], via[1], via[0]]
      const broken = await open(view(file, encode(v)))
      await broken.getByText('The shared branch is missing or ambiguous in this scan').waitFor()
      assert.equal(await broken.locator(active).count(), 0)
      await broken.close()
    }
    assert.deepEqual(errors, [])
    if (process.argv[3]) writeFileSync(resolve(process.argv[3], 'sizes.json'), JSON.stringify(sizes, null, 2) + '\n')
  } finally {
    console.log('Errors and external requests', errors)
    await browser.close()
  }
}
run().catch(e => { console.error(e); process.exitCode = 1 })
