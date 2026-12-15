/** Compare the same Explorer scene in place. Counts use distinct files before shells are bundled. */
(() => {
  const flow = window.isFlow;
  const ids = new Map();
  const trial = (window.trial = {
    mode: { value: 0 },
    local: { value: 1 },
    scale: { value: 1 },
    height: { value: 1 },
    chamber: { value: 0 },
    files: [],
    read(data) {
      ids.clear();
      trial.files = [];
      drawCounts();
      for (const { id, codeRelativePath } of data.nodes)
        ids.set(id, { path: codeRelativePath, from: new Set(), to: new Set() });
      function use(a, b) {
        if (a === b || !ids.has(a) || !ids.has(b)) return;
        ids.get(a).to.add(b);
        ids.get(b).from.add(a);
      }
      for (const e of data.links) {
        if (["related-doc", "cited-by", "containment"].includes(e.kind)) continue;
        if (e.forward > 0) use(e.source, e.target);
        if (e.backward > 0) use(e.target, e.source);
      }
    },
    chambers(balloons, files, ranges, vertices) {
      const children = new Map();
      for (const unit of [...balloons, ...files]) {
        if (unit.parent === undefined) continue;
        const key = JSON.stringify([unit.seed, unit.parent]);
        children.set(key, (children.get(key) ?? 0) + 1);
      }
      const values = new Float32Array(vertices * 2);
      const stats = { open: 0, veiled: 0, singleChild: 0 };
      for (const { slot, vertexStart, vertexCount } of ranges) {
        const b = balloons[slot];
        const size = b.scale > 0 ? b.radius / b.scale : 1;
        const count = children.get(JSON.stringify([b.seed, b.id])) ?? 0;
        if (b.veil) stats.veiled++;
        else {
          stats.open++;
          if (count === 1) stats.singleChild++;
        }
        for (let i = vertexStart; i < vertexStart + vertexCount; i++) {
          values[i * 2] = size;
          values[i * 2 + 1] = count;
        }
      }
      trial.stats = stats;
      return values;
    },
    // One depth-tested round patch per free file, just behind its sphere. Limit radial spread in screen space so neighbours stay readable.
    halo(uniforms, { Mesh, BufferGeometry, BufferAttribute, ShaderMaterial }) {
      const material = new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: true,
        uniforms: { ...uniforms, uSize: trial.scale, uHeight: trial.height },
        vertexShader: `
          uniform float uSize; uniform float uHeight;
          uniform float uGroupAlpha[${uniforms.uGroupAlpha.value.length}];
          attribute vec3 aOffset;
          attribute vec4 aCounts;
          varying vec3 uvLocal;
          varying vec4 signal;
          void main(){
            vec4 eye = modelViewMatrix * vec4(position,1.);
            float r = aOffset.z * uSize;

            float nearFade = smoothstep(1.5,3.0,-eye.z/r);
            float relative = r * projectionMatrix[1][1] / max(1.,-eye.z);
            signal = vec4(aCounts.xyz, uGroupAlpha[int(aCounts.w)] * nearFade * (1. - smoothstep(.44,.72,relative)));
            float pixels = max(1., relative * uHeight * .5);
            float reach = 1. + clamp(pixels * 1.38,9.,26.) / pixels;
            uvLocal = vec3(aOffset.xy,1. / reach);
            eye.xy += aOffset.xy * r * reach;
            gl_Position = projectionMatrix * eye;
          }`,
        fragmentShader: `
          uniform float uLocal;
          uniform float uMode;
          uniform vec3 uOffers;
          uniform vec3 uUses;
          varying vec3 uvLocal;
          varying vec4 signal;
          void main(){
            if (uLocal < .5 || uMode < .5) discard;
            float weight = uMode < 1.5 ? signal.x : uMode < 2.5 ? signal.y : signal.z;
            float d=(length(uvLocal.xy)-uvLocal.z)/(1.-uvLocal.z);
            float alpha=weight * signal.w * .64 * smoothstep(-.05,.18,d) * (1.-smoothstep(.16,1.,d));
            if (alpha<.004) discard;
            gl_FragColor=vec4(uMode>2.5?uUses:uOffers,alpha);
            #include <colorspace_fragment>
          }`,
      });
      const patch = new Mesh(new BufferGeometry(), material);
      patch.name = "Dependency comparison";
      patch.renderOrder = 10;
      patch.frustumCulled = false;
      patch.raycast = () => {};
      patch.upload = (positions, offsets, counts) => {
        patch.geometry.dispose();
        patch.geometry = new BufferGeometry();
        for (const [attr, data, size] of [
          ["position", positions, 3],
          ["aOffset", offsets, 3],
          ["aCounts", counts, 4],
        ]) {
          patch.geometry.setAttribute(attr, new BufferAttribute(new Float32Array(data), size));
        }
      };
      return patch;
    },
    field(input, built, params, patch) {
      patch.visible = input.mode === "flow";
      const positions = [],
        offsets = [],
        counts = [];
      const out = new Float32Array(built.positions.length);
      if (input.mode !== "flow") return out;
      const area = new Map(input.groups.map((g) => [g.id, g]));
      const response = (n) => (n > 0 ? n / (n + 4) : 0);
      trial.files = [];
      for (const r of built.ranges) {
        const group = area.get(r.id);
        const { padFor } = params(group.nodes);
        const sources = group.nodes.map((node) => {
          const item = ids.get(node.id);
          const a = item?.from.size ?? 0,
            b = item?.to.size ?? 0;
          trial.files.push({ path: item?.path, incoming: a, outgoing: b, excess: Math.max(0, a - b) });
          return {
            ...node,
            span: node.radius + padFor(node.radius) * node.haloScale,
            values: [response(a), response(a - b), response(b - a)],
          };
        });
        for (const s of sources) {
          for (const [u, v] of [
            [-1, -1],
            [1, -1],
            [1, 1],
            [-1, -1],
            [1, 1],
            [-1, 1],
          ]) {
            positions.push(s.x, s.y, s.z);
            offsets.push(u, v, s.radius);
            counts.push(...s.values, r.groupIndex);
          }
        }
        for (let i = r.vertexStart * 3; i < (r.vertexStart + r.vertexCount) * 3; i += 3) {
          let closest = Infinity;
          for (const s of sources) {
            const d =
              Math.hypot(built.positions[i] - s.x, built.positions[i + 1] - s.y, built.positions[i + 2] - s.z) /
              s.span;
            if (d >= closest) continue;
            closest = d;
            const weight = Math.exp(-2.6 * Math.max(0, d - 1) ** 2);
            for (let k = 0; k < 3; k++) out[i + k] = weight * s.values[k];
          }
        }
      }
      patch.upload(positions, offsets, counts);
      drawCounts();
      return out;
    },
    papers(base) {
      const room = structuredClone(base);
      room.scene.ground = "#bfbbaf";
      room.role.uses =
        room.world.light.uses =
        room.secondValues.usesPin =
        room.secondValues.worldLightWireUses =
          "#025321";
      room.kind.test =
        room.hasTests.mark =
        room.secondValues.testLabel =
        room.secondValues.testLabelTint =
          "#65088d";
      room.kind.asset = room.secondValues.assetLabelTint = "#4d1e00";
      room.kind.document = room.hasDocs.mark = "#b2208e";
      room.kind.directory = "#5f485f";
      room.kind.other = "#69645c";
      room.history.changed = "#885d00";
      room.signal.cue = "#601500";
      const linen = structuredClone(room);
      linen.doorway.sun.beam = "#b16d00";
      Object.assign(linen.ground, {
        page: "#cec9be",
        deep: "#b5b0a5",
        surface: "#c1bcb1",
        raised: "#c8c3b8",
        card: "#e1dcd0",
        cardHover: "#d8d3c7",
        control: "#b6b1a6",
        glass: "#d8d3c8",
      });
      Object.assign(linen.line, {
        border: "#9a958b",
        interactive: "#817d73",
        hover: "#544f47",
        membrane: "#8d887c",
      });
      Object.assign(linen.text, {
        secondary: "#3f3c36",
        muted: "#47433e",
        subtle: "#504b44",
        panelMuted: "#48433c",
        panelSubtle: "#4b4740",
        cardProse: "#49453e",
        cardUnconnected: "#534f47",
      });
      Object.assign(linen.scene, {
        labelGround: "#e1dcd0",
        labelLine: "#8e897d",
        travellingName: "#e1dcd0",
        directoryLabel: "#373f49",
      });
      Object.assign(linen.internals, { ground: "#c7c2b7" });
      return { room, linen };
    },
  });
  const style = document.createElement("style");
  style.textContent = `body{margin-top:46px;height:calc(100vh - 46px)}
  #compare{position:fixed;inset:0 0 auto;display:flex;height:46px;align-items:center;background:#222629;color:#edf0ed;gap:14px;padding:0 14px;z-index:999;overflow-x:auto;white-space:nowrap;font:14px system-ui}
  body:not(:has(#view-graph.active)) #compare .spatial,body:not(:has(#view-graph.active)) #counts{display:none}
  #compare span{display:flex;gap:3px}
  #compare button,#compare a{font:inherit;color:inherit;background:#333a3f;padding:5px 10px;border:0;border-radius:5px;cursor:pointer;text-decoration:none}
  #compare button:hover,#compare a:hover{background:#49555a}
  #compare button[aria-pressed=true]{color:#111f20;background:#a3d9cc}
  #compare a{margin-left:auto} #counts{position:fixed;top:46px;right:0;background:var(--ground-card);color:var(--text-normal);padding:12px 20px;max-height:70vh;overflow:auto;z-index:998;font:14px/1.6 monospace;white-space:pre;margin:0}`;
  document.head.append(style);
  const tray = document.createElement("nav");
  tray.id = "compare";
  tray.setAttribute("aria-label", "Visual comparison");
  const heading = document.createElement("strong");
  heading.textContent = flow ? "File dependencies" : "Nested folders";
  const counts = document.createElement("pre");
  counts.id = "counts";
  counts.hidden = true;
  function drawCounts() {
    counts.textContent = [
      "Other files referring to this one (in)",
      "Files this one uses (out)",
      "",
      "File                        In  Out  Excess",
      ...trial.files
        .slice()
        .sort((a, b) => b.excess - a.excess || b.incoming - a.incoming)
        .map(
          (f) =>
            (f.path ?? "?").split("/").pop().padEnd(26) +
            [f.incoming, f.outgoing, f.excess].map((x) => String(x).padStart(4)).join(" "),
        ),
    ].join("\n");
  }
  function options(items, select) {
    const group = document.createElement("span");
    items.forEach(([label, hint], i) => {
      const b = document.createElement("button");
      b.textContent = label;
      b.title = hint;
      b.setAttribute("aria-pressed", i === 0);
      b.addEventListener("click", () => {
        for (const child of group.children) child.setAttribute("aria-pressed", child === b);
        select(i);
      });
      group.append(b);
    });
    return group;
  }
  const variants = options(
    flow
      ? [
          ["Current", "Existing Flow Tunnel"],
          ["Incoming", "Count other files referring to this file"],
          ["Excess in", "Subtract how many other files it uses, keeping positive results"],
          ["Excess out", "Reverse the subtraction to see consumers"],
        ]
      : [
          ["Current", "Existing nested chambers"],
          ["Fine rims", "No inner reflections, with a fine edge around every chamber"],
          ["By size", "Reveal mid-sized chambers and ease very small or close ones away"],
          ["Branches", "Keep a clearer boundary around groups with at least two visible children"],
        ],
    (i) => {
      (flow ? trial.mode : trial.chamber).value = i;
      trial.redraw?.();
    },
  );
  const palettes = options(
    [
      ["Dark", "Graphite vivid"],
      ["Paper", "Current Paper"],
      ["Room", "Dim the 3D room and adapt the inks for contrast"],
      ["Linen", "Dim the room, cards, labels and controls together"],
    ],
    (i) => trial.paint(["graphiteVivid", "paper", "room", "linen"][i]),
  );
  variants.className = "spatial";
  tray.append(heading, variants);
  if (flow) {
    const placement = options(
      [
        ["Local", "Around each file"],
        ["Surface", "Tint the nearest surface"],
      ],
      (i) => {
        trial.local.value = 1 - i;
        trial.redraw?.();
      },
    );
    placement.className = "spatial";
    tray.append(placement);
  }
  tray.append(palettes);
  const closer = document.createElement("button");
  closer.textContent = "Closer";
  closer.title = "Zoom towards the example. Use Fit on the map to zoom back out.";
  closer.className = "spatial";
  closer.addEventListener("click", () => {
    const canvas = document.querySelector("#graph-svg canvas");
    if (!canvas) return;
    const box = canvas.getBoundingClientRect();
    canvas.dispatchEvent(
      new WheelEvent("wheel", {
        bubbles: true,
        cancelable: true,
        clientX: box.left + box.width * 0.508,
        clientY: box.top + box.height * (flow ? 0.436 : 0.354),
        deltaY: flow ? -730 : -795,
      }),
    );
  });
  tray.append(closer);
  if (flow) {
    const toggle = document.createElement("button");
    toggle.className = "spatial";
    toggle.textContent = "Counts";
    toggle.setAttribute("aria-expanded", "false");
    toggle.addEventListener("click", () => {
      counts.hidden = !counts.hidden;
      toggle.setAttribute("aria-expanded", !counts.hidden);
    });
    tray.append(toggle);
  }
  const other = document.createElement("a");
  other.href = flow ? "Folders.html" : "Flow.html";
  other.textContent = flow ? "Nested folders →" : "File dependencies →";
  tray.append(other);
  document.body.append(tray, counts);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !counts.hidden) tray.querySelector("[aria-expanded]").click();
  });
})();
