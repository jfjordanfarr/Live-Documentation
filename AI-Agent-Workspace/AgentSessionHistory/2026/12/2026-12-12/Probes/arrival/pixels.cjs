/** Compare 2D text at rest and camera movement on the path to the layout worker. See steps.md. */
const {chromium}=require('playwright'),fs=require('node:fs'),http=require('http-server')
const root=process.cwd()+'/'
const {browserLaunchOptions}=require(root+'tests/e2e/browser-launch.ts')
const {localMapStill}=require(root+'tests/e2e/still-picture.ts')
const {pathAddress}=require(root+'tests/e2e/search-bar.ts')
const {Time}=require(root+'scripts/motion-sheet/stepped-clock.ts')
const dir=process.argv[2],kind=process.argv[3]
if(!dir || !['base','after'].includes(kind))throw Error('Pass an output folder followed by base or after.')
fs.mkdirSync(dir,{recursive:true})
;(async()=>{
 const server=http.createServer({root:root+'dist/explorer',cache:-1})
 const origin='http://127.0.0.1:9374/'
 await new Promise(r=>server.listen(9374,'127.0.0.1',r))
 const browser=await chromium.launch(browserLaunchOptions())
 try{
 for(const factor of [1,1.25,1.5,2]){
  const name=kind+'-'+factor
  const p=await browser.newPage({viewport:{width:1280,height:800},deviceScaleFactor:factor})
  p.setDefaultTimeout(6000)
  await p.addInitScript('globalThis.__name=x=>x')
  p.on('pageerror',e=>console.error(name,e))
  const cdp=await p.context().newCDPSession(p);await p.clock.install();await cdp.send('Animation.enable')
  const client='packages/explorer/src/client/',lv=client+'views/localView/',start=client+'index.ts'
  await p.goto(pathAddress(origin,start,{kind:'file',nodeId:lv+'layout-worker.ts'},start,{localLayout:'flow',pathStep:{index:3,nodeId:lv+'branch-renderer.ts'}}))
  await p.locator('.node-card [aria-current="step"]').waitFor();await localMapStill(p)
  const freeze=new Time(p,cdp);await freeze.freeze()
  const data=[]
  const record=async(tag)=>{
    const row=await p.evaluate(tag=>{
      const vp=document.getElementById('map-viewport'),matrix=new DOMMatrix(getComputedStyle(vp).transform)
      const title=document.querySelector('.node-card [aria-current="step"]')
      return [tag,title.textContent.trim(),matrix.e,matrix.f,matrix.a,document.getElementById('map-container').dataset.camera??'idle']
    },tag)
    data.push(row)
    return row
  }
  const step=async(tag,action,ms)=>{
   if(action)await p.evaluate(action=>document.querySelector('button[aria-label="'+action+' hop in path"]').click(),action)
   for(let at=16;at<=ms;at+=16){await freeze.move(16);await record(tag+at)}
  }
  await record('initial')
  await p.screenshot({path:dir+'/'+name+'.png',clip:{x:700,y:165,width:335,height:295}})
  await step('next','Next',672)
  await step('prev','Previous',672)
  await step('interrupted','Next',112)
  await step('return','Previous',672)
  // Sub-pixel trackpad panning and a slow wheel zoom at reading size.
  const wheel=(dx,dy)=>p.evaluate(({dx,dy})=>document.getElementById('view-map').dispatchEvent(new WheelEvent('wheel',{clientX:640,clientY:400,deltaX:dx,deltaY:dy,cancelable:true,bubbles:true})),{dx,dy})
  for(let i=0;i<6;i++){await wheel(.2,0);await freeze.move(16);await record('wheel'+i)}
  for(let i=0;i<8;i++){await wheel(0,-1);await freeze.move(16);await record('zoom'+i)}
  await step('end',null,336)
  fs.writeFileSync(dir+'/'+name+'.json',JSON.stringify(data))
  console.log(name, [0,...['next672','prev672','return672','wheel5','end336'].map(t=>data.findIndex(x=>x[0]===t))].map(i=>data[i].slice(2,5)))
  const baseline=dir+'/base-'+factor+'.json'
  if(kind==='after' && fs.existsSync(baseline)){
    const base=JSON.parse(fs.readFileSync(baseline,'utf8'))
    const delta=data.map((row,i)=>[2,3].map(n=>(row[n]-base[i][n])*factor))
    const motion=delta.flatMap((row,i)=>row.map((value,n)=>i ? value-delta[i-1][n] : 0))
    console.log('Maximum change in position and travel per sample (device px)',Math.max(...delta.flat().map(Math.abs)),Math.max(...motion.map(Math.abs)))
  }
  await p.close()
 }
 }finally{await browser.close();server.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
