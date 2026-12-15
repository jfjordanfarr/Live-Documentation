/** Carry one drawn aperture alongside the file it lights. The browser bundle appends this to study.ts. */
import { mix as pigment, rgba as alphaInk } from "./palette";
import { transitionEase as easeDoor } from "./views/perspectiveGeometry";

const paneOnWire = new URLSearchParams(location.search).get("pane") !== "branch";
const lerpGate = (x, y, t) => x + (y - x) * t;
const blendGate = (p, q, t) => ({ x: lerpGate(p.x, q.x, t), y: lerpGate(p.y, q.y, t) });
const gap = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const midpoint = (box) => ({ x: box.left + box.width / 2, y: box.top + box.height / 2 });
const projected = (v, frame) => {
  const p = graph.graph2ScreenCoords(v.x, v.y, v.z);
  return { x: p.x + frame.left, y: p.y + frame.top };
};
// Omit just this pane from the still wall behind the glass we move.
day.walls = (draw) => {
  const slot = beamLine && byID.get(beamLine.id);
  const flags = graph.world
    .getObjectByName("Spatial chamber apertures")
    ?.geometry.getAttribute("aApertureInfo");
  if (!slot || !flags) return draw();
  const old = flags.getX(slot - 1);
  try {
    flags.setX(slot - 1, 0);
    flags.needsUpdate = true;
    return draw();
  } finally {
    flags.setX(slot - 1, old);
    flags.needsUpdate = true;
  }
};
day.captureGlass = (frame) => {
  // The camera may have been placed on its anchor since Three drew the previous
  // frame. Project both ends again after captureScene updates the view matrix.
  connector();
  const panes = new Map();
  for (const w of graph.chamberApertures()) {
    const p = vector(w.anchor),
      v = vector(w.normal),
      up = new Vector3(0, 1, 0);
    if (-p.clone().applyMatrix4(graph.eye.matrixWorldInverse).z <= graph.eye.near) continue;
    const across = up.clone().cross(v).normalize();
    const corners = [
      [-1, 1],
      [1, 1],
      [1, -1],
      [-1, -1],
    ].map(([s, t]) =>
      projected(
        p
          .clone()
          .addScaledVector(v, 0.35)
          .addScaledVector(across, w.width * 0.23 * s)
          .addScaledVector(up, w.height * 0.33 * t),
        frame,
      ),
    );
    const pane = { a: projected(p, frame), corners, inside: graph.eye.position.clone().sub(p).dot(v) > 0 };
    for (const id of w.fileIds) panes.set(id, pane);
  }
  return {
    panes,
    beamLine: beamLine && {
      ...beamLine,
      a: { x: frame.x + beamLine.a.x, y: frame.y + beamLine.a.y },
      b: { x: frame.x + beamLine.b.x, y: frame.y + beamLine.b.y },
    },
  };
};
// For the small moving token face the actual opening. Do not substitute an overhead light.
day.wash = (ctx, room, file, x, y, r, light, flash) => {
  const p = flash?.id === file.id && flash.mode !== "sheet" ? flash.a : room.glass?.panes.get(file.id)?.a;
  if (!p || gap(file, p) < 1) return;
  const dx = ((p.x - file.x) * r) / gap(p, file),
    dy = ((p.y - file.y) * r) / gap(p, file);
  const tint = ctx.createLinearGradient(x + dx, y + dy, x - dx, y - dy);
  tint.addColorStop(0, pigment(light.beam, light.wash, 0.38));
  tint.addColorStop(0.38, pigment(file.color, light.beam, 0.43));
  tint.addColorStop(0.8, file.color);
  ctx.fillStyle = tint;
};

