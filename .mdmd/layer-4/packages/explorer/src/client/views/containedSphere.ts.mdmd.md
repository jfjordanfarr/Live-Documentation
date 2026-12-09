# `packages/explorer/src/client/views/containedSphere.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/views/containedSphere.ts`
- File Bytes: 19641
- Generated At: 2026-12-09T01:05:32.810Z

## Authored
### Purpose
Draws contained-file spheres with the native Lambert look and true per-sample sphere depth, while preserving a native primitive on incompatible renderers.

### Notes
Current implementation, introduced November 8, 2026 while validating the owner's [Skin/one-hop defaults](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/Summarized/2026-11-07.1.SUMMARIZED.md#turn-2), with the investigation recorded in the [November 8 session summary](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/Summarized/2026-11-08.1.SUMMARIZED.md#turn-1). A matched repository generator-file view submitted 829 contained marks: removing the contained-file layer substantially improved held-pose cadence while physics used about 1.6 ms per frame. The per-sample prototype improved that held pose, but the normal generator-file arrival still missed its 60-second settling deadline; the static gain is not a convergence or availability guarantee. The accepted static prototype replaces only those contained-file meshes, keeping every mark, radius, transform, color, alpha and submitted back-to-front order. Ordinary nodes and picking remain native.

The projected rectangle conservatively bounds the off-axis silhouette; each actual MSAA sample intersects the front-facing sphere, obtains its Lambert normal and writes the true hit depth. It never substitutes a far intersection when the front surface is clipped or the camera is inside. This avoids the first quad prototype's hard silhouette without alpha smoothing or alpha-to-coverage, which would alter translucent blending or depth coverage. The shader reuses Three's Lambert chunks/uniforms under the current NoToneMapping and Linear-sRGB/sRGB output pipeline. Both sample-variable/interpolation extensions and that pipeline are required before material selection; unsupported contexts retain the original native sphere geometry and material.

Frozen perspective carriers use the submitted sphere parameters rather than bounding-quad corners. Near/far cuts share one immutable unit-sphere sampling template and preserve a front-surface hole through clipped polygons, filled as one path so triangle boundaries do not add alpha seams. Silhouettes retain offscreen geometry for the existing translation phases. Matched native high-resolution, shifted-lens, eye-plane, clipping and interleaved translucent-overlap comparisons established static fidelity; normal motion, availability and capture cost remain separate verification.

Before expanding a projected quad, the vertex shader rejects a sphere wholly outside any of the six projection planes, using the transformed full radius and a conservative float32 roundoff allowance. This matters for an off-axis sphere crossing the eye plane: an uncensored fallback rectangle covered the whole viewport even when every sample missed the sphere. Matched uploaded data at motion revision 250 found three such empty full-canvas covers. This rejection changes GPU work alone; the submitted instances and frozen carriers remain intact, and carrier projection still keeps offscreen sides so translation can bring them into view.

