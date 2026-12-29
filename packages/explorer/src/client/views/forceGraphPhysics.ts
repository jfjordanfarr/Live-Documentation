/**
 * The motion of the 3D Local Map, the same in the browser and headlessly: one field of forces, conservative when its
 * repulsion is summed exactly, and a damped motion through it, which eases at a constant strength and stops when the
 * spheres are still, judged by their motion. An evaluation of the field can be taken in steps, so that the page can
 * spread one across animation frames and never hold the browser long enough to be offered its end (the owner, 2026-10-28).
 *
 * The field is the picture's forces written as one energy: a spring on each pulling link toward its rest length, the
 * repulsion of every sphere on every other, a gravity toward the origin, an overlap penalty for spheres closer than their
 * clearance, a tether pulling each sphere toward where it stood when the motion began, and, for the members of a hand or
 * a plate of the structure layout, a lift holding each at its height in front of its hub (`FieldLift`, 2026-12-02). Its forces are the energy's slope, so every spring's pull is equal and opposite at its two ends
 * and is aimed along the line between them as they stand. D3's own spring, which this replaces, shares a pull unequally
 * by its ends' link counts and aims at where the spheres are about to be; a picture under it at a constant strength
 * never stops moving (the easing probe of 2026-10-19, `AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-19/Probes/easing/README.md`).
 *
 * The repulsion is summed over every pair exactly when the field's `approximation` is zero, the oracle every faster sum is
 * measured against; above zero it is summed through an octree by Barnes and Hut's approximation (`forceGraphOctree.ts`),
 * which the 3D view of a large repository needs: on the T3 bundle of 2026-10-27, 21,720 spheres, one exact evaluation
 * took 2.2 seconds and the first tick fifteen of them (`AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-27/Probes/t3-code/3d-startup.md`), and
 * the owner decided on 2026-10-28 that an approximation may be the default with the exact sum kept as the oracle. The
 * overlaps are found exactly either way. An approximated field is no longer exactly an energy's slope, and its forces
 * jump where a cell's ratio crosses the opening threshold: at 0.9 and above most pictures measured never came to rest
 * (`AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-28/Probes/approximation/README.md`).
 *
 * The motion is damped velocity Verlet with fixed elapsed time and drag per tick, subdivided when the field is stiff:
 * no cooling schedule or velocity reset. The drag removes energy as time passes. The owner found
 * this motion "quite natural" in the probe (2026-10-19, Turn 12 of that session) and asked for an easing that stops when
 * the picture is still, "by its motion and not by a clock" (2026-10-18).
 *
 * The tether is what lets a large picture come to rest. Without it, a sphere attached to nothing, or a branch turning
 * about its joint, drifts in a direction no force holds, pushed sideways by the lumps of the rest, for thousands of ticks
 * on this repository; held to where it stood, it moves as far as the forces ask and stops (measured and chosen with the
 * owner, 2026-10-21, Turns 4 and 5 of that session). Its rest is not the field's own: a picture that moves again is let a
 * little further toward that, and the motion keeps a person's bearings by the same pull.
 */

import { SphereOctree } from "./forceGraphOctree";

/** One pulling link: the two spheres' indices, the rest length and the strength, as `forceGraphLayout.ts` rules them. */
export interface FieldSpring {
  a: number;
  b: number;
  rest: number;
  strength: number;
}

/**
 * A lift (2026-12-02): it holds a member `m` of a hub `h` at a `height` in front of the hub, measured along the line from
 * the hub's parent `p` through the hub, as a spring of `strength` would: its energy is `strength / 2 · (height now −
 * height)²`. With the member's spoke, which holds its distance from the hub, it holds the member in a hand or on a plate
 * facing away from the parent, and the formation turns with the hub's line to its parent. Its forces on the three
 * spheres sum to nothing. A height rather than an angle (tried first the same day): the angle's slope vanishes on the
 * axis, and the members nearest the axis of a plate of 128, pressed by the repulsion of the rest, passed through their hub
 * and rested behind it; a height's slope is the same everywhere, and the repulsion that stretches a hand spreads it
 * across rather than folding it back.
 *
 * The height is read along the line from the parent to the hub over that line's length at rest, `line`, not its length
 * now: a·(h − p) / line. Read over its length now, a long arm on a short line turned the line as a long lever turns a
 * short one, its stiffness the square of their ratio, and while a chain of hands unfolded from its birth (a headless twin
 * of `packages/explorer/src/client` opened at one hop) a tick took 96 substeps where the ball's took 2, and the page's
 * picture did not rest in four minutes. Over the length at rest the stiffness is bounded by the arms' lengths over a
 * constant; a line stretched past its rest lowers the members a little, one pressed shorter raises them, and a height
 * meant in front of the hub stays in front of it.
 */
export interface FieldLift {
  m: number;
  h: number;
  p: number;
  height: number;
  line: number;
  strength: number;
}

/**
 * What draws together about its own middle, one energy `strength/2 · max(0, d - reach)²` per member at distance d from the
 * middle of them all: the files of one folder in 3D Flow, whose skin is then one compact body (2026-12-28). Within `reach`
 * a member is left alone, so that a big folder is not pressed harder than a small one. The middle moves with them, so the
 * pulls add up to nothing.
 */
export interface FieldGather {
  members: readonly number[];
  reach: number;
  strength: number;
}

/**
 * One conservative directed vertical ordering hinge on a code dependency (`up` uses `down`, 2026-12-08):
 * smooth C^1 one-sided quadratic potential `U = 0.5 * strength * max(0, height - (y_up - y_down))^2`.
 * Vanishes identically once `up` stands at least `height` above `down`, so dependency chains stack
 * monotonically upward into an emergent tree without ever stretching a wire past its spring rest length.
 */
export interface FieldDirectedEdge {
  up: number;
  down: number;
  /** Minimum step along the ordering axis, typically a fraction of spring rest length. */
  height: number;
  /** Hinge stiffness `k_e >= 0`. */
  strength: number;
}

/**
 * Per-sphere apical/basal vertical polarity, per-edge directed vertical ordering hinges, and outward radial
 * X-Z reverse-gravity for 3D Flow (2026-12-07; revised 2026-12-08).
 *
 * All four terms are strictly conservative scalar potentials centered per connected component:
 * - Internal Y-gravity scaling (`gravityYScale` / per-component `gravityYScales` in `(0, 1]`) relaxes vertical
 *   compression inside multi-layer connected components while keeping tiny satellites and inter-component translation
 *   gravity isotropic (preserving spherical Kuiper belts and preventing 1D vertical collapse on small pairs).
 * - Per-edge directed vertical ordering hinges (`directedEdges`): smooth C^1 one-sided potential
 *   `0.5 * k_e * max(0, h_e - (y_up - y_down))^2` on directed code edges (`up` uses `down`), with exact zero net
 *   force (`+k*q` on `up`, `-k*q` on `down`), exact Hessian bound `2 * k_e`, and zero force once `y_up - y_down >= h_e`.
 * - Weighted harmonic layer potential over polarized nodes `P_c = { i in c : vertical[i] != 0 }`:
 *   `U_vert = 0.5 * sum_c sum_{i in P_c} k_i * ((y_i - yBar_{P_c}) - H_i * vertical[i])^2`
 *   with `k_i = verticalStiffness * w_i * s_i * |vertical[i]|`. Neutral spheres (`vertical[i] = 0`, such as unit tests,
 *   docs, and assets) sit outside `P_c` and feel identically zero vertical polarity force (zero artificial downward
 *   drift from zero-net-force conservation), inverted seeds feel corrective torque, forces self-regulate to zero at
 *   each component's target layer height `±H_c`, and net vertical force over `P_c` is identically zero.
 * - Outward radial X-Z perimeter-envelope door pull (`0.5 * alpha_i * max(0, R_i - rho_i)^2`, where
 *   `rho_i = hypot(dx_i, dz_i, 0.12 * R_i)` relative to each component's X-Z centroid) pulls exterior doorway nodes
 *   and their attached dependency arms steadily outward toward each component's perimeter `R_i`, strictly smooth at
 *   the origin (`C^infinity` inside `R_i`), continuously vanishing at `rho_i >= R_i`, with bounded origin curvature
 *   (`<= 7.33 * alpha_i`) and exact zero net horizontal force per component.
 */
export interface FieldPolarity {
  /** Signed vertical polarity in `[-1, +1]`, one per sphere. */
  vertical: Float64Array;
  /** Nonnegative radial X-Z outward weight in `[0, 1]`, one per sphere. */
  outward: Float64Array;
  /** Harmonic vertical layer stiffness per unit `|vertical|` and gravity weight; zero disables vertical polarity. */
  verticalStiffness: number;
  /** Target apical/basal half-height `H >= 0` in layout units (fallback when `verticalSpans` is absent). */
  verticalSpan: number;
  /** Optional per-sphere component target half-height `H_c >= 0`, one per sphere. */
  verticalSpans?: Float64Array;
  /** Optional per-sphere vertical stiffness multiplier `>= 0` (e.g. incident spring weight), one per sphere; defaults to `1`. */
  verticalWeights?: Float64Array;
  /** Internal component Y-axis gravity multiplier in `(0, 1]` (fallback when `gravityYScales` is absent). */
  gravityYScale: number;
  /** Optional per-sphere component Y-axis gravity multiplier in `(0, 1]` (constant per connected component). */
  gravityYScales?: Float64Array;
  /** Base core outward X-Z reverse-gravity coefficient per unit gravity weight; zero disables outward pull. */
  outwardCoeff: number;
  /** Characteristic outer X-Z envelope radius `R > 0` (fallback when `outwardRadii` is absent). */
  outwardRadius: number;
  /** Optional per-sphere component outer X-Z envelope radius `R_c > 0`, one per sphere. */
  outwardRadii?: Float64Array;
  /** Optional per-sphere outward stiffness multiplier `>= 0`, one per sphere; defaults to `1`. */
  outwardWeights?: Float64Array;
  /** Optional conservative per-edge directed vertical ordering hinges (`up` stands above `down`). */
  directedEdges?: readonly FieldDirectedEdge[];
  /** Optional inter-component vertical buoyancy stiffness across multi-node components (defaults to `0`). */
  componentBuoyancyStiffness?: number;
}

