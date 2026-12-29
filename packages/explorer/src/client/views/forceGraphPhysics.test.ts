import { forceSimulation } from "d3-force-3d";
import { describe, expect, it, vi } from "vitest";

import { MOTION, QUIET_TICKS, STILL_FRACTION, UNFOLDED_FRACTION } from "./forceGraphLayout";
import { SPATIAL_FRAME_FORWARD } from "./forceGraphLayoutVariants";
import { diagonalOf, SpatialField, SpatialMotion, type FieldPolarity, type FieldReading, type FieldSettings, type FieldSpring, type MotionTick } from "./forceGraphPhysics";

const SETTINGS: FieldSettings = { charge: 60, chargeRange: 0, approximation: 0, gravity: 0.01, collisionGap: 5, collisionStiffness: 3, tether: 0 };
const UP = (): { x: number; y: number; z: number } => ({ x: 0, y: 0, z: 1 });

/** A small field of five spheres: a chain, a branch and one overlapping pair, at fixed irregular places. */
function scene(settings: FieldSettings = SETTINGS): { field: SpatialField; x: Float64Array } {
  const radii = Float64Array.from([4, 6, 5, 4, 8]);
  const springs: FieldSpring[] = [
    { a: 0, b: 1, rest: 40, strength: 0.25 }, { a: 1, b: 2, rest: 55, strength: 0.125 },
    { a: 1, b: 3, rest: 30, strength: 0.25 }, { a: 3, b: 4, rest: 70, strength: 0.5 }
  ];
  const x = Float64Array.from([0, 0, 0, 31, 12, -7, 80, -20, 15, 22, 40, 9, 26, 44, 5]);
  return { field: new SpatialField(radii, springs, settings, UP), x };
}

const energyAt = (field: SpatialField, x: Float64Array, anchor?: Float64Array): number => field.forces(x, new Float64Array(x.length), anchor).energy;

describe("the 3D picture's field", () => {
  it("separates component translation from internal gravity with forces equal to the energy's slope", () => {
    const radii = new Float64Array(6).fill(4);
    const springs = [{ a: 0, b: 1, rest: 40, strength: .4 }, { a: 1, b: 2, rest: 50, strength: .3 },
      { a: 3, b: 4, rest: 30, strength: .5 }];
    const x = Float64Array.from([20, 10, 5, 60, 25, -7, 90, -20, 15, -100, 40, 80, -130, 65, 90, 200, -150, 60]);
    const settings = { ...SETTINGS, gravity: .025, tether: .02, componentSeparation: .8 };
    const separated = new SpatialField(radii, springs, settings, UP);
    const global = new SpatialField(radii, springs, { ...settings, componentSeparation: 0 }, UP);
    const anchor = x.map((value, i) => value + Math.cos(i) * 3);
    const force = new Float64Array(x.length), original = new Float64Array(x.length);
    const reading = separated.forces(x, force, anchor), baseline = global.forces(x, original, anchor);
    expect(reading.stiffness).toBe(baseline.stiffness);
    for (let k = 0; k < x.length; k++) {
      const plus = x.slice(), minus = x.slice(), step = 1e-5;
      plus[k] += step; minus[k] -= step;
      expect(force[k]).toBeCloseTo(-(energyAt(separated, plus, anchor) - energyAt(separated, minus, anchor)) / (2 * step), 4);
    }
    // Every member receives the same change in force: no change to internal compression or relative pull.
    for (const group of [[0, 1, 2], [3, 4], [5]]) for (let axis = 0; axis < 3; axis++) {
      const mean = group.reduce((sum, i) => sum + x[3 * i + axis], 0) / group.length;
      for (const i of group) expect(force[3 * i + axis] - original[3 * i + axis]).toBeCloseTo(.025 * .8 * mean, 10);
    }
  });

  it("treats slack springs as disconnected, keeps isolates finite, and rejects invalid component settings", () => {
    const field = new SpatialField(new Float64Array(2).fill(4), [{ a: 0, b: 1, rest: 40, strength: 0 }],
      { ...SETTINGS, charge: 0, gravity: .1, componentSeparation: .8 }, UP);
    const x = Float64Array.from([-100, 20, 0, 200, 40, 0]), force = new Float64Array(6);
    const reading = field.forces(x, force);
    x.forEach((value, i) => expect(force[i]).toBeCloseTo(-.02 * value, 10));
    expect(reading.energy).toBeCloseTo(.01 * x.reduce((sum, value) => sum + value * value, 0), 10);
    for (const componentSeparation of [-.1, 1.1, NaN, Infinity]) {
      expect(() => new SpatialField(new Float64Array(1).fill(4), [], { ...SETTINGS, componentSeparation }, UP)).toThrow("Component separation");
    }
    expect(() => new SpatialField(new Float64Array(1).fill(4), [{ a: 0, b: 2, rest: 40, strength: 1 }], SETTINGS, UP)).toThrow("valid sphere indices");
  });

  it("pushes every sphere down the slope of its energy, overlaps, a bounded reach and the tether included", () => {
    for (const settings of [SETTINGS, { ...SETTINGS, chargeRange: 50 }, { ...SETTINGS, gravity: 0, charge: 0 }, { ...SETTINGS, tether: 0.02 }]) {
      const { field, x } = scene(settings);
      const anchor = x.map((value, k) => value + 7 * Math.sin(k + 1));
      const force = new Float64Array(x.length);
      const reading = field.forces(x, force, anchor);
      expect(reading.overlaps).toBe(1);
      const h = 1e-6;
      for (let k = 0; k < x.length; k++) {
        const plus = Float64Array.from(x), minus = Float64Array.from(x);
        plus[k] += h; minus[k] -= h;
        const slope = (energyAt(field, plus, anchor) - energyAt(field, minus, anchor)) / (2 * h);
        expect(force[k]).toBeCloseTo(-slope, 4);
      }
    }
  });

  it("pulls and pushes equally and oppositely: no net force or turn without gravity, whatever the arrangement", () => {
    const { field, x } = scene({ ...SETTINGS, gravity: 0 });
    const force = new Float64Array(x.length);
    field.forces(x, force);
    const net = [0, 0, 0], turn = [0, 0, 0];
    for (let i = 0; i < x.length; i += 3) {
      for (let k = 0; k < 3; k++) net[k] += force[i + k];
      turn[0] += x[i + 1] * force[i + 2] - x[i + 2] * force[i + 1];
      turn[1] += x[i + 2] * force[i] - x[i] * force[i + 2];
      turn[2] += x[i] * force[i + 1] - x[i + 1] * force[i];
    }
    for (const value of [...net, ...turn]) expect(Math.abs(value)).toBeLessThan(1e-9);
  });

  it("separates two spheres that stand exactly together, by the direction given, with finite forces", () => {
    const field = new SpatialField(Float64Array.from([4, 4]), [{ a: 0, b: 1, rest: 20, strength: 0.25 }], SETTINGS, UP);
    const force = new Float64Array(6);
    field.forces(new Float64Array(6), force);
    expect(force.every(Number.isFinite)).toBe(true);
    // Sphere 0 goes the given way and sphere 1 the other: the spring and the repulsion agree on the direction.
    expect(force[2]).toBeGreaterThan(0);
    expect(force[5]).toBeCloseTo(-force[2], 9);
  });

  it("softens a sphere's contacts by its softness, the softer of a pair's, in the energy, the forces and the stiffness, summed exactly or through the tree (2026-11-06)", () => {
    const { x } = scene(), radii = Float64Array.from([4, 6, 5, 4, 8]), softness = Float64Array.from([1, 1, 1, 0.25, 1]);
    for (const approximation of [0, 0.3]) {
      const settings = { ...SETTINGS, approximation }, hard = new SpatialField(radii, [], settings, UP), soft = new SpatialField(radii, [], settings, UP, softness);
      const one = new SpatialField(radii, [], settings, UP, new Float64Array(5).fill(1));
      // Softness one everywhere is the field it was, to the last digit.
      const a = new Float64Array(15), b = new Float64Array(15);
      expect(one.forces(x, a)).toEqual(hard.forces(x, b));
      expect(Array.from(a)).toEqual(Array.from(b));
      // Spheres 3 and 4 overlap: the soft one's contact pushes a quarter as hard, with a quarter of its energy.
      const repulsionOnly = new SpatialField(radii, [], { ...settings, collisionStiffness: 0 }, UP);
      const [base, firm, gentle] = [repulsionOnly, hard, soft].map(field => { const out = new Float64Array(15); return { out, reading: field.forces(x, out) }; });
      const contact = (of: typeof firm) => Math.hypot(of.out[12] - base.out[12], of.out[13] - base.out[13], of.out[14] - base.out[14]);
      expect(contact(firm)).toBeGreaterThan(0);
      expect(contact(gentle)).toBeCloseTo(contact(firm) / 4, 9);
      expect(gentle.reading.stiffness).toBeLessThan(firm.reading.stiffness);
      expect(energyAt(soft, x) - energyAt(repulsionOnly, x)).toBeCloseTo((energyAt(hard, x) - energyAt(repulsionOnly, x)) / 4, 9);
    }
    expect(() => new SpatialField(radii, [], SETTINGS, UP, Float64Array.from([1, 1, 1, 0, 1]))).toThrow("softness");
    expect(() => new SpatialField(radii, [], SETTINGS, UP, Float64Array.from([1, 1]))).toThrow("softness");
  });

  it("counts a heavy sphere's stiffness per unit of its mass and leaves every force as it was, summed exactly or through the tree (third round)", () => {
    const { x } = scene(), radii = Float64Array.from([4, 6, 5, 4, 8]), springs = scene().field.springs;
    for (const approximation of [0, 0.3]) {
      const settings = { ...SETTINGS, approximation, gravity: 0 };
      const light = new SpatialField(radii, springs, settings, UP), ones = new SpatialField(radii, springs, settings, UP, undefined, new Float64Array(5).fill(1));
      const a = new Float64Array(15), b = new Float64Array(15);
      // Mass one everywhere is the field it was, to the last digit.
      expect(ones.forces(x, a)).toEqual(light.forces(x, b));
      expect(Array.from(a)).toEqual(Array.from(b));
      // The stiffest sphere made heavy: the forces are the same, and the reading is the next stiffest's or its own per unit of mass.
      const stiffnesses = radii.map((_, i) => new SpatialField(radii, springs, settings, UP, undefined, Float64Array.from(radii, (__, j) => j === i ? 1 : 1e6)).forces(x, new Float64Array(15)).stiffness);
      const stiffest = stiffnesses.indexOf(Math.max(...stiffnesses)), mass = Float64Array.from(radii, (_, i) => i === stiffest ? 8 : 1);
      const heavy = new SpatialField(radii, springs, settings, UP, undefined, mass), out = new Float64Array(15);
      const reading = heavy.forces(x, out);
      expect(Array.from(out)).toEqual(Array.from(b));
      expect(reading.stiffness).toBeLessThan(light.forces(x, new Float64Array(15)).stiffness);
      expect(reading.stiffness).toBeCloseTo(Math.max(stiffnesses[stiffest] / 8, ...stiffnesses.filter((_, i) => i !== stiffest)), 9);
    }
    expect(() => new SpatialField(radii, [], SETTINGS, UP, undefined, Float64Array.from([1, 1, 1, 0.5, 1]))).toThrow("mass");
    expect(() => new SpatialField(radii, [], SETTINGS, UP, undefined, Float64Array.from([1, 1]))).toThrow("mass");
  });

  it("refuses constants it cannot honour", () => {
    expect(() => new SpatialField(Float64Array.from([0]), [], SETTINGS, UP)).toThrow("positive radius");
    expect(() => new SpatialField(Float64Array.from([1]), [], { ...SETTINGS, gravity: -1 }, UP)).toThrow("nonnegative");
    expect(() => new SpatialField(Float64Array.from([1]), [], { ...SETTINGS, tether: -0.01 }, UP)).toThrow("nonnegative");
    expect(() => new SpatialField(Float64Array.from([1, 1]), [{ a: 0, b: 1, rest: 0, strength: 1 }], SETTINGS, UP)).toThrow("rest length");
  });

  it("bounds local spring, repulsion, collision and held-tether stiffness in the force reading", () => {
    const field = new SpatialField(Float64Array.from([4, 4]), [{ a: 0, b: 1, rest: 20, strength: .5 }],
      { ...SETTINGS, gravity: .025, tether: .02, chargeRange: 30 }, UP);
    const reading = (distance: number, held = false): number => {
      const x = Float64Array.from([0, 0, 0, distance, 0, 0]);
      return field.forces(x, new Float64Array(6), held ? x : undefined).stiffness;
    };
    expect(reading(20)).toBeCloseTo(.5 + 2 * 60 / 400 + .025, 12);
    expect(reading(20, true)).toBeCloseTo(reading(20) + .02, 12);
    expect(reading(10)).toBeCloseTo(.5 + 2 * (60 / 100 + 3) + .025, 12);
    expect(reading(.5)).toBeCloseTo(.5 + 2 * 3 + .025, 12); // Capped repulsion has no positive radial curvature.
    expect(reading(40)).toBeCloseTo(.5 + .025, 12); // Beyond the repulsion's reach and the collision clearance.
  });

  it("refuses non-finite coordinates, anchors and force arithmetic", () => {
    const { field, x } = scene();
    const invalid = x.slice(); invalid[2] = NaN;
    expect(() => field.forces(invalid, new Float64Array(x.length))).toThrow("finite positions");
    expect(() => field.forces(x, new Float64Array(x.length), invalid)).toThrow("finite positions and anchors");
    const overflowing = new SpatialField(Float64Array.from([1, 1]), [{ a: 0, b: 1, rest: 20, strength: 1e308 }], SETTINGS, UP);
    expect(() => overflowing.forces(Float64Array.from([0, 0, 0, 1e100, 0, 0]), new Float64Array(6))).toThrow("non-finite forces");
  });
});

