import { Color, InstancedMesh, Matrix4, Mesh, NoToneMapping, PerspectiveCamera, SRGBColorSpace, Quaternion, Raycaster, Scene, SphereGeometry, Vector2, Vector3, type DataTexture, type ShaderMaterial, type WebGLRenderer } from "three";
import { describe, expect, it } from "vitest";

import { choosePalette, DEFAULT_PALETTE, GRAPHITE_VIVID, PAPER } from "../palette";
import { veiledBagTint } from "./forceGraphAppearance";
import { createSpatialBuffers, DEFAULT_VEIL_FROST, drawSpatialGraphOnChange, pickedAt, screenWireIntersectsFrustum, type SpatialWrapperUnit } from "./forceGraphBatches";
import { wrapperHull, type GroupShape } from "./forceGraphWrappers";

interface Node { id: string; publicSymbols: string[]; x: number; y: number; z: number; radius: number; color: string; ring?: string }
interface Link { source: Node; target: Node; width: number; color: string; visible: boolean; arrow: number }
const node = (id: string, x: number, y: number, z: number, radius = 4): Node => ({ id, x, y, z, radius, color: "#0091ff", publicSymbols: [] });
const link = (source: Node, target: Node, width = 1): Link => ({ source, target, width, color: "rgba(255, 255, 255, 0.16)", visible: true, arrow: 0 });
const setup = (sphere?: (node: Node) => boolean, renderer?: WebGLRenderer, onPortsChanged?: () => void) => {
  const scene = new Scene(), camera = new PerspectiveCamera(60, 1, .1, 20000);
  camera.position.z = 1000; camera.updateMatrixWorld();
  const buffers = createSpatialBuffers<Node, Link>(scene, {
    radius: node => node.radius, nodeColor: node => node.color, linkColor: link => link.color,
    linkWidth: link => link.width, linkVisible: link => link.visible, arrowLength: link => link.arrow, ring: node => node.ring ?? null, sphere
  }, renderer, onPortsChanged);
  return { scene, camera, buffers, draw: (nodes = 0, wires = 1) => buffers.update(camera, 1000, 1000, nodes, wires, new Vector3()) };
};

