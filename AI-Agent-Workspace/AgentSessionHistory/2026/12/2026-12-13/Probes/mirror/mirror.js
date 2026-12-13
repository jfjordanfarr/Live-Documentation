/** Keep the selected type references attached to one board. Mirror changes the reading direction and Peek lifts only the card’s face. */
import { computeBezierPath, computeSelfLoopStubs } from "./packages/explorer/src/client/views/connection-geometry";
import { transitionEase } from "./packages/explorer/src/client/views/perspectiveGeometry";
import { MIRROR_TURN_MS, turnAngle, turnStrength } from "./packages/explorer/src/client/views/localView/mirror-turn";
import { writeReads } from "./packages/explorer/src/client/views/localView/reading-direction";

const { file, neighbour, links, local, between } = STUDY;
const get = selector => document.querySelector(selector);
const stage = get("#stage"), board = get("#board"), words = get("#words");
const [left,right] = document.querySelectorAll(".sleeve");
const frame = get("#frame"), lid = get(".lid"), slider = get("input");
const mirror = get("#mirror"), peek = get("#peek"), single = get("#one"), all = get("#all");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const spin = document.documentElement.dataset.mirror === "turn";
const original = links.find(l => l.offer === "WorldSky" && l.use === "worldSkyFromDataset");
const rows = new Map();
let one = false, pinned, preview, width, opening = 0, rotation = 0;
let hinge, turn, tick, centre, peerCentre, space, stacked;
const pressed = (el,v) => el.setAttribute("aria-pressed",String(Boolean(v)));
const shown = l => !one || l === original || links.indexOf(l) >= local;
const touches = (l,name) => l.offer === name || l.use === name;
const px = n => n+"px";
function text(name, other, title = false) {
  const el = document.createElement(title ? "div" : "button");
  el.className = title ? "caption" : "row";
  el.textContent = name.replace(/ \((function|interface)\)$/, "");
  (other ? get("#peer-words") : words).append(el);
  const row = { name, other, title, el };
  rows.set(name,row);
  if (title) return;
  row.offer = links.some(l => l.offer === name);
  el.dataset.name = name;
  el.setAttribute("aria-label",name);
  row.enter = e => {
    if (e.pointerType !== "touch" && !tick && !el.disabled) { preview = name; emphasis(); }
  };
  el.addEventListener("pointerenter",row.enter);
  el.addEventListener("focus",() => {
    if (el.matches(":focus-visible")) { preview = name; emphasis(); }
  });
  row.leave = () => { if (preview === name) { preview = null; emphasis(); } };
  el.addEventListener("blur",row.leave);
  el.addEventListener("pointerleave",row.leave);
  el.addEventListener("click",() => {
    pinned = pinned === name ? null : name;
    preview = null;
    emphasis();
  });
}

text(file,false,true);
// Stagger the two sides so that each symbol retains its own line as the names move to their pins.
const order = ["WorldSky","worldSkyFromDataset","SpatialLightRig (interface)","spatialLightRig (function)",
  "ExternalDoorwayOptions","hasExternalDoorway","ChamberShape","computeClusterLights","ClusterBounceLight",
  "createSpatialLightingUniforms","SpatialLightingUniforms","applySpatialLightingUniforms","uploadClusterLights"];
for (const name of order) {
  if (!links.some(l => touches(l,name))) throw Error("Unmapped name in the trial");
  text(name,false);
}
text(neighbour,true,true);
for (const l of links.slice(local)) text(l.use,true);

function emphasis() {
  const active = preview || pinned;
  const visible = links.filter(shown);
  const picked = visible.filter(l => !active || touches(l,active));
  for (const l of links) for (const el of l.parts) {
    el.style.display = visible.includes(l) ? "" : "none";
    el.classList.toggle("quiet",!picked.includes(l));
  }
  for (const {name,el,plug} of rows.values()) {
    if (!plug) continue;
    const present = visible.some(l => touches(l,name));
    const dim = !picked.some(l => touches(l,name));
    el.classList.toggle("quiet",dim);
    el.disabled = !present;
    plug.style.display = present ? "" : "none";
    plug.classList.toggle("quiet",dim);
    pressed(el,name === pinned);
  }
  const status = active ? rows.get(active).offer
    ? active + " is used by " + picked.map(l => l.use).join(", ")
    : active + " uses " + picked.map(l => l.offer).join(", ")
    : "Select a name to trace its wires · " + (links.length-local) + " of " + between + " links between files shown";
  if (get("#status").textContent !== status) get("#status").textContent = status;
}

