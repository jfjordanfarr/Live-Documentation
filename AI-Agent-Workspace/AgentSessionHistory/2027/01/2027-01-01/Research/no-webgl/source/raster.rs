//! Draws the one scene with the processor alone: each worker has one of these and one strip of the picture.
//! Four pixels are one cache line (r, g, b and 1/depth of each), and every loop below goes over four at once.
//! What each thing looks like is what shaders.ts says; where a power is asked for, the nearest one that is made of
//! square roots is used. Colours are mixed as they are shown (sRGB), as the graphics card mixes them.
#![no_std]
#![allow(static_mut_refs, non_upper_case_globals, clippy::all)]
use core::arch::wasm32::*;
#[panic_handler] fn panic(_: &core::panic::PanicInfo) -> ! { core::arch::wasm32::unreachable() }
type V = v128;
#[inline(always)] fn k(x: f32) -> V { f32x4_splat(x) }
#[inline(always)] fn add(a: V, b: V) -> V { f32x4_add(a, b) }
#[inline(always)] fn sub(a: V, b: V) -> V { f32x4_sub(a, b) }
#[inline(always)] fn mul(a: V, b: V) -> V { f32x4_mul(a, b) }
#[inline(always)] fn mad(a: V, b: V, c: V) -> V { f32x4_add(f32x4_mul(a, b), c) }
#[inline(always)] fn mn(a: V, b: V) -> V { f32x4_pmin(a, b) }
#[inline(always)] fn mx(a: V, b: V) -> V { f32x4_pmax(a, b) }
#[inline(always)] fn sq(a: V) -> V { f32x4_sqrt(a) }
#[inline(always)] fn sat(a: V) -> V { mn(mx(a, k(0.)), k(1.)) }
#[inline(always)] fn l0(a: V) -> f32 { f32x4_extract_lane::<0>(a) }
#[inline(always)] fn l1(a: V) -> f32 { f32x4_extract_lane::<1>(a) }
#[inline(always)] fn l2(a: V) -> f32 { f32x4_extract_lane::<2>(a) }
#[inline(always)] fn l3(a: V) -> f32 { f32x4_extract_lane::<3>(a) }
#[inline(always)] fn s0(a: V) -> V { i32x4_shuffle::<0, 0, 0, 0>(a, a) }
#[inline(always)] fn s1(a: V) -> V { i32x4_shuffle::<1, 1, 1, 1>(a, a) }
#[inline(always)] fn s2(a: V) -> V { i32x4_shuffle::<2, 2, 2, 2>(a, a) }
#[inline(always)] fn s3(a: V) -> V { i32x4_shuffle::<3, 3, 3, 3>(a, a) }
#[inline(always)] fn fsq(x: f32) -> f32 { l0(f32x4_sqrt(k(x))) }
#[inline(always)] fn ffl(x: f32) -> f32 { l0(f32x4_floor(k(x))) }
#[inline(always)] fn iceil(x: f32) -> i32 { let c = if x < -16000. { -16000. } else if x > 16000. { 16000. } else { x } + 16384.; let i = c as i32; i + ((i as f32) < c) as i32 - 16384 }
#[inline(always)] fn fmn(a: f32, b: f32) -> f32 { if a < b { a } else { b } }
#[inline(always)] fn fmx(a: f32, b: f32) -> f32 { if a > b { a } else { b } }
#[inline(always)] fn fst(a: f32) -> f32 { fmn(fmx(a, 0.), 1.) }
#[inline(always)] fn sm(a: f32, b: f32, x: f32) -> f32 { let t = fst((x - a) / (b - a)); t * t * (3. - 2. * t) }
#[inline(always)] fn smv(a: f32, b: f32, x: V) -> V { let t = sat(mul(sub(x, k(a)), k(1. / (b - a)))); mul(mul(t, t), sub(k(3.), add(t, t))) }
/** e to the minus x, for x from 0 on. Never so small that the processor counts in crumbs, which takes it a hundred times as long; the same is why powers below begin above nothing. */
#[inline(always)] fn dies(x: V) -> V { let mut t = mx(sub(k(1.), mul(x, k(1. / 256.))), k(0.72)); t = mul(t, t); t = mul(t, t); t = mul(t, t); t = mul(t, t); t = mul(t, t); t = mul(t, t); t = mul(t, t); mul(t, t) }
/** From light to what a screen is given. */
#[inline(always)] fn shown(x: V) -> V { let x = mx(x, k(0.)); let a = sq(x); let b = sq(a); let c = sq(b); mx(add(add(mul(a, k(0.662002687)), mul(b, k(0.684122060))), sub(mul(c, k(-0.323583601)), mul(x, k(0.0225411470)))), k(0.)) }
#[inline(always)] fn lerp(a: V, b: V, t: V) -> V { add(a, mul(sub(b, a), t)) }

struct Frame { w: i32, y0: i32, y1: i32, bw: i32, buf: *mut V, acc: *mut V, f: f32, cx: f32, cy: f32, r: [[f32; 3]; 3], cam: [f32; 3], znear: f32, near: f32, eye: f32, glare: f32, through: f32, change: f32, least: f32, swell: f32, pluck: f32, sunny: [f32; 3], sun: [f32; 3], back: [f32; 3] }
static mut F: Frame = Frame { w: 0, y0: 0, y1: 0, bw: 0, buf: core::ptr::null_mut(), acc: core::ptr::null_mut(), f: 1., cx: 0., cy: 0., r: [[0.; 3]; 3], cam: [0.; 3], znear: 0., near: 1., eye: 1., glare: 1., through: 1., change: 0., least: 0., swell: 0., pluck: 0., sunny: [0.; 3], sun: [0.; 3], back: [0.; 3] };
static mut PTR: [usize; 65536] = [0; 65536];
static mut TOP: usize = 0;
extern "C" { static __heap_base: u8; }
/// Room for so many bytes, for good.
#[no_mangle] pub unsafe extern "C" fn room(bytes: usize) -> usize { if TOP == 0 { TOP = (&__heap_base as *const u8 as usize + 63) & !63; } let at = TOP; TOP += (bytes + 63) & !63; let have = memory_size(0) << 16; if TOP > have { memory_grow(0, ((TOP - have) >> 16) + 1 + 64); } at }
#[no_mangle] pub unsafe extern "C" fn put(id: usize, at: usize) { PTR[id] = at; }

#[inline(always)] unsafe fn tov(p: [f32; 3]) -> [f32; 3] { let d = [p[0] - F.cam[0], p[1] - F.cam[1], p[2] - F.cam[2]]; [dot(F.r[0], d), dot(F.r[1], d), dot(F.r[2], d)] }
#[inline(always)] unsafe fn turned(d: [f32; 3]) -> [f32; 3] { [dot(F.r[0], d), dot(F.r[1], d), dot(F.r[2], d)] }
#[inline(always)] fn dot(a: [f32; 3], b: [f32; 3]) -> f32 { a[0] * b[0] + a[1] * b[1] + a[2] * b[2] }
#[inline(always)] unsafe fn veil(z: f32) -> f32 { sm(F.near * 0.30, F.near * 0.62, z) }
#[inline(always)] unsafe fn at(bx: i32, y: i32) -> *mut V { F.buf.add((((y - F.y0) * F.bw + bx) * 4) as usize) }
const LANE: V = f32x4(0.5, 1.5, 2.5, 3.5);
/** Which of four pixels lie from x0 up to x1. */
#[inline(always)] fn within(bx: i32, x0: i32, x1: i32) -> V { let i = i32x4_add(i32x4_splat(bx * 4), i32x4(0, 1, 2, 3)); v128_and(i32x4_ge(i, i32x4_splat(x0)), i32x4_lt(i, i32x4_splat(x1))) }
#[inline(always)] unsafe fn blend(p: *mut V, r: V, g: V, b: V, a: V) { let (x, y, z) = (*p, *p.add(1), *p.add(2)); *p = lerp(x, r, a); *p.add(1) = lerp(y, g, a); *p.add(2) = lerp(z, b, a); }