/** The field's constants, read from the tuning. */
export interface FieldSettings {
  /** Optional restraint on depth about each connected component's own weighted centroid. */
  depthAxis?: readonly [number, number, number];
  depthStiffness?: number;
  /** Additional vertical spring constants about the gravity origin, including body weights. */
  equatorial?: Float64Array;
  /** The repulsion's magnitude: two spheres at distance r push apart with charge / r. */
  charge: number;
  /** How far the repulsion reaches; zero or less is unbounded. */
  chargeRange: number;
  /**
   * How far the repulsion may be approximated, Barnes and Hut's opening ratio θ: zero sums every pair exactly; above
   * zero a cell of spheres whose box's largest side is less than θ times its distance from a sphere pushes that sphere as
   * all of them would from their mean place. Larger is faster and less exact. The overlaps are exact at every setting.
   */
  approximation: number;
  /** The pull toward the origin per unit of distance. */
  gravity: number;
  /** Reduce only the common-centre pull of disconnected components, retaining each component's internal gravity. */
  componentSeparation?: number;
  /** The gap kept between two spheres' surfaces beyond their radii. */
  collisionGap: number;
  /** How hard two spheres closer than their clearance push apart, per unit of overlap. */
  collisionStiffness: number;
  /** The pull toward where each sphere stood when the motion began, per unit of distance; zero is none. */
  tether: number;
}

/** What one evaluation of the field found beside the forces. */
export interface FieldReading {
  energy: number;
  /** Upper bound on positive curvature at these positions, before the motion's strength; contacts may change it. */
  stiffness: number;
  /** How many pairs stand closer than their clearance. */
  overlaps: number;
  /** The largest such shortfall, in layout units. */
  worstOverlap: number;
}

/** A direction for two spheres that stand exactly together, the same on every machine (set by `forceGraphLayout.ts`). */
export type PairDirection = (low: number, high: number) => { x: number; y: number; z: number };

/**
 * One evaluation of the field in steps, so that its work can be spread across animation frames and the page never holds
 * the browser long enough to be offered its end (the owner, 2026-10-28). `forces` is the three in one call.
 */
export interface FieldEvaluation {
  /**
   * Sum the spheres from `from` up to, not including, `to`: each step begins where the last ended, the first at zero, and
   * the steps reach the field's count before `finish`. A step's work is about its spheres' share of the whole, and how the
   * spheres are divided between steps changes no number of the result.
   */
  step(from: number, to: number): void;
  /** Add gravity and the tether, check every number, and read the evaluation; its forces are then in `out`. */
  finish(): FieldReading;
}

/** What an evaluation works in: a field keeps one for its own evaluations and makes another for a later read of an energy. */
interface Scratch {
  /** Each sphere's stiffness: its springs' and its pairs' at the exact sum, its springs' and its overlaps' through the tree. */
  stiffness: Float64Array;
  /** The octree the approximated repulsion and the overlaps are found through; none at approximation zero. */
  tree: SphereOctree | null;
  /** The spheres one sphere may touch, found through the tree. */
  found: Int32Array;
  /** Each sphere's approximated repulsion, three numbers each, added to the forces when the evaluation finishes. */
  push: Float64Array;
  /** Each sphere's stiffness from the approximated repulsion, added to its stiffness when the evaluation finishes. */
  pushStiffness: Float64Array;
}

/** An evaluation in progress: what it reads, where it writes, and what its steps have summed so far. */
interface Progress {
  readonly x: Float64Array;
  readonly out: Float64Array;
  readonly anchor: Float64Array | undefined;
  /** How hard the tether pulls toward the anchor, per unit of distance. */
  readonly tether: number;
  /** Optional per-sphere tether strengths (one per sphere), overriding `tether` when present. */
  readonly tetherPerSphere: Float64Array | undefined;
  readonly measureEnergy: boolean;
  readonly scratch: Scratch;
  /** The repulsion's reach, infinite when unbounded, and its energy's offset there. */
  readonly range: number;
  readonly offset: number;
  /** The first sphere no step has summed yet. */
  next: number;
  /** The springs' energy, then the pairs' at the exact sum or the overlaps' through the tree, in the order summed. */
  energy: number;
  /** The approximated repulsion's energy, each sphere's half summed in the order the spheres were walked. */
  pushEnergy: number;
  overlaps: number;
  worstOverlap: number;
  /** The greatest sphere's stiffness so far, at the exact sum. */
  greatest: number;
}

/**
 * The field over spheres at fixed indices. Positions and forces are flat arrays, x, y, z per sphere. At `approximation`
 * zero the repulsion is summed over every pair exactly, which costs the square of the spheres, and the field is
 * conservative: its forces are an energy's slope. Above zero the repulsion is summed through an octree built afresh at
 * every evaluation, at a cost nearer n log n, with an error that grows with the approximation; the overlaps are found
 * through the same tree exactly and summed in the exact loop's order. An evaluation is the springs and the tree, then the
 * spheres in steps, then gravity and the tether (`begin`); `forces` takes it in one call. A field is made for one set of
 * spheres.
 */
export class SpatialField {
  private readonly springStiffness: Float64Array;
  private readonly scratch: Scratch;
  private componentGroups: number[][] | null = null;
  /** The evaluation begun last: an earlier one shares its scratch, so it may not go on. */
  private current: Progress | null = null;

