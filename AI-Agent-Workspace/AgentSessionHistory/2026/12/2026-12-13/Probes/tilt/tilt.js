/** Put the production cards on a small fixed stage. A deliberate tilt releases one loop. */
import { createNodeCard } from "./packages/explorer/src/client/views/localView/card-factory";
import { buildSelfLoopEdges } from "./packages/explorer/src/client/views/localView/subgraph-builder";
import { computeBezierPath, computeSelfLoopStubs } from "./packages/explorer/src/client/views/connection-geometry";
import { transitionEase, tiltedMap } from "./packages/explorer/src/client/views/perspectiveGeometry";
import { buildTestCoverageMap } from "./packages/explorer/src/client/graph-helpers";

const study = LIGHTING_STUDY;
const find = selector => document.querySelector(selector);
const byId = new Map(study.nodes.map(n => [n.id, n]));
const backing = buildTestCoverageMap(study, id => id, byId);
const lightingFile = byId.get(study.subject), neighbour = byId.get(study.neighbour);
const pair = buildSelfLoopEdges(lightingFile).find(l => l.sourceSymbol === "worldSkyFromDataset" && l.targetSymbol === "WorldSky");
if (!pair) throw Error("No worldSkyFromDataset → WorldSky in this scan");
const lighting = find("#lighting"), stage = find("#map-container");
const slider = find("input"), tilt = find("#tilt");
const points = new Map();
const isSource = n => n === lightingFile;

// Clip this reading to three references. Retain the card maker’s actual label and anchor nodes,
// removing actions that would lead outside the study. Highlight only the pins on the three paths.
function face(n, symbols, holder) {
  const subject = isSource(n);
  const card = createNodeCard({
    presentation: () => ({
      subject, symbolOrder: "appearance", testBacking: backing.get(n.id) ?? [], docBacking: [],
      showTests: false, isPinned: () => false, isDirectlyPinned: () => false
    }),
    registerAnchor() {}
  }, n, subject ? "center" : "downstream", symbol => symbols.includes(symbol)).cloneNode(true);
  card.querySelectorAll(".node-path,.node-directory,.hub,.local-card-actions,.local-file-name-room,.local-symbol-pin,.local-symbol-more,.type-refs-indicator").forEach(node => node.remove());
  card.querySelectorAll("button").forEach(button => {
    const text = document.createElement("span");
    text.className = button.className;
    text.append(...button.childNodes);
    button.replaceWith(text);
  });
  const plugs = card.querySelectorAll(".dot");
  for (const plug of plugs) {
    const symbol = plug.dataset.symbol;
    const offered = plug.classList.contains("outbound");
    const attached = subject ? offered === (symbol !== pair.sourceSymbol) : !offered;
    if (!attached) plug.classList.add("idle");
    else points.set(symbol, plug);
  }
  holder.append(card);
  return card;
}

const [bounds, chamber] = study.outside;
const card = face(lightingFile, [pair.sourceSymbol, pair.targetSymbol, bounds.targetSymbol], lighting);
face(neighbour, [bounds.sourceSymbol, chamber.sourceSymbol], find("#neighbour"));

const test = backing.get(lightingFile.id).find(n => study.links.some(l =>
  l.source === n.id && l.target === lightingFile.id && l.targetSymbol === pair.sourceSymbol));
find("#test-name").textContent = test.name;
find("#imported").textContent = pair.sourceSymbol;
const others = study.links.filter(l => l.source === test.id && l.target === lightingFile.id && l.targetSymbol !== pair.sourceSymbol);
find("#others").textContent = "+ " + others.length + " more names from this file";
const dep = study.dependency;
find("#manifest").textContent = dep.owner;
find("#package").textContent = dep.name;
find("#range").textContent = dep.range;
const badges = document.querySelectorAll(".imports");
badges.forEach((badge,i) => badge.textContent = dep.name + " · " + dep.counts[i] + " imported names");

const mix = (a,b,t) => a + (b-a) * t;
const blend = (p,q,t) => ({ x: mix(p.x,q.x,t), y: mix(p.y,q.y,t) });
const xy = p => p.x + "," + p.y;
const pins = [pair.targetSymbol, pair.sourceSymbol];
const polygons = [...document.querySelectorAll(".lace")], wires = [...document.querySelectorAll(".outside")];
let layer = "wire", amount = 0, frame = 0, goingUp;
const media = matchMedia("(prefers-reduced-motion: reduce)");

