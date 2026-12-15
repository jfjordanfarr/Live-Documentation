/** Offline comparison. This entry is bundled from the Explorer client directory by build.mts. */
import { Mesh, MeshBasicMaterial, CylinderGeometry, Vector3, Vector4 } from "three";
import { applyPalette } from "./dom";
import { activePalette } from "./palette";
import { compressSnapshot, DEFAULT_SNAPSHOT } from "./persistence/compressed-url-state";
import "./scanner-entry";

const [post, get] = PAYMENTS;
const server = post.peer;
const pin = (nodeId: string) => ({ entries: [{ nodeId, symbol: "*" }] });
const sample = (data: object) => compressSnapshot({ ...DEFAULT_SNAPSHOT, perspective: "3d", ...data });
function route({ file, peer, key, to, door }) {
  return sample({
    selectedNodeId: peer,
    pinSet: pin(file),
    reference: key,
    pathStep: { index: 1, nodeId: peer, symbol: to },
    destination: { kind: "file", nodeId: peer, symbol: to },
    worldMap: {
      pinned: { kind: "road", id: "portal>gateway:" + door + ":contract" },
    },
  });
}
const scenes = {
  Post: route(post),
  Get: route(get),
  Look: sample({ selectedNodeId: server }),
  File: sample({ selectedNodeId: server, pinSet: pin(server) }),
  Gateway: sample({ openDirectories: new Set(["Gateway"]) }),
  Portal: sample({ openDirectories: new Set(["Portal"]) }),
  Estate: sample({}),
  Structure: sample({ spatialLayout: "structure" }),
  Closed: sample({ openDirectories: new Set(["Gateway"]) }),
};
const query = new URLSearchParams(location.search);
const scene = Object.hasOwn(scenes, query.get("scene")) ? query.get("scene") : "Post";
const payment = scene === "Post" || scene === "Get";
const vector = (a: number[]) => new Vector3(...a);
const vecs = () => ({ value: Array.from({ length: 12 }, () => new Vector4()) });
const uniforms = {
  uFinish: { value: Number(query.get("m") ?? (PREFERRED ? 3 : 4)) },
  uWindows: { value: 0 },
  uMouth: vecs(),
  uFacing: vecs(),
  uFar: vecs(),
};
const length = { value: Number(query.get("long") ?? Number(PREFERRED)) };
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
let names = !query.has("hideNames"),
  showLine = query.has("line") ? query.get("line") === "1" : PREFERRED;