describe("direct spatial buffers", () => {
  it("reuses directional ports, updates their roles and draws nothing after focus clears", () => {
    let changes = 0;
    const { buffers } = setup(undefined, undefined, () => { changes++; });
    const points = buffers.focusedEndpoints;
    expect(points.visible).toBe(false);
    const end = { x: 1.2, y: 2, z: 3, role: "offers" } as const;
    buffers.setFocusedEndpoints([end, { ...end, x: 9, role: "uses" }]);
    const geometry = points.geometry;
    expect(points.visible).toBe(true);
    expect(geometry.drawRange.count).toBe(2);
    expect([...geometry.attributes.offer.array]).toEqual([1, 0]);
    expect([...geometry.attributes.emphasis.array]).toEqual([1, 1]);
    expect(geometry.attributes.position.getX(1)).toBe(9);
    buffers.setFocusedEndpoints([{ ...end, role: "uses", opacity: 0.22 }]);
    expect(points.geometry).toBe(geometry);
    expect(geometry.attributes.offer.getX(0)).toBe(0);
    expect(geometry.attributes.emphasis.getX(0)).toBeCloseTo(0.22, 4);
    expect(geometry.drawRange.count).toBe(1);
    buffers.setFocusedEndpoints([{ ...end, role: "uses", opacity: 0.22 }]);
    expect(changes).toBe(2);
    buffers.setFocusedEndpoints([{ ...end, role: "uses", opacity: 1 }]);
    expect(changes).toBe(3);
    expect(geometry.attributes.emphasis.getX(0)).toBe(1);
    buffers.setFocusedEndpoints([]);
    buffers.setFocusedEndpoints([]);
    expect(changes).toBe(4);
    expect(points.visible).toBe(false);
    expect(geometry.drawRange.count).toBe(0);
    buffers.dispose();
    expect(points.parent).toBeNull();
  });

  it("caps distant stars in CSS pixels and recovers the physical radius up close", () => {
    const { camera, buffers, draw } = setup();
    const star = { ...node("star", 0, 0, 0, 44), overview: { maxPx: 2.8, baseDist: 1000 } };
    buffers.setData({ nodes: [star], links: [] });
    const radius = (distance: number): number => {
      camera.position.z = distance;
      camera.updateMatrixWorld();
      draw(1);
      return buffers.nodes.mesh.instanceMatrix.array[0];
    };
    const far = radius(1000);
    expect(far * 500 * Math.sqrt(3) / Math.sqrt(1e6 - far*far)).toBeCloseTo(2.8, 5);
    expect(radius(475)).toBeCloseTo(22.77, 1);
    expect(radius(250)).toBe(44);
  });
  it("draws a sphere's backing marks only where it is large enough on screen: its rim in the spheres' buffer, its rings in a batch of their own that takes no pointer", () => {
    const scene = new Scene(), camera = new PerspectiveCamera(60, 1, .1, 20000);
    camera.position.z = 1000; camera.updateMatrixWorld();
    // At 1000 units, 1000 px tall and 60 degrees, a unit stands 0.866 px on screen: radius 20 is 17 px, radius 4 is 3.5 px.
    const backing = { big: { rim: true, rings: ["tests"] as const }, small: { rim: true, rings: ["tests"] as const }, plain: { rim: false, rings: [] as const } };
    const buffers = createSpatialBuffers<Node, Link>(scene, {
      radius: node => node.radius, nodeColor: node => node.color, linkColor: link => link.color, linkWidth: link => link.width,
      linkVisible: link => link.visible, arrowLength: link => link.arrow, ring: () => null, backing: node => backing[node.id as keyof typeof backing]
    });
    const big = node("big", 0, 0, 0, 20), small = node("small", 100, 0, 0, 4), plain = node("plain", -100, 0, 0, 20);
    buffers.setData({ nodes: [big, small, plain], links: [] });
    buffers.update(camera, 1000, 1000, 0, 1, new Vector3());
    const rim = (entry: { slot: number }): number => buffers.nodes.mesh.geometry.getAttribute("spatialChanged").getX(entry.slot);
    const [bigEntry, smallEntry, plainEntry] = buffers.nodes.entries;
    expect(rim(bigEntry), "the large documented sphere's rim, 2 px").toBe(4);
    expect(rim(smallEntry), "the small one is too small to carry it").toBe(0);
    expect(rim(plainEntry)).toBe(0);
    const rings = buffers.backing, values = rings.mesh.geometry.getAttribute("spatialBacking");
    expect(rings.entries.map(entry => entry.enabled), "enabled where a ring is worn").toEqual([true, true, false]);
    expect(rings.mesh.count, "only the large sphere's ring is drawn").toBe(1);
    expect(rings.entries[0].slot).toBe(0);
    expect([values.getX(0), values.getY(0), values.getW(0)], "the tests' ring alone, a 2 px line at full strength").toEqual([1, 2, 1]);
    expect(buffers.nodes.mesh.geometry.getAttribute("spatialChanged").getY(bigEntry.slot), "and the rim at full strength").toBe(1);
    expect(values.getZ(0)).toBeCloseTo(20 * Math.sqrt(1000 ** 2 / (1000 ** 2 - 400)) * (1 / Math.tan(Math.PI / 6)) * 500 / 1000, 3);
    // The small sphere's tests ring is uploaded beyond the drawn prefix, with code 1.
    expect(values.getX(rings.entries[1].slot)).toBe(1);
    // No ring is a hit target of its own.
    const hits: unknown[] = [];
    rings.mesh.raycast(new Raycaster(new Vector3(0, 0, 1000), new Vector3(0, 0, -1)), hits as never);
    expect(hits).toEqual([]);
    buffers.dispose();
  });

  it("keeps body sizes, wire scale and surface endpoints rigid through an orbit about a translated target", () => {
    const { buffers, camera } = setup();
    const target = new Vector3(200, -150, 80);
    const a = node("near", 240, -150, 500, 7), b = node("far", 200, -200, -200, 13);
    buffers.setData({ nodes: [a, b], links: [link(a, b)] });
    const frames: number[][] = [];
    for (const angle of [0, Math.PI / 2, Math.PI, Math.PI * 1.5, 2 * Math.PI]) {
      camera.position.copy(target).add(new Vector3(1000 * Math.sin(angle), 0, 1000 * Math.cos(angle)));
      camera.lookAt(target); camera.updateMatrixWorld();
      buffers.update(camera, 1000, 1000, .3, .9, target);
      const matrix = new Matrix4();
      const radii = buffers.nodes.entries.map(entry => { buffers.nodes.mesh.getMatrixAt(entry.slot, matrix); return matrix.elements[0]; });
      buffers.lines.mesh.getMatrixAt(buffers.lines.entries[0].slot, matrix);
      const scale = (buffers.lines.mesh.material as unknown as { uniforms: { spatialWidthScale: { value: number } } }).uniforms.spatialWidthScale.value;
      frames.push([...radii, scale, ...new Vector3().applyMatrix4(matrix).toArray(), ...new Vector3(0, 0, 1).applyMatrix4(matrix).toArray()]);
    }
    for (const frame of frames) frame.forEach((value, index) => expect(value).toBeCloseTo(frames[0][index], 6));
    expect(frames[0][0] / frames[0][1]).toBeCloseTo(7 / 13, 6);
    buffers.dispose();
  });

  it("uploads real sphere vertices, colors and alpha without constructing a scene object per node", () => {
    const { buffers, scene, draw } = setup(), a = node("a", 20, -8, 4, 7), b = node("b", -30, 17, 90, 13);
    a.color = "#12345633"; b.color = "#ff6600";
    buffers.setData({ nodes: [a, b], links: [] }); draw();
    // The four instance batches and the backing rings' (2026-11-27), the pooled live peek-wires batch, the one mesh
    // of every wrapper (2026-11-05) and the two of what the shells' skins show within them (2026-11-06), whatever the picture holds.
    expect(scene.children).toHaveLength(10);
    const { mesh, entries } = buffers.nodes;
    for (const entry of entries) {
      const matrix = new Matrix4(); mesh.getMatrixAt(entry.slot, matrix);
      const actual = mesh.geometry.getAttribute("position"), reference = new SphereGeometry(entry.data.radius, 12, 12);
      for (let i = 0; i < actual.count; i++) {
        const expected = new Vector3().fromBufferAttribute(reference.getAttribute("position"), i).add(new Vector3(entry.data.x, entry.data.y, entry.data.z));
        const drawn = new Vector3().fromBufferAttribute(actual, i).applyMatrix4(matrix);
        expect(drawn.distanceTo(expected)).toBeLessThan(2e-6);
      }
      expect(mesh.geometry.index!.array).toEqual(reference.index!.array);
      reference.dispose();
    }
    const color = new Color(); mesh.getColorAt(entries[0].slot, color);
    expect(color.r).toBeCloseTo(new Color("#123456").r, 7);
    expect(mesh.geometry.getAttribute("spatialOpacity").getX(entries[0].slot)).toBeCloseTo(0.2 * 0.94, 7);
    expect(mesh.geometry.getAttribute("spatialOpacity").getX(entries[1].slot)).toBeCloseTo(0.94, 7);
    buffers.dispose(); expect(scene.children).toHaveLength(0);
  });

  it("keeps surviving bindings and batches when membership, appearance, identity or coordinates change", () => {
    const { buffers, draw } = setup(), a = node("a", -20, 0, 0), b = node("b", 20, 0, 0), c = node("c", 100, 0, 0);
    const ab = link(a, b, 2.05), bc = link(b, c);
    buffers.setData({ nodes: [a, b, c], links: [ab, bc] }); draw();
    const binding = buffers.lines.entries[0], mesh = buffers.lines.mesh;
    expect(mesh.geometry.getAttribute("spatialWidth").getX(binding.slot)).toBeCloseTo(2.1, 6);
    a.id = "renamed"; a.x = -80; ab.color = "rgba(214, 178, 240, 0.55)"; ab.visible = false;
    buffers.invalidateAppearance(); buffers.setData({ nodes: [a, b], links: [ab] }); draw();
    expect(buffers.lines.entries).toEqual([binding]); expect(buffers.lines.mesh).toBe(mesh);
    expect(binding.enabled).toBe(false); expect(mesh.count).toBe(0);
    // The wire runs between the spheres' drawn surfaces: one radius in from each centre, here 4 at resistance 0.
    const matrix = new Matrix4(); mesh.getMatrixAt(binding.slot, matrix);
    expect(new Vector3().applyMatrix4(matrix).x).toBe(-76);
    expect(new Vector3(0, 0, 1).applyMatrix4(matrix).x).toBe(16);
    expect(mesh.geometry.getAttribute("spatialOpacity").getX(binding.slot)).toBeCloseTo(.55, 6);
    ab.visible = true; buffers.invalidateAppearance(); draw(); expect(mesh.count).toBe(1);
    buffers.dispose();
  });

  it("orders translucent instances by depth, culls the view and keeps hidden graph members addressable", () => {
    const { buffers, draw } = setup(), a = node("near", 0, 0, 200), b = node("far", 0, 0, -200);
    buffers.setData({ nodes: [a, b], links: [] }); draw();
    const [near, far] = buffers.nodes.entries;
    expect(far.slot).toBe(0); expect(near.slot).toBe(1);
    b.z = 400; draw(); expect(near.slot).toBe(0); expect(far.slot).toBe(1);
    b.x = 10000; draw(); expect(buffers.nodes.mesh.count).toBe(1);
    expect(far.slot).toBeGreaterThanOrEqual(buffers.nodes.mesh.count);
    expect(buffers.nodes.entries).toHaveLength(2);
    buffers.dispose();
  });

  it("rebinds packed endpoint indices when membership order changes, retaining exact depth and identity ties", () => {
    const { buffers, draw } = setup(), a = node("near", 0, 0, 0), b = node("far", 20, 0, -1e-6), c = node("third", -20, 0, -100);
    const ab = link(a, b), bc = link(b, c);
    buffers.setData({ nodes: [a, b, c], links: [ab, bc] }); draw();
    const [near, far] = buffers.nodes.entries, bindings = [...buffers.lines.entries];
    // Their projected Float32 depths coincide; transparent ordering still compares their full depths.
    expect(far.slot).toBeLessThan(near.slot);
    b.z = 0; a.x = 70; c.y = 45;
    buffers.setData({ nodes: [c, b, a], links: [bc, ab] }); draw();
    expect(buffers.nodes.entries[2]).toBe(near); expect(buffers.nodes.entries[1]).toBe(far);
    expect(near.slot).toBeLessThan(far.slot); // Exact ties retain creation order, not the new membership order.
    expect(buffers.lines.entries).toEqual([bindings[1], bindings[0]]);
    for (const entry of buffers.lines.entries) {
      const matrix = new Matrix4(); buffers.lines.mesh.getMatrixAt(entry.slot, matrix);
      const { source, target } = entry.data, from = new Vector3(source.x, source.y, source.z), to = new Vector3(target.x, target.y, target.z);
      // The wire's ends stand one radius in from each centre, on the line between them.
      // The uploaded matrix is single precision, so the ends are read to a hundredth.
      expect(new Vector3().applyMatrix4(matrix).distanceTo(from)).toBeCloseTo(4, 2);
      expect(new Vector3(0, 0, 1).applyMatrix4(matrix).distanceTo(to)).toBeCloseTo(4, 2);
      expect(new Vector3().applyMatrix4(matrix).distanceTo(to) + 4).toBeCloseTo(from.distanceTo(to), 2);
    }
    buffers.dispose();
  });

  it("grows buffers for a large graph without growing its scene-object count or replacing survivors", () => {
    const { buffers, scene, draw } = setup();
    const nodes = Array.from({ length: 2000 }, (_, i) => node(String(i), (i % 20) * 10 - 100, (Math.floor(i / 20) % 20) * 10 - 100, -Math.floor(i / 400) * 10));
    const links = nodes.slice(1).map((n, i) => link(nodes[i], n));
    buffers.setData({ nodes: nodes.slice(0, 2), links: links.slice(0, 1) }); draw();
    const first = buffers.nodes.entries[0], batch = buffers.nodes.mesh;
    buffers.setData({ nodes, links }); draw();
    expect(scene.children).toHaveLength(10); expect(buffers.nodes.mesh).toBe(batch); expect(buffers.nodes.entries[0]).toBe(first);
    expect(buffers.nodes.entries).toHaveLength(2000); expect(buffers.lines.entries).toHaveLength(1999);
    buffers.setData({ nodes: nodes.slice(0, 1), links: [] }); draw();
    expect(buffers.nodes.entries).toEqual([first]); expect(batch.count).toBe(1); expect(buffers.lines.mesh.count).toBe(0);
    buffers.dispose();
  });

  it("rings a sphere that says it has more, at its drawn radius and turned to the camera, and leaves the others bare", () => {
    const { buffers, camera, draw } = setup(), a = node("more", 40, -20, 10, 7), b = node("whole", -60, 30, -50, 13);
    a.ring = "#0091ffd9";
    buffers.setData({ nodes: [a, b], links: [] }); draw();
    expect(buffers.rings.entries).toHaveLength(2);
    expect(buffers.rings.mesh.count).toBe(1);
    const ring = buffers.rings.entries[0], bare = buffers.rings.entries[1];
    expect(ring.enabled).toBe(true); expect(bare.enabled).toBe(false);
    expect(buffers.rings.mesh.geometry.getAttribute("spatialOpacity").getX(ring.slot)).toBeCloseTo(0xd9 / 255, 6);
    // Drawn after the spheres and writing no depth, so that it cuts no wire.
    expect(buffers.rings.mesh.renderOrder).toBeGreaterThan(buffers.nodes.mesh.renderOrder);
    expect(buffers.rings.mesh.material.depthWrite).toBe(false);
    const matrix = new Matrix4(), position = new Vector3(), rotation = new Quaternion(), size = new Vector3();
    for (const angle of [0, Math.PI / 3, Math.PI]) {
      camera.position.set(1000 * Math.sin(angle), 200, 1000 * Math.cos(angle)); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
      draw();
      buffers.rings.mesh.getMatrixAt(ring.slot, matrix); matrix.decompose(position, rotation, size);
      expect(position.distanceTo(new Vector3(a.x, a.y, a.z))).toBeLessThan(1e-3);
      expect(size.x).toBeCloseTo(7, 4);
      // Turned to the camera from every side: the ring's rotation is the camera's own.
      expect(Math.abs(rotation.dot(camera.quaternion))).toBeCloseTo(1, 5);
    }
    // The ring follows the appearance: taken away, it is gone at the next draw, the binding kept.
    a.ring = undefined; buffers.invalidateAppearance(); draw();
    expect(buffers.rings.mesh.count).toBe(0); expect(buffers.rings.entries[0]).toBe(ring); expect(ring.enabled).toBe(false);
    buffers.dispose();
  });

  it("picks the actual uploaded sphere and projected wire and rejects points outside their strokes", () => {
    const { buffers, camera, draw } = setup(), a = node("a", -100, 0, 0, 12), b = node("b", 100, 0, 0, 12), wire = link(a, b, 4);
    buffers.setData({ nodes: [a, b], links: [wire] }); draw();
    const ray = new Raycaster(); ray.setFromCamera(new Vector2(0, 0), camera);
    expect(buffers.pickNode(ray)).toBeUndefined(); expect(buffers.pickLink(ray, camera)).toBe(wire);
    ray.setFromCamera(new Vector2(0, .02), camera); expect(buffers.pickLink(ray, camera)).toBeUndefined();
    const projected = new Vector3(a.x, a.y, a.z).project(camera); ray.setFromCamera(new Vector2(projected.x, projected.y), camera);
    expect(buffers.pickNode(ray)).toBe(a);
    buffers.dispose();
  });

  it("keeps a clipped tapered wire pickable in either direction while rejecting a point outside its bounds", () => {
    const { buffers, camera, draw } = setup(), a = node("behind", -10, 0, 1100), b = node("ahead", 100, 0, -1000);
    const wire = link(a, b, 4), ray = new Raycaster();
    for (const reversed of [false, true]) {
      wire.source = reversed ? b : a; wire.target = reversed ? a : b;
      buffers.setData({ nodes: [a, b], links: [wire] }); draw(0, .5);
      ray.setFromCamera(new Vector2(0, 0), camera);
      expect(buffers.pickLink(ray, camera)).toBe(wire);
      ray.setFromCamera(new Vector2(0, .1), camera);
      expect(buffers.pickLink(ray, camera)).toBeUndefined();
    }
    buffers.dispose();
  });

  it("keeps a citation arrow in its target sphere's units: its length and its tip follow the drawn radius as the node resistance changes", () => {
    const { buffers, camera, draw } = setup(), a = node("source", -100, 10, 20, 7), b = node("target", 60, -35, -80, 13);
    const wire = link(a, b); wire.arrow = 4; wire.color = "rgba(214, 178, 240, 0.55)";
    buffers.setData({ nodes: [a, b], links: [wire] });
    // All bodies use the orbit target's depth, preserving relative world sizes through an orbit.
    const depth = camera.position.z, pixelScale = Math.abs(camera.projectionMatrix.elements[5]) * 1000 / 2;
    for (const [resistance, factor] of [[0, 1], [1, depth / pixelScale]]) {
      draw(resistance, .5);
      const entry = buffers.arrows.entries[0], matrix = new Matrix4();
      buffers.arrows.mesh.getMatrixAt(entry.slot, matrix);
      const tail = new Vector3().applyMatrix4(matrix), tip = new Vector3(0, 0, 1).applyMatrix4(matrix);
      expect(tail.distanceTo(tip)).toBeCloseTo(4 * factor, 5);
      expect(tip.distanceTo(new Vector3(b.x, b.y, b.z))).toBeCloseTo(13 * factor, 5);
      expect(buffers.arrows.mesh.geometry.getAttribute("spatialOpacity").getX(entry.slot)).toBeCloseTo(1.65, 6);
    }
    buffers.dispose();
  });

  it("uploads each wire's one colour whole and draws semi-transparent wires after solid spheres with depthWrite disabled to prevent z-fighting", () => {
    const { buffers, draw } = setup(), a = node("a", -100, 0, 0), b = node("b", 100, 0, 0), c = node("c", 0, 100, 0);
    const ab = link(a, b), bc = link(b, c), ca = link(c, a);
    ca.color = "rgba(233, 152, 77, 0.35)";
    buffers.setData({ nodes: [a, b, c], links: [ab, bc, ca] }); draw();
    // A wire carries one RGB for its whole length and no flow number: the colour that ran along a reference wire
    // by its directions (2026-10-30) was withdrawn on 2026-10-31.
    const colors = buffers.lines.mesh.instanceColor!, orange = new Color("rgb(233, 152, 77)");
    const rgb = (slot: number): number[] => [colors.getX(slot), colors.getY(slot), colors.getZ(slot)];
    expect(rgb(buffers.lines.entries[0].slot)).toEqual([1, 1, 1]);
    expect(rgb(buffers.lines.entries[1].slot)).toEqual([1, 1, 1]);
    rgb(buffers.lines.entries[2].slot).forEach((value, i) => expect(value).toBeCloseTo([orange.r, orange.g, orange.b][i], 5));
    expect(buffers.lines.mesh.geometry.getAttribute("spatialFlow")).toBeUndefined();
    expect((buffers.lines.mesh.material as unknown as { uniforms: Record<string, unknown> }).uniforms.spatialOffers).toBeUndefined();
    expect(buffers.lines.mesh.renderOrder).toBeGreaterThan(buffers.nodes.mesh.renderOrder);
    expect(buffers.lines.mesh.renderOrder).toBeGreaterThan(buffers.arrows.mesh.renderOrder);
    expect(buffers.lines.mesh.renderOrder).toBeLessThan(buffers.wrappers.renderOrder);
    expect(buffers.lines.mesh.material.depthWrite).toBe(false);
    expect(buffers.lines.mesh.material.depthTest).toBe(true);
    buffers.dispose();
  });

  it("trims a wire to its spheres' drawn surfaces and leaves no wire between spheres that touch", () => {
    const { buffers, draw } = setup(), a = node("a", -100, 0, 0, 10), b = node("b", 100, 0, 0, 30), c = node("c", -100, 50, 0, 40);
    const ab = link(a, b), ac = link(a, c);
    buffers.setData({ nodes: [a, b, c], links: [ab, ac] }); draw();
    const matrix = new Matrix4();
    buffers.lines.mesh.getMatrixAt(buffers.lines.entries[0].slot, matrix);
    expect(new Vector3().applyMatrix4(matrix).x).toBe(-90);
    expect(new Vector3(0, 0, 1).applyMatrix4(matrix).x).toBe(70);
    // a and c stand 50 apart with radii 10 and 40: nothing is drawn between them, though the pair stays addressable.
    expect(buffers.lines.mesh.count).toBe(1);
    expect(buffers.lines.entries).toHaveLength(2);
    expect(buffers.lines.entries[1].slot).toBeGreaterThanOrEqual(buffers.lines.mesh.count);
    // Drawn larger at resistance 1, the spheres take more of the wire.
    draw(1, .5);
    buffers.lines.mesh.getMatrixAt(buffers.lines.entries[0].slot, matrix);
    expect(new Vector3().applyMatrix4(matrix).x).toBeGreaterThan(-90);
    buffers.dispose();
  });
});