// Structure Members (2026-12-02): a lift holds a member of a hand or a plate at a height in front of its hub, measured
// along the line from the hub's parent through the hub.
describe("a lift of the field", () => {
  /** A parent, its hub, and two members of the hub, one held 30 in front of it and one 5, at irregular places. */
  const lifted = (settings: FieldSettings = { ...SETTINGS, charge: 0, gravity: 0 }) => {
    const radii = Float64Array.from([4, 4, 3, 3]);
    const springs: FieldSpring[] = [{ a: 0, b: 1, rest: 80, strength: .3 }, { a: 1, b: 2, rest: 40, strength: .3 }, { a: 1, b: 3, rest: 40, strength: .3 }];
    const lifts = [{ m: 2, h: 1, p: 0, height: 30, line: 80, strength: .3 }, { m: 3, h: 1, p: 0, height: 5, line: 80, strength: .3 }];
    return { field: new SpatialField(radii, springs, settings, UP, undefined, undefined, lifts), plain: new SpatialField(radii, springs, settings, UP),
      x: Float64Array.from([0, 0, 0, 70, 20, -10, 60, 55, 12, 95, -14, 31]) };
  };

  it("pulls with forces equal to its energy's slope, which sum to nothing over the three spheres", () => {
    const { field, plain, x } = lifted();
    const force = new Float64Array(x.length), without = new Float64Array(x.length);
    field.forces(x, force); plain.forces(x, without);
    for (let k = 0; k < x.length; k++) {
      const plus = x.slice(), minus = x.slice(), step = 1e-5;
      plus[k] += step; minus[k] -= step;
      expect(force[k]).toBeCloseTo(-(energyAt(field, plus) - energyAt(field, minus)) / (2 * step), 5);
    }
    // The lifts alone push the whole neither way.
    for (let axis = 0; axis < 3; axis++) {
      let sum = 0;
      for (let i = 0; i < 4; i++) sum += force[3 * i + axis] - without[3 * i + axis];
      expect(Math.abs(sum)).toBeLessThan(1e-9);
    }
    // And bound the step by their stiffness: never less than the springs alone.
    expect(field.forces(x, force).stiffness).toBeGreaterThan(plain.forces(x, without).stiffness);
  });

  it("brings a member pressed behind its hub to its height in front, and the motion comes to rest there", () => {
    const { field, x } = lifted();
    // The first member starts behind its hub's plane, on the parent's side.
    x.set([50, 20, -30], 6);
    const motion = new SpatialMotion(field, x, MOTION, undefined, undefined, 0);
    for (let tick = 0; tick < 4000; tick++) motion.tick(1);
    const at = (i: number): number[] => Array.from(motion.positions.subarray(3 * i, 3 * i + 3));
    const [p, h, m, n] = [at(0), at(1), at(2), at(3)];
    // At rest, the height read over the line's rest length, 80, is the one asked; and it stands in front of the hub.
    const v = h.map((value, k) => value - p[k]);
    const height = (q: number[]): number => q.reduce((sum, value, k) => sum + (value - h[k]) * v[k], 0) / 80;
    expect(height(m)).toBeCloseTo(30, 3);
    expect(height(n)).toBeCloseTo(5, 3);
    expect(motion.tick(1).moveMax).toBeLessThan(1e-6);
  });

  it("bounds its stiffness by the arms over the line at rest, not by a line pressed short now", () => {
    // A hub one unit from its parent, a member 500 out: read over the line's length now, the bound was 2·0.3·500², and a
    // chain of hands unfolding took 96 substeps a tick where the ball took 2.
    const radii = Float64Array.from([4, 4, 3]), x = Float64Array.from([0, 0, 0, 1, 0, 0, 1, 500, 0]);
    const field = new SpatialField(radii, [], { ...SETTINGS, charge: 0, gravity: 0, collisionStiffness: 0 }, UP, undefined, undefined, [{ m: 2, h: 1, p: 0, height: 30, line: 80, strength: .3 }]);
    expect(field.forces(x, new Float64Array(9)).stiffness).toBeLessThan(.3 * 2 * (500 / 80) ** 2 + 1);
  });

  it("refuses a lift that names a sphere twice or has no finite height", () => {
    const radii = Float64Array.from([4, 4, 3]);
    expect(() => new SpatialField(radii, [], SETTINGS, UP, undefined, undefined, [{ m: 2, h: 1, p: 1, height: 3, line: 10, strength: 1 }])).toThrow("three distinct");
    expect(() => new SpatialField(radii, [], SETTINGS, UP, undefined, undefined, [{ m: 2, h: 1, p: 0, height: NaN, line: 10, strength: 1 }])).toThrow("finite height");
  });
});

describe("what draws together about its own middle", () => {
  const gathered = (gathers: ConstructorParameters<typeof SpatialField>[10]) => new SpatialField(Float64Array.from([4, 6, 5, 4]), [{ a: 0, b: 1, rest: 40, strength: .25 }], SETTINGS, UP,
    undefined, undefined, undefined, undefined, undefined, undefined, gathers);
  const x = Float64Array.from([0, 0, 0, 90, 20, -10, 60, 95, 12, -70, -14, 31]);

  it("pulls with forces equal to its energy's slope, which sum to nothing, and leaves alone what is within its reach", () => {
    const field = gathered([{ members: [0, 1, 2], reach: 25, strength: .3 }]), plain = gathered([]), force = new Float64Array(12), without = new Float64Array(12);
    const { stiffness } = field.forces(x, force);
    expect(stiffness).toBeGreaterThan(plain.forces(x, without).stiffness);
    for (let k = 0; k < x.length; k++) {
      const plus = x.slice(), minus = x.slice(), step = 1e-5;
      plus[k] += step; minus[k] -= step;
      expect(force[k]).toBeCloseTo(-(energyAt(field, plus) - energyAt(field, minus)) / (2 * step), 5);
    }
    for (let axis = 0; axis < 3; axis++) {
      expect(Math.abs([0, 1, 2].reduce((sum, i) => sum + force[3 * i + axis] - without[3 * i + axis], 0))).toBeLessThan(1e-9);
      expect(force[9 + axis]).toBe(without[9 + axis]);
    }
    gathered([{ members: [0, 1, 2], reach: 500, strength: .3 }]).forces(x, force);
    expect(force).toEqual(without);
  });

  it("refuses one member, a member twice and a reach that is no length", () => {
    expect(() => gathered([{ members: [1], reach: 5, strength: 1 }])).toThrow("two or more");
    expect(() => gathered([{ members: [1, 1], reach: 5, strength: 1 }])).toThrow("two or more");
    expect(() => gathered([{ members: [0, 1], reach: NaN, strength: 1 }])).toThrow("finite nonnegative reach");
  });
});

