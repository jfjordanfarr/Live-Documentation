/** Try an outward trip from a pinned wire in the actual Explorer without changing its sources. */
import { readFileSync } from "node:fs";
const local = (file: string) => readFileSync(new URL(file, import.meta.url), "utf8");
export const returnStyle = local("return.css");

function once(text: string, before: string, after: string) {
  if (text.split(before).length !== 2) throw Error("Check Explorer source at " + before);
  return text.replace(before, () => after);
}

// Compose this with other transforms for the same client entry point.
export function transformIndex(text: string) {
  const dest = "    onOpenReference: line => openReference(line),";
  return once(
    text,
    dest,
    dest +
      `
    worldReference: line => {
      if(shownMoment) return;
      const visit=worldMapView.roadForReference?.(line);
      if(!visit)return;
      return {label:visit.label,open(){
        historyControl.leave();
        setActiveView("world",state.perspective);
        state.view="world";
        renderCurrentView("show");
        visit.open();
      }};
    },`,
  );
}

// The same ordered tuple identifies a reference on both maps. Never match on
// a route caption, a pair of filenames, their directory or the most recent pin.
function board(text: string) {
  const index = `
  let referenceRoads;
  function roadForReference(line) {
    if(!referenceRoads) {
      referenceRoads=new Map();
      for(const road of model.roads) for(const member of road.lines) {
        const key=referenceKey(member);
        referenceRoads.set(key,referenceRoads.has(key)?null:road);
      }
    }
    const road=referenceRoads.get(referenceKey(line));
    if(!road)return;
    const label=road.from+" → "+road.to+(road.door?.name?" · "+road.door.name:"");
    return {label,open(){
      render();
      controller.pin({kind:"road",id:road.id});
      controller.markReference(line);
      root.querySelector('.world-evidence [data-open-reference][aria-current="true"]')?.focus({preventScroll:true});
      controller.hideTooltip();
    }};
  }
  `;
  const start = "  let controller: WorldMapController | null = null;";
  const mark = "    markReference: (line) => { pendingReference = line; },";
  return (
    'import {referenceKey} from "../../reference";\n' +
    once(once(text, start, index + start), mark, mark + "\n    roadForReference,")
  );
}
function answers(text: string) {
  const newPair = `
    const world = pinned && this.host.worldReference ? (line, label) => {
      const trip = this.host.worldReference(line);
      if(!trip) return;
      const named=new URLSearchParams(location.search).get("outward")==="named";
      const button=document.createElement("button");
      button.type="button";
      button.className="world-reference"+(named?" named":" reference-pair-label");
      button.title="Show on World Map · "+trip.label;
      button.setAttribute("aria-label",named?"World Map · "+trip.label+" · "+label:label+" · Show on World Map · "+trip.label);
      const icon=document.querySelector('.nav-item[data-view="world"] svg')?.cloneNode(true);
      if(icon)button.append(icon);
      const words=document.createElement("span");
      words.textContent=named?"World Map":label;
      button.append(words);
      button.addEventListener("click",e=>{
        const selection=window.getSelection();
        if(e.detail && selection && !selection.isCollapsed && selection.containsNode(button,true))return;
        this.close();
        trip.open();
      });
      return {named,button};
    } : undefined;
    return referencePair(lines, {
      world,`;
  return once(text, "    return referencePair(lines, {", newPair);
}
function pair(text: string) {
  const label = '    detail.append(part("label", label));';
  const source = once(
    text,
    "usesFirst, action }: ReferencePairOptions",
    "usesFirst, action, world }: ReferencePairOptions",
  );
  return once(
    once(
      source,
      label,
      `    const visit=world?.(line,label);
    if(!visit || visit.named) detail.append(part("label", label));`,
    ),
    "    pair.append(detail);",
    `    if(visit)detail.append(visit.button);
    pair.append(detail);`,
  );
}

export const returnPlugin = {
  name: "world-reference",
  setup(loader: any) {
    loader.onLoad(
      { filter: /\/(worldMap\/index|localView\/(controller|wire-answers)|panels\/reference-pair)\.ts$/ },
      ({ path }: any) => {
        const text = readFileSync(path, "utf8");
        const callback = "      onOpenReference: options.onOpenReference,";
        const contents = path.endsWith("worldMap/index.ts")
          ? board(text)
          : path.endsWith("/controller.ts")
            ? once(text, callback, callback + "\n      worldReference: options.worldReference,")
            : path.endsWith("/wire-answers.ts")
              ? answers(text)
              : pair(text);
        return { loader: "ts", contents };
      },
    );
  },
};