function node(parent,tag,attrs={}) {
  const el = document.createElementNS("http://www.w3.org/2000/svg",tag);
  for (const [name,value] of Object.entries(attrs)) el.setAttribute(name,value);
  parent.append(el);
  return el;
}
function gradient(parent,id,start,end) {
  const paint = node(parent,"linearGradient",{id,gradientUnits:"userSpaceOnUse",x1:start,x2:end,y1:0,y2:0});
  node(paint,"stop",{offset:0,"stop-color":"var(--role-offers)"});
  node(paint,"stop",{offset:1,"stop-color":"var(--role-uses)"});
  return "url(#"+id+")";
}
function cable(holder,d,paint) {
  if (holder.parentNode.id === "behind") node(holder,"path",{class:"veil",d});
  node(holder,"path",{class:"wire",stroke:paint,d});
}
function rect(el,x,y,w,h) {
  Object.assign(el.style,{left:px(x),top:px(y),width:px(w),height:px(h)});
}
function setRows(list,box,spacing) {
  let i = 0;
  for (const row of list) {
    row.center = box.x + box.w/2;
    row.y = row.title ? box.y + box.top/2 : box.y + box.top + spacing*(i++ + .5);
    row.x = box.x + (row.offer ? box.w - box.inset : box.inset);
    row.el.style.top = px(row.y);
    if (row.title) continue;
    row.el.style.height = px(Math.min(spacing,34));
    row.limit = box.w - box.inset*2 - 19;
    row.side = box.w/2 - box.inset - 11;
    row.el.style.width = "max-content";
  }
}
function layout() {
  width = board.clientWidth;
  const height = board.clientHeight, stack = width < 680;
  const top = stack ? 35 : 50;
  const gap = stack ? 27 : Math.min(135,Math.round(width*.077));
  const peerWidth = stack ? Math.min(width-77,299) : Math.min(298,Math.round(width*.26));
  const peerStep = stack ? 30 : 52;
  const peerHeight = top + peerStep*2 + 8;
  const area = height - (stack ? peerHeight+gap : 0);
  const pitch = Math.min(44,Math.floor((area-top-39)/order.length));
  const h = top + pitch*order.length + 12;
  const w = Math.min(610,stack ? width-90 : width-69-gap-peerWidth);
  const x = Math.round((width-w-(stack?0:gap+peerWidth))/2)+ (stack ? 0 : 19);
  const y = Math.round((area-h)/2);
  const peerX = stack ? Math.round((width-peerWidth)/2) : x+w+gap;
  const peerY = stack ? y+h+gap : Math.round((height-peerHeight)/2);
  const inset = stack ? 11 : 15;
  board.style.setProperty("--pitch",px(pitch));
  board.style.setProperty("--top",px(top));
  rect(get("#rear"),x,y,w,h);
  const rail = 2*inset;
  rect(lid,x+rail,y+top,w-2*rail,h-top);
  rect(left,x,y+top,rail,h-top);
  rect(right,x+w,y+top,rail,h-top);
  lid.style.setProperty("--depth",px(h*10));
  rect(get("#neighbour"),peerX,peerY,peerWidth,peerHeight);
  const group = other => [...rows.values()].filter(row => row.other === other);
  setRows(group(false),{x,y,w,top,inset},pitch);
  setRows(group(true),{x:peerX,y:peerY,w:peerWidth,top,inset},peerStep);
  const front = get("#front"), behind = get("#behind");
  get("#peer-pins").replaceChildren();
  front.replaceChildren();
  behind.replaceChildren();
  for (const r of rows.values()) r.fullWidth = r.el.offsetWidth+2;
  const widest = Math.max(...group(false).filter(r => !r.title).map(r => r.fullWidth));
  const mid = x + w/2, channel = Math.min(84, Math.max(stack ? 17 : 24,w/2-widest-inset-15));
  centre = mid;
  peerCentre = peerX + peerWidth/2;
  space = gap;
  stacked = stack;
  const cablePaint = gradient(behind,"inside",mid+w*.34,mid-w*.34);
  const outside = gradient(front,"outside",x+w-inset,peerX+inset);
  const ranks = new Map();

  // Rank the closest pair first. Consecutive nested turns need different return heights to
  // remain separately traceable where the product normally clips them at the card's edge.
  const row = name => rows.get(name);
  const span = l => Math.abs(row(l.offer).y-row(l.use).y);
  const rank = (a,b) => {
    const key = a.name + Math.sign(b.y-a.y);
    const n = ranks.get(key) || 0;
    ranks.set(key,n+1);
    return n;
  };
  for (const l of links.slice(0,local).sort((a,b) => span(a)-span(b))) {
    const from = row(l.offer), to = row(l.use);
    const g = node(front,"g"), back = node(behind,"g");
    l.parts = [g,back];
    function hook(a,b,offered) {
      const tier = rank(a,b);
      const shape = {reach:stack ? 15 : 23,baseWidth:4,curlAmount:(stack ? 12 : 15)+6*tier,taper:.32};
      const polygon = computeSelfLoopStubs(from,to,{provider:x+w,consumer:x},shape,{provider:2*tier,consumer:2*tier});
      const points = offered ? polygon.providerPoints : polygon.consumerPoints;
      node(g,"polygon",{class:offered?"offers":"uses",points});
      const ends = points.split(" ").map(p => p.split(",").map(Number));
      return (ends[ends.length/2-1][1]+ends[ends.length/2][1])/2;
    }
    const sy = hook(from,to,true), ey = hook(to,from,false);
    const lane = (l.offer==="WorldSky" ? -.37 : .37)*channel;
    const d = ["M",x+w,sy,"H",mid+channel,"C",mid+lane,sy,mid+lane,ey,mid-channel,ey,"H",x].join(" ");
    cable(back,d,cablePaint);
  }
  for (const [i,l] of links.slice(local).entries()) {
    const a = row(l.offer), b = row(l.use);
    const g = node(front,"g");
    l.parts = [g];
    if (!stack) cable(g,computeBezierPath(a,b).d,outside);
    else {
      // Keep the two outward leads clear of the short local curls on the smaller board.
      const right = x+w+38-i*5, left = peerX-22-i*5, low = y+h+19-i*6;
      const d = ["M",a.x,a.y,"H",right-9,"q 9 0 9 9 V",low-8,"q 0 8 -8 8 H",left+8,
        "q -8 0 -8 8 V",b.y-8,"q 0 8 8 8 H",b.x].join(" ");
      cable(g,d,outside);
    }
  }
  for (const r of rows.values()) {
    if (r.title) continue;
    const position = r.offer ? {x:r.x-6,y:r.y-6,width:12,height:12,rx:1} : {cx:r.x,cy:r.y,r:6.5};
    r.plug = node(r.other?get("#peer-pins"):front,r.offer?"rect":"circle",{...position,class:"pin "+(r.offer?"offers":"uses"),"data-pin":r.name});
    r.plug.addEventListener("click",e => { e.stopPropagation(); r.el.click(); });
    r.plug.addEventListener("pointerenter",r.enter);
    r.plug.addEventListener("pointerleave",r.leave);
    r.available = Math.min(r.side-channel, r.fullWidth);
  }
  draw();
  emphasis();
}