describe("the damped motion through it", () => {
  it("preserves one full Verlet step exactly when no subdivision is needed", () => {
    const { field, x } = scene({ ...SETTINGS, charge: 0, collisionStiffness: 0 });
    const h = .5, strength = .75, decay = Math.exp(-.2 * h / 2);
    const expected = x.slice(), velocity = Float64Array.from(x.map((_value, i) => Math.sin(i)));
    const force = new Float64Array(x.length);
    const motion = new SpatialMotion(field, x, { step: h, drag: .2 }, velocity.slice());
    field.forces(expected, force);
    let moveMax = 0;
    for (let i = 0; i < expected.length; i += 3) {
      for (let k = i; k < i + 3; k++) {
        velocity[k] = decay * velocity[k] + h * strength * force[k] / 2;
        expected[k] += h * velocity[k];
      }
      moveMax = Math.max(moveMax, h * Math.hypot(velocity[i], velocity[i + 1], velocity[i + 2]));
    }
    field.forces(expected, force);
    for (let k = 0; k < velocity.length; k++) velocity[k] = decay * (velocity[k] + h * strength * force[k] / 2);
    // The forces where the spheres stand are read when first wanted; the tick's own evaluations begin after.
    void motion.current;
    const calls = vi.spyOn(field, "begin");
    expect(motion.tick(strength).moveMax).toBe(moveMax);
    expect(calls).toHaveBeenCalledTimes(1);
    expect(x).toEqual(expected);
    expect(motion.velocity).toEqual(velocity);
  });

  it("resolves a large Structure star at ordinary spring strength without changing its forces or drag", () => {
    // Each leaf has one containment edge, so degree normalization gives the hub all 192 springs at strength .25.
    // Its radial mode is too stiff for the old .5 step: h²·(.25/2)·193 = 6.03125, beyond Verlet's limit of four.
    const leaves = 192;
    const springs = Array.from({ length: leaves }, (_, i) => ({ a: 0, b: i + 1, rest: 80, strength: .25 }));
    const field = new SpatialField(new Float64Array(leaves + 1).fill(1), springs,
      { ...SETTINGS, charge: 0, gravity: 0, collisionStiffness: 0 }, UP);
    const x = Float64Array.from([1, 0, 0, ...Array.from({ length: leaves }, () => [80, 0, 0]).flat()]);
    const velocity = new Float64Array(x.length);
    for (let i = 0; i < x.length; i += 3) velocity[i + 1] = 10; // Shared translation has no spring force.
    const motion = new SpatialMotion(field, x, { step: .5, drag: .2 }, velocity);
    void motion.current;
    const calls = vi.spyOn(field, "begin");
    motion.tick(1);
    expect(calls.mock.calls.length).toBeGreaterThan(1);
    for (let i = 0; i < x.length; i += 3) expect(velocity[i + 1]).toBeCloseTo(10 * Math.exp(-.2 * .5), 12);
    calls.mockRestore();
    let last = motion.tick(1);
    for (let tick = 0; tick < 1200 && last.moveMax > 1e-6; tick++) last = motion.tick(1);
    expect(x.every(Number.isFinite)).toBe(true);
    expect(last.moveMax).toBeLessThan(1e-6);
    const force = new Float64Array(x.length);
    field.forces(x, force);
    expect(Math.max(...force.map(Math.abs))).toBeLessThan(1e-5);
    expect(x[3] - x[0]).toBeCloseTo(80, 6);
  });

  it("retries a step that enters a stiff collision and keeps fixed spheres fixed through every substep", () => {
    const field = new SpatialField(Float64Array.from([4, 4]), [],
      { ...SETTINGS, charge: 0, gravity: 0, collisionGap: 0, collisionStiffness: 30 }, UP);
    const x = Float64Array.from([-5, 0, 0, 5, 0, 0]);
    const motion = new SpatialMotion(field, x, { step: .5, drag: .2 }, Float64Array.from([0, 0, 0, -10, 0, 0]));
    expect(motion.current.stiffness).toBe(0);
    const calls = vi.spyOn(field, "begin");
    const reading = motion.tick(1, new Set([0]));
    expect(calls.mock.calls.length).toBeGreaterThan(2);
    expect([...x.slice(0, 3)]).toEqual([-5, 0, 0]);
    expect([...motion.velocity.slice(0, 3)]).toEqual([0, 0, 0]);
    expect(x[3]).toBeGreaterThan(x[0]);
    expect(Number.isFinite(reading.moveMax)).toBe(true);
    expect(reading.moveMax).toBeCloseTo(Math.abs(x[3] - 5), 12);
  });

  it("counts travel through stiff oscillations, not just an endpoint or the last short substep", () => {
    const field = new SpatialField(Float64Array.from([1]), [], { ...SETTINGS, gravity: 400, charge: 0 }, UP);
    const x = Float64Array.from([1, 0, 0]);
    const motion = new SpatialMotion(field, x, { step: .5, drag: .2 });
    const reading = motion.tick(1);
    expect(reading.moveMax).toBeGreaterThan(3);
    expect(reading.moveMax).toBeGreaterThan(Math.abs(x[0] - 1));
  });

  it("fails explicitly when initial or later motion is non-finite, before it can appear still", () => {
    const { field, x } = scene();
    const velocity = new Float64Array(x.length); velocity[0] = NaN;
    expect(() => new SpatialMotion(field, x, { step: .5, drag: .2 }, velocity)).toThrow("finite velocities");
    const motion = new SpatialMotion(field, x, { step: .5, drag: .2 });
    motion.velocity[0] = Infinity;
    expect(() => motion.tick(1)).toThrow("finite positions and velocities");
    motion.velocity[0] = 0; x[0] = NaN;
    expect(() => motion.tick(1)).toThrow("finite positions and velocities");
    expect(() => diagonalOf(x)).toThrow("finite positions");
  });

  it("loses energy every tick and comes to rest where the forces balance", () => {
    const { field, x } = scene();
    const motion = new SpatialMotion(field, x, { step: 0.5, drag: 0.2 });
    let total = Infinity, last = motion.tick(1);
    for (let tick = 0; tick < 6000; tick++) {
      last = motion.tick(1);
      let kinetic = 0;
      for (const v of motion.velocity) kinetic += v * v / 2;
      // Verlet conserves a shadow of the energy, not the energy itself; the drag still removes it tick by tick.
      expect(last.energy + kinetic).toBeLessThan(total + 1e-6);
      total = last.energy + kinetic;
    }
    expect(last.moveMax).toBeLessThan(1e-6);
    const force = new Float64Array(x.length);
    field.forces(x, force);
    expect(Math.max(...force.map(Math.abs))).toBeLessThan(1e-5);
  });

  it("moves a heavy sphere as much less as it is heavier, keeping the push between two equal, and still rests where the forces balance (third round)", () => {
    // Two spheres overlapping, the second four times the first's mass: the first tick's moves are as one to a quarter.
    const radii = Float64Array.from([10, 10]), settings = { ...SETTINGS, charge: 0, gravity: 0 };
    const start = Float64Array.from([0, 0, 0, 15, 0, 0]);
    const field = new SpatialField(radii, [], settings, UP, undefined, Float64Array.from([1, 4]));
    const x = start.slice(), motion = new SpatialMotion(field, x, { step: 0.5, drag: 0.2 });
    motion.tick(1);
    const light = Math.abs(x[0] - start[0]), heavy = Math.abs(x[3] - start[3]);
    expect(light).toBeGreaterThan(0);
    expect(heavy * 4).toBeCloseTo(light, 12);
    // The scene's chain with its stiffest sphere heavy comes to rest where its forces balance, as without the weight.
    const { x: at } = scene(), weighed = new SpatialField(scene().field.radii, scene().field.springs, SETTINGS, UP, undefined, Float64Array.from([1, 6, 1, 1, 1]));
    const still = new SpatialMotion(weighed, at, { step: 0.5, drag: 0.2 });
    for (let tick = 0; tick < 12000; tick++) still.tick(1);
    const force = new Float64Array(at.length);
    weighed.forces(at, force);
    expect(Math.max(...force.map(Math.abs))).toBeLessThan(1e-5);
  });

  it("keeps a tick's energy tied to its sampled positions and anchor when read after later motion", () => {
    const { field, x } = scene({ ...SETTINGS, tether: .05 });
    const motion = new SpatialMotion(field, x, { step: .5, drag: .2 });
    const first = motion.tick(1);
    const expected = energyAt(field, x.slice(), motion.anchor.slice());
    for (let i = 0; i < 30; i++) motion.tick(1);
    motion.anchorHere();
    expect(first.energy).toBe(expected);
    expect(first.energy).not.toBe(motion.current.energy);
    expect(first.energy).toBe(expected);
  });

  it("comes to rest at a lower strength too, where the forces balance, moving less at first", () => {
    // A lower strength takes a gentler path; a field with several balanced arrangements may settle into another of them.
    const { field, x } = scene();
    const motion = new SpatialMotion(field, x, { step: 0.5, drag: 0.2 });
    for (let tick = 0; tick < 24000; tick++) motion.tick(0.25);
    const force = new Float64Array(x.length);
    field.forces(x, force);
    expect(Math.max(...force.map(Math.abs))).toBeLessThan(1e-5);
    const start = scene().x;
    const early = (strength: number): number => new SpatialMotion(field, Float64Array.from(start), { step: 0.5, drag: 0.2 }).tick(strength).moveMax;
    expect(early(0.25)).toBeLessThan(early(1));
    expect(early(0)).toBe(0);
  });

  it("holds a fixed sphere where the hand puts it, with no velocity, while the others answer it", () => {
    const { field, x } = scene();
    const motion = new SpatialMotion(field, x, { step: 0.5, drag: 0.2 });
    const held = new Set([4]);
    for (let tick = 0; tick < 200; tick++) {
      x[12] = 26 + tick; x[13] = 44; x[14] = 5;
      motion.refresh();
      motion.tick(1, held);
      expect([x[12], x[13], x[14]]).toEqual([26 + tick, 44, 5]);
      expect([motion.velocity[12], motion.velocity[13], motion.velocity[14]]).toEqual([0, 0, 0]);
    }
    // Sphere 3 is sprung to the held one, so it has followed it along x.
    expect(x[9]).toBeGreaterThan(22 + 100);
  });

  it("lets two spheres that only repel part for ever, and a tether brings them to rest where its pull meets the push", () => {
    // Nothing holds two lone spheres apart but each other: the shape of a file attached to nothing, drifting on (2026-10-21).
    const free = new SpatialField(Float64Array.from([4, 4]), [], { ...SETTINGS, gravity: 0 }, UP);
    const x = Float64Array.from([-50, 0, 0, 50, 0, 0]);
    const loose = new SpatialMotion(free, Float64Array.from(x), { step: 0.5, drag: 0.2 });
    for (let tick = 0; tick < 4000; tick++) loose.tick(1);
    expect(loose.tick(1).moveMax).toBeGreaterThan(1e-3);
    const held = new SpatialMotion(new SpatialField(Float64Array.from([4, 4]), [], { ...SETTINGS, gravity: 0, tether: 0.01 }, UP), Float64Array.from(x), { step: 0.5, drag: 0.2 });
    for (let tick = 0; tick < 4000; tick++) held.tick(1);
    expect(held.tick(1).moveMax).toBeLessThan(1e-9);
    // At rest each sphere's push, charge over their distance, equals the tether's pull over its way from the anchor.
    const out = held.positions[3] - 50, distance = held.positions[3] - held.positions[0];
    expect(SETTINGS.charge / distance).toBeCloseTo(0.01 * out, 6);
    expect(out).toBeGreaterThan(0);
  });

  it("holds to where the motion began until let go, and to where the spheres stand when anchored again", () => {
    const { field, x } = scene({ ...SETTINGS, tether: 0.05 });
    const start = Float64Array.from(x);
    const motion = new SpatialMotion(field, x, { step: 0.5, drag: 0.2 });
    expect(motion.holding).toBe(true);
    expect([...motion.anchor]).toEqual([...start]);
    for (let tick = 0; tick < 50; tick++) motion.tick(1);
    expect([...motion.anchor]).toEqual([...start]);
    motion.release();
    expect(motion.holding).toBe(false);
    // Let go, the field is the tether's own without it: the energy no longer counts the way from the anchor.
    expect(motion.current.energy).toBeCloseTo(field.forces(x, new Float64Array(x.length)).energy, 9);
    motion.anchorHere();
    expect(motion.holding).toBe(true);
    expect([...motion.anchor]).toEqual([...x]);
    expect(motion.current.energy).toBeCloseTo(field.forces(x, new Float64Array(x.length), x).energy, 9);
  });

  it("settles by a second pull toward where the spheres stand, one with the tether's, and lets it go when anchored again (2026-11-19)", () => {
    const tether = 0.05, hold = 0.02;
    const { field, x } = scene({ ...SETTINGS, tether });
    const start = Float64Array.from(x);
    const motion = new SpatialMotion(field, x, { step: 0.5, drag: 0.2 });
    for (let tick = 0; tick < 50; tick++) motion.tick(1);
    const here = Float64Array.from(motion.positions), before = new Float64Array(x.length);
    field.forces(here, before, start);
    motion.settleHere(hold);
    // At the moment it takes hold, the pull on every sphere is what it was.
    const now = new Float64Array(x.length);
    field.forces(here, now, motion.anchor, tether + hold);
    for (let k = 0; k < x.length; k++) expect(now[k]).toBeCloseTo(before[k], 9);
    // Anywhere else, it is the tether toward where the motion began and the hold toward where it settled, summed.
    const elsewhere = here.map((value, k) => value + 7 * Math.sin(k)), alone = new Float64Array(x.length), both = new Float64Array(x.length);
    field.forces(elsewhere, alone, start);
    field.forces(elsewhere, both, motion.anchor, tether + hold);
    for (let k = 0; k < x.length; k++) expect(both[k]).toBeCloseTo(alone[k] + hold * (here[k] - elsewhere[k]), 9);
    expect(motion.current.energy).toBeCloseTo(field.forces(here, new Float64Array(x.length), motion.anchor, tether + hold).energy, 9);
    // Anchored again, the tether is the field's own once more.
    motion.anchorHere();
    expect(motion.current.energy).toBeCloseTo(field.forces(motion.positions, new Float64Array(x.length), motion.positions).energy, 9);
  });

  it("measures the picture's size as its box's diagonal", () => {
    expect(diagonalOf(Float64Array.from([0, 0, 0, 3, 4, 12]))).toBe(13);
    expect(diagonalOf(new Float64Array(0))).toBe(0);
  });

  it("applies per-sphere tether strengths conservatively with mass-aware stiffness and zero force discontinuity on settleHere (2026-12-01)", () => {
    const { x } = scene();
    const base = scene({ ...SETTINGS, tether: 0.02 });
    const mass = Float64Array.from([1, 4, 1, 1, 2]);
    const field = new SpatialField(base.field.radii, base.field.springs, { ...SETTINGS, tether: 0.02 }, UP, undefined, mass);
    const anchor = x.map((value, k) => value + 5 * Math.cos(k + 1));
    const perSphere = Float64Array.from([0.5, 2.0, 0.02, 0.5, 1.0]);
    const force = new Float64Array(x.length);
    const reading = field.forces(x, force, anchor, 0.02, perSphere);
    // Exact negative energy gradient on every coordinate.
    const h = 1e-6;
    for (let k = 0; k < x.length; k++) {
      const plus = x.slice(), minus = x.slice();
      plus[k] += h; minus[k] -= h;
      const ePlus = field.forces(plus, new Float64Array(x.length), anchor, 0.02, perSphere).energy;
      const eMinus = field.forces(minus, new Float64Array(x.length), anchor, 0.02, perSphere).energy;
      expect(force[k]).toBeCloseTo(-(ePlus - eMinus) / (2 * h), 4);
    }
    // Stiffness adds max_i(tether_i / mass_i) = 0.5 (since 2.0/4 = 0.5 and 1.0/2 = 0.5).
    const unanchored = field.forces(x, new Float64Array(x.length)).stiffness;
    expect(reading.stiffness).toBeCloseTo(unanchored + 0.5, 12);

    // Uniform per-sphere tethers match the scalar tether path identically.
    const uniform = new Float64Array(5).fill(0.02);
    const fUniform = new Float64Array(x.length), fScalar = new Float64Array(x.length);
    expect(field.forces(x, fUniform, anchor, 0.02, uniform)).toEqual(field.forces(x, fScalar, anchor, 0.02));
    expect(Array.from(fUniform)).toEqual(Array.from(fScalar));

    // SpatialMotion.anchorWithTethers + settleHere preserves exact force continuity when settling hold engages.
    const motion = new SpatialMotion(field, x.slice(), { step: 0.5, drag: 0.2 });
    motion.anchorWithTethers(perSphere);
    for (let tick = 0; tick < 10; tick++) motion.tick(1);
    const here = motion.positions.slice();
    const before = new Float64Array(x.length);
    field.forces(here, before, motion.anchor, 0.02, perSphere);
    motion.settleHere(0.02);
    const after = new Float64Array(x.length);
    const bumped = Float64Array.from(perSphere, value => value + 0.02);
    field.forces(here, after, motion.anchor, 0.04, bumped);
    for (let k = 0; k < x.length; k++) expect(after[k]).toBeCloseTo(before[k], 9);

    // anchorHere clears per-sphere tethers back to the field's default scalar tether.
    motion.anchorHere();
    expect(motion.current.energy).toBeCloseTo(field.forces(motion.positions, new Float64Array(x.length), motion.positions).energy, 9);
    expect(() => motion.anchorWithTethers(Float64Array.from([0.5, -1, 0.5, 0.5, 0.5]))).toThrow("nonnegative");
    expect(() => motion.anchorWithTethers(Float64Array.from([0.5]))).toThrow("one per sphere");
  });
});