// ---- flat things with straight edges ----
#[derive(Clone, Copy)] struct P2 { x: f32, y: f32 }
static mut EDG: [[f32; 3]; 80] = [[0.; 3]; 80]; static mut SL: [[f32; 3]; 80] = [[0.; 3]; 80]; static mut NE: usize = 0;
/** Goes through the rows of a convex shape: each with the first pixel and the one after the last that may be touched. */
#[inline(always)] unsafe fn scan<G: FnMut(i32, i32, i32)>(p: &[P2], pad: f32, mut row: G) {
    let n = p.len(); let (mut lo, mut hi, mut area) = (1e9f32, -1e9f32, 0f32); for i in 0..n { let (a, b) = (p[i], p[(i + 1) % n]); lo = fmn(lo, a.y); hi = fmx(hi, a.y); area += a.x * b.y - b.x * a.y; } if area == 0. { return; } let o = if area > 0. { 1. } else { -1. };
    NE = 0; for i in 0..n { let (a, b) = (p[i], p[(i + 1) % n]); let (dx, dy) = (b.x - a.x, b.y - a.y); let l = fsq(dx * dx + dy * dy); if l < 1e-4 { continue; } let (nx, ny) = (-dy / l * o, dx / l * o); let c = -(nx * a.x + ny * a.y); EDG[NE] = [nx, ny, c]; SL[NE] = if nx.abs() > 1e-6 { [nx, -ny / nx, -(c + pad) / nx] } else { [0., ny, c + pad] }; NE += 1; if NE == 79 { break; } }
    let (ya, yb) = (iceil(lo - pad - 0.5).max(F.y0), iceil(hi + pad - 0.5).min(F.y1)); 
    for y in ya..yb { let yc = y as f32 + 0.5; let (mut l, mut r) = (0f32, F.w as f32); let mut out = false; for e in &SL[..NE] { let c = e[1] * yc + e[2]; if e[0] > 0. { l = fmx(l, c); } else if e[0] < 0. { r = fmn(r, c); } else if c < 0. { out = true; } } if out { continue; } let (x0, x1) = (iceil(l - 0.5).max(0), iceil(r - 0.5).min(F.w)); if x1 > x0 { row(y, x0, x1); } }
}
/** How much of each of four pixels lies in the shape that was gone through last. */
#[inline(always)] unsafe fn cover(x: V, yc: f32) -> V { let mut c = k(1.); for e in &EDG[..NE] { c = mn(c, add(mul(x, k(e[0])), k(e[1] * yc + e[2] + 0.5))); } mx(c, k(0.)) }
/** A flat thing in the world as the picture has it: its corners, and 1/depth as a sum of x and y. */
struct Flat { p: [P2; 72], n: usize, wx: f32, wy: f32, w0: f32 }
static mut FL: Flat = Flat { p: [P2 { x: 0., y: 0. }; 72], n: 0, wx: 0., wy: 0., w0: 0. };
unsafe fn flat(c: &[[f32; 3]]) -> bool {
    let n = c.len(); let mut v = [[0f32; 3]; 72]; for i in 0..n { v[i] = tov(c[i]); } let mut m = 0;
    for i in 0..n { let (a, b) = (v[i], v[(i + 1) % n]); let (ia, ib) = (a[2] >= F.znear, b[2] >= F.znear); if ia && m < 72 { FL.p[m] = scr(a); m += 1; } if ia != ib && m < 72 { let t = (F.znear - a[2]) / (b[2] - a[2]); FL.p[m] = scr([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, F.znear]); m += 1; } }
    FL.n = m; if m < 3 { return false; }
    let (e, g) = ([v[1][0] - v[0][0], v[1][1] - v[0][1], v[1][2] - v[0][2]], [v[n - 1][0] - v[0][0], v[n - 1][1] - v[0][1], v[n - 1][2] - v[0][2]]); let q = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]]; let d = dot(q, v[0]); let l = fsq(dot(q, q)); if l == 0. || (d / l).abs() < 1e-4 { return false; }
    FL.wx = q[0] / d / F.f; FL.wy = -q[1] / d / F.f; FL.w0 = q[2] / d - FL.wx * F.cx - FL.wy * F.cy; true
}
#[inline(always)] unsafe fn scr(v: [f32; 3]) -> P2 { P2 { x: F.cx + v[0] / v[2] * F.f, y: F.cy - v[1] / v[2] * F.f } }
/** One colour on a flat thing. */
#[inline(never)] unsafe fn paint(c: &[[f32; 3]], col: V, a: f32, keep: bool) {
    if !flat(c) { return; } let (r, g, b) = (s0(col), s1(col), s2(col)); let p = FL.p; let n = FL.n; let (wx, wy, w0) = (FL.wx, FL.wy, FL.w0);
    scan(&p[..n], 0.5, |y, x0, x1| { let yc = y as f32 + 0.5; for bx in (x0 >> 2)..=((x1 - 1) >> 2) { let x = add(k((bx * 4) as f32), LANE); let w = add(mul(x, k(wx)), k(wy * yc + w0)); let q = at(bx, y); let z = *q.add(3); let see = v128_and(f32x4_ge(w, z), within(bx, x0, x1)); let cv = v128_and(cover(x, yc), see); blend(q, r, g, b, mul(cv, k(a))); if keep { *q.add(3) = v128_bitselect(w, z, f32x4_gt(cv, k(0.5))); } } });
}
/** The place in the world, from the eye, that a pixel of a flat thing shows. */
#[inline(always)] unsafe fn spot(x: f32, y: f32, w: f32) -> [f32; 3] { let z = 1. / fmx(w, 1e-7); let (a, b) = ((x - F.cx) / F.f * z, (F.cy - y) / F.f * z); [a * F.r[0][0] + b * F.r[1][0] + z * F.r[2][0], a * F.r[0][1] + b * F.r[1][1] + z * F.r[2][1], a * F.r[0][2] + b * F.r[1][2] + z * F.r[2][2]] }
static mut GA: [V; 520] = [f32x4(0., 0., 0., 0.); 520]; static mut GB: [V; 520] = [f32x4(0., 0., 0., 0.); 520];
struct Hole { q: [f32; 9], kind: f32, deep: f32, box_: [f32; 4], wet: V }
/** A flat thing whose light changes softly: asked for at every eighth pixel each way, and between them straight. `how` 0 covers, 1 adds. */
#[inline(never)] unsafe fn glow<E: Fn([f32; 3]) -> V>(c: &[[f32; 3]], how: i32, keep: bool, holes: &[Hole], frame: f32, thick: V, alpha: f32, lit: f32, e: E) {
    if !flat(c) { return; } let p = FL.p; let n = FL.n; let (wx, wy, w0) = (FL.wx, FL.wy, FL.w0); let (mut lo, mut hi) = (1e9f32, -1e9f32); for q in &p[..n] { lo = fmn(lo, q.x); hi = fmx(hi, q.x); } let (ga, gb) = ((lo.max(0.) as i32) >> 3, ((hi.min(F.w as f32) as i32) >> 3) + 2); if gb <= ga { return; }
    let fill = |list: &mut [V; 520], gy: i32| { let yc = (gy * 8) as f32; for i in ga..=gb.min(518) { let xc = (i * 8) as f32; list[i as usize] = e(spot(xc, yc, wx * xc + wy * yc + w0)); } }; let mut have = -9999;
    scan(&p[..n], 0.5, |y, x0, x1| {
        let gy = y >> 3; if gy != have { if have == gy - 1 { core::ptr::copy_nonoverlapping(GB.as_ptr(), GA.as_mut_ptr(), 520); } else { fill(&mut GA, gy); } fill(&mut GB, gy + 1); have = gy; }
        let yc = y as f32 + 0.5; let fy = k((yc - (gy * 8) as f32) / 8.); let mut last = -1; let (mut ca, mut cb) = (k(0.), k(0.));
        for bx in (x0 >> 2)..=((x1 - 1) >> 2) {
            let gx = bx >> 1; if gx != last { ca = lerp(GA[gx as usize], GB[gx as usize], fy); cb = lerp(GA[gx as usize + 1], GB[gx as usize + 1], fy); last = gx; }
            let x = add(k((bx * 4) as f32), LANE); let fx = mul(add(LANE, k(if bx & 1 == 1 { 4. } else { 0. })), k(0.125)); let d = sub(cb, ca);
            let (mut r, mut g, mut b, mut a) = (mad(s0(d), fx, s0(ca)), mad(s1(d), fx, s1(ca)), mad(s2(d), fx, s2(ca)), mul(mad(s3(d), fx, s3(ca)), k(alpha)));
            let w = add(mul(x, k(wx)), k(wy * yc + w0)); let q = at(bx, y); let z = *q.add(3); let see = v128_and(f32x4_ge(w, z), within(bx, x0, x1)); let cv = v128_and(cover(x, yc), see); let mut solid = f32x4_gt(cv, k(0.5));
            let px = (bx * 4) as f32; for h in holes { if px + 4. < h.box_[0] || px > h.box_[1] || yc < h.box_[2] || yc > h.box_[3] { continue; }
                let (mut open, mut fr, mut th) = (k(0.), k(0.), k(0.)); for s in 0..4 { let (ox, oy) = if s < 2 { (0.25, if s == 0 { 0.25 } else { -0.25 }) } else { (-0.25, if s == 2 { -0.25 } else { 0.25 }) }; let (sx, sy) = (add(x, k(ox)), yc + oy); let iw = f32x4_div(k(1.), add(mul(sx, k(wx)), k(wy * sy + w0)));
                    let qx = mul(add(mul(sx, k(h.q[0])), k(h.q[1] * sy + h.q[2])), iw); let qy = mul(add(mul(sx, k(h.q[3])), k(h.q[4] * sy + h.q[5])), iw); let qx = add(qx, k(h.q[6])); let qy = add(qy, k(h.q[7]));
                    // What is seen through the thickness of the wall lies as much farther on as the wall is thick against the way to it.
                    let (rx, ry) = (add(mul(add(qx, k(-h.q[6])), k(h.deep)), qx), add(mul(add(qy, k(-h.q[7])), k(h.deep)), qy));
                    let far = |a: V, b: V| if h.kind < 0. { sq(add(mul(a, a), mul(b, b))) } else { mx(f32x4_abs(a), f32x4_abs(b)) }; let (m, d) = (far(qx, qy), far(rx, ry)); let inn = f32x4_le(m, k(1.14)); let gap = f32x4_le(m, k(1.)); let clear = v128_and(gap, f32x4_le(d, k(1.)));
                    let bar = if h.kind > 1.5 { let cell = |v: V| { let t = mul(add(mul(v, k(0.5)), k(0.5)), k(h.kind)); mul(f32x4_abs(sub(sub(t, f32x4_floor(t)), k(0.5))), k(2.)) }; f32x4_gt(mx(cell(qx), cell(qy)), k(1. - h.q[8])) } else { k(0.) };
                    let qk = k(0.25); open = add(open, v128_and(v128_andnot(clear, bar), qk)); fr = add(fr, v128_and(v128_or(v128_andnot(inn, gap), v128_and(clear, bar)), qk)); th = add(th, v128_and(v128_andnot(gap, clear), qk)); }
                let so = mx(sub(k(1.), open), k(1e-4)); let wall = sub(sub(so, fr), th); let iv = f32x4_div(k(1.), so); let mixed = |c: V, t: V| mul(add(add(mul(c, wall), mul(mul(c, k(frame)), fr)), mul(t, th)), iv); let thick = if l3(thick) < 0. { h.wet } else { thick }; r = mixed(r, s0(thick)); g = mixed(g, s1(thick)); b = mixed(b, s2(thick));
                let gold = mul(open, k(lit)); let t = f32x4_div(gold, mx(add(so, gold), k(1e-4))); r = lerp(r, k(1.), t); g = lerp(g, k(0.895), t); b = lerp(b, k(0.35), t); a = mul(a, mn(k(1.), add(sub(k(1.), open), gold))); solid = v128_and(solid, f32x4_lt(open, k(0.5))); }
            a = mul(a, cv); if how == 0 { blend(q, r, g, b, a); } else { *q = mn(add(*q, mul(r, cv)), k(1.)); *q.add(1) = mn(add(*q.add(1), mul(g, cv)), k(1.)); *q.add(2) = mn(add(*q.add(2), mul(b, cv)), k(1.)); } if keep { *q.add(3) = v128_bitselect(w, z, solid); }
        }
    });
}
/** A shadow on the ground with a soft edge: how much of a wide light a box above it hides, which is one even change each way. */
#[inline(never)] unsafe fn shade(m: [f32; 3], hx: f32, hz: f32, blur: f32, col: V, a: f32) {
    let (ax, az) = (hx + blur, hz + blur); if !flat(&[[m[0] - ax, m[1], m[2] - az], [m[0] + ax, m[1], m[2] - az], [m[0] + ax, m[1], m[2] + az], [m[0] - ax, m[1], m[2] + az]]) { return; } let p = FL.p; let n = FL.n; let (wx, wy, w0) = (FL.wx, FL.wy, FL.w0); let (r, g, b) = (s0(col), s1(col), s2(col));
    // Where on the ground a pixel lies, as a sum of x and y over 1/depth.
    let row = |i: usize, o: f32, s: f32| { let (u, v, t) = (F.r[0][i] / F.f, -F.r[1][i] / F.f, F.r[2][i]); let _ = s; [u, v, t - u * F.cx - v * F.cy, o] }; let (qx, qz) = (row(0, F.cam[0] - m[0], hx), row(2, F.cam[2] - m[2], hz)); let ib = k(0.5 / blur);
    scan(&p[..n], 0., |y, x0, x1| { let yc = y as f32 + 0.5; for bx in (x0 >> 2)..=((x1 - 1) >> 2) { let x = add(k((bx * 4) as f32), LANE); let w = add(mul(x, k(wx)), k(wy * yc + w0)); let q = at(bx, y); let see = v128_and(f32x4_ge(w, *q.add(3)), within(bx, x0, x1)); let iw = f32x4_div(k(1.), w); let on = |e: [f32; 4]| f32x4_abs(add(mul(add(mul(x, k(e[0])), k(e[1] * yc + e[2])), iw), k(e[3])));
        let soft = |d: V, h: f32| { let t = sat(mul(sub(k(h + blur), d), ib)); mul(mul(t, t), sub(k(3.), add(t, t))) }; let c = mul(mul(soft(on(qx), hx), soft(on(qz), hz)), k(a)); blend(q, r, g, b, v128_and(c, see)); } });
}
#[inline(always)] unsafe fn tex(p: *const V, w: i32, h: i32, u: f32, v: f32) -> V { let (x, y) = (fmn(fmx(u * w as f32 - 0.5, 0.), w as f32 - 1.001), fmn(fmx(v * h as f32 - 0.5, 0.), h as f32 - 1.001)); let (i, j) = (x as i32, y as i32); let (fx, fy) = (k(x - i as f32), k(y - j as f32)); let q = p.add((j * w + i) as usize); lerp(lerp(*q, *q.add(1), fx), lerp(*q.add(w as usize), *q.add(w as usize + 1), fx), fy) }

