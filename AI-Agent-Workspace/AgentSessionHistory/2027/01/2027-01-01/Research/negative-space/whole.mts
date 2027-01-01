// The scan as the whole; the scene held against it.
import fs from "node:fs";
const { readScan } = await import("/workspaces/Live-Documentation/packages/stored-form/src/storedForm.ts");
for (const n of process.argv.slice(2)) {
 const html = fs.readFileSync(`/tmp/claude-1000/s/791865081162/scratchpad/pages/${n}.html`,"utf8"); const scans = [...html.matchAll(/<script id="live-docs-stored-scan[^"]*" type="application\/octet-stream">([^<]*)<\/script>/g)].map(m=>Buffer.from(m[1].trim(),"base64")).filter(b=>b.length);
 const d = JSON.parse(fs.readFileSync(`${import.meta.dirname}/data/${n}.json`,"utf8"));
 const files:any[] = []; let head:any; for (const b of scans) { const r = await readScan(new Uint8Array(b)); if (!r.ok) { console.log(n, r.reason); continue; } files.push(...r.value.files); head ??= r.value.head; if (n==="requests") console.log(Object.keys(r.value), Object.keys(r.value.files[0]), Object.keys(r.value.head??{})); }
 const there = new Set<number>(); for (const day of d.days) { for (const i of day.came) there.add(i); for (const i of day.left) there.delete(i); } const today = new Set([...there].map(i=>d.paths[i]));
 const houses = new Set<string>(); const walk = (f:any)=>{ for (const u of f.u) typeof u[4]==="number" ? houses.add(d.files[u[4]][0]) : walk(u[4]); }; for (const s of d.systems) if (s.nest) walk(s.nest);
 const inScan = files.map(f=>f.codePath); const notScene = inScan.filter(p=>!today.has(p)), noHouse = [...today].filter(p=>!houses.has(p)), everNoHouse = d.paths.filter((p:string)=>!houses.has(p));
 const symbols = files.reduce((s,f)=>s+f.symbols.length,0), cut = files.filter(f=>f.symbols.length>14).length;
 // Dependencies: what of them becomes a wire, and what does not.
 let deps=0, toFile=0, outside=0, other:Record<string,number>={}; for (const f of files) for (const dep of f.dependencies) { deps++; const k = dep.target?.kind ?? dep.kind ?? Object.keys(dep).join(); other[k]=(other[k]??0)+1; }
 console.log(`${n}: scan files ${files.length}, in scene today ${today.size}, of the scan not in the scene ${notScene.length} (${notScene.slice(0,4).join(", ")}), today without building ${noHouse.length} (${noHouse.slice(0,4).join(", ")}), ever without building ${everNoHouse.length}/${d.paths.length}; symbols ${symbols}; files with more than 14 names ${cut}; deps ${deps} ${JSON.stringify(other)}`);
 if (n==="requests") console.log(JSON.stringify(files[3]).slice(0,1500));
}
