// Save the same Portal + Gateway workbench twice. Change one, open the other, and replace the first on disk.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { execFileSync } = require("node:child_process");
const { createHash } = require("node:crypto");
const { resolve, join, dirname, basename } = require("node:path");
const { pathToFileURL } = require("node:url");

const scanner = resolve(process.env.LIVE_DOCUMENTATION_SCANNER_HTML ?? "dist/scanner/live-documentation-scanner.html");
const dest = resolve(process.argv[2] ?? __dirname);
fs.mkdirSync(dest, {recursive:true});
const scratch = fs.mkdtempSync(join(dest, "samples-"));
const fixture = "tests/integration/programs/csharp/estate";
const output = join(dest,"evidence.tsv");
const names = ["Portal", "Gateway", "Hub", "PaymentService"];
const url = file => pathToFileURL(file).href;
const fresh = browser => browser.newContext({offline:true,viewport:{width:1320,height:780},reducedMotion:"reduce"});
const board = p => p.waitForFunction(()=>document.querySelector("#view-world.active") && window.__worldMap?.ready);
const take = async (p,name) => {
  await p.mouse.move(2,2);
  await p.screenshot({type:"jpeg",quality:88,path:join(dest, name+".jpg")});
};
function record(step, fields) {
  const row=step + "\t" + JSON.stringify(fields);
  console.log(row);
  fs.appendFileSync(output,row+"\n");
}
async function status(p,label) {
  record(label, await p.evaluate(() => {
    const navKey = Object.keys(localStorage).find(k=>k.startsWith("live-docs-explorer:nav"));
    const remembered = navKey ? JSON.parse(localStorage.getItem(navKey)).view : null;
    const state = window.__worldMap?.state();
    return {active:document.querySelector(".view-container.active")?.id,remembered,layout:state?.layout,positions:state?.positions,theme:state?.theme,query:location.search.slice(0,16)};
  }));
}
const page = async ctx => {
  const p = await ctx.newPage();
  p.setDefaultTimeout(12000);
  p.on("pageerror", e => { throw e; });
  return p;
};
async function open(ctx,path,suffix="") {
  const p=await page(ctx);
  await p.goto(url(path)+suffix);
  await p.waitForFunction(()=>window.__liveDocsScanner?.state==="explorer");
  return p;
}
async function pick(p,name,first=false) {
  await p.setInputFiles(first ? "#scanner-folder-input" : "#scanner-add-folder-input",join(scratch,name));
  await p.locator('#scanner-leave-out[data-walk="ended"]').waitFor();
}
async function scan(p) {
  await p.locator("#scanner-start-scan").click();
  await p.waitForFunction(()=>window.__liveDocsScanner?.state==="explorer");
}
async function save(p,name,type="filled") {
  const file=join(scratch,name,"Example.html");
  fs.mkdirSync(dirname(file));
  if(!await p.locator("#scanner-save-dialog").isVisible()) await p.locator("#scanner-save-copy-btn").click();
  const download=p.waitForEvent("download");
  await p.locator("#scanner-save-"+type+"-html").click();
  await (await download).saveAs(file);
  return file;
}
async function make(browser,second,version) {
  const ctx=await fresh(browser);
  const p=await page(ctx);
  await p.goto(url(scanner));
  await pick(p,"Portal",true);
  await scan(p);
  await pick(p,second);
  await scan(p);
  await board(p);
  const meta = await p.evaluate(()=>window.__liveDocsScanner.getLastScanMeta());
  const bytes = await p.evaluate(()=>Array.from(window.__liveDocsScanner.getLastScanBytes()));
  record(version, {meta,sha256:createHash("sha256").update(Buffer.from(bytes)).digest("hex")});
  const file = await save(p,version);
  if(version==="A") {
    const b=await save(p,"B");
    assert.deepEqual(fs.readFileSync(file),fs.readFileSync(b));
    await save(p,"R","share");
  }
  await ctx.close();
  return file;
}
async function drag(p,dx,dy) {
  const {x,y,before}=await p.evaluate(()=>{
    const [x,y]=window.__worldMap.screenPointOf("Portal");
    return {x,y,before:window.__worldMap.state().positions.Portal};
  });
  await p.mouse.move(x,y);
  await p.mouse.down();
  await p.mouse.move(x+dx,y+dy,{steps:12});
  await p.mouse.up();
  const after=await p.evaluate(()=>window.__worldMap.state().positions.Portal);
  assert.notDeepEqual(after,before);
}
async function showList(p,label) {
  await p.locator('#scanner-leave-out[data-walk="ended"]').waitFor();
  record(label,await p.evaluate(()=>({
    list:document.querySelector("#scanner-list").value,ignoreCase:document.querySelector("#scanner-ignore-case").checked,
    totals:document.querySelector("#scanner-totals").innerText,
    leftOut:document.querySelector("#scanner-left-out").innerText.slice(0,160)
  })));
}
async function run(browser) {
  fs.writeFileSync(output,"step\tobserved\n");
  record("Chromium",browser.version());
  for(const name of names) {
    const files=execFileSync("git",["ls-files","-z",fixture+"/"+name]).toString().split("\0").filter(Boolean);
    for(const path of files) {
      const dest=join(scratch,path.slice(fixture.length+1));
      fs.mkdirSync(dirname(dest),{recursive:true});fs.copyFileSync(path,dest);
    }
  }
  const aFile=await make(browser,"Gateway","A");
  const bFile=join(scratch,"B","Example.html"),rFile=join(scratch,"R","Example.html");
  const replacement=await make(browser,"Hub","Other");
  const path=join(scratch,"Gateway","GatewaySettings.cs");
  fs.writeFileSync(path,fs.readFileSync(path,"utf8").replaceAll("GatewaySettings","NewSettings"));
  const updated=await make(browser,"Gateway","Updated");

  const ctrl=await fresh(browser);
  const untouched=await open(ctrl,bFile);
  await board(untouched);
  await status(untouched,"untouched B");
  await take(untouched,"b-clean");
  await pick(untouched,"Hub");
  await showList(untouched,"untouched B adding Hub");
  await take(untouched,"hub-clean");
  await scan(untouched);
  await board(untouched);
  record("clean Hub scan",await untouched.evaluate(()=>({text:document.querySelector("#stats-line").innerText,roads:window.__worldMap.roads()})));
  const other=await open(ctrl,replacement);
  await board(other);
  await status(other,"untouched replacement");
  await ctrl.close();

  const ctx=await fresh(browser);
  const a=await open(ctx,aFile);
  await board(a);
  await status(a,"A first open");
  await drag(a,-74,82);
  await a.getByRole("button",{name:"Structure",exact:true}).filter({visible:true}).click();
  await a.keyboard.press("d");
  await status(a,"A dragged");
  await take(a,"a-moved");
  await a.locator('.nav-item[data-view="sources"]').click();
  await a.locator("#view-sources.active").waitFor();
  await a.waitForTimeout(300);
  await status(a,"A Sources");
  record("stored keys",await a.evaluate(()=>Object.keys(localStorage).sort()));
  const b=await open(ctx,bFile);
  await status(b,"B first open");
  await board(b);
  await take(b,"b-shared");
  await b.waitForTimeout(300);
  await status(b,"B after write delay");
  const r=await open(ctx,rFile);
  await board(r);
  await status(r,"read-only first open");
  await r.close();
  const again=await open(ctx,aFile);
  await status(again,"new tab at bare A");
  await again.close();
  const explicit=await open(ctx,bFile,"?view=sources");
  await status(explicit,"explicit B Sources");
  const code=new URL(explicit.url()).searchParams.get("s");
  assert(code,"Expected an incoming Sources link");
  await explicit.close();
  for (const [name,suffix] of [["query","?s="+code],["hash","?web=1#s="+code],["host query","?web=1"]]) {
    const linked=await open(ctx,aFile,suffix);
    await status(linked,"A "+name);
    await linked.close();
  }

  await pick(a,"PaymentService");
  await a.locator("#scanner-list").fill("App.config");
  await a.locator("#scanner-ignore-case").uncheck();
  await a.locator("#scanner-left-out").getByText("App.config",{exact:false}).first().waitFor();
  await showList(a,"A adding PaymentService");
  await pick(b,"Hub");
  await showList(b,"B adding Hub");
  await take(b,"hub-shared");
  await scan(b);
  await board(b);
  record("B Hub scan",await b.evaluate(()=>({text:document.querySelector("#stats-line").innerText,roads:window.__worldMap.roads()})));
  await a.close();
  for(const [name,path] of [["rescan",updated],["replacement",replacement]]) {
    fs.copyFileSync(path,aFile);
    const p=await open(ctx,aFile);
    await board(p);
    await status(p,name+" at A path");
    await pick(p,"PaymentService");
    await showList(p,name+" adding PaymentService");
    await p.close();
  }
  // Compare the evidence in exactly the same view, whatever the opening layout happened to be.
  await b.evaluate(()=>{
    const w=window.__worldMap;
    w.layout("flow");
    w.reset();
    w.pin("piece","Gateway");
  });
  await take(b,"hub-map");
  record("Gateway evidence",await b.locator(".world-evidence").innerText());
  await ctx.close();
}
(async()=>{
  const browser=await chromium.launch();
  try{await run(browser);}
  finally {
    await browser.close();
    fs.rmSync(scratch,{recursive:true});
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
