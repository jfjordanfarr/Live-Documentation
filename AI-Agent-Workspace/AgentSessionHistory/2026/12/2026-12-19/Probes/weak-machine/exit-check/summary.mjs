// Compute physical input and control-ready timings for real 3D to 2D exits.
import {readFileSync,existsSync} from "node:fs";
const read=path=>JSON.parse(readFileSync(new URL(path,import.meta.url)));
console.log("| Trip | Slow signal at click | Input to handler | Capture | Handler to ready | Total | Tab to next frame |");
console.log("| --- | --- | ---: | ---: | ---: | ---: | ---: |");
for(const view of Object.keys(read("replay-views.json"))){
  if(!existsSync(new URL(view+".json",import.meta.url)))continue;
  const {events,measures,ready}=read(view+".json");
  const clicked=events.find(e=>e[0]==="click"&&e[3]==="2D");
  const down=events.find(e=>e[0]==="pointerdown"&&e[3]==="2D");
  const key=events.find(e=>e[0]==="keydown");
  const capture=measures.filter(m=>m[0]==="live-docs:switch-capture").at(-1)?.[2];
  console.log(`| [${view}](${view}.json) | ${clicked?.[4]?"yes":"no"} | ${clicked?.[2]-down?.[1]} | ${capture} | ${ready-clicked?.[2]} | ${ready-down?.[1]} | ${key?.[6]-key?.[1]} |`);
}
