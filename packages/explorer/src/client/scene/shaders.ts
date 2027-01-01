/**
 * @file shaders.ts
 * @description How things in the scene take the light that light.ts has worked out for them: the buildings outside, the walls
 * inside, the skins, the files and the shafts. Everything indoors is shown through one eye that gets used to the dark.
 */
import { AdditiveBlending, BackSide, Color, DoubleSide, FrontSide, ShaderMaterial, Vector3, Vector4, type Side } from "three";

import { SCENE_MARKS } from "../palette";

/** What every material reads: how wide the eye stands open, how far off the place looked at is, how much of the room still comes through the skins one has gone into, and how far what changed has been made to shine. */
export const eyeOpen = { value: 1 }, glare = { value: 1 }, near = { value: 1 }, sunColour = { value: new Vector3(1, 0.9, 0.7) }, sunFrom = { value: new Vector3(-0.5, 0.8, 0.3) }, through = { value: 1 }, change = { value: 0 }, /** How large a file is drawn at least, in the world's measure at arm's length: one that is there is seen. */ least = { value: 0 }, /** How much larger still one that changed is, as long as they are few. */ swell = { value: 1.5 }, /** Whether files are struck one after another: then one that is grows for a moment, and has a glow round it. */ pluck = { value: 0 };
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
/** The holes in a skin, as the shaders are given them. */
export interface Holes { uAt: { value: Vector4[] }; uOut: { value: Vector4[] }; uHoles: { value: number }; uThick: { value: number } }

/** Things on the board, in their own colours, brighter to an eye that has got used to a dark room. */
/** A wall or a ground as one sees it from outside. What has little to do with where one looks fades into the page. */
export const outside = (colour: string, options: { lit?: boolean; alpha?: number; holes?: Holes; side?: Side; /** What it fades into. */ page?: string } = {}): ShaderMaterial => new ShaderMaterial({
  transparent: (options.alpha ?? 1) < 1 || Boolean(options.holes), side: options.side ?? FrontSide, depthWrite: (options.alpha ?? 1) === 1,
  uniforms: { uColour: { value: new Color(colour) }, uAlpha: { value: options.alpha ?? 1 }, uGlare: glare, uSun: sunFrom, uChange: change, uLit: { value: 0 }, uHeed: { value: 1 }, uPage: { value: new Color(options.page ?? colour) }, ...(options.holes ?? {}) },
  vertexShader: "varying vec3 vAt; varying vec3 vN; varying vec3 vLook; void main(){ vAt = position; vN = normal; vLook = (modelMatrix * vec4(position, 1.)).xyz - cameraPosition; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
  fragmentShader: `uniform vec3 uColour, uSun, uPage; uniform float uAlpha, uGlare, uChange, uLit, uHeed; varying vec3 vAt; varying vec3 vN; varying vec3 vLook; ${options.holes ? HOLES : ""}
    void main(){ vec3 c = uColour; ${options.lit ? "c *= .60 + .46 * max(0., dot(normalize(vN), uSun));" : ""} ${options.holes ? "float gap, frame, thick; holesAt(vAt, vN, normalize(vLook), gap, frame, thick); float light = gap * uLit * uChange, solid = 1. - gap; if (solid + light < .01 && uHeed > .99) discard; solid = max(solid, 1e-4); c = (c * (solid - frame - thick) + c * .50 * frame + uColour * .82 * thick) / solid;" : ""} c = 1. - pow(1. - min(c, vec3(.999)), vec3(uGlare)); ${options.holes ? "c = mix(c, vec3(1., .78, .10), max(light / (solid + light), .5 * thick * uLit * uChange));" : ""} gl_FragColor = vec4(mix(uPage, c, uHeed), uAlpha${options.holes ? " * mix(1., min(1., solid + light), uHeed)" : ""});\n${OUT} }` });