function draw() {
  const angle = turnAngle(rotation,true);
  const side = rotation < .5 ? 1 : -1;
  const turning = spin && !stacked;
  const scale = turning ? Math.cos(angle*Math.PI/180) : side;
  const project = x => width/2 + (x-width/2)*scale;
  // Both faces keep their width. In the turn the neighbour passes behind the selected card.
  // A crossing that is hidden by the card has no span to draw between them.
  const moveCard = (root,x) => {
    root.style.transform = "translateX("+px((x-width/2)*(scale-side))+") scaleX("+side+")";
  };
  moveCard(frame,centre);
  moveCard(get("#peer"),peerCentre);
  const strength = turnStrength(angle);
  board.style.opacity = turning ? 1 : .62 + .38*Math.abs(Math.cos(angle*Math.PI/180));
  get("#peer").style.opacity = get("#peer-words").style.opacity = turning ? strength : 1;
  if (turning) {
    const dx = (Math.abs(scale)-1)*(peerCentre-centre);
    for (const l of links.slice(local)) {
      const group = l.parts[0];
      group.style.setProperty("--peer",space+dx<0 ? 0 : strength);
      const b = rows.get(l.use);
      group.firstChild.setAttribute("d",computeBezierPath(rows.get(l.offer),{x:b.x+dx,y:b.y}).d);
    }
  }
  const lift = transitionEase(opening);
  const split = transitionEase(opening*2);
  lid.style.transform = "perspective(var(--depth)) rotateX("+(96*lift)+"deg)";
  const conceal = 1-transitionEase((opening-.58)/.26);
  left.style.transform = "scaleX("+conceal+")";
  right.style.transform = "scaleX("+(-conceal)+")";
  for (const r of rows.values()) {
    let x = r.center;
    if (!r.title) {
      const size = Math.min(r.fullWidth,r.limit);
      const narrow = r.other ? size : r.available;
      const actual = size + (narrow-size)*split;
      r.el.style.width = px(actual);
      if (!r.other) x += (r.offer?1:-1)*(r.side-actual/2)*split;
    }
    r.el.style.left = px(project(r.center) + side*(x-r.center));
  }
  writeReads(get("main"),scale < 0 ? "usesFirst" : "offersFirst");
  mirror.title = scale < 0 ? "Read connections left to right" : "Read connections right to left";
  slider.value = Math.round(100*opening);
  pressed(mirror,turn ? turn.to : rotation === 1);
  pressed(peek,hinge ? hinge.to : opening > 0);
}

