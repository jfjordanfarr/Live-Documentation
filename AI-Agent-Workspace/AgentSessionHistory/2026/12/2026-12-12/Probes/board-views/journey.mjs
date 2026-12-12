/** Exercise real choices on the disk copy. Optionally follow its explicit Explorer links on a local test site. */
import {strict as assert} from 'node:assert'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
if (!process.env.LIVE_DOCUMENTATION_BROWSER_LANE) throw Error('Use scripts/browser-lane.mjs')
const page=pathToFileURL(resolve(process.argv[2])).href
const pictures=process.argv.find(a=>a.startsWith('--pictures='))?.slice(11)
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
const links=new Map()
try {
  const p=await browser.newPage()
  p.setDefaultTimeout(5000)
  p.on('pageerror',e=>{throw e})
  const requests=[]
  p.on('request',r=>{if(!r.url().startsWith('file:'))requests.push(r.url())})
  const capture=async filename=>{
    if(pictures)await p.screenshot({path:resolve(pictures,filename+'.jpg'),quality:88})
  }
  const state=()=>p.evaluate(()=>window.study.state)
  const ready=()=>p.waitForTimeout(570)
  const mode=async name=>{await p.click('[data-mode="'+name+'"]');await ready()}
  const visit=async (b,m,pins='',rest='')=>{
    await p.goto(page+'#b='+b+'&m='+m+'&pins='+pins+rest)
    await ready()
  }
  const press=async selector=>{
    const q=await p.locator(selector).boundingBox()
    if(!q)throw Error('Missing target '+selector)
    await p.mouse.click(q.x+q.width/2,q.y+q.height/2)
  }
  const remember=async key=>{
    const status=await p.locator('#status').innerText()
    assert.match(status,/Needs local site/)
    links.set(key,await p.locator('#status a').getAttribute("href"))
  }
  for (const [width,height] of [[1280,800],[390,844]]) {
    await p.setViewportSize({width,height})
    for (const [board,pin] of [['repository','explorer'],['estate','gateway']]) {
      await visit(board,'table',pin)
      await capture(board+'-board-'+width)
      const before=await state()
      await p.click('[data-mode="plan"]')
      await p.waitForTimeout(250)
      await capture(board+'-turn-'+width)
      await ready()
      assert.equal((await state()).subject,pin)
      assert.deepEqual((await state()).active,before.active)
      await capture(board+'-plan-'+width)
      await p.click('#all')
      await capture(board+'-all-'+width)
      await p.click('#scale')
      await capture(board+'-exact-'+width)
      await mode('table')
      assert.deepEqual((await state()).center,before.center)
      await mode('near')
      assert.equal((await state()).subject,pin)
      await capture(board+'-neighbours-'+width)
    }
    for (const m of ['table','plan','near']) {
      await visit('repository',m,'scripts')
      await capture('scripts-'+m+'-'+width)
      for(const [from,to,count] of [['scripts','tests',45],['tests','scripts',92]]) {
        const key=from+'>'+to+':source'
        await press('.wire[data-key="'+key+'"] circle[r="12"]')
        const chosen=(await state()).selected
        assert.equal(chosen?.count,count,key+' '+width+' '+m)
        assert.equal(chosen?.from,from)
        assert.equal(chosen?.to,to)
        assert.equal(await p.locator('#status a').count(),0)
        const url=p.url()
        await p.reload()
        assert.equal((await state()).selected.count,count)
        assert.equal(p.url(),url)
        await p.keyboard.press('Escape')
        assert.equal((await state()).selected,null)
        await ready()
      }
      console.log(width,m,'clicked the two counts, reloaded both selections and cleared each')
    }
    await visit('repository','plan','live-documentation')
    await capture('declared-'+width)
    await press('.piece[data-pick=engine] .ref')
    assert.equal((await state()).selected.count,0)
    assert.match(await p.locator('#status').innerText(),/declared on the board/)
    assert.equal(await p.locator('#status a').count(),0)
    await capture('import-'+width)
    await p.goBack()
    await ready()
    assert.equal((await state()).subject,'live-documentation')
    assert.ok(!(await state()).selected)
    await visit('estate','plan','gateway')
    await press('.piece[data-pick=portal] .ref')
    assert.match((await state()).selected.door,/^GET /)
    await p.getByRole('button',{name:'POST',exact:true}).click()
    assert.equal((await state()).selected.door,'POST api/payments')
    await remember('portal>gateway:POST api/payments:contract')
    await ready()
    await capture('post-'+width)
    await p.keyboard.press('Escape')
    await p.locator('.wire[data-key="gateway>hub:configuration"]').focus()
    await p.keyboard.press('Enter')
    assert.equal((await state()).selected.basis,'configuration')
    await p.click('#theme')
    await ready()
    await capture('hub-'+width)
    console.log(width,'declared import, Back, grouped GET and POST, keyboard and palette')
  }
  assert.deepEqual(requests,[])
  console.log('No network requests in comparison')
  if(process.argv.includes('--site'))for(const [key,href] of links){
    assert.equal(new URL(href).origin,'http://127.0.0.1:8999')
    const site=await browser.newPage()
    await site.goto(href)
    await site.waitForFunction(()=>window.__worldMap?.state().pinned)
    const pin=await site.evaluate(()=>window.__worldMap.state().pinned)
    assert.deepEqual(pin,{kind:'road',id:key})
    console.log('Local Explorer pin',pin.id)
    await site.close()
  }
} finally {
  await browser.close()
}
