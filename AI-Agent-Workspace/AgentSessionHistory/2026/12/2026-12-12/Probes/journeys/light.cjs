// Measure actual pixels in the same room at the same camera stop as only its count of openings changes.
const {chromium}=require("playwright")
const {join,resolve}=require("node:path")
const {pathToFileURL}=require("node:url")
const fs=require("node:fs")
const assert=require("node:assert/strict")
const {browserLaunchOptions}=require(resolve("tests/e2e/browser-launch.ts"))
const [file,folder] = process.argv.slice(2)
fs.mkdirSync(folder,{recursive:true})

async function run(){
 const browser=await chromium.launch(browserLaunchOptions())
 const errors=[]
 try{
  const p=await browser.newPage({viewport:{width:960,height:720},offline:true})
  p.on("pageerror",e=>errors.push(e.message))
  p.on("request",r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
  p.on("console",m=>{if(m.text().includes("Guided trip interrupted"))errors.push(m.text())})
  p.setDefaultTimeout(10000)
  await p.clock.install()
  await p.goto(pathToFileURL(resolve(file)).href)
  const enter=()=>p.evaluate(()=>document.querySelector('#brief a[href$="#hub"]').click())
  const reopen=async()=>{
    await p.clock.runFor(1100)
    await p.evaluate(()=>document.querySelector("#brief-open").click())
    await p.clock.runFor(500)
  }
  await p.waitForSelector('#brief[open]')
  const {Time}=require(resolve('scripts/motion-sheet/stepped-clock.ts'))
  const time=new Time(p,await p.context().newCDPSession(p))
  await time.freeze()
  await enter()
  await p.clock.runFor(2304)
  await reopen()
  const rows=[]
  let reference
  for(const theme of ["light","dark"]){
    await p.evaluate(theme=>window.__worldMap.theme(theme),theme)
    let prev
    for(const doors of [0,1,null,3,12]){
      await p.evaluate(n=>{
        const room=document.getElementById("travel-room")
        if(n===null)delete room.dataset.overrideDoors
        else room.dataset.overrideDoors=n
      },doors)
      await enter()
      await p.clock.runFor(1200)
      for(let n=0;n<75;n++){
        const done=await p.evaluate(()=>document.body.dataset.journey==="arrival" && +document.querySelector("#travel-room").dataset.travel>=.97)
        if(done)break
        await p.clock.runFor(16)
      }
      const shot=await p.evaluate(()=>{
        const room=document.getElementById("travel-room")
        const {left:x,top:y,width,height}=room.getBoundingClientRect()
        const labels=Array.from(room.querySelectorAll(".force-graph-label"),label=>{
          const b=label.getBoundingClientRect()
          return [label.textContent,Math.round(b.left),Math.round(b.top)]
        })
        const {system,file,doors,openings,ground,ambient,sky,travel}=room.dataset
        return {system,file,doors:+doors,openings:+openings,ground,ambient:+ambient,sky,travel:+travel,clip:{x,y,width,height},labels}
      })
      assert.equal(shot.file,"Hub/App.config")
      assert.equal(shot.openings,2)
      assert.equal(shot.doors,doors??2)
      assert.equal(shot.sky,theme==="light"?"sun":"moon")
      assert(shot.travel>=.97 && shot.clip.width===960 && shot.clip.height>0, JSON.stringify(shot))
      reference??=shot.labels
      assert.deepEqual(shot.labels,reference)
      const name=shot.sky+"-"+shot.doors+".png"
      const image=await p.screenshot({path:join(folder,name),clip:shot.clip})

      const meanY=await p.evaluate(async base64=>{
        const bytes=Uint8Array.from(atob(base64),ch=>ch.charCodeAt(0))
        const image=await createImageBitmap(new Blob([bytes],{type:"image/png"}))
        const c=new OffscreenCanvas(image.width,image.height).getContext("2d")
        c.drawImage(image,0,0)
        const {data}=c.getImageData(0,0,image.width,image.height)
        const linear=Array.from({length:256},(_,i)=>i<=10?i/255/12.92:((i/255+.055)/1.055)**2.4)
        let sum=0
        for(let i=0;i<data.length;i+=4)sum+=.2126*linear[data[i]]+.7152*linear[data[i+1]]+.0722*linear[data[i+2]]
        return +(sum/(data.length/4)).toFixed(6)
      },image.toString("base64"))
      console.log(name,shot.ground,shot.ambient.toFixed(3),meanY)
      if(prev)assert(meanY>prev)
      prev=meanY
      rows.push({...shot,meanY})
      fs.writeFileSync(join(folder,"light.json"),JSON.stringify(rows,null,2)+"\n")
      await reopen()
    }
  }
  assert.deepEqual(errors,[])
 } finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
