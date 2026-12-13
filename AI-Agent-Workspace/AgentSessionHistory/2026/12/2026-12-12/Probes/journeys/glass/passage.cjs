// Move both animation clocks. Follow the real file labels through the fold, including the settled Mirror setting.
const {join,resolve}=require('node:path')
const {mkdirSync,writeFileSync}=require('node:fs')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {browserLaunchOptions}=require(resolve('tests/e2e/browser-launch.ts'))
const {Time}=require(resolve('scripts/motion-sheet/stepped-clock.ts'))
const [file,dir,settings="free,flow,bank,match,bank-mirror,match-mirror",movie]=process.argv.slice(2)
const issues=[]
async function visit(browser,choice){
  const [mode,mirror]=choice.split("-")
  const folder=join(dir,choice)
  mkdirSync(folder,{recursive:true})
  const p=await browser.newPage({offline:true,viewport:{width:1366,height:640}})
  p.on('pageerror',e=>{console.error(e.message);issues.push(e.message)})
  p.on('console',m=>{if(m.type()==="error"||m.text().includes("interrupted"))issues.push(m.text())})
  p.on('request',r=>{if(/^https?:/.test(r.url()))issues.push(r.url())})
  const shot=id=>p.screenshot({path:join(folder,String(id).padStart(3,'0')+'.png')})
  const click=s=>p.evaluate(s=>document.querySelector(s).click(),s)
  const next=()=>click('[data-step="1"]')
  try{
    await p.clock.install()
    await p.goto(pathToFileURL(resolve(file)).href)
    await p.waitForSelector('#brief[open]')
    const time=new Time(p,await p.context().newCDPSession(p))
    await time.freeze()
    await click('#brief a[href$="#glass"]')
    await time.move(680)
    await p.evaluate(mode=>{
      const sel=document.querySelector(mode==="bank"||mode==="match"?'#glass-bar select[aria-label^="View"]':'#glass-bar select[aria-label^="Room"]')
      sel.value=mode;sel.dispatchEvent(new Event('change'))
    },mode)
    await click('#brief-open')
    await time.move(600)
    await click('#brief a[href$="#payment"]')
    await time.move(5350)
    for(let i=0;i<2;i++){await next();await time.move(1296)}
    if(mirror){
      const flip=p.getByRole("button",{name:"Mirror the map",exact:true})
      await flip.evaluate(el=>el.click())
      await time.move(1600)
    }
    await time.move(1600)
    assert.equal(await p.locator('.pathfind-step-counter').innerText(),'3 / 23')
    const rows=[],delay=movie?32:80
    let i=0
    for(;i<Math.ceil(10500/delay);i++){
      if(i===1)await next()
      const datum=await p.evaluate(()=>{
        const layer=document.querySelector(".perspective-transition")
        const room=document.querySelector('#travel-room')
        const tags=Array.from(layer?.querySelectorAll(".force-graph-label[data-node-id]")||[]).map(el=>{
          const b=el.getBoundingClientRect()
          const {opacity,visibility}=getComputedStyle(el)
          return {id:el.dataset.nodeId,x:b.x+b.width/2,y:b.y+b.height/2,a:+opacity,
            shown:visibility==="visible"&&+opacity>.25&&b.left>=0&&b.right<=innerWidth&&b.top>=0&&b.bottom<=innerHeight}
        })
        const stage=document.body.dataset.journey||'rest'
        let paired
        if(room?.dataset.threshold&&+room.dataset.travel<=.28&&(stage==='arrival'||stage==='departure')){
          const shell=document.querySelector('.w-piece[data-piece="'+room.dataset.system+'"] foreignObject')
          const r=shell.querySelector('canvas').getBoundingClientRect()
          const projected=JSON.parse(room.dataset.threshold)
          paired=JSON.parse(shell.dataset.points).map(({id,x,y})=>{
            const point=projected.find(n=>n.id===id)
            return [id,Math.hypot(r.x+r.width*(.5+x/160)-point.x,r.y+r.height*(.5+y/160)-point.y)]
          })
        }
        return {stage,paired,file:room?.dataset.file,
          mode:room?.dataset.mode,aim:JSON.parse(room?.dataset.bearing||'null'),tags,
          step:parseInt(document.querySelector('.pathfind-step-counter').innerText)}
      })
      rows.push(datum)
      if(movie||i%4===0||rows[i-1]?.stage!==datum.stage)await shot(i)
      if(i>35&&rows.slice(-4).every(r=>r.stage==="rest"))break
      await time.move(delay)
    }
    const phases=rows.filter((r,i)=>rows[i-1]?.stage!==r.stage).map(r=>r.stage)
    writeFileSync(join(folder,'states.json'),JSON.stringify(rows))
    assert.equal(phases.join(" "),'rest fold departure look outside look arrival fold rest')
    assert.equal(rows.at(-1).step,4)
    const aligned=rows.filter(r=>r.paired)
    assert(aligned.length>=8)
    for(const r of aligned){
      assert.equal(r.paired.length,r.stage==="arrival"?5:11)
      assert(r.paired.every(([,distance])=>distance<1),JSON.stringify(r.paired))
    }
    const labels=[]
    for(const part of ["Portal","Gateway"]){
      const section=rows.filter(r=>r.stage==='fold'&&r.file.startsWith(part))
      assert(section.length>=16)
      const {aim,mode:m}=section[0]
      assert.equal(m,mode)
      const seen=new Map()
      for(const {tags} of section)for(const tag of tags){
        if(!seen.has(tag.id))seen.set(tag.id,[])
        seen.get(tag.id).push(tag)
      }
      for(const [id,steps] of seen){
        const point=steps[0],end=steps.at(-1),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
        const lengths=steps.slice(1).map((n,i)=>dist(n,steps[i]))
        labels.push([choice,id,section.length,steps.filter(s=>s.shown).length,aim.turn,aim.bank,
          point.x,end.x,point.y,end.y,dist(point,end),lengths.reduce((a,b)=>a+b,0),Math.max(...lengths)
        ].map(v=>typeof v==="number"?+v.toFixed(1):v).join("\t"))
      }
    }
    assert(labels.length>=4)
    writeFileSync(join(folder,'labels.tsv'),labels.join("\n")+"\n")
    console.log(choice,rows.length,labels.length)
  }catch(e){await shot("failure");throw e}
  finally{await p.close()}
}
async function main(){
  const browser=await chromium.launch(browserLaunchOptions())
  try{for(const key of settings.split(","))await visit(browser,key)}
  finally{await browser.close()}
  assert.deepEqual(issues,[])
}
main().catch(e=>{console.error(e);process.exitCode=1})
