/**
 * @file shaders.ts
 * @description How things in the trial take the light that light.ts has worked out for them: the buildings outside, the walls
 * inside, the skins, the files and the shafts. Everything indoors is shown through one eye that gets used to the dark.
 */
import { AdditiveBlending, BackSide, Color, DoubleSide, FrontSide, ShaderMaterial, Vector3, Vector4, type Side } from "three";

/** What every material reads: how wide the eye stands open, how far off the place looked at is, how much of the room still comes through the skins one has gone into, and how far what changed has been made to shine. */
export const eyeOpen = { value: 1 }, glare = { value: 1 }, near = { value: 1 }, sunColour = { value: new Vector3(1, 0.9, 0.7) }, sunFrom = { value: new Vector3(-0.5, 0.8, 0.3) }, through = { value: 1 }, change = { value: 0 };
const FADE = "float veil(float depth, float near){ return smoothstep(near * .30, near * .62, depth); }", EYE = "uniform float uEye; vec3 seen(vec3 c){ return 1. - exp(-uEye * 2.1 * c); }", OUT = "#include <colorspace_fragment>\n",
  // What changed gives light of its own, in the one colour that change has on every map. It adds to what the eye sees already, and never more than there is room for.
  GOLD = "uniform float uChange; vec3 lit(vec3 c, float gold){ return 1. - (1. - c) * (1. - vec3(1., .78, .06) * min(1., gold * uChange)); }";
/**
 * Whether a place on a wall is in one of its windows, and where in it. A wall is as thick as walls are: seen from the side,
 * the far edge of the hole comes before what is behind it, so that a window shows much from in front and little from beside.
 * The answer: 0 the wall, 1 the frame, 2 the thickness of the wall, 3 a bar between two panes, 4 open.
 */
const HOLES = `uniform vec4 uAt[12]; uniform vec4 uOut[12]; uniform int uHoles; uniform float uThick;
  float holeAt(vec2 q, float kind){ return kind < 0. ? length(q) : max(abs(q.x), abs(q.y)); }
  int hole(vec3 p, vec3 n, vec3 look){ int best = 0; vec2 side = normalize(n.xz + vec2(1e-5)); if (abs(n.y) > .5) return 0;
    for (int i = 0; i < 12; i++) { if (i >= uHoles) break; vec3 o = vec3(uOut[i].x, 0., uOut[i].z); if (dot(side, o.xz) < .72) continue; float kind = uOut[i].y; vec3 d = p - uAt[i].xyz, a = vec3(-o.z, 0., o.x); vec2 q = vec2(dot(d, a) / uAt[i].w, d.y / uOut[i].w); float at = holeAt(q, kind);
      if (at > 1.14) continue; if (at > 1.) { best = max(best, 1); continue; }
      vec3 deep = d + look * uThick / max(.12, abs(dot(look, o))); vec2 r = vec2(dot(deep, a) / uAt[i].w, deep.y / uOut[i].w); if (holeAt(r, kind) > 1.) { best = max(best, 2); continue; }
      if (kind > 1.5) { vec2 cell = abs(fract((q * .5 + .5) * kind) - .5) * 2.; vec2 w = max(vec2(.10), fwidth(q) * kind * .8); if (max(cell.x, cell.y) > 1. - min(.4, max(w.x, w.y)) ) { best = max(best, 3); continue; } }
      return 4; } return best; }
  // How much of one pixel is each of them, at four places in it.
  void holesAt(vec3 p, vec3 n, vec3 look, out float open, out float frame, out float thick){ open = frame = thick = 0.; vec3 a = dFdx(p) * .25, b = dFdy(p) * .25; for (int i = 0; i < 4; i++) { int h = hole(p + (i < 2 ? a : -a) + (i == 0 || i == 3 ? b : -b), n, look); if (h == 4) open += .25; else if (h == 2) thick += .25; else if (h == 1 || h == 3) frame += .25; } }`;
export interface Holes { uAt: { value: Vector4[] }; uOut: { value: Vector4[] }; uHoles: { value: number }; uThick: { value: number } }

