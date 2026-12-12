// Count ring labels, clipping and collisions after visiting every piece, door and wire on both real boards.
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

if (!process.env.LIVE_DOCUMENTATION_BROWSER_LANE) throw Error('Run with scripts/browser-lane.mjs')
const address = process.argv[2] ?? 'http://127.0.0.1:8999/'
const output = process.argv[3]
if (output) mkdirSync(output, { recursive: true })
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage()
  for (const path of ['', 'samples/estate/']) {
    for (const [width, height] of [[1280, 720], [1280, 800], [390, 844]]) {
      await page.setViewportSize({ width, height })
      await page.goto(new URL(path + '?view=world', address).href)
      await page.waitForFunction(() => window.__worldMap?.ready)
      await page.waitForTimeout(900)
      const stats = await page.evaluate(() => {
        const w = window.__worldMap
        w.instant(true)
        const bounds = document.querySelector('.world-svg').getBoundingClientRect()
        const result = {}
        for (const kind of ['piece', 'door', 'road']) {
          w.unpin()
          w.fit()
          const counts = { expected: 0, shown: 0, extra: 0, missing: 0, clipped: 0, collisions: 0, underPanel: 0 }
          for (const id of w[kind + 's']()) {
            w.pin(kind, id)
            const requested = kind === 'piece'
              ? [...document.querySelectorAll('.w-door-group')].filter(el => el.dataset.piece === id).length
              : kind === 'door' ? 1
              : [...document.querySelectorAll('.w-road-group')].some(el => el.dataset.road === id && el.querySelector('.w-road')) ? 2 : 0
            counts.expected += requested
            const boxes = [...document.querySelectorAll('.world-svg text')].flatMap(el => {
              const rect = el.getBoundingClientRect()
              return rect.width && getComputedStyle(el).visibility !== 'hidden' ? [{ el, rect }] : []
            })
            const visible = boxes.filter(({ el }) => el.matches('.w-doorlabel'))
            const relevant = visible.filter(({ el }) => {
              if (kind === 'piece') return el.dataset.piece === id
              if (kind === 'door') return el.dataset.doorLabel === id
              return id.split(':')[0].split('>').includes(el.dataset.piece)
            })
            counts.extra += visible.length - relevant.length
            counts.shown += relevant.length
            counts.missing += requested - relevant.length
            const evidence = document.querySelector('.world-evidence')
            if (kind === 'door' && !relevant.length) {
              const name = [...document.querySelectorAll('.w-doorlabel')].find(el => el.dataset.doorLabel === id).textContent
              if (!evidence.querySelector('.head').textContent.includes(name)) throw Error('Missing name on panel for ' + id)
              ;(counts.onlyInPanel ??= []).push(id)
            }
            const panel = evidence.getBoundingClientRect()
            for (const { el, rect: b } of visible) {
              if (Math.min(b.right, panel.right) > Math.max(b.left, panel.left) &&
                  Math.min(b.bottom, panel.bottom) > Math.max(b.top, panel.top)) counts.underPanel++
              if (b.left < bounds.left || b.top < bounds.top || b.right > bounds.right || b.bottom > bounds.bottom) counts.clipped++
              if (boxes.some(({ el: other, rect: c }) => other !== el &&
                Math.min(b.right, c.right) - Math.max(b.left, c.left) > 1 &&
                Math.min(b.bottom, c.bottom) - Math.max(b.top, c.top) > 1)) counts.collisions++
            }
          }
          result[kind] = counts
        }
        return result
      })
      console.log(path || 'repository', width, height, JSON.stringify(stats))

      if (output && ((!path && height === 720) || (path && width === 390))) {
        const capture = async name => {
          await page.waitForTimeout(400)
          await page.screenshot({ path: join(output, name + '.jpg'), quality: 90 })
        }
        await page.evaluate(() => {
          window.__worldMap.unpin()
          window.__worldMap.fit()
        })
        if (!path) {
          await page.evaluate(() => {
            for (const id of window.__worldMap.pieces()) {
              window.__worldMap.pin('piece', id)
              if (id === 'programs') break
            }
          })
          await capture('programs')
          await page.evaluate(() => window.__worldMap.pin('door', 'ghost:programs:contract:sp_helptext'))
          await capture('door')
        } else {
          await page.evaluate(() => window.__worldMap.pin('piece', 'gateway'))
          await capture('gateway')
          await page.locator('.wire-link[data-pin-id^="gateway>hub:"]').click()
          await capture('hub')
        }
      }
    }
  }
} finally {
  await browser.close()
}