// ---- lines one pixel wide ----
#[inline(always)] unsafe fn dot1(x: i32, y: i32, c: V, a: f32, w: f32) { if x < 0 || x >= F.w || y < F.y0 || y >= F.y1 { return; } let p = (at(x >> 2, y) as *mut f32).add((x & 3) as usize); if w < *p.add(12) { return; } let (r, g, b) = (*p, *p.add(4), *p.add(8)); *p = r + (l0(c) - r) * a; *p.add(4) = g + (l1(c) - g) * a; *p.add(8) = b + (l2(c) - b) * a; }
#[inline(never)] unsafe fn line(mut a: [f32; 3], mut b: [f32; 3], c: V, mut aa: f32, mut ab: f32, soft: bool) {
    if a[2] < F.znear && b[2] < F.znear { return; } if a[2] < F.znear || b[2] < F.znear { let t = (F.znear - a[2]) / (b[2] - a[2]); let m = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, F.znear]; if a[2] < F.znear { a = m; } else { b = m; } }
    let (p, q) = (scr(a), scr(b)); let (mut x0, mut y0, mut x1, mut y1, mut w0, mut w1) = (p.x, p.y, q.x, q.y, 1. / a[2], 1. / b[2]); if soft { w0 *= 1.0015; w1 *= 1.0015; }
    let steep = (y1 - y0).abs() > (x1 - x0).abs(); if if steep { y1 < y0 } else { x1 < x0 } { (x0, x1, y0, y1, w0, w1, aa, ab) = (x1, x0, y1, y0, w1, w0, ab, aa); }
    let (lo, hi) = (F.y0 as f32 - 1., F.y1 as f32 + 1.); if fmx(y0, y1) < lo || fmn(y0, y1) > hi || fmx(x0, x1) < 0. || fmn(x0, x1) > F.w as f32 { return; }
    let (u0, u1, v0, v1) = if steep { (y0, y1, x0, x1) } else { (x0, x1, y0, y1) }; let d = u1 - u0; if d < 1e-3 { return; } let (sv, sw, sa) = ((v1 - v0) / d, (w1 - w0) / d, (ab - aa) / d); let (mut s, mut e) = if steep { (fmx(u0, lo), fmn(u1, hi)) } else { (fmx(u0, 0.), fmn(u1, F.w as f32)) };
    if !steep && sv.abs() > 1e-6 { let (m, n) = ((lo - v0) / sv + u0, (hi - v0) / sv + u0); s = fmx(s, fmn(m, n)); e = fmn(e, fmx(m, n)); } else if steep && sv.abs() > 1e-6 { let (m, n) = ((-1. - v0) / sv + u0, (F.w as f32 + 1. - v0) / sv + u0); s = fmx(s, fmn(m, n)); e = fmn(e, fmx(m, n)); }
    let (i0, i1) = (iceil(s - 0.5), iceil(e - 0.5)); if i1 <= i0 { return; } let u = i0 as f32 + 0.5 - u0; let (mut v, mut w, mut al) = (v0 + sv * u, w0 + sw * u, aa + sa * u);
    for i in i0..i1 { if soft { let m = ffl(v - 0.5); let f = v - 0.5 - m; let j = m as i32; if steep { dot1(j, i, c, al * (1. - f), w); dot1(j + 1, i, c, al * f, w); } else { dot1(i, j, c, al * (1. - f), w); dot1(i, j + 1, c, al * f, w); } } else { let j = (v + 1.) as i32 - 1; if steep { dot1(j, i, c, al, w); } else { dot1(i, j, c, al, w); } } v += sv; w += sw; al += sa; }
}