/** Things on the board, in their own colours, brighter to an eye that has got used to a dark room. */
export const outside = (colour: string, options: { lit?: boolean; alpha?: number; holes?: Holes; side?: Side } = {}): ShaderMaterial => new ShaderMaterial({
  transparent: (options.alpha ?? 1) < 1 || Boolean(options.holes), side: options.side ?? FrontSide, depthWrite: (options.alpha ?? 1) === 1,
  uniforms: { uColour: { value: new Color(colour) }, uAlpha: { value: options.alpha ?? 1 }, uGlare: glare, uSun: sunFrom, uChange: change, uLit: { value: 0 }, ...(options.holes ?? {}) },
  vertexShader: "varying vec3 vAt; varying vec3 vN; varying vec3 vLook; void main(){ vAt = position; vN = normal; vLook = (modelMatrix * vec4(position, 1.)).xyz - cameraPosition; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
  fragmentShader: `uniform vec3 uColour, uSun; uniform float uAlpha, uGlare, uChange, uLit; varying vec3 vAt; varying vec3 vN; varying vec3 vLook; ${options.holes ? HOLES : ""}
    void main(){ vec3 c = uColour; ${options.lit ? "c *= .60 + .46 * max(0., dot(normalize(vN), uSun));" : ""} ${options.holes ? "float gap, frame, thick; holesAt(vAt, vN, normalize(vLook), gap, frame, thick); float light = gap * uLit * uChange, solid = 1. - gap; if (solid + light < .01) discard; solid = max(solid, 1e-4); c = (c * (solid - frame - thick) + c * .50 * frame + uColour * .82 * thick) / solid;" : ""} c = 1. - pow(1. - min(c, vec3(.999)), vec3(uGlare)); ${options.holes ? "c = mix(c, vec3(1., .78, .10), max(light / (solid + light), .5 * thick * uLit * uChange));" : ""} gl_FragColor = vec4(c, uAlpha${options.holes ? " * min(1., solid + light)" : ""});\n${OUT} }` });

/** The inside of a building's walls, with the light that falls on them, and its windows. */
export const walls = (light: unknown, half: Vector3, round: boolean, holes: Holes): ShaderMaterial => new ShaderMaterial({
  side: BackSide, transparent: true, uniforms: { uThrough: through, uLight: { value: light }, uHalf: { value: half }, uEye: eyeOpen, uDaylight: { value: new Vector3(1, 1, 1) }, uChange: change, uGold: { value: new Vector4() }, ...holes },
  vertexShader: "varying vec3 vAt; varying vec3 vN; varying vec3 vLook; void main(){ vAt = position; vN = normal; vLook = (modelMatrix * vec4(position, 1.)).xyz - cameraPosition; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
  fragmentShader: `uniform sampler2D uLight; uniform float uThrough; uniform vec3 uHalf, uDaylight; uniform vec4 uGold; varying vec3 vAt; varying vec3 vN; varying vec3 vLook; ${EYE} ${GOLD} ${HOLES}
    void main(){ float gap, frame, thick; holesAt(vAt, vN, normalize(vLook), gap, frame, thick); if (gap > .99) discard; vec3 p = vAt / uHalf; float tile; vec2 at;
      if (abs(vN.y) > .5) { tile = vN.y > 0. ? 5. : 4.; at = p.xz; }
      else ${round ? "{ float a = (atan(vAt.z, vAt.x) / 6.2831853 + .5) * 4.; tile = min(3., floor(a)); at = vec2(fract(a) * 2. - 1., p.y); }" : "if (abs(vN.x) > .5) { tile = vN.x > 0. ? 0. : 1.; at = vec2(p.z, p.y); } else { tile = vN.z > 0. ? 2. : 3.; at = vec2(p.x, p.y); }"}
      at = clamp(at * .5 + .5, .5 / 40., 1. - .5 / 40.); vec3 c = texture2D(uLight, vec2((tile + at.x) / 6., at.y)).rgb * vec3(.50, .53, .58); c = (c * (1. - gap - frame - thick) + (c * .8 + uDaylight * .02) * frame + uDaylight * .42 * thick) / (1. - gap);
      vec3 d = (uGold.xyz - vAt) / min(uHalf.x, min(uHalf.y, uHalf.z)); float gold = uGold.w * max(0., dot(normalize(d), -vN)) / (.55 + dot(d, d)) * (1. - gap - .5 * frame) / (1. - gap);
      gl_FragColor = vec4(lit(seen(c * uThrough), gold * uThrough * uThrough), 1. - gap);\n${OUT} }` });