  /**
   * `softness` makes a sphere's contacts a share of the collision's stiffness; `mass` makes a sphere heavier than one
   * (2026-11-07, third round): a directory shell weighs the files it holds, so that the many contacts a large shell rests
   * against, counted per unit of its weight, do not shorten every tick's step. Mass changes how the spheres move, never
   * the forces, so the picture still rests where the forces balance.
   */
  constructor(readonly radii: Float64Array, readonly springs: readonly FieldSpring[], readonly settings: FieldSettings, private readonly direction: PairDirection,
    readonly softness?: Float64Array, readonly mass?: Float64Array, readonly lifts: readonly FieldLift[] = [],
    readonly chargeWeight?: Float64Array, readonly gravityWeight?: Float64Array, readonly polarity?: FieldPolarity, readonly gathers: readonly FieldGather[] = []) {
    if (!radii.every(radius => Number.isFinite(radius) && radius > 0)) throw new Error("Every sphere needs a finite positive radius.");
    if (softness && (softness.length !== radii.length || !softness.every(value => Number.isFinite(value) && value > 0 && value <= 1))) {
      throw new Error("A sphere's softness is a share of the collision's stiffness, above zero and at most one, one per sphere.");
    }
    if (mass && (mass.length !== radii.length || !mass.every(value => Number.isFinite(value) && value >= 1))) {
      throw new Error("A sphere's mass is a finite number of files' weight, one at the least, one per sphere.");
    }
    if (chargeWeight && (chargeWeight.length !== radii.length || !chargeWeight.every(value => Number.isFinite(value) && value >= 0))) {
      throw new Error("A sphere's charge weight must be finite and nonnegative, one per sphere.");
    }
    if (settings.equatorial && (settings.equatorial.length !== radii.length ||
        !settings.equatorial.every(k => Number.isFinite(k) && k >= 0))) {
      throw new Error("Expected one finite nonnegative equatorial stiffness per sphere.");
    }
    const depth = settings.depthStiffness ?? 0;
    const validAxis = (axis: readonly [number, number, number]): boolean => Math.abs(Math.hypot(...axis) - 1) < 1e-12;
    if (!(Number.isFinite(depth) && depth >= 0) || (depth > 0 && !(settings.depthAxis && validAxis(settings.depthAxis)))) {
      throw new Error("Depth restraint requires nonnegative stiffness and a unit axis.");
    }
    if (gravityWeight && (gravityWeight.length !== radii.length || !gravityWeight.every(value => Number.isFinite(value) && value >= 0))) {
      throw new Error("A sphere's gravity weight must be finite and nonnegative, one per sphere.");
    }
    if (polarity) {
      if (polarity.vertical.length !== radii.length || !polarity.vertical.every(value => Number.isFinite(value) && value >= -1 && value <= 1)) {
        throw new Error("Per-sphere vertical polarity must be finite in [-1, 1], one per sphere.");
      }
      if (polarity.outward.length !== radii.length || !polarity.outward.every(value => Number.isFinite(value) && value >= 0 && value <= 1)) {
        throw new Error("Per-sphere outward polarity must be finite in [0, 1], one per sphere.");
      }
      if (!(Number.isFinite(polarity.verticalStiffness) && polarity.verticalStiffness >= 0
        && Number.isFinite(polarity.verticalSpan) && polarity.verticalSpan >= 0
        && Number.isFinite(polarity.outwardCoeff) && polarity.outwardCoeff >= 0
        && Number.isFinite(polarity.outwardRadius) && polarity.outwardRadius > 0
        && Number.isFinite(polarity.gravityYScale) && polarity.gravityYScale > 0 && polarity.gravityYScale <= 1)) {
        throw new Error("Polarity field constants must be finite, nonnegative, with positive outward radius and gravityYScale in (0, 1].");
      }
      if (polarity.verticalSpans && (polarity.verticalSpans.length !== radii.length || !polarity.verticalSpans.every(value => Number.isFinite(value) && value >= 0))) {
        throw new Error("Per-sphere vertical polarity spans must be finite and nonnegative, one per sphere.");
      }
      if (polarity.verticalWeights && (polarity.verticalWeights.length !== radii.length || !polarity.verticalWeights.every(value => Number.isFinite(value) && value >= 0))) {
        throw new Error("Per-sphere vertical polarity weights must be finite and nonnegative, one per sphere.");
      }
      if (polarity.gravityYScales && (polarity.gravityYScales.length !== radii.length || !polarity.gravityYScales.every(value => Number.isFinite(value) && value > 0 && value <= 1))) {
        throw new Error("Per-sphere vertical gravity scales must be finite in (0, 1], one per sphere.");
      }
      if (polarity.outwardRadii && (polarity.outwardRadii.length !== radii.length || !polarity.outwardRadii.every(value => Number.isFinite(value) && value > 0))) {
        throw new Error("Per-sphere outward polarity radii must be finite and positive, one per sphere.");
      }
      if (polarity.outwardWeights && (polarity.outwardWeights.length !== radii.length || !polarity.outwardWeights.every(value => Number.isFinite(value) && value >= 0))) {
        throw new Error("Per-sphere outward polarity weights must be finite and nonnegative, one per sphere.");
      }
      if (polarity.directedEdges) {
        for (const edge of polarity.directedEdges) {
          if (!(Number.isInteger(edge.up) && edge.up >= 0 && edge.up < radii.length
            && Number.isInteger(edge.down) && edge.down >= 0 && edge.down < radii.length
            && edge.up !== edge.down)) {
            throw new Error("A directed vertical hinge needs two distinct valid sphere indices.");
          }
          if (!(Number.isFinite(edge.height) && edge.height >= 0 && Number.isFinite(edge.strength) && edge.strength >= 0)) {
            throw new Error("A directed vertical hinge needs finite nonnegative height and strength.");
          }
        }
      }
      if (polarity.componentBuoyancyStiffness !== undefined && !(Number.isFinite(polarity.componentBuoyancyStiffness) && polarity.componentBuoyancyStiffness >= 0)) {
        throw new Error("Component buoyancy stiffness must be finite and nonnegative.");
      }
    }
    for (const value of [settings.charge, settings.gravity, settings.collisionGap, settings.collisionStiffness, settings.tether, settings.approximation]) {
      if (!(Number.isFinite(value) && value >= 0)) throw new Error("The field's constants must be finite and nonnegative.");
    }
    for (const spring of springs) {
      if (!(spring.rest > 0 && Number.isFinite(spring.rest) && spring.strength >= 0 && Number.isFinite(spring.strength))) throw new Error("A spring needs a positive rest length and a nonnegative strength.");
      if (![spring.a, spring.b].every(index => Number.isInteger(index) && index >= 0 && index < radii.length)) throw new Error("A spring needs two valid sphere indices.");
    }
    for (const lift of lifts) {
      if (!(Number.isFinite(lift.height) && lift.line > 0 && Number.isFinite(lift.line) && Number.isFinite(lift.strength) && lift.strength >= 0)) throw new Error("A lift needs a finite height, a positive line and a finite nonnegative strength.");
      const ends = [lift.m, lift.h, lift.p];
      if (!ends.every(index => Number.isInteger(index) && index >= 0 && index < radii.length) || new Set(ends).size !== 3) throw new Error("A lift needs three distinct valid sphere indices.");
    }
    for (const { members, reach, strength } of gathers) {
      if (!(members.length > 1 && new Set(members).size === members.length && members.every(index => Number.isInteger(index) && index >= 0 && index < radii.length))) throw new Error("A gathering needs two or more distinct valid sphere indices.");
      if (!(Number.isFinite(reach) && reach >= 0 && Number.isFinite(strength) && strength >= 0)) throw new Error("A gathering needs a finite nonnegative reach and strength.");
    }
    const separation = settings.componentSeparation ?? 0;
    if (!Number.isFinite(separation) || separation < 0 || separation > 1) throw new Error("Component separation must be between zero and one.");
    this.springStiffness = new Float64Array(radii.length);
    for (const spring of springs) {
      // Each spring's radial stiffness is half its strength; the Laplacian's largest eigenvalue is bounded by twice
      // the greatest incident stiffness. Transverse spring curvature is smaller, possibly negative.
      this.springStiffness[spring.a] += spring.strength;
      this.springStiffness[spring.b] += spring.strength;
    }
    this.scratch = this.scratchFor();
  }

  /** How many spheres the field holds. */
  get count(): number {
    return this.radii.length;
  }

  /** How hard two spheres closer than their clearance push apart: the field's stiffness, times the softer one's softness. */
  private contactStiffness(i: number, j: number): number {
    const stiffness = this.settings.collisionStiffness, softness = this.softness;
    return softness ? stiffness * Math.min(softness[i], softness[j]) : stiffness;
  }

  /**
   * Write the forces at these positions into `out` and return the energy, with the overlaps found; the tether pulls toward
   * `anchor`, with the field's own strength unless another is given.
   */
  forces(x: Float64Array, out: Float64Array, anchor?: Float64Array, tether = this.settings.tether, tetherPerSphere?: Float64Array): FieldReading {
    const evaluation = this.begin(x, out, anchor, tether, tetherPerSphere);
    evaluation.step(0, this.count);
    return evaluation.finish();
  }

  /**
   * Begin an evaluation at these positions, to be summed in steps and finished, writing its forces into `out`; the tether
   * pulls toward `anchor`, with the field's own strength unless another is given (a motion that has settled holds harder,
   * 2026-11-19), or per sphere when `tetherPerSphere` is supplied (2026-12-01). The springs are summed and the tree built
   * here. The positions and the anchor must not change until it finishes. A field holds one evaluation at a time:
   * beginning another, or calling `forces`, ends this one, whose steps then refuse to go on rather than read scratch the
   * later one has written.
   */
  begin(x: Float64Array, out: Float64Array, anchor?: Float64Array, tether = this.settings.tether, tetherPerSphere?: Float64Array): FieldEvaluation {
    const progress = this.start(x, out, anchor, false, this.scratch, tether, tetherPerSphere);
    this.current = progress;
    const own = (): void => {
      if (this.current !== progress) throw new Error("A later evaluation of this field has begun; this one cannot go on.");
    };
    return {
      step: (from, to) => { own(); this.advance(progress, from, to); },
      finish: () => { own(); this.current = null; return this.complete(progress); }
    };
  }

  private scratchFor(): Scratch {
    const n = this.count, approximate = this.settings.approximation > 0;
    return {
      stiffness: new Float64Array(n),
      tree: approximate ? new SphereOctree(this.radii, undefined, this.chargeWeight) : null,
      found: new Int32Array(approximate ? n : 0),
      push: new Float64Array(approximate ? 3 * n : 0),
      pushStiffness: new Float64Array(approximate ? n : 0)
    };
  }