// ---- round things ----
#[inline(always)] unsafe fn disc<G: FnMut(*mut V, V, f32, V)>(x: f32, y: f32, r: f32, w: f32, mut each: G) {
    if x + r < 0. || x - r > F.w as f32 { return; } let (ya, yb) = (iceil(y - r - 0.5).max(F.y0), iceil(y + r - 0.5).min(F.y1)); let ww = k(w); let ir = 1. / r;
    for j in ya..yb { let dy = (j as f32 + 0.5 - y) * ir; let half = fsq(fmx(0., 1. - dy * dy)) * r; let (x0, x1) = (iceil(x - half - 0.5).max(0), iceil(x + half - 0.5).min(F.w)); if x1 <= x0 { continue; }
        for bx in (x0 >> 2)..=((x1 - 1) >> 2) { let q = at(bx, j); let see = v128_and(f32x4_ge(ww, *q.add(3)), within(bx, x0, x1)); if !v128_any_true(see) { continue; } let dx = mul(sub(add(k((bx * 4) as f32), LANE), k(x)), k(ir)); each(q, dx, -dy, see); } }
}
#[inline(always)] unsafe fn lit3(c: V, g: V, m: f32) -> V { let t = mul(k(m), mn(k(1.), mul(g, k(F.change)))); sub(k(1.), mul(sub(k(1.), c), sub(k(1.), t))) }
static mut ORDER: [u32; 32768] = [0; 32768]; static mut HEAD: [u32; 1025] = [0; 1025]; static mut UNDER: [V; 32768] = [f32x4(0., 0., 0., 0.); 32768]; static mut SEEN: [(u32, f32, f32); 32768] = [(0, 0., 0.); 32768];
#[inline(never)] unsafe fn balls(n: usize, wh: *const V, to: *const V, al: *const V, on: *const f32, wa: *const V, faint: bool) {
    // Back to front, so that an edge lies over what stands behind it.
    let (mut lo, mut hi, mut m) = (1e9f32, 0f32, 0usize); let (top, foot) = (F.y0 as f32, F.y1 as f32);
    for i in 0..n { let t = l3(*to.add(i)); if t < 0.012 || (t < 0.6 && !faint) { continue; } let p = *wh.add(i); if l3(p) <= 0. { continue; } let v = tov([l0(p), l1(p), l2(p)]); if v[2] < F.znear { continue; } let much = t * veil(v[2]); if much < 0.012 || (much < 0.6) != faint { continue; }
        let w = F.f / v[2]; let r = fmx(l3(p) * 1.8, F.least * v[2] * 2.6) * w + 2.; let y = F.cy - v[1] * w; let x = F.cx + v[0] * w; if y + r < top || y - r > foot || x + r < 0. || x - r > F.w as f32 || m == 32768 { continue; } { let (cx, cy) = (fmn(fmx(x, 0.), F.w as f32 - 1.) as i32, fmn(fmx(y, top), foot - 1.) as i32); let q = (at(cx >> 2, cy) as *const f32).add((cx & 3) as usize); UNDER[m] = f32x4(*q, *q.add(4), *q.add(8), 0.); } SEEN[m] = (i as u32, v[2], much); m += 1; lo = fmn(lo, v[2]); hi = fmx(hi, v[2]); }
    if m == 0 { return; } if hi <= lo { hi = lo + 1.; } let s = 1023. / (hi - lo); HEAD = [0; 1025]; let slot = |z: f32| (((hi - z) * s) as i32).clamp(0, 1023) as usize; for c in &SEEN[..m] { HEAD[slot(c.1) + 1] += 1; } for i in 0..1023 { HEAD[i + 1] += HEAD[i]; } for j in 0..m { let b = slot(SEEN[j].1); ORDER[HEAD[b] as usize] = j as u32; HEAD[b] += 1; }
    for o in 0..m { let (i, _, much) = SEEN[ORDER[o] as usize]; let under = UNDER[ORDER[o] as usize]; let (ur, ug, ub, mk, much) = (s0(under), s1(under), s2(under), k(if faint { 1. } else { much }), if faint { much } else { 1. }); let i = i as usize; let (p, t) = (*wh.add(i), *to.add(i)); let v = tov([l0(p), l1(p), l2(p)]);
        let way = *wa.add(i); let gold = l3(way); let w = 1. / v[2]; let r = fmx(l3(p) * (1. + 0.75 * F.pluck * gold), F.least * v[2] * (1. + F.swell * gold * F.change)) * F.f * w * 1.015; let (x, y) = (F.cx + v[0] * F.f * w, F.cy - v[1] * F.f * w); if y + r < F.y0 as f32 || y - r > F.y1 as f32 || x + r < 0. || x - r > F.w as f32 { continue; }
        let d = turned([l0(way), l1(way), l2(way)]); let (a, one) = (*al.add(i), [*on.add(3 * i), *on.add(3 * i + 1), *on.add(3 * i + 2)]); let far = 1. - 0.42 * sm(0.82, 1.45, v[2] / F.near); let ex = k(F.eye * 2.1); let sunny = l3(a); let hue = sm(0., 0.35, gold * F.change);
        let (tr, tg, tb) = (s0(t), s1(t), s2(t)); let (ar, ag, ab) = (s0(a), s1(a), s2(a)); let (or, og, ob) = (k(one[0]), k(one[1]), k(one[2])); let (dx0, dy0, dz0) = (k(d[0]), k(d[1]), k(-d[2])); let fk = k(far); let keep = !faint; let wk = k(w);
        disc(x, y, r + 0.5, w, |q, dx, dy, see| {
            let g = (r + 0.5) / r; let (nx, ny) = (mul(dx, k(g)), dy * g); let rr = add(mul(nx, nx), k(ny * ny)); let cov = mul(v128_and(sat(add(mul(sub(k(1.), rr), k(r * 0.5)), k(0.5))), see), k(much)); let nz = sq(mx(sub(k(1.), rr), k(0.)));
            let turn = add(add(mul(nx, dx0), mul(k(ny), dy0)), mul(nz, dz0)); let wrap = sat(add(k(0.42), mul(k(0.58), turn))); let w2 = mul(wrap, wrap); let up = k(1.15 + 0.3 * ny); let side = mul(w2, k(1.35));
            let sp = mx(add(mul(mul(add(nz, nz), nx), dx0), add(mul(mul(add(nz, nz), k(ny)), dy0), mul(sub(mul(add(nz, nz), nz), k(1.)), dz0))), k(0.1)); let p2 = mul(sp, sp); let p4 = mul(p2, p2); let p8 = mul(p4, p4); let spec = mul(mul(mul(p8, p4), p2), k(0.30));
            let own = mul(add(add(k(0.44 + 0.18 * fmx(0., ny)), mul(nz, k(0.30))), k(0.)), fk); let sidef = mul(smv(0.35, 1., wrap), mul(k(2.2), ex)); let w5 = mul(mul(mul(w2, w2), wrap), k(0.16)); let sunk = mul(add(k(0.86), mul(wrap, k(0.22))), k(1.10)); let glim = mul(mx(k(gold), k(0.6 * hue)), add(k(0.62), mul(nz, k(0.38))));
            let one_of = |t: V, a: V, o: V, sun: f32, gm: f32| -> V { let light = add(mul(a, up), mul(o, side)); let c = mul(add(mul(t, light), mul(o, spec)), fk); let seen = sub(k(1.), dies(mul(c, ex))); let m22 = add(mul(t, k(0.78)), k(0.22)); let from = mul(sub(k(1.), dies(mul(mul(m22, o), sidef))), fk); let ow = sub(k(1.), mul(sub(k(1.), mn(mul(t, own), k(0.98))), sub(k(1.), from)));
                let mut out = mx(seen, ow); if sunny > 0. { let s = add(mul(add(mul(t, k(0.86)), k(0.14)), sunk), mul(k(sun), w5)); out = lerp(out, mx(seen, s), k(sunny)); } if F.change > 0. { out = lit3(mul(out, k(1. - 0.92 * hue)), glim, gm); } shown(out) };
            let (cr, cg, cb) = (one_of(tr, ar, or, F.sunny[0], 1.), one_of(tg, ag, og, F.sunny[1], 0.78), one_of(tb, ab, ob, F.sunny[2], 0.06)); blend(q, lerp(ur, cr, mk), lerp(ug, cg, mk), lerp(ub, cb, mk), cov); if keep { *q.add(3) = v128_bitselect(wk, *q.add(3), f32x4_gt(cov, k(0.3))); }
        });
    }
}
#[inline(always)] unsafe fn seen3(c: V) -> V { sub(k(1.), dies(mul(c, k(F.eye * 2.1)))) }
#[inline(never)] unsafe fn clouds(n: usize, wh: *const V, to: *const V, al: *const V, on: *const f32, wa: *const V, ha: *const f32) {
    for i in 0..n { let (p, t, a) = (*wh.add(i), *to.add(i), *al.add(i)); let (r, sh, gold) = (l3(p), l3(a), l3(*wa.add(i))); if r < 1e-4 { continue; } let reach = fmx(fmx(*ha.add(i), sh * r * 0.9), F.pluck * gold * 2.4 * r); if reach < 1e-4 { continue; } let v = tov([l0(p), l1(p), l2(p)]); if v[2] < F.znear { continue; }
        let much = fmn(1., reach / fmx(1e-4, r + reach) * 1.7) * l3(t) * veil(v[2]); if much < 0.02 { continue; } let wide = r + reach * 1.7; let w = 1. / v[2]; let (x, y, rr) = (F.cx + v[0] * F.f * w, F.cy - v[1] * F.f * w, wide * F.f * w); if y + rr < F.y0 as f32 || y - rr > F.y1 as f32 || x + rr < 0. || x - rr > F.w as f32 { continue; }
        let inn = r / wide; let light = add(a, mul(f32x4(*on.add(3 * i), *on.add(3 * i + 1), *on.add(3 * i + 2), 0.), k(0.6))); let c = seen3(mul(mul(mul(lerp(t, f32x4(0.62, 0.78, 1., 0.), k(0.30)), k(0.9)), light), k(1.2))); let c = shown(lerp(c, lerp(t, k(1.), k(0.12)), k(sh))); let strong = much * (0.17 + 0.33 * sh) * (1. - 0.75 * F.change * (1. - gold)); let hit = F.pluck * gold * F.change; let c = lerp(c, f32x4(1., 0.906, 0.506, 0.), k(sm(0., 0.25, hit)));
        let (cr, cg, cb) = (s0(c), s1(c), s2(c)); let (io, kk, hh) = (k(1. / fmx(1e-3, 1. - inn)), k(strong), k(hit * 0.75));
        disc(x, y, rr, w, |q, dx, dy, see| { let d = sq(add(mul(dx, dx), k(dy * dy))); let o = sub(k(1.), sat(mul(sub(d, k(inn)), io))); let o2 = mul(mul(o, o), sq(o)); let mut a = mul(o2, kk); if hit > 0. { a = mx(a, mul(mul(o, o), hh)); } blend(q, cr, cg, cb, v128_and(a, see)); });
    }
}
/** Small soft specks, and the bubbles that are rings with a light on them. */
#[inline(never)] unsafe fn specks(n: usize, sp: *const V, much: f32, bubbles: bool) {
    for i in 0..n { let p = *sp.add(i); if l3(p) <= 0. { continue; } let v = tov([l0(p), l1(p), l2(p)]); if v[2] < F.znear { continue; } let w = 1. / v[2]; let (x, y) = (F.cx + v[0] * F.f * w, F.cy - v[1] * F.f * w); if y + 40. < F.y0 as f32 || y - 40. > F.y1 as f32 { continue; }
        if bubbles { let r = fmx(l3(p), F.least * v[2] * 2.2 * fmn(1., l3(p) * 4.)) * F.f * w; disc(x, y, r, w, |q, dx, dy, see| { let d = sq(add(mul(dx, dx), k(dy * dy))); let rim = mul(smv(0.55, 0.92, d), sub(k(1.), smv(0.92, 1., d))); let (ex, ey) = (add(dx, k(0.36)), k(dy - 0.42)); let l = sub(k(1.), smv(0., 0.34, sq(add(mul(ex, ex), mul(ey, ey))))); let a = mn(k(1.), mul(add(add(mul(rim, k(0.62)), mul(l, k(0.75))), k(0.05)), k(much))); blend(q, lerp(k(0.767), k(1.), l), lerp(k(0.978), k(1.), l), lerp(k(0.954), k(1.), l), v128_and(a, see)); }); }
        else { let m = sm(2., 14., v[2]) * (1. - sm(60., 150., v[2])) * l3(p) * much; if m < 0.004 { continue; } let r = fmx(0.085 * l3(p), F.least * v[2] * 0.95) * F.f * w; disc(x, y, r, w, |q, dx, dy, see| { let o = mx(sub(k(1.), add(mul(dx, dx), k(dy * dy))), k(0.)); blend(q, k(0.906), k(0.969), k(0.964), v128_and(mul(mul(o, sq(o)), k(m)), see)); }); } }
}
/** The density between two files that use one another. */
#[inline(never)] unsafe fn bonds(n: usize, pa: *const V, pb: *const V, ta: *const f32, tb: *const f32, ho: *const f32) {
    for i in 0..n { let (a, b) = (*pa.add(i), *pb.add(i)); let (ra, rb) = (l3(a), l3(b)); let (strong, seen, heard) = (*ho.add(3 * i), *ho.add(3 * i + 1), (*ho.add(3 * i + 2)).abs()); if seen < 0.02 && heard < 0.02 { continue; } let small = fmn(ra, rb); if small <= 0. { continue; }
        let (va, vb) = (tov([l0(a), l1(a), l2(a)]), tov([l0(b), l1(b), l2(b)])); if va[2] < F.znear || vb[2] < F.znear { continue; } let d = [va[0] - vb[0], va[1] - vb[1], va[2] - vb[2]]; let gap = fmx(0., fsq(dot(d, d)) - ra - rb); let far = gap / (ra + rb);
        let waist = (0.10 + 0.86 * strong) / (1. + 0.10 * far * (1. - 0.6 * strong)); let wide0 = small * (0.55 + 0.75 * strong); let (wa, wb) = (1. / va[2], 1. / vb[2]); let (p, q) = (scr(va), scr(vb)); let pix = |z: f32| F.least * z;
        let level = |z: f32| seen * veil(z) / (1. + far * (0.55 - 0.49 * strong)) * sm(0.10, 0.55, wide0 * waist / pix(z) + strong * 0.4); let (ma, mb) = (level(va[2]), level(vb[2])); if ma < 0.02 && mb < 0.02 && heard < 0.02 { continue; }
        let (ha, hb) = (fmx(wide0, pix(va[2]) * strong) * F.f * wa, fmx(wide0, pix(vb[2]) * strong) * F.f * wb); let (dx, dy) = (q.x - p.x, q.y - p.y); let l = fsq(dx * dx + dy * dy); if l < 0.5 { continue; } let (ux, uy) = (dx / l, dy / l); let lo = fmx(fmx(ha, hb), 1.); if fmx(p.y, q.y) + lo < F.y0 as f32 || fmn(p.y, q.y) - lo > F.y1 as f32 || fmx(p.x, q.x) + lo < 0. || fmn(p.x, q.x) - lo > F.w as f32 { continue; }
        let tone = |t: *const f32| shown(mul(lerp(f32x4(*t.add(3 * i), *t.add(3 * i + 1), *t.add(3 * i + 2), 0.), f32x4(0.70, 0.82, 1., 0.), k(0.30)), k(1.))); let (ca, cb) = (tone(ta), tone(tb)); let (ca, cb) = (lerp(ca, f32x4(1., 0.97, 0.855, 0.), k(fst(heard))), lerp(cb, f32x4(1., 0.97, 0.855, 0.), k(fst(heard)))); let cd = sub(cb, ca);
        let (r2a, r2b) = (ra * F.f * wa, rb * F.f * wb); let (r2a, r2b) = (0.96 * r2a * r2a, 0.96 * r2b * r2b); let depth = 0.34 + 0.38 * strong; let quiet = 1. - 0.70 * F.change; let c = [P2 { x: p.x - uy * ha, y: p.y + ux * ha }, P2 { x: p.x + uy * ha, y: p.y - ux * ha }, P2 { x: q.x + uy * hb, y: q.y - ux * hb }, P2 { x: q.x - uy * hb, y: q.y + ux * hb }];
        scan(&c, 0., |y, x0, x1| { let ey = y as f32 + 0.5 - p.y; let fy = y as f32 + 0.5 - q.y; for bx in (x0 >> 2)..=((x1 - 1) >> 2) {
            let ex = sub(add(k((bx * 4) as f32), LANE), k(p.x)); let fx = sub(ex, k(dx)); let t = mul(add(mul(ex, k(ux)), k(ey * uy)), k(1. / l)); let w = mad(t, k(wb - wa), k(wa)); let o = at(bx, y); let da = add(mul(ex, ex), k(ey * ey)); let db = add(mul(fx, fx), k(fy * fy));
            let see = v128_and(v128_and(f32x4_ge(w, *o.add(3)), within(bx, x0, x1)), v128_and(f32x4_gt(da, k(r2a)), f32x4_gt(db, k(r2b)))); if !v128_any_true(see) { continue; }
            let s = f32x4_div(f32x4_abs(add(mul(ex, k(-uy)), k(ey * ux))), mad(t, k(hb - ha), k(ha))); let al = f32x4_abs(sub(add(t, t), k(1.))); let al2 = mul(al, sq(al)); let wd = mad(mul(al2, al), k(1. - waist), k(waist)); let d = mn(k(1.), f32x4_div(s, wd)); let e = sub(k(1.), mul(d, d)); let body = mul(e, sq(e)); let thin = mad(al2, k(0.90), k(0.10)); let dense = mul(body, lerp(thin, k(1.), k(strong)));
            let m = mul(mul(dense, mad(t, k(mb - ma), k(ma))), k(depth * quiet)); let m = if heard > 0.02 { mx(m, mul(sub(k(1.), mn(k(1.), mul(s, k(6.)))), k(fst(heard * 2.)))) } else { m }; let dark = sub(k(1.), mul(d, k(0.18)));
            blend(o, mul(mad(s0(cd), t, s0(ca)), dark), mul(mad(s1(cd), t, s1(ca)), dark), mul(mad(s2(cd), t, s2(ca)), dark), v128_and(m, see)); } });
    }
}