describe("spatial redraw", () => {
  it("redraws explicit picture changes, accumulated camera movement, resizing and context restoration", () => {
    const camera = new PerspectiveCamera(90, 1, 1, 10000);
    camera.position.z = 1000;
    let revision = 2 ** 24, frames = 0, observed = 0;
    const listeners = new Map<string, () => void>();
    const renderer = {
      domElement: { width: 1000, height: 1000, addEventListener: (name: string, callback: () => void) => listeners.set(name, callback) },
      getClearColor: (color: Color) => color.set(0), getClearAlpha: () => 1, setSize: () => {}
    } as unknown as WebGLRenderer;
    const composer = { render: () => { frames++; } };
    drawSpatialGraphOnChange(camera, renderer, composer, () => [revision], () => { observed++; });
    composer.render();
    for (let i = 0; i < 20; i++) composer.render();
    expect(frames).toBe(1);
    expect(observed).toBe(21); // A reveal can proceed even when the previous piece did not need redrawing.
    revision++;
    composer.render();
    expect(frames).toBe(2); // Revisions must not lose increments at Float32's integer limit.
    for (let i = 0; i < 100; i++) { camera.position.z += 1e-6; composer.render(); }
    expect(frames).toBeGreaterThan(2); // Individually subpixel moves eventually change the uploaded picture.
    const beforeResize = frames;
    renderer.setSize(1000, 1000);
    composer.render();
    expect(frames).toBe(beforeResize + 1); // A same-size canvas assignment still clears its drawing buffer.
    listeners.get("webglcontextrestored")!();
    composer.render();
    expect(frames).toBe(beforeResize + 2);
  });

  it("redraws a resistance change but ignores subpixel damping once uploaded transforms stop changing", () => {
    const camera = new PerspectiveCamera(90, 1, 1, 10000); camera.position.z = 1000;
    let resistance = .5, frames = 0;
    const renderer = {
      domElement: { width: 1000, height: 1000, addEventListener: () => {} },
      getClearColor: (color: Color) => color.set(0), getClearAlpha: () => 1, setSize: () => {}
    } as unknown as WebGLRenderer;
    const composer = { render: () => { frames++; } };
    drawSpatialGraphOnChange(camera, renderer, composer, () => [resistance]);
    composer.render(); expect(frames).toBe(1);
    camera.position.z += 1e-7; composer.render(); expect(frames).toBe(1);
    camera.position.z += 1; composer.render(); expect(frames).toBe(2);
    resistance = 1; composer.render(); expect(frames).toBe(3);
    composer.render(); expect(frames).toBe(3);
  });
});

describe("the wrappers' mesh (2026-11-05)", () => {
  const shape = (seed: string): GroupShape => ({ seed, members: [{ id: seed, x: 0, y: 0, z: 0, radius: 4 }, { id: `${seed}+`, x: 40, y: 0, z: 0, radius: 4 }] });
  const hulls = new Map(["a", "b"].map(seed => [seed, wrapperHull(shape(seed), 6)]));
  const wrappers = (buffers: ReturnType<typeof setup>["buffers"]) => buffers.wrappers.userData.spatialWrappers as { look: string; seeds: string[]; popping: string[]; vertices: number; triangles: number };

  const wrapperData = (buffers: ReturnType<typeof setup>["buffers"]) => {
    const mat = buffers.wrappers.material as unknown as { uniforms: { uWrapperData: { value: { image: { data: Float32Array; width: number } } } } };
    const tex = mat.uniforms.uWrapperData.value.image;
    const ranges = (buffers.wrappers.userData.spatialWrappers as { ranges: Array<{ seed: string; group: number; x: number; y: number; z: number; scale: number; radius: number; alpha: number; lit: boolean }> }).ranges;
    return {
      ranges,
      xform: (group: number) => [tex.data[group * 4], tex.data[group * 4 + 1], tex.data[group * 4 + 2], tex.data[group * 4 + 3]],
      style: (group: number) => {
        const at = (tex.width + group) * 4;
        return { alpha: tex.data[at], lit: tex.data[at + 1], dissolve: tex.data[at + 2], hover: tex.data[at + 3] };
      }
    };
  };

  it("draws nothing while off, streams live positions in DataTexture without re-allocating vertex buffers, and follows motion", () => {
    const { buffers, draw } = setup(), a = node("a", 0, 0, 0), b = node("b", 300, 0, 0), c = node("c", -300, 0, 0);
    buffers.setData({ nodes: [a, b, c], links: [] });
    buffers.setWrappers(["a", "b"], seed => hulls.get(seed), "off"); draw();
    expect(buffers.wrappers.visible).toBe(false);
    expect(buffers.wrappers.geometry.getAttribute("position")).toBeUndefined();
    buffers.setWrappers(["a", "b", "c"], seed => hulls.get(seed), "skin"); draw();
    expect(buffers.wrappers.visible).toBe(true);
    // A seed without a hull yet is not drawn; the others upload static local positions once and stream world transforms via DataTexture.
    expect(wrappers(buffers)).toMatchObject({ look: "skin", seeds: ["a", "b"], popping: [] });
    expect(wrappers(buffers).triangles).toBe((hulls.get("a")!.triangles.length + hulls.get("b")!.triangles.length) / 3);
    const posAttrBefore = buffers.wrappers.geometry.getAttribute("position");
    const dataBefore = wrapperData(buffers);
    const rangeA = dataBefore.ranges.find(r => r.seed === "a")!;
    const rangeB = dataBefore.ranges.find(r => r.seed === "b")!;
    expect(dataBefore.xform(rangeA.group)).toEqual([0, 0, 0, 1]);
    expect(dataBefore.xform(rangeB.group)).toEqual([300, 0, 0, 1]);
    // Moving `b` updates ONLY the DataTexture transform (zero vertex buffer reallocation or local vertex rewrite!).
    b.x = 600; draw();
    expect(buffers.wrappers.geometry.getAttribute("position")).toBe(posAttrBefore);
    expect(wrapperData(buffers).xform(rangeB.group)).toEqual([600, 0, 0, 1]);
    buffers.setWrappers([], () => undefined, "off"); draw();
    expect(buffers.wrappers.visible).toBe(false);
    buffers.dispose();
  });

  it("picks the wrapper in front, leaves out one bursting open, and marks the hovered one in DataTexture", () => {
    const { buffers, camera, draw } = setup(), a = node("a", 0, 0, 0), b = node("b", 300, 0, 0);
    buffers.setData({ nodes: [a, b], links: [] });
    buffers.setWrappers(["a", "b"], seed => hulls.get(seed), "skin");
    buffers.styleWrappers({ alpha: () => 1, scale: () => 1, hovered: "a", popping: new Set() }); draw();
    const raycaster = new Raycaster(); raycaster.setFromCamera(new Vector2(0, 0), camera);
    expect(buffers.pickWrapper(raycaster)?.seed).toBe("a");
    // The wrapper is met before the sphere it holds.
    expect(buffers.pickWrapper(raycaster)!.distance).toBeLessThan(buffers.pickNodeHit(raycaster)!.distance);
    const d1 = wrapperData(buffers);
    const groupA = d1.ranges.find(r => r.seed === "a")!.group;
    const groupB = d1.ranges.find(r => r.seed === "b")!.group;
    expect(d1.style(groupA).hover).toBe(1);
    expect(d1.style(groupB).hover).toBe(0);
    buffers.styleWrappers({ alpha: seed => seed === "a" ? .5 : 1, scale: seed => seed === "a" ? 1.1 : 1, hovered: "a", popping: new Set(["a"]) }); draw();
    expect(buffers.pickWrapper(raycaster)).toBeNull();
    expect(wrappers(buffers)).toMatchObject({ seeds: ["b"], popping: ["a"] });
    const d2 = wrapperData(buffers);
    expect(d2.style(groupA).hover, "a wrapper bursting open has no hover rim").toBe(0);
    expect(d2.style(groupA).alpha).toBeCloseTo(0.5, 5);
    expect(d2.xform(groupA)[3]).toBeCloseTo(1.1, 5);
    expect(d2.style(groupB).alpha).toBe(1);
    buffers.dispose();
  });
});

