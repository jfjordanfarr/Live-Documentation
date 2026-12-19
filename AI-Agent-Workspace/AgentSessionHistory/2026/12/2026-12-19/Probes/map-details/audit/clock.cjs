/** Run the full browser clock and record its checks without assembling a filmstrip from thousands of JPEGs. */
const fs=require('node:fs'), path=require('node:path');
const {chromium}=require(path.resolve('node_modules/playwright'));
const {browserLaunchOptions}=require(path.resolve('tests/e2e/browser-launch.ts'));
const {serve}=require(path.resolve('scripts/motion-sheet/browser.ts'));
const {SCENARIOS}=require(path.resolve('scripts/motion-sheet/scenarios.ts'));
const {captureReal}=require(path.resolve('scripts/motion-sheet/real-clock.ts'));
const out=path.resolve(process.argv[2]);
const opts={cpuThrottle:1,search:false,work:path.join(out,'work')};
async function run(){
 const browser=await chromium.launch(browserLaunchOptions());
 const site=await serve(path.resolve(process.argv[3]));
 try{
  for(const name of ['open-directory-estate','fit-and-reset','zoom-wheel-sweep']){
   const scenario=SCENARIOS.find(s=>s.name===name);
   const r=await captureReal(browser,site.origin,'build',scenario,opts);
   const {tasks,oracles,errors,ended,load}=r;
   console.log(name,oracles.summaryLine,'ended',ended,'errors',errors.length,'pictures',r.pictures.length);
   const pictures=r.pictures.map(p=>[p.at,p.same]);
   const frames=r.frames.map(f=>[f.ran,f.drawn,f.cameraScale,f.camera,f.idleAtLimit,f.cardsMoved,f.cardsEntered]);
   fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify({tasks,oracles,errors,ended,load,pictures,frames}));
   if(!oracles.passed||errors.length)process.exitCode=1;
  }
 }finally{site.stop();await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