// ---- triangles with four things that change over them ----
#[inline(always)] unsafe fn tri<G: FnMut(*mut V, V, V, V, V, V, i32, f32)>(p: [P2; 3], a: [V; 3], mut each: G) {
    let (mut i, mut j, mut m) = (0, 1, 2); if p[j].y < p[i].y { (i, j) = (j, i); } if p[m].y < p[j].y { (j, m) = (m, j); if p[j].y < p[i].y { (i, j) = (j, i); } } let (t, c, b) = (p[i], p[j], p[m]); let (ya, yb) = (iceil(t.y - 0.5).max(F.y0), iceil(b.y - 0.5).min(F.y1)); if yb <= ya { return; }
    let det = (c.x - t.x) * (b.y - t.y) - (b.x - t.x) * (c.y - t.y); if det.abs() < 1e-7 { return; } let inv = k(1. / det); let (e, g) = (sub(a[j], a[i]), sub(a[m], a[i])); let gx = mul(sub(mul(e, k(b.y - t.y)), mul(g, k(c.y - t.y))), inv); let gy = mul(sub(mul(g, k(c.x - t.x)), mul(e, k(b.x - t.x))), inv);
    let (sl, s1_, s2_) = ((b.x - t.x) / (b.y - t.y), (c.x - t.x) / (c.y - t.y), (b.x - c.x) / (b.y - c.y)); let (rx0, rx1, rx2, rx3) = (mul(s0(gx), LANE), mul(s1(gx), LANE), mul(s2(gx), LANE), mul(s3(gx), LANE));
    for y in ya..yb { let yc = y as f32 + 0.5; let xl = t.x + (yc - t.y) * sl; let xs = if yc < c.y { t.x + (yc - t.y) * s1_ } else { c.x + (yc - c.y) * s2_ }; let (x0, x1) = if det < 0. { (xl, xs) } else { (xs, xl) }; let (x0, x1) = if x0 <= x1 { (x0, x1) } else { (x1, x0) }; let (x0, x1) = (iceil(x0 - 0.5).max(0), iceil(x1 - 0.5).min(F.w)); if x1 <= x0 { continue; }
        let row = add(a[i], mul(gy, k(yc - t.y))); for bx in (x0 >> 2)..=((x1 - 1) >> 2) { let b = add(row, mul(gx, k((bx * 4) as f32 - t.x))); each(at(bx, y), within(bx, x0, x1), add(s0(b), rx0), add(s1(b), rx1), add(s2(b), rx2), add(s3(b), rx3), bx, yc); } }
}
/** What a system stands on, and the ways between buildings: curved strips that face the eye. */
#[inline(never)] unsafe fn roots(n: usize, a: *const V, b: *const V, c: *const V, d: *const V, h: *const V, u: *const f32) {
    let g = |i: usize| *u.add(i); let (open, out, night, lamp, busy) = (g(0), g(1), g(2), g(3), g(4)); let lin = |i: usize| f32x4(g(i), g(i + 1), g(i + 2), 0.); let (dark, pale0, glow0) = (lin(5), lin(8), lin(11));
    for i in 0..n { let (pa, pb, pc, pd, how) = (*a.add(i), *b.add(i), *c.add(i), *d.add(i), *h.add(i)); let new = l0(how) > 1.5; let room = l0(how) - if new { 2. } else { 0. } > 0.5; let hot = fmx(0., l2(how)); let back = if l2(how) < 0. { 1. + l2(how) } else { 1. }; let end = l1(how); let long = l3(how); let outs = fmx(out, if out > 0. { hot } else { 0. }); if room && open < 0.004 || !room && outs * back < 0.004 { continue; }
        let (wa, wb) = (l3(pa), l3(pb)); if wa <= 0. && wb <= 0. { continue; } let (ga, gb) = (l3(pc), l3(pd)); let gold = if new { F.change } else { 0. }; let pale = shown(lerp(pale0, f32x4(1., 0.60, 0.02, 0.), k(gold))); let gl = lerp(glow0, f32x4(1., 0.66, 0.04, 0.), k(gold));
        let on = |t: f32| -> [f32; 3] { let q = 1. - t; let p = add(add(mul(pa, k(q * q * q)), mul(pb, k(3. * q * q * t))), add(mul(pc, k(3. * q * t * t)), mul(pd, k(t * t * t)))); tov([l0(p), l1(p), l2(p)]) };
        let (va, vd) = (on(0.), on(1.)); if va[2] < F.znear && vd[2] < F.znear { continue; }
        if va[2] > F.znear && vd[2] > F.znear { let (vb, vc) = (tov([l0(pb), l1(pb), l2(pb)]), tov([l0(pc), l1(pc), l2(pc)])); if vb[2] > F.znear && vc[2] > F.znear { let (p, q, r, s) = (scr(va), scr(vb), scr(vc), scr(vd)); let m = fmx(wa, wb) * F.f / fmn(va[2], vd[2]) * 5. + 3.; let (lo, hi) = (fmn(fmn(p.y, q.y), fmn(r.y, s.y)) - m, fmx(fmx(p.y, q.y), fmx(r.y, s.y)) + m); if hi < F.y0 as f32 || lo > F.y1 as f32 { continue; } let (lx, hx) = (fmn(fmn(p.x, q.x), fmn(r.x, s.x)) - m, fmx(fmx(p.x, q.x), fmx(r.x, s.x)) + m); if hx < 0. || lx > F.w as f32 { continue; }
            // By day, or where no file names it, a root thinner than a pixel is a line as faint as it is thin.
            let px = fmx(wa, wb) * (1. + 2.6 * fmx(ga, gb) * lamp) * F.f / va[2]; if !room && long == 0. && px < 1.1 && F.change == 0. { let much = fmx(ga, gb); let hair = fst(px); let lit = fmx(if night > 0.5 { l0(mul(sq(k(much)), sq(sq(k(much))))) } else if much > 0. { 0.58 + 0.42 * much } else { 0. }, hot * 0.9); let c = shown(lerp(dark, lerp(pale0, k(1.), k(0.34 * much * lamp)), k(lit))); let al = outs * back * (0.25 + 0.70 * hair); let n = if hi - lo + hx - lx < 24. { 2 } else if hi - lo + hx - lx < 90. { 5 } else { 10 }; let mut last = va; for s in 1..=n { let t = s as f32 / n as f32; let now = on(t); let f = |t: f32| if end < -0.5 { 1. - sm(0.35, 1., t) } else { 1. }; line(last, now, c, al * f(t - 1. / n as f32), al * f(t), true); last = now; } continue; } } } let steps = if va[2] > F.znear && vd[2] > F.znear { let (p, q) = (scr(va), scr(vd)); let l = (p.x - q.x).abs() + (p.y - q.y).abs(); if l < 14. { 3 } else if l < 50. { 6 } else { 14 } } else { 14 };
        let mut lp = [P2 { x: 0., y: 0. }; 2]; let mut la = [k(0.); 2]; let mut ok = false;
        for s in 0..=steps { let t = s as f32 / steps as f32; let (p, q0, q1) = (on(t), on(t - 0.02), on(t + 0.02)); if p[2] < F.znear { ok = false; continue; } let way = [q1[0] - q0[0], q1[1] - q0[1], q1[2] - q0[2]]; let gw = ga + (gb - ga) * t; let w = 1. / p[2]; let wd = (wa + (wb - wa) * t) * (1. + 0.6 * hot); let least = F.least * p[2] * (0.62 + 0.28 * hot); let hair = fmn(1., wd / least); let wd = if wd > 0. { fmx(wd, least) } else { 0. } * if room { 3.2 * (1. - 0.45 * t) } else { 1. + 2.6 * gw * lamp };
            let (mut nx, mut ny) = (way[0] - p[0] * way[2] * w, way[1] - p[1] * way[2] * w + 1e-6); let l = fsq(nx * nx + ny * ny); (nx, ny) = (-ny / l, nx / l); let m = scr(p); let (ox, oy) = (nx * wd * F.f * w, -ny * wd * F.f * w); let now = [P2 { x: m.x - ox, y: m.y - oy }, P2 { x: m.x + ox, y: m.y + oy }]; let na = [f32x4(w, t, -1., hair), f32x4(w, t, 1., hair)];
            if ok { let lo = fmn(fmn(now[0].y, now[1].y), fmn(lp[0].y, lp[1].y)); let hi = fmx(fmx(now[0].y, now[1].y), fmx(lp[0].y, lp[1].y)); if hi >= F.y0 as f32 && lo <= F.y1 as f32 {
                let (ga2, gb2) = (ga, gb); let each = |q: *mut V, inn: V, w: V, t: V, s: V, hair: V, _: i32, _: f32| { let see = v128_and(inn, f32x4_ge(w, *q.add(3))); if !v128_any_true(see) { return; } let s = mn(f32x4_abs(s), k(1.)); let gw = mad(t, k(gb2 - ga2), k(ga2)); let much = mx(gw, k(fmx(0.55 * hot, 0.5 * gold))); let mut see = see; if long > 0. { let x = add(mul(t, k(long / 6.)), k(0.25)); see = v128_and(see, f32x4_le(sub(x, f32x4_floor(x)), k(0.56))); } let e = sub(k(1.), s);
                    if room { let endm = sub(k(1.), smv(0.90, 1., t)); let core_ = sub(k(1.), smv(0.12, 0.36, s)); let glow = mul(e, e); let m = mul(mul(core_, much), k(0.55)); let c = |v: V| shown(lerp(v, k(1.), m)); let a = mul(mul(mul(add(mul(core_, k(0.85)), mul(glow, k(0.38 * (busy + (1. - busy) * hot)))), endm), mul(mad(t, k(0.55), k(0.45)), mad(mul(sq(much), sq(sq(much))), k(0.80), k(0.20)))), k(open * (1. - 0.6 * F.change * (1. - if new { 1. } else { 0. })))); blend(q, c(s0(gl)), c(s1(gl)), c(s2(gl)), v128_and(mn(a, k(1.)), see)); }
                    else { let inner = f32x4_div(k(1.), add(k(1.), mul(gw, k(2.6 * lamp)))); let u = sat(f32x4_div(sub(s, mul(inner, k(0.7))), mul(inner, k(0.3)))); let body = sub(k(1.), mul(mul(u, u), sub(k(3.), add(u, u)))); let halo = mul(mul(mul(e, e), much), k(lamp * (0.62 + (0.30 * busy - 0.62) * night))); let fade = if end < -0.5 { sub(k(1.), smv(0.35, 1., t)) } else { k(1.) };
                        let lit = mx(lerp(v128_and(add(k(0.58), mul(much, k(0.42))), f32x4_gt(much, k(0.))), mul(sq(much), sq(sq(much))), k(night)), k(fmx(hot, gold) * 0.9)); let pk = mul(much, k(0.34 * lamp)); let c = |p: V, dk: V, sh: V| lerp(sh, shown(lerp(dk, lerp(p, k(1.), pk), lit)), body); let a = mul(body, mad(hair, k(0.50), k(0.45))); let a = add(a, mul(sub(k(1.), a), halo)); let pl = lerp(pale0, f32x4(1., 0.60, 0.02, 0.), k(gold));
                        blend(q, c(s0(pl), s0(dark), s0(pale)), c(s1(pl), s1(dark), s1(pale)), c(s2(pl), s2(dark), s2(pale)), v128_and(mn(mul(mul(a, fade), k(outs * back)), k(1.)), see)); } };
                tri([lp[0], lp[1], now[0]], [la[0], la[1], na[0]], each); tri([lp[1], now[1], now[0]], [la[1], na[1], na[0]], each); } }
            lp = now; la = na; ok = true; }
    }
}
// ---- skins ----
static mut VX: [P2; 40000] = [P2 { x: 0., y: 0. }; 40000]; static mut VA: [V; 40000] = [f32x4(0., 0., 0., 0.); 40000]; static mut VC: [V; 40000] = [f32x4(0., 0., 0., 0.); 40000];
/** A folder's skin: clear glass, seen by its rim. `q` has its points four at a time: three coordinates and three of the normal. */
#[inline(never)] unsafe fn skin(q: *const V, nv: usize, ix: *const u16, wide: bool, nt: usize, u: *const f32) {
    let g = |i: usize| *u.add(i); let (mid, sc, rad, open, much, hot, gold) = ([g(0), g(1), g(2)], g(3), g(4), g(5), g(6), g(7), g(8)); let (all, side, way, glow) = (9, 12, 15, 18); let quick = g(21) > 0.5; let v = tov(mid); if v[2] < -rad { return; } if v[2] > rad + F.znear { let w = 1. / (v[2] - rad * 0.0); let r = rad * F.f * w * 1.25 + 2.; let p = scr(v); if p.y + r < F.y0 as f32 || p.y - r > F.y1 as f32 || p.x + r < 0. || p.x - r > F.w as f32 { return; } }
    let m = F.r; let d = [mid[0] - F.cam[0], mid[1] - F.cam[1], mid[2] - F.cam[2]]; let (ox, oy, oz) = (k(dot(m[0], d)), k(dot(m[1], d)), k(dot(m[2], d))); let sck = k(sc); let wv = turned([g(way), g(way + 1), g(way + 2)]); let nb = (nv + 3) / 4; if nv > 39990 { return; } let ex = k(F.eye * 2.1);
    let hue = [0.66f32, 0.78, 0.92];
    for b in 0..nb { let p = q.add(b * 6); let (x, y, z, nx, ny, nz) = (*p, *p.add(1), *p.add(2), *p.add(3), *p.add(4), *p.add(5)); let rot = |r: [f32; 3], x: V, y: V, z: V| add(add(mul(x, k(r[0])), mul(y, k(r[1]))), mul(z, k(r[2])));
        let (vx, vy, vz) = (mad(rot(m[0], x, y, z), sck, ox), mad(rot(m[1], x, y, z), sck, oy), mad(rot(m[2], x, y, z), sck, oz)); let (mx_, my, mz) = (rot(m[0], nx, ny, nz), rot(m[1], nx, ny, nz), rot(m[2], nx, ny, nz)); let w = f32x4_div(k(1.), vz); let il = f32x4_div(k(-1.), sq(add(add(mul(vx, vx), mul(vy, vy)), mul(vz, vz))));
        // The way to the eye, in the picture's own axes: right, up, and away from it.
        let (ex_, ey, ez) = (mul(vx, il), mul(vy, il), mul(vz, il)); let face = add(add(mul(mx_, ex_), mul(my, ey)), mul(mz, ez)); let front = f32x4_ge(face, k(0.)); let sg = v128_bitselect(k(1.), k(-1.), front); let fa = f32x4_abs(face); let e = sub(k(1.), mn(fa, k(1.))); let rim = mul(mul(e, e), sq(e)); let nw = add(add(mul(mx_, k(wv[0])), mul(my, k(wv[1]))), mul(mz, k(wv[2])));
        let wrap = sat(add(k(0.40), mul(k(0.60), mul(nw, sg)))); let vw = add(add(mul(ex_, k(wv[0])), mul(ey, k(wv[1]))), mul(ez, k(wv[2]))); let rf = mx(sub(mul(add(face, face), nw), vw), k(0.3)); let p2 = mul(rf, rf); let p4 = mul(p2, p2); let p8 = mul(p4, p4); let p16 = mul(p8, p8); let spark = v128_and(mul(mul(p16, p8), p4), front);
        let li = add(k(0.18), mul(mul(wrap, wrap), k(1.1))); let br = add(k(0.45), mul(rim, k(1.7))); let gd = if F.change > 0. { mul(mul(rim, v128_bitselect(k(1.), k(0.4), front)), k(gold * 0.55 * (1. - 0.7 * open))) } else { k(0.) };
        let col = |i: usize, gm: f32| { let c = add(add(mul(mul(k(hue[i]), br), add(k(g(all + i)), mul(k(g(side + i)), li))), mul(k(g(side + i) * 1.6), spark)), k(g(glow + i) * 0.35 + hue[i] * hot * 0.10)); let mut s = sub(k(1.), dies(mul(c, ex))); if F.change > 0. { s = lit3(s, gd, gm); } shown(s) }; let (cr, cg, cb) = (col(0, 1.), col(1, 0.78), col(2, 0.06));
        let zn = mul(vz, k(1. / F.near)); let mm = mul(mul(sub(k(1.), mul(smv(0.85, 1.5, zn), k(0.45))), k(much)), smv(0.30, 0.62, zn)); let sp = mul(mul(spark, mm), k(0.30 + (0.08 - 0.30) * open));
        let (sx, sy) = (add(k(F.cx), mul(mul(vx, w), k(F.f))), sub(k(F.cy), mul(mul(vy, w), k(F.f)))); let w = v128_bitselect(w, k(-1.), f32x4_gt(vz, k(F.znear)));
        macro_rules! lane { ($i:literal) => { VX[b * 4 + $i] = P2 { x: f32x4_extract_lane::<$i>(sx), y: f32x4_extract_lane::<$i>(sy) }; VA[b * 4 + $i] = f32x4(f32x4_extract_lane::<$i>(w), f32x4_extract_lane::<$i>(face), f32x4_extract_lane::<$i>(mm), f32x4_extract_lane::<$i>(sp)); VC[b * 4 + $i] = f32x4(f32x4_extract_lane::<$i>(cr), f32x4_extract_lane::<$i>(cg), f32x4_extract_lane::<$i>(cb), 0.); } } lane!(0); lane!(1); lane!(2); lane!(3);
    }
    let (kf0, kf1, kb0, kb1) = ((0.012 + hot * 0.05) * (1. - open) + 0.008 * open, 0.60 + (0.20 - 0.60) * open, (0.006 + hot * 0.05) * (1. - open) + 0.008 * open, 0.10 + 0.10 * open); let (kf0, kf1) = if quick { (kf0 + kb0, kf1 + kb1) } else { (kf0, kf1) }; let (lo, hi, wi) = (F.y0 as f32, F.y1 as f32, F.w as f32);
    for t in 0..nt { let (a, b, c) = if wide { let p = ix as *const u32; (*p.add(3 * t) as usize, *p.add(3 * t + 1) as usize, *p.add(3 * t + 2) as usize) } else { (*ix.add(3 * t) as usize, *ix.add(3 * t + 1) as usize, *ix.add(3 * t + 2) as usize) };
        let (pa, pb, pc) = (*VX.get_unchecked(a), *VX.get_unchecked(b), *VX.get_unchecked(c)); let (y0, y1) = (fmn(fmn(pa.y, pb.y), pc.y), fmx(fmx(pa.y, pb.y), pc.y)); if y1 < lo || y0 > hi { continue; } let (x0, x1) = (fmn(fmn(pa.x, pb.x), pc.x), fmx(fmx(pa.x, pb.x), pc.x)); if x1 < 0. || x0 > wi || iceil(y0 - 0.5) == iceil(y1 - 0.5) || iceil(x0 - 0.5) == iceil(x1 - 0.5) { continue; }
        let (va, vb, vc) = (*VA.get_unchecked(a), *VA.get_unchecked(b), *VA.get_unchecked(c)); if l0(va) < 0. || l0(vb) < 0. || l0(vc) < 0. { continue; } let turn = (pb.x - pa.x) * (pc.y - pa.y) - (pc.x - pa.x) * (pb.y - pa.y); if quick && turn >= 0. { continue; } let (k0, k1) = if turn < 0. { (k(kf0), k(kf1)) } else { (k(kb0), k(kb1)) };
        // The light changes slowly over a skin: one triangle of it has one colour where it is small, and three corners' where it is not.
        let (ca, cb, cc) = (*VC.get_unchecked(a), *VC.get_unchecked(b), *VC.get_unchecked(c)); let big = turn.abs() > 60.;
        if !big { let c = mul(add(add(ca, cb), cc), k(1. / 3.)); let (r, g_, b_) = (s0(c), s1(c), s2(c)); tri([pa, pb, pc], [va, vb, vc], |q, inn, w, f, m, sp, _, _| { let see = v128_and(inn, f32x4_ge(w, *q.add(3))); let e = mx(sub(k(1.), f32x4_abs(f)), k(0.)); let al = add(mul(mad(mul(mul(e, e), sq(e)), k1, k0), m), sp); blend(q, r, g_, b_, v128_and(al, see)); }); }
        else { let inv = 1. / turn; let (ux, uy, vx, vy) = (pb.x - pa.x, pb.y - pa.y, pc.x - pa.x, pc.y - pa.y); let (e, f) = (sub(cb, ca), sub(cc, ca)); let gx = mul(sub(mul(e, k(vy)), mul(f, k(uy))), k(inv)); let gy = mul(sub(mul(f, k(ux)), mul(e, k(vx))), k(inv)); let (rx, gx_, bx_) = (mul(s0(gx), LANE), mul(s1(gx), LANE), mul(s2(gx), LANE)); 
            tri([pa, pb, pc], [va, vb, vc], |q, inn, w, f, m, sp, bx, yc| { let see = v128_and(inn, f32x4_ge(w, *q.add(3))); let c = add(ca, add(mul(gx, k((bx * 4) as f32 - pa.x)), mul(gy, k(yc - pa.y)))); let e = mx(sub(k(1.), f32x4_abs(f)), k(0.)); let al = add(mul(mad(mul(mul(e, e), sq(e)), k1, k0), m), sp); blend(q, add(s0(c), rx), add(s1(c), gx_), add(s2(c), bx_), v128_and(al, see)); }); }
    }
}
/** The light in the air between a window and a file: as much of it as the eye looks through, up to the first thing that stands there. */
#[inline(never)] unsafe fn shaft(n: usize, pl: *const f32, pts: *const f32, np: usize, u: *const f32) {
    let g = |i: usize| *u.add(i); let (mut x0, mut x1, mut y0, mut y1) = (1e9f32, -1e9f32, 1e9f32, -1e9f32); for i in 0..np { let v = tov([*pts.add(3 * i), *pts.add(3 * i + 1), *pts.add(3 * i + 2)]); if v[2] < F.znear { x0 = 0.; x1 = F.w as f32; y0 = 0.; y1 = 1e9; break; } let p = scr(v); x0 = fmn(x0, p.x); x1 = fmx(x1, p.x); y0 = fmn(y0, p.y); y1 = fmx(y1, p.y); }
    let (ya, yb, xa, xb) = (iceil(y0 - 0.5).max(F.y0), iceil(fmn(y1, 15000.) - 0.5).min(F.y1), iceil(x0 - 0.5).max(0), iceil(x1 - 0.5).min(F.w)); if xb <= xa { return; } let mut q = [[0f32; 4]; 16]; let n = n.min(16); for i in 0..n { let o = [*pl.add(4 * i), *pl.add(4 * i + 1), *pl.add(4 * i + 2)]; let t = turned(o); q[i] = [t[0], t[1], t[2], dot(o, F.cam) + *pl.add(4 * i + 3)]; }
    let (shown_, wide) = (g(0), g(1)); let (f, t) = (tov([g(2), g(3), g(4)]), tov([g(5), g(6), g(7)])); let d = [t[0] - f[0], t[1] - f[1], t[2] - f[2]]; let id = 1. / dot(d, d); let c = [F.sunny[0] * shown_, F.sunny[1] * shown_, F.sunny[2] * shown_]; let fi = 1. / F.f;
    for y in ya..yb { let dy = (F.cy - y as f32 - 0.5) * fi; for bx in (xa >> 2)..=((xb - 1) >> 2) { let dx = mul(sub(add(k((bx * 4) as f32), LANE), k(F.cx)), k(fi)); let p = at(bx, y); let (mut a, mut b) = (k(0.), f32x4_div(k(1.), mx(*p.add(3), k(1e-6)))); let mut out = k(0.); for e in &q[..n] { let s = add(mul(dx, k(e[0])), k(e[1] * dy + e[2])); let h = f32x4_div(k(-e[3]), s); let pos = f32x4_gt(s, k(1e-5)); let neg = f32x4_lt(s, k(-1e-5)); b = v128_bitselect(mn(b, h), b, pos); a = v128_bitselect(mx(a, h), a, neg); if e[3] > 0. { out = v128_or(out, v128_not(v128_or(pos, neg))); } }
        let hit = v128_andnot(f32x4_gt(b, a), out); if !v128_any_true(hit) { continue; } let l = sq(add(add(mul(dx, dx), k(dy * dy)), k(1.))); let mid = mul(add(a, b), k(0.5)); let al = sat(mul(add(add(mul(sub(mul(mid, dx), k(f[0])), k(d[0])), mul(sub(mul(mid, k(dy)), k(f[1])), k(d[1]))), mul(sub(mid, k(f[2])), k(d[2]))), k(id))); let much = sub(k(1.), dies(mul(mul(sub(b, a), l), k(0.55 / wide)))); let m = v128_and(mul(mul(much, sub(k(0.115), mul(al, k(0.085)))), sub(k(1.), smv(0.9, 1., al))), hit);
        for i in 0..3 { let o = p.add(i); *o = mn(add(*o, shown(mul(m, k(c[i])))), k(1.)); } } }
}

