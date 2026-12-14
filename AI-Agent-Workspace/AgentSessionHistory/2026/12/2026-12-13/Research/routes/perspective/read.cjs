// Read where the Rosetta subject stands across both perspective changes.
const { chromium, devices } = require("@playwright/test")
const { createServer } = require("http-server")
const { writeFileSync } = require("node:fs")
const { join } = require("node:path")
const root = process.cwd()
const { arriveAtReadingSize, localMapSettled, panIntoView } = require(root + "/tests/e2e/still-picture.ts")
const { browserLaunchOptions } = require(root + "/tests/e2e/browser-launch.ts")
const folder = "tests/integration/programs/typescript/rosetta/src/"
const distance = (p,q) => Math.hypot(p.x-q.x,p.y-q.y)
const center = box => ({x:box.x + box.width/2, y:box.y + box.height/2})
const round = x => Math.round(x*1000)/1000
const output=process.argv[2]

async function visit(browser, baseURL, mode) {
  const page=await browser.newPage({...devices["Desktop Chrome"],baseURL,viewport:{width:1600,height:1000}})
  try {
    await arriveAtReadingSize(page)
    await page.goto("/?view=local&node="+folder+"helpers.ts")
    const card=f=>page.locator('#map-container .node-card[data-id="'+folder+f+'.ts"]')
    const pin=(f,s)=>card(f).locator('.symbol-row[data-symbol="'+s+'"] .local-symbol-pin')
    const title=card("helpers").locator(".node-title")
    await card("helpers").waitFor()
    await page.waitForTimeout(500)
    for (const loc of [pin("helpers","format"),card("processor").locator('button[data-symbol-disclosure][data-disclosure-target="connected"], button[data-symbol-disclosure][data-disclosure-target="all"]').first(),pin("processor","run")]) {
      await panIntoView(page,loc)
      await loc.click()
    }
    await localMapSettled(page)
    await panIntoView(page,title)
    const anchor=center(await title.boundingBox())
    const [rate,waitBefore,waitAfter,gate]=mode.split('-').map(Number)
    const cdp=await page.context().newCDPSession(page)
    if (rate>1) await cdp.send('Emulation.setCPUThrottlingRate',{rate})
    await page.evaluate(({folder,gate})=>{
      const start=performance.now()
      const rows=window.rows=[]
      const q=selector=>document.querySelector(selector)
      const sample=(event)=>{
        const container=q("#view-graph.active #graph-svg")
        const label=container?.querySelector(".force-graph-focus:not([hidden])")
        const rect=container?.getBoundingClientRect()
        const box=q('#view-map.active #map-container .node-card[data-id="'+folder+'helpers.ts"] .node-title')?.getBoundingClientRect()
        const layer=q(".perspective-transition")
        const hold=q(".perspective-held")
        const frame={
          t:Math.round(performance.now()-start),event,
          stage:hold?'hold-'+hold.id:layer?"transition":"live",
          disabled:q('button[title="Local Map in 2D"]').disabled,
          progress:layer?Math.round(layer.dataset.progress*1000)/1000:null,
          sphere:label?{x:rect.x+parseFloat(label.style.left),y:rect.y+parseFloat(label.style.top)}:null,
          title:box?{x:box.x+box.width/2,y:box.y+box.height/2}:null,
        }
        rows.push(frame)
        return frame
      }
      const button=q('button[title="Local Map in 2D"]')
      button.addEventListener("click",()=>sample("capture"),{capture:true,once:true})
      button.addEventListener("click",()=>sample("bubble"),{once:true})
      window.sample=sample
      let first=null
      window.forward=new Promise(resolve=>{
        const tick=()=>{
          const v=sample("frame")
          if(v.sphere) first??=v.t
          if(first!==null && v.t-first>500 && !q(".perspective-transition") && (!gate||!v.disabled)){
            sample("forward-end");resolve()
          }else requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
      })
      window.traceReturn=()=>{
        const tick=()=>{
          const v=sample("frame")
          if(!v.title||v.disabled)requestAnimationFrame(tick)
          else window.returned=true
        }
        requestAnimationFrame(tick)
      }
    },{folder,gate})
    await page.getByRole('button',{name:'3D',exact:true}).click()
    await page.evaluate(()=>window.forward)
    if (await page.locator(".force-graph-focus").getAttribute("data-node-id")!==folder+"helpers.ts") throw Error("wrong subject")
    await page.evaluate(async ()=>{
      let prev=window.sample("steady-start").sphere,steady=0
      const start=performance.now()
      await new Promise(resolve=>{
        const tick=()=>{
          const now=window.sample("steady-frame").sphere
          steady=Math.hypot(now.x-prev.x,now.y-prev.y)<0.2?steady+1:0
          prev=now
          if(steady>=4||performance.now()-start>3000)resolve()
          else requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
      })
      window.sample("steady-end")
      window.traceReturn()
    })
    if(waitBefore) await page.waitForTimeout(waitBefore)
    await page.getByRole("button",{name:"2D",exact:true}).click()
    if(waitAfter) await page.waitForTimeout(waitAfter)
    const after=center(await title.boundingBox())
    await page.evaluate(()=>window.sample("box-read"))
    await page.waitForFunction(()=>window.returned)
    await page.waitForTimeout(720)
    const rows=await page.evaluate(()=>{window.sample("settled");return window.rows})
    const at=e=>rows.find(r=>r.event===e)
    const old=at("steady-end"),pressed=at("capture"),mapped=at("bubble")
    const moving=rows.filter(r=>r.title&&r.disabled)
    const to3d=rows.slice(0,rows.indexOf(at('forward-end'))).filter(r=>r.sphere)
    const line=[mode,at('forward-end').stage,old.stage,at("box-read").stage,
      pressed.t-old.t,at("box-read").t-pressed.t,
      ...[old.sphere.x,old.sphere.y,pressed.sphere.x,pressed.sphere.y,mapped.title.x,mapped.title.y,
      distance(old.sphere,after),distance(pressed.sphere,mapped.title),Math.max(...moving.map(r=>distance(pressed.sphere,r.title))),
      Math.max(...to3d.map(r=>distance(anchor,r.sphere))),distance(pressed.sphere,after)].map(round),
      moving.filter(r=>r.stage==='transition').length].join('\t')
    console.log(line)
    const text=['ms\tevent\tstage\tdisabled\tprogress\tsphere-x\tsphere-y\ttitle-x\ttitle-y',...rows.map(r=>[r.t,r.event,r.stage,r.disabled,r.progress,r.sphere?.x,r.sphere?.y,r.title?.x,r.title?.y].map(value=>value??'-').join('\t'))]
    writeFileSync(join(output,mode+'.tsv'),text.join('\n')+'\n')
  } finally {await page.close()}
}

;(async()=>{
  const server=createServer({root:join(root,"dist/explorer"),cache:-1})
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  const baseURL='http://127.0.0.1:'+server.server.address().port
  const browser=await chromium.launch(browserLaunchOptions())
  console.log('mode\tforward-end\tsteady-end\tbox-read\tclick lag\tbox lag\tearly-x\tearly-y\tclick-x\tclick-y\ttitle-x\ttitle-y\told error\ttransfer error\tmax held error\tmax forward error\tlate error\ttransition frames')
  try {
    for (const mode of process.argv.slice(3)) await visit(browser,baseURL,mode)
  } finally {
    await browser.close()
    server.close()
  }
})().catch(e=>{console.error(e);process.exitCode=1})
