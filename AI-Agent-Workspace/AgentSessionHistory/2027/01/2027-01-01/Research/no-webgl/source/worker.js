// One strip of the picture, drawn beside the page: keeps what the scene is made of, and draws it when it is told to.
let x, heap, size = new Map(), at = new Map(); const waiting = [], spare = [];
const fit = (id, bytes) => { if ((size.get(id) ?? 0) < bytes) { const room = Math.ceil(bytes * (id < 16 ? 1.25 : 1)); at.set(id, x.room(room)); size.set(id, room); x.put(id, at.get(id)); } return at.get(id); };
const store = (id, a) => { const p = fit(id, a.byteLength); if (heap !== x.memory.buffer) heap = x.memory.buffer; new Uint8Array(heap, p, a.byteLength).set(new Uint8Array(a.buffer, a.byteOffset, a.byteLength)); return p; };
const hear = m => {
  const t0 = performance.now(); for (const [id, a] of m.buffers ?? []) store(id, a); if (m.list) { store(3, m.list); hear.words = m.list.length; } if (!m.view) return;
  if (m.back) spare.push(m.back); const [w, y0, y1] = m.view, { big } = m, bw = (w + 3) >> 2, cells = (y1 - y0) * bw; fit(1, cells * 64 + 64); if (m.sum) fit(2, cells * 48 + 64); const view = store(4, m.view), bytes = big ? big[0] * (big[4] - big[3]) * 4 : w * (y1 - y0) * 4, out = fit(5, Math.max(cells * 16, bytes) + 64);
  const t1 = performance.now(); x.draw(view, at.get(3), hear.words); const t2 = performance.now(); if (big) x.enlarge(out, ...big); else x.finish(m.sum ? 2 : 0, out, Math.max(1, m.sum)); let buffer = spare.pop(); if (!buffer || buffer.byteLength < bytes) buffer = new ArrayBuffer(Math.ceil(bytes * 1.2 / 4) * 4); const pixels = new Uint8ClampedArray(buffer, 0, bytes); pixels.set(new Uint8ClampedArray(x.memory.buffer, out, bytes));
  postMessage({ n: m.n, pixels, y0: big ? big[3] : y0, y1: big ? big[4] : y1, w: big ? big[0] : w, ms: performance.now() - t0, parts: [t1 - t0, t2 - t1, performance.now() - t2] }, [buffer]);
};
onmessage = async ({ data }) => { if (data.wasm) { ({ instance: { exports: x } } = await WebAssembly.instantiate(data.wasm, {})); for (const m of waiting.splice(0)) hear(m); return; } if (x) hear(data); else waiting.push(data); };
