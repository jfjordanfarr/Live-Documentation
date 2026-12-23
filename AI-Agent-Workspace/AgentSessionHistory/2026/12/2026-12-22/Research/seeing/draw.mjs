/**
 * Draws pictures with known answers, at the size of our screenshots (1440 by 900), so that a model can test its own
 * eye before it is trusted with a verdict. The answers go to answers.sealed.json, which the looker must not open.
 *
 *   node scripts/browser-lane.mjs --label helper --max-seconds 120 -- node <here>/draw.mjs <out folder> [seed|new] [hard]
 *
 * "hard" draws the second set: many more wires, wires squeezed into a narrow channel, two pictures shrunk side by side,
 * captures of 3400 by 1500, and small folder scenes with none, one or two faults and no hint of what to look for.
 *
 * questions.json (safe to read) lists each picture and what to say about it. grade.mjs says right or wrong only.
 */
import fs from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { createRequire } from "node:module";

const require = createRequire(path.join(process.cwd(), "package.json"));
const { chromium } = require("playwright");
const out = path.resolve(process.argv[2] ?? "seeing-out");
const hard = process.argv[4] === "hard";
const seed = Number(process.argv[3]) ? Number(process.argv[3]) : randomBytes(4).readUInt32LE();
fs.mkdirSync(out, { recursive: true });