describe("what a press takes where a skin stands before a sphere (2026-11-23)", () => {
  const nodes = new Map([["shell:a", node("shell:a", 0, 0, 0)], ["b.ts", node("b.ts", 0, 0, -100)]]);
  const nodeOf = (seed: string): Node | undefined => nodes.get(seed);
  const sphere = (distance: number) => ({ node: nodes.get("b.ts")!, distance }), wrapper = (distance: number) => ({ seed: "shell:a", distance });

  it("takes the sphere wherever the ray meets one, the wrapper's seed only where it meets none, and nothing where it meets neither", () => {
    expect(pickedAt(sphere(500), null, nodeOf)?.id, "a sphere alone").toBe("b.ts");
    expect(pickedAt(undefined, wrapper(300), nodeOf)?.id, "a wrapper alone").toBe("shell:a");
    expect(pickedAt(sphere(500), wrapper(300), nodeOf)?.id, "a skin nearer than the sphere seen through it").toBe("b.ts");
    expect(pickedAt(sphere(300), wrapper(500), nodeOf)?.id, "a sphere nearer than the skin").toBe("b.ts");
    expect(pickedAt(undefined, null, nodeOf), "neither").toBeUndefined();
    const quiet = (each: Node): boolean => each.id === "b.ts";
    expect(pickedAt(sphere(300), wrapper(500), nodeOf, quiet)?.id, "a quiet overview star yields to a directly hit wrapper").toBe("shell:a");
    expect(pickedAt(sphere(300), null, nodeOf, quiet)?.id, "a quiet overview star stays pickable in empty space").toBe("b.ts");
  });

  it("answers so through the buffers' own hits: a free sphere behind a shell's skin is taken there, the shell beside it", () => {
    // The shell is drawn as its skin alone, as a directory shell is; a file's sphere stands behind it, on the camera's axis.
    const { buffers, camera, draw } = setup(each => each.id !== "shell:a"), shell = node("shell:a", 0, 0, 0), behind = node("b.ts", 0, 0, -300);
    const hull = wrapperHull({ seed: "shell:a", members: [{ id: "x", x: -30, y: 0, z: 0, radius: 4 }, { id: "y", x: 30, y: 0, z: 0, radius: 4 }] }, 6);
    buffers.setData({ nodes: [shell, behind], links: [] });
    buffers.setWrappers(["shell:a"], () => hull, "skin");
    buffers.styleWrappers({ alpha: () => 1, scale: () => 1, hovered: null, popping: new Set() }); draw();
    const byId = new Map([shell, behind].map(each => [each.id, each]));
    const through = (x: number): Raycaster => new Raycaster(camera.position.clone(), new Vector3(x, 0, 0).sub(camera.position).normalize());
    const onAxis = through(0), beside = through(20);
    // On the axis the skin is met first and the sphere behind it after: the sphere.
    expect(buffers.pickWrapper(onAxis)!.distance).toBeLessThan(buffers.pickNodeHit(onAxis)!.distance);
    expect(pickedAt(buffers.pickNodeHit(onAxis), buffers.pickWrapper(onAxis), id => byId.get(id))?.id).toBe("b.ts");
    // Beside it, on the same skin with no sphere behind: the shell.
    expect(buffers.pickNodeHit(beside)).toBeUndefined();
    expect(pickedAt(buffers.pickNodeHit(beside), buffers.pickWrapper(beside), id => byId.get(id))?.id).toBe("shell:a");
    buffers.dispose();
  });
});