// A pane on an attended reference can sit on the real route, only where the mark
// leaves an exposed middle to select the wire itself. For a file, always use its title.
function places(view, hover, tilt = false) {
  if (!day.openings || !view?.classList.contains("active") || !showLine) return;
  const panel = view.querySelector(".wire-answer.pinned:not([hidden])");
  const pinned = panel?._reference;
  const attended = day.anchor(pinned);
  const card = view.querySelector(".node-card.hop-focused");
  const focused = document.activeElement?.closest(".node-card");
  const focusedRow = document.activeElement?.closest(".symbol-row.symbol-doorway");
  const focus = focused && { id: focused.dataset.id, symbol: focusedRow?.dataset.symbol };
  const request = [hover, focus].find((x) => x && day.openings(x.id).length);
  const keepChoice =
    attended?.door &&
    (pinned ||
      !request ||
      (request.id === attended.id && (!request.symbol || request.symbol === attended.symbol)));
  const guess = keepChoice ? attended : (request ?? attended ?? (card && { id: card.dataset.id }));
  if (!guess?.id) return;
  const id = guess.id;
  const file = view.querySelector('.node-card[data-id="' + CSS.escape(id) + '"]');
  if (!file) return;
  const selected = guess.door ? [guess.door] : day.openings(id, guess.symbol);
  if (!selected.length) return;
  const row =
    guess.symbol &&
    [...file.querySelectorAll(".symbol-doorway")].find((e) => e.dataset.symbol === guess.symbol);
  const pin = row?.querySelector(".outbound")?.getBoundingClientRect();
  const box = file.getBoundingClientRect(),
    viewBox = view.getBoundingClientRect();
  if (box.width < 1 || box.height < 1) return;
  const title = file.querySelector(".node-title")?.getBoundingClientRect();
  if (!title?.width) return;
  const exact = pin?.width > 0 && pin.height > 0;
  const side = exact ? (midpoint(pin).x > midpoint(box).x ? 1 : -1) : -1;
  const b = exact ? midpoint(pin) : { x: side === 1 ? box.right : box.left, y: midpoint(title).y };
  const blocks = [
    ...view.querySelectorAll(
      ".node-card, .local-directory-closed, .local-directory-label, .wire-answer.pinned:not([hidden])",
    ),
    ...document.querySelectorAll("#detail-panel.visible"),
  ]
    .map((e) => e.getBoundingClientRect())
    .filter((r) => r.width && r.height);
  const fits = (p) =>
    (tilt ||
      (p.x > viewBox.left + 18 &&
        p.x < viewBox.right - 18 &&
        p.y > viewBox.top + 22 &&
        p.y < viewBox.bottom - 22)) &&
    blocks.every((r) => p.x < r.left - 18 || p.x > r.right + 18 || p.y < r.top - 22 || p.y > r.bottom + 22);
  const pinInFrame =
    b.x >= viewBox.left && b.x <= viewBox.right && b.y >= viewBox.top && b.y <= viewBox.bottom;
  const base = { id, doors: selected, b, symbol: exact ? guess.symbol : undefined, mode: "branch" };
  if (paneOnWire && exact && selected.length === 1) {
    const matching = [...view.querySelectorAll("path.connection-path")].filter((path) => {
      const d = path.dataset;
      if (d.targetId !== id || d.targetSymbol !== guess.symbol) return false;
      const style = getComputedStyle(path);
      if (
        style.display === "none" ||
        style.visibility === "hidden" ||
        Number(style.opacity) * Number(style.strokeOpacity) <= 0.2
      )
        return false;
      // When the row alone is attended, re-use a drawn band's single checked call
      // only when it serves exactly the same opening. A type use cannot qualify.
      const ref = view._lineFor?.(path);
      const link = ref ? day.anchor(ref) : guess;
      if (link?.door?.doorKey !== selected[0].doorKey || link.symbol !== guess.symbol) return false;
      if (guess.from && (guess.from !== link.from || guess.caller !== link.caller)) return false;
      return d.sourceId === link.from && d.sourceSymbol === (link.caller ?? "");
    });
    if (matching.length === 1) {
      const path = matching[0],
        matrix = path.getScreenCTM(),
        length = path.getTotalLength();
      const at = (f) => path.getPointAtLength(f * length).matrixTransform(matrix);
      const reverse = gap(b, at(1)) < gap(b, at(0));
      const screen = length * Math.hypot(matrix.a, matrix.b);
      const near = (t) => at(reverse ? 1 - t : t);
      if (screen >= 94 && gap(b, near(0)) < 25) {
        // The returning subject holds still before 2D settles the remaining cards.
        // Slide only along this same verified curve if its square crosses the lower edge.
        const candidates = [49, 43, 36, 58];
        const lo = viewBox.top + 36,
          hi = viewBox.bottom - 36;
        if (near(49 / screen).y > hi || near(49 / screen).y < lo) {
          const since = near(49 / screen).y > hi ? 1 : -1,
            edge = since === 1 ? hi : lo;
          let l = 49,
            h = Math.min(164, 0.49 * screen);
          if (since * (near(h / screen).y - edge) <= 0) {
            for (let i = 0; i < 9; i++) {
              const m = (l + h) / 2;
              if (since * (near(m / screen).y - edge) > 0) l = m;
              else h = m;
            }
            candidates.unshift(h);
          }
        }
        for (const px of candidates) {
          const t = px / screen;
          if (t > (px > 58 ? 0.49 : 0.39)) continue;
          const a = near(t);
          if (!fits(a)) continue;
          const points = Array.from({ length: 12 }, (_, i) => near(t * (1 - i / 11)));
          return {
            ...base,
            a: { x: a.x, y: a.y },
            points: points.map((p) => ({ x: p.x, y: p.y })),
            mode: "wire",
          };
        }
      }
    }
  }
  if (!tilt && !pinInFrame) return;
  for (const [offset, shift] of exact
    ? [
        [56, -48],
        [56, 49],
        [40, -44],
        [37, 39],
        [34, 0],
      ]
    : [
        [59, -4],
        [55, -38],
        [40, 0],
        [-box.width - 56, -5],
      ]) {
    const a = { x: (side > 0 ? box.right : box.left) + side * offset, y: b.y + shift };
    if (fits(a)) {
      const start = offset < 0 ? { x: side < 0 ? box.right : box.left, y: b.y } : b;
      return { ...base, b: start, a };
    }
  }
}

