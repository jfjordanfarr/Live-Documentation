// Open from disk with mouse, keyboard or touch. Check doors, heading changes, fixed positions and the chosen file.
const fs=require("node:fs"),assert=require("node:assert/strict")
const {resolve,join}=require("node:path"),{pathToFileURL}=require("node:url")
const {chromium}=require("playwright")
const {browserLaunchOptions}=require(resolve("tests/e2e/browser-launch.ts"))
const [file,dir,widths="1366,390,320"]=process.argv.slice(2)
fs.mkdirSync(dir,{recursive:true})
const issues=[]
async function scene(p){
  return p.evaluate(()=>{
    const panel=document.querySelector("#glass-bar")
    const state=window.__worldMap.state()
    const glass=Array.from(document.querySelectorAll('.w-piece foreignObject'),f=>{
      const {x,y,width,height}=f.getBoundingClientRect()
      const c=f.querySelector("canvas")
      return {id:f.parentElement.dataset.piece,settings:f.dataset.finish,
        files:JSON.parse(f.dataset.points).map(pt=>pt.id),groups:+f.dataset.groups,openings:+f.dataset.openings,
        x:x+width/2,y:y+height/2,width,height, pixels:c.toDataURL().length}
    })
    const tools=Array.from(panel.querySelectorAll('select,button'),el=>el.getBoundingClientRect())
    return {glass,theta:state.theta,phi:state.phi,theme:state.theme,
      outside:tools.filter(r=>r.left<0||r.right>innerWidth||r.bottom>innerHeight).length}
  })
}
async function play(browser,width){
  const narrow=width<600, height=narrow?844:740
  const p=await browser.newPage({viewport:{width,height},offline:true,hasTouch:narrow})
  p.setDefaultTimeout(7000)
  p.on('pageerror',e=>{console.log(e);issues.push(String(e))})
  p.on('console',m=>{if(m.type()==="error"||m.text().includes("interrupted")){console.log(m.text().slice(0,400));issues.push(m.text())}})
  p.on('request',r=>{if(/^https?:/.test(r.url()))issues.push(r.url())})
  const shot=name=>p.screenshot({path:join(dir,width+'-'+name+'.jpg'),quality:94})
  const stop=ms=>p.waitForTimeout(ms)
  const tap=el=>narrow?el.tap():el.click()
  const button=name=>p.locator('#glass-bar button[aria-label="'+name+'"]')
  const system=p.locator('#glass-bar select').first()
  const rows=[]
  try {
    await p.goto(pathToFileURL(resolve(file)).href)
    await p.waitForSelector('#brief[open]')
    await stop(360)
    await shot('opening')
    const glass=p.locator('#brief a[href$="#glass"]')
    if(narrow)await tap(glass)
    else {await glass.focus();await stop(510);await shot("hover");await p.keyboard.press("Enter")}
    await p.waitForSelector('#glass-bar:visible')
    await stop(880)
    const visit=async tag=>{
      if(!narrow)await p.mouse.move(0,0)
      await stop(130)
      await shot(tag)
      const row=await scene(p)
      rows.push({tag,...row})
      if(row.outside)issues.push([tag,width,'controls',row.outside])
      return row
    }
    const opening=await visit('cut')
    console.log(width,opening.glass.map(g=>[g.id,Math.round(g.x),Math.round(g.y),g.files.length,g.pixels]))
    const centre=opening.glass[0]
    assert.equal(centre.id,"gateway");assert.equal(centre.files.length,5)
    assert.equal(opening.glass.length,1)
    const ports=await p.evaluate(()=>Array.from(document.querySelectorAll('.w-door-group[data-piece="gateway"] .w-door'),el=>{
      const r=el.getBoundingClientRect()
      const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('[data-door]')
      return [el.parentElement.dataset.door,hit?.dataset.door]
    }))
    console.log('doors',width,ports)
    for(const [a,b] of ports)if(a!==b)issues.push([width,"port",a,b])
    assert(ports.length>=3)
    if(!process.env.DIRECT){
      for(const name of ["Solid","Panes","Frost","Clear","Cutaway"]){
        await tap(button(name))
        const s=await visit(name)
        if(name==="Solid")assert.equal(s.glass.length,0)
        if(name==="Clear"){
          assert.equal(s.glass.length,7)
          assert.equal(new Set(s.glass.flatMap(g=>g.files)).size,35)
        }
      }
      await p.evaluate(()=>{window.savedCanvas=document.querySelector('.w-piece foreignObject canvas')})
      await stop(350)
      assert(await p.evaluate(()=>document.querySelector('.w-piece foreignObject canvas')===window.savedCanvas))
      for(const [name,b] of [["side","Turn the board by a quarter"],["top","Look down or across"],["dark","Change sky"]]){
        await tap(button(b));await stop(850)
        const row=await visit(name)
        const g=row.glass.find(g=>g.id==="gateway")
        if(!g||Math.hypot(g.x-centre.x,g.y-centre.y)>2)issues.push([width,name,'centre',g?.x,g?.y,centre.x,centre.y])
        assert.deepEqual(g.files,centre.files)
      }
      await tap(button("Look down or across"));await stop(720)
      for(const name of ["portal","sqlserver","contracts",""]){
        await system.selectOption(name)
        await stop(800)
        await visit(name||"board")
      }
      const layout=p.locator('#glass-bar select[aria-label^="Room"]')
      for(const name of ["Frost","Clear"]){
        await tap(button(name));await visit('board-'+name)
      }
      await system.selectOption("portal")
      await stop(800)
      let previous
      for(const gravity of ["free","flow","estate","singles","flow"]){
        await layout.selectOption(gravity)
        const frame=await visit("portal-"+gravity)
        const portal=frame.glass.find(g=>g.id==="portal")
        if(gravity==="flow"){
          if(previous)assert.equal(portal.pixels,previous)
          previous=portal.pixels
        }
      }
      await system.selectOption("")
      await stop(800)
      await tap(button("Cutaway"))
      const focus=p.locator('.w-focus[data-focus="gateway"]')
      await focus.focus();await stop(300);await visit('focus')
      if(!narrow){
        await p.keyboard.press('Enter')
        await stop(740)
        await visit('pinned')
        await p.keyboard.press('Escape')
        await stop(550)
      }
    }
    await system.selectOption("gateway")
    await stop(800)
    await p.evaluate(()=>{
      window.approach=[]
      const record=()=>{
        if(window.beforeHandoff)return
        const pos=window.__worldMap.screenPointOf('gateway')
        const visible=!!document.querySelector('.w-piece[data-piece="gateway"] foreignObject')
        window.approach.push([document.body.dataset.journey||'world',...pos,Number(visible)])
        requestAnimationFrame(record)
      }
      record()
      const observer=new MutationObserver(()=>{
        if(!document.querySelector("#travel-room")?.dataset.threshold)return
        observer.disconnect()
        const ports=document.querySelector('.w-piece[data-piece="gateway"] foreignObject')
        const r=ports.querySelector("canvas").getBoundingClientRect()
        window.beforeHandoff=JSON.parse(ports.dataset.points).map(({id,x,y})=>({id,
          x:r.x+r.width*(.5+x/160), y:r.y+r.height*(.5+y/160)
        }))
      })
      observer.observe(document.body,{subtree:true,attributes:true,attributeFilter:["data-threshold"]})
    })
    await tap(button("Go inside"))
    await p.waitForFunction(()=>window.beforeHandoff!=null)
    await shot("threshold")
    await stop(590)
    await shot("early")
    await p.waitForFunction(()=>!document.body.hasAttribute('data-journey')&&!!document.querySelector('#map-container .node-card'),null,{timeout:13500})
    await stop(880);await shot('inside')
    const path=await p.evaluate(()=>window.approach)
    fs.writeFileSync(join(dir,width+"-approach.tsv"),path.map(row=>[width,...row.map(x=>typeof x==="string"?x:+x.toFixed(2))].join("\t")).join("\n")+"\n")
    console.log('largest board step',width,Math.max(...path.slice(1).map(([,x,y],i)=>Math.hypot(x-path[i][1],y-path[i][2]))))
    const before=path.filter(([stage])=>stage==="outside")
    assert(before.length>1)
    assert(path.every(row=>row[3]===1),"interior stays visible")
    assert(before.every(([,x,y])=>Math.hypot(x-path[0][1],y-path[0][2])<1),"route strip does not displace the room")
    const firstImage=await p.evaluate(()=>window.beforeHandoff)
    const live=JSON.parse(await p.locator("#travel-room").getAttribute("data-threshold"))
    const drift=firstImage.map(f=>{
      const here=live.find(l=>l.id===f.id)
      return [f.id,...[f.x,f.y,here.x,here.y,Math.hypot(f.x-here.x,f.y-here.y)].map(n=>+n.toFixed(2))]
    })
    fs.writeFileSync(join(dir,width+"-handoff.tsv"),drift.map(row=>[width,...row].join("\t")).join("\n")+"\n")
    console.log("threshold",width,drift.map(r=>r.at(-1)))
    assert(drift.length===5&&drift.every(row=>row.at(-1)<1),"same five centres at the threshold")
    const ids=await p.locator('#map-container .node-card').evaluateAll(els=>els.map(e=>e.dataset.id))
    assert(ids.length&&ids.every(id=>centre.files.includes(id)),ids)
    console.log("entered",width,ids)
    await tap(p.locator("#brief-open"))
    await p.waitForSelector('#brief[open]')
  }catch(err){
    await shot("failure")
    console.error(String(err).slice(0,500))
    issues.push(String(err))
  }finally{
    fs.writeFileSync(join(dir,width+".json"),JSON.stringify(rows,null,2))
    await p.close()
  }
}
async function check(){
  const browser=await chromium.launch(browserLaunchOptions())
  try{for(const w of widths.split(","))await play(browser,Number(w))}
  finally{await browser.close()}
  assert.deepEqual(issues,[])
}
check().catch(e=>{console.error(e);process.exitCode=1})