describe("what a shell's skin shows within it (2026-11-06)", () => {
  type Drawn = { seed: string; id: string; kind: string; x: number; y: number; z: number; radius: number; alpha: number };
  const units: SpatialWrapperUnit[] = [{ id: "s/own.ts", kind: "file", x: 10, y: 0, z: 0, radius: 4, reach: 10, color: "#ff6600" },
    { id: "s/sub", kind: "directory", x: -15, y: 0, z: 0, radius: 12, reach: 12 }];
  const hull = wrapperHull({ seed: "shell:s", members: units.map(({ id, x, y, z, reach }) => ({ id, x, y, z, radius: reach - 6 })) }, 6);
  const shown = (buffers: ReturnType<typeof setup>["buffers"], name: string): Drawn[] => {
    let found: Drawn[] = [];
    buffers.wrappers.parent!.traverse(object => { if (object.name === name) found = object.userData.spatialUnits as Drawn[]; });
    return found;
  };
  const mesh = (buffers: ReturnType<typeof setup>["buffers"], name: string) => buffers.wrappers.parent!.getObjectByName(name) as InstancedMesh;

  it("shows its files and its subdirectories' balloons under Skin alone, at its place and growth, and none while it bursts", () => {
    const { buffers, draw } = setup(node => !node.id.startsWith("shell:")), shell = node("shell:s", 100, 0, 0, 30);
    buffers.setData({ nodes: [shell], links: [] });
    buffers.setWrappers(["shell:s"], () => hull, "off", undefined, () => units); draw();
    expect(mesh(buffers, "Spatial shell files").visible).toBe(false);
    expect(mesh(buffers, "Spatial shell balloons").visible).toBe(false);
    buffers.setWrappers(["shell:s"], () => hull, "skin", undefined, () => units);
    buffers.styleWrappers({ alpha: () => .8, scale: () => 1, hovered: null, popping: new Set() }); draw();
    expect(shown(buffers, "Spatial shell files")).toEqual([{ seed: "shell:s", id: "s/own.ts", kind: "file", x: 110, y: 0, z: 0, radius: 4, alpha: .82 * .8, veiled: false, lit: false }]);
    expect(shown(buffers, "Spatial shell balloons")).toEqual([expect.objectContaining({ seed: "shell:s", id: "s/sub", kind: "directory", x: 85, y: 0, z: 0, radius: 12, alpha: .8, veiled: false, lit: false })]);
    const files = mesh(buffers, "Spatial shell files"), matrix = new Matrix4(), color = new Color();
    files.getMatrixAt(0, matrix); files.getColorAt(0, color);
    expect(new Vector3().setFromMatrixPosition(matrix).toArray()).toEqual([110, 0, 0]);
    expect(matrix.elements[0]).toBe(4);
    expect(color.r).toBeCloseTo(new Color("#ff6600").r, 6);
    // The skin's centre and drawn radius are recorded with what it shows.
    const ranges = (buffers.wrappers.userData.spatialWrappers as { ranges: Array<{ seed: string; x: number; radius: number; alpha: number }> }).ranges;
    expect(ranges).toEqual([expect.objectContaining({ seed: "shell:s", x: 100, radius: hull.radius, alpha: .8 })]);
    // A file draws as a sphere does under the zoom's resistance, never past the room it keeps.
    draw(1);
    expect(shown(buffers, "Spatial shell files")[0].radius).toBeGreaterThan(4);
    expect(shown(buffers, "Spatial shell files")[0].radius).toBeLessThanOrEqual(10);
    // Growing as it bursts, it carries what it shows; bursting, it shows nothing, since its units stand in the picture.
    buffers.styleWrappers({ alpha: () => 1, scale: () => 1.1, hovered: null, popping: new Set() }); draw();
    expect(shown(buffers, "Spatial shell balloons")[0]).toMatchObject({ x: 100 - 16.5, radius: 12 * 1.1 });
    buffers.styleWrappers({ alpha: () => 1, scale: () => 1.1, hovered: null, popping: new Set(["shell:s"]) }); draw();
    expect(shown(buffers, "Spatial shell files")).toEqual([]);
    expect(shown(buffers, "Spatial shell balloons")).toEqual([]);
    buffers.dispose();
  });

  it("carries the step of the history as the view colours it: a dot's colour and alpha, a bubble's light and alpha, the skin's own (2026-11-11)", () => {
    const { buffers, draw } = setup(node => !node.id.startsWith("shell:")), shell = node("shell:s", 100, 0, 0, 30);
    buffers.setData({ nodes: [shell], links: [] });
    const lit: SpatialWrapperUnit[] = [{ ...units[0], color: "rgba(255, 255, 255, 1.000)" }, { ...units[1], lit: true, alpha: 1 }];
    buffers.setWrappers(["shell:s"], () => hull, "skin", undefined, () => lit);
    buffers.styleWrappers({ alpha: () => .8, scale: () => 1, hovered: null, popping: new Set(), skin: () => ({ lit: true, alpha: 1 }) }); draw();
    const files = mesh(buffers, "Spatial shell files"), balloons = buffers.wrappers.parent!.getObjectByName("Spatial shell balloons") as Mesh, color = new Color();
    const readSkinStyle = () => {
      const img = (buffers.wrappers.material as unknown as { uniforms: { uWrapperData: { value: { image: { data: Float32Array; width: number } } } } }).uniforms.uWrapperData.value.image;
      const at = img.width * 4;
      return { alpha: img.data[at], lit: img.data[at + 1] };
    };
    const readBalloonStyle = (slot = 0) => {
      const img = (balloons.material as unknown as { uniforms: { uBalloonData: { value: { image: { data: Float32Array; width: number } } } } }).uniforms.uBalloonData.value.image;
      const at = img.width * 4 + slot * 4;
      return { alpha: img.data[at], lit: img.data[at + 1], veil: img.data[at + 2], depth: img.data[at + 3] };
    };
    files.getColorAt(0, color);
    expect([color.r, color.g, color.b]).toEqual([1, 1, 1]);
    expect(files.geometry.getAttribute("spatialOpacity").getX(0)).toBeCloseTo(.82 * .8, 6);
    expect(readBalloonStyle(0).lit).toBe(1);
    expect(readBalloonStyle(0).alpha).toBeCloseTo(.8, 5);
    expect(readSkinStyle().lit).toBe(1);
    expect(readSkinStyle().alpha).toBeCloseTo(.8, 5);
    expect(shown(buffers, "Spatial shell balloons")[0]).toMatchObject({ lit: true });
    // The transition's frozen bodies carry the light as drawn.
    const frozen = buffers.captureBodies(new Set(["shell:s"]))[0];
    expect(frozen.lit).toBe(true);
    expect(frozen.units.map(unit => [unit.kind, unit.lit ?? false])).toEqual([["file", false], ["directory", true]]);
    // Dimmed: the dot's colour carries its alpha, the bubble's and the skin's own share multiply their node's, nothing lit.
    const dimmed: SpatialWrapperUnit[] = [{ ...units[0], color: "rgba(255, 102, 0, 0.200)" }, { ...units[1], lit: false, alpha: .2 }];
    buffers.setWrappers(["shell:s"], () => hull, "skin", undefined, () => dimmed);
    buffers.styleWrappers({ alpha: () => .8, scale: () => 1, hovered: null, popping: new Set(), skin: () => ({ lit: false, alpha: .2 }) }); draw();
    expect(files.geometry.getAttribute("spatialOpacity").getX(0)).toBeCloseTo(.82 * .2 * .8, 6);
    expect(readBalloonStyle(0).lit).toBe(0);
    expect(readBalloonStyle(0).alpha).toBeCloseTo(.2 * .8, 5);
    expect(readSkinStyle().alpha).toBeCloseTo(.2 * .8, 5);
    expect(readSkinStyle().lit).toBe(0);
    // A skin not built yet stands as one balloon of its body, carrying the skin's step.
    const pending = setup(node => !node.id.startsWith("shell:"));
    pending.buffers.setData({ nodes: [node("shell:s", 100, 0, 0, 30)], links: [] });
    pending.buffers.setWrappers(["shell:s"], () => undefined, "skin", undefined, () => undefined);
    pending.buffers.styleWrappers({ alpha: () => 1, scale: () => 1, hovered: null, popping: new Set(), skin: () => ({ lit: true, alpha: .2 }) }); pending.draw();
    expect(shown(pending.buffers, "Spatial shell balloons")).toEqual([expect.objectContaining({ id: "shell:s", kind: "body", lit: true, alpha: .2 })]);
    pending.buffers.dispose();
    buffers.dispose();
  });

  it.each(["native", "analytic"] as const)("captures uploaded %s world-transformed skin and interior geometry without following pending settings", primitive => {
    const renderer = primitive === "analytic" ? { outputColorSpace: SRGBColorSpace, toneMapping: NoToneMapping,
      getContext: () => ({ getExtension: () => ({}) }) } as unknown as WebGLRenderer : undefined;
    const { buffers, draw } = setup(node => !node.id.startsWith("shell:"), renderer), shell = node("shell:s", 100, 0, 0, 30);
    buffers.setData({ nodes: [shell], links: [] });
    buffers.setWrappers([shell.id], () => hull, "skin", undefined, () => units.map(unit => ({ ...unit, depth: 2, parent: "s", veiled: unit.kind === "directory" })));
    buffers.styleWrappers({ alpha: () => .8, scale: () => 1.1, hovered: null, popping: new Set() }); draw(1);
    const captured = buffers.captureBodies(new Set([shell.id]))[0];
    const localPos = buffers.wrappers.geometry.getAttribute("position").array;
    const sc = Math.fround(1.1);
    const expectedWorld = new Float32Array(localPos.length);
    for (let i = 0; i < localPos.length; i += 3) {
      expectedWorld[i] = 100 + localPos[i] * sc;
      expectedWorld[i + 1] = localPos[i + 1] * sc;
      expectedWorld[i + 2] = localPos[i + 2] * sc;
    }
    expect(captured.positions).toEqual(expectedWorld);
    expect(captured.indices).toEqual(Uint32Array.from(hull.triangles));
    expect(captured.alpha).toBeCloseTo(0.8, 5);
    for (const unit of captured.units) {
      if (unit.kind === "file") {
        const native = mesh(buffers, "Spatial shell files");
        const matrix = new Matrix4(), color = new Color(); native.getMatrixAt(0, matrix); native.getColorAt(0, color);
        expect(unit.matrix).toEqual(matrix.elements);
        expect(unit.frontSide).toBe(true);
        expect(unit.primitive).toEqual(primitive === "analytic" ? { kind: "sphere", radius: 1 } : undefined);
        expect(unit.positions).toEqual(Float32Array.from(native.geometry.getAttribute("position").array));
        expect(unit.alpha).toBe(native.geometry.getAttribute("spatialOpacity").getX(0));
        expect(unit.color).toBe(color.getStyle());
      } else {
        const balloons = buffers.wrappers.parent!.getObjectByName("Spatial shell balloons") as Mesh;
        const bLocal = balloons.geometry.getAttribute("position").array;
        const bImg = (balloons.material as unknown as { uniforms: { uBalloonData: { value: { image: { data: Float32Array; width: number } } } } }).uniforms.uBalloonData.value.image;
        const bx = bImg.data[0], by = bImg.data[1], bz = bImg.data[2], bs = bImg.data[3];
        const expectedB = new Float32Array(bLocal.length);
        for (let i = 0; i < bLocal.length; i += 3) {
          expectedB[i] = bx + bLocal[i] * bs;
          expectedB[i + 1] = by + bLocal[i + 1] * bs;
          expectedB[i + 2] = bz + bLocal[i + 2] * bs;
        }
        expect(unit.positions).toEqual(expectedB);
        expect(unit.frontSide).toBe(false);
        expect(unit.primitive).toBeUndefined();
        expect(unit.alpha).toBeCloseTo(0.8, 5);
      }
      expect(unit).toMatchObject({ parent: "s", depth: 2, veiled: unit.kind === "directory" });
    }
    const original = captured.positions[0]; captured.positions[0] = 1e9;
    buffers.styleWrappers({ alpha: () => .2, scale: () => 2, hovered: null, popping: new Set() });
    const again = buffers.captureBodies(new Set([shell.id]))[0];
    expect(again.positions[0], "capture reads the last uploaded geometry, not pending appearance").toBe(original);
    expect(again.alpha).toBe(captured.alpha);
    expect(buffers.captureBodies(new Set(["absent"]))).toEqual([]);
    buffers.dispose();
  });

  it("stands a shell whose skin is not built yet as one balloon of its body when Skin is active, and none when Off", () => {
    const { buffers, draw } = setup(node => !node.id.startsWith("shell:")), shell = node("shell:t", -50, 20, 0, 25), seed = node("seed", 0, 0, 0);
    buffers.setData({ nodes: [shell, seed], links: [] });
    buffers.setWrappers(["shell:t", "seed"], () => undefined, "skin"); draw();
    const fallback = buffers.captureBodies(new Set([shell.id]))[0];
    expect(fallback).toMatchObject({ kind: "balloon", look: "skin" });
    expect(fallback.center).toEqual({ x: -50, y: 20, z: 0 });
    expect(fallback.units).toEqual([]);
    const balloons = buffers.wrappers.parent!.getObjectByName("Spatial shell balloons") as Mesh;
    const bLocal = balloons.geometry.getAttribute("position").array;
    const expectedWorld = new Float32Array(bLocal.length);
    for (let i = 0; i < bLocal.length; i += 3) {
      expectedWorld[i] = -50 + bLocal[i] * 25;
      expectedWorld[i + 1] = 20 + bLocal[i + 1] * 25;
      expectedWorld[i + 2] = 0 + bLocal[i + 2] * 25;
    }
    expect(fallback.positions).toEqual(expectedWorld);
    expect(shown(buffers, "Spatial shell balloons").map(({ id, x, y, radius }) => ({ id, x, y, radius }))).toEqual([{ id: "shell:t", x: -50, y: 20, radius: 25 }]);
    buffers.setWrappers(["shell:t"], () => undefined, "off"); draw();
    expect(balloons.visible).toBe(false);
    buffers.dispose();
  });
});

describe("screen-space wire culling", () => {
  const viewport = new Vector2(100, 100);
  const tube = (start: Vector3, end: Vector3): Matrix4 => {
    const matrix = new Matrix4().lookAt(start, end, new Vector3(0, 1, 0));
    matrix.scale(new Vector3(1, 1, -start.distanceTo(end))); matrix.setPosition(start); return matrix;
  };
  it("keeps crossing and tangential wires and rejects a long wire whose bounding sphere overlaps", () => {
    expect(screenWireIntersectsFrustum(tube(new Vector3(0, 0, -100), new Vector3(0, 0, 100)), 10, viewport)).toBe(true);
    const outside = tube(new Vector3(1.5, 0, -100), new Vector3(1.5, 0, 100));
    expect(screenWireIntersectsFrustum(outside, 10, viewport)).toBe(false);
    expect(screenWireIntersectsFrustum(outside, 50, viewport)).toBe(true);
    expect(screenWireIntersectsFrustum(outside.clone().scale(new Vector3(6, 1, 1)), 10, viewport)).toBe(false);
  });
  it("rejects a diagonal beyond a corner even though each individual plane is crossed", () => {
    const diagonal = tube(new Vector3(0, 3, 0), new Vector3(3, 0, 0));
    expect(screenWireIntersectsFrustum(diagonal, 10, viewport)).toBe(false);
    expect(screenWireIntersectsFrustum(diagonal, 100, viewport)).toBe(true);
  });
});