/** A generator of numbers in [0, 1) from a seed, the same on every machine. */
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 2 ** 32; };
}

/** A direction for spheres at one point that differs from pair to pair, as the layout's seeded one does. */
const PARTING = (low: number, high: number): { x: number; y: number; z: number } => {
  const x = Math.sin(low + 2 * high), y = Math.cos(3 * low + high), z = 0.25, length = Math.hypot(x, y, z);
  return { x: x / length, y: y / length, z: z / length };
};

/** The repulsion alone, the one force the approximation changes. */
const REPULSION: FieldSettings = { charge: 60, chargeRange: 0, gravity: 0, collisionGap: 0, collisionStiffness: 0, tether: 0, approximation: 0 };

/** Spheres scattered uniformly through a cube, with symbol-like radii. */
function cube(count: number, seed: number, side: number): { x: Float64Array; radii: Float64Array } {
  const next = seeded(seed);
  return {
    x: Float64Array.from({ length: 3 * count }, () => (next() - 0.5) * side),
    radii: Float64Array.from({ length: count }, () => 4 * Math.cbrt(1 + Math.floor(next() * 20)))
  };
}

/** A tree of springs over the spheres: each after the first to one before it, as a picture's references might hang. */
function hanging(count: number, seed: number): FieldSpring[] {
  const next = seeded(seed);
  return Array.from({ length: count - 1 }, (_, i) => ({ a: i + 1, b: Math.floor(next() * (i + 1)), rest: 40, strength: 0.25 }));
}

/** One evaluation of a field at these positions: its forces and its reading. */
function forcesOf(field: SpatialField, x: Float64Array, anchor?: Float64Array): { force: Float64Array; reading: FieldReading } {
  const force = new Float64Array(x.length);
  return { force, reading: field.forces(x, force, anchor) };
}

/** The error of some forces against the exact ones, over the exact ones, as a root of summed squares. */
function relativeRms(approximate: Float64Array, exact: Float64Array): number {
  let error = 0, scale = 0;
  for (let k = 0; k < exact.length; k++) { error += (approximate[k] - exact[k]) ** 2; scale += exact[k] ** 2; }
  return Math.sqrt(error / scale);
}

/** The greatest difference between two sets of forces, over the greatest force. */
const worstShare = (approximate: Float64Array, exact: Float64Array): number =>
  Math.max(...exact.map((value, k) => Math.abs(approximate[k] - value))) / Math.max(...exact.map(Math.abs));

describe("the approximated repulsion, summed through an octree (2026-10-28)", () => {
  it("is the sum over every pair at approximation zero, as a sum by hand gives it", () => {
    const { x, radii } = cube(300, 2, 400);
    const { force } = forcesOf(new SpatialField(radii, [], REPULSION, PARTING), x);
    const byHand = new Float64Array(x.length);
    for (let i = 0; i < radii.length; i++) for (let j = 0; j < radii.length; j++) {
      if (i === j) continue;
      const dx = x[3 * i] - x[3 * j], dy = x[3 * i + 1] - x[3 * j + 1], dz = x[3 * i + 2] - x[3 * j + 2], r = Math.hypot(dx, dy, dz);
      const push = REPULSION.charge / (r < 1 ? r : r * r);
      byHand[3 * i] += push * dx; byHand[3 * i + 1] += push * dy; byHand[3 * i + 2] += push * dz;
    }
    expect(worstShare(force, byHand)).toBeLessThan(1e-12);
  });

  it("walks the tree to the exact loop's forces, overlaps, stiffness and energy when it opens every cell", () => {
    const { x, radii } = cube(2000, 3, 700);
    // A crowd at one point, which only the parting direction can separate.
    for (const body of [7, 8, 9, 1999]) x.set(x.subarray(0, 3), 3 * body);
    const anchor = x.map((value, k) => value + 5 * Math.sin(k));
    for (const chargeRange of [0, 150]) {
      const settings = { ...SETTINGS, chargeRange, tether: 0.02 }, springs = hanging(2000, 4);
      const exact = forcesOf(new SpatialField(radii, springs, settings, PARTING), x, anchor);
      const walked = forcesOf(new SpatialField(radii, springs, { ...settings, approximation: 1e-9 }, PARTING), x, anchor);
      expect(worstShare(walked.force, exact.force)).toBeLessThan(1e-9);
      expect(walked.reading.overlaps).toBe(exact.reading.overlaps);
      expect(walked.reading.overlaps).toBeGreaterThan(100);
      expect(walked.reading.worstOverlap).toBe(exact.reading.worstOverlap);
      expect(Math.abs(walked.reading.stiffness / exact.reading.stiffness - 1)).toBeLessThan(1e-9);
      expect(Math.abs(walked.reading.energy / exact.reading.energy - 1)).toBeLessThan(1e-9);
    }
  });

  it("finds every overlap exactly at any approximation, and without repulsion gives the exact loop's forces to the last digit", () => {
    const { x, radii } = cube(1500, 5, 300);
    radii[42] = 70; // One sphere far larger than the rest, as the T3 bundle has.
    for (const body of [100, 101]) x.set(x.subarray(3 * 99, 3 * 100), 3 * body);
    const springs = hanging(1500, 6);
    for (const approximation of [0.5, 1.2]) {
      const exact = forcesOf(new SpatialField(radii, springs, SETTINGS, PARTING), x);
      const approximate = forcesOf(new SpatialField(radii, springs, { ...SETTINGS, approximation }, PARTING), x);
      expect(approximate.reading.overlaps).toBe(exact.reading.overlaps);
      expect(approximate.reading.overlaps).toBeGreaterThan(1000);
      expect(approximate.reading.worstOverlap).toBe(exact.reading.worstOverlap);
      const still = { ...SETTINGS, charge: 0 };
      const exactAlone = forcesOf(new SpatialField(radii, springs, still, PARTING), x);
      const treeAlone = forcesOf(new SpatialField(radii, springs, { ...still, approximation }, PARTING), x);
      expect(treeAlone.force).toEqual(exactAlone.force);
      expect(treeAlone.reading.stiffness).toBe(exactAlone.reading.stiffness);
      expect(treeAlone.reading.energy).toBe(exactAlone.reading.energy);
    }
  });

  it("approximates the repulsion within the error measured for it, and less as the approximation falls", () => {
    // Measured on this cloud on 2026-10-28, the root of the summed squared errors over the forces' own: 0.0024 at a
    // quarter, 0.0122 at a half, 0.0517 at one; and the stiffness read 0.10% under the exact field's at a half, the far
    // cells taken whole counting as their spheres at their centres. Each bound allows a tenth more, room for a change of
    // rounding and none for a change of method.
    const { x, radii } = cube(2000, 1, 600);
    const exactReading = forcesOf(new SpatialField(radii, [], REPULSION, PARTING), x), exact = exactReading.force;
    const halfStiffness = forcesOf(new SpatialField(radii, [], { ...REPULSION, approximation: 0.5 }, PARTING), x).reading.stiffness;
    expect(Math.abs(halfStiffness / exactReading.reading.stiffness - 1)).toBeLessThan(0.00115);
    const errorAt = (approximation: number): number => relativeRms(forcesOf(new SpatialField(radii, [], { ...REPULSION, approximation }, PARTING), x).force, exact);
    const [quarter, half, one] = [0.25, 0.5, 1].map(errorAt);
    expect(quarter).toBeLessThan(0.0026);
    expect(half).toBeLessThan(0.0134);
    expect(one).toBeLessThan(0.057);
    expect(quarter).toBeLessThan(half);
    expect(half).toBeLessThan(one);
  });

  it("pushes only nearly equally and oppositely: the net force is a small share of the forces, where exactly it is none", () => {
    // Measured 2026-10-28 on this cloud: the net force 0.000177 of the summed magnitudes at a half, against 5e-17 exactly.
    const { x, radii } = cube(2000, 1, 600);
    const netShare = (force: Float64Array): number => {
      const net = [0, 0, 0];
      let total = 0;
      for (let i = 0; i < force.length; i += 3) {
        for (let k = 0; k < 3; k++) net[k] += force[i + k];
        total += Math.hypot(force[i], force[i + 1], force[i + 2]);
      }
      return Math.hypot(...net) / total;
    };
    expect(netShare(forcesOf(new SpatialField(radii, [], REPULSION, PARTING), x).force)).toBeLessThan(1e-12);
    const approximate = netShare(forcesOf(new SpatialField(radii, [], { ...REPULSION, approximation: 0.5 }, PARTING), x).force);
    expect(approximate).toBeGreaterThan(0);
    expect(approximate).toBeLessThan(0.0002);
  });

  it("never pushes a sphere with itself, however coarse the approximation", () => {
    // A clump of sixteen and one sphere a hundred units off: the cell that holds them all is narrower than its distance
    // from the lone sphere's place to its centre of charge, so at a coarse approximation the lone sphere would take it
    // whole, itself among its spheres, and be pushed 12.9 percent harder than the clump pushes it (measured 2026-10-28).
    // Opened because it holds the sphere, it leaves the clump taken whole from a hundred units: 2e-7 from the exact sum.
    const clump = Array.from({ length: 16 }, (_, i) => [50 + 0.4 * Math.sin(i), 50 + 0.4 * Math.cos(2 * i), 50 + 0.4 * Math.sin(3 * i)]);
    const x = Float64Array.from([...clump.flat(), 150, 50, 50]), radii = new Float64Array(17).fill(1);
    const exact = forcesOf(new SpatialField(radii, [], REPULSION, PARTING), x).force;
    const coarse = forcesOf(new SpatialField(radii, [], { ...REPULSION, approximation: 1.5 }, PARTING), x).force;
    expect(worstShare(coarse, exact)).toBeLessThan(1e-3);
  });

  it("cuts the repulsion at a bounded reach sphere by sphere, as the exact loop does", () => {
    // Measured 2026-10-28: 0.0132 at a half with the reach at 120, against the exact loop with the same reach.
    const { x, radii } = cube(2000, 1, 600);
    const bounded = { ...REPULSION, chargeRange: 120 };
    const exact = forcesOf(new SpatialField(radii, [], bounded, PARTING), x).force;
    expect(relativeRms(forcesOf(new SpatialField(radii, [], { ...bounded, approximation: 1e-9 }, PARTING), x).force, exact)).toBeLessThan(1e-12);
    expect(relativeRms(forcesOf(new SpatialField(radii, [], { ...bounded, approximation: 0.5 }, PARTING), x).force, exact)).toBeLessThan(0.0145);
    // Unbounded, the far spheres would push too: the cut is really made.
    expect(relativeRms(forcesOf(new SpatialField(radii, [], REPULSION, PARTING), x).force, exact)).toBeGreaterThan(0.1);
  });

  it("agrees with the exact loop where there is little or nothing to approximate: one sphere, two, all at one point, a line", () => {
    const settings = { ...SETTINGS, tether: 0.01 };
    const scenes: Array<{ x: Float64Array; radii: Float64Array }> = [
      { x: Float64Array.from([3, -4, 5]), radii: Float64Array.from([4]) },
      { x: Float64Array.from([0, 0, 0, 9, 1, -2]), radii: Float64Array.from([4, 6]) },
      { x: Float64Array.from({ length: 150 }, (_, k) => [2, -1, 0.5][k % 3]), radii: new Float64Array(50).fill(4) },
      { x: Float64Array.from({ length: 1500 }, (_, k) => k % 3 === 0 ? (k / 3) * 3 - 750 : k % 3 === 1 ? 4 : -2), radii: new Float64Array(500).fill(2) }
    ];
    for (const { x, radii } of scenes) {
      const anchor = x.map(value => value + 1);
      const exact = forcesOf(new SpatialField(radii, [], settings, PARTING), x, anchor);
      for (const approximation of [1e-9, 0.7]) {
        const approximate = forcesOf(new SpatialField(radii, [], { ...settings, approximation }, PARTING), x, anchor);
        expect(approximate.force.every(Number.isFinite)).toBe(true);
        expect(approximate.reading.overlaps).toBe(exact.reading.overlaps);
        // Up to sixteen spheres share one leaf and are summed one by one, and a crowd at one point is taken whole only from
        // outside it, where that is exact. The line at 0.7 is approximated: 0.0264 measured on 2026-10-28, a tenth more allowed.
        if (approximation < 1e-6 || radii.length <= 50) expect(worstShare(approximate.force, exact.force)).toBeLessThan(1e-9);
        else expect(relativeRms(approximate.force, exact.force)).toBeLessThan(0.029);
      }
    }
  });

  it("parts a crowd at one point inside a larger cloud as the exact loop parts it", () => {
    const { x, radii } = cube(1000, 8, 500);
    const crowd = [10, 11, 12, 13, 14];
    for (const body of crowd) x.set([25, -40, 12], 3 * body);
    const exact = forcesOf(new SpatialField(radii, [], REPULSION, PARTING), x).force;
    const approximate = forcesOf(new SpatialField(radii, [], { ...REPULSION, approximation: 0.7 }, PARTING), x).force;
    expect(approximate.every(Number.isFinite)).toBe(true);
    // Within the crowd each pair pushes with the full charge along its parting direction, far more than the rest of
    // the cloud, so each member's force is the exact one's but for the far spheres' small share.
    for (const body of crowd) {
      const own = Math.hypot(exact[3 * body], exact[3 * body + 1], exact[3 * body + 2]);
      const error = Math.hypot(approximate[3 * body] - exact[3 * body], approximate[3 * body + 1] - exact[3 * body + 1], approximate[3 * body + 2] - exact[3 * body + 2]);
      expect(error / own).toBeLessThan(0.05);
    }
  });

  it("refuses an approximation that is not a finite, nonnegative number", () => {
    for (const approximation of [NaN, Infinity, -0.1]) {
      expect(() => new SpatialField(Float64Array.from([1]), [], { ...SETTINGS, approximation }, UP)).toThrow("nonnegative");
    }
  });
});