function glyphCorners(a, w = 15, h = 31) {
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([u, v]) => ({ x: a.x + (u * w) / 2, y: a.y + (v * h) / 2 }));
}
function drawWindow(ctx, opt) {
  const { a, b, weight = 1, points } = opt;
  const light =
    opt.light ??
    activePalette().doorway[document.documentElement.dataset.worldSky === "dark" ? "moon" : "sun"];
  const corners = opt.corners ?? glyphCorners(a),
    colour = activePalette().role.offers;
  const bright = light.beam;
  ctx.save();
  ctx.globalAlpha = weight;
  const wire = points ?? [a, b];
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  for (const p of wire) ctx.lineTo(p.x, p.y);
  ctx.lineTo(b.x, b.y);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = alphaInk(colour, 0.96);
  ctx.stroke();
  ctx.beginPath();
  corners.forEach((point, i) => (i ? ctx.lineTo(point.x, point.y) : ctx.moveTo(point.x, point.y)));
  ctx.closePath();
  ctx.shadowBlur = 14;
  ctx.shadowColor = alphaInk(bright, 0.85);
  ctx.fillStyle = alphaInk(bright, 0.36);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = alphaInk(bright, 0.9);
  ctx.stroke();
  ctx.restore();
}

day.traceGlass = (ctx, flat, room, { positions, local, fold, progress, plane, viewport, light, toGraph }) => {
  const line = room?.glass?.beamLine;
  const pane = line && room.glass.panes.get(line.id);
  const file = line && positions.get(line.id),
    card = line && local.get(line.id);
  const paint = (shape) => {
    ctx.save();
    ctx.translate(-viewport.left, -viewport.top);
    drawWindow(ctx, shape);
    ctx.restore();
    return shape;
  };
  if (
    !flat ||
    !pane?.inside ||
    flat.id !== line.id ||
    (line.opening && flat.doors.every((d) => d.doorKey !== line.opening)) ||
    !file ||
    file.body ||
    !card
  ) {
    // Show only the end we have. Never cross to a different wall or to a sibling's card.
    if (pane?.inside && line && progress > 0.22) {
      const b = file ? blendGate(file, line.b, easeDoor((progress - 0.87) / 0.13)) : line.b;
      paint({ ...line, b, corners: pane.corners, light, weight: 0.65 * easeDoor((progress - 0.22) / 0.34) });
    }
    if (!flat || fold >= 1) return;
    const token = local.get(flat.id)?.file;
    const map = (p) => plane.project(token ? blendGate(p, token, fold) : p);
    return paint({
      id: flat.id,
      a: map(flat.a),
      b: map(flat.b),
      corners: glyphCorners(flat.a).map(map),
      points: flat.points?.map(map),
      mode: "sheet",
      weight: 1 - fold,
      light,
    });
  }
  const peel = easeDoor((progress - 0.1) / 0.55);
  const moveFrom = (p) => plane.project(blendGate(p, card.file, fold));
  const a = blendGate(plane.project(flat.a), pane.a, peel);
  let b = fold === 1 ? { x: file.x, y: file.y } : moveFrom(flat.b);
  const span = gap(a, b);
  if (span > 1) {
    const r = Math.min(44, file.radius) * fold;
    b.x += ((a.x - b.x) * r) / span;
    b.y += ((a.y - b.y) * r) / span;
  }
  b = blendGate(b, line.b, easeDoor((progress - 0.87) / 0.13));
  // Keep the true curve between its moving endpoints, including the last six pixels to the pin.
  const points = flat.points?.map((p, i) => {
    const t = i / flat.points.length,
      at = blendGate(a, b, t);
    const drift = blendGate(plane.project(flat.a), plane.project(flat.b), t),
      on = plane.project(p);
    return { x: at.x + (on.x - drift.x) * (1 - peel), y: at.y + (on.y - drift.y) * (1 - peel) };
  });
  const corners = glyphCorners(flat.a).map((p, i) => blendGate(plane.project(p), pane.corners[i], peel));
  const shape = {
    id: line.id,
    a,
    b,
    corners,
    points,
    light,
    progress,
    mode: flat.mode,
    weight: 1 - 0.35 * peel,
  };
  return paint(shape);
};
day.logGlass = (shape, layer, toGraph, t) => {
  if (!day.samples || t === 0) day.samples = [];
  const sample = shape
    ? { a: shape.a, b: shape.b, id: shape.id, len: gap(shape.a, shape.b), mode: shape.mode }
    : {};
  day.samples.push({ ...sample, toGraph, t, ms: performance.now() });
  layer.dataset.line = shape?.mode ?? "absent";
};

