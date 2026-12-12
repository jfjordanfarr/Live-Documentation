// Replay ordinary mouse clicks from the questions to step four. Make the mouse visible in the recording.
const {chromium}=require('playwright')
const {browserLaunchOptions}=require(require('node:path').resolve('tests/e2e/browser-launch.ts'))
const {pathToFileURL}=require('node:url')
const {resolve,join}=require('node:path')
const fs=require('node:fs'), assert=require('node:assert/strict')
const [file,dir,...sizes]=process.argv.slice(2)
const errors=[]
async function run(){
  fs.mkdirSync(dir,{recursive:true})
  const browser=await chromium.launch(browserLaunchOptions())
  try{
    for(const size of sizes){
      const [dimensions,action]=size.split('-')
      const [width,height]=dimensions.split('x').map(Number)
      const movie=size==='1280x800'||action==='zoom'
      const viewport={width,height}
      const p=await browser.newPage({offline:true,viewport,...(movie?{recordVideo:{dir,size:viewport}}:{})})
      p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
      p.on('pageerror',e=>errors.push(e.message))
      p.setDefaultTimeout(13000)
      const wait=ms=>p.waitForTimeout(ms)
      await p.goto(pathToFileURL(resolve(file)).href)
      const question=p.locator('#brief a[href$="#payment"]'),next=p.locator('[data-step="1"]')
      await question.waitFor()
      await p.evaluate(show=>{
        const seen=window.seen=[]
        let layer
        const tick=()=>{
          const el=document.querySelector('.perspective-transition')
          if(el&&el!==layer){
            const ids=JSON.parse(el.dataset.fromCells||"[]")
            seen.push({file:document.getElementById('travel-room').dataset.file,ids,at:Math.round(performance.now())})
          }
          layer=el
          requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
        if(!show)return
        const point=document.createElement('div')
        point.style.cssText='position:fixed;width:28px;height:28px;transform:translate(-50%,-50%);border:3px solid #ffda79;border-radius:50%;box-shadow:0 0 0 1px #17110c;pointer-events:none;z-index:2147483647;'
        const place=e=>{
          const top=document.querySelector('dialog[open]')||document.body
          if(point.parentNode!==top)top.append(point)
          point.style.left=e.clientX+'px'
          point.style.top=e.clientY+'px'
        }
        document.addEventListener('pointermove',place,true)
        document.addEventListener('pointerdown',()=>point.style.background='#ffda79',true)
        document.addEventListener('pointerup',()=>point.style.background='transparent',true)
        document.addEventListener('close',()=>document.body.append(point),true)
      },movie)
      const press=async loc=>{
        if(movie){
          const r=await loc.boundingBox()
          await p.mouse.move(r.x+r.width/2,r.y+r.height/2,{steps:22})
          await wait(590)
        }
        await loc.click({delay:movie?145:0})
      }
      const landed=async n=>{
        await wait(160)
        await p.waitForFunction(n=>!document.body.dataset.journey&&document.querySelector('.pathfind-step-counter')?.innerText===n+' / 23',n)
        await wait(movie?1150:800)
      }
      if(movie)await wait(920)
      await press(question)
      await landed(1)
      await press(next)
      await landed(2)
      await press(next)
      await landed(3)
      const coordinates=async()=>p.evaluate(()=>{
        const area=document.getElementById('view-map').getBoundingClientRect()
        const circles=[...document.querySelectorAll('.local-handle-cells [data-cell-file^="Portal/"]')]
        return {frame:[area.left,area.top,area.right,area.bottom],xy:circles.map(el=>{
          const r=el.getBoundingClientRect()
          return [Math.round(r.left+r.width/2),Math.round(r.top+r.height/2)]
        })}
      })
      let dots=await coordinates()
      const heights=[]
      if(action==='zoom'){
        for(let i=0;i<6;i++){
          const top=Math.min(...dots.xy.map(v=>v[1]))
          heights.push(top)
          if(top>dots.frame[1]+32)break
          await press(p.locator('#controls [data-zoom="out"]'))
          await wait(550)
          dots=await coordinates()
        }
      }
      if(action==='drag'){
        await p.mouse.move(width/2+180,dots.frame[1]+40)
        await p.mouse.down()
        await p.mouse.move(width/2+180,dots.frame[1]+145,{steps:18})
        await wait(200)
        await p.mouse.up()
        await wait(650)
        dots=await coordinates()
      }
      await p.screenshot({path:join(dir,size+'.jpg'),quality:94})
      if(movie&&dots.xy[0]){
        const [x,y]=dots.xy[0]
        await p.mouse.move(x-27,y,{steps:25})
        await wait(1550)
      }
      await press(next)
      await landed(4)
      const seen=await p.evaluate(()=>window.seen)
      const row={size,...dots,folds:seen.map(r=>[r.file,r.ids.length])}
      console.log(JSON.stringify(row))
      fs.writeFileSync(join(dir,size+'.json'),JSON.stringify({dots,seen,heights}))
      const video=p.video()
      await p.close()
      if(video)await video.saveAs(join(dir,action?'Short.webm':'Walk.webm'))
    }
    assert.deepEqual(errors,[])
  } finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