describe("one evaluation in steps (2026-10-28)", () => {
  it("sums the same numbers in steps as in one call, however the spheres are divided, exactly and through the tree", () => {
    const { x, radii } = cube(900, 11, 350);
    const anchor = x.map((value, k) => value - 3 * Math.cos(k));
    for (const approximation of [0, 0.6]) {
      const field = new SpatialField(radii, hanging(900, 12), { ...SETTINGS, approximation, tether: 0.02 }, PARTING);
      const whole = forcesOf(field, x, anchor);
      for (const sizes of [[900], [1, 899], [17, 300, 0, 583], [450, 450]]) {
        const force = new Float64Array(x.length), evaluation = field.begin(x, force, anchor);
        let from = 0;
        for (const size of sizes) { evaluation.step(from, from + size); from += size; }
        const reading = evaluation.finish();
        expect(force).toEqual(whole.force);
        expect([reading.stiffness, reading.overlaps, reading.worstOverlap, reading.energy]).toEqual([whole.reading.stiffness, whole.reading.overlaps, whole.reading.worstOverlap, whole.reading.energy]);
      }
    }
  });

  it("reads a past reading's energy in the middle of an evaluation without disturbing it", () => {
    // The energy of a reading is evaluated when it is first read, in scratch of its own, so that a frame that reads it
    // between two steps of the next evaluation leaves that evaluation's tree and sums as they were.
    const { x, radii } = cube(600, 14, 300);
    for (const approximation of [0, 0.5]) {
      const field = new SpatialField(radii, hanging(600, 15), { ...SETTINGS, approximation }, PARTING);
      const earlier = field.forces(x.map(value => value * 1.1), new Float64Array(x.length));
      const whole = forcesOf(field, x);
      const force = new Float64Array(x.length), evaluation = field.begin(x, force);
      evaluation.step(0, 300);
      expect(Number.isFinite(earlier.energy)).toBe(true);
      evaluation.step(300, 600);
      const reading = evaluation.finish();
      expect(force).toEqual(whole.force);
      expect([reading.stiffness, reading.overlaps, reading.worstOverlap]).toEqual([whole.reading.stiffness, whole.reading.overlaps, whole.reading.worstOverlap]);
    }
  });

  it("refuses a step out of order, a finish before every sphere, and an evaluation a later one has displaced", () => {
    const { field, x } = scene({ ...SETTINGS, approximation: 0.5 });
    const evaluation = field.begin(x, new Float64Array(x.length));
    expect(() => evaluation.step(1, 3)).toThrow("begins at sphere 0");
    evaluation.step(0, 2);
    expect(() => evaluation.step(2, 6)).toThrow("ends at 5");
    expect(() => evaluation.finish()).toThrow("every sphere");
    field.forces(x, new Float64Array(x.length));
    expect(() => evaluation.step(2, 5)).toThrow("later evaluation");
  });
});

describe("the motion through an approximated field (2026-10-28)", () => {
  /** Spheres where D3 seats a first picture, a spiral ball of radius ten times the cube root of each one's place. */
  const seat = (count: number): Float64Array => {
    const nodes: Array<{ x?: number; y?: number; z?: number }> = Array.from({ length: count }, () => ({}));
    forceSimulation(nodes, 3).stop();
    return Float64Array.from(nodes.flatMap(node => [node.x!, node.y!, node.z!]));
  };

  /** Ease as the page eases a first picture: free until it calms, then held where it stands, ticking until still. */
  const ease = (field: SpatialField, start: Float64Array, most: number): { ticks: number; still: boolean; held: number; last: number; worstRise: number } => {
    const x = Float64Array.from(start), motion = new SpatialMotion(field, x, MOTION);
    motion.release();
    const total = (energy: number): number => energy + motion.velocity.reduce((sum, v) => sum + v * v / 2, 0);
    let holding = false, quiet = 0, ticks = 0, held = NaN, last = NaN, worstRise = 0;
    while (ticks < most && quiet < QUIET_TICKS) {
      const tick = motion.tick(1);
      ticks++;
      const diagonal = diagonalOf(x, field.radii);
      if (!holding) {
        if (tick.moveMax <= UNFOLDED_FRACTION * diagonal) { motion.anchorHere(); holding = true; held = last = total(motion.current.energy); }
        continue;
      }
      const now = total(tick.energy);
      worstRise = Math.max(worstRise, (now - last) / Math.abs(last));
      last = now;
      quiet = tick.moveMax <= STILL_FRACTION * diagonal ? quiet + 1 : 0;
    }
    expect(x.every(Number.isFinite) && motion.velocity.every(Number.isFinite)).toBe(true);
    return { ticks, still: quiet >= QUIET_TICKS, held, last, worstRise };
  };

  it("eases clouds and chains until still, finite and losing energy, in about the exact field's ticks", () => {
    // Measured 2026-10-28 at a half, held then still: 325, 444, 330 and 462 ticks against the exact field's 314, 450, 335
    // and 477, the held energy falling in each while one tick could raise it by at most 2.8e-5 of itself, where the exact
    // field's never rose. The bounds allow a quarter more ticks and twice that rise. Larger settings rest less surely: at
    // 0.7 one of 36 such scenes, and at 0.9 three of the four pictures of this repository and the estate, never came to
    // rest (AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-28/Probes/approximation/README.md).
    const settings = { ...SETTINGS, tether: 0.02 }, count = 200;
    for (const seed of [3, 4]) {
      const next = seeded(seed), radii = Float64Array.from({ length: count }, () => 4 * Math.cbrt(1 + Math.floor(next() * 20)));
      const start = seat(count);
      for (const springs of [hanging(count, 10 + seed), Array.from({ length: count - 1 }, (_, i) => ({ a: i, b: i + 1, rest: 30, strength: 0.5 }))]) {
        const exact = ease(new SpatialField(radii, springs, settings, PARTING), start, 3000);
        const approximate = ease(new SpatialField(radii, springs, { ...settings, approximation: 0.5 }, PARTING), start, 3000);
        expect(exact.still && approximate.still).toBe(true);
        expect(approximate.ticks).toBeLessThan(1.25 * exact.ticks);
        expect(approximate.last).toBeLessThan(approximate.held);
        expect(approximate.worstRise).toBeLessThan(5e-5);
        expect(exact.worstRise).toBeLessThan(1e-9);
      }
    }
  }, 60_000);
});

describe("a tick taken in parts (2026-10-28)", () => {
  const crowd = (): { field: SpatialField; start: Float64Array } => {
    const { x, radii } = cube(240, 21, 300);
    for (const body of [5, 6]) x.set(x.subarray(0, 3), 3 * body);
    return { field: new SpatialField(radii, hanging(240, 22), { ...SETTINGS, approximation: 0.5, tether: 0.02 }, PARTING), start: x };
  };
  const state = (motion: SpatialMotion): number[] => [...motion.positions, ...motion.velocity];

  it("takes a tick in parts of any size to the whole tick's numbers, however the parts fall", () => {
    const { field, start } = crowd();
    const whole = new SpatialMotion(field, Float64Array.from(start), MOTION);
    whole.release();
    const ticks = [whole.tick(1), whole.tick(1, new Set([3])), whole.tick(0.5)];
    for (const spheres of [1, 7, 100, 239, 240, 1000]) {
      const parted = new SpatialMotion(field, Float64Array.from(start), MOTION);
      parted.release();
      const results: MotionTick[] = [];
      for (const [strength, fixed] of [[1, undefined], [1, new Set([3])], [0.5, undefined]] as const) {
        let result: MotionTick | null = null, parts = 0;
        while (!result) { result = parted.advance(strength, fixed, spheres); parts++; }
        if (spheres < 240) expect(parts).toBeGreaterThan(1);
        results.push(result);
      }
      expect(state(parted)).toEqual(state(whole));
      results.forEach((result, i) => expect([result.moveMax, result.stiffness, result.overlaps, result.worstOverlap]).toEqual([ticks[i].moveMax, ticks[i].stiffness, ticks[i].overlaps, ticks[i].worstOverlap]));
    }
  });

  it("reads stale forces in parts first, drops a substep being tried when refreshed, and still completes with every number finite", () => {
    const { field, start } = crowd();
    const motion = new SpatialMotion(field, Float64Array.from(start), MOTION);
    // The forces where the spheres stand are read in parts before the first substep: three parts of a hundred.
    expect(motion.advance(1, undefined, 100)).toBeNull();
    expect(motion.advance(1, undefined, 100)).toBeNull();
    let result: MotionTick | null = null, parts = 0;
    while (!result && parts < 1000) { result = motion.advance(1, undefined, 100); parts++; }
    expect(result).not.toBeNull();
    // A hand moves a sphere while a substep is being tried: the trial is dropped and the forces read again.
    expect(motion.advance(1, undefined, 50)).toBeNull();
    motion.positions[0] += 30;
    motion.refresh();
    expect(() => motion.current).not.toThrow();
    result = null; parts = 0;
    while (!result && parts < 1000) { result = motion.advance(1, undefined, 50); parts++; }
    expect(result).not.toBeNull();
    expect(motion.positions.every(Number.isFinite) && motion.velocity.every(Number.isFinite)).toBe(true);
  });

  it("goes on at a new strength or with a sphere newly held, keeping that sphere where the hand put it", () => {
    const { field, start } = crowd();
    const motion = new SpatialMotion(field, Float64Array.from(start), MOTION);
    expect(motion.advance(1, undefined, 60)).toBeNull();
    expect(motion.advance(1, undefined, 60)).toBeNull();
    const held = Float64Array.from(motion.positions.subarray(9, 12));
    let result: MotionTick | null = null, parts = 0;
    while (!result && parts < 1000) { result = motion.advance(0.5, new Set([3]), 60); parts++; }
    expect(result).not.toBeNull();
    expect(Array.from(motion.positions.subarray(9, 12))).toEqual(Array.from(held));
    expect(Array.from(motion.velocity.subarray(9, 12))).toEqual([0, 0, 0]);
  });

  it("refuses a part without a positive budget", () => {
    const { field, start } = crowd();
    const motion = new SpatialMotion(field, Float64Array.from(start), MOTION);
    expect(() => motion.advance(1, undefined, 0)).toThrow("positive budget");
    expect(() => motion.advance(1, undefined, NaN)).toThrow("positive budget");
  });
});

