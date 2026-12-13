/** Size and space matched openings before projecting either the roads or the walls.
 * An unmatched setting stays a hollow stub on the board. It cannot admit light. */
type Block = {cx:number;cy:number;r:number;w:number;d:number;z0:number;h:number};
type Face = "E"|"S"|"W"|"N";
function grid(box:Block,face:Face,count:number,theta:number) {
  if (count === 0) return [];
  const drum=!!box.r;
  const axis=face==="E"||face==="W"?box.d:box.w;
  const width=drum?box.r*1.22:axis*.82, height=box.h*.76;
  const columns=Math.min(count,Math.max(1,Math.ceil(Math.sqrt(count*width/height))));
  const rows=Math.ceil(count/columns);
  const step=Math.min(width/columns,height/rows);
  const span=Math.min(23,step*.76);
  const eye=Math.PI/4-theta;
  const normal=({E:0,S:Math.PI/2,W:Math.PI,N:-Math.PI/2})[face];
  const bearing=eye+(Math.sin(normal-eye)>0?.62:-.62);
  return Array.from({length:count},(_,i)=>{
    const row=Math.floor(i/columns);
    const n=Math.min(columns,count-row*columns);
    const across=(i%columns-(n-1)/2)*Math.min(step,31);
    const up=((rows-1)/2-row)*Math.min(step,31);
    const a=bearing+(face==="S"||face==="W"?-1:1)*across/Math.max(1,box.r);
    const dx=drum?Math.cos(a):face==="E"?1:face==="W"?-1:0;
    const dz=drum?Math.sin(a):face==="S"?1:face==="N"?-1:0;
    const x=drum?box.r*dx:dx?dx*box.w/2:across;
    const z=drum?box.r*dz:dz?dz*box.d/2:across;
    return {p:[box.cx+x,box.cy+z,box.z0+box.h/2+up] as [number,number,number],
      out:[dx,dz] as [number,number], centre:[x,up,z], span};
  });
}
/** Divide a busy wall into shared frames before its panes shrink beyond
 * recognition. Keep offers and uses apart. Each route retains its own key
 * and file set even if its last few pixels are shared with another route. */
export function panes(box:Block,face:Face,doors:ReadonlyArray<{role:Opening["role"]}>,theta=0){
  const max=Math.min(24,Math.max(2,Math.floor((box.r?box.r*1.22:face==="E"||face==="W"?box.d:box.w)*box.h/164)));
  const groupSize=doors.length<=max?1:Math.ceil(doors.length/(max-1));
  const batches={uses:0,offers:0};
  const indices=new Map<string,number>();
  const slot=doors.map(({role})=>{
    const key=role+Math.floor(batches[role]++/groupSize);
    if(!indices.has(key))indices.set(key,indices.size);
    return indices.get(key)!;
  });
  const positions=grid(box,face,indices.size,theta);
  return slot.map(i=>positions[i]);
}
export interface Opening {
  centre: [number,number,number];
  span: number;
  role:"offers"|"uses";
  key:string;
  files:string[];
}

type Point = [number,number];
type Curve = [Point,Point,Point,Point];
const between=(a:Point,b:Point,t:number):Point=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];

// Roads with one shared outlet and the same destination system can share
// the first stretch. Split each original cubic without changing either end.
function split([a,b,c,d]:Curve) {
  const t=.43;
  const ab=between(a,b,t),bc=between(b,c,t),cd=between(c,d,t);
  const p=between(ab,bc,t),q=between(bc,cd,t);
  return [a,ab,p,between(p,q,t),q,cd,d];
}
export function branches(paths:SVGPathElement[],scale:number){
  const groups=new Map<string,SVGPathElement[]>();
  for(const path of paths){
    const key=path.dataset.branch!;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key)!.push(path);
  }
  for(const group of groups.values()){
    if(group.length===1)continue;
    const routes=group.map(path=>split(JSON.parse(path.dataset.curve!)));
    const mean=routes[0].map((_,i)=>routes.reduce((a,r,j)=>between(a,r[i],1/(j+1)),[0,0] as Point));
    const near=Math.min(1,Math.max(0,(scale-.98)/1.18));
    const share=1-near*near*(3-2*near);
    group.forEach((path,i)=>{
      const [a,b,c,d,e,f,g]=routes[i].map((p,j)=>between(p,mean[j],j<2?0:share));
      path.setAttribute("d","M"+a+" C"+b+" "+c+" "+d+" C"+e+" "+f+" "+g);
      path.dataset.shared=String(share);
    });
  }
}
