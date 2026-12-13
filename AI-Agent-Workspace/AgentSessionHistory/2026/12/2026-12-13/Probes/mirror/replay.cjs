/** Look for connected coloured pixels on the offline page, including while the two controls move. */
const { chromium } = require("playwright");
const { resolve, join } = require("node:path");
const { pathToFileURL } = require("node:url");
const { writeFileSync, mkdirSync } = require("node:fs");
const { createHash } = require("node:crypto");
const assert = require("node:assert/strict");
const { PNG } = require(resolve("node_modules/playwright-core/lib/utilsBundle.js"));
const file = pathToFileURL(resolve("dist/Mirror/Start.html")).href;
const dest = resolve(process.argv[2] || "AI-Agent-Workspace/tmp/mirror-dec13");
const turnFile = pathToFileURL(resolve("dist/Mirror/Turn.html")).href;
const errors = [];
mkdirSync(dest,{recursive:true});

// Check the mapped pairs against these hand-checked declarations. The reader omits others.
const truth = {
  worldSkyFromDataset:["WorldSky"],
  hasExternalDoorway:["ExternalDoorwayOptions"],
  "spatialLightRig (function)":["SpatialLightRig (interface)","WorldSky"],
  computeClusterLights:["ClusterBounceLight"],
  createSpatialLightingUniforms:["SpatialLightingUniforms"],
  applySpatialLightingUniforms:["SpatialLightingUniforms","SpatialLightRig (interface)","WorldSky"],
  uploadClusterLights:["SpatialLightingUniforms"],
  computeChamberBounds:["ChamberShape"],
  createSpatialChamber:["ChamberShape"]
};
const outside = Object.keys(truth).slice(-2);
const take = async (page,name) => page.screenshot({type:"jpeg",quality:95,...(name ? {path:join(dest,name+".jpg")} : {})});
const press = (p,selector) => p.evaluate(s => document.querySelector(s).click(),selector);
const label = name => '[data-name="'+name+'"]';

async function picture(page) {
  const state = await page.evaluate(() => {
    const seen = element => {
      const r = element.getBoundingClientRect();
      return [r.left+r.width/2,r.top+r.height/2];
    };
    const pins = [...document.querySelectorAll(".pin")].filter(p => p.style.display !== "none" && !p.classList.contains("quiet"));
    const r = document.querySelector("#neighbour").getBoundingClientRect();
    const cut = [...document.querySelectorAll(".row")].filter(b => b.scrollWidth>b.clientWidth).length;
    return { cut, pins:Object.fromEntries(pins.map(p => [p.dataset.pin,seen(p)])),
      cover:+document.querySelector("input").value,
      scale:+getComputedStyle(document.querySelector("#frame")).transform.slice(7).split(",")[0],
      neighbour:[r.x,r.y,r.width,r.height].map(Math.round) };
  });
  const {width,height,data} = PNG.sync.read(await page.screenshot());
  const index = ([x,y]) => Math.floor(y)*width + Math.floor(x);
  const coloured = n => {
    const i = n*4, red = data[i], green = data[i+1], blue = data[i+2];
    return green>95 && green-red>42 && blue-red>25;
  };
  const trace = name => {
    const start = index(state.pins[name]);
    const path = new Set();
    if (coloured(start)) path.add(start);
    for (const n of path) for (const dx of [-1,0,1]) for (const dy of [-1,0,1]) {
      const next = n+dx+dy*width;
      if (!path.has(next) && coloured(next)) path.add(next);
    }
    return [...Object.entries(state.pins)].filter(([,at]) => path.has(index(at))).map(([key]) => key);
  };
  const [x,y,w,h] = state.neighbour;
  const hash = createHash("sha256");
  for (let line=y+2;line<y+h-2;line++) hash.update(data.subarray(4*(width*line+x+2),4*(width*line+x+w-2)));
  const active = Object.values(state.pins);
  return {...state,trace,hash:hash.digest("hex").slice(0,12),width,height,
    visible:active.filter(at => coloured(index(at))).length, pins:active.length};
}

async function inspect(page,width,height,tap) {
  const interact = s => tap ? page.locator(s).tap() : page.locator(s).press("Enter");
  const results = [];
  for (const direction of ["ltr","rtl"]) {
    if (direction==="rtl") await interact("#mirror");
    const at = direction==="ltr" ? 1 : -1;
    const front = await picture(page);
    assert.equal(front.scale,at);
    assert.equal(front.cover,0);
    assert.equal(front.cut,0);
    for (const [use,offers] of Object.entries(truth)) {
      const trace = front.trace(use);
      for (const offer of offers) assert.equal(trace.includes(offer),outside.includes(use),[width,direction,use,offer,trace].join(" "));
    }
    await interact("#peek");
    if (direction==="ltr" && width===390) await take(page,"phone");
    for (const [use,offers] of Object.entries(truth)) {
      await interact(label(use));
      const pic = await picture(page);
      const trace = pic.trace(use);
      assert.equal(pic.cover,100);
      if (width>=868) assert.equal(pic.cut,0);
      assert.equal(pic.width,width);
      assert.equal(pic.height,height);
      assert.equal(pic.pins,offers.length+1);
      assert.equal(pic.visible,pic.pins,use);
      assert.deepEqual(trace.sort(),[use,...offers].sort(),[width,direction,use,trace].join(" "));
      results.push([width,height,direction,use,offers.length,trace.length-1]);
      await interact(label(use));
    }
    if (width===320 && direction==="rtl") {
      await interact(label("WorldSky"));
      await take(page,"narrow");
      await interact(label("WorldSky"));
    }
    await page.locator("input").press("ArrowLeft");
    assert.equal(await page.locator("input").inputValue(),"99");
    await page.keyboard.press("Escape");
    assert.equal(await page.locator("input").inputValue(),"0");
  }
  return results;
}

