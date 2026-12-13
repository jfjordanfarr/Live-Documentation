/** Settle each system once for both sides of the glass. The bearing knows nothing about the tour. */
import { Vector3 } from "three";
import type { ExplorerGraphPayload } from "../../shared/types";
import type { ForceGraphTuning } from "../types";
import { spatialGraphOf } from "./forceGraphData";
import { easeSpatialLayout, spatialNodeRadius, type SpatialNode } from "./forceGraphLayout";
import { computeFilePolarities, FLOW_POLARITY_PRESETS, type FlowPolarityPreset } from "./forceGraphPolarity";
import { solidFor } from "./worldMap/layout";
import type { WorldPiece } from "./worldMap/model";

export type Gravity = FlowPolarityPreset | "free" | "singles" | "estate";
const point = (node:SpatialNode) => new Vector3(node.x!,node.y!,node.z!);
export function arrangement(graph:ExplorerGraphPayload, tuning:ForceGraphTuning, gravity:Gravity){
  const profile = computeFilePolarities(graph.nodes,graph.links);
  function wholeScan(){
    const all=spatialGraphOf(graph,()=>true);
    return easeSpatialLayout(all.nodes,all.links,tuning,"flow",{maxTicks:1000,
      polarity:{of:n=>profile.get(n.id),settings:FLOW_POLARITY_PRESETS.hyphae}});
  }
  // Only re-centre the chosen files. Keep their relative positions, including any extra empty space.
  const full=gravity==="estate"?wholeScan():undefined;
  function slice(files:readonly string[],scene:ReturnType<typeof wholeScan>){
    const nodes=scene.nodes.filter(n=>files.includes(n.id));
    const centre=nodes.reduce((v,n)=>v.add(point(n)),new Vector3()).divideScalar(nodes.length);
    const byId=new Map(nodes.map((n,index)=>[n.id,{...n,index,...point(n).sub(centre)}]));
    const at=(node:string|SpatialNode)=>byId.get(typeof node==="string"?node:node.id);
    const links=scene.links.flatMap(l=>{
      const source=at(l.source),target=at(l.target);
      return source&&target?[{...l,source,target}]:[];
    });
    return {...scene,nodes:[...byId.values()],links};
  }
  function settle(piece:Pick<WorldPiece,"files">){
    const data = spatialGraphOf(graph, n=>piece.files.includes(n.id));
    const pairs = data.links.flatMap(l=>{
      const a=l.source;
      const b=l.target;
      return [...(l.forward ? [[a,b]] : []), ...(l.backward ? [[b,a]] : [])];
    });
    const room = gravity==="estate" ? slice(piece.files,full!) : easeSpatialLayout(data.nodes,data.links,tuning,"flow",{maxTicks:1000,
      polarity: gravity==="free" ? undefined : { of:n=>profile.get(n.id), settings:gravity==="singles"
        ? {...FLOW_POLARITY_PRESETS.hyphae,singles:true} : FLOW_POLARITY_PRESETS[gravity] }});
    const byId = new Map(room.nodes.map(n=>[n.id,n]));
    // Average one unit vector per directed pair so a long edge or a large source file has no extra vote.
    const delta = ([a,b]:string[])=>point(byId.get(b)!).sub(point(byId.get(a)!));
    const direction = pairs.reduce((sum,p)=>sum.add(delta(p).normalize()),new Vector3());
    return { ...room, direction, pairs, delta, source:new Map(data.nodes.map(n=>[n.id,n])) };
  }
  const cache=new Map<string,ReturnType<typeof settle>>();
  return {profile, room(piece:Pick<WorldPiece,"files"|"name">){
    if(!cache.has(piece.name)) cache.set(piece.name,settle(piece));
    return cache.get(piece.name)!;
  }};
}

/** A uniform fit for cubes. Shallow tiles and drums have less headroom than their width. */
export function inside(piece:WorldPiece,nodes:SpatialNode[],tuning:ForceGraphTuning){
  const centre=nodes.reduce((v,n)=>v.add(point(n)),new Vector3()).divideScalar(nodes.length);
  const max=Math.max(...nodes.map(n=>point(n).distanceTo(centre)+spatialNodeRadius(n,tuning)));
  const {w,h}=solidFor(piece.shape);
  return {centre,scale:.41*w/max,headroom:h/w};
}

/** Frame the whole room. Project falling height towards screen right as the map flattens. */
export function rightOf(direction:Vector3,degrees:number){
  const bearing=direction.clone().setY(0);
  if(bearing.lengthSq()<1e-8) bearing.set(1,0,0);
  const angle=degrees*Math.PI/180;
  return bearing.normalize().multiplyScalar(Math.cos(angle)).setY(-Math.sin(angle));
}
