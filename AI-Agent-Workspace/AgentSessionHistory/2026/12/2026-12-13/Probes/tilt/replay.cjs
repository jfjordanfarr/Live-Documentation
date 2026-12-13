/** Exercise the offline comparison, then look for missing pixels and misplaced endpoints along the moving lines. */
const assert = require("node:assert/strict");
const { resolve, dirname, join } = require("node:path");
const { pathToFileURL } = require("node:url");
const { writeFileSync, mkdirSync } = require("node:fs");
const { chromium } = require("playwright");
const { PNG } = require(join(dirname(require.resolve("playwright-core/package.json")), "lib/utilsBundle.js"));

const out = resolve(process.argv[2] || __dirname);
mkdirSync(out,{recursive:true});
const url = pathToFileURL(resolve("dist/Tilt/Start.html")).href;

// Use the actual pin edges and the centre line of each rendered polygon in page pixels.
// Named endpoints are independent of the drawing, from the two TypeScript files.
function rendered() {
  const find = s => document.querySelector(s);
  const box = find("#map-container").getBoundingClientRect();
  const clip = {x:Math.floor(box.x),y:Math.floor(box.y),width:Math.ceil(box.width),height:Math.ceil(box.height)};
  const pin = (symbol,side) => {
    const r = find('.dot.'+side+'[data-symbol="'+symbol+'"]').getBoundingClientRect();
    return { x:side === "outbound" ? r.right : r.left, y:(r.top+r.bottom)/2 };
  };
  const actual = (svg,pt) => new DOMPoint(pt.x,pt.y).matrixTransform(svg.getScreenCTM());
  const byLength = (path) => {
    const last = Math.ceil(path.getTotalLength());
    return Array.from({ length:last+1 }, (_,i) => actual(path,path.getPointAtLength(i)));
  };
  const laces = Array.from(document.querySelectorAll(".lace"), p => {
    const n = p.points.numberOfItems;
    return Array.from({length:n/2}, (_,i) => {
      const a = p.points.getItem(i), b = p.points.getItem(n-i-1);
      return actual(p,{x:(a.x+b.x)/2,y:(a.y+b.y)/2});
    });
  });
  const span = byLength(find("#strand"));
  const outside = Array.from(document.querySelectorAll(".outside"), byLength);
  const errors = [];
  const error = (a,b) => errors.push(Math.hypot(a.x-b.x,a.y-b.y));
  error(laces[0][0],pin("WorldSky","outbound"));
  error(laces[1][0],pin("worldSkyFromDataset","inbound"));
  error(laces[0].at(-1),span[0]);
  error(laces[1].at(-1),span.at(-1));
  for (const [i,path] of outside.entries()) {
    error(path[0],pin("ChamberShape","outbound"));
    error(path.at(-1),pin(["computeChamberBounds","createSpatialChamber"][i],"inbound"));
  }

  const rows = Array.from(document.querySelectorAll(".symbol-label-text,.local-file-name-text"),el => el.getBoundingClientRect());
  const hits = [...outside,...laces].filter(points => points.some(p => rows.some(r => p.x>=r.left && p.x<=r.right && p.y>=r.top && p.y<=r.bottom))).length;
  const collisions = rows.filter(r => Array.from(document.querySelectorAll(".dot")).some(dot => {
    const q=dot.getBoundingClientRect();
    return r.left<q.right && r.right>q.left && r.top<q.bottom && r.bottom>q.top;
  })).length;
  return { clip, hits:hits+collisions, error:Math.max(...errors), minLabel:Math.min(...rows.map(r=>r.height)), title:rows[0].height,
    paths:[...laces,span,...outside].map(path => path.map(p => [p.x-clip.x,p.y-clip.y])) };
}

// Follow the blue-green family of both role colours along every screen pixel of the paths,
// allowing one pixel either side for coverage. A green backing ring alone cannot satisfy this.
function longestGap(image, points) {
  let longest=0, gap=0;
  const hasColour = (x,y) => {
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
      const at = ((Math.floor(y)+j)*image.width + Math.floor(x)+i)*4;
      const r=image.data[at],g=image.data[at+1],b=image.data[at+2];
      if(g>42 && g-r>18 && b-r>13) return true;
    }
    return false;
  };
  for(let i=1;i<points.length;i++){
    const [x,y]=points[i-1], [a,b]=points[i];
    const length = Math.hypot(x-a,y-b), n = Math.ceil(length);
    for(let k=0;k<n;k++){
      if(hasColour(x+(a-x)*k/n,y+(b-y)*k/n)) gap=0;
      else longest=Math.max(longest,gap+=length/n);
    }
  }
  return longest;
}