  /** An evaluation's first step: check the arrays, clear the forces, sum the springs and build the tree. */
  private start(x: Float64Array, out: Float64Array, anchor: Float64Array | undefined, measureEnergy: boolean, scratch: Scratch, tether: number, tetherPerSphere?: Float64Array): Progress {
    const n = this.count;
    if (!(Number.isFinite(tether) && tether >= 0)) throw new Error("The tether's strength must be finite and nonnegative.");
    if (tetherPerSphere && (tetherPerSphere.length !== n || !tetherPerSphere.every(value => Number.isFinite(value) && value >= 0))) {
      throw new Error("Per-sphere tether strengths must be finite and nonnegative, one per sphere.");
    }
    if (x.length !== 3 * n || out.length !== 3 * n || (anchor && anchor.length !== 3 * n)) throw new Error("Positions, forces and anchors must hold three numbers per sphere.");
    if (!x.every(Number.isFinite) || (anchor && !anchor.every(Number.isFinite))) throw new Error("The spatial field needs finite positions and anchors.");
    out.fill(0);
    scratch.stiffness.set(this.springStiffness);
    let energy = 0;
    for (const spring of this.springs) {
      const a = 3 * spring.a, b = 3 * spring.b;
      let dx = x[b] - x[a], dy = x[b + 1] - x[a + 1], dz = x[b + 2] - x[a + 2];
      const r = Math.hypot(dx, dy, dz), stretch = r - spring.rest;
      if (measureEnergy) energy += spring.strength * stretch * stretch / 4;
      if (r === 0) {
        const low = Math.min(spring.a, spring.b), unit = this.direction(low, Math.max(spring.a, spring.b));
        const sign = spring.a === low ? -1 : 1;
        dx = sign * unit.x; dy = sign * unit.y; dz = sign * unit.z;
      }
      // Half the pull on each end, along the line between them: equal and opposite.
      const k = spring.strength * stretch / (2 * (r || 1));
      out[a] += k * dx; out[a + 1] += k * dy; out[a + 2] += k * dz;
      out[b] -= k * dx; out[b + 1] -= k * dy; out[b + 2] -= k * dz;
    }
    // The lifts: the slope of strength/2 · q², q = a·b / line − height, a the hub's way to the member and b the parent's
    // way to the hub. The member is pulled along b, the parent along a, the hub along their difference, each over the
    // line. The stiffness bound at each is the square of its slope's length and twice |q| over the line for the bend of
    // the product a·b (2026-12-02).
    for (const lift of this.lifts) {
      const m = 3 * lift.m, h = 3 * lift.h, p = 3 * lift.p, line = lift.line;
      const ax = x[m] - x[h], ay = x[m + 1] - x[h + 1], az = x[m + 2] - x[h + 2], bx = x[h] - x[p], by = x[h + 1] - x[p + 1], bz = x[h + 2] - x[p + 2];
      const q = (ax * bx + ay * by + az * bz) / line - lift.height;
      if (measureEnergy) energy += lift.strength * q * q / 2;
      const k = lift.strength * q / line;
      out[m] -= k * bx; out[m + 1] -= k * by; out[m + 2] -= k * bz;
      out[h] += k * (bx - ax); out[h + 1] += k * (by - ay); out[h + 2] += k * (bz - az);
      out[p] += k * ax; out[p + 1] += k * ay; out[p + 2] += k * az;
      const a2 = (ax * ax + ay * ay + az * az) / (line * line), b2 = (bx * bx + by * by + bz * bz) / (line * line), bend = 2 * Math.abs(q) / line;
      const d2 = ((ax - bx) ** 2 + (ay - by) ** 2 + (az - bz) ** 2) / (line * line);
      scratch.stiffness[lift.m] += lift.strength * (b2 + bend); scratch.stiffness[lift.h] += lift.strength * (d2 + 2 * bend); scratch.stiffness[lift.p] += lift.strength * (a2 + bend);
    }
    // The slope of a gathering's energy: each member's own pull toward the middle, less the mean of them all.
    for (const { members, reach, strength } of this.gathers) {
      const count = members.length;
      let cx = 0, cy = 0, cz = 0, mx = 0, my = 0, mz = 0;
      for (const i of members) { cx += x[3 * i] / count; cy += x[3 * i + 1] / count; cz += x[3 * i + 2] / count; }
      for (const i of members) {
        const dx = x[3 * i] - cx, dy = x[3 * i + 1] - cy, dz = x[3 * i + 2] - cz, d = Math.hypot(dx, dy, dz), past = d - reach;
        if (past <= 0) continue;
        // The energy bends by no more than its strength, and taking off the mean adds nothing.
        scratch.stiffness[i] += strength;
        if (measureEnergy) energy += strength * past * past / 2;
        const k = strength * past / d;
        out[3 * i] -= k * dx; out[3 * i + 1] -= k * dy; out[3 * i + 2] -= k * dz;
        mx += k * dx / count; my += k * dy / count; mz += k * dz / count;
      }
      for (const i of members) { out[3 * i] += mx; out[3 * i + 1] += my; out[3 * i + 2] += mz; }
    }
    // A one-sided vertical hinge acts only below the requested rise.
    const directedEdges = this.polarity?.directedEdges;
    if (directedEdges) {
      for (const edge of directedEdges) {
        if (!(edge.strength > 0) || edge.height === 0) continue;
        const u = 3 * edge.up, d = 3 * edge.down;
        const rise = x[u + 1] - x[d + 1];
        const q = edge.height - rise;
        if (q <= 0) continue;
        if (measureEnergy) energy += 0.5 * edge.strength * q * q;
        const force = edge.strength * q;
        out[u+1] += force;
        out[d+1] -= force;
        const curv = 2 * edge.strength;
        scratch.stiffness[edge.up] += curv;
        scratch.stiffness[edge.down] += curv;
      }
    }
    const belt = this.settings.equatorial;
    if (belt) {
      for (let i = 0; i < belt.length; i++) {
        if (!belt[i]) continue;
        const j = 3*i + 1;
        out[j] -= belt[i] * x[j];
        if (measureEnergy) energy += .5 * belt[i] * x[j] * x[j];
        scratch.stiffness[i] += 2 * belt[i];
      }
    }
    // Weighted variance is translation invariant. Its centroid derivative cancels in the sum.
    // Accumulate in the same per-body stiffness rows as springs, before mass scaling and tree work.
    const { depthAxis, depthStiffness } = this.settings;
    if (depthAxis && depthStiffness) {
      const [a, b, c] = depthAxis;
      const depth = (i: number): number => a*x[3*i] + b*x[3*i+1] + c*x[3*i+2];
      for (const group of this.groups()) {
        if (group.length < 2) continue;
        let sum = 0, weight = 0;
        for (const i of group) {
          const w = this.gravityWeight?.[i] ?? 1;
          weight += w;
          sum += w * depth(i);
        }
        if (!weight) continue;
        const mean = sum / weight;
        for (const i of group) {
          const k = depthStiffness * (this.gravityWeight?.[i] ?? 1);
          const delta = depth(i) - mean, force = k * delta;
          if (measureEnergy) energy += .5 * force * delta;
          out[3*i] -= force * a;
          out[3*i+1] -= force * b;
          out[3*i+2] -= force * c;
          scratch.stiffness[i] += 2 * k;
        }
      }
    }
    const { charge, collisionStiffness } = this.settings;
    const range = this.settings.chargeRange > 0 ? this.settings.chargeRange : Infinity;
    // The repulsion's energy is -charge·ln r beyond one unit and linear inside it, so its force stays charge at most;
    // with a bounded reach it is offset to meet zero at the bound.
    const offset = Number.isFinite(range) && range > 1 ? charge * Math.log(range) : 0;
    if (scratch.tree && (charge > 0 || collisionStiffness > 0)) scratch.tree.build(x);
    return { x, out, anchor, tether, tetherPerSphere, measureEnergy, scratch, range, offset, next: 0, energy, pushEnergy: 0, overlaps: 0, worstOverlap: 0, greatest: 0 };
  }

  /** Sum the next run of spheres, from `from` up to `to`. */
  private advance(progress: Progress, from: number, to: number): void {
    if (!(Number.isInteger(from) && Number.isInteger(to) && from === progress.next && to >= from && to <= this.count)) {
      throw new Error(`An evaluation's next step begins at sphere ${progress.next} and ends at ${this.count} at the most.`);
    }
    if (progress.scratch.tree) this.stepThroughTree(progress, progress.scratch.tree, from, to);
    else this.stepExactly(progress, from, to);
    progress.next = to;
  }

  /** The exact sum over the pairs whose lower sphere is from `from` up to `to`, each pair once, with every sphere above it. */
  private stepExactly(progress: Progress, from: number, to: number): void {
    const n = this.count, { x, out, measureEnergy, range, offset } = progress, pairStiffness = progress.scratch.stiffness;
    const { charge, collisionGap, collisionStiffness } = this.settings;
    const range2 = range * range;
    let { energy, overlaps, worstOverlap, greatest: greatestStiffness } = progress;
    const mass = this.mass, chargeWeight = this.chargeWeight;
    if (charge === 0 && collisionStiffness === 0) {
      // With neither pair interaction enabled, only the already summed springs contribute stiffness.
      for (let i = from; i < to; i++) greatestStiffness = Math.max(greatestStiffness, mass ? pairStiffness[i] / mass[i] : pairStiffness[i]);
      progress.greatest = greatestStiffness;
      return;
    }
    for (let i = from; i < to; i++) {
      const a = 3 * i, ax = x[a], ay = x[a + 1], az = x[a + 2], radius = this.radii[i], wi = chargeWeight ? chargeWeight[i] : 1;
      // Each pair visits this end in the same order; keep its sum in registers instead of writing the array each time.
      let fx = out[a], fy = out[a + 1], fz = out[a + 2];
      let stiffness = pairStiffness[i];
      for (let j = i + 1; j < n; j++) {
        const b = 3 * j;
        let dx = ax - x[b], dy = ay - x[b + 1], dz = az - x[b + 2];
        let r2 = dx * dx + dy * dy + dz * dz;
        if (r2 === 0) {
          const unit = this.direction(i, j);
          dx = unit.x * 1e-9; dy = unit.y * 1e-9; dz = unit.z * 1e-9; r2 = 1e-18;
        }
        const r = Math.sqrt(r2);
        let radialStiffness = 0;
        const pairWeight = chargeWeight ? wi * chargeWeight[j] : 1;
        if (r2 < range2 && charge > 0 && pairWeight > 0) {
          const q = charge * pairWeight;
          if (measureEnergy) energy += pairWeight * (range <= 1 ? charge * (range - r) : r >= 1 ? offset - charge * Math.log(r) : charge * (1 - r) + offset);
          const k = q / (r < 1 ? r : r2);
          fx += k * dx; fy += k * dy; fz += k * dz;
          out[b] -= k * dx; out[b + 1] -= k * dy; out[b + 2] -= k * dz;
          // The capped force below one unit is constant radially; beyond it the positive radial curvature is q/r².
          // Transverse repulsion curvature is negative and cannot increase this upper bound.
          if (r >= 1) radialStiffness += q / r2;
        }
        const clearance = radius + this.radii[j] + collisionGap;
        if (r < clearance && collisionStiffness > 0) {
          const shortfall = clearance - r, contact = this.contactStiffness(i, j);
          overlaps++;
          if (shortfall > worstOverlap) worstOverlap = shortfall;
          if (measureEnergy) energy += contact * shortfall * shortfall / 2;
          const k = contact * shortfall / r;
          fx += k * dx; fy += k * dy; fz += k * dz;
          out[b] -= k * dx; out[b + 1] -= k * dy; out[b + 2] -= k * dz;
          radialStiffness += contact;
        }
        stiffness += 2 * radialStiffness;
        pairStiffness[j] += 2 * radialStiffness;
      }
      out[a] = fx; out[a + 1] = fy; out[a + 2] = fz;
      // A heavy sphere's stiffness counts per unit of its mass: what bounds the step is how fast it can swing.
      greatestStiffness = Math.max(greatestStiffness, mass ? stiffness / mass[i] : stiffness);
    }
    progress.energy = energy; progress.overlaps = overlaps; progress.worstOverlap = worstOverlap; progress.greatest = greatestStiffness;
  }

