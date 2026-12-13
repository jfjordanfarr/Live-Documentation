// Shoot two finishes from the same board at the same instant. Track the visible files through the turn.
const {join,resolve}=require('node:path')
const {mkdirSync,writeFileSync}=require('node:fs')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {browserLaunchOptions}=require(resolve('tests/e2e/browser-launch.ts'))
const {Time}=require(resolve('scripts/motion-sheet/stepped-clock.ts'))
const [file,dir]=process.argv.slice(2)
async function record(){
  mkdirSync(dir,{recursive:true})
  const browser=await chromium.launch(browserLaunchOptions())
  const issues=[]
  try{
    const p=await browser.newPage({offline:true,viewport:{width:740,height:640}})
    p.on('pageerror',e=>issues.push(e.message))
    p.on('console',m=>{if(m.type()==="error"||m.text().includes("interrupted"))issues.push(m.text())})
    p.on('request',r=>{if(/^https?:/.test(r.url()))issues.push(r.url())})
    const click=name=>p.locator('#glass-bar button[aria-label="'+name+'"]').evaluate(b=>b.click())
    const select=name=>p.evaluate(name=>{
      const subject=document.querySelector('#glass-bar select')
      subject.value=name
      subject.dispatchEvent(new Event('change'))
    },name)
    await p.clock.install()
    await p.goto(pathToFileURL(resolve(file)).href)
    await p.waitForSelector('#brief[open]')
    const time=new Time(p,await p.context().newCDPSession(p))
    await time.freeze()
    await p.locator('#brief a[href$="#glass"]').evaluate(el=>el.click())
    await time.move(800)
    let id=0
    const rows=['frame\ttheta\tphi\ttheme\tsubject\tcx\tcy\tfiles\tstage']
    const held=[]
    const capture=async (count,move=true)=>{
      for(let i=0;i<count;i++){
        if(move)await time.move(32)
        const shot=s=>p.screenshot({path:join(dir,s+String(id).padStart(3,'0')+'.png')})
        const values=()=>p.evaluate(()=>{
          const w=window.__worldMap, {theta,phi,theme}=w.state()
          const who=document.querySelector('#glass-bar select').value
          const el=document.querySelector('.w-piece[data-piece="'+who+'"] foreignObject')
          const r=el?.getBoundingClientRect()
          return [theta,phi,theme,who,r?r.left+r.width/2:null,r?r.top+r.height/2:null,el?.dataset.points||'',document.body.dataset.journey||'world']
        })
        await click('Frost')
        const a=await values()
        await shot('f')
        await click('Cutaway')
        const b=await values()
        assert.deepEqual(b,a)
        await shot('c')
        rows.push([id,...a.slice(0,6).map(x=>typeof x==="number"?x.toFixed(3):x),a[6]?JSON.parse(a[6]).length:'',a[7]].join('\t'))
        if(!move)break
        id++
      }
      if(!move){held.push([id,count]);id++}
    }
    const pause=n=>capture(n,false)
    await pause(30)
    for(const button of ['Turn the board by a quarter','Look down or across']){
      await click(button)
      await capture(18)
      await pause(15)
    }
    await click('Change sky')
    await time.move(600)
    await pause(24)
    await click('Look down or across')
    await capture(18)
    await select('portal')
    await capture(19)
    await pause(24)
    await click('Turn the board by a quarter')
    await capture(18)
    await pause(20)
    writeFileSync(join(dir,'orbit.tsv'),rows.join('\n')+'\n')
    writeFileSync(join(dir,'holds.json'),JSON.stringify(held))
    for(const [a,b] of [[0,57],[77,id-1]]){
      const region=rows.slice(a+1,b+2).map(r=>r.split('\t').slice(4,8))
      for(const [who,x,y,n] of region){
        assert.equal(who,a===0?'gateway':'portal')
        assert.equal(+n,a===0?5:11)
        assert(Math.hypot(x-region[0][1],y-region[0][2])<2,JSON.stringify([who,x,y,region[0]]))
      }
    }
    assert.deepEqual(issues,[])
    console.log(id,held)
  }finally{await browser.close()}
}
record().catch(e=>{console.error(e);process.exitCode=1})