async function film(p,spin) {
  const movie=join(dest,spin ? "moving" : "movie");
  mkdirSync(movie,{recursive:true});
  await p.clock.install();
  await p.goto(spin ? turnFile : file);
  await p.clock.pauseAt((await p.evaluate(() => Date.now())) + 1000);
  let index = 0;
  const readings = [];
  async function frame(action,t,name,pause=0) {
    const pic = await picture(p);
    assert.equal(pic.cut,0);
    const reached = pic.pins >= 5 ? outside.filter(use => pic.trace(use).includes("ChamberShape")).length : "";
    const world = pic.pins===4 ? pic.trace("WorldSky").length-1 : "-";
    readings.push([index,action,t,pic.cover,pic.scale,pic.pins,pic.visible,reached,pic.hash,world]);
    if (pic.pins===4) assert.equal(world,3);
    else if (!spin || t===0) assert.equal(reached,2);
    if (!spin || pic.pins===4) assert.equal(pic.visible,pic.pins);
    const jpg = await take(p,name);
    for (let i=0;i<=pause;i++) writeFileSync(join(movie,String(index++).padStart(4,"0")+".jpg"),jpg);
  }
  async function motion(id,name,hold) {
    await press(p,"#"+id);
    const stop = id==="mirror" ? (spin ? 640 : 320) : 1000;
    for (let t=40;t<=stop;t+=40) {
      await p.clock.fastForward(40);
      const extra = name==="peek" && t===680 ? "opening" : name==="mirror" && t===(spin ? 280 : 160) ? spin ? "held" : "fading" : undefined;
      await frame(name,t,t===stop ? (spin ? "turn-"+name : name) : extra,t===stop ? hold : 0);
    }
  }
  if (!spin) {
    await press(p,"#one");
    await frame("one",0,"one",22);
    await motion("peek","one-open",23);
    await motion("peek","close",9);
    await press(p,"#all");
    await frame("ten",0,"ten",28);
    await motion("peek","peek",21);
  } else {
    await press(p,"#peek");
    await p.clock.fastForward(1050);
  }
  await press(p,label("WorldSky"));
  await frame("follow",0,spin ? null : "follow",24);
  await motion("mirror","mirror",28);
  await press(p,label("WorldSky"));
  await frame("opposite",0,spin ? null : "opposite",15);
  await motion("peek","shut",18);
  await motion("mirror","return",18);
  const save = (name,header,rows) => writeFileSync(join(dest,name+".tsv"),[header,...rows].map(r => r.join("\t")).join("\n")+"\n");
  save(spin ? "held" : "motion",["frame","action","ms","lift","direction","active_pins","coloured_pins","external_contacts","neighbour","selected_sky_contacts"],readings);
  console.log(index, "movie frames,", readings.length,"distinct samples");
  for (const action of spin ? ["shut"] : ["one-open","close","peek","shut"]) {
    const rows = readings.filter(r => r[1]===action);
    assert.equal(new Set(rows.map(r => r[8])).size,1,action);
    assert(rows.every(r => r[5]===r[6] && r[7]===2),action);
  }
  await press(p,"#peek");
  await p.clock.fastForward(390);
  const peek = () => p.locator("input").inputValue();
  assert(+await peek()>0 && +await peek()<100);
  await press(p,"#mirror");
  await p.clock.fastForward(180);
  await press(p,"#mirror");
  await p.keyboard.press("Escape");
  await p.clock.fastForward(1050);
  const end = await picture(p);
  assert.deepEqual([end.scale,end.cover],[1,0]);
}

(async () => {
  const browser = await chromium.launch();
  const open = async (width,height,reduce) => {
    const p = await browser.newPage({offline:true,viewport:{width,height},hasTouch:reduce,reducedMotion:reduce?"reduce":"no-preference"});
    p.on("pageerror",e => errors.push(e.message));
    p.on("request",r => { if (![file,turnFile].includes(r.url())) errors.push(r.url()); });
    p.setDefaultTimeout(3000);
    return p;
  };
  try {
    const results = [["width","height","direction","use","expected","reached"]];
    for (const [w,h] of [[868,901],[390,844],[320,720],[1366,640]]) {
      const q = await open(w,h,true);
      await q.goto(file);
      await q.locator("#peek").focus();
      await q.locator("#mirror").hover();
      assert.equal(await q.locator("input").inputValue(),"0");
      results.push(...await inspect(q,w,h,w<600));
      await q.close();
      console.log(w,"traced");
    }
    writeFileSync(join(dest,"contacts.tsv"),results.map(r => r.join("\t")).join("\n")+"\n");
    for (const spin of [false,true]) {
      const p = await open(868,901,false);
      await film(p,spin);
      await p.close();
    }
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode=1; });
