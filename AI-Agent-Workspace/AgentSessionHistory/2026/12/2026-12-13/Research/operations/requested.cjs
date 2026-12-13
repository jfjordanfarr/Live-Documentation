// Compare the question a colleague opened with the actual strip, rows and wires, then repeat in reverse.
const {chromium}=require('playwright'),{resolve,join}=require('path'),fs=require('fs'),{pathToFileURL}=require('url')
const {browserLaunchOptions}=require(resolve('tests/e2e/browser-launch.ts'))
const {localMapStill}=require(resolve('tests/e2e/still-picture.ts'))
const {pathAddress}=require(resolve('tests/e2e/search-bar.ts'))
const {retainedKey}=require(resolve('packages/explorer/src/client/views/retained-state.ts'))
const [html,output]=process.argv.slice(2)
const portal='Portal/Controllers/PaymentsController.cs', globals='Portal/App_Code/Globals.cs'
const gateway='Gateway/Web.config', hub='Hub/App.config'
const live='net.tcp://hub.onprem.example:8731/PaymentHub', staging='PaymentService.Consumer.Staging'
const cases=[
 ['get',portal,'Get',globals,'PaymentsEnabled'],
 ['reverse',globals,'PaymentsEnabled',portal,'Get'],
 ['post',portal,'Post',globals,'PaymentsEnabled'],
 ['pair',portal,'Get',globals,'PaymentsEnabledKey'],
 ['stale',globals,'PaymentsEnabled',portal,'get'],
 ['staging',gateway,'*',hub,staging],
 ['environment',gateway,'Gateway.Environment',hub,live],
 ['staging-reverse',hub,staging,gateway,'PaymentHub']
]
;(async()=>{const b=await chromium.launch(browserLaunchOptions())
try{for(let [name,src,sym,dest,at] of cases){
 const p=await b.newPage({offline:true,viewport:{width:1366,height:640}})
 p.on('pageerror',e=>{throw e})
 p.on('request',r=>{if(/^https?:/.test(r.url()))throw Error(r.url())})
 const pin={nodeId:src,symbol:sym}
 const link=pathAddress(pathToFileURL(resolve(html)).href,src,{kind:'file',nodeId:dest,symbol:at},src,{pinSet:{entries:[pin]},retentionOrder:[retainedKey({kind:'pin',pin})]})
 await p.goto(link)
 await p.waitForSelector('#map-container .node-card')
 await localMapStill(p)
 async function record(label) {
   const report=await p.evaluate(()=>[
     document.querySelector('#pathfind-status').innerText,
     document.querySelector('#pathfind-path').innerText.replace(/\n/g,' '),
     [...document.querySelectorAll('#map-container .node-card .symbol-row')].filter(el=>el.querySelector('.symbol-label-text')?.getBoundingClientRect().width>0).map(el=>{
       const text=el.querySelector('.symbol-label-text')
       const at=text.getBoundingClientRect()
       return [el.dataset.symbol,el.classList.contains('symbol-pinned-named')?'asked':'',Math.round(at.x),Math.round(at.y),Math.round(at.width),Math.round(at.height)].join(',')
     }).join(' '),
     [...document.querySelectorAll('#map-connections .connection-path')].map(e=>[e.dataset.sourceSymbol,e.dataset.targetSymbol].join('=>')).join(' ')
   ])
   await p.screenshot({path:join(output,label+'.jpg'),quality:95})
   fs.writeFileSync(join(output,label+'.link'),new URL(link).search+'\n')
   console.log([label,...report].join('\t'))
 }
 await record(name)
 if (name==='get') {
    await p.getByRole('button',{name:'Mirror the map',exact:true}).click()
    await localMapStill(p)
    await record('mirror')
    await p.locator('#search-destination-clear').click()
    await localMapStill(p)
    await record('clear')
 }
 await p.close()
}}finally{await b.close()}})()
