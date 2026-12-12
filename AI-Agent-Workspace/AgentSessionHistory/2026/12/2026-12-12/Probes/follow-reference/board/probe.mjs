// Replay the three dependency picks without moving a piece. Compare raw SVG hits, pointer intent and the opened panel.
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'

if (!process.env.LIVE_DOCUMENTATION_BROWSER_LANE) throw Error('Run with scripts/browser-lane.mjs')
const address = process.argv[2] ?? 'http://127.0.0.1:8999/'
const output = process.argv[3]
if (output) mkdirSync(output, { recursive: true })
const viewport = { width: 1280, height: 800 }
const targets = ['explorer>engine::source', 'explorer>generator::source', 'generator>engine::source']
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ viewport })
  const board = async (path = '') => {
    await page.goto(new URL(path, address).href)
    await page.waitForFunction(() => window.__worldMap?.ready)
    await page.waitForTimeout(1200)
    await page.evaluate(() => window.__worldMap.instant(true))
  }
  const picture = async name => {
    await page.mouse.move(100, 670)
    await page.waitForTimeout(500)
    if (output) await page.screenshot({ path: join(output, name + '.jpg'), quality: 90 })
  }
  // Each sample is at a whole percent of rendered length, endpoints excluded, occlusions included.
  const sample = id => page.locator('[data-road="' + id + '"] .w-road-hit').evaluate(path =>
    Array.from({ length: 99 }, (_, i) => {
      const p = path.getPointAtLength(path.getTotalLength() * (i + 1) / 100).matrixTransform(path.getScreenCTM())
      const top = document.elementFromPoint(p.x, p.y)?.closest('[data-road]')?.dataset.road
      const panel = document.querySelector('.world-evidence').getBoundingClientRect()
      return { x: p.x, y: p.y, top, covered: p.x < panel.right && p.y > panel.top }
    }))
  const pin = name => page.evaluate(name => window.__worldMap.pin('piece', name), name)
  const zoom = async () => {
    await page.mouse.move(435, 365)
    await page.mouse.wheel(0, -540)
    await page.waitForTimeout(550)
  }

  await board()
  const positions = await page.evaluate(() => window.__worldMap.state().positions)
  await page.clock.install()
  await zoom()
  await page.locator('.w-piece[data-piece="explorer"]').click()
  await picture('selected')
  for (const id of targets) {
    const points = await sample(id)
    const hits = {}
    for (const point of points) {
      await page.mouse.move(point.x, point.y)
      await page.clock.fastForward(360) // pass the 350 ms dwell while keeping Explorer pinned
      const hit = await page.evaluate(() => window.__worldMap.state().hover?.id ?? 'none')
      hits[hit] = (hits[hit] ?? 0) + 1
    }
    console.log(id, 'raw', points.filter(p => p.top === id).length, 'rest', hits)
  }

  // Re-establish the same view before each physical press. Include separate tests at the fitted angles.
  const pose = mode => page.evaluate(async mode => {
    const w = window.__worldMap
    w.unpin()
    w.hover(null)
    await w.orbit(0, 30)
    if (mode === 'above') await w.tilt()
    if (typeof mode === 'number') await w.rotate(mode)
    w.fit()
  }, mode)
  for (const mode of ['zoom', 'fit', 'above', 1, 2, 3]) {
    const picks = []
    for (const id of targets) {
      await pose(mode)
      if (mode === 'zoom') await zoom()
      await pin('explorer')
      const { x, y } = (await sample(id))[39]
      await page.mouse.click(x, y)
      const key = await page.evaluate(() => window.__worldMap.state().pinned?.id)
      picks.push(key)
      if (key === id && mode === 'zoom') {
        await page.waitForTimeout(500)
        const reader = await browser.newPage({ viewport })
        await reader.goto(page.url())
        await reader.waitForFunction(() => window.__worldMap?.ready)
        const reopened = await reader.evaluate(() => window.__worldMap.state())
        if (reopened.pinned?.id !== id || JSON.stringify(reopened.positions) !== JSON.stringify(positions)) throw Error('Changed link ' + id)
        console.log('Reopened', id, page.url())
        await reader.close()
      }
    }
    console.log('40%', mode, picks)
  }

  // A visual comparison only. Reduce each projected cubic's bend toward its chord. Input is tested on real paths above.
  await pose('fit')
  await pin('explorer')
  await picture('fit')
  await page.locator('.w-stand-group path').evaluateAll(paths => {
    for (const path of paths) {
      const [x,y,x1,y1,x2,y2,u,v] = path.getAttribute('d').match(/-?[0-9.]+(?:e[+-]?[0-9]+)?/g).map(Number)
      const partial = (a, b, c, t) => 0.30 * (a + (b - a) * t) + 0.70 * c
      path.setAttribute('d', 'M' + x + ',' + y + ' C' + partial(x,u,x1,1/3) + ',' + partial(y,v,y1,1/3)
        + ' ' + partial(x,u,x2,2/3) + ',' + partial(y,v,y2,2/3) + ' ' + u + ',' + v)
    }
  })
  await picture('soft')

  // Compare three framings of one pin. Undo only its scale around the same anchor to see the cost of pan alone.
  await pose('above')
  const scale = () => page.evaluate(() => window.__worldMap.state().k)
  const initial = await scale()
  const framing = async name => {
    await picture(name)
    const covered = []
    for (const id of targets) covered.push((await sample(id)).filter(p => p.covered).length)
    const clipped = await page.locator('.w-label text').evaluateAll(words => {
      const top = document.querySelector('.world').getBoundingClientRect().top
      return words.filter(el => el.getBoundingClientRect().top < top).map(el => el.textContent)
    })
    console.log(name, 'scale', (await scale()) / initial, 'under panel', covered, 'above screen', clipped)
  }
  await pin('explorer')
  await framing('clear')
  const box = await page.locator('.world-evidence').boundingBox()
  await page.mouse.move(box.x + box.width + 8, box.y - 8)
  await page.mouse.wheel(0, Math.log((await scale()) / initial) / 0.0016)
  await framing('pan')
  await page.evaluate(() => window.__worldMap.fit())
  await framing('covered')

  await board('samples/estate/')
  await page.evaluate(() => window.__worldMap.theme('dark'))
  await pin('gateway')
  await page.locator('.wire-link[data-pin-id^="gateway>contracts:"]').press('Enter')
  const reference = page.locator('.reference').filter({ hasText: 'parameter request' }).locator('.follow').first()
  await reference.press('Enter')
  await page.locator('#view-map.active').waitFor()
  await page.waitForTimeout(1300)
  await picture('local')
  await page.goBack()
  await page.locator('#view-world.active').waitFor()
  await picture('back')
  console.log('Return to focused parameter', await reference.evaluate(button =>
    document.activeElement === button && button.hasAttribute('aria-current')))
} finally {
  await browser.close()
}