function move(from,to,ms) {
  return {from,to,start:performance.now(),duration:ms*Math.abs(to-from)};
}
function animate(now) {
  tick = 0;
  function next(part) {
    const fraction = reduced.matches || !part.duration ? 1 : Math.max(0,Math.min(1,(now-part.start)/part.duration));
    return fraction === 1 ? part.to : part.from + (part.to-part.from)*fraction;
  }
  if (turn) {
    rotation = next(turn);
    if (rotation === turn.to) turn = null;
  }
  if (hinge) {
    opening = next(hinge);
    if (opening === hinge.to) hinge = null;
  }
  draw();
  if (turn || hinge) tick = requestAnimationFrame(animate);
}
function start() {
  if (tick) cancelAnimationFrame(tick);
  preview = null;
  emphasis();
  animate(performance.now());
}
function filter(only) {
  one = only;
  pressed(single,one);
  pressed(all,!one);
  if (!links.some(l => shown(l) && touches(l,pinned))) pinned = null;
  preview = null;
  emphasis();
}
single.addEventListener("click",() => filter(true));
all.addEventListener("click",() => filter(false));
mirror.addEventListener("click",() => {
  turn = move(rotation,1-(turn?.to ?? rotation),spin && !stacked ? MIRROR_TURN_MS : 300);
  start();
});
peek.addEventListener("click",() => {
  hinge = move(opening,(hinge?.to ?? opening) ? 0 : 1,980);
  start();
});
slider.addEventListener("input",() => {
  opening = Number(slider.value)/100;
  hinge = null;
  start();
});
function clear() { pinned = preview = null; emphasis(); }
stage.addEventListener("click",e => { if (!e.target.closest("button")) clear(); });
window.addEventListener("keydown",e => {
  if (e.key === "Escape") {
    clear();
    hinge = move(opening,0,980);
    start();
  }
});
new ResizeObserver(layout).observe(board);
layout();