describe("3D straight wires, solid occlusion, dynamic cluster-calibrated depth fog, and shell dissolution (2026-11-25)", () => {
  interface RichNode extends Node { exempt?: boolean; shellFiles?: number }
  interface RichLink { source: RichNode; target: RichNode; width: number; color: string; visible: boolean; arrow: number; fogExempt?: boolean }
  const rnode = (id: string, x: number, y: number, z: number, radius = 4, exempt = false, shellFiles?: number): RichNode => ({
    id, x, y, z, radius, color: "#0091ff", publicSymbols: [], exempt, ...(shellFiles !== undefined ? { shellFiles } : null)
  });
  const rlink = (source: RichNode, target: RichNode, extra: Partial<RichLink> = {}): RichLink => ({
    source, target, width: 4, color: "rgba(255, 255, 255, 0.4)", visible: true, arrow: 0, ...extra
  });
  const setupRich = (sphere?: (node: RichNode) => boolean) => {
    const scene = new Scene(), camera = new PerspectiveCamera(60, 1, .1, 20000);
    camera.position.z = 1000; camera.updateMatrixWorld();
    const buffers = createSpatialBuffers<RichNode, RichLink>(scene, {
      radius: n => n.radius, nodeColor: n => n.color, linkColor: l => l.color,
      linkWidth: l => l.width, linkVisible: l => l.visible, arrowLength: l => l.arrow,
      ring: n => n.ring ?? null, fogExempt: n => Boolean(n.exempt), linkFogExempt: l => Boolean(l.fogExempt),
      sphere
    });
    return { scene, camera, buffers, draw: (nodes = 0, wires = 1) => buffers.update(camera, 1000, 1000, nodes, wires, new Vector3()) };
  };

  it("uses single-quad straight round-capped wire geometry with crisp straight culling and picking and no curve/taper attributes", () => {
    const { buffers, camera, draw } = setupRich();
    const a = rnode("a", -150, -100, 0);
    const b = rnode("b", 150, -100, 0);
    const wire = rlink(a, b, { width: 6, fogExempt: true });
    buffers.setData({ nodes: [a, b], links: [wire] });
    draw();

    const geom = buffers.lines.mesh.geometry;
    // LineSegmentsGeometry: 3 quads (1 body + 2 round caps) = 6 triangles = 18 indices.
    expect(geom.index!.count).toBe(18);
    expect(geom.getAttribute("spatialCurveMid")).toBeUndefined();
    expect(geom.getAttribute("spatialCurveStrength")).toBeUndefined();
    expect(geom.getAttribute("spatialTaper")).toBeUndefined();

    // Picking hits the straight chord midpoint and rejects off-chord points.
    const onChord = new Vector3(0, -100, 0).project(camera);
    const offChord = new Vector3(0, 0, 0).project(camera);
    const ray = new Raycaster();
    ray.setFromCamera(new Vector2(onChord.x, onChord.y), camera);
    expect(buffers.pickLink(ray, camera)).toBe(wire);
    ray.setFromCamera(new Vector2(offChord.x, offChord.y), camera);
    expect(buffers.pickLink(ray, camera)).toBeUndefined();

    // Straight wire whose endpoints both sit outside the bottom of the viewport is culled.
    a.y = -700; b.y = -700;
    draw();
    expect(buffers.lines.mesh.count).toBe(0);
    buffers.dispose();
  });

  it("calibrates dynamic depth fog uniforms to visible non-shell cluster depth, falls back to shells or camera distance, and populates spatialFogExempt on wires", () => {
    const { buffers, camera, draw } = setupRich(node => node.shellFiles === undefined);
    const front = rnode("front", 0, 0, 300, 4, true);   // viewDepth = 700
    const back = rnode("back", 0, 0, -100, 4, false);   // viewDepth = 1100
    const farShell = rnode("shell:far", 0, 0, -500, 20, false, 12); // viewDepth = 1500 (excluded while non-shell visible)
    const exemptWire = rlink(front, back, { fogExempt: true });
    const foggedWire = rlink(back, farShell, { fogExempt: false });
    buffers.setData({ nodes: [front, back, farShell], links: [exemptWire, foggedWire] });
    draw();

    const wireUniforms = (buffers.lines.mesh.material as unknown as { uniforms: Record<string, { value: number }> }).uniforms;
    // Visible non-shell depths: min=700, max=1100, span=400 -> near=700+48=748, far=1100+32=1132.
    expect(wireUniforms.uFogNear.value).toBeCloseTo(748, 4);
    expect(wireUniforms.uFogFar.value).toBeCloseTo(1132, 4);

    // Wire fog exemption attribute matches `linkFogExempt`.
    const wireExempt = buffers.lines.mesh.geometry.getAttribute("spatialFogExempt");
    expect(wireExempt.getX(buffers.lines.entries[0].slot)).toBe(1);
    expect(wireExempt.getX(buffers.lines.entries[1].slot)).toBe(0);

    // Move non-shell spheres outside the frustum so only the shell remains visible: falls back to shell depth (1500, span clamped to 80).
    front.x = 10000; back.x = 10000;
    draw();
    expect(wireUniforms.uFogNear.value).toBeCloseTo(1500 + 0.12 * 80, 4);
    expect(wireUniforms.uFogFar.value).toBeCloseTo(1500 + 1.08 * 80, 4);

    // Move shell offscreen too: falls back to [camDist * 0.7, camDist * 1.4] = [700, 1400], span = 700.
    farShell.x = 10000;
    camera.position.set(0, 0, 1000); camera.updateMatrixWorld();
    draw();
    expect(wireUniforms.uFogNear.value).toBeCloseTo(700 + 0.12 * 700, 4);
    expect(wireUniforms.uFogFar.value).toBeCloseTo(1400 + 0.08 * 700, 4);
    buffers.dispose();
  });

  it("uploads aerial fog exemption on nodes and camera-proximity dissolution on outer skins", () => {
    const { buffers, camera, draw } = setupRich();
    const subject = rnode("subject", 0, 0, 0, 4, true);
    const background = rnode("bg", 200, 0, 0, 4, false);
    const hull = wrapperHull({ seed: "subject", members: [{ id: "a", x: -40, y: 0, z: 0, radius: 4 }, { id: "b", x: 40, y: 0, z: 0, radius: 4 }] }, 6);
    buffers.setData({ nodes: [subject, background], links: [] });
    buffers.setWrappers(["subject"], () => hull, "skin");
    buffers.styleWrappers({ alpha: () => 1, scale: () => 1, hovered: null, popping: new Set() });

    camera.position.set(0, 0, 1000); camera.updateMatrixWorld();
    draw();
    const readDissolve = (): number => {
      const mat = buffers.wrappers.material as ShaderMaterial;
      const tex = mat.uniforms.uWrapperData.value as DataTexture;
      const width = tex.image.width;
      return (tex.image.data as Float32Array)[width * 4 + 2];
    };
    const exemptAttr = buffers.nodes.mesh.geometry.getAttribute("spatialFogExempt");
    expect(exemptAttr.getX(buffers.nodes.entries[0].slot)).toBe(1);
    expect(exemptAttr.getX(buffers.nodes.entries[1].slot)).toBe(0);
    expect(readDissolve()).toBe(0);

    // Move camera inside 1.35 * radius (halfway through 1.8r -> 0.9r dissolve ramp) and inside 0.8 * radius (fully dissolved center).
    camera.position.set(0, 0, 1.35 * hull.radius); camera.updateMatrixWorld();
    draw();
    expect(readDissolve()).toBeCloseTo(0.5, 4);

    camera.position.set(0, 0, 0.8 * hull.radius); camera.updateMatrixWorld();
    draw();
    expect(readDissolve()).toBe(1);
    buffers.dispose();
  });

  it("uploads spatialHollow on unsupported free spheres and contained shell cells, leaving solid kinds at 0 (2026-12-05)", () => {
    const scene = new Scene(), camera = new PerspectiveCamera(60, 1, .1, 20000);
    camera.position.z = 1000; camera.updateMatrixWorld();
    const buffers = createSpatialBuffers<Node, Link>(scene, {
      radius: n => n.radius, nodeColor: n => n.color, linkColor: l => l.color, linkWidth: l => l.width,
      linkVisible: l => l.visible, arrowLength: l => l.arrow, ring: () => null,
      hollow: n => n.id === "ci.yml", sphere: n => !n.id.startsWith("shell:")
    });
    const code = node("a.ts", -40, 0, 0, 8), unsupported = node("ci.yml", 40, 0, 0, 8), shell = node("shell:s", 0, 120, 0, 20);
    const units: SpatialWrapperUnit[] = [
      { id: "s/a.ts", kind: "file", x: -8, y: 0, z: 0, radius: 4, reach: 8, color: "#0091ff" },
      { id: "s/b.yml", kind: "file", x: 8, y: 0, z: 0, radius: 4, reach: 8, color: "#888888", hollow: true }
    ];
    const hull = wrapperHull({ seed: "shell:s", members: units.map(({ id, x, y, z, reach }) => ({ id, x, y, z, radius: reach - 4 })) }, 6);
    buffers.setData({ nodes: [code, unsupported, shell], links: [] });
    buffers.setWrappers(["shell:s"], () => hull, "skin", undefined, () => units);
    buffers.styleWrappers({ alpha: () => 1, scale: () => 1, hovered: null, popping: new Set() });
    buffers.update(camera, 1000, 1000, 0, 1, new Vector3());

    const nodeHollow = buffers.nodes.mesh.geometry.getAttribute("spatialHollow");
    expect(nodeHollow.getX(buffers.nodes.entries[0].slot)).toBe(0);
    expect(nodeHollow.getX(buffers.nodes.entries[1].slot)).toBe(1);

    const filesMesh = scene.getObjectByName("Spatial shell files") as InstancedMesh;
    const drawnUnits = filesMesh.userData.spatialUnits as Array<{ id: string; hollow?: boolean }>;
    const fileHollow = filesMesh.geometry.getAttribute("spatialHollow");
    const codeSlot = drawnUnits.findIndex(u => u.id === "s/a.ts");
    const unsupportedSlot = drawnUnits.findIndex(u => u.id === "s/b.yml");
    expect(fileHollow.getX(codeSlot)).toBe(0);
    expect(drawnUnits[codeSlot].hollow).toBeUndefined();
    expect(fileHollow.getX(unsupportedSlot)).toBe(1);
    expect(drawnUnits[unsupportedSlot].hollow).toBe(true);
    buffers.dispose();
  });
});

