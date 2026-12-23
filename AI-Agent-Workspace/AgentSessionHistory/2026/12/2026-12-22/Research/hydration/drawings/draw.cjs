// Draws two ideas with facts from this repository's December 19 scan. These are drawings, not Explorer features.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../../../../../../../..');
const {chromium}=require(root+'/node_modules/playwright');
const files=JSON.parse(fs.readFileSync(root+'/dist/explorer/explorer-data.json','utf8')).graph.files;
const med=a=>{a=a.filter(x=>x>0).sort((x,y)=>x-y);const m=a.length>>1;return a.length%2?a[m]:(a[m-1]+a[m])/2;};
const all=Object.values(files),mb=med(all.map(f=>f.fileBytes||0)),ms=med(all.map(f=>f.symbols.length));
const css=`*{box-sizing:border-box}body{margin:0;background:#101114;color:#e8e9ee;font:16px/1.4 Arial,Helvetica,sans-serif;width:1600px}
h2{font-size:22px;margin:0 0 4px}p{margin:0;color:#a9adba}.mono{font-family:Consolas,"DejaVu Sans Mono",monospace}`;
// ---------- one: a data model opened to its last fields
const row=(n,t,cls='')=>`<div class="r ${cls}"><b>${n}</b><span class="mono">${t}</span></div>`;
const card=(name,kind,rows,cls='')=>`<div class="card ${cls}"><div class="h">${name}<i>${kind}</i></div>${rows}</div>`;
const model=`<style>${css}
.w{padding:44px 48px;display:grid;grid-template-columns:360px 1fr;gap:56px}.card{background:#26272d;border:1px solid #454854;border-radius:9px;padding:14px 16px;position:relative}
.h{font-weight:700;font-size:18px;margin-bottom:8px}.h i{float:right;font:13px Arial;color:#9a9eac;padding-top:3px}.r{display:flex;justify-content:space-between;padding:6px 0;border-top:1px solid #363840;gap:18px}.r b{font-weight:400}
.r span{color:#f0d59a}.dim span{color:#8b8f9d;font:13px Arial}.open{border-top:1px solid #363840;padding:10px 0 4px}.lab{color:#9a9eac;font-size:14px;margin-bottom:7px}
.stack{margin:0 18px 18px 0;box-shadow:7px 7px 0 -1px #202126,7px 7px 0 0 #5a5e6d,14px 14px 0 -1px #1a1b20,14px 14px 0 0 #4a4d5a}.two{display:grid;grid-template-columns:1fr 1fr;gap:22px}</style>
<div class="w"><div><h2>Today</h2><p style="margin-bottom:18px">PaymentRequest.cs, all rows open</p>${card('PaymentRequest','class',['AccountNumber','Amount','Workload','Environment'].map(n=>row(n,'property','dim')).join(''))}</div>
<div><h2>Opened to the end</h2><p style="margin-bottom:18px">The hub's PostPayment operation, down to its last fields</p>
<div class="card"><div class="h">PostPayment<i>operation</i></div><div class="two"><div class="open"><div class="lab">takes</div>${card('PaymentRequest','',row('AccountNumber','string')+row('Amount','decimal')+row('Workload','string')+row('Environment','string'))}</div>
<div class="open"><div class="lab">returns</div>${card('PaymentResult','',row('PaymentId','string')+row('Status','string')+row('AccountBalance','decimal'))}</div></div></div></div>
<div><h2>A list is a stack</h2><p>From storedForm.ts, the shape of our own scan. Fields shortened.</p></div>
<div class="card"><div class="h">StoredSymbol</div>${row('name','string')}${row('kind','string')}
<div class="open two"><div><div class="lab">flags</div><div class="card stack" style="padding:9px 16px"><span class="mono" style="color:#f0d59a">string</span></div></div>
<div><div class="lab">sections</div>${card('section','',row('title','string')+`<div class="open"><div class="lab">body</div><div class="card stack" style="padding:9px 16px"><span class="mono" style="color:#f0d59a">string</span></div></div>`,'stack')}</div></div></div></div>`;
// ---------- two: use and size told apart
const pick=[['packages/engine/src/config/liveDocumentationConfig.ts','liveDocumentationConfig.ts'],['packages/stored-form/src/storedForm.ts','storedForm.ts'],['packages/explorer/src/client/views/forceGraphView.ts','forceGraphView.ts'],['packages/engine/grammars/c-sharp/tree-sitter-c-sharp.wasm','tree-sitter-c-sharp.wasm']];
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;const gauss=()=>Math.sqrt(-2*Math.log(rnd()+1e-9))*Math.cos(6.28318*rnd());
const size=b=>b>1e6?(b/1048576).toFixed(1)+' MB':Math.round(b/1024)+' KB';
const xs=[190,520,850,1290];
const ball=(x,y,r)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="url(#b)"/>`;
let s1='',s2='';
pick.forEach(([p,name],i)=>{const f=files[p],b=f.fileBytes,n=f.inbound.length,x=xs[i];
 const zs=Math.log2(1+f.symbols.length/ms),zb=Math.log2(1+b/mb),env=1+14*Math.tanh(0.42*Math.pow(Math.cbrt(zs**3+zb**3),1.25)/14);
 s1+=ball(x,200,env*11)+`<text x="${x}" y="312">${name}</text>`;
 const r=20*Math.cbrt(b/19707),y=640;let dots='';
 for(let k=0;k<n;k++){const a=6.28318*rnd(),d=r+7+Math.abs(gauss())*34;dots+=`<circle cx="${(x+Math.cos(a)*d).toFixed(1)}" cy="${(y+Math.sin(a)*d).toFixed(1)}" r="3.1" fill="#8fe3c4" fill-opacity=".78"/>`;}
 s2+=(n?`<circle cx="${x}" cy="${y}" r="${r+62}" fill="url(#h)" opacity="${Math.min(.75,n/160).toFixed(2)}"/>`:'')+dots+ball(x,y,r)+`<text x="${x}" y="826">${name}</text><text x="${x}" y="850" class="s">${size(b)} · used by ${n}</text>`;
 console.log(name,'today radius',env.toFixed(2),'drawn radius',(r/20).toFixed(2),'used by',n,size(b));});
const use=`<style>${css} text{fill:#e8e9ee;font:16px Arial;text-anchor:middle}.s{fill:#a9adba;font-size:15px}.t{text-anchor:start;font-size:22px;font-weight:700}.u{text-anchor:start;fill:#a9adba;font-size:16px}</style>
<svg width="1600" height="890"><defs><radialGradient id="b" cx=".36" cy=".32"><stop offset="0" stop-color="#7db7ff"/><stop offset=".55" stop-color="#2f7fd8"/><stop offset="1" stop-color="#1d4c86"/></radialGradient>
<radialGradient id="h"><stop offset="0" stop-color="#5fd2a8" stop-opacity=".55"/><stop offset=".55" stop-color="#5fd2a8" stop-opacity=".25"/><stop offset="1" stop-color="#5fd2a8" stop-opacity="0"/></radialGradient></defs>
<text class="t" x="48" y="54">Today's size rule</text><text class="u" x="48" y="80">Bytes and public symbols share one number</text>${s1}
<line x1="48" x2="1552" y1="352" y2="352" stroke="#363840"/><text class="t" x="48" y="396">Size and use drawn apart</text><text class="u" x="48" y="422">Volume is bytes. Each dot is one file that depends on it.</text>${s2}</svg>`;
(async()=>{const b=await chromium.launch();const page=await b.newPage({viewport:{width:1600,height:890}});
 for(const [n,h] of [['data-model',model],['size-and-use',use]]){await page.setContent('<!doctype html><meta charset=utf-8><body>'+h);await page.screenshot({path:path.join(__dirname,n+'.png'),fullPage:true});}
 await b.close();})();
