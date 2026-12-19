/** Measure the map delivered at Fit and the same files reached by mouse. */
const fs = require('node:fs'), {resolve,join} = require('node:path'), {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const {serve} = require(resolve('scripts/motion-sheet/browser.ts'));
const {readInk} = require('./ink.cjs');
const [out,...requested] = process.argv.slice(2);
fs.mkdirSync(out,{recursive:true});
const code = file => fs.readFileSync(join(__dirname,'../../../',file),'utf8').trim().slice(3);
const local = pathToFileURL(resolve('dist/Release-Ready/Live-Documentation.html')).href+'#s=';
const old = pathToFileURL(resolve('dist/VisualUnification/Repo-Dec18.html')).href+'#s=';
const start = code('Screenshots/follow-a-file/start.txt');
const {linkCode}=require(resolve('tests/e2e/link-state.ts'));
const dir='packages/explorer/src/client/', palette=dir+'palette.ts';
const one=linkCode({subject:palette,held:[dir,palette],display:{tests:false},cards:'structure',connections:false});
const two=linkCode({subject:dir+'dom.ts',held:[dir,palette,dir+'dom.ts'],display:{tests:false},cards:'structure',connections:false});
const states = {two,one,start,trip:code('Probes/release/folder.txt')};
async function run(browser,site,name) {
  if (name==='controls') return require('./controls.cjs').controls(browser,out);
  const page = await browser.newPage({viewport:{width:1366,height:768}});
  const gateway=site.origin+'/samples/estate/?s='+code('Probes/flow-on-paper/gateway.txt');
  const [caseName,build] = name.split('-');
  const url = caseName==='gateway' ? gateway : (build==='18'?old:local)+states[caseName];
  try {
    await page.goto(url);
    await page.waitForTimeout(1700);
    if (name==='trip') return await require('./trip.cjs').trip(page,out);
    const click = async (x) => {
      console.log('Target',x,728);
      await page.mouse.click(x,728,{delay:95});
      await page.mouse.move(115,660);
      await page.waitForTimeout(1300);
      await page.waitForFunction(()=>!document.querySelector('[data-refining="true"]'));
    };
    await click(470);
    for (const variant of caseName==='two' ? [name,'flow-'+build]:[name]) {
      if (variant!==name) { await click(846); await click(470); }
      const filename=join(out,variant);
      const result = await readInk(page,filename);
      require('node:assert/strict').equal(result.cards.length,({gateway:5,start:27,one:46,two:54})[caseName]);
      fs.writeFileSync(filename+'.json',JSON.stringify(result,null,2)+'\n');
      const {cards,...summary}=result;
      console.log(variant,summary,cards.filter(c=>c.issue).map(c=>c.path));
    }
  } finally {await page.close();}
}
(async()=>{
  const site = await serve(resolve('dist/explorer'));
  const browser = await chromium.launch();
  try {
    for(const name of requested) await run(browser,site,name);
  } finally { await browser.close(); site.stop(); }
})();