/** The files: each two triangles that face the eye, shaded as a ball in the light that reaches it. Those that have nearly gone are drawn apart, since what cannot be seen must not hide what stands behind it. */
export const balls = (faint: boolean): ShaderMaterial => new ShaderMaterial({ transparent: true, depthWrite: !faint, uniforms: { uFaint: { value: faint ? 1 : 0 }, uNear: near, uEye: eyeOpen, uSunny: sunColour, uChange: change },
  vertexShader: `uniform float uFaint, uNear; ${FADE} attribute vec4 where; attribute vec4 tone; attribute vec4 all; attribute vec3 one; attribute vec4 way; varying float vGold; varying vec2 vAt; varying vec4 vTone; varying vec4 vAll; varying vec3 vOne; varying vec3 vWay; varying float vDeep;
    void main(){ vAt = position.xy; vTone = tone; vAll = all; vOne = one; vWay = mat3(viewMatrix) * way.xyz; vGold = way.w; vec4 mid = modelViewMatrix * vec4(where.xyz, 1.); vDeep = -mid.z; mid.xy += position.xy * where.w * 1.03; gl_Position = projectionMatrix * mid; float shown = tone.a * veil(vDeep, uNear); if (shown < .012 || (shown < .6) != (uFaint > .5)) gl_Position = vec4(2., 2., 2., 1.); }`,
  fragmentShader: `uniform float uNear; uniform vec3 uSunny; varying float vGold; varying vec2 vAt; varying vec4 vTone; varying vec4 vAll; varying vec3 vOne; varying vec3 vWay; varying float vDeep; ${FADE} ${EYE} ${GOLD}
    void main(){ float rr = dot(vAt, vAt); if (rr > 1.) discard; vec3 n = vec3(vAt, sqrt(1. - rr)); float edge = smoothstep(1., 1. - max(.02, fwidth(rr) * 1.6), rr), turn = dot(n, vWay), wrap = clamp(.42 + .58 * turn, 0., 1.);
      vec3 light = vAll.rgb * (.75 + .25 * n.y) + vOne * wrap * wrap * 1.35, c = vTone.rgb * light + vOne * pow(max(0., dot(reflect(vec3(0., 0., -1.), n), vWay)), 14.) * .30;
      vec3 sunlit = (vTone.rgb * uSunny * 1.38 + uSunny * .03) * (.38 + .74 * wrap) + uSunny * pow(wrap, 7.) * .07;
      float a = vTone.a * edge * veil(vDeep, uNear); if (a < .01) discard; gl_FragColor = vec4(lit(mix(seen(c), max(seen(c), sunlit), vAll.w) * (1. - .85 * vGold * uChange), vGold * (.62 + .38 * n.z)), a);\n${OUT} }` });

