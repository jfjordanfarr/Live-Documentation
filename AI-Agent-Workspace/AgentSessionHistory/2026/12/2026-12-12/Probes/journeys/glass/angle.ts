/** Ask the camera to keep the pin's neighbours in their directions on the actual cards, including Mirror. */
type Delta={x:number,y:number,z:number,dx:number,dy:number};
export type Pose={yaw:number,elevation:number,bank:number};
export const radians=Math.PI/180;
export const wrap=(angle:number)=>Math.atan2(Math.sin(angle),Math.cos(angle));
export function onScreen({x,y,z}:Delta,{yaw,elevation,bank}:Pose){
  const across=x*Math.cos(yaw)-z*Math.sin(yaw);
  const down=(x*Math.sin(yaw)+z*Math.cos(yaw))*Math.sin(elevation)-y*Math.cos(elevation);
  return [across*Math.cos(bank)+down*Math.sin(bank),down*Math.cos(bank)-across*Math.sin(bank)];
}
export function aim(points:Delta[],start:Pose,maxRoll=65){
  if(!points.length)return start;
  let best=start, score=-Infinity;
  // Take the mean angular agreement of visible directions. A quarter turn costs as much as one
  // neighbour moving a quarter of the way around the pin. Don't favour the farthest card.
  for(let i=-180;i<180;i+=2){
    const yaw=start.yaw+i*radians;
    const pose={yaw,elevation:start.elevation,bank:0};
    let same=1, cross=0;
    for(const p of points){
      const [x,y]=onScreen(p,pose);
      const scale=Math.hypot(x,y)*Math.hypot(p.dx,p.dy);
      if(scale<1e-6)continue;
      same+=(x*p.dx+y*p.dy)/scale;
      cross+=(y*p.dx-x*p.dy)/scale;
    }
    const bank=Math.max(-maxRoll*radians,Math.min(maxRoll*radians,Math.atan2(cross,same)));
    const rank=same*Math.cos(bank)+cross*Math.sin(bank)+Math.cos(yaw-start.yaw);
    if(rank>score){score=rank;best={...pose,bank};}
  }
  return best;
}