describe("per-sphere charge and gravity weights (Scan-root Flow Kuiper belt)", () => {
  it("stays strictly conservative: exact forces match the finite-difference gradient of energy for both separation settings", () => {
    const { x, radii } = cube(14, 71, 180);
    const springs = [{ a: 0, b: 1, rest: 40, strength: 0.4 }, { a: 1, b: 2, rest: 40, strength: 0.4 }];
    const chargeWeight = Float64Array.from([4.0, 2.5, 1.8, 0.4, 0.2, 0.2, 0.15, 0.15, 0.15, 0.1, 0.1, 0.1, 0.0, 0.3]);
    const gravityWeight = Float64Array.from([2.0, 1.4, 1.4, 0.5, 0.3, 0.3, 0.2, 0.2, 0.2, 0.15, 0.15, 0.15, 0.5, 0.4]);
    const eps = 1e-5;
    for (const componentSeparation of [0, 0.25]) {
      const field = new SpatialField(
        radii,
        springs,
        { ...SETTINGS, approximation: 0, componentSeparation, charge: 120, gravity: 0.02 },
        PARTING,
        undefined,
        undefined,
        undefined,
        chargeWeight,
        gravityWeight
      );
      const force = new Float64Array(x.length);
      field.forces(x, force);
      for (let k = 0; k < x.length; k++) {
        const plus = Float64Array.from(x), minus = Float64Array.from(x);
        plus[k] += eps; minus[k] -= eps;
        const ePlus = field.forces(plus, new Float64Array(x.length)).energy;
        const eMinus = field.forces(minus, new Float64Array(x.length)).energy;
        const numerical = -(ePlus - eMinus) / (2 * eps);
        expect(force[k]).toBeCloseTo(numerical, 4);
      }
      // Tree walk with small theta matches exact sum closely.
      const treeField = new SpatialField(
        radii,
        springs,
        { ...SETTINGS, approximation: 0.01, componentSeparation, charge: 120, gravity: 0.02 },
        PARTING,
        undefined,
        undefined,
        undefined,
        chargeWeight,
        gravityWeight
      );
      const treeForce = new Float64Array(x.length);
      const treeReading = treeField.forces(x, treeForce);
      const exactReading = field.forces(x, force);
      expect(treeReading.energy).toBeCloseTo(exactReading.energy, 4);
      for (let k = 0; k < x.length; k++) expect(treeForce[k]).toBeCloseTo(force[k], 4);
    }
  });

  it("holds a heavy-charge centre at the origin while light specks settle into a symmetric surrounding shell", () => {
    const n = 25;
    const radii = Float64Array.from({ length: n }, (_, i) => i === 0 ? 50 : 4);
    const chargeWeight = Float64Array.from({ length: n }, (_, i) => i === 0 ? 1.5 : 0.2);
    const gravityWeight = Float64Array.from({ length: n }, (_, i) => i === 0 ? 4.0 : 0.2);
    const x = new Float64Array(3 * n);
    for (let i = 1; i < n; i++) {
      const h = 1 - 2 * (i - 0.5) / (n - 1), ring = Math.sqrt(Math.max(0, 1 - h * h)), turn = i * Math.PI * (3 - Math.sqrt(5));
      x[3 * i] = 100 * ring * Math.cos(turn); x[3 * i + 1] = 100 * h; x[3 * i + 2] = 100 * ring * Math.sin(turn);
    }
    const field = new SpatialField(
      radii,
      [],
      { ...SETTINGS, approximation: 0.3, charge: 160, gravity: 0.015, componentSeparation: 0.2, tether: 0 },
      PARTING,
      undefined,
      undefined,
      undefined,
      chargeWeight,
      gravityWeight
    );
    const motion = new SpatialMotion(field, x, MOTION);
    for (let tick = 0; tick < 800; tick++) motion.tick(1);
    const centreDist = Math.hypot(x[0], x[1], x[2]);
    expect(centreDist).toBeLessThan(15);
    let minOuter = Infinity, maxOuter = 0;
    for (let i = 1; i < n; i++) {
      const d = Math.hypot(x[3 * i] - x[0], x[3 * i + 1] - x[1], x[3 * i + 2] - x[2]);
      minOuter = Math.min(minOuter, d);
      maxOuter = Math.max(maxOuter, d);
    }
    expect(minOuter).toBeGreaterThan(60);
    expect(maxOuter).toBeLessThan(350);
  });
});