  /**
   * The overlaps of the spheres from `from` up to `to` and the repulsion on them, through the octree.
   *
   * Every pair closer than its clearance is found through the tree, each sphere's search reaching as far as its own radius,
   * a cell's largest radius and the gap, and is summed from its lower sphere in the exact loop's order of pairs, so that
   * the overlaps and, without repulsion, every force are the exact loop's to the last digit. The repulsion on each sphere
   * is a walk of the tree: a cell wholly beyond the reach is skipped; a cell that does not hold the sphere, lies wholly
   * within the reach and whose box's largest side is less than the approximation times its distance pushes as all its
   * spheres would from their centre of charge; any other cell is opened, a leaf to its spheres one by one, so that a
   * sphere never pushes itself, two at one point part as the exact loop parts them, and the reach cuts sphere by sphere
   * wherever a cell straddles it. A sphere's stiffness counts a cell taken whole as its spheres at its centre. The
   * repulsion is kept apart from the overlaps' forces until the evaluation finishes, and each pair's energy is counted
   * from both of its ends and halved, so that no number depends on how the spheres were divided between steps.
   */
  private stepThroughTree(progress: Progress, tree: SphereOctree, from: number, to: number): void {
    const { x, out, measureEnergy, range, offset, scratch } = progress, { stiffness: stiffnessOf, found, push, pushStiffness } = scratch;
    const { charge, collisionGap, collisionStiffness, approximation } = this.settings;
    if (collisionStiffness > 0) {
      let { energy, overlaps, worstOverlap } = progress;
      for (let i = from; i < to; i++) {
        const a = 3 * i, ax = x[a], ay = x[a + 1], az = x[a + 2], radius = this.radii[i];
        const near = tree.touching(ax, ay, az, radius, collisionGap, found);
        let later = 0;
        for (let k = 0; k < near; k++) if (found[k] > i) found[later++] = found[k];
        if (!later) continue;
        found.subarray(0, later).sort();
        let fx = out[a], fy = out[a + 1], fz = out[a + 2], stiffness = stiffnessOf[i];
        for (let k = 0; k < later; k++) {
          const j = found[k], b = 3 * j;
          let dx = ax - x[b], dy = ay - x[b + 1], dz = az - x[b + 2];
          let r2 = dx * dx + dy * dy + dz * dz;
          if (r2 === 0) {
            const unit = this.direction(i, j);
            dx = unit.x * 1e-9; dy = unit.y * 1e-9; dz = unit.z * 1e-9; r2 = 1e-18;
          }
          const r = Math.sqrt(r2), clearance = radius + this.radii[j] + collisionGap;
          if (r < clearance) {
            const shortfall = clearance - r, contact = this.contactStiffness(i, j);
            overlaps++;
            if (shortfall > worstOverlap) worstOverlap = shortfall;
            if (measureEnergy) energy += contact * shortfall * shortfall / 2;
            const k2 = contact * shortfall / r;
            fx += k2 * dx; fy += k2 * dy; fz += k2 * dz;
            out[b] -= k2 * dx; out[b + 1] -= k2 * dy; out[b + 2] -= k2 * dz;
            stiffness += 2 * contact;
            stiffnessOf[j] += 2 * contact;
          }
        }
        out[a] = fx; out[a + 1] = fy; out[a + 2] = fz;
        stiffnessOf[i] = stiffness;
      }
      progress.energy = energy; progress.overlaps = overlaps; progress.worstOverlap = worstOverlap;
    }
    if (charge > 0) {
      const theta2 = approximation * approximation, range2 = range * range, bounded = Number.isFinite(range);
      const potentialAt = (r: number): number => range <= 1 ? charge * (range - r) : r >= 1 ? offset - charge * Math.log(r) : charge * (1 - r) + offset;
      const { order, start, end, next, centreX, centreY, centreZ, width, cellWeight } = tree, cells = tree.cellCount;
      const chargeWeight = this.chargeWeight;
      let pushEnergy = progress.pushEnergy;
      // The spheres in the tree's order, so that one sphere's walk finds the cells the last one read still near at hand.
      for (let p = from; p < to; p++) {
        const i = order[p], a = 3 * i, ax = x[a], ay = x[a + 1], az = x[a + 2], wi = chargeWeight ? chargeWeight[i] : 1;
        let fx = 0, fy = 0, fz = 0, stiffness = 0, potential = 0;
        if (wi > 0) for (let c = 0; c < cells;) {
          const after = next[c], first = start[c], last = end[c];
          if (bounded && tree.nearest2(c, ax, ay, az) >= range2) { c = after; continue; }
          if (p < first || p >= last) {
            const dx = ax - centreX[c], dy = ay - centreY[c], dz = az - centreZ[c], d2 = dx * dx + dy * dy + dz * dz;
            // Only a cell eligible to be taken whole needs its farthest corner checked against the reach.
            if (width[c] * width[c] < theta2 * d2 && (!bounded || tree.farthest2(c, ax, ay, az) < range2)) {
              const weightSum = cellWeight[c];
              if (d2 < range2 && weightSum > 0) {
                const pairW = wi * weightSum, d = Math.sqrt(d2), k = pairW * charge / (d < 1 ? d : d2);
                fx += k * dx; fy += k * dy; fz += k * dz;
                if (d >= 1) stiffness += pairW * charge / d2;
                if (measureEnergy) potential += pairW * potentialAt(d);
              }
              c = after;
              continue;
            }
          }
          if (after === c + 1) {
            for (let q = first; q < last; q++) {
              if (q === p) continue;
              const j = order[q], wj = chargeWeight ? chargeWeight[j] : 1;
              if (!(wj > 0)) continue;
              const b = 3 * j;
              let dx = ax - x[b], dy = ay - x[b + 1], dz = az - x[b + 2];
              let r2 = dx * dx + dy * dy + dz * dz;
              if (r2 === 0) {
                // The exact loop's parting: the lower index goes the given way and the higher the other.
                const unit = this.direction(Math.min(i, j), Math.max(i, j)), side = i < j ? 1e-9 : -1e-9;
                dx = unit.x * side; dy = unit.y * side; dz = unit.z * side; r2 = 1e-18;
              }
              if (r2 >= range2) continue;
              const pairW = wi * wj, r = Math.sqrt(r2), k = pairW * charge / (r < 1 ? r : r2);
              fx += k * dx; fy += k * dy; fz += k * dz;
              if (r >= 1) stiffness += pairW * charge / r2;
              if (measureEnergy) potential += pairW * potentialAt(r);
            }
          }
          c++;
        }
        push[a] = fx; push[a + 1] = fy; push[a + 2] = fz;
        pushStiffness[i] = 2 * stiffness;
        if (measureEnergy) pushEnergy += potential / 2;
      }
      progress.pushEnergy = pushEnergy;
    }
  }