let state = seed >>> 0;
const rnd = () => { state = (state + 0x6d2b79f5) >>> 0; let t = state; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const pick = (list) => list[int(0, list.length - 1)];
const shuffle = (list) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = int(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };

const W = 1440, H = 900;
const BG = "#14181f", CARD = "#222a35", EDGE = "#3b4656", TEXT = "#d5dce6", WIRE = "#8a97a8";
const WORDS = "amber birch cedar delta ember fjord grove hazel inlet jetty knoll larch maple north ocean pearl quarry river slate thorn umber vista willow yarrow zinc basil clover dune flint gorse heron iris".split(" ");
const FILES = "invoiceLedger paymentQueue customerIndex refundPolicy orderHistory shippingRates taxCalculator emailTemplate sessionStore auditTrail priceBook couponRules cartService loginForm userProfile reportWriter pdfExport importWizard batchRunner retryPolicy cacheLayer routeTable errorMapper dateFormat currencyPair stockCounter supplierList returnLabel giftCards helpCenter".split(" ");
const svg = (body, w = W, h = H) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="${BG}"/>${body}</svg>`;
const text = (x, y, s, o = "") => `<text x="${x}" y="${y}" fill="${TEXT}" font-family="DejaVu Sans" font-size="13" ${o}>${s}</text>`;
const box = (x, y, w, h, o = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${CARD}" stroke="${EDGE}" ${o}/>`;
const curve = (x0, y0, x1, y1, o = "") => { const m = (x0 + x1) / 2; return `<path d="M${x0} ${y0}C${m} ${y0} ${m} ${y1} ${x1} ${y1}" fill="none" stroke="${WIRE}" stroke-width="1.5" ${o}/>`; };

const pages = [], questions = [], answers = {};
const add = (name, body, w = W, h = H) => pages.push({ name, w, h, html: svg(body, w, h) });
const ask = (id, kind, pictures, question, answer, difficulty) => { questions.push({ id, kind, pictures, question }); answers[id] = { answer, difficulty }; };

/** Two columns of boxes joined one to one by same-coloured curves. Two such curves cross once or not at all. */
function columns(n, left, right, to, { only = -1, gap = {}, colours = false, names = true } = {}) {
  const step = (H - 80) / n, bh = Math.min(30, step - 6), y = (i) => 40 + step * (i + 0.5);
  let s = "";
  for (let i = 0; i < n; i++) if (only < 0 || only === i) s += curve(230, y(i), 1210 - (gap[to[i]] ?? 0), y(to[i]), colours ? `style="stroke:hsl(${(i * 137) % 360} 75% 62%)"` : "");
  for (let i = 0; i < n; i++) {
    s += box(60, y(i) - bh / 2, 170, bh) + (names ? text(72, y(i) + 5, left[i]) : "");
    s += box(1210, y(i) - bh / 2, 170, bh) + (names ? text(1222, y(i) + 5, right[i]) : "");
  }
  return s;
}

function firstSet() {
// 1. Follow one wire.
shuffle([6, 9, 12, 16, 20]).forEach((n, k) => {
  const names = shuffle(WORDS), left = names.slice(0, n), right = shuffle(WORDS).slice(0, n).map((w) => w.toUpperCase());
  const to = shuffle([...Array(n).keys()]), a = int(0, n - 1), id = `trace-${k + 1}`;
  add(id, columns(n, left, right, to));
  add(`${id}.alone`, columns(n, left, right, to, { only: a }));
  add(`${id}.coloured`, columns(n, left, right, to, { colours: true }));
  ask(id, "trace", [id], `Follow the wire that leaves "${left[a]}" on the left. Which box on the right does it end at?`, right[to[a]], `${n} wires`);
});

// 2. The same with names that suggest a partner, which is right only some of the time.
shuffle([0, 1, 1]).forEach((wrong, k) => {
  const stems = shuffle(["Order", "Refund", "Invoice", "Customer", "Shipping", "Coupon", "Session", "Report", "Stock", "Tax"]), n = 10;
  const right = shuffle(stems).map((s) => `${s}Service`), left = stems.map((s) => `${s}Controller`);
  const to = left.map((_, i) => right.indexOf(`${stems[i]}Service`));
  const a = int(0, n - 1);
  if (wrong) { const nearest = [...Array(n).keys()].filter((i) => i !== a).sort((p, q) => Math.abs(to[p] - to[a]) - Math.abs(to[q] - to[a]))[0]; [to[a], to[nearest]] = [to[nearest], to[a]]; }
  const id = `names-${k + 1}`;
  add(id, columns(n, left, right, to));
  add(`${id}.alone`, columns(n, left, right, to, { only: a }));
  ask(id, "names", [id], `Follow the wire that leaves "${left[a]}". Which box does it end at?`, right[to[a]], wrong ? "ends at a neighbour of the expected box" : "ends where the name suggests");
});

// 3. Count crossings.
shuffle([5, 7, 8, 10, 12]).forEach((n, k) => {
  const to = shuffle([...Array(n).keys()]), id = `cross-${k + 1}`;
  let c = 0; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (to[i] > to[j]) c++;
  const left = shuffle(WORDS).slice(0, n), right = shuffle(WORDS).slice(0, n).map((w) => w.toUpperCase());
  add(id, columns(n, left, right, to));
  add(`${id}.coloured`, columns(n, left, right, to, { colours: true }));
  ask(id, "cross", [id], "How many times do two wires cross, in all?", c, `${n} wires`);
});

// 4. Before and after: what moved?
shuffle([0, 4, 8, 16, 40]).forEach((d, k) => {
  const names = shuffle(WORDS).slice(0, 28), at = names.map((_, i) => ({ x: 50 + (i % 7) * 196 + int(-14, 14), y: 60 + Math.floor(i / 7) * 205 + int(-40, 40) }));
  const links = Array.from({ length: 34 }, () => { const a = int(0, 27); let b = int(0, 27); if (b === a) b = (a + 7) % 28; return [a, b]; });
  const m = int(0, 27), dir = pick([[1, 0], [-1, 0], [0, 1], [0, -1]]);
  const drawn = (p) => links.map(([a, b]) => curve(p[a].x + 140, p[a].y + 30, p[b].x, p[b].y + 30)).join("") + names.map((s, i) => box(p[i].x, p[i].y, 140, 60) + text(p[i].x + 12, p[i].y + 24, s)).join("");
  const after = at.map((p, i) => (i === m ? { x: p.x + dir[0] * d, y: p.y + dir[1] * d } : p)), id = `moved-${k + 1}`;
  add(`${id}a`, drawn(at)); add(`${id}b`, drawn(after));
  ask(id, "moved", [`${id}a`, `${id}b`], "Picture b was taken after picture a. Which card moved, and which way (left, right, up, down)? Or nothing.", d ? `${names[m]} ${dir[0] > 0 ? "right" : dir[0] < 0 ? "left" : dir[1] > 0 ? "down" : "up"}` : "nothing", `${d} px`);
});

// 5. One card slightly dimmer, or slightly out of line, or neither.
shuffle(["dim 0.94", "dim 0.88", "dim 0.78", "off 2", "off 3", "off 4", "off 6", "none 0"]).forEach((what, k) => {
  const names = [...WORDS, ...FILES].slice(0, 48), [kind, v] = what.split(" "), m = int(0, 47), order = shuffle(names), dir = pick([[1, 0], [-1, 0], [0, 1], [0, -1]]);
  const s = order.map((name, i) => { let x = 45 + (i % 8) * 170, y = 50 + Math.floor(i / 8) * 138, o = ""; if (i === m && kind === "off") { x += dir[0] * v; y += dir[1] * v; } if (i === m && kind === "dim") o = `opacity="${v}"`; return `<g ${o}>${box(x, y, 150, 96)}${text(x + 12, y + 24, name)}</g>`; }).join("");
  const id = `odd-${k + 1}`;
  add(id, s);
  ask(id, "odd", [id], "One card may be slightly dimmer, or a few pixels out of line with its row and column, or nothing is wrong. Name the card and say which (dim, off), or say nothing.", kind === "none" ? "nothing" : `${order[m]} ${kind}`, what);
});

// 6. Which names are cut off? The cut hides about half to one and a half letters, with no ellipsis.
shuffle([0, 1, 2, 3]).forEach((n, k) => {
  const names = shuffle(FILES).slice(0, 30), cut = new Set(shuffle([...Array(30).keys()]).slice(0, n)), cw = 7.826;
  const s = names.map((base, i) => { const name = `${base}.ts`, x = 60 + (i % 5) * 268, y = 50 + Math.floor(i / 5) * 138, full = name.length * cw, shown = cut.has(i) ? full - cw * (0.5 + rnd()) : full;
    return `<clipPath id="c${i}"><rect x="${x}" y="${y}" width="${14 + shown + 1}" height="96"/></clipPath>${box(x, y, 14 + shown + 6, 96)}<g clip-path="url(#c${i})"><text x="${x + 14}" y="${y + 28}" fill="${TEXT}" font-family="DejaVu Sans Mono" font-size="13">${name}</text></g>`; }).join("");
  const id = `cut-${k + 1}`;
  add(id, s);
  ask(id, "cut", [id], "Every name should end in .ts. Which names are cut off at the right? List them, or say none.", n ? [...cut].map((i) => names[i]).sort().join(", ") : "none", `${n} cut`);
});

// 7. An odd one out in a busy picture.
shuffle(["square", "hue", "ring", "larger"]).forEach((what, k) => {
  const ids = shuffle([...Array(90).keys()].map((i) => i + 10)), at = ids.map((_, i) => ({ x: 70 + (i % 15) * 93 + int(-22, 22), y: 70 + Math.floor(i / 15) * 145 + int(-40, 40) })), m = int(0, 89);
  const wires = Array.from({ length: 130 }, () => { const a = pick(at), b = pick(at); return `<path d="M${a.x} ${a.y}L${b.x} ${b.y}" stroke="${WIRE}" stroke-opacity=".5"/>`; }).join("");
  const s = wires + at.map((p, i) => { const odd = i === m; const fill = odd && what === "hue" ? "#4f9fc4" : "#4f8fd0"; const label = `<text x="${p.x}" y="${p.y + 24}" text-anchor="middle" fill="${TEXT}" font-family="DejaVu Sans" font-size="11">${ids[i]}</text>`;
    if (odd && what === "square") return `<rect x="${p.x - 9}" y="${p.y - 9}" width="18" height="18" rx="4" fill="${fill}"/>${label}`;
    if (odd && what === "ring") return `<circle cx="${p.x}" cy="${p.y}" r="8.5" fill="${BG}" stroke="${fill}" stroke-width="3"/>${label}`;
    return `<circle cx="${p.x}" cy="${p.y}" r="${odd && what === "larger" ? 12.5 : 10}" fill="${fill}"/>${label}`; }).join("");
  const id = `busy-${k + 1}`;
  add(id, s);
  ask(id, "busy", [id], "One dot differs from all the others. Give its number.", String(ids[m]), what);
});

// 8. One wire may stop short of its box.
shuffle([0, 4, 8, 14]).forEach((g, k) => {
  const n = 14, to = shuffle([...Array(n).keys()]), m = int(0, n - 1), left = shuffle(WORDS).slice(0, n), right = shuffle(WORDS).slice(0, n).map((w) => w.toUpperCase()), id = `short-${k + 1}`;
  add(id, columns(n, left, right, to, { gap: g ? { [m]: g } : {} }));
  ask(id, "short", [id], "One wire may stop short of its box on the right. Name that box, or say none.", g ? right[m] : "none", `${g} px`);
});
}

/** Cards joined at random; `at` gives each card's corner. */
const joined = (names, at, links) => links.map(([a, b]) => curve(at[a].x + 140, at[a].y + 30, at[b].x, at[b].y + 30)).join("") + names.map((s, i) => box(at[i].x, at[i].y, 140, 60) + text(at[i].x + 12, at[i].y + 24, s)).join("");

function hardSet() {
  const many = [...WORDS, ...FILES];
  // Many wires, small type.
  shuffle([28, 28, 40, 40]).forEach((n, k) => {
    const left = shuffle(many).slice(0, n), right = shuffle(many).slice(0, n).map((w) => w.toUpperCase()), to = shuffle([...Array(n).keys()]), a = int(0, n - 1), id = `trace-${k + 1}`;
    add(id, columns(n, left, right, to)); add(`${id}.alone`, columns(n, left, right, to, { only: a })); add(`${id}.coloured`, columns(n, left, right, to, { colours: true }));
    ask(id, "trace", [id], `Follow the wire that leaves "${left[a]}". Which box on the right does it end at?`, right[to[a]], `${n} wires`);
  });
  // Wires squeezed into a narrow channel in the middle, 4 px apart, where they also swap places.
  shuffle([10, 14, 18]).forEach((n, k) => {
    const left = shuffle(WORDS).slice(0, n), right = shuffle(WORDS).slice(0, n).map((w) => w.toUpperCase()), to = shuffle([...Array(n).keys()]), a = int(0, n - 1), id = `channel-${k + 1}`;
    const step = (H - 80) / n, y = (i) => 40 + step * (i + 0.5), lane = (i) => H / 2 + (i - n / 2) * 4;
    const draw = (only, colours) => left.map((_, i) => (only >= 0 && only !== i ? "" : `<path d="M230 ${y(i)}C400 ${y(i)} 400 ${lane(i)} 560 ${lane(i)}C720 ${lane(i)} 720 ${lane(to[i])} 880 ${lane(to[i])}C1040 ${lane(to[i])} 1040 ${y(to[i])} 1210 ${y(to[i])}" fill="none" stroke-width="1.5" stroke="${colours ? `hsl(${(i * 137) % 360} 75% 62%)` : WIRE}"/>`)).join("") + left.map((_, i) => box(60, y(i) - 14, 170, 28) + text(72, y(i) + 5, left[i]) + box(1210, y(i) - 14, 170, 28) + text(1222, y(i) + 5, right[i])).join("");
    add(id, draw(-1)); add(`${id}.alone`, draw(a)); add(`${id}.coloured`, draw(-1, true));
    ask(id, "channel", [id], `Follow the wire that leaves "${left[a]}". Which box on the right does it end at?`, right[to[a]], `${n} wires through one channel`);
  });
  shuffle([18, 24]).forEach((n, k) => {
    const to = shuffle([...Array(n).keys()]), id = `cross-${k + 1}`; let c = 0; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (to[i] > to[j]) c++;
    add(id, columns(n, shuffle(many).slice(0, n), shuffle(many).slice(0, n).map((w) => w.toUpperCase()), to));
    ask(id, "cross", [id], "How many times do two wires cross, in all?", c, `${n} wires`);
  });
  // Before and after: full size with a tiny move, then two half-size panels in one picture, as a comparison plate has them.
  [...shuffle([1, 2]).map((d) => [d, 1]), ...shuffle([0, 4, 8, 16]).map((d) => [d, 0.5])].forEach(([d, scale], k) => {
    const names = shuffle(WORDS).slice(0, 28), at = names.map((_, i) => ({ x: 50 + (i % 7) * 196 + int(-14, 14), y: 60 + Math.floor(i / 7) * 205 + int(-40, 40) }));
    const links = Array.from({ length: 34 }, () => { const a = int(0, 27); return [a, (a + int(1, 27)) % 28]; }), m = int(0, 27), dir = pick([[1, 0], [-1, 0], [0, 1], [0, -1]]);
    const after = at.map((p, i) => (i === m ? { x: p.x + dir[0] * d, y: p.y + dir[1] * d } : p)), id = `${scale === 1 ? "tiny" : "plate"}-${k + 1}`;
    add(`${id}a`, joined(names, at, links)); add(`${id}b`, joined(names, after, links));
    if (scale !== 1) add(id, `<g transform="translate(0 225) scale(.5)">${joined(names, at, links)}</g><g transform="translate(720 225) scale(.5)">${joined(names, after, links)}</g><path d="M720 200V700" stroke="${EDGE}"/>`);
    ask(id, scale === 1 ? "tiny" : "plate", scale === 1 ? [`${id}a`, `${id}b`] : [id], "Which card moved between the first picture and the second, and which way? Or nothing.", d ? `${names[m]} ${dir[0] > 0 ? "right" : dir[0] < 0 ? "left" : dir[1] > 0 ? "down" : "up"}` : "nothing", `${d} px${scale === 1 ? "" : ", shown at half size"}`);
  });
  shuffle(["dim 0.97", "off 1", "off 1", "none 0"]).forEach((what, k) => {
    const names = shuffle(many).slice(0, 48), [kind, v] = what.split(" "), m = int(0, 47), dir = pick([[1, 0], [-1, 0], [0, 1], [0, -1]]), id = `odd-${k + 1}`;
    add(id, names.map((name, i) => { let x = 45 + (i % 8) * 170, y = 50 + Math.floor(i / 8) * 138; if (i === m && kind === "off") { x += dir[0] * v; y += dir[1] * v; } return `<g ${i === m && kind === "dim" ? `opacity="${v}"` : ""}>${box(x, y, 150, 96)}${text(x + 12, y + 24, name)}</g>`; }).join(""));
    ask(id, "odd", [id], "One card may be slightly dimmer, or out of line, or nothing is wrong. Name the card and say which (dim, off), or say nothing.", kind === "none" ? "nothing" : `${names[m]} ${kind}`, what);
  });
  // A large capture, which a model may be shown smaller than it is.
  shuffle(["short 8", "cut 0.8", "dim 0.88"]).forEach((what, k) => {
    const [kind, v] = what.split(" "), names = Array.from({ length: 120 }, (_, i) => `${pick(FILES)}${i + 10}.ts`), at = names.map((_, i) => ({ x: 60 + (i % 12) * 280, y: 50 + Math.floor(i / 12) * 142 })), m = 1 + int(0, 10) + 12 * int(0, 9), id = `large-${k + 1}`, cw = 7.826;
    const wires = at.slice(0, 120).map((p, i) => (i % 12 === 0 ? "" : curve(at[i - 1].x + 180, at[i - 1].y + 50, p.x - (kind === "short" && i === m ? Number(v) : 0), p.y + 50))).join("");
    add(id, wires + names.map((name, i) => { const { x, y } = at[i], shown = name.length * cw - (kind === "cut" && i === m ? cw * v : 0); return `<g ${kind === "dim" && i === m ? `opacity="${v}"` : ""}><clipPath id="k${i}"><rect x="${x}" y="${y}" width="${12 + shown + 1}" height="80"/></clipPath>${box(x, y, 180, 80)}<g clip-path="url(#k${i})"><text x="${x + 12}" y="${y + 24}" fill="${TEXT}" font-family="DejaVu Sans Mono" font-size="13">${name}</text></g></g>`; }).join(""), 3400, 1500);
    ask(id, "large", [id], "One card is dimmer, or one name is cut off, or one wire stops short of the card on its right. Name that card and say which (dim, cut, short).", `${names[m]} ${kind}`, `${what} at 3400 by 1500`);
  });
  // A small folder scene with none, one or two faults, not saying what to look for.
  const kinds = ["overflow", "overname", "gap", "label", "corner", "uneven", "folder-end", "twin"], bag = shuffle(kinds);
  shuffle([0, 0, 1, 1, 1, 1, 2, 2]).forEach((count, k) => {
    const faults = new Set(Array.from({ length: count }, () => bag.pop())), names = shuffle(FILES).slice(0, 18), folders = shuffle(["billing", "shared", "orders"]), id = `scene-${k + 1}`, found = [];
    let cards = [], frames = "", labels = "";
    folders.forEach((folder, f) => { const x = 60 + f * 460, y = 110 + int(0, 50), rows = 3; const labelDown = faults.has("label") && f === 1 ? 13 : 0; if (labelDown) found.push(`label:${folder}`);
      frames += `<rect x="${x}" y="${y}" width="390" height="${rows * 180 + 60}" rx="12" fill="#1a2029" stroke="${EDGE}"/>`; labels += text(x + 16, y + 28 + labelDown, folder, 'font-weight="bold"');
      for (let i = 0; i < 6; i++) cards.push({ f, x: x + 20 + (i % 2) * 185, y: y + 50 + Math.floor(i / 2) * 180, r: 6, fx: x, name: `${names[f * 6 + i]}.ts` }); });
    const put = (kind, list, change) => { if (faults.has(kind)) { const c = pick(list); change(c); found.push(`${kind}:${c.name}`); c.used = true; } };
    put("overflow", cards.filter((c, i) => i % 2 === 1), (c) => { c.x += 21; });
    put("uneven", cards.filter((c) => !c.used), (c) => { c.y += 5; });
    put("corner", cards.filter((c) => !c.used), (c) => { c.r = 0; });
    put("twin", cards.filter((c, i) => !c.used && i % 6 > 1), (c) => { c.name = cards.find((o) => o.f === c.f && o !== c).name; });
    const start = (c) => [c.x + 165, c.y + 60], end = (c) => [c.x, c.y + 60], links = [];
    for (let i = 0; i < 9; i++) links.push([pick(cards.filter((c, j) => c.f < 2 && j % 2 === 1)), i]);
    const targets = shuffle(cards.filter((c, j) => c.f > 0 && j % 2 === 0)); links.forEach((l, i) => { l[1] = targets[i % targets.length]; if (l[1].f <= l[0].f) l[1] = targets.find((c) => c.f > l[0].f); });
    let gapAt = faults.has("gap") ? pick(links) : null, edgeAt = faults.has("folder-end") ? pick(links.filter((l) => l !== gapAt && !links.some((o) => o !== l && o[1] === l[1]))) ?? links.find((l) => l !== gapAt) : null;
    if (gapAt) found.push(`gap:${gapAt[1].name}`); if (edgeAt) found.push(`folder-end:${edgeAt[1].name}`);
    const wires = links.map((l) => { const [x0, y0] = start(l[0]); let [x1, y1] = end(l[1]); if (l === gapAt) x1 -= 7; if (l === edgeAt) x1 = l[1].fx; return curve(x0, y0, x1, y1); }).join("");
    let over = ""; if (faults.has("overname")) { const c = pick(cards.filter((o) => o.f === 1)); over = curve(c.x - 150, c.y + 19, c.x + 165 + 60, c.y + 21); found.push(`overname:${c.name}`); }
    add(id, frames + wires + cards.map((c) => `<rect x="${c.x}" y="${c.y}" width="165" height="110" rx="${c.r}" fill="${CARD}" stroke="${EDGE}"/><text x="${c.x + 12}" y="${c.y + 24}" fill="${TEXT}" font-family="DejaVu Sans Mono" font-size="13">${c.name}</text>`).join("") + labels + over);
    ask(id, "scene", [id], "Would you show this to anyone? List everything wrong with it, or none.", found.sort().join(", ") || "none", `${count} faults`);
  });
}

if (hard) hardSet(); else firstSet();

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: W, height: H } });
for (const p of pages) { await page.setViewportSize({ width: p.w, height: p.h }); await page.setContent(`<style>body{margin:0}svg{display:block}</style>${p.html}`); await page.screenshot({ path: path.join(out, `${p.name}.png`) }); }
await browser.close();
fs.writeFileSync(path.join(out, "questions.json"), JSON.stringify(questions, null, 1));
fs.writeFileSync(path.join(out, "answers.sealed.json"), JSON.stringify({ seed, answers }, null, 1));
console.log(`${questions.length} questions, ${pages.length} pictures in ${out}`);