/** How many pores a skin can have: one for each neighbour and direction, the largest first. */
export const PORES = 12;
/** The angles at which a skin's outline is kept while it warps. */
export const RIM = 64;
/** A folder's skin: lit from the side the light comes from, let through from behind, glowing where something in it has a way out. */
export const skin = (): ShaderMaterial => new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide,
  uniforms: { uNear: near, uEye: eyeOpen, uOpen: { value: 0 }, uShown: { value: 1 }, uHot: { value: 0 }, uAll: { value: new Vector3() }, uSide: { value: new Vector3() }, uWay: { value: new Vector3(0, 1, 0) }, uGlow: { value: new Vector3() }, uChange: change, uGold: { value: 0 },
    uFlat: { value: 0 }, uDeep: { value: 1 }, uFrom: { value: new Vector4() }, uTo: { value: new Vector4() }, uRim: { value: new Float32Array(RIM).fill(1) }, uPore: { value: Array.from({ length: PORES }, () => new Vector4()) }, uKind: { value: new Float32Array(PORES) }, uPores: { value: 0 } },
  // On its way to its outline on the 2D map a skin goes flat toward the eye. Each point keeps its bearing from the middle and
  // its share of the way out to the skin's own silhouette, so that the silhouette, dents and all, becomes the outline.
  vertexShader: `uniform float uFlat, uDeep, uRim[${RIM}]; uniform vec4 uFrom, uTo; varying vec3 vN; varying vec3 vV; varying vec3 vFrom; varying float vDeep;
    void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalMatrix * normal; vFrom = position;
      if (uFlat > 0.) { float z = max(1e-4, -mv.z); vec2 q = mv.xy / z * uDeep - uFrom.xy; float r = length(q), a = (atan(q.y, q.x) / 6.2831853 + .5) * ${RIM}., f = floor(a); int i = int(f) % ${RIM}; float rim = mix(uRim[i], uRim[(i + 1) % ${RIM}], a - f);
        vec2 d = r > 1e-6 ? q / r : vec2(1., 0.); float share = min(1., r / max(1e-6, rim)), out1 = min(uTo.z / max(1e-4, abs(d.x)), uTo.w / max(1e-4, abs(d.y)));
        vec2 to = mix(uFrom.xy + q, uTo.xy + d * share * out1, uFlat); float deep = mix(z, uDeep, uFlat); mv.xyz = vec3(to * deep / uDeep, -deep); vN = normalize(mix(normalize(vN), vec3(0., 0., 1.), uFlat * .55)); }
      vV = -mv.xyz; vDeep = -mv.z; gl_Position = projectionMatrix * mv; }`,
  // A pore is a hole in the skin toward a neighbour that something in the folder is tied to: square where the neighbour comes in,
  // round where one goes out to it, with a lit lip. Through it one sees what is behind, as through a window of a building.
  fragmentShader: `uniform float uNear, uOpen, uShown, uHot, uFlat, uGold; uniform vec3 uAll, uSide, uWay, uGlow; uniform vec4 uPore[${PORES}]; uniform float uKind[${PORES}]; uniform int uPores; varying vec3 vN; varying vec3 vV; varying vec3 vFrom; varying float vDeep;
    float pore(vec3 from){ float best = 9.; vec3 f = normalize(from); for (int i = 0; i < ${PORES}; i++) { if (i >= uPores) break; vec3 o = uPore[i].xyz; float d = dot(f, o); if (d < .2) continue; vec3 a = normalize(cross(abs(o.y) > .9 ? vec3(1., 0., 0.) : vec3(0., 1., 0.), o)), b = cross(o, a); vec2 q = vec2(dot(f, a), dot(f, b)) / d / uPore[i].w; best = min(best, uKind[i] > .5 ? length(q) : max(abs(q.x), abs(q.y))); } return best; }
    ${FADE} ${EYE} ${GOLD}
    void main(){ vec3 n = normalize(vN) * (gl_FrontFacing ? 1. : -1.), v = normalize(vV); float face = abs(dot(n, v)), rim = pow(1. - face, 2.4), wrap = clamp(.40 + .60 * dot(n, uWay), 0., 1.), behind = pow(max(0., dot(-v, uWay)), 3.);
      vec3 light = uAll + uSide * (.10 + 1.15 * wrap * wrap), hue = vec3(.60, .70, .82), c = hue * (light * (.66 + 1.5 * rim) + uSide * behind * .5) + uGlow * (.25 + .35 * face) + hue * uHot * .06;
      float shut = gl_FrontFacing ? mix(.965, .99, rim) : 0., open = .012 + rim * .34, at = pore(vFrom);
      if (at < 1.2) { float w = fwidth(at), lip = smoothstep(1.13 + w, 1.10, at) * smoothstep(1. - w, 1., at), hole = smoothstep(1., 1. - w, at), clear = 1. - smoothstep(.0, .25, uFlat); shut *= 1. - .92 * hole; open *= 1. - .85 * hole * clear; float lit = lip * smoothstep(.45, .12, w) * clear * mix(gl_FrontFacing ? .9 : .2, .20, uOpen); shut = max(shut, lit); open = max(open, lit); c = mix(c, hue * (uAll * 1.7 + uSide * 1.3) + uGlow * .8, lip * .7); }
      gl_FragColor = vec4(lit(seen(c), uGold * (gl_FrontFacing ? .14 + .60 * face * face : .10) * mix(1., .22, uOpen)), mix(shut, open, uOpen) * uShown * mix(veil(vDeep, uNear), 1., step(.001, uFlat)));\n${OUT} }` });

/** The light in the air between a window and the file it falls on: as much of it as the eye looks through, less the further from the window. */
export const shaft = (planes: readonly Vector4[], from: Vector3, to: Vector3, wide: number): ShaderMaterial => new ShaderMaterial({ transparent: true, depthWrite: false, side: BackSide, blending: AdditiveBlending, uniforms: { uSunny: sunColour, uShown: { value: 0 }, uPlane: { value: planes }, uFrom: { value: from }, uTo: { value: to }, uWide: { value: wide } },
  vertexShader: "varying vec3 vAt; void main(){ vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
  fragmentShader: `uniform vec3 uSunny, uFrom, uTo; uniform vec4 uPlane[${planes.length}]; uniform float uShown, uWide; varying vec3 vAt;
    void main(){ vec3 ray = normalize(vAt - cameraPosition); float a = 0., b = 1e9; for (int i = 0; i < ${planes.length}; i++) { float slope = dot(uPlane[i].xyz, ray), off = dot(uPlane[i].xyz, cameraPosition) + uPlane[i].w; if (slope > 1e-5) b = min(b, -off / slope); else if (slope < -1e-5) a = max(a, -off / slope); else if (off > 0.) discard; }
      if (b <= a) discard; vec3 d = uTo - uFrom, mid = cameraPosition + ray * (a + b) * .5; float along = clamp(dot(mid - uFrom, d) / dot(d, d), 0., 1.), much = 1. - exp(-(b - a) / uWide * .55); gl_FragColor = vec4(uSunny * uShown * much * mix(.115, .03, along) * smoothstep(1., .9, along), 1.);\n${OUT} }` });