  /** An evaluation's last step: add the approximated repulsion, gravity and the tether, check every number, and read it. */
  private complete(progress: Progress): FieldReading {
    if (progress.next !== this.count) throw new Error("An evaluation must sum every sphere before it finishes.");
    const { x, out, anchor, tether, tetherPerSphere, measureEnergy, scratch } = progress, { charge, gravity } = this.settings;
    let energy = progress.energy, greatestStiffness = progress.greatest;
    const overlaps = progress.overlaps, worstOverlap = progress.worstOverlap;
    if (scratch.tree) {
      if (charge > 0) for (let k = 0; k < out.length; k++) out[k] += scratch.push[k];
      energy += progress.pushEnergy;
      for (let i = 0; i < this.count; i++) {
        const stiffness = scratch.stiffness[i] + (charge > 0 ? scratch.pushStiffness[i] : 0);
        greatestStiffness = Math.max(greatestStiffness, this.mass ? stiffness / this.mass[i] : stiffness);
      }
    }
    const polarity = this.polarity;
    const gravityYScale = polarity?.gravityYScale ?? 1;
    let gravityStiffness = gravity;
    if (gravity > 0) {
      const separation = this.settings.componentSeparation ?? 0;
      const gWeight = this.gravityWeight;
      if (gWeight) {
        gravityStiffness = 0;
        for (let i = 0; i < this.count; i++) {
          const gi = gravity * gWeight[i] / (this.mass ? this.mass[i] : 1);
          if (gi > gravityStiffness) gravityStiffness = gi;
        }
      }
      if (separation === 0 && gravityYScale === 1 && !polarity?.gravityYScales) {
        if (gWeight) {
          for (let i = 0; i < this.count; i++) {
            const g = gravity * gWeight[i], a = 3 * i;
            for (let k = a; k < a + 3; k++) {
              if (measureEnergy) energy += g * x[k] * x[k] / 2;
              out[k] -= g * x[k];
            }
          }
        } else {
          for (let k = 0; k < x.length; k++) {
            if (measureEnergy) energy += gravity * x[k] * x[k] / 2;
            out[k] -= gravity * x[k];
          }
        }
      } else {
        const commonCoeff = gravity * (1 - separation);
        const yScales = polarity?.gravityYScales;
        for (const group of this.groups()) {
          let weightSum = 0;
          if (gWeight) for (const i of group) weightSum += gWeight[i];
          else weightSum = group.length;
          if (!(weightSum > 0)) continue;
          const groupYScale = yScales ? yScales[group[0]] : gravityYScale;
          for (let axis = 0; axis < 3; axis++) {
            const localScale = axis === 1 ? groupYScale : 1;
            let mean = 0;
            for (const i of group) mean += (gWeight ? gWeight[i] : 1) * x[3 * i + axis];
            mean /= weightSum;
            if (measureEnergy) energy += weightSum * commonCoeff * mean * mean / 2;
            for (const i of group) {
              const w = gWeight ? gWeight[i] : 1, g = gravity * w * localScale;
              const k = 3 * i + axis, local = x[k] - mean;
              out[k] -= g * local + w * commonCoeff * mean;
              if (measureEnergy) energy += g * local * local / 2;
            }
          }
        }
      }
    }
    let polarityStiffness = 0;
    if (polarity && (polarity.verticalStiffness > 0 || polarity.outwardCoeff > 0)) {
      const gWeight = this.gravityWeight;
      const vStiff = polarity.verticalStiffness;
      const vSpan = polarity.verticalSpan;
      const vSpans = polarity.verticalSpans;
      const vWeights = polarity.verticalWeights;
      const oCoeff = polarity.outwardCoeff;
      const oRadius = polarity.outwardRadius;
      const oRadii = polarity.outwardRadii;
      const oWeights = polarity.outwardWeights;
      const groups = this.groups();
      // Inter-component vertical buoyancy (2026-12-08): when explicitly enabled (`componentBuoyancyStiffness > 0`)
      // on multi-node components (`group.length >= 2`), anchor each polarized component's gravity-weighted Y
      // centroid relative to the scene center by its mean polarity `pBar_c`. Single-node isolates and neutral
      // nodes (`vertical[i] === 0`) remain strictly untouched; strictly conservative, exact global zero net force,
      // and 0% internal wire stretch.
      const buoyStiff = polarity.componentBuoyancyStiffness ?? 0;
      if (buoyStiff > 0 && vSpan > 0 && groups.length >= 2) {
        const compList: Array<{ polarized: number[]; weight: number; yBar: number; pBar: number; k: number }> = [];
        let totalW = 0;
        let sceneY = 0;
        for (const group of groups) {
          if (group.length < 2) continue;
          let wSum = 0;
          let ySum = 0;
          let pSum = 0;
          const polarized: number[] = [];
          for (const i of group) {
            const pi = polarity.vertical[i];
            if (pi === 0) continue;
            const w = gWeight ? gWeight[i] : 1;
            if (!(w > 0)) continue;
            polarized.push(i);
            wSum += w;
            ySum += w * x[3 * i + 1];
            pSum += w * pi;
          }
          if (polarized.length === 0 || !(wSum > 0)) continue;
          const yBar = ySum / wSum;
          const pBar = pSum / wSum;
          const k = buoyStiff * wSum * Math.abs(pBar);
          compList.push({ polarized, weight: wSum, yBar, pBar, k });
          totalW += wSum;
          sceneY += ySum;
        }
        if (compList.length >= 2 && totalW > 0) {
          sceneY /= totalW;
          let sumG = 0;
          let sumK = 0;
          const gVals = new Float64Array(compList.length);
          for (let c = 0; c < compList.length; c++) {
            const comp = compList[c];
            if (!(comp.k > 0)) continue;
            const err = (comp.yBar - sceneY) - vSpan * comp.pBar;
            if (measureEnergy) energy += 0.5 * comp.k * err * err;
            const gc = -comp.k * err;
            gVals[c] = gc;
            sumG += gc;
            sumK += comp.k;
          }
          if (sumK > 0) {
            const meanShift = sumG / totalW;
            const globalCurv = sumK / totalW;
            for (let c = 0; c < compList.length; c++) {
              const comp = compList[c];
              const accel = gVals[c] / comp.weight - meanShift;
              const curv = comp.k / comp.weight + globalCurv;
              for (const i of comp.polarized) {
                const w = gWeight ? gWeight[i] : 1;
                out[3 * i + 1] += accel * w;
                const perMass = (curv * w) / (this.mass ? this.mass[i] : 1);
                if (perMass > polarityStiffness) polarityStiffness = perMass;
              }
            }
          }
        }
      }
      for (const group of groups) {
        if (group.length < 2) continue;
        const invN = 1 / group.length;
        if (vStiff > 0) {
          let polarizedCount = 0;
          let meanY = 0;
          for (const i of group) {
            if (polarity.vertical[i] !== 0) {
              meanY += x[3 * i + 1];
              polarizedCount++;
            }
          }
          if (polarizedCount >= 2) {
            meanY /= polarizedCount;
            let sumFy = 0;
            let maxPerMass = 0;
            let sumK = 0;
            for (const i of group) {
              const pi = polarity.vertical[i];
              if (pi === 0) continue;
              const w = gWeight ? gWeight[i] : 1;
              const sw = vWeights ? vWeights[i] : 1;
              const ki = vStiff * w * sw * Math.abs(pi);
              if (!(ki > 0)) continue;
              const span = vSpans ? vSpans[i] : vSpan;
              const err = (x[3 * i + 1] - meanY) - span * pi;
              if (measureEnergy) energy += 0.5 * ki * err * err;
              const fy = -ki * err;
              out[3 * i + 1] += fy;
              sumFy += fy;
              sumK += ki;
              const perMass = ki / (this.mass ? this.mass[i] : 1);
              if (perMass > maxPerMass) maxPerMass = perMass;
            }
            if (sumFy !== 0) {
              const meanFy = sumFy / polarizedCount;
              for (const i of group) {
                if (polarity.vertical[i] !== 0) out[3 * i + 1] -= meanFy;
              }
            }
            const compStiff = this.mass ? maxPerMass + sumK / polarizedCount : maxPerMass;
            if (compStiff > polarityStiffness) polarityStiffness = compStiff;
          }
        }
        if (oCoeff > 0) {
          let cx = 0, cz = 0;
          for (const i of group) { cx += x[3 * i]; cz += x[3 * i + 2]; }
          cx *= invN; cz *= invN;
          let sumPx = 0, sumPz = 0;
          let maxCurvPerMass = 0;
          let sumCurv = 0;
          for (const i of group) {
            const oi = polarity.outward[i];
            if (!(oi > 0)) continue;
            const w = gWeight ? gWeight[i] : 1;
            const sw = oWeights ? oWeights[i] : 1;
            const alpha = oCoeff * w * sw * oi;
            if (!(alpha > 0)) continue;
            const wall = oRadii ? oRadii[i] : oRadius;
            const eps = OUTWARD_SMOOTH_RATIO * wall;
            const dx = x[3 * i] - cx, dz = x[3 * i + 2] - cz;
            const rho = Math.hypot(dx, dz, eps);
            if (rho < wall) {
              const d = wall - rho;
              if (measureEnergy) energy += 0.5 * alpha * d * d;
              const q = (alpha * d) / rho;
              const px = q * dx, pz = q * dz;
              out[3 * i] += px;
              out[3 * i + 2] += pz;
              sumPx += px;
              sumPz += pz;
              // Exact tight spectral bound on the 2D Hessian of 0.5 * alpha * (wall - rho)^2 for rho < wall:
              // |lambda_tan| = alpha * (wall / rho - 1) and |lambda_rad| <= alpha * max(1, wall / rho - 1).
              // With eps = 0.12 * wall, origin curvature stays <= 7.33 * alpha and drops to alpha once rho >= 0.5 * wall.
              const curv = alpha * Math.max(1, wall / rho - 1);
              sumCurv += curv;
              const perMass = curv / (this.mass ? this.mass[i] : 1);
              if (perMass > maxCurvPerMass) maxCurvPerMass = perMass;
            }
          }
          if (sumPx !== 0 || sumPz !== 0) {
            const meanPx = sumPx * invN, meanPz = sumPz * invN;
            for (const i of group) {
              out[3 * i] -= meanPx;
              out[3 * i + 2] -= meanPz;
            }
          }
          const outStiff = this.mass ? maxCurvPerMass + sumCurv * invN : maxCurvPerMass;
          if (outStiff > polarityStiffness) polarityStiffness = outStiff;
        }
      }
    }
    let tetherStiffness = 0;
    if (anchor) {
      if (tetherPerSphere) {
        for (let i = 0; i < this.count; i++) {
          const ti = tetherPerSphere[i];
          if (!(ti > 0)) continue;
          const a = 3 * i;
          for (let k = a; k < a + 3; k++) {
            const pull = anchor[k] - x[k];
            if (measureEnergy) energy += ti * pull * pull / 2;
            out[k] += ti * pull;
          }
          const perMass = this.mass ? ti / this.mass[i] : ti;
          if (perMass > tetherStiffness) tetherStiffness = perMass;
        }
      } else if (tether > 0) {
        for (let k = 0; k < x.length; k++) {
          const pull = anchor[k] - x[k];
          if (measureEnergy) energy += tether * pull * pull / 2;
          out[k] += tether * pull;
        }
        tetherStiffness = tether;
      }
    }
    // Component gravity has eigenvalues g internally and g * (1 - separation) in translation: g still bounds both, and
    // per unit of a heavy sphere's mass they are less. Polarity adds max(verticalStiff, outwardCurvature) per mass.
    const stiffness = greatestStiffness + gravityStiffness + polarityStiffness + tetherStiffness;
    if (!out.every(Number.isFinite) || !Number.isFinite(stiffness)) throw new Error("The spatial field produced non-finite forces or stiffness.");
    if (measureEnergy) return { energy, stiffness, overlaps, worstOverlap };
    // The browser asks how far the picture moved, not for its potential energy. Retain the sampled positions so a
    // later energy read is still this reading, computed by the very same field evaluation and cached once.
    const positions = x.slice(), anchors = anchor?.slice(), tethers = tetherPerSphere?.slice();
    let measured: number | undefined;
    const readEnergy = (): number => measured ??= this.measure(positions, anchors, tether, tethers);
    return { get energy() { return readEnergy(); }, stiffness, overlaps, worstOverlap };
  }

