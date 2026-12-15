/** Offline comparison. This entry is bundled from the Explorer client directory by build.mts. */
import { Mesh, MeshBasicMaterial, CylinderGeometry, Vector3, Vector4 } from "three";
import { applyPalette } from "./dom";
import { activePalette } from "./palette";
import { compressSnapshot, DEFAULT_SNAPSHOT, readUrlState } from "./persistence/compressed-url-state";
import "./scanner-entry";

const server = "Gateway/Controllers/PaymentsController.cs",
  client = "Portal/Services/GatewayClient.cs";
const post =
  '["Portal/Services/GatewayClient.cs","Gateway/Controllers/PaymentsController.cs",null,"symbol-post","contract","import","PaymentsController.POST api/payments",null,false]';
const pin = (nodeId: string) => ({ entries: [{ nodeId, symbol: "*" }] });
const sample = (data: object) => compressSnapshot({ ...DEFAULT_SNAPSHOT, perspective: "3d", ...data });
const scenes = {
  Post: sample({
    selectedNodeId: server,
    pinSet: pin(client),
    reference: post,
    pathStep: { index: 1, nodeId: server, symbol: "Post" },
    destination: { kind: "file", nodeId: server, symbol: "Post" },
    worldMap: { pinned: { kind: "road", id: "portal>gateway:POST api/payments:contract" } },
  }),
  Gateway: sample({ openDirectories: new Set(["Gateway"]) }),
  Portal: sample({ openDirectories: new Set(["Portal"]) }),
  Estate: sample({}),
  Structure: sample({ spatialLayout: "structure" }),
  Closed: sample({ openDirectories: new Set(["Gateway"]) }),
};
const query = new URLSearchParams(location.search);
const scene = Object.hasOwn(scenes, query.get("scene")) ? query.get("scene") : "Post";
const vector = (a: number[]) => new Vector3(...a);
const vecs = () => ({ value: Array.from({ length: 12 }, () => new Vector4()) });
const uniforms = {
  uFinish: { value: Number(query.get("m") ?? 4) },
  uWindows: { value: 0 },
  uMouth: vecs(),
  uFacing: vecs(),
  uFar: vecs(),
};
const length = { value: Number(query.get("long") ?? 0) };
let camera = query.get("camera") || "Side",
  paper = query.has("paper"),
  night = query.has("night");
let graph: any,
  element: HTMLDivElement,
  ready = false;
let selected =
  {
    Portal: "Portal/Controllers/PaymentsController.cs",
    Estate: "Hub/PaymentHub.cs",
    Structure: "Hub/PaymentHub.cs",
  }[scene] ?? server;
let cache: any,
  byID = new Map();
let names = true,
  showLine = false;
// The one tested POST reference ends on Gateway's Post method. Refuse to generalise the
// line to unnamed calls in an aperture or to other files under the same broad shaft.
const thread = new Mesh(
  new CylinderGeometry(1, 1, 1, 8),
  new MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    opacity: 0.82,
  }),
);
thread.visible = false;
thread.renderOrder = 3;
let lastURL = "",
  addressed = false;
