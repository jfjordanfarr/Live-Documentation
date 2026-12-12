// Measure the dependency wires on the repository board before and after moving generator.
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
if (!process.env.LIVE_DOCUMENTATION_BROWSER_LANE) throw Error('Run with scripts/browser-lane.mjs')
const output = process.argv[2]
mkdirSync(output, { recursive: true })
const browser = await chromium.launch({args: ['--enable-unsafe-swiftshader']})
try {
  const page = await browser.newPage({viewport: {width: 1280, height: 800}})
  await page.goto('http://127.0.0.1:8999/')
  const piece = name => page.locator('.w-piece[data-piece="' + name + '"]')
  await piece('generator').waitFor()
  await page.waitForTimeout(2000)
  await page.mouse.move(435, 365)
  await page.mouse.wheel(0, -540)
  await page.waitForTimeout(1700)
  const shared = new Map()
  const measure = async name => {
    const segments = await page.locator('.w-stand-group').evaluateAll(groups => groups.flatMap(group => {
      const id = group.dataset.road.split(':')[0]
      if (!['explorer>engine','explorer>generator','generator>engine'].includes(id)) return []
      const hit = group.querySelector('.w-road-hit')
      const end = n => {
        const p = new DOMPoint(hit.getAttribute('x'+n), hit.getAttribute('y'+n)).matrixTransform(hit.getScreenCTM())
        return [p.x, p.y]
      }
      return [[id, [end(1), end(2)]]]
    }))
    const byName = Object.fromEntries(segments)
    const [[x,y],[u,v]] = byName['explorer>engine']
    const [, [a,b]] = byName['explorer>generator']
    const distance = Math.abs((a-x)*(v-y)-(b-y)*(u-x))/Math.hypot(u-x,v-y)
    console.log(name, JSON.stringify(byName), distance, 'screen px from generator to the direct line')
    // Who would get a click along each centerline? Include obscured spots in the count.
    for (const [id, [start, end]] of segments) {
      const hits = await page.evaluate(({start, end}) => {
        const counts = {}
        for (let i = 1; i < 100; i++) {
          const [px, py] = start.map((v, k) => v + i / 100 * (end[k] - v))
          const target = document.elementFromPoint(px, py)?.closest('[data-road]')?.dataset.road?.split(':')[0] ?? 'other'
          counts[target] = (counts[target] ?? 0) + 1
        }
        return counts
      }, {start, end})
      console.log(id, hits)
    }
    await page.screenshot({path: join(output, name + '.jpg'), quality: 90})
    // A real pointer press checks how the product interprets the browser's target.
    await page.mouse.click(x + (u-x)*0.4, y + (v-y)*0.4)
    await page.waitForTimeout(700)
    const panel = page.locator('.world-evidence')
    if (name === 'triangle') shared.set('explorer>engine', page.url())
    console.log(name, await panel.getAttribute('data-pin'), (await panel.innerText()).split('\n')[0])
    await page.screenshot({path: join(output, name + '-click.jpg'), quality: 90})
    await piece('explorer').click()
    await page.mouse.move(100, 670)
    await page.waitForTimeout(900)
    if (name !== 'triangle') return
    // Find an exposed point on each shorter wire, click it, and collect the real address.
    for (const [id, [start, end]] of segments) {
      if (shared.has(id)) continue
      const point = await page.evaluate(({id, start, end}) => {
        for (let i = 20; i < 95; i++) {
          const [px, py] = start.map((v, k) => v + i / 100 * (end[k] - v))
          const target = document.elementFromPoint(px, py)?.closest('[data-road]')?.dataset.road?.split(':')[0]
          if (id === target) return [px,py]
        }
      }, {id, start, end})
      if (!point) throw Error('Cannot reach ' + id)
      await page.mouse.click(...point)
      await page.waitForTimeout(800)
      if (await panel.getAttribute('data-pin') !== 'road:' + id + '::source') throw Error('Wrong connection ' + id)
      shared.set(id, page.url())
      await piece('explorer').click()
      await page.mouse.move(100, 670)
      await page.waitForTimeout(900)
    }
  }
  await piece('explorer').click()
  await page.mouse.move(100, 670)
  await page.waitForTimeout(1300)
  await measure('aligned')
  const link = page.url()
  async function move(name, dx, dy) {
    const box = await piece(name).boundingBox()
    const x = box.x + box.width/2, y = box.y + box.height/2
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x+dx, y+dy, {steps: 15})
    await page.mouse.up()
    await page.mouse.move(100, 670)
    await page.waitForTimeout(1400)
  }
  await move('generator', 42, -150)
  await measure('moved')
  await move('explorer', -64, 109)
  await measure('triangle')
  console.log('Same URL after move', link === page.url())
  // What survives a handoff to somebody who never dragged those pieces?
  for (const [id, address] of shared) {
    const clean = await browser.newPage({viewport: {width: 1280, height: 800}})
    await clean.goto(address)
    const panel = clean.locator('.world-evidence.pinned')
    await panel.waitFor()
    await clean.waitForTimeout(1500)
    if (await panel.getAttribute('data-pin') !== 'road:' + id + '::source') throw Error('Changed link ' + id)
    console.log('Reopened', id, address)
    await clean.screenshot({path: join(output, id.replace('>', '-') + '.jpg'), quality: 90})
    await clean.close()
  }
} finally { await browser.close() }