// Pick the window through its file assignment, independent of where the broader shaft falls.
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
let beamLine;
function connector() {
  thread.visible = false;
  beamLine = undefined;
  if (!showLine) return;
  const chosen = day.chosen?.();
  const [hover, pinned] = day.attention?.() ?? [];
  const entries = day.entries?.() ?? [];
  // An explicit path is already a selection. Otherwise let an attended file show its way out.
  // A file is allowed to name several doors. The connector does not choose one of them.
  const id = [hover, chosen?.filePath, pinned].find(
    (file) => file && byID.has(file) && entries.some((d) => d.drawn && d.filePath === file),
  );
  if (!id) return;
  const row = objects(id).find((r) => r.opacity > 0.8 && r.slot > 0);
  if (!row) return;
  const door = cache[row.slot - 1];
  if (!door?.fileIds.includes(row.id)) return;
  const start = vector(door.anchor);
  if (graph.eye.position.clone().sub(start).dot(vector(door.normal)) <= 0) return;
  const direction = vector(row.p).sub(start);
  const extent = direction.length() - row.r;
  if (extent <= 0) return;
  direction.normalize();
  const end = start.clone().addScaledVector(direction, extent);
  const projected = (p) => graph.graph2ScreenCoords(p.x, p.y, p.z);
  // Clip the projected guide when the camera passes between the file and the glass.
  const z = (p) => -p.clone().applyMatrix4(graph.eye.matrixWorldInverse).z;
  const a = start.clone();
  if (z(a) < graph.eye.near && z(end) > graph.eye.near)
    a.lerp(end, (graph.eye.near - z(a)) / (z(end) - z(a)));
  beamLine = {
    id,
    a: projected(a),
    b: projected(end),
    opening: chosen?.filePath === id ? chosen.doorKey : undefined,
  };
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
// Prefer a name position that leaves the selected line clear. The map still owns fit,
// motion and fallback when a label has nowhere else to go.
function preferClear(label, sides, positions) {
  if (!beamLine || beamLine.id !== label.id) return;
  const { a, b } = beamLine,
    w = label.width / 2 + 4,
    h = label.height / 2 + 4;
  const crosses = positions.map((p) => {
    const x = p.x + label.width / 2,
      y = p.y + label.height / 2;
    const dx = b.x - a.x,
      dy = b.y - a.y;
    return +(
      Math.abs(x - (a.x + b.x) / 2) <= w + Math.abs(dx) / 2 &&
      Math.abs(y - (a.y + b.y) / 2) <= h + Math.abs(dy) / 2 &&
      Math.abs((x - a.x) * dy - (y - a.y) * dx) <= w * Math.abs(dy) + h * Math.abs(dx)
    );
  });
  sides.sort((i, j) => crosses[i] - crosses[j]);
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
function objects(only?: string) {
  const rows: any[] = [];
  for (const mesh of graph.world.children) {
    const flags = mesh.geometry?.getAttribute("spatialDoorway");
    if (!flags || !mesh.count || !mesh.visible) continue;
    const files = mesh.userData.spatialUnits,
      nodes = graph.buffers.nodes;
    for (let i = 0; i < mesh.count; i++) {
      const id = files ? files[i].id : nodes.entries[nodes.ordered[i]].data.id;
      if (only && id !== only) continue;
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
    opening: beamLine?.opening,
    beamLine,
    attention: day.attention?.(),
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
      Close: payment ? 26 : 80,
      Glint: payment ? 55 : 135,
      Behind: payment ? 52 : 105,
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
  if (PREFERRED) q.set("outward", "named");
  q.set("line", String(Number(showLine)));
  if (!names) q.set("hideNames", "1");
  if (paper) q.set("paper", "1");
  if (night) q.set("night", "1");
  return "?" + q;
}
function sync() {
  if (!element) return;
  const visit = element.querySelector("a[data-visit]");
  if (visit) visit.href = "Visit.html" + link(scene);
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
    name === "Post"
      ? "POST · Gateway"
      : name === "Get"
        ? "GET · Gateway"
        : name === "File"
          ? "Pinned controller"
          : name === "Look"
            ? "Unpinned controller"
            : name === "Closed"
              ? "Chamber off"
              : name,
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
  if (payment || (PREFERRED && scene !== "Closed"))
    toggle("line", payment ? scene.toUpperCase() + " line" : "Window line");
  const reset = document.createElement("a");
  reset.textContent = "Reset";
  reset.href = location.pathname + "?scene=" + scene;
  reset.onclick = (e) => {
    e.preventDefault();
    location.assign(link(scene));
  };
  element.append(reset);
  if (PREFERRED && scene !== "Closed") {
    const open = document.createElement("a");
    open.textContent = "Full map";
    open.title = "Open this selection with the Explorer camera, colours and controls";
    open.dataset.visit = "true";
    element.append(open);
  }
  document.body.append(element);
  new ResizeObserver(() =>
    document.documentElement.style.setProperty("--study-height", element.offsetHeight + "px"),
  ).observe(element);
  change("names", names);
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
  // Leave the comparison controls behind when a visitor goes through the glass.
  const active = document.getElementById("view-graph");
  if (active && PREFERRED) {
    new MutationObserver(() => {
      if (!ready) return;
      document.documentElement.classList.toggle("study", active.classList.contains("active"));
    }).observe(active, { attributes: true, attributeFilter: ["class"] });
  }
  ready = true;
  requestAnimationFrame(() => document.documentElement.classList.add("mounted"));
}
const day = (window.day = {
  uniforms,
  length,
  render,
  preferClear,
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
if (PREFERRED) document.documentElement.classList.add("with-daylight");
if (DAYLIGHT_IN_EXPLORER) {
  if (!PREFERRED) length.value = 1;
  else if (!query.has("s")) location.replace(link(scene));
  else if ((scene === "Look" || scene === "File") && query.get("s") === scenes[scene]) {
    document.documentElement.classList.add("opening-room");
    const unmask = () => document.documentElement.classList.remove("opening-room");
    setTimeout(unmask, 8000);
    const settle = () => {
      if (
        !graph ||
        !day.place ||
        !document.querySelector('#graph-svg[aria-busy="false"]:not([data-building])')
      )
        requestAnimationFrame(settle);
      else
        setTimeout(() => {
          frame("Side");
          ready = true;
          requestAnimationFrame(unmask);
        }, 500);
    };
    requestAnimationFrame(settle);
  }
} else if (!query.has("s")) location.replace(link(scene));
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