describe("frosted marble-atlas veiled membranes (2026-12-06)", () => {
  it("derives veiled bag tints strictly from the active palette across dark Graphite Vivid and light Paper with zero assumed hues", () => {
    for (const palette of [GRAPHITE_VIVID, PAPER]) {
      expect(veiledBagTint({ implementation: 10 }, palette)).toBe(palette.kind.implementation);
      expect(veiledBagTint({ test: 7 }, palette)).toBe(palette.kind.test);
      expect(veiledBagTint({ "related-doc": 4 }, palette)).toBe(palette.kind.document);
      expect(veiledBagTint({ asset: 3 }, palette)).toBe(palette.kind.asset);
      expect(veiledBagTint({ unsupported: 5 }, palette)).toBe(palette.kind.other);
      expect(veiledBagTint({}, palette)).toBe(palette.scene.skin);
      const mixed = veiledBagTint({ implementation: 5, test: 5 }, palette);
      expect(mixed).not.toBe(palette.kind.implementation);
      expect(mixed).not.toBe(palette.kind.test);
      expect(mixed).toMatch(/^#[0-9a-f]{6}$/);
    }
    expect(veiledBagTint({ test: 5 }, GRAPHITE_VIVID)).not.toBe(veiledBagTint({ test: 5 }, PAPER));
  });

  it("uploads uFrost, live palette kind uniforms, spatially localized aKindWeights, depth-ordered stacking, and per-chamber History vLit (2026-12-14)", () => {
    const { buffers, scene, draw } = setup(n => !n.id.startsWith("shell:"));
    const shell = node("shell:s", 0, 0, 0, 40);
    const tintHex = veiledBagTint({ implementation: 4, test: 4 }, GRAPHITE_VIVID);
    const units: SpatialWrapperUnit[] = [
      { id: "s/outer", kind: "directory", x: 0, y: 0, z: 0, radius: 26, reach: 26, depth: 0, veiled: false, lit: false },
      { id: "s/deep", kind: "directory", x: -6, y: 0, z: 0, radius: 12, reach: 12, depth: 2, parent: "s/outer", veiled: false, lit: true },
      {
        id: "s/veiled", kind: "directory", x: 10, y: 0, z: 0, radius: 10, reach: 10, depth: 1, parent: "s/outer", veiled: true, lit: false,
        veilTint: tintHex,
        veilContents: {
          archetypes: { implementation: 2, test: 2 },
          total: 4,
          dots: [
            { x: -0.6, y: 0, z: 0, r: 0.18, archetype: "implementation" },
            { x: -0.5, y: 0.2, z: 0, r: 0.18, archetype: "implementation" },
            { x: 0.6, y: 0, z: 0, r: 0.18, archetype: "test" },
            { x: 0.5, y: -0.2, z: 0, r: 0.18, archetype: "test" }
          ]
        }
      }
    ];
    const hull = wrapperHull({ seed: "shell:s", members: [{ id: "a", x: -20, y: 0, z: 0, radius: 4 }, { id: "b", x: 20, y: 0, z: 0, radius: 4 }] }, 6);
    buffers.setData({ nodes: [shell], links: [] });
    buffers.setWrappers(["shell:s"], () => hull, "skin", undefined, () => units);
    buffers.styleWrappers({ alpha: () => 1, scale: () => 1, hovered: null, popping: new Set() });

    const balloons = scene.getObjectByName("Spatial shell balloons") as Mesh;
    const mat = balloons.material as ShaderMaterial;
    expect(mat.uniforms.uFrost.value).toBe(DEFAULT_VEIL_FROST);
    expect(mat.uniforms.uGroundLight.value).toBe(0);

    buffers.setVeilFrost(0.35);
    expect(mat.uniforms.uFrost.value).toBeCloseTo(0.35, 6);
    buffers.setVeilFrost(2.5);
    expect(mat.uniforms.uFrost.value).toBe(1);
    buffers.setVeilFrost(-0.2);
    expect(mat.uniforms.uFrost.value).toBe(0);
    buffers.setVeilFrost(DEFAULT_VEIL_FROST);

    draw();
    const drawnUnits = balloons.userData.spatialUnits as Array<{ id: string; veiled: boolean; lit: boolean; slot: number; depth?: number }>;
    const outerSlot = drawnUnits.find(u => u.id === "s/outer")!.slot;
    const deepSlot = drawnUnits.find(u => u.id === "s/deep")!.slot;
    const veiledSlot = drawnUnits.find(u => u.id === "s/veiled")!.slot;

    // 1. Depth-ordered transparency stacking in the uploaded index buffer: veiled leaf FIRST -> deepest unveiled -> shallowest unveiled.
    const groups = balloons.geometry.getAttribute("aChamberGroup").array as Float32Array;
    const indices = balloons.geometry.getIndex()!.array as Uint32Array;
    const drawSeq: number[] = [];
    for (let i = 0; i < indices.length; i += 3) {
      const slot = groups[indices[i]];
      if (drawSeq[drawSeq.length - 1] !== slot) drawSeq.push(slot);
    }
    expect(drawSeq).toEqual([veiledSlot, deepSlot, outerSlot]);

    // 2. Spatially localized `aKindWeights` on veiled leaf: -X lobe strongly implementation (x), +X lobe strongly test (y); unveiled stays 0.
    const pos = balloons.geometry.getAttribute("position").array as Float32Array;
    const kw = balloons.geometry.getAttribute("aKindWeights").array as Float32Array;
    let negXImpl = 0, negXCount = 0, posXTest = 0, posXCount = 0, unveiledMax = 0;
    for (let v = 0; v < groups.length; v++) {
      if (groups[v] === veiledSlot) {
        if (pos[3 * v] < -0.5) { negXImpl += kw[4 * v]; negXCount++; }
        if (pos[3 * v] > 0.5) { posXTest += kw[4 * v + 1]; posXCount++; }
      } else {
        for (let c = 0; c < 4; c++) unveiledMax = Math.max(unveiledMax, kw[4 * v + c]);
      }
    }
    expect(negXImpl / Math.max(1, negXCount)).toBeGreaterThan(0.8);
    expect(posXTest / Math.max(1, posXCount)).toBeGreaterThan(0.8);
    expect(unveiledMax).toBe(0);

    // 3. Per-sub-chamber History `vLit` stays scoped strictly to `s/deep` in Row 1 (never leaking onto `s/outer` or `s/veiled`).
    const bTex = mat.uniforms.uBalloonData.value as DataTexture;
    const bData = bTex.image.data as Float32Array;
    const row1 = bTex.image.width * 4;
    expect(bData[row1 + deepSlot * 4 + 1]).toBe(1);
    expect(bData[row1 + outerSlot * 4 + 1]).toBe(0);
    expect(bData[row1 + veiledSlot * 4 + 1]).toBe(0);
    expect(bData[row1 + veiledSlot * 4 + 2]).toBe(1);
    expect(bData[row1 + outerSlot * 4 + 2]).toBe(0);

    // 4. Palette switch updates uGroundLight and live uKind* uniforms in 0 ms without re-baking geometry.
    const posBefore = balloons.geometry.getAttribute("position");
    choosePalette("paper");
    buffers.recolour();
    expect(mat.uniforms.uGroundLight.value).toBe(1);
    expect((mat.uniforms.uKindImpl.value as Color).getHex()).toBe(new Color(PAPER.kind.implementation).getHex());
    expect((mat.uniforms.uKindTest.value as Color).getHex()).toBe(new Color(PAPER.kind.test).getHex());
    expect(balloons.geometry.getAttribute("position")).toBe(posBefore);
    choosePalette(DEFAULT_PALETTE);
    buffers.recolour();
    expect(mat.uniforms.uGroundLight.value).toBe(0);
    buffers.dispose();
  });
});

describe("3D doorway illumination and settled cluster bounce buffers (2026-12-07)", () => {
  interface DoorwayNode extends Node {
    publicSymbolsExtended?: Array<{ name: string; kind?: string; openings?: Array<{ name: string; kind: string }> }>;
  }

  it("uploads spatialDoorway from publicSymbolsExtended, switches World Map sky live, computes dark-ground cluster bounce once when settled, and clears bounce on Paper", () => {
    const scene = new Scene(), camera = new PerspectiveCamera(60, 1, .1, 20000);
    camera.position.z = 1000; camera.updateMatrixWorld();
    const buffers = createSpatialBuffers<DoorwayNode, Link>(scene, {
      radius: n => n.radius, nodeColor: n => n.color, linkColor: l => l.color,
      linkWidth: l => l.width, linkVisible: l => l.visible, arrowLength: l => l.arrow, ring: () => null
    });
    const controller: DoorwayNode = {
      ...node("PaymentsController.cs", -220, 40, 0, 10),
      color: "#008dfe",
      publicSymbolsExtended: [{ name: "Post", kind: "method", openings: [{ name: "POST api/payments", kind: "route" }] }]
    };
    const contract: DoorwayNode = {
      ...node("IPaymentHub.cs", 220, -20, 0, 8),
      color: "#a95ec9",
      publicSymbolsExtended: [{ name: "IPaymentHub", kind: "interface", openings: [] }]
    };
    const dimmed: DoorwayNode = {
      ...node("dimmed.ts", 0, -260, 0, 12),
      color: "rgba(128, 184, 58, 0.14)",
      publicSymbolsExtended: []
    };

    buffers.setData({ nodes: [controller, contract, dimmed], links: [] });
    buffers.update(camera, 1000, 1000, 0, 1, new Vector3());

    // Doorway attribute marks controller (opening) = 1 and bare contract / dimmed = 0.
    const doorwayAttr = buffers.nodes.mesh.geometry.getAttribute("spatialDoorway");
    expect(doorwayAttr.getX(buffers.nodes.entries[0].slot)).toBe(1);
    expect(doorwayAttr.getX(buffers.nodes.entries[1].slot)).toBe(0);
    expect(doorwayAttr.getX(buffers.nodes.entries[2].slot)).toBe(0);

    // Dark-ground cluster bounce populates 2 lights (controller & contract), excluding the dimmed node.
    expect(buffers.lightingUniforms.uGroundLight.value).toBe(0);
    expect(buffers.lightingUniforms.uClusterCount.value).toBe(2);
    const sunBeamHex = buffers.lightingUniforms.uDoorwayBeam.value.getHex();

    // Switching World Map sky to moon updates doorway beam/wash immediately without altering cluster bounce.
    buffers.setWorldSky("moon");
    expect(buffers.lightingUniforms.uDoorwayBeam.value.getHex()).not.toBe(sunBeamHex);

    // Explicit cluster light override replaces automatic cluster lights cleanly; null restores automatic extraction.
    buffers.setClusterLights([{ x: 10, y: 20, z: 30, radius: 50, r: 0.9, g: 0.4, b: 0.1, intensity: 0.85 }]);
    expect(buffers.lightingUniforms.uClusterCount.value).toBe(1);
    expect(buffers.lightingUniforms.uClusterPosRad.value[0].x).toBe(10);
    buffers.setClusterLights(null);
    buffers.update(camera, 1000, 1000, 0, 1, new Vector3());
    expect(buffers.lightingUniforms.uClusterCount.value).toBe(2);

    // Switching to Paper activates stage bounce, enables light-ground wire clarity, and disables dark cluster bounce.
    choosePalette("paper");
    buffers.recolour();
    expect(buffers.lightingUniforms.uGroundLight.value).toBe(1);
    expect(buffers.lightingUniforms.uStageBounce.value).toBeGreaterThan(0);
    expect(buffers.lightingUniforms.uClusterCount.value).toBe(0);
    const wireUniforms = (buffers.lines.mesh.material as unknown as { uniforms: Record<string, { value: number }> }).uniforms;
    expect(wireUniforms.uGroundLight.value).toBe(1);

    // Restore default palette cleanly.
    choosePalette(DEFAULT_PALETTE);
    buffers.recolour();
    buffers.update(camera, 1000, 1000, 0, 1, new Vector3());
    expect(buffers.lightingUniforms.uGroundLight.value).toBe(0);
    expect(buffers.lightingUniforms.uClusterCount.value).toBe(2);

    // Switching roomShape to "drum" activates SQL objects as doorways and exposes them in collectChamberScene().
    const sqlNode: DoorwayNode = {
      ...node("db/Payments.sql", 0, -180, 0, 9),
      color: "#008dfe",
      publicSymbolsExtended: [{ name: "dbo.Payments", kind: "table" }]
    };
    buffers.setData({ nodes: [controller, sqlNode], links: [] });
    buffers.update(camera, 1000, 1000, 0, 1, new Vector3());
    expect(buffers.nodes.mesh.geometry.getAttribute("spatialDoorway").getX(buffers.nodes.entries[1].slot)).toBe(0);
    expect(buffers.collectChamberScene().doorways).toHaveLength(1);
    expect(buffers.collectChamberScene().doorways[0].fileId).toBe("PaymentsController.cs");
    buffers.setRoomShape("drum");
    buffers.update(camera, 1000, 1000, 0, 1, new Vector3());
    expect(buffers.nodes.mesh.geometry.getAttribute("spatialDoorway").getX(buffers.nodes.entries[1].slot)).toBe(1);
    expect(buffers.collectChamberScene().doorways.map(d => d.fileId).sort()).toEqual(["PaymentsController.cs", "db/Payments.sql"]);

    // Contained doorway shell files also report their `fileId` in `collectChamberScene().doorways`.
    const shell = node("shell:api", 120, 0, 0, 24);
    const units: SpatialWrapperUnit[] = [
      { id: "api/OrdersController.cs", kind: "file", x: 0, y: 0, z: 0, radius: 5, reach: 10, color: "#008dfe", doorway: true }
    ];
    const hull = wrapperHull({ seed: "shell:api", members: [{ id: "api/OrdersController.cs", x: 0, y: 0, z: 0, radius: 6 }] }, 6);
    buffers.setData({ nodes: [controller, shell], links: [] });
    buffers.setWrappers(["shell:api"], () => hull, "skin", undefined, () => units);
    buffers.styleWrappers({ alpha: () => 1, scale: () => 1, hovered: null, popping: new Set() });
    buffers.update(camera, 1000, 1000, 0, 1, new Vector3());
    expect(buffers.collectChamberScene().doorways.map(d => d.fileId).sort()).toEqual(["PaymentsController.cs", "api/OrdersController.cs"]);

    // Shared lighting uniform bank drives resting frontier shell doorway bounce, defocus mode switches,
    // and unscoped vs. scoped DoF detection cleanly with zero re-layout.
    expect(buffers.hasDefocusedContext()).toBe(false);
    expect(buffers.doorLightCount()).toBeGreaterThan(0);
    expect(buffers.lightingUniforms.uDoorLightCount.value).toBe(buffers.doorLightCount());

    // Resting frontier shell (alpha 0.38 -> file alpha 0.3116) still emits local doorway bounce AND marks context defocused.
    buffers.styleWrappers({ alpha: () => 0.38, scale: () => 1, hovered: null, popping: new Set() });
    buffers.update(camera, 1000, 1000, 0, 1, new Vector3());
    expect(buffers.hasDefocusedContext()).toBe(true);
    expect(buffers.lightingUniforms.uDimmingActive.value).toBe(1);
    expect(buffers.doorLightCount()).toBeGreaterThan(0);

    // Toggling neighborBounce or switching to original mode updates shared uniforms immediately.
    expect(buffers.setNeighborBounce(false)).toBe(true);
    expect(buffers.lightingUniforms.uNeighborBounce.value).toBe(0);
    expect(buffers.doorLightCount()).toBe(0);
    expect(buffers.setNeighborBounce(true)).toBe(true);
    expect(buffers.lightingUniforms.uNeighborBounce.value).toBe(1);
    expect(buffers.doorLightCount()).toBeGreaterThan(0);
    expect(buffers.setDefocusTreatment("frost")).toBe(true);
    expect(buffers.lightingUniforms.uDefocusMode.value).toBe(1);
    expect(buffers.setDefocusTreatment("original")).toBe(true);
    expect(buffers.lightingUniforms.uDefocusMode.value).toBe(3);
    expect(buffers.doorLightCount()).toBe(0);
    expect(buffers.setDefocusTreatment("clear")).toBe(true);
    expect(buffers.lightingUniforms.uDefocusMode.value).toBe(0);
    expect(buffers.doorLightCount()).toBeGreaterThan(0);

    // Wrapper & balloon materials share the exact same door-light and focus uniform objects by reference.
    const wrapperUniforms = (buffers.wrappers.material as ShaderMaterial).uniforms;
    expect(wrapperUniforms.uDoorLightCount).toBe(buffers.lightingUniforms.uDoorLightCount);
    expect(wrapperUniforms.uDefocusMode).toBe(buffers.lightingUniforms.uDefocusMode);
    expect(wrapperUniforms.uFocusPass).toBe(buffers.lightingUniforms.uFocusPass);

    // Pure-optical DoF (`"dof-pure"`, code 4) preserves full doorway bounce on dimmed shells and keeps wrapper/wire
    // shaders decoupled from original mode (3).
    expect(buffers.setDefocusTreatment("dof-pure")).toBe(true);
    expect(buffers.lightingUniforms.uDefocusMode.value).toBe(4);
    buffers.styleWrappers({ alpha: () => 0.14, scale: () => 1, hovered: null, popping: new Set() });
    buffers.update(camera, 1000, 1000, 0, 1, new Vector3());
    expect(buffers.doorLightCount()).toBeGreaterThan(0);
    expect((buffers.wrappers.material as ShaderMaterial).fragmentShader).toContain("bool isDofPure = uDefocusMode > 3.5;");
    expect((buffers.lines.mesh.material as unknown as { fragmentShader: string }).fragmentShader).toContain("uDefocusMode > 3.5");

    // In-Place Interior Peek picking: disabled at overview (empty peekingSeeds), hits interior file sphere when peeking,
    // and setHoveredUnit highlights the hovered interior file while calming siblings cleanly.
    const peekUnits: SpatialWrapperUnit[] = [
      { id: "api/OrdersController.cs", kind: "file", x: -12, y: 0, z: 0, radius: 6, reach: 10, color: "#008dfe", doorway: true },
      { id: "api/BillingService.cs", kind: "file", x: 12, y: 0, z: 0, radius: 6, reach: 10, color: "#008dfe" }
    ];
    buffers.setWrappers(["shell:api"], () => hull, "skin", undefined, () => peekUnits);
    buffers.styleWrappers({ alpha: () => 1, scale: () => 1, hovered: null, popping: new Set() });
    buffers.update(camera, 1000, 1000, 0, 1, new Vector3());

    const ray = new Raycaster();
    const targetPt = new Vector3(120 - 12, 0, 0).project(camera);
    ray.setFromCamera(new Vector2(targetPt.x, targetPt.y), camera);
    expect(buffers.pickUnitFile(ray, new Set())).toBeUndefined();
    const peekHit = buffers.pickUnitFile(ray, new Set(["shell:api"]));
    expect(peekHit).toBeDefined();
    expect(peekHit!.seed).toBe("shell:api");
    expect(peekHit!.id).toBe("api/OrdersController.cs");

    expect(buffers.getUnitFilePositions(new Set())).toEqual([]);
    expect(buffers.getUnitFilePositions(new Set(["shell:api"])).map(u => u.id).sort()).toEqual([
      "api/BillingService.cs",
      "api/OrdersController.cs"
    ]);

    expect(buffers.setHoveredUnit("api/OrdersController.cs")).toBe(true);
    expect(buffers.setHoveredUnit("api/OrdersController.cs")).toBe(false);
    buffers.update(camera, 1000, 1000, 0, 1, new Vector3());
    const afterHover = buffers.getUnitFilePositions(new Set(["shell:api"]));
    const hoveredFile = afterHover.find(u => u.id === "api/OrdersController.cs")!;
    const siblingFile = afterHover.find(u => u.id === "api/BillingService.cs")!;
    expect(hoveredFile.alpha).toBe(1);
    expect(siblingFile.alpha).toBeLessThan(0.6);
    expect(buffers.setHoveredUnit(null)).toBe(true);

    // Selecting an interior file in place keeps it highlighted even after pointer hover leaves, with 0 px coordinate shift.
    const beforeSelect = buffers.getUnitFilePositions(new Set(["shell:api"])).find(u => u.id === "api/OrdersController.cs")!;
    expect(buffers.setSelectedUnit("api/OrdersController.cs")).toBe(true);
    expect(buffers.setSelectedUnit("api/OrdersController.cs")).toBe(false);
    buffers.update(camera, 1000, 1000, 0, 1, new Vector3());
    const afterSelect = buffers.getUnitFilePositions(new Set(["shell:api"]));
    const selectedFile = afterSelect.find(u => u.id === "api/OrdersController.cs")!;
    const calmSibling = afterSelect.find(u => u.id === "api/BillingService.cs")!;
    expect(afterSelect).toHaveLength(2);
    expect(selectedFile.alpha).toBe(1);
    expect(calmSibling.alpha).toBeLessThan(0.6);
    expect(selectedFile.x).toBe(beforeSelect.x);
    expect(selectedFile.y).toBe(beforeSelect.y);
    expect(selectedFile.z).toBe(beforeSelect.z);
    expect(selectedFile.radius).toBe(beforeSelect.radius);
    expect(buffers.setSelectedUnit(null)).toBe(true);

    // Pooled live peek wires render in 1 InstancedMesh draw call, clip cleanly to sphere surfaces, encode
    // role endpoint colours (`spatialColorEnd`), and hide at zero cost when cleared.
    const peekWiresMesh = buffers.wrappers.parent!.getObjectByName("Spatial peek wires") as InstancedMesh;
    expect(peekWiresMesh).toBeDefined();
    expect(peekWiresMesh.visible).toBe(false);
    expect(peekWiresMesh.count).toBe(0);
    expect(buffers.getAllDrawnUnitFiles().map(u => u.id).sort()).toEqual([
      "api/BillingService.cs",
      "api/OrdersController.cs"
    ]);

    buffers.setPeekWires([
      {
        ax: 108, ay: 0, az: 0, ar: 6,
        bx: 132, by: 0, bz: 0, br: 6,
        color: "#008dfe", colorEnd: "#00c896",
        width: 2, opacity: 0.86, internal: true
      },
      // Overlapping spheres whose gap <= 0.1 are skipped cleanly.
      {
        ax: 108, ay: 0, az: 0, ar: 6,
        bx: 112, by: 0, bz: 0, br: 6,
        color: "#008dfe", width: 2, opacity: 0.86, internal: true
      }
    ]);
    expect(peekWiresMesh.visible).toBe(true);
    expect(peekWiresMesh.count).toBe(1);
    expect(peekWiresMesh.userData.peekWireCount).toBe(1);
    const mat = new Matrix4();
    peekWiresMesh.getMatrixAt(0, mat);
    // Start sits on sphere A's surface (108 + 6 = 114), span ends on sphere B's surface (132 - 6 = 126, span = 12).
    expect(mat.elements[12]).toBeCloseTo(114, 5);
    expect(mat.elements[8]).toBeCloseTo(12, 5);
    const endColorAttr = peekWiresMesh.geometry.getAttribute("spatialColorEnd");
    expect(endColorAttr).toBeDefined();
    expect(endColorAttr.getX(0)).toBeCloseTo(new Color("#00c896").r, 4);
    expect(endColorAttr.getY(0)).toBeCloseTo(new Color("#00c896").g, 4);
    expect(endColorAttr.getZ(0)).toBeCloseTo(new Color("#00c896").b, 4);

    buffers.setPeekWires([]);
    expect(peekWiresMesh.visible).toBe(false);
    expect(peekWiresMesh.count).toBe(0);

    buffers.dispose();
  });
});
