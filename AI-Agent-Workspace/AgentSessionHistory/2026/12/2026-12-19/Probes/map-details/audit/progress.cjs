// Replay the same wheel journey after suppressing just the zero-progress transform write.
const fs=require("node:fs"),path=require("node:path");
const [source,out]=process.argv.slice(2);
fs.cpSync(source,out,{recursive:true});
const file=path.join(out,'static/index.js'),js=fs.readFileSync(file,'utf8');
const p=js.indexOf('mapAnimationTarget={x:');
const s=js.slice(p,p+590);
const q=s.match(/(\w+)>=1&&\(\w+.mapAnimationTarget=null,[^;]*?\)\),(\w+)\(\),\1<1&&/);
if(p===-1||!q) throw new Error(s);
fs.writeFileSync(file,js.replace(s,s.replace(q[0],q[0].replace(','+q[2]+'(),',','+q[1]+'>0&&'+q[2]+'(),'))));