/** Clears the strip and draws everything that is in the list. `v` is how the picture is taken, `c` what is in it. */
#[no_mangle] pub unsafe extern "C" fn draw(v: *const f32, c: *const f32, words: usize) {
    let g = |i: usize| *v.add(i); F.w = g(0) as i32; F.y0 = g(1) as i32; F.y1 = g(2) as i32; F.bw = (F.w + 3) >> 2; F.buf = g(3) as usize as *mut V; F.f = g(4); F.cx = g(5); F.cy = g(6); for i in 0..9 { F.r[i / 3][i % 3] = g(7 + i); } for i in 0..3 { F.cam[i] = g(16 + i); F.sunny[i] = g(27 + i); F.sun[i] = g(30 + i); F.back[i] = g(33 + i); } F.znear = g(19); F.near = g(20); F.eye = g(21); F.glare = g(22); F.through = g(23); F.change = g(24); F.least = g(25); F.swell = g(26); F.pluck = g(36); F.buf = PTR[g(3) as usize] as *mut V;
    let (r, gg, b) = (k(F.back[0]), k(F.back[1]), k(F.back[2])); let total = (F.y1 - F.y0) * F.bw; for i in 0..total as usize { let p = F.buf.add(i * 4); *p = r; *p.add(1) = gg; *p.add(2) = b; *p.add(3) = k(0.); }
    let mut i = 0; while i < words { let p = c.add(i + 2); let g = |j: usize| *p.add(j); let id = |j: usize| PTR[*p.add(j) as usize]; let kind = *c.add(i) as i32; i += *c.add(i + 1) as usize;
        match kind {
            1 => { let n = g(0) as usize; let mut w = [[0f32; 3]; 72]; for j in 0..n.min(72) { w[j] = [g(6 + 3 * j), g(7 + 3 * j), g(8 + 3 * j)]; } paint(&w[..n.min(72)], f32x4(g(1), g(2), g(3), 0.), g(4), g(5) > 0.5); }
            2 => shade([g(0), g(1), g(2)], g(3), g(4), g(5), f32x4(g(6), g(7), g(8), 0.), g(9)),
            3 => { let (x, y, z, wx, wz, much, day, wide) = (g(0), g(1), g(2), g(3), g(4), g(5), g(6) > 0.5, g(7)); let t = id(8) as *const V; let n = g(9) as i32; let cam = F.cam; let _ = wide; let (sx, sz) = (g(10), g(11)); glow(&[[x - wx, y, z - wz], [x + wx, y, z - wz], [x + wx, y, z + wz], [x - wx, y, z + wz]], if day { 0 } else { 1 }, false, &[], 0., k(0.), 1., 0., |q| { let c = mul(tex(t, n, n, (q[0] + cam[0] - x) * sx + 0.5, (q[2] + cam[2] - z) * sz + 0.5), k(much)); if day { let m = fmx(l0(c), fmx(l1(c), l2(c))); f32x4(0.5066, 0.9352, 0.9253, (1. - l0(dies(k(1.6 * m)))) * 0.85) } else { shown(sub(k(1.), dies(c))) } }); }
            4 | 5 => building(p, kind == 4),
            6 => { let (n, a) = (g(0) as usize, id(1) as *const f32); let s = g(2); let o = [g(3), g(4), g(5)]; let c = f32x4(g(6), g(7), g(8), 0.); for j in 0..n { let v = |m: usize| tov([*a.add(6 * j + 3 * m) * s + o[0], *a.add(6 * j + 3 * m + 1) * s + o[1], *a.add(6 * j + 3 * m + 2) * s + o[2]]); line(v(0), v(1), c, if g(9) > 0.99 { 1. } else { g(9) * 0.5 }, if g(9) > 0.99 { 1. } else { g(9) * 0.5 }, true); } }
            7 => balls(g(0) as usize, id(1) as _, id(2) as _, id(3) as _, id(4) as _, id(5) as _, g(6) > 0.5),
            8 => clouds(g(0) as usize, id(1) as _, id(2) as _, id(3) as _, id(4) as _, id(5) as _, id(6) as _),
            9 => { let (n, a, s, step) = (g(0) as usize, id(1) as *const f32, id(2) as *const f32, g(4) as usize); let much = g(3) * step as f32; let c = f32x4(0.832, 0.887, 0.955, 0.); for j in (0..n).step_by(step) { let (sa, sb) = (*s.add(2 * j) * much, *s.add(2 * j + 1) * much); if sa < 0.002 && sb < 0.002 { continue; } let q = a.add(6 * j); let (p0, p1) = (tov([*q, *q.add(1), *q.add(2)]), tov([*q.add(3), *q.add(4), *q.add(5)])); line(p0, p1, c, sa * veil(p0[2]), sb * veil(p1[2]), false); } }
            10 => bonds(g(0) as usize, id(1) as _, id(2) as _, id(3) as _, id(4) as _, id(5) as _),
            11 => roots(g(0) as usize, id(1) as _, id(2) as _, id(3) as _, id(4) as _, id(5) as _, p.add(6)),
            12 => skin(id(0) as _, g(1) as usize, id(2) as _, g(3) > 0.5, g(4) as usize, p.add(5)),
            13 => shaft(g(0) as usize, id(1) as _, id(2) as _, g(3) as usize, p.add(4)),
            14 => specks(g(0) as usize, id(1) as _, g(2), false), 15 => specks(g(0) as usize, id(1) as _, g(2), true),
            16 => { let t = id(0) as *const V; let (tw, th) = (g(1) as i32, g(2) as i32); let (a, much) = ([[g(4), g(5), g(6)], [g(7), g(8), g(9)], [g(10), g(11), g(12)], [g(13), g(14), g(15)]], g(3)); if !flat(&a) { continue; } let (p2, n) = (FL.p, FL.n); let (wx, wy, w0) = (FL.wx, FL.wy, FL.w0); let (ex, ey) = ([a[1][0] - a[0][0], a[1][1] - a[0][1], a[1][2] - a[0][2]], [a[3][0] - a[0][0], a[3][1] - a[0][1], a[3][2] - a[0][2]]); let (ix, iy) = (1. / dot(ex, ex), 1. / dot(ey, ey)); let o = [F.cam[0] - a[0][0], F.cam[1] - a[0][1], F.cam[2] - a[0][2]];
                scan(&p2[..n], 0., |y, x0, x1| for x in x0..x1 { let (xc, yc) = (x as f32 + 0.5, y as f32 + 0.5); let w = wx * xc + wy * yc + w0; let q = spot(xc, yc, w); let q = [q[0] + o[0], q[1] + o[1], q[2] + o[2]]; let c = tex(t, tw, th, dot(q, ex) * ix, dot(q, ey) * iy); let al = l3(c); if al > 0.004 { dot1(x, y, f32x4_div(c, k(al)), al * much, w); } }); }
            _ => {}
        }
    }
}
/** A building's walls: from outside in its own colour, from inside in the light that falls on them; and its windows. */
#[inline(never)] unsafe fn building(p: *const f32, inside: bool) {
    let g = |j: usize| *p.add(j); let (mid, half, s) = ([g(0), g(1), g(2)], [g(3), g(4), g(5)], g(6)); let round = g(7) > 0.5; let nh = g(8) as usize; let ho = PTR[g(9) as usize] as *const f32; let thick = g(10); let col = [g(11), g(12), g(13)]; let (alpha, lit, keep) = (g(14), g(15), g(16) > 0.5); let light = PTR[g(17) as usize] as *const V;
    let cam = F.cam; let eye = [cam[0] - mid[0], cam[1] - mid[1], cam[2] - mid[2]]; let out3 = |c: V| -> V { let t = sub(k(1.), mn(c, k(0.999))); let l = |x: f32| { let mut r = x; if F.glare > 1.001 { r = pw(x, F.glare); } r }; shown(sub(k(1.), f32x4(l(l0(t)), l(l1(t)), l(l2(t)), 0.))) };
    let faces = if round { 34 } else { 6 };
    for f in 0..faces {
        let (n, cn): ([f32; 3], usize); let mut c = [[0f32; 3]; 32]; let h = [half[0] * s, half[1] * s, half[2] * s];
        if f < 2 { let y = if f == 0 { 1. } else { -1. }; n = [0., y, 0.]; if round { cn = 32; for i in 0..32 { let (a, b) = CIRCLE(i); c[i] = [a * h[0], y * h[1], b * h[2]]; } } else { cn = 4; c[0] = [-h[0], y * h[1], -h[2]]; c[1] = [h[0], y * h[1], -h[2]]; c[2] = [h[0], y * h[1], h[2]]; c[3] = [-h[0], y * h[1], h[2]]; } }
        else if round { let (a, b) = CIRCLE(f - 2); let (d, e) = CIRCLE((f - 1) % 32); cn = 4; let (mx_, mz) = ((a + d) / 2., (b + e) / 2.); let l = fsq(mx_ * mx_ + mz * mz); n = [mx_ / l, 0., mz / l]; c[0] = [a * h[0], -h[1], b * h[2]]; c[1] = [d * h[0], -h[1], e * h[2]]; c[2] = [d * h[0], h[1], e * h[2]]; c[3] = [a * h[0], h[1], b * h[2]]; }
        else { cn = 4; let (x, sg) = (f < 4, if f % 2 == 0 { 1. } else { -1. }); if x { n = [sg, 0., 0.]; c[0] = [sg * h[0], -h[1], -h[2]]; c[1] = [sg * h[0], -h[1], h[2]]; c[2] = [sg * h[0], h[1], h[2]]; c[3] = [sg * h[0], h[1], -h[2]]; } else { n = [0., 0., sg]; c[0] = [-h[0], -h[1], sg * h[2]]; c[1] = [h[0], -h[1], sg * h[2]]; c[2] = [h[0], h[1], sg * h[2]]; c[3] = [-h[0], h[1], sg * h[2]]; } }
        let away = dot(n, eye) - dot(n, c[0]); if (away < 0.) != inside { continue; } for q in &mut c[..cn] { for i in 0..3 { q[i] += mid[i]; } } if !flat(&c[..cn]) { continue; }
        // The windows that are in this wall, each by where a pixel lies in it.
        let mut hs: [Hole; 12] = [const { Hole { q: [0.; 9], kind: 0., deep: 0., box_: [0.; 4], wet: f32x4(1., 1., 1., 1.) } }; 12]; let mut m = 0; if f >= 2 { for i in 0..nh.min(12) { let (at_, o) = (ho.add(8 * i), ho.add(8 * i + 4)); let on = [*o, 0., *o.add(2)]; if dot(on, n) < if round { 0.72 } else { 0.9 } { continue; } let (wd, hg, kind) = (*at_.add(3) * s, *o.add(3) * s, *o.add(1)); let c0 = [*at_ * s + mid[0], *at_.add(1) * s + mid[1], *at_.add(2) * s + mid[2]]; let a = [-on[2], 0., on[0]];
            let (av, uv) = (turned(a), F.r.map(|r| r[1])); let lin = |d: [f32; 3], w: f32| [d[0] / F.f / w, -d[1] / F.f / w, (d[2] - d[0] * F.cx / F.f + d[1] * F.cy / F.f) / w]; let (q0, q1) = (lin(av, wd), lin(uv, hg)); let e = [cam[0] - c0[0], cam[1] - c0[1], cam[2] - c0[2]]; let hole = &mut hs[m]; hole.q = [q0[0], q0[1], q0[2], q1[0], q1[1], q1[2], dot(e, a) / wd, e[1] / hg, 0.]; hole.kind = kind; if inside { let wet = lerp(k(1.), dies(mul(k(fsq(dot(e, e))), f32x4(0.0085, 0.0022, 0.0019, 0.))), k(0.85)); hole.wet = shown(seen3(mul(mul(f32x4(col[0], col[1], col[2], 0.), k(0.42 * F.through)), wet))); } hole.deep = thick * s / fmx(away.abs(), 1e-3);
            let (mut x0, mut x1, mut y0, mut y1) = (1e9f32, -1e9f32, 1e9f32, -1e9f32); let mut near = false; for j in 0..4 { let (sx, sy) = (if j & 1 == 0 { -1.16 } else { 1.16 } * wd, if j & 2 == 0 { -1.16 } else { 1.16 } * hg); let v = tov([c0[0] + a[0] * sx, c0[1] + sy, c0[2] + a[2] * sx]); if v[2] < F.znear { near = true; continue; } let p = scr(v); x0 = fmn(x0, p.x); x1 = fmx(x1, p.x); y0 = fmn(y0, p.y); y1 = fmx(y1, p.y); } if near { x0 = 0.; x1 = F.w as f32; y0 = -1e9; y1 = 1e9; } hole.box_ = [x0 - 1., x1 + 1., y0 - 1., y1 + 1.]; let px = 2. * 1.16 / fmx(1., fmn(x1 - x0, y1 - y0)); hole.q[8] = fmn(0.4, fmx(0.10, px * kind * 0.8)); m += 1; } }
        if inside {
            let (hx, hy, hz) = (half[0] * s, half[1] * s, half[2] * s); let th = F.through; let thk = k(-1.); let tile = if f == 0 { 5. } else if f == 1 { 4. } else { f as f32 - 2. };
            glow(&c[..cn], 0, keep, &hs[..m], 0.92, thk, 1., 0., |q| { let l = fsq(dot(q, q)); let p = [(q[0] + cam[0] - mid[0]) / hx, (q[1] + cam[1] - mid[1]) / hy, (q[2] + cam[2] - mid[2]) / hz]; let (t, u, v) = if f < 2 { (tile, p[0], p[2]) } else if round { let a = (turn_of(p[2], p[0]) + 0.5) * 4.; let t = fmn(3., ffl(a)); (t, (a - t) * 2. - 1., p[1]) } else if f < 4 { (tile, p[2], p[1]) } else { (tile, p[0], p[1]) };
                let (u, v) = (fmn(fmx(u * 0.5 + 0.5, 0.0125), 0.9875), fmn(fmx(v * 0.5 + 0.5, 0.0125), 0.9875)); let c = mul(tex(light, 240, 40, (t + u) / 6., v), f32x4(0.50, 0.53, 0.58, 0.)); let wet = lerp(k(1.), dies(mul(k(l), f32x4(0.0085, 0.0022, 0.0019, 0.))), k(0.85)); f32x4_replace_lane::<3>(shown(seen3(mul(mul(c, wet), k(th)))), 1.) });
        } else { let b = 0.60 + 0.46 * fmx(0., dot(n, F.sun)); let base = f32x4(col[0], col[1], col[2], 0.); let c0 = f32x4_replace_lane::<3>(out3(mul(base, k(b))), 1.); let th = out3(mul(base, k(0.82))); let dark = f32x4_div(out3(mul(base, k(b * 0.5))), mx(c0, k(1e-3))); glow(&c[..cn], 0, keep, &hs[..m], l1(dark), th, alpha, lit, |_| c0); }
    }
}
#[allow(non_snake_case)] fn CIRCLE(i: usize) -> (f32, f32) { let mut a = 1f32; let mut b = 0f32; for _ in 0..(i % 32) { (a, b) = (a * 0.98078528 - b * 0.19509032, a * 0.19509032 + b * 0.98078528); } (a, b) }
/** x to the y, for x from 0 to 1 and y a little over 1. */
fn pw(x: f32, y: f32) -> f32 { let mut r = x; let (mut f, mut s) = (y - 1., x); for _ in 0..12 { s = fsq(s); f *= 2.; if f >= 1. { r *= s; f -= 1.; } } r }
/** The angle of a place, from -1/2 to 1/2 of a whole turn. */
fn turn_of(y: f32, x: f32) -> f32 { let (a, b) = (x.abs(), y.abs()); let m = fmn(a, b) / fmx(fmx(a, b), 1e-9); let s = m * m; let mut r = ((-0.0464964749 * s + 0.15931422) * s - 0.327622764) * s * m + m; if b > a { r = 1.57079637 - r; } if x < 0. { r = 3.14159274 - r; } if y < 0. { r = -r; } r / 6.2831853 }

