// Control on the ordinary Explorer. Follow one pinned controller through both arrangements and back.
const {resolve,join}=require('node:path')
const {mkdirSync}=require('node:fs')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const {browserLaunchOptions}=require(resolve('tests/e2e/browser-launch.ts'))
const {observeGraph,renderedNodes}=require(resolve('tests/e2e/force-graph-observation.ts'))
const {DEFAULT_SNAPSHOT,compressSnapshot}=require(resolve('packages/explorer/src/client/persistence/compressed-url-state'))
const id='Gateway/Controllers/PaymentsController.cs'
const code=compressSnapshot({...DEFAULT_SNAPSHOT,localLayout:'flow',spatialLayout:'flow',selectedNodeId:id,
  pinSet:{entries:[{nodeId:id,symbol:'*'}]},retentionOrder:[id]})
const out=process.argv[2]
mkdirSync(out,{recursive:true})
async function run(){
  const browser=await chromium.launch(browserLaunchOptions())
  const errors=[]
  try {
    const p=await browser.newPage({viewport:{width:1280,height:800},offline:true})
    p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
    p.on('pageerror',e=>errors.push(e.message))
    p.setDefaultTimeout(8000)
    const button=name=>p.getByRole('button',{name,exact:true})
    // The TS runner emits this name helper into the observer passed to Playwright.
    await p.addInitScript(()=>{window.__name=fn=>fn})
    await observeGraph(p)
    const address='dist/Branches/Estate.html?'+new URLSearchParams({s:code})
    console.log(address)
    await p.goto(new URL(address,pathToFileURL(resolve('index.html'))).href)
    await p.waitForSelector('.node-card')
    let cards
    for(const [i,action] of ['','Structure','Flow','3D','Structure','2D'].entries()){
      if(action)await button(action).click()
      await p.waitForTimeout(2100)
      const dimension=await button('2D').getAttribute('aria-pressed')==='true'?'2D':'3D'
      const layout=await button('Flow').getAttribute('aria-pressed')==='true'?'Flow':'Structure'
      const label=i+'-'+dimension+'-'+layout
      if(process.argv.includes('--fit')){
        await button('Fit current scope').click()
        await p.waitForTimeout(1100)
      }
      await p.screenshot({path:join(out,label+'.jpg'),quality:90})
      const names=dimension==='2D'?await p.locator('#map-container .node-card').evaluateAll(cards=>cards.map(n=>n.dataset.id)):
        (await renderedNodes(p)).filter(n=>n.opacity>0).map(n=>n.id)
      const inside=dimension==='2D'?await p.evaluate(()=>{
        const box=document.querySelector('#view-map').getBoundingClientRect()
        return [...document.querySelectorAll('#map-container .node-card .node-title')].filter(t=>{
          const r=t.getBoundingClientRect()
          return r.right<=box.right&&r.left>=box.left&&r.top>=box.top&&r.bottom<=box.bottom
        }).length
      }):'-'
      console.log(label,inside,names.sort().join(' '))
      if(dimension==='2D'){
        cards??=names
        assert.deepEqual(names,cards)
      }
      assert(names.includes(id))
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