async function replay() {
  const browser = await chromium.launch();
  const errors=[],rows=[];
  const tsv=["width\theight\ttilt_percent\tendpoint_error_px\tlongest_lace_gap_px\tlongest_middle_gap_px\tlongest_other_gap_px\tmin_label_height_px\ttitle_height_px\ttext_hits"];
  try {
    for(const [width,height] of [[1366,640],[390,844],[320,720],[768,866],[800,640]]) {
      const phone = width<500;
      const page = await browser.newPage({viewport:{width,height},offline:true,reducedMotion:"reduce",hasTouch:phone});
      page.on("pageerror",e=>errors.push(e.message));
      page.on("request",r=>{if(r.url()!==url)errors.push(r.url());});
      page.setDefaultTimeout(4000);
      await page.goto(url);
      const tilt=page.locator("#tilt"), tests=page.locator("#tests"), slider=page.locator("input");
      const value = async t => assert.equal(+(await slider.inputValue()),t);
      const snap = name => page.screenshot({ path:join(out,name+".jpg"),quality:94,fullPage:true });
      await tilt.hover(); await tilt.focus(); await value(0);
      const size=await page.evaluate(()=>[document.body.scrollWidth, document.documentElement.scrollHeight]);
      console.log(width,height,"page",...size);
      if(width===1366) await snap("flat");
      const start=await page.locator("#neighbour").boundingBox();
      for(let t=0;t<=100;t+=5) {
        await slider.evaluate((el,t)=>{ el.value=String(t); el.dispatchEvent(new Event("input")); },t);
        const result=await page.evaluate(rendered);
        const png=PNG.sync.read(await page.screenshot({clip:result.clip}));
        const gaps=result.paths.map(path=>longestGap(png,path));
        const row=[width,height,t,result.error,Math.max(gaps[0],gaps[1]),gaps[2],Math.max(gaps[3],gaps[4]),result.minLabel,result.title,result.hits];
        rows.push(row);
        tsv.push(row.map(v=>Math.round(v*100)/100).join("\t"));
        if (width===1366 && t===60) await snap("turn");
        if (width===320 && t===60) await snap("clear");
      }
      assert.deepEqual(await page.locator("#neighbour").boundingBox(),start);
      assert.equal(await page.locator("#test").isVisible(),false);
      if (width===1366) await snap("open");
      if (width===320) await snap("phone");
      await page.keyboard.press("Escape"); await value(0);
      await tests.click();
      if (width===1366) await snap("behind");
      if(phone) await tilt.tap(); else await tilt.press("Enter");
      await value(100);
      assert.equal(await page.locator("#test-name").innerText(),"forceGraphLighting.test.ts");
      assert.equal(await page.locator("#imported").innerText(),"worldSkyFromDataset");
      if(width===1366) await snap("test");
      if(width===390) await snap("test-phone");
      await page.locator("#packages").click();
      assert.equal(await page.locator("#test").isVisible(),false);
      assert.equal(await page.locator("#manifest").innerText(),"@live-documentation/explorer");
      assert.equal(await page.locator("#package").innerText(),"three");
      assert.equal(await page.locator("#range").innerText(),"^0.186.1");
      assert.deepEqual(await page.locator(".imports").allInnerTexts(),["three · 3 imported names","three · 19 imported names"]);
      if(width===1366) await snap("packages");
      if(width===320) await snap("packages-phone");
      await page.locator("#wire").click();
      assert.equal(await page.locator("#base").isVisible(),false);
      await value(100);
      await slider.press("ArrowLeft"); await value(99);
      await slider.press("Home"); await value(0);
      await page.emulateMedia({reducedMotion:"no-preference"});
      await tilt.click();
      await page.waitForFunction(()=>+document.querySelector("input").value>15);
      await tilt.click();
      await page.waitForFunction(()=>+document.querySelector("input").value===0);
      await page.close();
    }
  } finally {
    writeFileSync(join(out,"pixels.tsv"),tsv.join("\n")+"\n");
    await browser.close();
  }
  assert.deepEqual(errors,[]);
  for(const row of rows){
    const [w,h,t,endpoint,lace,middle,ordinary,minLabel,title,hits]=row;
    assert(endpoint<=.75 && lace<=2 && (t<75 || middle<=2) && ordinary<=2 && minLabel>=11 && title>=15 && !hits,
      "Inspect "+[w,h,t,endpoint,lace,middle,ordinary,minLabel,title,hits].join(", "));
  }
  console.log(rows.length,"samples");
}
replay().catch(e=>{console.error(e); process.exitCode=1;});