Since the marble trial ([November 16 record, Turns 7 to 9](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-16/2026-11-16.1.record.md#turn-7)), a file inside a shell may be drawn as a marble, as a 3D map's sphere is. The material reads the same shader chunks from `forceGraphAppearance.ts`. The pattern stands in the sphere's own directions: the hit's normal, turned from the camera's axes to the scene's, so that it holds still as the camera moves. The two role colours come in as uniforms that the material's owner shares.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Analytic per-sample WebGL sphere primitive and silhouette projection used for
files drawn inside 3D directory shells and wrapped groups.

Renders each sphere from a four-vertex bounding quad with true ray-sphere
normals and per-sample MSAA depth, falling back to native `SphereGeometry`
when a browser lacks sample-interpolation extensions.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `containedSphereGeometry` {#symbol-containedspheregeometry}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/containedSphere.ts#L16)
- Returns: `PlaneGeometry`

##### `containedSphereGeometry` — Summary
Four submitted corners bound a sphere; its material draws the actual curved surface, never the rectangle.

#### `projectSphereBoundary` {#symbol-projectsphereboundary}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/containedSphere.ts#L24)
- Parameters: `camera`: `Camera`

##### `projectSphereBoundary` — Summary
Actual front-surface silhouette candidates, clipped only in depth; moving carriers retain offscreen geometry.

#### `projectSphereSurface` {#symbol-projectspheresurface}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/containedSphere.ts#L74)
- Parameters: `camera`: `Camera`

##### `projectSphereSurface` — Summary
A depth-cut sphere needs its front-surface polygons as well as its outer silhouette (for example, a near-plane annulus).

#### `supportsContainedSphereSamples` {#symbol-supportscontainedspheresamples}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/containedSphere.ts#L112)
- Parameters: `renderer`: `WebGLRenderer`

##### `supportsContainedSphereSamples` — Summary
Enable the actual per-sample interpolation needed to preserve native MSAA coverage and depth.

#### `containedSpherePrimitive` {#symbol-containedsphereprimitive}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/containedSphere.ts#L120)
- Parameters: `renderer`: `WebGLRenderer`

##### `containedSpherePrimitive` — Summary
Choose the compatible native primitive before any shader compilation on unsupported contexts.

#### `HOLLOW_SPHERE_FRAGMENT` {#symbol-hollow_sphere_fragment}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/containedSphere.ts#L132)

##### `HOLLOW_SPHERE_FRAGMENT` — Summary
A hollow outline for an unsupported file's sphere (2026-12-05, twin of 2D's hollow `.local-cell[data-kind="unsupported"]`):
unlit in its neutral palette colour all the way round so neither dark nor light grounds lose the shadow side, with a
screen-space silhouette ring and a nearly clear interior so the scene shows through and it cannot be mistaken for a
solid `other` sphere or for a floating test/documentation ring.

#### `CHANGED_RIM_FRAGMENT` {#symbol-changed_rim_fragment}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/containedSphere.ts#L155)

##### `CHANGED_RIM_FRAGMENT` — Summary
The rim a sphere wears on its silhouette, by its `vChanged`: 1 for a sphere changed at the displayed history step
(2026-11-24), a Fresnel and pixel-width rim in `uChanged`; 2 plus a width in CSS pixels for a documented sphere (the
backing marks' trial, 2026-11-27), a line of that width on its silhouette in `uDocumented`, the 3D twin of a documented
2D card's own edge, with no glow, fading with its sphere and drawn at the strength its size on screen gives it
(`vChanged.y`, `backingStrength`). Runs in linear light after `MARBLE_SHINE` and outside `#ifdef MARBLES`, so a rimmed
sphere keeps its kind colour and marble veins inside a crisp rim whatever its screen size. A true sphere's facing
rises as the square root of the distance in from its silhouette, so that distance in pixels is
`facing / (2 fwidth(facing))`.

#### `ContainedSphereMaterial` {#symbol-containedspherematerial}
- Type: class
- Source: [source](../../../../../../../packages/explorer/src/client/views/containedSphere.ts#L175)
- Extends: `RawShaderMaterial`

##### `ContainedSphereMaterial` — Summary
Lambert-lit analytic unit sphere, scaled uniformly by its uploaded instance matrix; one whose instance is a marble
(2026-11-17) draws its glass and veins as a 3D map's sphere does, read from the same chunks. Its owner gives it the
marbles' two role colours (`uMarbleOffers`, `uMarbleUses`) and the two rims' colours, the history's (`uChanged`) and the documentation's (`uDocumented`, 2026-11-27), in linear light.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`forceGraphAppearance.MARBLE_COLOUR`](./forceGraphAppearance.ts.mdmd.md#symbol-marble_colour)
- [`forceGraphAppearance.MARBLE_FRAGMENT_PARS`](./forceGraphAppearance.ts.mdmd.md#symbol-marble_fragment_pars)
- [`forceGraphAppearance.MARBLE_SHINE`](./forceGraphAppearance.ts.mdmd.md#symbol-marble_shine)
- [`forceGraphAppearance.MARBLE_VERTEX`](./forceGraphAppearance.ts.mdmd.md#symbol-marble_vertex)
- [`forceGraphAppearance.MARBLE_VERTEX_PARS`](./forceGraphAppearance.ts.mdmd.md#symbol-marble_vertex_pars)
- [`forceGraphLighting.SPATIAL_LIGHTING_FRAGMENT`](./forceGraphLighting.ts.mdmd.md#symbol-spatial_lighting_fragment)
- [`forceGraphLighting.SPATIAL_LIGHTING_FRAGMENT_PARS`](./forceGraphLighting.ts.mdmd.md#symbol-spatial_lighting_fragment_pars)
- [`forceGraphLighting.SPATIAL_LIGHTING_VERTEX`](./forceGraphLighting.ts.mdmd.md#symbol-spatial_lighting_vertex)
- [`forceGraphLighting.SPATIAL_LIGHTING_VERTEX_PARS`](./forceGraphLighting.ts.mdmd.md#symbol-spatial_lighting_vertex_pars)
- [`forceGraphLighting.createSpatialLightingUniforms`](./forceGraphLighting.ts.mdmd.md#symbol-createspatiallightinguniforms)
- `three` - `Camera`, `Color`, `GLSL3`, `LinearSRGBColorSpace`, `Matrix4`, `NoToneMapping`, `PlaneGeometry`, `RawShaderMaterial`, `SRGBColorSpace`, `ShaderChunk`, `ShaderLib`, `Sphere`, `SphereGeometry`, `UniformsUtils`, `Vector3`, `WebGLRenderer`
<!-- LIVE-DOC:END Dependencies -->
