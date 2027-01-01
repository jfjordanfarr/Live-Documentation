// Beside the page: a skin as it was made, and again with fewer points for when it looks small or moves. In the product skins.ts, which makes the skins, would hand these back with them.
const inFours = (P, N, count) => { const f = new Float32Array(Math.ceil(count / 4) * 24); for (let i = 0; i < count; i++) { const b = (i >> 2) * 24, l = i & 3; for (let k = 0; k < 3; k++) { f[b + 4 * k + l] = P[3 * i + k]; f[b + 12 + 4 * k + l] = N[3 * i + k]; } } return f; };
/** What lies in one cell of a grid becomes one point. */
function levels(P, N, I) {
  const n = P.length / 3; let long = 0, seen = 0; for (let t = 0; t < I.length; t += 3 * Math.max(1, Math.floor(I.length / 900))) { const i = 3 * I[t], j = 3 * I[t + 1]; long += Math.hypot(P[i] - P[j], P[i + 1] - P[j + 1], P[i + 2] - P[j + 2]); seen++; }
  const edge = long / Math.max(1, seen), all = [{ points: inFours(P, N, n), count: n, index: I, edge }];
  for (const k of [1.45, 2, 2.9, 4.2]) { const cell = edge * k, cells = new Map(), to = new Uint32Array(n), p = new Float32Array(3 * n), m = new Float32Array(3 * n), many = new Uint32Array(n); let count = 0; for (let i = 0; i < n; i++) { const key = (Math.floor(P[3 * i] / cell) + 512) + 1024 * (Math.floor(P[3 * i + 1] / cell) + 512) + 1048576 * (Math.floor(P[3 * i + 2] / cell) + 512); let c = cells.get(key); if (c === undefined) cells.set(key, c = count++); to[i] = c; many[c]++; for (let q = 0; q < 3; q++) { p[3 * c + q] += P[3 * i + q]; m[3 * c + q] += N[3 * i + q]; } }
    if (count < 24) break; for (let c = 0; c < count; c++) { const l = Math.hypot(m[3 * c], m[3 * c + 1], m[3 * c + 2]) || 1; for (let q = 0; q < 3; q++) { p[3 * c + q] /= many[c]; m[3 * c + q] /= l; } } const index = new (count > 65535 ? Uint32Array : Uint16Array)(I.length); let o = 0; for (let t = 0; t < I.length; t += 3) { const x = to[I[t]], y = to[I[t + 1]], z = to[I[t + 2]]; if (x !== y && y !== z && x !== z) { index[o++] = x; index[o++] = y; index[o++] = z; } }
    all.push({ points: inFours(p, m, count), count, index: index.slice(0, o), edge: edge * k }); }
  return all;
}
onmessage = ({ data: { key, P, N, I } }) => { const all = levels(P, N, I); postMessage({ key, all }, all.flatMap(({ points, index }) => [points.buffer, index.buffer])); };
