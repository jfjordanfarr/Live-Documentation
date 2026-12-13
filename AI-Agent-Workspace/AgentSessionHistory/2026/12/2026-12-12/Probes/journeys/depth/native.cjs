// Exercise the links as delivered and compare the same three files through both native switches.
const {resolve,join}=require('node:path')
const {mkdirSync,writeFileSync}=require('node:fs')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {Time}=require(resolve('scripts/motion-sheet/stepped-clock.ts'))
const {browserLaunchOptions}=require(resolve('tests/e2e/browser-launch.ts'))
const {LOCAL_MAP}=require(resolve('tests/e2e/still-picture.ts'))
const {textBoxes,overlapsAmong,truncations,describeFaults,directoryHandleAudit,cardLayoutHygiene}=require(resolve('tests/e2e/design-audit.ts'))
const [folder,out,widths='1366,390',repo]=process.argv.slice(2)
const faults=[]
async function audit(p,where){
  // tsx emits a name helper around functions inside serialized audit callbacks.
  await p.evaluate(()=>{window.__name ??= fn=>fn})
  const text=await textBoxes(p,LOCAL_MAP.text)
  const issues=describeFaults(overlapsAmong(text),await truncations(p,LOCAL_MAP.text))
  const {checked,...handles}=await directoryHandleAudit(p)
  const {checkedCards,...hygiene}=await cardLayoutHygiene(p)
  console.log(where,text.length,'text boxes',checked,'handles',checkedCards,'cards')
  assert(checkedCards>0&&text.length>0)
  if(issues!=="no faults")faults.push([where,issues])
  for(const [kind,items] of Object.entries({...handles,...hygiene}))if(items.length)faults.push([where,kind,items])
}
async function run(){
  mkdirSync(out,{recursive:true})
  const browser=await chromium.launch(browserLaunchOptions())
  try{
    for(const width of widths.split(',').map(Number)){
      for(const link of ['Sun','Moon','Light','Earlier','Explorer','Proxy',...(repo?['Repository']:[])]){
        const dir=join(out,link+'-'+width)
        mkdirSync(dir,{recursive:true})
        const p=await browser.newPage({viewport:{width,height:width===1366?640:844},hasTouch:width<500,offline:true})
        p.on('pageerror',e=>faults.push(e.message))
        p.on('request',r=>{if(/^https?:/.test(r.url()))faults.push(r.url())})
        p.setDefaultTimeout(16000)
        const shot=name=>p.screenshot({path:join(dir,name+'.jpg'),quality:93})
        const native=['Explorer','Earlier','Proxy','Repository'].includes(link)
        if(native)await p.clock.install()
        if(link==='Repository'){
          await p.goto(pathToFileURL(resolve(repo)).href+'?view=local&node=packages/engine/src/live-docs/graph.ts')
        }else{
          await p.goto(pathToFileURL(resolve(folder,'Start.html')).href)
          if(link==='Sun')await shot('index')
          const anchor=link==='Proxy'?p.locator('a').last():p.locator('a[href^="'+link+'."]').first()
          if(width<500)await anchor.tap()
          else await anchor.click()
        }
        if(link==='Light'){
          await p.waitForFunction(()=>document.querySelector('video')?.readyState>=2)
          const duration=await p.locator('video').evaluate(v=>v.duration)
          assert(duration>=24&&duration<25)
        }else if(!native){
          await p.waitForSelector('#brief[open]')
          assert.equal(await p.evaluate(()=>window.__worldMap.state().theme),link==='Sun'?'light':'dark')
        }else{
          await p.waitForSelector('.node-card')
          // Wait out the initial layout before freezing. A busy graph can spend more than a frame
          // between the clock reads of freeze(). Pause the script clock ahead of time first.
          await p.waitForTimeout(link==='Repository'?3000:600)
          await p.clock.pauseAt(await p.evaluate(()=>Date.now())+1200)
          const time=new Time(p,await p.context().newCDPSession(p))
          await time.freeze()
          await time.move(3600)
          const compare=link==='Earlier'||link==='Explorer'
          if(compare)assert.equal(await p.locator('.pathfind-step-counter').innerText(),'2 / 3')
          await shot('start')
          if(link!=='Earlier')await audit(p,dir+'/start')
          for(const view of ['3D','2D']){
            await p.getByRole('button',{name:view,exact:true}).evaluate(e=>e.click())
            const layer=p.locator('.perspective-transition[data-graph-files]')
            for(let i=0;i<600&&!await layer.count();i++)await time.move(16)
            assert.equal(await layer.count(),1)
            const progress=[]
            for(let i=0;i<130;i++){
              if(!await layer.count())break
              progress.push(Number(await layer.getAttribute('data-progress')))
              if(compare&&width===1366||i%6===0)await shot(view+'-'+i)
              await time.move(32)
            }
            assert(progress.length>0)
            assert.equal(await layer.count(),0)
            await shot(view+'-end')
            await time.move(1500)
            await shot(view+'-rest')
            writeFileSync(join(dir,view+'.json'),JSON.stringify(progress))
          }
          if(link!=='Earlier')await audit(p,dir+'/return')
        }
        console.log(width,link)
        await p.close()
      }
    }
  }finally{await browser.close()}
  assert.deepEqual(faults,[])
}
run().catch(e=>{console.error(e);process.exitCode=1})