// Preserve a legible type size and round pins on the sloping face. The centre of each label
// follows the same projection as the card. Counter the local scale at that centre, leaving
// enough foreshortening to see the turn without reducing the text to vertical lines.
function standType(projection, t) {
  for (const el of card.querySelectorAll(".node-title,.symbol-label-wrapper,.dot")) {
    const y = el.offsetTop + el.offsetHeight/2;
    const here = projection.project({ x: 0, y });
    const across = projection.project({ x: 1, y }).x - here.x;
    const down = projection.project({ x: 0, y: y+1 }).y - here.y;
    const size = 1 - (card.offsetWidth < 290 ? .25 : .19) * t;
    el.style.transform = "scale(" + size/across + "," + size/down + ")";
  }
}

// Unroll both tapered ends from the exact flat-map polygons. Both halves of each outline
// are swept along the same arc, ending tangent to the exposed span at the back.
function unfold(polygon, pin, end, side, t) {
  const shape = polygon.split(" ").map(s => s.split(",").map(Number));
  const half = shape.length/2;
  const reach = side * (end.x-pin.x);
  const line = shape.slice(0,half).map(([x,y],i) => {
    const [otherX,otherY] = shape.at(-1-i);
    const step = i/(half-1);
    const angle = step * Math.PI;
    return blend({x:(x+otherX)/2, y:(y+otherY)/2}, {
      x:pin.x + side*(reach*step + 38*Math.sin(angle)),
      y:mix(pin.y,end.y,(1-Math.cos(angle))/2)
    },t);
  });
  if (!t) return { shape:polygon, join:line.at(-1) };
  // A downward curl turns up as the end unfolds. Interpolating its two outlines independently
  // lets opposite sides cross and disappear. Keep the thickness normal to the current centreline.
  const points = shape.map((_,i) => {
    const k = Math.min(i,shape.length-1-i);
    const before = line[Math.max(0,k-1)], after = line[Math.min(half-1,k+1)];
    const dx = after.x-before.x, dy = after.y-before.y;
    const [x,y] = shape[k], [otherX,otherY] = shape.at(-1-k);
    const radius = mix(Math.hypot(x-otherX,y-otherY)/2,1.12,t);
    const scale = (i < half ? 1 : -1) * radius/Math.hypot(dx,dy);
    return {x:line[k].x-dy*scale, y:line[k].y+dx*scale};
  });
  return { shape: points.map(xy).join(" "), join: line.at(-1) };
}

function gradient(id, from, to) {
  const g = find(id);
  for (const axis of ["x","y"]) {
    g.setAttribute(axis+"1",from[axis]);
    g.setAttribute(axis+"2",to[axis]);
  }
}

function endpoint(name, bounds) {
  const dot = points.get(name);
  const rect = dot.getBoundingClientRect();
  return { x: (dot.classList.contains("outbound") ? rect.right : rect.left)-bounds.left,
    y: (rect.top+rect.bottom)/2 - bounds.top };
}

