// Observe the board itself through a sweep of the questions, including the gaps between them.
const {resolve,join}=require('node:path')
const {mkdirSync,writeFileSync}=require('node:fs')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {browserLaunchOptions}=require(resolve('tests/e2e/browser-launch.ts'))
const [file,dir,widths="1366,390,320",mode]=process.argv.slice(2)
const old=mode==="before", faults=[]
mkdirSync(dir,{recursive:true})
async function visit(browser,width){
  const p=await browser.newPage({viewport:{width,height:width<600?844:640},offline:true,hasTouch:true})
  p.on('request',r=>{if(/^https?:/.test(r.url()))faults.push(r.url())})
  p.on('pageerror',e=>faults.push(e.message))
  p.on('console',m=>{if(m.type()==='error'||m.text().includes("interrupted"))faults.push(m.text())})
  p.setDefaultTimeout(7000)
  const wait=n=>p.waitForTimeout(n)
  const shot=name=>p.screenshot({path:join(dir,width+'-'+name+'.jpg'),quality:92})
  const sel=id=>p.locator('#brief a[href$="#'+id+'"]')
  try{
    await p.addInitScript(()=>{
      window.buttons=[]
      Object.defineProperty(navigator,'getGamepads',{value:()=>[{mapping:'standard',connected:true,index:0,axes:[],buttons:Array.from({length:16},(_,i)=>({pressed:window.buttons.includes(i)}))}]})
    })
    await p.goto(pathToFileURL(resolve(file)).href)
    await p.waitForSelector('#brief[open]')
    await wait(580)
    await shot('start')
    await p.evaluate(()=>{
      window.trace=[]
      const frame=()=>{
        const api=window.__worldMap
        const points=api.pieces().map(id=>[id,...api.screenPointOf(id)])
        window.trace.push([performance.now(),document.querySelector('#brief').dataset.preview||'-',api.camera().k,...points])
        window.raf=requestAnimationFrame(frame)
      }
      frame()
    })
    const ids=await p.locator('#brief a').evaluateAll(ns=>ns.map(a=>a.hash.slice(1)))
    for(const id of ids){
      await sel(id).hover()
      await wait(440)
      await shot(id)
      assert.equal(await p.locator('#brief').getAttribute('data-preview'),id)
      if(!old){
        const parts=await p.evaluate(()=>({
          names:[...document.querySelectorAll(".w-piece.on-route")].map(n=>n.dataset.piece).sort(),
          roads:[...document.querySelectorAll(".w-road-group.on-route")].map(n=>n.dataset.road)
        }))
        const expected={payment:["gateway","hub","oracle","payments","portal","sqlserver"],balance:["oracle","sqlserver"],
          addresses:["gateway","hub","payments"],glass:["gateway"],hub:["hub"]}[id]
        assert.deepEqual(parts.names,expected)
        assert.equal(parts.roads.length,expected.length-1)
        if(id==='payment')assert(parts.roads.some(r=>r.includes('POST api/payments')))
      }
    }
    await p.mouse.move(0,0)
    await wait(440)
    await p.keyboard.press('Tab')
    await wait(440)
    await p.keyboard.press('Tab')
    await wait(440)
    await shot("keyboard")
    const frames=await p.evaluate(()=>{cancelAnimationFrame(window.raf);return window.trace})
    const distance=frames.map(([time,id,k,...pts],i)=>{
      const prev=frames[Math.max(0,i-1)]
      const changes=pts.map(([,x,y],j)=>Math.hypot(x-prev[3+j][1],y-prev[3+j][2]))
      return [id,+k.toFixed(4),+Math.max(...changes).toFixed(3),+changes[0].toFixed(3)]
    })
    const totals=distance.reduce((n,r)=>n+r[3],0)
    const worst=Math.max(...distance.map(r=>r[2]))
    const scales=distance.map(r=>r[1])
    console.log(width,distance.length,frames[0][3][0],totals.toFixed(1),worst,Math.min(...scales),Math.max(...scales))
    writeFileSync(join(dir,width+'.tsv'),distance.map(r=>r.join('\t')).join('\n')+'\n')
    if(old)return
    assert.equal(worst,0)
    const camera=()=>p.evaluate(()=>window.__worldMap.camera())
    const at=await camera()
    const pad=async k=>{
      await p.evaluate(k=>window.buttons=[k],k)
      await wait(175)
      await p.evaluate(()=>window.buttons=[])
      await wait(75)
    }
    const active=async id=>{
      assert.equal(await sel(id).evaluate(n=>document.activeElement===n&&n.classList.contains("preview")),true,id)
      assert.deepEqual(await camera(),at)
    }
    await active(ids[1])
    await p.keyboard.press('ArrowUp')
    await active(ids[0])
    await pad(13)
    await active(ids[1])
    await pad(12)
    await active(ids[0])
    await pad(1)
    assert.equal(await p.locator('#brief[open]').count(),0)
    await p.locator('#brief-open').click()
    await p.emulateMedia({reducedMotion:'reduce'})
    await pad(13)
    if(ids[0]==='glass'){
      await pad(0)
      await p.waitForSelector('#glass-bar')
      await wait(320)
      const options=p.locator('#glass-bar')
      for(const name of ['Focus','Frost','Cutaway','Focus']){
        await options.getByRole('button',{name,exact:true}).click()
        await wait(140)
        await shot('room-'+name)
        const surfaces=await p.locator('.w-piece foreignObject').evaluateAll(ns=>ns.map(n=>[n.parentNode.dataset.piece,n.dataset.finish]))
        assert.equal(surfaces.length,name==='Cutaway'?1:7)
        assert(surfaces.every(([part,finish])=>finish===(part==='gateway'&&name!=='Frost'?'cut':'frost')))
      }
      const overflow=await options.locator('button,select').evaluateAll(ns=>ns.filter(n=>{
        const b=n.getBoundingClientRect()
        return b.left<0||b.right>innerWidth||b.bottom>innerHeight
      }).map(n=>n.title))
      assert.deepEqual(overflow,[])
      await p.locator('#brief-open').click()
    }
    await sel("payment").tap()
    await p.waitForSelector('.pathfind-step-counter')
    await wait(450)
    assert.equal(await p.locator('#brief[open]').count(),0)
    assert.equal(await p.locator('.pathfind-step-counter').innerText(),'1 / 23')
    assert.equal(await p.locator('body[data-journey]').count(),0)
    console.log(width,"focus, controller, one tap and reduced motion passed")
  }catch(e){await shot('error');throw e}finally{await p.close()}
}
async function main(){
  const browser=await chromium.launch(browserLaunchOptions())
  try{for(const width of widths.split(',').map(Number))await visit(browser,width)}
  finally{await browser.close()}
  assert.deepEqual(faults,[])
}
main().catch(e=>{console.error(e);process.exitCode=1})
