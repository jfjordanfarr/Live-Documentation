# `packages/explorer/src/client/views/forceGraphRenderer.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/views/forceGraphRenderer.ts`
- File Bytes: 28981
- Generated At: 2026-12-09T01:05:32.868Z

## Authored
### Purpose
Owns the 3D Local Map's Three.js scene, GPU drawing, camera controls and instance picking. Receives graph data and appearance from the view while leaving physical motion, attention, labels and application actions with their existing owners.

### Notes
Since November 15, 2026, the view's optional `grabs` says whether a press may grab a sphere to drag it: while the 3D map builds it may not, and the press goes on to the camera's controls and turns the camera ([Turn 4 of that day's record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-15/2026-11-15.1.record.md#turn-4)).

Introduced for the owner's [October 29 direct-renderer trial](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/Summarized/2026-10-29.1.SUMMARIZED.md#turn-10). The earlier 3d-force-graph integration generated a scene object for every node and wire and then reassembled those objects into GPU batches. [T3 profiling](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-29/Probes/t3-freeze/README.md#the-first-repair-did-not-resolve-usability) showed substantial CPU preparation and repeated idle work despite fast GPU draws. This layer replaces that object round trip with [direct buffers](forceGraphBatches.ts.mdmd.md); Three and its trackball controls remain.

The scene owns shared geometry batches and two lights. Membership and appearance changes are queued for the next actual draw, so the uploaded instance index remains coherent for picking until that draw. The shared redraw guard handles camera changes, explicit revisions, resize and context restoration. The view drives both motion and the render loop; this renderer has no cooling schedule, simulation timer or authority to discard graph elements.

Node presses use the uploaded tessellated sphere. A node drag uses a camera-facing plane and pointer capture, temporarily fixes that node's coordinates, and restores its previous fixed-coordinate state on release or cancellation. Drag callbacks let the view cancel held actions and apply its established easing. Ordinary background gestures remain Three's trackball gestures; wheel handling remains with the view's subject-preserving camera logic. Wire hover displays the relationship label through the clipped projected stroke, without a second full-scene hover engine.

The node/line colour, visibility, radius and width accessors describe appearance only. Camera positions and graph-to-screen coordinates are shared with labels, framing and perspective transitions. The window into the graph remains the same documented data; this layer adds no source-analysis facts.

Since 2026-11-05 `nodeAt` returns a wrapped group's seed when the ray meets the group's wrapper before any sphere, so that hover, click, the press-and-hold menu and drag treat a wrapper as its seed; `wrappers` and `wrapperStyle` pass the [Group Wrappers experiment](../../../../../../../.mdmd/layer-3/live-documentation-explorer.mdmd.md#competing-layout-preferences)'s geometry and style to the buffers.

Since 2026-11-05 `wrappers` takes the place of a wrapper whose node has left the picture, so that a popped directory shell bursts where it stood; since 2026-11-06 it also takes what each shell's skin shows within it.

The November 8 transition capture forwards only submitted visible links and projects selected submitted container geometry once. The buffers provide the frozen skin/interior inputs; the pure perspective-body projection preserves their true boundary without applying ordinary sphere zoom resistance. No capture invokes layout or physics.

Since November 8, 2026 initialization supplies the actual renderer to the buffers for contained-file capability selection before shader compilation. The ordinary node geometry, picking, trackball controls and motion ownership are unchanged; unsupported contexts retain native contained spheres.

Since 2026-11-19 `wireAt` picks the wire under the pointer without showing its words, so that the view can show them only once the pointer has rested on it (`pointerRest.ts`); `showWireAt` uses it.

Since 2026-11-20 the scene offers whoever observes it, as the browser cases do through Three's developer hook, `userData.spatialPick(clientX, clientY)`: the id `nodeAt` gives for a press at that point of the page, or null. It changes nothing. A case that must press a sphere, or turn the camera from the background, asks it rather than meeting the drawn spheres and skins with rays of its own written to agree with this picker, as `force-graph-focus.spec.ts` had done for a day ([the measurements](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/landing-reds/README.md#the-focus-case-run-down)).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Owns the 3D Local Map's Three.js scene, WebGL renderer, orbit controls,
architectural chamber, pointer drag handling, and wire hover tooltips.

Keeps a bounded set of GPU batches regardless of graph size and queues data
updates until the next real draw so picking always matches what is on screen;
simulation motion and attention rules remain with `forceGraphView.ts`.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `SPATIAL_DRAG_SLOP` {#symbol-spatial_drag_slop}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphRenderer.ts#L26)

##### `SPATIAL_DRAG_SLOP` — Summary
Mouse/touch motion within this CSS-pixel distance is still a click, shared with the view's press/hold handling.

#### `SpatialRendererOptions` {#symbol-spatialrendereroptions}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphRenderer.ts#L29)

##### `SpatialRendererOptions` — Summary
The view owns motion and attention; this layer owns only their picture, camera and direct instance picking.

#### `SpatialRenderer` {#symbol-spatialrenderer}
- Type: class
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphRenderer.ts#L42)
- Constraints: [`SpatialNode`](./forceGraphLayout.ts.mdmd.md#symbol-spatialnode), [`SpatialDrawLink`](./forceGraphBatches.ts.mdmd.md#symbol-spatialdrawlink)

##### `SpatialRenderer` — Summary
A direct Three renderer with a bounded number of scene objects, irrespective of graph size.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`palette.activePalette`](../palette.ts.mdmd.md#symbol-activepalette)
- [`forceGraphAppearance.Marble`](./forceGraphAppearance.ts.mdmd.md#symbol-marble) (type-only)
- [`forceGraphBackingMarks.SphereBacking`](./forceGraphBackingMarks.ts.mdmd.md#symbol-spherebacking-interface) (type-only)
- [`forceGraphBatches.SpatialDrawLink`](./forceGraphBatches.ts.mdmd.md#symbol-spatialdrawlink) (type-only)
- [`forceGraphBatches.SpatialDrawStyle`](./forceGraphBatches.ts.mdmd.md#symbol-spatialdrawstyle) (type-only)
- [`forceGraphBatches.SpatialWrapperStyle`](./forceGraphBatches.ts.mdmd.md#symbol-spatialwrapperstyle) (type-only)
- [`forceGraphBatches.SpatialWrapperUnit`](./forceGraphBatches.ts.mdmd.md#symbol-spatialwrapperunit) (type-only)
- [`forceGraphBatches.createSpatialBuffers`](./forceGraphBatches.ts.mdmd.md#symbol-createspatialbuffers)
- [`forceGraphBatches.drawSpatialGraphOnChange`](./forceGraphBatches.ts.mdmd.md#symbol-drawspatialgraphonchange)
- [`forceGraphBatches.pickedAt`](./forceGraphBatches.ts.mdmd.md#symbol-pickedat)
- [`forceGraphCamera.CameraPoint`](./forceGraphCamera.ts.mdmd.md#symbol-camerapoint) (type-only)
- [`forceGraphCamera.SPATIAL_MAX_POLAR_ANGLE`](./forceGraphCamera.ts.mdmd.md#symbol-spatial_max_polar_angle)
- [`forceGraphCamera.SPATIAL_MIN_POLAR_ANGLE`](./forceGraphCamera.ts.mdmd.md#symbol-spatial_min_polar_angle)
- [`forceGraphCamera.spatialRestCameraPosition`](./forceGraphCamera.ts.mdmd.md#symbol-spatialrestcameraposition)
- [`forceGraphChamber.ChamberAperture`](./forceGraphChamber.ts.mdmd.md#symbol-chamberaperture) (type-only)
- [`forceGraphChamber.ChamberPickedAperture`](./forceGraphChamber.ts.mdmd.md#symbol-chamberpickedaperture) (type-only)
- [`forceGraphChamber.ChamberShape`](./forceGraphChamber.ts.mdmd.md#symbol-chambershape) (type-only)
- [`forceGraphChamber.ChamberStyle`](./forceGraphChamber.ts.mdmd.md#symbol-chamberstyle) (type-only)
- [`forceGraphChamber.SpatialChamber`](./forceGraphChamber.ts.mdmd.md#symbol-spatialchamber) (type-only)
- [`forceGraphChamber.SpatialChamberState`](./forceGraphChamber.ts.mdmd.md#symbol-spatialchamberstate) (type-only)
- [`forceGraphChamber.createSpatialChamber`](./forceGraphChamber.ts.mdmd.md#symbol-createspatialchamber)
- [`forceGraphLayout.Placed`](./forceGraphLayout.ts.mdmd.md#symbol-placed) (type-only)
- [`forceGraphLayout.SpatialNode`](./forceGraphLayout.ts.mdmd.md#symbol-spatialnode) (type-only)
- [`forceGraphLighting.ClusterBounceLight`](./forceGraphLighting.ts.mdmd.md#symbol-clusterbouncelight) (type-only)
- [`forceGraphLighting.WorldSky`](./forceGraphLighting.ts.mdmd.md#symbol-worldsky) (type-only)
- [`forceGraphLighting.spatialLightRig`](./forceGraphLighting.ts.mdmd.md#symbol-spatiallightrig-function)
- [`forceGraphLighting.worldSkyFromDataset`](./forceGraphLighting.ts.mdmd.md#symbol-worldskyfromdataset)
- [`forceGraphResolution.FULL_SIZE`](./forceGraphResolution.ts.mdmd.md#symbol-full_size)
- [`forceGraphResolution.WhileMoving`](./forceGraphResolution.ts.mdmd.md#symbol-whilemoving) (type-only)
- [`forceGraphResolution.drawScale`](./forceGraphResolution.ts.mdmd.md#symbol-drawscale)
- [`forceGraphResolution.nextDrawScale`](./forceGraphResolution.ts.mdmd.md#symbol-nextdrawscale)
- [`forceGraphWrappers.GroupWrappers`](./forceGraphWrappers.ts.mdmd.md#symbol-groupwrappers) (type-only)
- [`forceGraphWrappers.WrapperHull`](./forceGraphWrappers.ts.mdmd.md#symbol-wrapperhull-interface) (type-only)
- [`perspectiveBodies.SceneBody`](./perspectiveBodies.ts.mdmd.md#symbol-scenebody) (type-only)
- [`perspectiveBodies.projectSpatialBodies`](./perspectiveBodies.ts.mdmd.md#symbol-projectspatialbodies)
- `three` - `AmbientLight`, `DirectionalLight`, `HemisphereLight`, `PerspectiveCamera`, `Plane`, `Raycaster`, `Scene`, `Vector2`, `Vector3`, `WebGLRenderer`
- `three/addons/controls/OrbitControls.js` - `OrbitControls`
<!-- LIVE-DOC:END Dependencies -->
