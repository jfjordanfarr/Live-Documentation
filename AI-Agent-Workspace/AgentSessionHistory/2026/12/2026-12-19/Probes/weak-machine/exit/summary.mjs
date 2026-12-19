// Print one row per completed visit. Evaluate from the physical pointer-down event to a frame after controls re-enable.
import {readFileSync,readdirSync} from "node:fs";
const here=new URL(".",import.meta.url);
console.log("| Link | Costly draws | Last nodes | Input to click | Click to controls | Total | Visible / total | Tab to next rAF |");
console.log("| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |");
for (const path of readdirSync(here).filter(p=>p.endsWith(".json"))) {
  const {view,variant,events,costs,cards,visible,ready,at}=JSON.parse(readFileSync(new URL(path,here)));
  const down=events.find(e=>e[0]==="pointerdown"),click=events.find(e=>e[0]==="click"),tab=events.find(e=>e[0]==="keydown");
  const last=costs.at(-1);
  const untilReady=time=>ready?ready-time:">"+(at-time);
  console.log(`| [${view} ${variant}](${path}) | ${costs.filter(c=>c[2]>0).length} | ${last?.[3]??"—"} | ${click?.[2]-down?.[1]||"—"} | ${untilReady(click[2])} | ${untilReady(down[1])} | ${visible} / ${cards} | ${tab?.[4]-tab?.[1]||"—"} |`);
}