  /** Components of positive-strength springs, derived once from this field's fixed membership; isolates stand alone. */
  private groups(): number[][] {
    if (this.componentGroups) return this.componentGroups;
    const parent = Uint32Array.from({ length: this.count }, (_, i) => i);
    const root = (index: number): number => {
      while (parent[index] !== index) { parent[index] = parent[parent[index]]; index = parent[index]; }
      return index;
    };
    for (const spring of this.springs) if (spring.strength > 0) parent[root(spring.b)] = root(spring.a);
    const groups = new Map<number, number[]>();
    for (let i = 0; i < this.count; i++) {
      const id = root(i), group = groups.get(id);
      if (group) group.push(i); else groups.set(id, [i]);
    }
    return this.componentGroups = [...groups.values()];
  }

  /** A whole evaluation for a later read of an energy, in scratch of its own, so that it never disturbs one in progress. */
  private measure(x: Float64Array, anchor: Float64Array | undefined, tether: number, tetherPerSphere?: Float64Array): number {
    const progress = this.start(x, new Float64Array(x.length), anchor, true, this.scratchFor(), tether, tetherPerSphere);
    this.advance(progress, 0, this.count);
    return this.complete(progress).energy;
  }
}

/** The motion's constants: the step of time per tick and the drag per unit of time. */
export interface MotionSettings {
  /** Elapsed time per tick, subdivided internally when the field is stiff. */
  step: number;
  drag: number;
}

/** How far one tick moved the spheres, beside the field's reading at the new positions. */
export interface MotionTick extends FieldReading {
  /** The greatest distance travelled by a free sphere across the tick's accepted substeps, in layout units. */
  moveMax: number;
}

/** A tick in progress: what it was asked at, how much of its time is left, and the substep being tried, if one is. */
interface TickInProgress {
  strength: number;
  fixed: ReadonlySet<number>;
  remaining: number;
  /** The size the next substep must keep to, after an endpoint proved too stiff; none until then. */
  retry: number | null;
  moveMax: number;
  trial: { h: number; decay: number; evaluation: FieldEvaluation; next: number } | null;
}

/**
 * Damped velocity Verlet through a field at a constant strength: half a kick, a drift, the forces at the new place, half a
 * kick, with the drag applied as an exact decay in two halves around them. Each outer tick advances the same elapsed
 * time, split by the field's local positive-curvature bound; a substep whose endpoint is too stiff is retried smaller.
 * This is a local bound, not a global guarantee across the repulsion's hard range cutoff. A fixed sphere stays where it
 * is put and carries no velocity; the others feel it as usual. The strength scales the forces, so that a lower strength
 * eases the same field more gently; the picture still comes to rest where the forces balance, though a field with several
 * balanced arrangements may reach another of them by the gentler path. The tether holds each sphere to `anchor`, where it
 * stood when the motion began unless one is given, while `holding`; a picture unfolding from nothing is let go until it
 * has calmed, since where it was seeded is no place to hold it.
 *
 * A tick can be taken in parts (`advance`, 2026-10-28): each part evaluates the field over at most a budget of spheres,
 * through the field's steps, and the tick completes when its time is spent, so that the page can spread a tick across
 * animation frames and never hold the browser long, as the owner asked; `tick` is the parts in one call, and the numbers
 * are the same either way.
 */
export class SpatialMotion {
  readonly velocity: Float64Array;
  readonly anchor: Float64Array;
  private held = true;
  /** How hard the tether pulls: the field's own, until the motion settles and holds harder (`settleHere`). */
  private tether: number;
  /** Optional per-sphere tether strengths set by `anchorWithTethers` (e.g. calm staying spheres on a filter toggle). */
  private perSphereTether: Float64Array | null = null;
  /** Optional per-sphere drag set by `anchorWithTethers`, in place of the settings' drag (2026-12-02). */
  private perSphereDrag: Float64Array | null = null;
  private readonly force: Float64Array;
  private readonly next: Float64Array;
  private readonly nextPositions: Float64Array;
  private readonly nextVelocity: Float64Array;
  private readonly moves: Float64Array;
  private readonly travelled: Float64Array;
  private reading: FieldReading | null = null;
  /** A reading of the forces where the spheres stand, in progress over parts, when the last one was left stale. */
  private rereading: { evaluation: FieldEvaluation; next: number } | null = null;
  private pending: TickInProgress | null = null;
  /**
   * The spheres of evaluation the last call to `advance` took, across every reading and substep it reached: what a
   * paced caller divides by the call's time to size its next part (2026-11-19).
   */
  evaluated = 0;

  constructor(readonly field: SpatialField, readonly positions: Float64Array, readonly settings: MotionSettings, velocity?: Float64Array, anchor?: Float64Array, tether = field.settings.tether, perSphereTether?: Float64Array, perSphereDrag?: Float64Array) {
    if (!(settings.step > 0 && Number.isFinite(settings.step) && settings.drag >= 0 && Number.isFinite(settings.drag))) throw new Error("The motion needs a positive step and a nonnegative drag.");
    if (positions.length !== 3 * field.count) throw new Error("Positions must hold three numbers per sphere.");
    this.velocity = velocity ?? new Float64Array(positions.length);
    this.anchor = anchor ?? Float64Array.from(positions);
    this.tether = tether;
    if (perSphereTether !== undefined) {
      if (perSphereTether.length !== field.count || !perSphereTether.every(value => Number.isFinite(value) && value >= 0)) {
        throw new Error("Per-sphere tether strengths must be finite and nonnegative, one per sphere.");
      }
      this.perSphereTether = Float64Array.from(perSphereTether);
    }
    if (perSphereDrag !== undefined) {
      if (perSphereDrag.length !== field.count || !perSphereDrag.every(value => Number.isFinite(value) && value >= 0)) {
        throw new Error("Per-sphere drags must be finite and nonnegative, one per sphere.");
      }
      this.perSphereDrag = Float64Array.from(perSphereDrag);
    }
    if (this.velocity.length !== positions.length || this.anchor.length !== positions.length) throw new Error("Velocities and anchors must hold three numbers per sphere.");
    if (!this.velocity.every(Number.isFinite)) throw new Error("The spatial motion needs finite velocities.");
    this.force = new Float64Array(positions.length);
    this.next = new Float64Array(positions.length);
    this.nextPositions = new Float64Array(positions.length);
    this.nextVelocity = new Float64Array(positions.length);
    this.moves = new Float64Array(field.count);
    this.travelled = new Float64Array(field.count);
  }

  /** Whether the tether holds the spheres to their anchors. */
  get holding(): boolean {
    return this.held;
  }

  /** The field's reading at the current positions, read whole now if it is not at hand. */
  get current(): FieldReading {
    if (!this.reading) {
      this.rereading = null;
      this.reading = this.field.forces(this.positions, this.force, this.held ? this.anchor : undefined, this.tether, this.perSphereTether ?? undefined);
    }
    return this.reading;
  }

  /**
   * The forces must be read again before the next step, since the positions were changed from outside, by a hand or by
   * the carry of a change, or the tether took hold or let go; a substep being tried is dropped.
   */
  refresh(): void {
    this.reading = null;
    this.rereading = null;
    if (this.pending) this.pending.trial = null;
  }

  /** Begin the motion again from where the spheres stand: the tether holds them here from now on. */
  anchorHere(): void {
    this.anchor.set(this.positions);
    this.tether = this.field.settings.tether;
    this.perSphereTether = null;
    this.perSphereDrag = null;
    this.held = true;
    this.refresh();
  }

  /**
   * Hold each sphere where it stands with its own tether strength (2026-12-01): lets staying spheres hold firmly during
   * a Display filter toggle while newly revealed spheres settle freely at the field's default tether. Each sphere may
   * have its own drag too (2026-12-02), so that a sphere held hard is not a bell: drag changes the path the spheres take
   * and not where the forces balance.
   */
  anchorWithTethers(tethers: Float64Array, drags?: Float64Array): void {
    if (tethers.length !== this.field.count || !tethers.every(value => Number.isFinite(value) && value >= 0)) {
      throw new Error("Per-sphere tether strengths must be finite and nonnegative, one per sphere.");
    }
    if (drags && (drags.length !== this.field.count || !drags.every(value => Number.isFinite(value) && value >= 0))) {
      throw new Error("Per-sphere drags must be finite and nonnegative, one per sphere.");
    }
    this.anchor.set(this.positions);
    this.tether = this.field.settings.tether;
    this.perSphereTether = Float64Array.from(tethers);
    this.perSphereDrag = drags ? Float64Array.from(drags) : null;
    this.held = true;
    this.refresh();
  }

