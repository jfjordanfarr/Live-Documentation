// Count ongoing work from the previous map after adding a second folder to the scanner.
const {chromium} = require(process.cwd() + '/node_modules/playwright'), path = require('node:path'), {pathToFileURL} = require('node:url');
(async () => {
const b=await chromium.launch();
try {
const p=await b.newPage({viewport:{width:1366, height:768}});
p.setDefaultTimeout(17000);
p.on("pageerror", e=> console.log("Page error",e.message));
await p.addInitScript(()=>{
 const run=requestAnimationFrame.bind(window), ids=new Map(), kept=new Map(), before=new Map();
 let original;
 window.requestAnimationFrame=fn=>{
   original??=document.getElementById("graph-svg");
   if(original && original.isConnected && !ids.has(fn)){
     ids.set(fn,ids.size+1);
     before.set(fn,0);
   }
   return run(now=>{
     if(ids.has(fn)){
       if(original.isConnected) before.set(fn,before.get(fn)+1);
       else kept.set(fn,(kept.get(fn)||0)+1)
     }
     fn(now)
   });
 };
 window.previousView=()=>({connected:original?.isConnected,kept:[...kept].filter(x=>x[1]>1).map(([f,n])=>({name:f.name,id:ids.get(f),before:before.get(f),after:n}))})
});
const c=await p.context().newCDPSession(p);
async function listeners(phase) {
 const report={};
 for(const expression of ["window","document"]) {
 const {result:{objectId}}=await c.send("Runtime.evaluate",{expression});
 const {listeners}=await c.send("DOMDebugger.getEventListeners",{objectId});
 report[expression]=Object.fromEntries(["pointerup","pointercancel","blur","visibilitychange","keydown","wheel"].map(k=>[k,listeners.filter(l=>l.type===k).length]));
 }
 console.log(phase,JSON.stringify(report),JSON.stringify(await p.evaluate(()=>window.previousView())));
}
await p.goto(pathToFileURL(path.resolve('dist/scanner/live-documentation-scanner.html')).href);
for(const folder of ['Portal','Gateway']){
 await p.setInputFiles(folder==='Portal'?'#scanner-folder-input':'#scanner-add-folder-input',path.resolve('tests/integration/programs/csharp/estate',folder));
 await p.waitForSelector('#scanner-leave-out[data-walk=ended]');
 await p.click('#scanner-start-scan');
 await p.waitForFunction(()=>window.__liveDocsScanner?.state==='explorer');
 await p.waitForTimeout(1100);
 if(folder==='Portal'){
  await listeners("2D");
  await p.getByRole("button",{name:"3D",exact:true}).click();
  await p.waitForSelector('#view-graph.active #graph-svg canvas');
  await p.waitForTimeout(3400);
  await listeners("3D");
 }else{
  await p.waitForSelector("#view-world.active");
  await listeners("World");
  await p.screenshot({path:__dirname+'/first.png'});
  await p.waitForTimeout(1550);
  await listeners("World later");
  await p.screenshot({path:__dirname+'/delayed.png'});
  await p.waitForTimeout(2300);
  await listeners("World settled");
  console.log("Final state",await p.evaluate(()=>[...document.querySelectorAll(".view-container.active")].map(el=>el.id)),await p.locator('#view-world .w-piece:visible').count());
  await p.screenshot({path:__dirname+'/end.png'});
 }
}
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