/** Adds the strip that was just drawn to those before it, and writes out what they are together: `n` of them by now. */
#[no_mangle] pub unsafe extern "C" fn finish(acc: usize, out: *mut V, n: i32) {
    let total = ((F.y1 - F.y0) * F.bw) as usize; let acc = PTR[acc] as *mut V; let s = k(255. / n as f32); let mut o = out as *mut i32; let tail = (F.w & 3) as usize;
    for i in 0..total { let p = F.buf.add(i * 4); let (mut r, mut g, mut b) = (*p, *p.add(1), *p.add(2)); if !(acc as usize == 0) { let q = acc.add(i * 3); if n > 1 { r = add(r, *q); g = add(g, *q.add(1)); b = add(b, *q.add(2)); } *q = r; *q.add(1) = g; *q.add(2) = b; }
        // A shade that lies between two is made of both, in a pattern too fine to see: no bands in the dark.
        let y = (i as i32) / F.bw; let t = [f32x4(0.03, 0.53, 0.16, 0.66), f32x4(0.78, 0.28, 0.91, 0.41), f32x4(0.22, 0.72, 0.09, 0.59), f32x4(0.97, 0.47, 0.84, 0.34)][(y & 3) as usize]; let t = sub(t, k(0.5)); let c = |v: V| v128_and(add(mx(mn(add(mul(v, s), t), k(255.)), k(0.)), k(8388608.)), i32x4_splat(255)); let px = v128_or(v128_or(c(r), i32x4_shl(c(g), 8)), v128_or(i32x4_shl(c(b), 16), i32x4_splat(-16777216i32)));
        if tail == 0 { *(o as *mut V) = px; o = o.add(4); } else { let m = if (i as i32 + 1) % F.bw == 0 { tail } else { 4 }; v128_store(o as *mut V, px); o = o.add(m); } }
}