  /**
   * Hold the spheres where they stand now as well, by a pull of this strength beside the tether's (2026-11-19, a trial of
   * the Settle Hold lever): the two pulls toward two places are one pull of their summed strength toward the mean of the
   * places weighed by their strengths, so the tether's anchor moves there and its strength grows by `strength`. The pull
   * on each sphere is unchanged at the moment it takes hold, and grows only as a sphere moves on from where it stood, so
   * the picture slows to a stop near where it was when it calmed instead of gliding on toward the forces' balance.
   * `anchorHere` lets it go.
   */
  settleHere(strength: number): void {
    if (!(Number.isFinite(strength) && strength >= 0)) throw new Error("A settling hold's strength must be finite and nonnegative.");
    if (!(strength > 0)) return;
    const x = this.positions, a = this.anchor;
    if (this.perSphereTether) {
      for (let i = 0; i < this.field.count; i++) {
        const was = this.held ? this.perSphereTether[i] : 0;
        const next = was + strength;
        for (let k = 3 * i; k < 3 * i + 3; k++) a[k] = (was * a[k] + strength * x[k]) / next;
        this.perSphereTether[i] = next;
      }
      this.tether = (this.held ? this.tether : 0) + strength;
    } else {
      const was = this.held ? this.tether : 0;
      for (let k = 0; k < x.length; k++) a[k] = (was * a[k] + strength * x[k]) / (was + strength);
      this.tether = was + strength;
    }
    this.held = true;
    this.refresh();
  }

  /** Let the tether go, so that the spheres unfold by the other forces alone until `anchorHere`. */
  release(): void {
    this.held = false;
    this.perSphereTether = null;
    this.perSphereDrag = null;
    this.refresh();
  }

  /**
   * One tick at this strength. `fixed` names the spheres a hand holds, at the positions already written for them; a
   * caller that moved any sphere since the last tick calls `refresh` first.
   */
  tick(strength: number, fixed: ReadonlySet<number> = NO_FIXED): MotionTick {
    for (;;) {
      const result = this.advance(strength, fixed, Infinity);
      if (result) return result;
    }
  }

  /**
   * Part of a tick at this strength: at most `spheres` spheres of field evaluation, then the tick's result when its time
   * is spent, or null while it goes on. A tick begun at one strength with one set of held spheres goes on at the next
   * call with the same; a call with another drops the substep being tried and goes on with the time that is left at the
   * new ones, since a hand or a change has intervened. Forces left stale by `refresh` are read again first, in parts
   * too. The numbers are those of the whole tick, however it is divided.
   */
  advance(strength: number, fixed: ReadonlySet<number> = NO_FIXED, spheres = Infinity): MotionTick | null {
    if (!(strength >= 0 && Number.isFinite(strength))) throw new Error("The strength must be finite and nonnegative.");
    if (!(spheres > 0)) throw new Error("A part of a tick needs a positive budget of spheres.");
    const x = this.positions, v = this.velocity, n = this.field.count, anchor = this.held ? this.anchor : undefined;
    let left = spheres;
    this.evaluated = 0;
    if (!this.reading) {
      if (!x.every(Number.isFinite)) throw new Error("The spatial motion needs finite positions and velocities.");
      this.rereading ??= { evaluation: this.field.begin(x, this.force, anchor, this.tether, this.perSphereTether ?? undefined), next: 0 };
      const read = this.rereading;
      while (read.next < n && left > 0) { const to = Math.min(n, read.next + left); read.evaluation.step(read.next, to); left -= to - read.next; this.evaluated += to - read.next; read.next = to; }
      if (read.next < n) return null;
      this.reading = read.evaluation.finish();
      this.rereading = null;
    }
    let reading: FieldReading = this.reading;
    let pending: TickInProgress | null = this.pending;
    if (pending && (pending.strength !== strength || pending.fixed.size !== fixed.size || ![...fixed].every(i => pending!.fixed.has(i)))) {
      pending = this.pending = { ...pending, strength, fixed: new Set(fixed), retry: null, trial: null };
    }
    if (!pending) {
      if (!x.every(Number.isFinite) || !v.every(Number.isFinite)) throw new Error("The spatial motion needs finite positions and velocities.");
      this.travelled.fill(0);
      pending = this.pending = { strength, fixed: new Set(fixed), remaining: this.settings.step, retry: null, moveMax: 0, trial: null };
    }
    // A linear Verlet mode is stable below h²·strength·stiffness = 4. Two leaves margin for the field's changing
    // local curvature. Read again after every accepted substep; a new contact can require an endpoint retry.
    const stepFor = (stiffness: number): number => strength > 0 && stiffness > 0 ? Math.sqrt(2 / (strength * stiffness)) : Infinity;
    while (pending.remaining > 0) {
      let trial = pending.trial;
      if (!trial) {
        const maximum: number = stepFor(reading.stiffness);
        // Leave five percent of a partial step for smoothly increasing curvature, avoiding a retry at every endpoint.
        // A whole remaining step that fits is unchanged; a new contact still has to pass the endpoint bound below.
        const h: number = pending.retry ?? (pending.remaining <= maximum ? pending.remaining : .95 * maximum);
        if (!(h > 0) || pending.remaining - h === pending.remaining) throw new Error("The spatial motion cannot advance a finite step at this stiffness.");
        const decay = Math.exp(-this.settings.drag * h / 2), drags = this.perSphereDrag;
        for (let i = 0; i < n; i++) {
          const a = 3 * i;
          const held = pending.fixed.has(i), mass = this.field.mass?.[i] ?? 1;
          const own = drags ? Math.exp(-drags[i] * h / 2) : decay;
          for (let k = a; k < a + 3; k++) {
            this.nextVelocity[k] = held ? 0 : own * v[k] + h * strength * this.force[k] / 2 / mass;
            this.nextPositions[k] = held ? x[k] : x[k] + h * this.nextVelocity[k];
          }
          this.moves[i] = held ? 0 : h * Math.hypot(this.nextVelocity[a], this.nextVelocity[a + 1], this.nextVelocity[a + 2]);
        }
        trial = pending.trial = { h, decay, evaluation: this.field.begin(this.nextPositions, this.next, anchor, this.tether, this.perSphereTether ?? undefined), next: 0 };
      }
      while (trial.next < n && left > 0) { const to = Math.min(n, trial.next + left); trial.evaluation.step(trial.next, to); left -= to - trial.next; this.evaluated += to - trial.next; trial.next = to; }
      if (trial.next < n) return null;
      const endpoint: FieldReading = trial.evaluation.finish();
      const { h, decay } = trial;
      pending.trial = null;
      const allowed = stepFor(endpoint.stiffness);
      if (h > allowed * (1 + 1e-12)) { pending.retry = .95 * allowed; continue; }
      pending.retry = null;
      const drags = this.perSphereDrag;
      for (let i = 0; i < n; i++) {
        const a = 3 * i;
        const mass = this.field.mass?.[i] ?? 1;
        const own = drags ? Math.exp(-drags[i] * h / 2) : decay;
        if (!pending.fixed.has(i)) for (let k = a; k < a + 3; k++) this.nextVelocity[k] = own * (this.nextVelocity[k] + h * strength * this.next[k] / 2 / mass);
        this.travelled[i] += this.moves[i];
        pending.moveMax = Math.max(pending.moveMax, this.travelled[i]);
      }
      if (!this.nextVelocity.every(Number.isFinite) || !Number.isFinite(pending.moveMax)) throw new Error("The spatial motion produced non-finite velocities or travel.");
      x.set(this.nextPositions);
      v.set(this.nextVelocity);
      this.force.set(this.next);
      reading = this.reading = endpoint;
      pending.remaining -= h;
      if (pending.remaining > 0 && left <= 0) return null;
    }
    this.pending = null;
    const moveMax = pending.moveMax;
    return { get energy() { return reading.energy; }, stiffness: reading.stiffness, overlaps: reading.overlaps, worstOverlap: reading.worstOverlap, moveMax };
  }
}

const NO_FIXED: ReadonlySet<number> = new Set();

/** Origin smoothing ratio `eps / R_wall` for the perimeter-envelope door pull (bounds center curvature at `<= 7.33 * alpha`). */
const OUTWARD_SMOOTH_RATIO = 0.12;

/** The diagonal of the box around the spheres, the measure of the picture's size that stillness is judged against. */
export function diagonalOf(positions: Float64Array, radii?: Float64Array): number {
  if (!positions.length) return 0;
  if (radii && radii.length * 3 !== positions.length) throw new Error("The picture needs one radius per sphere.");
  if (!positions.every(Number.isFinite)) throw new Error("The spatial picture needs finite positions to measure its size.");
  const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 3) {
    const radius = radii?.[i / 3] ?? 0;
    if (!Number.isFinite(radius) || radius < 0) throw new Error("The picture needs finite nonnegative radii.");
    for (let k = 0; k < 3; k++) {
      if (positions[i + k] - radius < low[k]) low[k] = positions[i + k] - radius;
      if (positions[i + k] + radius > high[k]) high[k] = positions[i + k] + radius;
    }
  }
  const diagonal = Math.hypot(high[0] - low[0], high[1] - low[1], high[2] - low[2]);
  if (!Number.isFinite(diagonal)) throw new Error("The spatial picture's size is not finite.");
  return diagonal;
}