/** What a building keeps the light of a wide sky from, on the ground under it: dark below its middle, and by and by nothing past its rim. Half of it is as wide as the building. */
export const shade = (colour: string, alpha: number, half: Vector3, soft: number, round: boolean): ShaderMaterial => new ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { uColour: { value: new Color(colour) }, uAlpha: { value: alpha }, uHalf: { value: half }, uSoft: { value: soft }, uGlare: glare },
  vertexShader: "varying vec2 vAt; void main(){ vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
  fragmentShader: `uniform vec3 uColour, uHalf; uniform float uAlpha, uSoft, uGlare; varying vec2 vAt;
    void main(){ ${round ? "float dark = smoothstep(uSoft, -uSoft, length(vAt) - uHalf.x);" : "vec2 part = smoothstep(vec2(uSoft), vec2(-uSoft), abs(vAt) - uHalf.xz); float dark = part.x * part.y;"} gl_FragColor = vec4(1. - pow(1. - min(uColour, vec3(.999)), vec3(uGlare)), uAlpha * dark);\n${OUT} }` });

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
      // Through water light loses its red first, the more of it the farther it comes.
      c *= mix(vec3(1.), exp(-length(vLook) * vec3(.0085, .0022, .0019)), .85);
      gl_FragColor = vec4(lit(seen(c * uThrough), gold * uThrough * uThrough), 1. - gap);\n${OUT} }` });

/** The amber of a warning, as on the sign before a building: no palette changes it. */
const doubt = { value: new Color(SCENE_MARKS.doubt[1]) };
/** The files: each two triangles that face the eye, shaded as a ball in the light that reaches it. Those that have nearly gone are drawn apart, since what cannot be seen must not hide what stands behind it. */
export const balls = (faint: boolean): ShaderMaterial => new ShaderMaterial({ transparent: true, depthWrite: !faint, uniforms: { uFaint: { value: faint ? 1 : 0 }, uNear: near, uEye: eyeOpen, uSunny: sunColour, uChange: change, uLeast: least, uSwell: swell, uPluck: pluck, uDoubt: doubt },
  vertexShader: `uniform float uFaint, uNear, uLeast, uSwell, uChange, uPluck; ${FADE} attribute vec4 where; attribute vec4 tone; attribute vec4 all; attribute vec3 one; attribute vec4 way; attribute float partly; varying float vPartly; varying float vGold; varying vec2 vAt; varying vec4 vTone; varying vec4 vAll; varying vec3 vOne; varying vec3 vWay; varying float vDeep;
    void main(){ vAt = position.xy; vPartly = partly; vTone = tone; vAll = all; vOne = one; vWay = mat3(viewMatrix) * way.xyz; vGold = way.w; vec4 mid = modelViewMatrix * vec4(where.xyz, 1.); vDeep = -mid.z; float r = where.w > 0. ? max(where.w * (1. + .75 * uPluck * vGold), uLeast * vDeep * (1. + uSwell * vGold * uChange)) : 0.; mid.xy += position.xy * r * 1.03; gl_Position = projectionMatrix * mid; float shown = tone.a * veil(vDeep, uNear); if (shown < .012 || (shown < .6) != (uFaint > .5)) gl_Position = vec4(2., 2., 2., 1.); }`,
  fragmentShader: `uniform float uNear; uniform vec3 uSunny, uDoubt; varying float vPartly; varying float vGold; varying vec2 vAt; varying vec4 vTone; varying vec4 vAll; varying vec3 vOne; varying vec3 vWay; varying float vDeep; ${FADE} ${EYE} ${GOLD}
    void main(){ float rr = dot(vAt, vAt); if (rr > 1.) discard; vec3 n = vec3(vAt, sqrt(1. - rr)); float edge = smoothstep(1., 1. - max(.02, fwidth(rr) * 1.6), rr), turn = dot(n, vWay), wrap = clamp(.42 + .58 * turn, 0., 1.);
      vec3 light = vAll.rgb * (1.15 + .3 * n.y) + vOne * wrap * wrap * 1.35, c = vTone.rgb * light + vOne * pow(max(0., dot(reflect(vec3(0., 0., -1.), n), vWay)), 14.) * .30;
      // What the sun or the moon falls on takes the light and shines with it in its own colour, by day and by night.
      vec3 sunlit = mix(vTone.rgb, vec3(1.), .14) * 1.10 * (.86 + .22 * wrap) + uSunny * pow(wrap, 5.) * .16;
      // What stands farther off in the room is a little dimmer, so that near and far are told apart at rest.
      float far = mix(1., .58, smoothstep(.82, 1.45, vDeep / uNear)); c *= far;
      float a = vTone.a * edge * veil(vDeep, uNear); if (a < .01) discard; vec3 own = vTone.rgb * (.44 + .30 * n.z + .18 * max(0., n.y)) * far; 
      // It is seen by its own colour, and on the side toward a light by that light as well: what stands beside something that shines says so.
      float hue = smoothstep(0., .35, vGold * uChange); vec3 fromSide = seen(mix(vTone.rgb, vec3(1.), .22) * vOne * smoothstep(.35, 1., wrap) * 2.2); own = 1. - (1. - min(own, vec3(.98))) * (1. - fromSide * far); gl_FragColor = vec4(lit(mix(max(seen(c), own), max(seen(c), sunlit), vAll.w) * (1. - .92 * hue), max(vGold, .6 * hue) * (.62 + .38 * n.z)), a);
      // A file that was read only in part has a ring with pieces missing, in the amber of the sign before its building.
      if (vPartly > .5) { float turn = fract(atan(vAt.y, vAt.x) / 6.2831853 * 3. + .25), r = sqrt(rr), soft = fwidth(r), inner = 1. - clamp(4.5 * soft, .035, .24); gl_FragColor.rgb = mix(gl_FragColor.rgb, uDoubt * far, smoothstep(inner - soft, inner, r) * (1. - smoothstep(.70, .74, turn))); }\n${OUT} }` });

/** The cloud round a file, as wide and as dense as many others use it: size is what a file offers, and this is what is asked of it. */
export const clouds = (): ShaderMaterial => new ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uPluck: pluck, uNear: near, uEye: eyeOpen, uChange: change },
  vertexShader: `uniform float uNear, uPluck; ${FADE} attribute vec4 where; attribute vec4 tone; attribute vec4 all; attribute vec3 one; attribute float halo; attribute vec4 way; varying vec2 vAt; varying float vIn; varying float vMuch; varying vec3 vLight; varying vec3 vTone; varying float vGold; varying float vShine;
    void main(){ vAt = position.xy; float beam = all.w * where.w * .9, reach = max(max(halo, beam), uPluck * way.w * 2.4 * where.w), wide = where.w + reach * 1.7; vShine = all.w; vIn = where.w / max(1e-4, wide); vGold = way.w; vTone = tone.rgb; vLight = all.rgb + one * .6; vec4 mid = modelViewMatrix * vec4(where.xyz, 1.); vMuch = min(1., reach / max(1e-4, where.w + reach) * 1.7) * tone.a * veil(-mid.z, uNear); mid.xy += position.xy * wide; gl_Position = projectionMatrix * mid; if (reach < 1e-4 || where.w < 1e-4 || vMuch < .02) gl_Position = vec4(2., 2., 2., 1.); }`,
  fragmentShader: `uniform float uChange, uPluck; varying vec2 vAt; varying float vIn; varying float vMuch; varying vec3 vLight; varying vec3 vTone; varying float vGold; varying float vShine; ${EYE}
    void main(){ float d = length(vAt); if (d > 1.) discard; float out1 = clamp((d - vIn) / max(1e-3, 1. - vIn), 0., 1.), a = pow(1. - out1, 2.4) * vMuch * mix(.17, .50, vShine) * (1. - .75 * uChange * (1. - vGold)); gl_FragColor = vec4(mix(seen((mix(vTone, vec3(.62, .78, 1.), .30) * .9) * vLight * 1.2), mix(vTone, vec3(1.), .12), vShine), a); float hit = uPluck * vGold * uChange; if (hit > 0.) gl_FragColor = vec4(mix(gl_FragColor.rgb, vec3(1., .80, .22), smoothstep(0., .25, hit)), max(a, pow(1. - out1, 1.8) * hit * .75));\n${OUT} }` });

/** The ties between files, each a thin line, as faint as `uStrength` and as what it joins. */
export const web = (): ShaderMaterial => new ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uStrength: { value: 0.1 }, uNear: near }, vertexShader: `uniform float uNear; ${FADE} attribute float seen; varying float vSeen; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); vSeen = seen * veil(-mv.z, uNear); gl_Position = projectionMatrix * mv; }`, fragmentShader: `uniform float uStrength; varying float vSeen; void main(){ gl_FragColor = vec4(.66, .76, .90, vSeen * uStrength);\n${OUT} }` });

/**
 * The density between two files that use one another: as thick as they do. Of one name it is a thin thread drawn out from
 * either side and nearly gone in the middle, of twenty a neck as wide as the files. It thins with the way it has to go.
 * One that is heard just now is a bright string, and swings as one that was plucked (`how.z`, from 1 when it is struck to
 * nothing; below nothing it is heard and does not swing).
 */
export const bonds = (): ShaderMaterial => new ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uNear: near, uChange: change, uPixel: least },
  vertexShader: `uniform float uNear, uPixel; ${FADE} attribute vec4 a; attribute vec4 b; attribute vec3 toneA; attribute vec3 toneB; attribute vec3 how; varying float vT; varying float vS; varying float vWaist; varying float vStrong; varying float vMuch; varying vec3 vTone; varying vec4 vAt; varying vec3 vHeard; varying float vWide;
    void main(){ vec4 A = modelViewMatrix * vec4(a.xyz, 1.), B = modelViewMatrix * vec4(b.xyz, 1.); float t = position.x; vec4 mid = mix(A, B, t); vec2 d = B.xy / -B.z - A.xy / -A.z; vec2 dir = length(d) > 1e-6 ? normalize(d) : vec2(1., 0.); float small = min(a.w, b.w), gap = max(0., distance(a.xyz, b.xyz) - a.w - b.w), far = gap / (a.w + b.w);
      vStrong = how.x; vWaist = mix(.10, .96, how.x) / (1. + .10 * far * (1. - .6 * how.x)); float wide = small * mix(.55, 1.30, how.x), pixel = uPixel * -mid.z, thin = wide * vWaist / pixel; wide = max(wide, pixel * how.x);
      // The string itself: hardly wider than a line can be drawn, and swinging as far as a small part of its length.
      float heard = abs(how.z), string = max(1.3 * pixel, .05 * small) * step(.001, heard), swing = how.z > 0. ? heard * cos(log(heard) * -26.) * min(.05 * distance(a.xyz, b.xyz), 1.1 * small) : 0., room = max(wide, abs(swing) + 5. * string); vHeard = vec3(heard, swing, string);
      mid.xy += vec2(-dir.y, dir.x) * position.y * room; vT = t; vWide = wide; vS = position.y * room / wide; vTone = mix(toneA, toneB, t);
      // How far from the middle of either file, in its own radius: a file's cloud begins at its rim.
      vAt = vec4((mid.xy / mid.z * A.z - A.xy) / a.w, (mid.xy / mid.z * B.z - B.xy) / b.w);
      vMuch = how.y * veil(-mid.z, uNear) / (1. + far * mix(.55, .06, how.x)) * smoothstep(.10, .55, thin + how.x * .4); gl_Position = projectionMatrix * mid; if (vMuch < .02 && heard < .02 || small <= 0. || A.z > -1e-3 || B.z > -1e-3) gl_Position = vec4(2., 2., 2., 1.); }`,
  fragmentShader: `uniform float uChange; varying float vT; varying float vS; varying float vWaist; varying float vStrong; varying float vMuch; varying vec3 vTone; varying vec4 vAt; varying vec3 vHeard; varying float vWide;
    void main(){ if (dot(vAt.xy, vAt.xy) < .96 || dot(vAt.zw, vAt.zw) < .96) discard; float along = abs(2. * vT - 1.), wide = vWaist + (1. - vWaist) * pow(along, 2.6), d = min(1., abs(vS) / wide); float dense = pow(1. - d * d, 1.4) * mix(mix(.10, 1., pow(along, 1.6)), 1., vStrong);
      vec3 c = mix(vTone, vec3(.70, .82, 1.), .30) * (.62 + .38 * (1. - d)); float a = dense * vMuch * mix(.34, .72, vStrong) * (1. - .70 * uChange);
      if (vHeard.x > 0.) { float off = abs(vS * vWide - vHeard.y * sin(3.1416 * vT)) / vHeard.z, line = (smoothstep(1., .55, off) + .28 * exp(-off * .8)) * smoothstep(0., .12, vHeard.x); c = mix(c, vec3(1., .93, .70), clamp(line, 0., 1.)); a = max(a, min(1., line)); } if (a < .004) discard; gl_FragColor = vec4(c, a);\n${OUT} }` });

/**
 * What a system stands on: every package one curved strip that faces the eye. Up in the room it is a stem that glows, as
 * much as the package is used; under the building it is a root, dark by day, that glows by night with what comes down to
 * it. `end` says what the far end is: 1 a tip, 0 goes on, -1 open, for what comes after it was not read. A wire is drawn the
 * same way, in dashes and without light of its own, so that what goes through a wall and what goes through a floor are of one make.
 */
export const roots = (dark: Color, colour: Vector3, lightOf: Vector3): ShaderMaterial => new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide, uniforms: { uOpen: { value: 0 }, uOut: { value: 1 }, uNight: { value: 0 }, uLamp: { value: 1 }, uBusy: { value: 1 }, uDark: { value: dark }, uPale: { value: colour }, uGlow: { value: lightOf }, uChange: change, uPixel: least },
  vertexShader: `uniform float uPixel, uLamp; attribute vec4 a, b, c, d; attribute vec4 how; varying float vT; varying float vS; varying float vGlow; varying float vEnd; varying float vHot; varying float vRoom; varying float vHair; varying float vLong; varying float vBack; varying float vNew;
    vec3 on(float t){ float u = 1. - t; return u * u * u * a.xyz + 3. * u * u * t * b.xyz + 3. * u * t * t * c.xyz + t * t * t * d.xyz; }
    void main(){ float t = position.x; vNew = how.x > 1.5 ? 1. : 0.; vRoom = how.x - 2. * vNew; vEnd = how.y; vHot = max(0., how.z); vBack = how.z < 0. ? 1. + how.z : 1.; vLong = how.w; vT = t; vS = position.y; vGlow = mix(c.w, d.w, t); vec3 p = on(t), q = on(t + .02) - on(t - .02); vec4 at = modelViewMatrix * vec4(p, 1.); vec3 way = mat3(modelViewMatrix) * q;
      float wide = mix(a.w, b.w, t) * (1. + .6 * vHot), least = uPixel * -at.z * mix(.62, .9, vHot); vHair = min(1., wide / least); wide = (wide > 0. ? max(wide, least) : 0.) * (vRoom > .5 ? 3.2 * mix(1., .55, t) : 1. + 2.6 * vGlow * uLamp); vec2 dir = normalize(way.xy - at.xy * way.z / at.z + vec2(0., 1e-6)); at.xy += vec2(-dir.y, dir.x) * position.y * wide; gl_Position = projectionMatrix * at; }`,
  fragmentShader: `uniform vec3 uDark, uPale, uGlow; uniform float uOpen, uOut, uNight, uLamp, uBusy, uChange; varying float vT; varying float vS; varying float vGlow; varying float vEnd; varying float vHot; varying float vRoom; varying float vHair; varying float vLong; varying float vBack; varying float vNew;
    void main(){ float s = abs(vS), gold = vNew * uChange; vec3 uPale_ = mix(uPale, vec3(1., .60, .02), gold), uGlow_ = mix(uGlow, vec3(1., .66, .04), gold); if (vLong > 0. && fract(vT * vLong / 6. + .25) > .56) discard; float much = max(vGlow, max(.55 * vHot, .5 * gold));
      if (vRoom > .5) { float end = smoothstep(1., .90, vT), core = smoothstep(.36, .12, s), glow = pow(max(0., 1. - s), 2.2); vec3 c = mix(uGlow_, vec3(1.), .55 * core * much); gl_FragColor = vec4(c, (core * .85 + glow * .38 * mix(uBusy, 1., vHot)) * end * mix(.45, 1., vT) * mix(.20, 1., pow(much, .75)) * uOpen * (1. - .6 * uChange * (1. - vNew))); }
      else { float inner = 1. / (1. + 2.6 * vGlow * uLamp), body = 1. - smoothstep(inner * .7, inner, s), halo = pow(max(0., 1. - s), 2.) * much * uLamp * mix(.62, .30 * uBusy, uNight), fade = vEnd < -.5 ? 1. - smoothstep(.35, 1., vT) : 1.; vec3 lit = mix(uDark, mix(uPale_, vec3(1.), .34 * much * uLamp), max(mix(much > 0. ? .58 + .42 * much : 0., pow(much, .8), uNight), max(vHot, gold) * .9));
        float alpha = body * mix(.45, .95, vHair); alpha = alpha + (1. - alpha) * halo; gl_FragColor = vec4(mix(uPale_, lit, body), alpha * fade * max(uOut, uOut > 0. ? vHot : 0.) * vBack); }\n${OUT} }` });
/** The light that falls from the roots on the board below them, and on the underside of the building. By day it is seen in the building's own shade, as a tint, since the sun outshines it everywhere else. */
export const pool = (light: unknown, day: boolean): ShaderMaterial => new ShaderMaterial({ transparent: true, depthWrite: false, ...(day ? {} : { blending: AdditiveBlending }), uniforms: { uLight: { value: light }, uMuch: { value: 0 } },
  vertexShader: "varying vec2 vAt; void main(){ vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
  fragmentShader: `uniform sampler2D uLight; uniform float uMuch; varying vec2 vAt; void main(){ vec3 c = texture2D(uLight, vAt).rgb * uMuch; ${day ? "float a = 1. - exp(-1.6 * max(c.r, max(c.g, c.b))); gl_FragColor = vec4(vec3(.22, .86, .84), a * .85);" : "gl_FragColor = vec4(1. - exp(-c), 1.);"}\n${OUT} }` });

/** How many neighbours of a folder are told apart, the most used first. */
export const PORES = 12;
/** The angles at which a skin's outline is kept while it warps. */
export const RIM = 64;
/** A folder's skin: clear glass, seen by its rim, where it turns away from the eye. What is in it is seen through it, a little dimmer for each skin. */
export const skin = (): ShaderMaterial => new ShaderMaterial({ transparent: true, depthWrite: false, side: DoubleSide,
  uniforms: { uNear: near, uEye: eyeOpen, uOpen: { value: 0 }, uShown: { value: 1 }, uHot: { value: 0 }, uAll: { value: new Vector3() }, uSide: { value: new Vector3() }, uWay: { value: new Vector3(0, 1, 0) }, uGlow: { value: new Vector3() }, uChange: change, uGold: { value: 0 }, uMirror: { value: 0 }, uAround: { value: null }, uMid: { value: new Vector3() }, uHalf: { value: new Vector3(1, 1, 1) },
    uFlat: { value: 0 }, uDeep: { value: 1 }, uFrom: { value: new Vector4() }, uTo: { value: new Vector4() }, uRim: { value: new Float32Array(RIM).fill(1) } },
  // On its way to its outline on the 2D map a skin goes flat toward the eye. Each point keeps its bearing from the middle and
  // its share of the way out to the skin's own silhouette, so that the silhouette, dents and all, becomes the outline.
  vertexShader: `uniform float uFlat, uDeep, uRim[${RIM}]; uniform vec4 uFrom, uTo; varying vec3 vN; varying vec3 vV; varying float vDeep; varying vec3 vPlace; varying vec3 vOutward;
    void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalMatrix * normal; vPlace = (modelMatrix * vec4(position, 1.)).xyz; vOutward = normal;
      if (uFlat > 0.) { float z = max(1e-4, -mv.z); vec2 q = mv.xy / z * uDeep - uFrom.xy; float r = length(q), a = (atan(q.y, q.x) / 6.2831853 + .5) * ${RIM}., f = floor(a); int i = int(f) % ${RIM}; float rim = mix(uRim[i], uRim[(i + 1) % ${RIM}], a - f);
        vec2 d = r > 1e-6 ? q / r : vec2(1., 0.); float share = min(1., r / max(1e-6, rim)), out1 = min(uTo.z / max(1e-4, abs(d.x)), uTo.w / max(1e-4, abs(d.y)));
        vec2 to = mix(uFrom.xy + q, uTo.xy + d * share * out1, uFlat); float deep = mix(z, uDeep, uFlat); mv.xyz = vec3(to * deep / uDeep, -deep); vN = normalize(mix(normalize(vN), vec3(0., 0., 1.), uFlat * .55)); }
      vV = -mv.xyz; vDeep = -mv.z; gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `uniform float uNear, uOpen, uShown, uHot, uFlat, uGold; uniform vec3 uAll, uSide, uWay, uGlow, uMid, uHalf; uniform float uMirror; uniform sampler2D uAround; varying vec3 vN; varying vec3 vV; varying float vDeep; varying vec3 vPlace; varying vec3 vOutward;
    ${FADE} ${EYE} ${GOLD}
    // What stands in a room's glass: the wall or the window that a look comes to which the glass turns away.
    vec3 mirrored(vec3 from, vec3 to){ vec3 q = from - uMid, t = (sign(to) * uHalf - q) / (to + vec3(1e-5)), h; float near1 = min(t.x, min(t.y, t.z)); h = clamp((q + to * near1) / uHalf, -1., 1.); float tile; vec2 at;
      if (near1 == t.y) { tile = h.y > 0. ? 5. : 4.; at = h.xz; } else if (near1 == t.x) { tile = h.x > 0. ? 0. : 1.; at = h.zy; } else { tile = h.z > 0. ? 2. : 3.; at = h.xy; } at = clamp(at * .5 + .5, .5 / 64., 1. - .5 / 64.); return texture2D(uAround, vec2((tile + at.x) / 6., at.y)).rgb; }
    void main(){ vec3 n = normalize(vN) * (gl_FrontFacing ? 1. : -1.), v = normalize(vV); float face = abs(dot(n, v)), rim = pow(1. - face, 2.6), wrap = clamp(.40 + .60 * dot(n, uWay), 0., 1.), spark = gl_FrontFacing ? pow(max(0., dot(reflect(-v, n), uWay)), 28.) : 0.;
      vec3 light = uAll + uSide * (.18 + 1.1 * wrap * wrap), hue = vec3(.66, .78, .92), c = hue * light * (.45 + 1.7 * rim) + uSide * spark * 1.6 + uGlow * .35 + hue * uHot * .10;
      float shut = (gl_FrontFacing ? .012 + .60 * rim + .30 * spark : .006 + .10 * rim) + uHot * .05, open = .008 + rim * .20 + .08 * spark, far = mix(1., .55, smoothstep(.85, 1.5, vDeep / uNear));
      gl_FragColor = vec4(lit(seen(c), uGold * .55 * rim * (gl_FrontFacing ? 1. : .4) * mix(1., .3, uOpen)), mix(shut, open, uOpen) * far * uShown * mix(veil(vDeep, uNear), 1., step(.001, uFlat)));
      if (uMirror > 0. && uFlat < .5) { vec3 away = normalize(vOutward) * (gl_FrontFacing ? 1. : -1.); vec3 shows = seen(mirrored(vPlace, reflect(normalize(vPlace - cameraPosition), away))) * (.035 + .80 * pow(1. - face, 4.)) * (gl_FrontFacing ? 1. : .35) * mix(1., .25, uOpen) * uMirror * uShown * far * veil(vDeep, uNear) * (1. - 2. * uFlat); float more = max(shows.r, max(shows.g, shows.b)), a = gl_FragColor.a + (1. - gl_FragColor.a) * more; gl_FragColor = vec4((gl_FragColor.rgb * gl_FragColor.a + shows) / max(a, 1e-4), a); }\n${OUT} }` });

