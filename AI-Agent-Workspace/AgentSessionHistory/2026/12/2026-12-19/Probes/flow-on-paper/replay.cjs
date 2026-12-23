/** Reprint the December Payments examples, then follow the same selected client files across layouts. */
const { readFileSync, writeFileSync, mkdirSync } = require("node:fs");
const { resolve, join } = require("node:path");
const { pathToFileURL } = require("node:url");
const { createRequire } = require("node:module");
const root = createRequire(resolve("package.json"));
const { chromium } = root("playwright");
const { linkCode } = root("./tests/e2e/link-state.ts");
const [out, ...which] = process.argv.slice(2);
mkdirSync(out,{recursive:true});
const dir = "packages/explorer/src/client/";
const subject = dir + "dom.ts", held = [dir, dir+"palette.ts",subject];
const sample = "http://127.0.0.1:18742/samples/estate/?s=";
const local = pathToFileURL(resolve("dist/Release-Ready/Live-Documentation.html")).href + "#s=";
const old = pathToFileURL(resolve("dist/VisualUnification/Repo-Dec18.html")).href + "#s=";
const compare = readFileSync(join(__dirname,"comparison.txt"),"utf8").trim().slice(3);
const gateway = linkCode({cards:"flow", subject:"Portal/Services/GatewayClient.cs", descriptions:false});
const selected = readFileSync("dist/Release-Ready/pins.txt","utf8").trim().slice(3);
const labelled = (cards, connections, pins=held) => linkCode({subject,held:pins,display:{tests:false},cards,connections});
const settings = {
  gateway:[sample+gateway,"letter","arch-d","a4"],
  comparison:[sample+compare,"arch-d","letter"],
  screenshot:[local+selected,"a0"],
  switched:[local+selected,"arch-e","a0"],
  flow:[local+labelled("flow",true),"arch-e","a0"],
  files:[local+labelled("flow",true,held.slice(1)),"arch-d","a0"],
  one:[local+linkCode({subject,held:[subject],to:dir+"palette.ts",cards:"flow"}),"arch-d","letter"],
  priorSwitch:[old+labelled("structure",false),"arch-e","a0"],
  previous:[old+labelled("structure",false),"a0"],
  previousFlow:[old+labelled("flow",true),"arch-e","a0"]
};
async function run(browser, name) {
  const [url,...papers] = settings[name];
  const page = await browser.newPage({viewport:{width:1366,height:768}});
  page.on("pageerror",e=>console.error(name,e.message));
  page.setDefaultTimeout(6500);
  const read = label => page.evaluate(label => {
    const layer = document.querySelector("#map-viewport");
    const button = n => document.querySelector('button[aria-label="'+n+'"]:not([hidden])')?.getAttribute("aria-pressed");
    return {label, scale:layer && new DOMMatrix(getComputedStyle(layer).transform).a, flow:button("Flow"), connections:button("Show connections"), count:document.querySelector("#pin-tray-count")?.innerText,
      files:document.querySelectorAll(".node-card").length, paths:document.querySelectorAll("#map-connections .connection-path:not(.bundle-run)").length};
  },label);
  const click = async (label,x,y) => {
    console.log("Target",name,label,x,y);
    await page.mouse.move(x,y,{steps:12});
    await page.mouse.click(x,y,{delay:95});
    await page.mouse.move(115,660,{steps:8});
  };
  const settle = async () => {
    await page.waitForTimeout(1100);
    await page.waitForFunction(()=>!document.querySelector('[data-refining="true"]'),undefined,{timeout:30000});
    await page.waitForTimeout(600);
  };
  try {
    await page.goto(url);
    await page.waitForTimeout(2200);
    console.log(name,await read("arrival"));
    if (name!=="comparison") await click("Fit",470,728);
    await settle();
    console.log(name,await read("print"));
    await page.screenshot({path:join(out,name+".png")});
    writeFileSync(join(out,name+".txt"),"ld:"+url.split("s=")[1]+"\n");
    if (["switched","priorSwitch","screenshot"].includes(name)) {
      await click("Flow",846,728);
      await settle();
      console.log(name,await read("switch"));
      await click("Fit again",470,728);
      await settle();
      console.log(name,await read("refit"));
      await page.screenshot({path:join(out,name+"-after-switch.png")});
      if(name==="screenshot") {
        await click("Structure",808,728);
        await settle();
        await click("Fit",470,728);
        await settle();
        console.log(name,await read("return"));
        await page.screenshot({path:join(out,"return.png")});
      }
    }
    const address = page.url();
    await click("Export",url.startsWith(old)?1298:1334,24);
    const dialog = page.locator("#print-map-notice");
    await dialog.waitFor();
    const size = dialog.getByLabel("Size");
    const msg = dialog.locator(".print-map-notice__message");
    for (const paper of ["letter","a3","arch-d","a0"]) {
      await size.selectOption(paper);
      console.log(name,paper,await msg.innerText());
    }
    if(["switched","priorSwitch","flow","files","previousFlow"].includes(name)) {
      await dialog.getByLabel("Color",{exact:true}).check();
      await page.screenshot({path:join(out,name+"-notice.png")});
      await dialog.getByLabel("Portrait",{exact:true}).check();
      for(const paper of ["arch-d","a0"]) {
        await size.selectOption(paper);
        console.log(name,paper,"portrait", await msg.innerText());
      }
      if(["switched","priorSwitch","previousFlow"].includes(name)) {
        for (const orientation of ["Landscape","Portrait"]) {
          await dialog.getByLabel(orientation,{exact:true}).check();
          for(const option of ["auto","letter","a4","a3","tabloid","arch-c","arch-d","arch-e","a2","a1","a0"]){
            await size.selectOption(option);
            console.log(name,orientation,option,await msg.innerText());
          }
        }
        await page.screenshot({path:join(out,name+"-portrait.png")});
        await page.keyboard.press("Escape");
        await page.waitForTimeout(250);
        const bytes=await page.pdf({path:join(out,name+"-portrait.pdf"),printBackground:true,preferCSSPageSize:true});
        console.log(name,"portrait a0 bytes",bytes.length);
        await page.getByRole("button",{name:"Export to PDF",exact:true}).click();
      }
      await dialog.getByLabel("Landscape",{exact:true}).check();
    }
    for(const [i,paper] of papers.entries()) {
      if(i) await page.getByRole("button",{name:"Export to PDF",exact:true}).click();
      await size.selectOption(paper);
      const color = !["letter","a4"].includes(paper) || name==="comparison";
      await dialog.getByLabel(color?"Color":"Monochrome",{exact:true}).check();
      await page.keyboard.press("Escape");
      await page.waitForTimeout(250);
      const bytes = await page.pdf({path:join(out,name+"-"+paper+".pdf"),printBackground:true,preferCSSPageSize:true});
      console.log(name,paper,"bytes",bytes.length);
      if(page.url()!==address) throw Error("Address changed on print");
    }
  } catch(e) {
    console.error(name,e.message);
    await page.screenshot({path:join(out,name+"-error.png")});
    process.exitCode=1;
  } finally {
    await page.close();
  }
}
(async()=>{
  const browser=await chromium.launch();
  try { for(const name of which) await run(browser,name); }
  finally { await browser.close(); }
})();