describe("3D Flow apical/basal polarity and outward radial X-Z pull (2026-12-07)", () => {
  it("stays strictly conservative: exact forces match the finite-difference gradient of energy across gravityYScale, componentSeparation, and weights", () => {
    const { x, radii } = cube(10, 91, 220);
    // Two connected components (0-1-2-3-4 and 5-6-7) plus two single-node isolates (8 and 9).
    const springs: FieldSpring[] = [
      { a: 0, b: 1, rest: 45, strength: 0.35 },
      { a: 1, b: 2, rest: 45, strength: 0.35 },
      { a: 2, b: 3, rest: 45, strength: 0.35 },
      { a: 3, b: 4, rest: 45, strength: 0.35 },
      { a: 5, b: 6, rest: 50, strength: 0.3 },
      { a: 6, b: 7, rest: 50, strength: 0.3 }
    ];
    const polarity: FieldPolarity = {
      vertical: Float64Array.from([1, 0.4, 0, -0.5, -0.95, 0.85, 0, -0.8, 0.9, -0.7]),
      outward: Float64Array.from([1, 0.3, 0, 0, 0, 0.9, 0.2, 0, 1, 0]),
      verticalStiffness: 0.08,
      verticalSpan: 180,
      gravityYScale: 0.72,
      outwardCoeff: 0.09,
      outwardRadius: 190
    };
    const gravityWeight = Float64Array.from([1.8, 1.2, 1.0, 1.4, 2.2, 1.5, 1.0, 1.3, 0.25, 0.25]);
    const mass = Float64Array.from([2, 1, 1, 1, 3, 2, 1, 1, 1, 1]);
    const eps = 1e-5;

    for (const componentSeparation of [0, 0.35]) {
      for (const useWeights of [false, true]) {
        const field = new SpatialField(
          radii,
          springs,
          { ...SETTINGS, approximation: 0, componentSeparation, charge: 90, gravity: 0.02, tether: 0.01 },
          PARTING,
          undefined,
          useWeights ? mass : undefined,
          undefined,
          undefined,
          useWeights ? gravityWeight : undefined,
          polarity
        );
        const anchor = x.map((value, k) => value + 4 * Math.sin(k + 2));
        const force = new Float64Array(x.length);
        field.forces(x, force, anchor);
        for (let k = 0; k < x.length; k++) {
          const plus = Float64Array.from(x), minus = Float64Array.from(x);
          plus[k] += eps; minus[k] -= eps;
          const ePlus = field.forces(plus, new Float64Array(x.length), anchor).energy;
          const eMinus = field.forces(minus, new Float64Array(x.length), anchor).energy;
          expect(force[k], `coord=${k} sep=${componentSeparation} w=${useWeights}`).toBeCloseTo(-(ePlus - eMinus) / (2 * eps), 4);
        }
      }
    }
  });

  it("imposes exact zero net polarity force per connected component and leaves single-node isolates completely untouched", () => {
    const { x, radii } = cube(8, 37, 200);
    const springs: FieldSpring[] = [
      { a: 0, b: 1, rest: 40, strength: 0.3 },
      { a: 1, b: 2, rest: 40, strength: 0.3 },
      { a: 2, b: 3, rest: 40, strength: 0.3 },
      { a: 4, b: 5, rest: 40, strength: 0.3 }
    ]; // Components: [0,1,2,3], [4,5], [6], [7]
    const polarity: FieldPolarity = {
      vertical: Float64Array.from([1, 0.2, -0.3, -0.9, 0.8, -0.6, 1, -1]),
      outward: Float64Array.from([1, 0.4, 0, 0, 0.9, 0, 1, 0.5]),
      verticalStiffness: 0.09,
      verticalSpan: 170,
      gravityYScale: 1,
      outwardCoeff: 0.08,
      outwardRadius: 160
    };
    const base = new SpatialField(radii, springs, { ...SETTINGS, gravity: 0.02, componentSeparation: 0.2 }, PARTING);
    const polarized = new SpatialField(radii, springs, { ...SETTINGS, gravity: 0.02, componentSeparation: 0.2 }, PARTING, undefined, undefined, undefined, undefined, undefined, polarity);
    const fBase = new Float64Array(x.length), fPol = new Float64Array(x.length);
    base.forces(x, fBase);
    polarized.forces(x, fPol);
    // Net added force on each component sums to zero on all three axes.
    for (const comp of [[0, 1, 2, 3], [4, 5], [6], [7]]) {
      for (let axis = 0; axis < 3; axis++) {
        let sum = 0;
        for (const i of comp) sum += fPol[3 * i + axis] - fBase[3 * i + axis];
        expect(Math.abs(sum)).toBeLessThan(1e-10);
      }
    }
    // Single-node isolates (6 and 7) feel bit-for-bit identical forces even with gravityYScale < 1.
    const relaxedY = new SpatialField(radii, springs, { ...SETTINGS, gravity: 0.02, componentSeparation: 0.2 }, PARTING, undefined, undefined, undefined, undefined, undefined, { ...polarity, gravityYScale: 0.35 });
    const fRelaxed = new Float64Array(x.length);
    relaxedY.forces(x, fRelaxed);
    for (const iso of [6, 7]) {
      for (let axis = 0; axis < 3; axis++) {
        expect(fRelaxed[3 * iso + axis]).toBeCloseTo(fBase[3 * iso + axis], 12);
      }
    }
  });

  it("loses energy monotonically, settles cleanly to rest, lifts apical doors above basal foundations, and pushes doors outward in X-Z", () => {
    // 6-node layered tree: 2 apical doors -> 2 mid services -> 2 basal foundations
    const radii = new Float64Array(6).fill(5);
    const springs: FieldSpring[] = [
      { a: 0, b: 2, rest: 65, strength: 0.3 },
      { a: 1, b: 3, rest: 65, strength: 0.3 },
      { a: 2, b: 3, rest: 65, strength: 0.2 },
      { a: 2, b: 4, rest: 65, strength: 0.3 },
      { a: 3, b: 4, rest: 65, strength: 0.3 },
      { a: 2, b: 5, rest: 65, strength: 0.3 },
      { a: 3, b: 5, rest: 65, strength: 0.3 }
    ];
    const polarity: FieldPolarity = {
      vertical: Float64Array.from([1, 1, 0, 0, -0.9, -0.9]),
      outward: Float64Array.from([1, 1, 0, 0, 0, 0]),
      verticalStiffness: 0.09,
      verticalSpan: 160,
      gravityYScale: 0.72,
      outwardCoeff: 0.09,
      outwardRadius: 180
    };
    const field = new SpatialField(radii, springs, { ...SETTINGS, approximation: 0, charge: 100, gravity: 0.015, tether: 0 }, PARTING, undefined, undefined, undefined, undefined, undefined, polarity);
    const x = Float64Array.from([-20, -10, 15, 25, -5, -18, -10, 12, 8, 14, 15, -6, 5, 30, 4, -8, 28, -9]);
    const motion = new SpatialMotion(field, x, MOTION);
    motion.release();
    let prevTotal = Infinity;
    let last = motion.tick(1);
    for (let tick = 0; tick < 6000; tick++) {
      last = motion.tick(1);
      let kinetic = 0;
      for (const v of motion.velocity) kinetic += v * v / 2;
      expect(last.energy + kinetic).toBeLessThan(prevTotal + 1e-5);
      prevTotal = last.energy + kinetic;
      if (last.moveMax < 1e-7) break;
    }
    expect(last.moveMax).toBeLessThan(1e-6);
    const force = new Float64Array(x.length);
    field.forces(x, force);
    expect(Math.max(...force.map(Math.abs))).toBeLessThan(1e-4);

    // Apical doors (0, 1) rose decisively above mid (2, 3) and basal (4, 5), and sit bounded within reasonable radius
    const meanY = (ids: number[]): number => ids.reduce((s, i) => s + x[3 * i + 1], 0) / ids.length;
    expect(meanY([0, 1])).toBeGreaterThan(meanY([2, 3]) + 30);
    expect(meanY([2, 3])).toBeGreaterThan(meanY([4, 5]) + 30);
    const cx = [0, 1, 2, 3, 4, 5].reduce((s, i) => s + x[3 * i], 0) / 6;
    const cz = [0, 1, 2, 3, 4, 5].reduce((s, i) => s + x[3 * i + 2], 0) / 6;
    const meanRxz = (ids: number[]): number => ids.reduce((s, i) => s + Math.hypot(x[3 * i] - cx, x[3 * i + 2] - cz), 0) / ids.length;
    expect(meanRxz([0, 1])).toBeGreaterThan(meanRxz([4, 5]));
    expect(meanRxz([0, 1])).toBeLessThan(500);
  });

  it("isolates neutral spheres from vertical polarity reaction forces and stays strictly conservative with per-component spans, weights, and gravityYScales", () => {
    // Component 0: [0, 1, 2, 3, 4] -> 3 strongly apical doors (0, 1, 2), 1 basal foundation (3), 1 neutral test (4)
    // Component 1: [5, 6, 7]       -> 1 apical (5), 1 basal (6), 1 neutral test (7) with distinct smaller per-component scale
    // Isolate:     [8]
    const { x, radii } = cube(9, 107, 240);
    const springs: FieldSpring[] = [
      { a: 0, b: 3, rest: 50, strength: 0.35 },
      { a: 1, b: 3, rest: 50, strength: 0.35 },
      { a: 2, b: 3, rest: 50, strength: 0.35 },
      { a: 4, b: 3, rest: 40, strength: 0.35 },
      { a: 5, b: 6, rest: 45, strength: 0.3 },
      { a: 7, b: 6, rest: 45, strength: 0.3 }
    ];
    const polarity: FieldPolarity = {
      vertical: Float64Array.from([0.95, 0.9, 0.85, -0.5, 0, 0.7, -0.6, 0, 0.8]),
      outward: Float64Array.from([0.9, 0.85, 0.8, 0, 0, 0.5, 0, 0, 0.9]),
      verticalStiffness: 0.08,
      verticalSpan: 300,
      verticalSpans: Float64Array.from([320, 320, 320, 320, 320, 55, 55, 55, 0]),
      verticalWeights: Float64Array.from([2.5, 2.0, 1.8, 4.0, 1.0, 1.3, 1.6, 1.0, 1.0]),
      gravityYScale: 0.68,
      gravityYScales: Float64Array.from([0.68, 0.68, 0.68, 0.68, 0.68, 1.0, 1.0, 1.0, 1.0]),
      outwardCoeff: 0.07,
      outwardRadius: 300,
      outwardRadii: Float64Array.from([340, 340, 340, 340, 340, 75, 75, 75, 40]),
      outwardWeights: Float64Array.from([2.0, 1.8, 1.5, 1.0, 1.0, 1.2, 1.0, 1.0, 1.0])
    };
    const base = new SpatialField(radii, springs, { ...SETTINGS, approximation: 0, charge: 90, gravity: 0.02, componentSeparation: 0.2 }, PARTING);
    // Keep gravityYScale = 1 in isolation check so we isolate pure vertical polarity force on neutral spheres (4 and 7).
    const isoPolarity: FieldPolarity = { ...polarity, gravityYScale: 1, gravityYScales: new Float64Array(9).fill(1), outwardCoeff: 0 };
    const polarizedYOnly = new SpatialField(radii, springs, { ...SETTINGS, approximation: 0, charge: 90, gravity: 0.02, componentSeparation: 0.2 }, PARTING, undefined, undefined, undefined, undefined, undefined, isoPolarity);
    const fBase = new Float64Array(x.length), fIso = new Float64Array(x.length);
    base.forces(x, fBase);
    polarizedYOnly.forces(x, fIso);

    // Neutral tests (4 and 7) feel IDENTICALLY ZERO vertical polarity force despite strong apical/basal imbalance!
    expect(fIso[3 * 4 + 1] - fBase[3 * 4 + 1]).toBe(0);
    expect(fIso[3 * 7 + 1] - fBase[3 * 7 + 1]).toBe(0);
    // Polarized nodes still conserve exact zero net vertical force per component when component buoyancy is disabled.
    for (const comp of [[0, 1, 2, 3, 4], [5, 6, 7]]) {
      let sumY = 0;
      for (const i of comp) sumY += fIso[3 * i + 1] - fBase[3 * i + 1];
      expect(Math.abs(sumY)).toBeLessThan(1e-11);
    }

    // Exact finite-difference energy gradient check with ALL per-component arrays + weights + mass active.
    const mass = Float64Array.from([2, 1, 1, 3, 1, 1, 2, 1, 1]);
    const gWeight = Float64Array.from([1.5, 1.2, 1.1, 2.0, 1.0, 1.3, 1.4, 1.0, 0.3]);
    const fullField = new SpatialField(radii, springs, { ...SETTINGS, approximation: 0, charge: 90, gravity: 0.02, componentSeparation: 0.25, tether: 0.01 }, PARTING, undefined, mass, undefined, undefined, gWeight, polarity);
    const anchor = x.map((v, k) => v + 3 * Math.cos(k + 1));
    const force = new Float64Array(x.length);
    fullField.forces(x, force, anchor);
    const eps = 1e-5;
    for (let k = 0; k < x.length; k++) {
      const plus = Float64Array.from(x), minus = Float64Array.from(x);
      plus[k] += eps; minus[k] -= eps;
      const ePlus = fullField.forces(plus, new Float64Array(x.length), anchor).energy;
      const eMinus = fullField.forces(minus, new Float64Array(x.length), anchor).energy;
      expect(force[k], `coord=${k}`).toBeCloseTo(-(ePlus - eMinus) / (2 * eps), 4);
    }
  });

  it("rejects invalid FieldPolarity arrays and constants", () => {
    const radii = Float64Array.from([4, 4]);
    const valid: FieldPolarity = { vertical: Float64Array.from([0.5, -0.5]), outward: Float64Array.from([0.5, 0]), verticalStiffness: 0.05, verticalSpan: 120, gravityYScale: 0.75, outwardCoeff: 0.04, outwardRadius: 100 };
    expect(() => new SpatialField(radii, [], SETTINGS, UP, undefined, undefined, undefined, undefined, undefined, { ...valid, vertical: Float64Array.from([1.5, 0]) })).toThrow("vertical polarity");
    expect(() => new SpatialField(radii, [], SETTINGS, UP, undefined, undefined, undefined, undefined, undefined, { ...valid, outward: Float64Array.from([-0.1, 0]) })).toThrow("outward polarity");
    expect(() => new SpatialField(radii, [], SETTINGS, UP, undefined, undefined, undefined, undefined, undefined, { ...valid, outwardRadius: 0 })).toThrow("Polarity field constants");
    expect(() => new SpatialField(radii, [], SETTINGS, UP, undefined, undefined, undefined, undefined, undefined, { ...valid, gravityYScale: 0 })).toThrow("Polarity field constants");
    expect(() => new SpatialField(radii, [], SETTINGS, UP, undefined, undefined, undefined, undefined, undefined, { ...valid, verticalSpans: Float64Array.from([-1, 10]) })).toThrow("vertical polarity spans");
    expect(() => new SpatialField(radii, [], SETTINGS, UP, undefined, undefined, undefined, undefined, undefined, { ...valid, verticalWeights: Float64Array.from([-0.5, 1]) })).toThrow("vertical polarity weights");
    expect(() => new SpatialField(radii, [], SETTINGS, UP, undefined, undefined, undefined, undefined, undefined, { ...valid, gravityYScales: Float64Array.from([0, 1]) })).toThrow("vertical gravity scales");
    expect(() => new SpatialField(radii, [], SETTINGS, UP, undefined, undefined, undefined, undefined, undefined, { ...valid, outwardRadii: Float64Array.from([0, 50]) })).toThrow("outward polarity radii");
    expect(() => new SpatialField(radii, [], SETTINGS, UP, undefined, undefined, undefined, undefined, undefined, { ...valid, outwardWeights: Float64Array.from([-1, 1]) })).toThrow("outward polarity weights");
    expect(() => new SpatialField(radii, [], SETTINGS, UP, undefined, undefined, undefined, undefined, undefined, { ...valid, directedEdges: [{ up: 0, down: 0, height: 10, strength: 0.2 }] })).toThrow("directed vertical hinge");
    expect(() => new SpatialField(radii, [], SETTINGS, UP, undefined, undefined, undefined, undefined, undefined, { ...valid, directedEdges: [{ up: 0, down: 1, height: -5, strength: 0.2 }] })).toThrow("directed vertical hinge");
    expect(() => new SpatialField(radii, [], SETTINGS, UP, undefined, undefined, undefined, undefined, undefined, { ...valid, directedEdges: [{ up: 0, down: 1, height: 10, strength: -0.1 }] })).toThrow("directed vertical hinge");
  });

  it("enforces exact energy conservation (< 1e-5), zero net force, and one-sided cutoff for directed vertical ordering hinges and inter-component buoyancy", () => {
    // Two components: a 3-node runtime chain (0 -> 1 -> 2) and a 2-node basal build-manifest cluster (3, 4).
    const radii = Float64Array.from([4, 4, 4, 4, 4]);
    const springs: FieldSpring[] = [
      { a: 0, b: 1, rest: 40, strength: 0.3 },
      { a: 1, b: 2, rest: 40, strength: 0.3 },
      { a: 3, b: 4, rest: 30, strength: 0.3 }
    ];
    // Edge (0 -> 1) is violated (y0 - y1 = -10 < 20); edge (1 -> 2) is already satisfied (y1 - y2 = 30 > 20 -> zero hinge force!).
    // Build cluster (3, 4) starts inverted above runtime chain (y ≈ +80) to test inter-component buoyancy.
    const x = Float64Array.from([
      10, -5, 5,
      -5, 5, -10,
      0, -25, 12,
      40, 82, 0,
      55, 78, 8
    ]);
    const polarity: FieldPolarity = {
      vertical: Float64Array.from([0.9, 0.1, -0.7, -0.85, -0.85]),
      outward: Float64Array.from([0.9, 0, 0, 0, 0]),
      verticalStiffness: 0.04,
      verticalSpan: 90,
      gravityYScale: 0.85,
      outwardCoeff: 0.2,
      outwardRadius: 110,
      componentBuoyancyStiffness: 0.05,
      directedEdges: [
        { up: 0, down: 1, height: 20, strength: 0.45 },
        { up: 1, down: 2, height: 20, strength: 0.45 }
      ]
    };
    const mass = Float64Array.from([1, 2, 1, 1.5, 1]);
    const gWeight = Float64Array.from([1.2, 1.0, 1.3, 0.9, 1.1]);
    const field = new SpatialField(
      radii,
      springs,
      { charge: 40, chargeRange: 0, approximation: 0, gravity: 0.015, componentSeparation: 0.2, collisionGap: 2, collisionStiffness: 3, tether: 0 },
      PARTING,
      undefined,
      mass,
      undefined,
      undefined,
      gWeight,
      polarity
    );
    const force = new Float64Array(x.length);
    field.forces(x, force);

    const h = 1e-5;
    for (let k = 0; k < x.length; k++) {
      const plus = Float64Array.from(x), minus = Float64Array.from(x);
      plus[k] += h; minus[k] -= h;
      const ePlus = field.forces(plus, new Float64Array(x.length)).energy;
      const eMinus = field.forces(minus, new Float64Array(x.length)).energy;
      expect(Math.abs(force[k] - -(ePlus - eMinus) / (2 * h)), `coord=${k}`).toBeLessThan(1e-5);
    }

    // Isolate pure directedEdges: violated edge (0 -> 1) pushes 0 up and 1 down equally; satisfied edge (1 -> 2) exerts identically 0.
    const hingeOnly = new SpatialField(
      radii,
      [],
      { charge: 0, chargeRange: 0, approximation: 0, gravity: 0, collisionGap: 0, collisionStiffness: 0, tether: 0 },
      PARTING,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      {
        vertical: new Float64Array(5),
        outward: new Float64Array(5),
        verticalStiffness: 0,
        verticalSpan: 0,
        gravityYScale: 1,
        outwardCoeff: 0,
        outwardRadius: 50,
        directedEdges: polarity.directedEdges
      }
    );
    const fHinge = new Float64Array(x.length);
    const rHinge = hingeOnly.forces(x, fHinge);
    // q = 20 - (-5 - 5) = 30; strength = 0.45 -> fy = 13.5, E = 0.5 * 0.45 * 900 = 202.5
    expect(fHinge[1]).toBeCloseTo(13.5, 10);
    expect(fHinge[4]).toBeCloseTo(-13.5, 10);
    expect(fHinge[7]).toBe(0);
    expect(rHinge.energy).toBeCloseTo(202.5, 10);
    expect(rHinge.stiffness).toBeCloseTo(0.9, 10);
  });

  it("enforces exact energy conservation (< 1e-5), smooth origin behavior, wall cutoff, and bounded curvature for perimeter-envelope door pull", () => {
    // 5-node component spanning exact centroid (0), interior (1), near-wall (2), exterior past wall (3), and non-door anchor (4).
    const radii = new Float64Array(5).fill(4);
    const springs: FieldSpring[] = [
      { a: 0, b: 4, rest: 40, strength: 0.25 },
      { a: 1, b: 4, rest: 40, strength: 0.25 },
      { a: 2, b: 4, rest: 40, strength: 0.25 },
      { a: 3, b: 4, rest: 40, strength: 0.25 }
    ];
    // Choose coordinates whose exact X-Z centroid is (0, 0):
    // node 0 at (0, 0, 0) [exact center!], node 1 at (45, 5, -30) [rho ≈ 57 < 120],
    // node 2 at (-95, -5, 40) [rho ≈ 104 < 120], node 3 at (180, 10, -20) [rho ≈ 182 > 120 outside wall],
    // node 4 at (-130, -10, 10) [balances sumX = 0, sumZ = 0].
    const x = Float64Array.from([
      0, 0, 0,
      45, 5, -30,
      -95, -5, 40,
      180, 10, -20,
      -130, -10, 10
    ]);
    const polarity: FieldPolarity = {
      vertical: new Float64Array(5),
      outward: Float64Array.from([1, 0.9, 0.8, 1, 0]),
      verticalStiffness: 0,
      verticalSpan: 0,
      gravityYScale: 1,
      outwardCoeff: 0.6,
      outwardRadius: 120,
      outwardWeights: Float64Array.from([1.5, 1.2, 1.0, 1.4, 1.0])
    };
    const field = new SpatialField(
      radii,
      springs,
      { charge: 0, chargeRange: 0, approximation: 0, gravity: 0, collisionGap: 0, collisionStiffness: 0, tether: 0 },
      PARTING,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      polarity
    );
    const force = new Float64Array(x.length);
    const reading = field.forces(x, force);
    expect(force.every(Number.isFinite)).toBe(true);
    expect(reading.energy).toBeGreaterThan(0);

    // Exact negative energy gradient to < 1e-5 across EVERY coordinate (center, interior, near-wall, exterior).
    const h = 1e-5;
    for (let k = 0; k < x.length; k++) {
      const plus = Float64Array.from(x), minus = Float64Array.from(x);
      plus[k] += h; minus[k] -= h;
      const ePlus = field.forces(plus, new Float64Array(x.length)).energy;
      const eMinus = field.forces(minus, new Float64Array(x.length)).energy;
      const numerical = -(ePlus - eMinus) / (2 * h);
      expect(Math.abs(force[k] - numerical), `coord=${k}`).toBeLessThan(1e-5);
    }

    // Exact zero net force on X, Y, Z across the component.
    for (let axis = 0; axis < 3; axis++) {
      let sum = 0;
      for (let i = 0; i < 5; i++) sum += force[3 * i + axis];
      expect(Math.abs(sum)).toBeLessThan(1e-11);
    }

    // Curvature bound at exact center (node 0 has alpha = 0.6 * 1.5 = 0.9, eps = 0.12 * 120 -> curv <= (1/0.12 - 1) * 0.9 = 6.6).
    const plain = new SpatialField(
      radii,
      springs,
      { charge: 0, chargeRange: 0, approximation: 0, gravity: 0, collisionGap: 0, collisionStiffness: 0, tether: 0 },
      PARTING
    );
    const addedStiff = reading.stiffness - plain.forces(x, new Float64Array(x.length)).stiffness;
    expect(addedStiff).toBeGreaterThan(0.9);
    expect(addedStiff).toBeLessThanOrEqual(0.9 * (1 / 0.12) + 1e-9);

    // Exterior node 3 (rho > wall) contributes zero energy and zero own outward force when all other nodes have outward=0.
    const exteriorOnly = new SpatialField(
      radii,
      springs,
      { charge: 0, chargeRange: 0, approximation: 0, gravity: 0, collisionGap: 0, collisionStiffness: 0, tether: 0 },
      PARTING,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      { ...polarity, outward: Float64Array.from([0, 0, 0, 1, 0]) }
    );
    const fExt = new Float64Array(x.length), fPlain = new Float64Array(x.length);
    const rExt = exteriorOnly.forces(x, fExt);
    const rPlain = plain.forces(x, fPlain);
    expect(rExt.energy).toBeCloseTo(rPlain.energy, 12);
    expect(Array.from(fExt)).toEqual(Array.from(fPlain));
  });
});