static mut COL: [(i32, i32, i32, i32); 4096] = [(0, 0, 0, 0); 4096]; static mut WGT: [V; 4096] = [f32x4(0., 0., 0., 0.); 4096]; static mut ROW: [V; 4100] = [f32x4(0., 0., 0., 0.); 4100]; static mut WIDE: (i32, i32) = (0, 0);
#[inline(always)] fn four(t: f32) -> V { f32x4(t * (-0.5 + t * (1. - 0.5 * t)), 1. + t * t * (-2.5 + 1.5 * t), t * (0.5 + t * (2. - 1.5 * t)), t * t * (-0.5 + 0.5 * t)) }
/** Writes the strip out larger: the curve through four pixels each way, and never lighter or darker than the two it lies between. */
#[no_mangle] pub unsafe extern "C" fn enlarge(out: *mut i32, w1: i32, h: i32, h1: i32, from: i32, to: i32) {
    if WIDE != (F.w, w1) { WIDE = (F.w, w1); for x in 0..w1.min(4096) { let s = (x as f32 + 0.5) * F.w as f32 / w1 as f32 - 0.5; let f = ffl(s); let i = f as i32; let c = |j: i32| j.clamp(0, F.w - 1); COL[x as usize] = (c(i - 1), c(i), c(i + 1), c(i + 2)); WGT[x as usize] = four(s - f); } }
    // Each small row is made wide once, two pixels to a register; a row of the window is then a sum of four of those.
    TAG = [i32::MIN; 4]; let half = ((w1 + 1) / 2) as usize; let mut o = out as *mut u8;
    for y in from..to { let s = (y as f32 + 0.5) * h as f32 / h1 as f32 - 0.5; let f = ffl(s); let j = f as i32; let g = four(s - f); let r = [widen(j - 1, w1), widen(j, w1), widen(j + 1, w1), widen(j + 2, w1)];
        let q = |x: f32| i16x8_splat((x * 32767.) as i16); let (ga, gb, gc, gd) = (q(l0(g)), q(l1(g)), q(l2(g)), q(l3(g))); let one = |i: usize| { let (a, b, c, d) = (*r[0].add(i), *r[1].add(i), *r[2].add(i), *r[3].add(i)); let t = i16x8_add(i16x8_add(i16x8_q15mulr_sat(b, gb), i16x8_q15mulr_sat(c, gc)), i16x8_add(i16x8_q15mulr_sat(a, ga), i16x8_q15mulr_sat(d, gd))); i16x8_shr(i16x8_add(i16x8_min(i16x8_max(t, i16x8_min(b, c)), i16x8_max(b, c)), i16x8_splat(32)), 6) };
        let mut i = 0; while i + 1 < half { v128_store(o.add(i * 8) as *mut V, v128_or(u8x16_narrow_i16x8(one(i), one(i + 1)), i32x4_splat(-16777216i32))); i += 2; } if i < half { let v = v128_or(u8x16_narrow_i16x8(one(i), k(0.)), i32x4_splat(-16777216i32)); *(o.add(i * 8) as *mut i32) = i32x4_extract_lane::<0>(v); if w1 & 1 == 0 { *(o.add(i * 8 + 4) as *mut i32) = i32x4_extract_lane::<1>(v); } } o = o.add(w1 as usize * 4);
    }
}
static mut TAG: [i32; 4] = [0; 4]; static mut BIG: [[V; 2050]; 4] = [[f32x4(0., 0., 0., 0.); 2050]; 4];
#[inline(never)] unsafe fn widen(j: i32, w1: i32) -> *const V {
    let j = j.clamp(F.y0, F.y1 - 1); let slot = (j & 3) as usize; let out = BIG[slot].as_mut_ptr(); if TAG[slot] == j { return out; } TAG[slot] = j; let from = at(0, j) as *const V; let p = ROW.as_mut_ptr();
    for bx in 0..F.bw as usize { let (r, g, b) = (*from.add(bx * 4), *from.add(bx * 4 + 1), *from.add(bx * 4 + 2)); let (lo, hi) = (i32x4_shuffle::<0, 4, 1, 5>(r, g), i32x4_shuffle::<2, 6, 3, 7>(r, g)); let q = p.add(bx * 4); *q = i32x4_shuffle::<0, 1, 4, 4>(lo, b); *q.add(1) = i32x4_shuffle::<2, 3, 5, 5>(lo, b); *q.add(2) = i32x4_shuffle::<0, 1, 6, 6>(hi, b); *q.add(3) = i32x4_shuffle::<2, 3, 7, 7>(hi, b); }
    let p = p as *const V; let (magic, full) = (k(8388608.), k(16320.)); let px = |x: usize| -> V { let c = COL.get_unchecked(x); let g = *WGT.get_unchecked(x); let (m, n) = (*p.add(c.1 as usize), *p.add(c.2 as usize)); let t = add(add(mul(*p.add(c.0 as usize), s0(g)), mul(m, s1(g))), add(mul(n, s2(g)), mul(*p.add(c.3 as usize), s3(g)))); add(mn(mul(mn(mx(t, mn(m, n)), mx(m, n)), full), full), magic) };
    for i in 0..(w1 as usize + 1) / 2 { let (a, b) = (px(2 * i), px((2 * i + 1).min(w1 as usize - 1))); *out.add(i) = i16x8_shuffle::<0, 2, 4, 6, 8, 10, 12, 14>(a, b); } out
}