function connector() {
  thread.visible = false;
  if (scene !== "Post" || !showLine) return;
  if (lastURL !== location.href) {
    lastURL = location.href;
    const s = readUrlState();
    addressed = s.reference === post && s.pathStep?.nodeId === server && s.pathStep?.symbol === "Post";
  }
  if (!addressed) return;
  const row = objects().find((r) => r.id === server && r.opacity > 0.8 && r.slot > 0);
  if (!row) return;
  const door = cache[row.slot - 1];
  if (door.fileIds.length !== 1 || door.fileIds[0] !== server) return;
  const start = vector(door.anchor);
  if (graph.eye.position.clone().sub(start).dot(vector(door.normal)) <= 0) return;
  const direction = vector(row.p).sub(start);
  const extent = direction.length() - row.r;
  if (extent <= 0) return;
  direction.normalize();
  thread.position.copy(start).addScaledVector(direction, extent / 2);
  thread.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), direction);
  const pixel =
    (2 * thread.position.distanceTo(graph.eye.position)) /
    (graph.viewHeight * graph.eye.projectionMatrix.elements[5]);
  thread.scale.set(0.85 * pixel, extent, 0.85 * pixel);
  thread.material.color.set(activePalette().role.offers);
  thread.visible = true;
  if (thread.parent !== graph.world) graph.world.add(thread);
}
function render(instance: any) {
  graph = instance;
  const windows = graph.chamberApertures();
  if (windows !== cache) {
    cache = windows;
    uniforms.uWindows.value = windows.length;
    byID.clear();
    for (const [i, door] of windows.entries()) {
      uniforms.uMouth.value[i].set(...door.anchor, door.width);
      uniforms.uFacing.value[i].set(...door.normal, door.height);
      uniforms.uFar.value[i].set(...door.target, door.shaftEndRadius);
      for (const id of door.fileIds) byID.set(id, i + 1);
    }
  }
  // The product has just written real file flags in draw order. Replace only positive
  // flags with an index into the final, clamped wall positions, shared by both passes.
  for (const mesh of graph.world.children) {
    const flags = mesh.geometry?.getAttribute("spatialDoorway");
    if (!flags || !mesh.count) continue;
    const files = mesh.userData.spatialUnits,
      nodes = graph.buffers.nodes;
    for (let i = 0; i < mesh.count; i++) {
      if (!flags.array[i]) continue;
      const file = files ? files[i].id : nodes.entries[nodes.ordered[i]].data.id;
      flags.array[i] = byID.get(file) ?? -1;
    }
  }
  connector();
}
function objects() {
  const rows: any[] = [];
  for (const mesh of graph.world.children) {
    const flags = mesh.geometry?.getAttribute("spatialDoorway");
    if (!flags || !mesh.count || !mesh.visible) continue;
    const files = mesh.userData.spatialUnits,
      nodes = graph.buffers.nodes;
    for (let i = 0; i < mesh.count; i++) {
      const id = files ? files[i].id : nodes.entries[nodes.ordered[i]].data.id;
      const p = new Vector3().fromArray(mesh.instanceMatrix.array, 16 * i + 12);
      const r = mesh.instanceMatrix.array[16 * i],
        opacity = mesh.geometry.getAttribute("spatialOpacity").array[i];
      const pt = graph.graph2ScreenCoords(p.x, p.y, p.z);
      const z = -p.clone().applyMatrix4(graph.eye.matrixWorldInverse).z;
      rows.push({
        id,
        inside: !!files,
        p: p.toArray(),
        r,
        opacity,
        slot: flags.array[i],
        x: pt.x,
        y: pt.y,
        rpx: (graph.viewHeight * 0.5 * graph.eye.projectionMatrix.elements[5] * r) / z,
        z,
      });
    }
  }
  return rows;
}
function state() {
  return {
    rows: objects(),
    windows: graph.chamberApertures(),
    eye: graph.eye.position.toArray(),
    pivot: graph.controls().target.toArray(),
    line: thread.visible,
    size: [graph.viewWidth, graph.viewHeight],
    selected,
  };
}
function receiver() {
  const rows = graph.buffers
    .collectChamberScene()
    .doorways.map((d) => ({
      id: d.fileId,
      opacity: d.opacity,
      p: [d.x, d.y, d.z],
      r: d.radius,
      slot: byID.get(d.fileId),
    }))
    .filter((row) => row.slot > 0);
  return (
    rows.find((row) => row.id === selected) ??
    rows.find((row) => row.id === server) ??
    rows.sort((a, b) => b.opacity * b.r - a.opacity * a.r)[0]
  );
}
function frame(angle: string, degrees?: number, scale?: number) {
  const focus = receiver();
  if (!focus) return;
  selected = focus.id;
  const p = vector(focus.p),
    door = graph.chamberApertures()[focus.slot - 1];
  const d = vector(door.anchor).sub(p),
    distance = d.length();
  const L = d.normalize(),
    up = new Vector3(0, 1, 0),
    right = up.clone().cross(L).normalize();
  const a =
    degrees ?? { Glint: 49, Side: 108, Behind: 161, Close: 86, Wide: 117, Grazing: 140 }[angle] ?? 110;
  const arc = (a * Math.PI) / 180;
  const tilted = right.multiplyScalar(Math.sin(arc)).addScaledVector(L, Math.cos(arc));
  const forward = tilted.addScaledVector(up, 0.14).normalize();
  const range =
    scale ??
    {
      Close: scene === "Post" ? 26 : 80,
      Glint: scene === "Post" ? 55 : 135,
      Behind: scene === "Post" ? 52 : 105,
      Side: distance * 1.32,
      Wide: distance * 2.12,
      Grazing: distance * 0.82,
    }[angle] ??
    120;
  const target = p.clone();
  if (angle === "Wide" || angle === "Side") target.addScaledVector(L, distance * 0.37);
  if (angle === "Grazing") target.addScaledVector(L, distance * 0.26);
  day.place(target.clone().addScaledVector(forward, range), target);
  graph.paint.render();
  camera = angle;
  sync();
}
function change(key: string, value: any) {
  if (key === "m") uniforms.uFinish.value = Number(value);
  if (key === "line") {
    showLine = !!value;
    connector();
  }
  if (key === "names") {
    names = !!value;
    document.documentElement.classList.toggle("hide-names", !names);
  }
  if (key === "long") length.value = +value;
  if (key === "paper") {
    paper = !!value;
    applyPalette(paper ? "paper" : "graphiteVivid");
  }
  if (key === "night") {
    night = !!value;
    document.documentElement.dataset.worldSky = night ? "dark" : "light";
    graph.setWorldSky(night ? "moon" : "sun");
  }
  if (key === "id") {
    selected = value;
    frame(camera);
  }
  if (key === "camera") frame(value);
  graph.paint.render();
  graph.gpu.render(graph.world, graph.eye);
  sync();
}
function link(name: string) {
  const q = new URLSearchParams({
    scene: name,
    s: scenes[name],
    m: String(uniforms.uFinish.value),
    long: String(length.value),
    camera,
  });
  if (paper) q.set("paper", "1");
  if (night) q.set("night", "1");
  return "?" + q;
}
function sync() {
  if (!element) return;
  const values = {
    m: uniforms.uFinish.value,
    night: +night,
    paper: +paper,
    long: length.value,
    camera,
    id: selected,
    scene,
  };
  for (const el of element.querySelectorAll("button[data-key]"))
    el.setAttribute("aria-pressed", String(String(values[el.dataset.key]) === el.value));
  for (const el of element.querySelectorAll("select")) el.value = String(values[el.dataset.key]);
  for (const el of element.querySelectorAll("input"))
    el.checked = el.dataset.key === "names" ? names : showLine;
}
function mount() {
  selected = receiver()?.id || "";
  element = document.createElement("div");
  element.className = "daylight";
  function menu(title: string, key: string, options: string[][]) {
    const select = document.createElement("select");
    select.title = title;
    select.setAttribute("aria-label", title);
    select.dataset.key = key;
    for (const [name, value] of options) select.add(new Option(name, value));
    select.onchange = () =>
      key === "scene" ? location.assign(link(select.value)) : change(key, select.value);
    return select;
  }
  function group(key: string, labels: string[], titles: string[]) {
    const host = document.createElement("div");
    for (const [i, name] of labels.entries()) {
      const button = document.createElement("button");
      button.textContent = name;
      button.title = titles[i] ?? name;
      button.dataset.key = key;
      button.value = String(i);
      button.onclick = () => change(key, i);
      host.append(button);
    }
    return host;
  }
  const options = Object.keys(scenes).map((name) => [
    name === "Post" ? "POST · Gateway" : name === "Closed" ? "Chamber off" : name,
    name,
  ]);
  element.append(
    menu("Map", "scene", options),
    group(
      "m",
      ["Current", "Plain", "Metal", "Fluorescent", "Glaze"],
      [
        "Current upper light",
        "No special material",
        "A specular glint facing the window",
        "Soft light through the surface",
        "Tint from the window with a moving glint",
      ],
    ),
    group(
      "long",
      ["Fade", "Reach"],
      ["Current beam fading from the wall", "Carry the same broad beam farther"],
    ),
    group("paper", ["Dark", "Paper"], []),
    group("night", ["Sun", "Moon"], []),
    menu(
      "Camera angle",
      "camera",
      ["Wide", "Side", "Glint", "Grazing", "Behind", "Close"].map((k) => [k, k]),
    ),
  );
  const toggle = (key: string, label: string) => {
    const box = document.createElement("label"),
      input = document.createElement("input");
    input.type = "checkbox";
    input.dataset.key = key;
    input.onchange = () => change(key, input.checked);
    box.append(input, label);
    element.append(box);
  };
  toggle("names", "Names");
  if (scene === "Post") toggle("line", "POST line");
  const reset = document.createElement("a");
  reset.textContent = "Reset";
  reset.href = location.pathname + "?scene=" + scene;
  reset.onclick = (e) => {
    e.preventDefault();
    location.assign(link(scene));
  };
  element.append(reset);
  document.body.append(element);
  new ResizeObserver(() =>
    document.documentElement.style.setProperty("--study-height", element.offsetHeight + "px"),
  ).observe(element);
  change("paper", paper);
  change("night", night);
  frame(camera);
  if (scene === "Closed") {
    graph.setChamberStyle("off");
    graph.paint.render();
    element.querySelector("select[data-key=camera]").disabled = true;
    for (const button of element.querySelectorAll("[data-key=long]")) button.disabled = true;
  }
  sync();
  graph.controls().addEventListener("start", () => {
    element.querySelector("select[data-key=camera]").value = "Orbit";
  });
  const manual = new Option("Orbit", "Orbit");
  manual.disabled = true;
  element.querySelector("select[data-key=camera]").add(manual);
  ready = true;
  requestAnimationFrame(() => document.documentElement.classList.add("mounted"));
}
const day = (window.day = {
  uniforms,
  length,
  render,
  change,
  frame,
  state,
  link,
  get graph() {
    return graph;
  },
  get ready() {
    return ready;
  },
});
// Preserve the ordinary Explorer camera, toolbar and path for the cross-scale comparison.
if (DAYLIGHT_IN_EXPLORER) length.value = 1;
else if (!query.has("s")) location.replace(link(scene));
else {
  document.title = "Light through the windows · Live Documentation";
  document.documentElement.classList.add("study");
  const wait = () => {
    if (!graph || !day.place || !document.querySelector('#graph-svg[aria-busy="false"]:not([data-building])'))
      requestAnimationFrame(wait);
    else setTimeout(mount, 450);
  };
  requestAnimationFrame(wait);
}