/** The light in the air between a window and the file it falls on: as much of it as the eye looks through, less the further from the window. */
export const shaft = (planes: readonly Vector4[], from: Vector3, to: Vector3, wide: number): ShaderMaterial => new ShaderMaterial({ transparent: true, depthWrite: false, side: BackSide, blending: AdditiveBlending, uniforms: { uSunny: sunColour, uShown: { value: 0 }, uPlane: { value: planes }, uFrom: { value: from }, uTo: { value: to }, uWide: { value: wide } },
  vertexShader: "varying vec3 vAt; void main(){ vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
  fragmentShader: `uniform vec3 uSunny, uFrom, uTo; uniform vec4 uPlane[${planes.length}]; uniform float uShown, uWide; varying vec3 vAt;
    void main(){ vec3 ray = normalize(vAt - cameraPosition); float a = 0., b = 1e9; for (int i = 0; i < ${planes.length}; i++) { float slope = dot(uPlane[i].xyz, ray), off = dot(uPlane[i].xyz, cameraPosition) + uPlane[i].w; if (slope > 1e-5) b = min(b, -off / slope); else if (slope < -1e-5) a = max(a, -off / slope); else if (off > 0.) discard; }
      if (b <= a) discard; vec3 d = uTo - uFrom, mid = cameraPosition + ray * (a + b) * .5; float along = clamp(dot(mid - uFrom, d) / dot(d, d), 0., 1.), much = 1. - exp(-(b - a) / uWide * .55); gl_FragColor = vec4(uSunny * uShown * much * mix(.115, .03, along) * smoothstep(1., .9, along), 1.);\n${OUT} }` });