describe("conservative vertical hinge and component depth", () => {
  const x = Float64Array.from([1,2,3, 20,13,9, 32,6,-10, 45,26,9, 51,42,8, 99,98,97]);
  const springs = [{ a: 0, b: 1, rest: 30, strength: .2 }, { a: 1, b: 2, rest: 25, strength: .3 },
    { a: 3, b: 4, rest: 20, strength: .2 }];
  const weights = Float64Array.from([1,4,2,0,0,5]);
  const polarity: FieldPolarity = {
    vertical: new Float64Array(6), outward: new Float64Array(6), verticalStiffness: 0, verticalSpan: 0,
    gravityYScale: 1, outwardCoeff: 0, outwardRadius: 1,
    directedEdges: [{ up: 0, down: 1, height: 12, strength: .8 }]
  };
  const settings = { ...SETTINGS, charge: 0, collisionStiffness: 0, gravity: 0 };
  const depth = { depthAxis: SPATIAL_FRAME_FORWARD, depthStiffness: .25 };
  const radii = new Float64Array(6).fill(2);
  const plain = new SpatialField(radii, springs, settings, UP);

  it("confines only designated stars along Y with a conservative step bound", () => {
    const belt = new Float64Array([.125, 0]);
    const field = new SpatialField(new Float64Array(2).fill(1), [], { ...settings, equatorial: belt }, UP);
    const at = new Float64Array([4, -7, 9, 2, 6, -1]), out = new Float64Array(6);
    expect(field.forces(at, out).stiffness).toBe(.25);
    expect([...out]).toEqual([0, .875, 0, 0, 0, 0]);
    const errors = out.map((v, i) => {
      const plus = at.slice(), minus = at.slice(), h = 1e-5;
      plus[i] += h; minus[i] -= h;
      return Math.abs(v + (energyAt(field, plus) - energyAt(field, minus)) / (2*h));
    });
    expect(Math.max(...errors)).toBeLessThan(1e-9);
  });

  it.each(["hinge", "depth"])("matches the exact energy gradient and balances each component for %s", term => {
    const field = new SpatialField(radii, springs, term === "depth" ? { ...settings, ...depth } : settings,
      UP, undefined, undefined, [], undefined, weights, term === "hinge" ? polarity : undefined);
    const out = new Float64Array(x.length), base = out.slice();
    const reading = field.forces(x,out);
    plain.forces(x,base);
    expect(reading.stiffness).toBeCloseTo(.5 + (term === "hinge" ? 1.6 : 2), 12);
    const delta = out.map((v,i) => v - base[i]);
    expect(Math.abs(delta[term === "hinge" ? 1 : 0])).toBeGreaterThan(.1);
    expect([...delta.slice(9)]).toEqual(new Array(9).fill(0));
    for (const start of [0,1,2]) expect(delta[start]+delta[start+3]+delta[start+6]).toBeCloseTo(0,12);
    const errors = out.map((v,i) => {
      const plus = x.slice(), minus = x.slice(), h = 1e-5;
      plus[i] += h; minus[i] -= h;
      return Math.abs(v + (energyAt(field, plus) - energyAt(field, minus)) / (2*h));
    });
    expect(Math.max(...errors)).toBeLessThan(1e-7);
    const moved = x.map((v,i) => v + (i < 9 ? 12 : -200));
    expect(energyAt(field,moved)).toBeCloseTo(reading.energy,10);
  });

  it("rejects non-unit axes and ignores a zero restraint", () => {
    expect(() => new SpatialField(radii,springs,{ ...settings, depthStiffness: 1 },UP)).toThrow(/unit axis/);
    expect(() => new SpatialField(radii,springs,{ ...depth, ...settings, depthStiffness: 1, depthAxis: [0,0,0] },UP)).toThrow(/unit axis/);
    const off = new SpatialField(radii,springs,{ ...settings, ...depth, depthStiffness: 0 },UP);
    expect(energyAt(off,x)).toBe(energyAt(plain,x));
  });

  it.each([0, .3])("settles with decreasing total energy and no residual overlap at approximation %s", approximation => {
    const connected = [...springs, { a: 2, b: 3, rest: 25, strength: .25 }, { a: 4, b: 5, rest: 30, strength: .3 }];
    const field = new SpatialField(radii,connected,{ ...SETTINGS, approximation, ...depth },UP,
      undefined,undefined,[],undefined,undefined,polarity);
    const motion = new SpatialMotion(field,x.slice(),MOTION);
    motion.release();
    let last = Infinity, move = Infinity, overlaps = Infinity;
    let peakIncrease = -Infinity;
    for (let i = 0; i < 22000 && move > 1e-7; i++) {
      const tick = motion.tick(1);
      const total = tick.energy + motion.velocity.reduce((s,v) => s + v*v/2, 0);
      peakIncrease = Math.max(peakIncrease, total - last);
      last = total;
      move = tick.moveMax;
      overlaps = tick.overlaps;
    }
    expect(Number.isFinite(last)).toBe(true);
    expect(peakIncrease).toBeLessThan(1e-8);
    expect(move).toBeLessThan(1e-7);
    expect(overlaps).toBe(0);

    // Separate components can drift relative to one another even after internal convergence.
    const loose = new SpatialMotion(new SpatialField(radii,springs,{ ...SETTINGS, approximation, ...depth },UP,
      undefined,undefined,[],undefined,undefined,polarity),x.slice(),MOTION);
    loose.release();
    let tick = loose.tick(1);
    const initial = tick.energy;
    for (let i = 1; i < 6000; i++) tick = loose.tick(1);
    expect(tick.energy).toBeLessThan(initial);
    expect(tick.moveMax).toBeLessThan(1e-3);
    expect(tick.overlaps).toBe(0);
  });
});
