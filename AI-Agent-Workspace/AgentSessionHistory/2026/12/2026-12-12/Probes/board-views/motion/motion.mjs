/* Inspect the same visible board throughout the switch of focus and the return from straight above.
   Freeze CSS and JavaScript together with the motion sheet's 16 ms clock. */
import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { pathToFileURL } from 'node:url'
const {usePackageBoard}=await import(pathToFileURL(resolve('tests/e2e/package-board.ts')).href)
const {Time, TICK} = await import(pathToFileURL(resolve('scripts/motion-sheet/stepped-clock.ts')).href)
if (!process.env.LIVE_DOCUMENTATION_BROWSER_LANE) throw Error('Run with scripts/browser-lane.mjs')
const address = process.argv[2] || 'http://127.0.0.1:8999/'
const output = process.argv[3]

const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
const f = x => +x.toFixed(2)
const dist = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1])
async function walk(width,height,path,trip) {
  const context = await browser.newContext({viewport:{width,height}})
  const page = await context.newPage()
  await page.clock.install()
  const cdp = await context.newCDPSession(page)
  await cdp.send('Animation.enable')
  if(!path)await usePackageBoard(page)
  await page.goto(new URL(path+'?view=world',address).href)
  await page.waitForFunction(()=>window.__worldMap?.ready)
  await page.waitForTimeout(1000)
  const time = new Time(page,cdp)
  await time.freeze()
  const write = (file,data) => output && writeFileSync(join(output,file),JSON.stringify(data))
  async function read(){
    return page.evaluate(()=>{
      const board = window.__worldMap
      const box = selector => document.querySelector(selector).getBoundingClientRect()
      const hud = [...document.querySelectorAll('.world-crumbs,.world-tools,.world-help-btn')].map(el=>el.getBoundingClientRect())
      const panel = box('.world-evidence')
      const boardBox = box('.world-svg')
      const overlaps=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1
      const clips=b=>b.left<boardBox.left||b.right>boardBox.right||b.top<boardBox.top||b.bottom>boardBox.bottom
      const visible=(el)=>!el.hidden&&getComputedStyle(el).visibility!=='hidden'&&el.getBoundingClientRect().width>0
      const text=[...document.querySelectorAll('.world-svg text')].filter(visible).map(el=>({el,b:el.getBoundingClientRect()}))
      return [...document.querySelectorAll('.w-label')].map(g=>{
        const key=g.dataset.piece,name=g.querySelector('.w-name'),sub=g.querySelector('.w-sub')
        const b=name.getBoundingClientRect(),s=sub.getBoundingClientRect()
        const label=[b.x+b.width/2,b.y+b.height/2]
        const shape=document.querySelector('.w-piece[data-piece="'+CSS.escape(key)+'"]').getBoundingClientRect()
        const pt=board.screenPointOf(key)
        return {key,label,pt,offset:[label[0]-pt[0],label[1]-pt[1]],sub:s.width>0?sub.textContent:null,
          dim:g.classList.contains('dim-soft'),alpha:+getComputedStyle(g).opacity,
          clipped:clips(b),docked:overlaps(b,panel)||hud.some(h=>overlaps(b,h)),shapeCovered:clips(shape)||overlaps(shape,panel)||hud.some(h=>overlaps(shape,h)),
          clash:text.some(o=>o.el!==name&&overlaps(o.b,b))}
      })
    })
  }
  const folder = [path==='./'?'host':path?'estate':'layout',width].join('-')
  let before=await read()
  const all=[]
  for(const [step,key] of trip.entries()){
    const turning=key==='tilt'||key==='back'
    const count=turning?35:18
    const frames=[before]
    const peaks=[]
    const subject=[]
    const visible=[]
    const take=async n=>{
      if(output&&process.env.PICTURES&&(process.env.PICTURES==='all'||n===0||n===count||turning&&n%3===0))await page.screenshot({path:join(output,folder+'-'+step+'-'+String(n).padStart(2,'0')+'.jpg'),quality:90,caret:'hide',animations:'allow'})
    }
    await take(0)
    await page.evaluate(id=>{
      const w=window.__worldMap
      if(id==='tilt'||id==='back')void w.tilt()
      else if(id==='clear')w.unpin()
      else w.pin(id.includes('>')?'road':'piece',id)
    },key)
    for(let n=1;n<=count;n++) {
      await time.move(TICK)
      const now=await read()
      await take(n)
      const shown=now.filter(r=>!r.dim)
      visible.push({count:shown.length,lost:shown.filter(r=>r.clipped||r.docked||r.clash).map(r=>r.key),hidden:shown.filter(r=>r.shapeCovered).map(r=>r.key),missing:shown.filter(r=>r.sub===null).map(r=>r.key)})
      for(const row of now) {
        const last=before.find(r=>r.key===row.key)
        const step={key:row.key,n,delta:f(dist(row.label,last.label)),offset:f(dist(row.offset,last.offset)),piece:f(dist(row.pt,last.pt))}
        peaks.push(step)
        if(!row.dim&&!last.dim)subject.push(step)
      }
      frames.push(now)
      before=now
    }
    const worst=(metric,list)=>list.reduce((a,b)=>!a||a[metric]<b[metric]?b:a,null)
    const lost=(field)=>visible.reduce((sum,t)=>sum+t[field].length,0)
    const stats={key,step,count,jump:worst('offset',subject),all:worst('offset',peaks),absolute:worst('delta',subject),piece:worst('piece',subject),active:visible.reduce((n,v)=>n+v.count,0),lost:lost('lost'),hidden:lost('hidden'),missing:lost('missing'),end:visible.at(-1)}
    all.push(stats)
    write(folder+'-'+step+'.json',{key,frames,visible,stats})
  }
  console.log(folder,JSON.stringify(all))
  write(folder+'.json',all)
  await context.close()
}
try {
  if(output)mkdirSync(output,{recursive:true})
  for(const [width,height] of [[1280,800],[390,844]]) {
    await walk(width,height,'./',['browser','github-pages','browser','browser>web-tree-sitter::dependency','web-tree-sitter','tilt','back','clear'])
    await walk(width,height,'',['explorer','scripts','tests','explorer','explorer>engine::source','engine','tilt','back','clear'])
    await walk(width,height,'samples/estate/',['gateway','hub','gateway','tilt','back','clear'])
  }
} finally {await browser.close()}
