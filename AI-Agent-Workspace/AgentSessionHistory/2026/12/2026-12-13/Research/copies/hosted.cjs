// Compare the same hosted estate opened directly and through the site's ?data= route.
const { chromium } = require("playwright");
const { createServer } = require("http-server");
const fs = require("node:fs");
const { join, resolve } = require("node:path");
const out = resolve(process.argv[2] || __dirname);
fs.mkdirSync(out, {recursive:true});
const output = join(out,"hosted.tsv");
const web = createServer({root:resolve("dist/explorer"), cache: -1});
async function run(browser, base) {
  fs.writeFileSync(output,"step\tobserved\n");
  const context=await browser.newContext({reducedMotion:"reduce",viewport:{width:1320,height:780}});
  const here=await context.newPage();
  here.setDefaultTimeout(10000);
  const sample="?data=./samples/estate/explorer-data.json";
  const direct="samples/estate/";
  async function visit(step,suffix) {
    await here.goto(base+suffix);
    await here.waitForFunction(()=>document.querySelector(".view-container.active")?.id === "view-sources" || window.__worldMap?.ready);
    const state=await here.evaluate(()=>{
      const s=window.__worldMap?.state();
      return {active:document.querySelector(".view-container.active")?.id,layout:s?.layout,
        portal:s?.positions.portal,first:s && Object.entries(s.positions)[0],data:new URL(location.href).searchParams.get("data")};
    });
    console.log(step,state);
    fs.appendFileSync(output,step+"\t"+JSON.stringify(state)+"\n");
  }
  await visit("estate fresh",direct);
  await here.evaluate(()=>{window.__worldMap.move("portal",2,4);window.__worldMap.layout("structure");});
  await visit("estate by data",sample);
  await visit("site", "");
  await here.evaluate(()=>{const w=window.__worldMap;w.move(w.pieces()[0],4,3);w.layout("flow");});
  await visit("estate after site edits",direct);
  await here.locator('.nav-item[data-view="sources"]').click();
  await here.locator("#view-sources.active").waitFor();
  await here.waitForFunction(()=>new URLSearchParams(location.search).get("s"));
  const incoming=new URL(here.url()).searchParams.get("s");
  await visit("site after estate Sources","");
  await visit("explicit estate World",sample+"&view=world");
  await visit("estate Sources via query",sample+"&s="+encodeURIComponent(incoming));
  await visit("explicit estate World again",sample+"&view=world");
  await visit("estate Sources via hash",sample+"#s="+encodeURIComponent(incoming));
  await context.close();
}
(async()=>{
  const browser=await chromium.launch();
  try {
    await new Promise(resolve=>web.listen(0,"127.0.0.1",resolve));
    await run(browser,"http://127.0.0.1:"+web.server.address().port+"/");
  } finally {web.close();await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