function draw(t) {
  amount = t;
  slider.value = Math.round(100*t);
  const width = card.offsetWidth, height = card.offsetHeight;
  const turn = width < 290 ? .27 : width < 340 ? .30 : .35;
  const projection = tiltedMap(t*turn, { x: width/2, y: height }, Math.max(800,height*3));
  card.style.transform = projection.transform(width/2,height);
  standType(projection, t);
  const bounds = stage.getBoundingClientRect(), flat = lighting.getBoundingClientRect();
  const left = flat.left-bounds.left, top = flat.top-bounds.top;
  const [offered, used] = pins.map(name => endpoint(name,bounds));
  const cardBox = card.getBoundingClientRect();
  const edge = (p,side) => {
    const upper = projection.project({ x: side > 0 ? width : 0, y: 0 });
    return left + mix(upper.x, side > 0 ? width * .5 + cardBox.width*.5 : width*.5-cardBox.width*.5,
      (p.y+bounds.top-cardBox.top)/cardBox.height);
  };
  const stubs = computeSelfLoopStubs(offered,used, { provider: edge(offered,1), consumer: edge(used,-1) });
  const open = layer === "wire" ? transitionEase(t) : 0;
  const ends = [offered,used].map((pin,i) => {
    const sign = i ? -1 : 1;
    // Start the rear span outside the moving side. An endpoint inset by a fixed distance
    // from the original face crossed the filename halfway through the turn on a phone.
    const end = { x:edge(pin,sign) + sign*10, y:top + 66 };
    const curve = unfold(i ? stubs.consumerPoints : stubs.providerPoints, pin, end, sign, open);
    polygons[i].setAttribute("points",curve.shape);
    return curve.join;
  });
  const [a,b] = ends;
  gradient("#around",b,a);
  const length = (a.x-b.x)*.35;
  find("#strand").setAttribute("d","M"+xy(a)+" C"+xy({x:a.x-length,y:a.y})+" "+xy({x:b.x+length,y:b.y})+" "+xy(b));
  find("#under").style.visibility = layer === "wire" ? "" : "hidden";
  const narrow = getComputedStyle(stage).getPropertyValue("--stacked") === "1";
  for (const [i,wire] of wires.entries()) {
    const ref = study.outside[i], a = endpoint(ref.targetSymbol,bounds), b = endpoint(ref.sourceSymbol,bounds);
    if (i===0) gradient("#direct",a,narrow ? { x:a.x, y:b.y } : { x:b.x, y:a.y });
    let d;
    if (!narrow) {
      d = computeBezierPath(a,b,{ stubFactor:.8,stubMin:8,stubMaxOffset:40,verticalOffset:0 }).d;
    } else {
      // The companion sits below on a phone. Keep both runs outside the card faces.
      const near = left - 13 - 12*i, far = left + width + 25 - 12*i;
      const y = top+height+40-i*12;
      d = "M"+xy(a)+" H"+(far-8)+" Q"+far+" "+a.y+" "+far+" "+(a.y+8)
        +" V"+(y-8)+" q0 8 -8 8 H"+(near+8)+" q-8 0 -8 8 V"+(b.y-8)+" Q"+near+" "+b.y+" "+(near+8)+" "+b.y+" H"+b.x;
    }
    wire.setAttribute("d",d);
  }
  const readable = t >= .86;
  for (const el of [find("#reference"),find("#declaration")]) {
    el.style.opacity = transitionEase((t-.34)/.36);
    el.setAttribute("aria-hidden",String(!readable));
  }
  const state = goingUp ?? t > .5;
  tilt.setAttribute("aria-pressed", String(state));
  find("#tilt span").textContent = state ? "Lay flat" : "Look behind";
  slider.setAttribute("aria-valuetext", Math.round(transitionEase(t*turn/.35)*52)+" degrees");
  const text = layer === "tests"
    ? readable ? "The scan shows imports. It does not run tests." : "Which name does the test import?"
    : layer === "packages"
    ? readable ? "The manifest gives a range. Installation unverified." : "Which package do both files import?"
    : readable ? "worldSkyFromDataset declares WorldSky as its return type." : "Which row uses WorldSky?";
  const caption = find("#caption");
  if (caption.textContent !== text) caption.textContent = text;
}

function stop() {
  cancelAnimationFrame(frame);
  goingUp = undefined;
}
function move(to) {
  stop();
  const from = amount;
  if (media.matches || from === to) return draw(to);
  goingUp = to > from;
  const start = performance.now();
  function advance(now) {
    const t = Math.max(0, Math.min(1,(now-start)/(820*Math.abs(to-from))));
    if (t === 1) goingUp = undefined;
    draw(mix(from,to,t));
    if (t < 1) frame = requestAnimationFrame(advance);
  }
  frame = requestAnimationFrame(advance);
}
tilt.addEventListener("click", () => move((goingUp ?? amount > .5) ? 0 : 1));
slider.addEventListener("input", () => { stop(); draw(slider.valueAsNumber/100); });
document.addEventListener("keydown", e => { if (e.key === "Escape") move(0); });
const choices = document.querySelectorAll("#layers button");
for (const choice of choices) choice.addEventListener("click", () => {
  layer = choice.id;
  for (const button of choices) button.setAttribute("aria-pressed",String(button === choice));
  find("#test").hidden = layer !== "tests";
  for (const el of [find("#base"),find("#declaration"),...badges]) el.hidden = layer !== "packages";
  draw(amount);
});
new ResizeObserver(() => draw(amount)).observe(stage);
draw(0);