function mountFlat(view) {
  const canvas = document.createElement("canvas");
  canvas.className = "window-thread";
  canvas.setAttribute("aria-hidden", "true");
  const button = document.createElement("button");
  button.type = "button";
  button.className = "window-pane";
  button.hidden = true;
  view.append(canvas, button);
  const ctx = canvas.getContext("2d");
  let hover, clear, pane, frame, old;
  const update = () => {
    frame = 0;
    if (view.classList.contains("perspective-held")) return;
    const next = places(view, hover);
    const box = view.getBoundingClientRect();
    const scale = devicePixelRatio;
    const signature = JSON.stringify([next, box.left, box.top, box.width, box.height, scale]);
    if (signature === old) return;
    old = signature;
    pane = next;
    canvas.hidden = button.hidden = !pane;
    if (!pane) return;
    if (canvas.width !== Math.ceil(box.width * scale) || canvas.height !== Math.ceil(box.height * scale)) {
      canvas.width = Math.ceil(box.width * scale);
      canvas.height = Math.ceil(box.height * scale);
      canvas.style.width = box.width + "px";
      canvas.style.height = box.height + "px";
    }
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, box.width, box.height);
    ctx.translate(-box.x, -box.y);
    drawWindow(ctx, pane);
    button.style.left = pane.a.x - box.x - 16 + "px";
    button.style.top = pane.a.y - box.y - 20 + "px";
    button.dataset.mode = pane.mode;
    button.title =
      pane.doors.length === 1
        ? "World Map · " + pane.doors[0].pieceName + " · " + pane.doors[0].doorName
        : "World Map · " + pane.doors.length + " openings";
    button.setAttribute("aria-label", button.title);
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };
  day.glass = {
    read() {
      update();
      // The map may still fit the cards after the tilt. Keep the real projection
      // while the card crosses the edge, without adding an offscreen button.
      return pane ?? places(view, hover, true);
    },
    get shown() {
      return pane;
    },
  };
  const through = (e, doors) => {
    if (!doors.length) return;
    const box = e.currentTarget.getBoundingClientRect();
    e.preventDefault();
    e.stopPropagation();
    day.through(doors, e.detail ? { x: e.clientX, y: e.clientY } : midpoint(box));
  };
  button.addEventListener("click", (event) => {
    if (pane) through(event, pane.doors);
  });
  for (const kind of ["pointerdown", "pointerup"]) button.addEventListener(kind, (e) => e.stopPropagation());
  const prepare = () => {
    for (const badge of view.querySelectorAll(".symbol-doorway-badge:not([data-window])")) {
      const row = badge.closest(".symbol-row");
      const { nodeId: id, symbol } = row.dataset;
      const choices = day.openings?.(id, symbol);
      if (!choices?.length) continue;
      badge.dataset.window = "true";
      badge.tabIndex = 0;
      badge.setAttribute("role", "button");
      badge.setAttribute("aria-label", "World Map · " + choices.map((c) => c.doorName).join(", "));
      badge.title = badge.getAttribute("aria-label");
      badge.addEventListener("click", (e) => {
        if (getSelection()?.isCollapsed) through(e, day.openings(id, symbol));
        else e.stopPropagation();
      });
      badge.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") through(e, day.openings(id, symbol));
      });
    }
  };
  const changed = (records) => {
    if (records.every((r) => r.target === button || r.target === canvas)) return;
    if (records.some((r) => r.type === "childList")) prepare();
    schedule();
  };
  new MutationObserver(changed).observe(view, {
    childList: true,
    attributes: true,
    subtree: true,
    attributeFilter: ["style", "class", "hidden", "data-reads", "d"],
  });
  new ResizeObserver(schedule).observe(view);
  // Let a pointer cross the row edge and the short exposed span to the pane.
  // A direct jump hides the fact that a slow hand leaves the badge before it gets there.
  const point = (next) => {
    if (hover?.id === next?.id && hover?.symbol === next?.symbol) return;
    hover = next;
    schedule();
  };
  view.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType === "touch") return;
      const card = e.target.closest(".node-card"),
        row = e.target.closest(".symbol-doorway");
      clearTimeout(clear);
      if (button.contains(e.target)) return;
      const id = card?.dataset.id,
        symbol = row?.dataset.symbol;
      const next = id && day.openings?.(id, symbol).length ? { id, symbol } : undefined;
      if (pane && hover && !symbol && (!id || id === hover.id)) {
        const { a, b } = pane;
        const dot = (e.clientX - b.x) * (a.x - b.x) + (e.clientY - b.y) * (a.y - b.y);
        const along = Math.max(0, Math.min(1, dot / Math.max(1, gap(a, b) ** 2)));
        if (gap(blendGate(b, a, along), { x: e.clientX, y: e.clientY }) < 24) return;
        clear = setTimeout(() => point(next), 330);
      } else point(next);
    },
    { passive: true },
  );
  view.addEventListener("pointerleave", () => {
    clearTimeout(clear);
    point(undefined);
  });
  view.addEventListener("focusin", schedule);
  view.addEventListener("focusout", schedule);
  prepare();
  schedule();
}
function startFlat() {
  const view = document.querySelector("#view-map");
  if (view && day.openings) mountFlat(view);
  else requestAnimationFrame(startFlat);
}
requestAnimationFrame(startFlat);
