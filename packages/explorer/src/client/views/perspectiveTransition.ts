/**
 * Turns the 2D Local Map into the 3D one and back, by the clock or as far as a hand has it.
 *
 * The plan that turns is the plan itself (2026-12-28; until then every card in sight was copied first, for up to
 * seconds): it leans as one sheet, its cards shrink into the balls that stand for them, and what goes beyond the sheet,
 * the lines, the skins and the balls, is drawn above it. The room's walls stand behind it. Neither layout takes input
 * from any of this, and everything on the plan is put back as it was.
 */

import { settleViews } from "../dom";
import { activePalette, groundKey, mix, rgba } from "../palette";
import { backingGap, backingLine, backingStrength, type SphereBacking } from "./forceGraphBackingMarks";
import { directoryNodeId } from "./forceGraphData";
import { pairKey } from "./forceGraphEmphasis";
import type { MembraneGroup } from "./forceGraphMembraneSdf";
import { groundRound } from "./localView/daylight";
import { betweenSights, floorPlane, keeping, type FloorSeen, type Plane } from "./passage";
import type { SceneBody } from "./perspectiveBodies";
import { flattened, folderShapes, movingContours, type MovingThing } from "./perspectiveContours";
import { directoryOpacity, gatherWire, matchedRims, MAX_TRANSITION_SPHERE_RADIUS, outlineLength, pathOutline, perspectiveCorrespondences, perspectivePhases, polygonOutline, resolveTravellingLabelOffsets, sampleOutline, tiltedMap, tokenLabelPresence, transitionEase, travellingLabelClearance, type TransitionPoint, type TravellingLabelBox } from "./perspectiveGeometry";

/** Screen-space correspondence between native cards and native force positions. */
export interface SceneFile {
  id: string;
  name: string;
  x: number;
  y: number;
  radius: number;
  color: string;
  /** A frozen projection of a real container, never painted as an opaque sphere, and the folder whose files it holds; none for a community of files. */
  body?: SceneBody;
  folder?: string;
  /** How strongly the ball is drawn inside a closed folder's skin; whole where it is left out. */
  alpha?: number;
  /** The marks of its backing the sphere wears, which its token carries (the trial of 2026-11-27); none when absent. */
  backing?: SphereBacking;
}

/** A frozen projection of the native force scene, without introducing another layout. */
export interface ForceScene {
  files: SceneFile[];
  links: { source: string; target: string }[];
  room?: SceneRoom;
  /** A collapsed Structure directory whose real destination is its sole file, without duplicating the file node. */
  directoryRepresentatives?: ReadonlyMap<string, string>;
}

/** The same camera before and after the files arrive. Door opacities come from the submitted 3D drawing. */
export interface SceneRoom {
  frame: DOMRect;
  /** The colour of what lies round it. */
  around: string;
  walls: HTMLCanvasElement;
  scene: HTMLCanvasElement;
  sky: "sun" | "moon";
  key: { x: number; y: number; z: number };
  doors: ReadonlyMap<string, number>;
  /** The skins drawn round open folders. */
  skins: readonly MembraneGroup[];
}

/** What stands on the 2D map and can go somewhere in 3D: files, on cards or on lines of a folder's list, folders and open names. A file with both goes by its card. */
const TRAVELLERS = ".node-card, .thing-folder .thing-row:not(.thing-open), .thing-sheet, .local-directory-closed";

/** A card and its ball that lie no farther apart than this on the screen are one thing under the eye, or under the hand. */
const STANDS_STILL_PX = 8;

/** What the 3D picture calls the thing a card stands for. An open name has nothing there. */
function travellerId(card: HTMLElement): string {
  const { id, sheet, directory, key, copyFile, copyDirectory } = card.dataset;
  // The line that only counts a folder's other files has nothing there either.
  if (key !== undefined) return copyFile !== undefined ? key : copyDirectory !== undefined ? directoryNodeId(key) : `rest:${folderAround(card)}`;
  return id ?? (sheet !== undefined ? `sheet:${sheet}` : directoryNodeId(directory!));
}

/** The folder a card stands in: the outline round it, or where the map draws none, the folder of its file. */
function folderAround(card: HTMLElement): string {
  return card.closest<HTMLElement>(".local-directory-band, .thing-folder")?.dataset.directory ?? card.dataset.id?.replace(/\/?[^/]*$/u, "") ?? "";
}

interface CardSnapshot {
  directory: string;
  /** Where the card's title stands and its name: its token travels as the 3D file does, in the 3D file's colour. */
  file: Omit<SceneFile, "color">;
  /** Whether it is a line, whose own words are seen shrinking, so that no name need travel with it. */
  line: boolean;
  /** What shrinks toward its title as it folds, what fades with it, and its title's own box, over which a name that travels stands. */
  element: HTMLElement;
  fades: HTMLElement;
  title: HTMLElement | null;
  width: number;
  height: number;
  scale: number;
  offsetX: number;
  offsetY: number;
}

interface WireSnapshot {
  /** A curve between files, excluding the curls on a card's own edge. */
  route: boolean;
  provider: string;
  consumer: string;
  path: boolean;
  /** Whether it is drawn in the 3D button's colour, as the way back of files that use each other. */
  back: boolean;
  points: TransitionPoint[];
  opacity: number;
  width: number;
}

interface DirectorySnapshot {
  path?: string;
  directory: string;
  depth: number;
  /** Its outline, its label and its light, apart from the cards that may stand inside its element. */
  parts: HTMLElement[];
  x: number;
  y: number;
  scale: number;
  mirrored: boolean;
  /** Whether it is the outline round everything, which is the room's wall (daylight.ts). */
  wall: boolean;
}

/** The plan as it lies on the screen, before anything of it moves. */
export interface LocalScene {
  root: HTMLElement;
  /** The sheet that everything on it stands on, its own transform, and the corner of the screen that this counts from. */
  sheet: HTMLElement;
  lies: string;
  corner: TransitionPoint;
  cards: CardSnapshot[];
  /** What joins an open name to its sheet, and only fades: nothing in 3D stands for it. */
  ties: HTMLElement[];
  wires: WireSnapshot[];
  /** The lines as the plan draws them, which give way as they gather. */
  lines: HTMLElement | null;
  directories: DirectorySnapshot[];
  /** The colour of the ground round the picture. */
  ground: string;
}

/** Read where every card, line and outline of the plan stands, at once. What was still sliding there is let arrive first. */
export function captureLocalScene(root: HTMLElement): LocalScene {
  const started = performance.now();
  for (const animation of root.getAnimations({ subtree: true })) if (Number.isFinite(animation.effect?.getComputedTiming().endTime)) animation.finish();
  const sheet = root.querySelector<HTMLElement>("#map-viewport")!, lies = getComputedStyle(sheet).transform, own = new DOMMatrixReadOnly(lies), lying = sheet.getBoundingClientRect();
  const cards = [...root.querySelectorAll<HTMLElement>(TRAVELLERS)].flatMap((card): CardSnapshot[] => {
    const id = travellerId(card), line = card.matches(".thing-row");
    const title = card.querySelector<HTMLElement>(line ? "span:not(.thing-sign), button" : ".node-title .local-file-name, .thing-head .thing-name, .local-directory-closed__name");
    if (!title) return [];
    const rect = card.getBoundingClientRect(), t = title.getBoundingClientRect();
    const x = t.left + t.width / 2, y = t.top + t.height / 2;
    return [{ directory: folderAround(card), line, element: card, fades: card.closest<HTMLElement>(".local-column") ?? card, title: card.querySelector<HTMLElement>(".node-title, .thing-head"),
      file: { id, name: title.textContent ?? "", x, y, radius: 5 },
      width: card.offsetWidth, height: card.offsetHeight, scale: rect.width / card.offsetWidth, offsetX: x - rect.left, offsetY: y - rect.top }];
  });
  const cardsDone = performance.now();
  performance.measure("live-docs:capture-cards", { start: started, end: cardsDone });
  const svgCtms = new WeakMap<SVGSVGElement, DOMMatrix | null>();
  // A line that ends in a folder's list ends at the file that the list's own line names.
  const lists = new Map([...root.querySelectorAll<HTMLElement>(".thing-folder")].map(card => [card.dataset.directory!, new Set([...card.querySelectorAll<HTMLElement>(".thing-row[data-copy-file]")].map(row => row.dataset.key!))]));
  const endAt = (thing: string, name = ""): string => { const files = lists.get(thing); return !files ? thing : files.has(name) ? name : `rest:${thing}`; };
  const wires = [...root.querySelectorAll<SVGPathElement>(".connection-path")].flatMap(path => {
    if (!path.dataset.sourceId || !path.dataset.targetId) return [];
    const style = getComputedStyle(path);
    // A quiet wire must not light up as the visible routes gather onto their file pairs.
    const opacity = Number(style.opacity) * Number(path.tagName === "polygon" ? style.fillOpacity : style.strokeOpacity);
    if (!opacity || style.display === "none" || style.visibility === "hidden") return [];
    const svg = path.ownerSVGElement;
    let matrix: DOMMatrix | null;
    if (svg && path.parentNode === svg && !path.hasAttribute("transform") && style.transform === "none") {
      if (svgCtms.has(svg)) matrix = svgCtms.get(svg)!;
      else { matrix = svg.getScreenCTM(); svgCtms.set(svg, matrix); }
    } else {
      matrix = path.getScreenCTM();
    }
    if (!matrix) return [];
    // The outline is read from the wire's own data where the Local Map wrote it in the forms it uses, the browser's
    // sampling being some 15 ms a wire; any other form is sampled by the browser as before.
    const outline = path.tagName === "polygon" ? polygonOutline(path.getAttribute("points") ?? "") : pathOutline(path.getAttribute("d") ?? "");
    const length = outline ? outlineLength(outline) : path.getTotalLength();
    const steps = Math.max(24, Math.min(256, Math.ceil(length / 4)));
    const local = outline ? sampleOutline(outline, steps)
      : Array.from({ length: steps + 1 }, (_, i) => path.getPointAtLength(length * i / steps));
    const points = local.map(point => ({ x: matrix.a * point.x + matrix.c * point.y + matrix.e, y: matrix.b * point.x + matrix.d * point.y + matrix.f }));
    return [{ provider: endAt(path.dataset.targetId, path.dataset.targetSymbol), consumer: endAt(path.dataset.sourceId, path.dataset.sourceSymbol), path: path.dataset.pathWire === "true", back: path.matches(".thing-line--back"), points,
      opacity, route: path.tagName === "path" && !path.classList.contains("bundle-run"),
      width: parseFloat(style.strokeWidth) * Math.hypot(matrix.a, matrix.b) }];
  });
  const wiresDone = performance.now();
  performance.measure("live-docs:capture-wires", { start: cardsDone, end: wiresDone });
  const mirrored = !!root.querySelector('#map-viewport[data-reads="usesFirst"]');
  const directories = [...root.querySelectorAll<HTMLElement>(".local-directory-band")].map((band): DirectorySnapshot => {
    const rect = band.getBoundingClientRect();
    // Outlines that stand in one another say so in the page, or, where they stand side by side in it, by their own count.
    const beside = band.classList.contains("thing-outline");
    let depth = beside ? Number(band.dataset.depth) : 0;
    if (!beside) for (let parent = band.parentElement; parent && parent !== root; parent = parent.parentElement) {
      if (parent.classList.contains("local-directory-band")) depth++;
    }
    return { directory: band.dataset.directory ?? "", depth, parts: [...band.querySelectorAll<HTMLElement>(":scope > :is(.local-membrane, .local-directory-label, .daylight)")],
      path: band.querySelector(":scope > .local-membrane > .local-membrane-shape")?.getAttribute("d") ?? undefined,
      x: mirrored ? rect.right : rect.left, y: rect.top, scale: rect.width / band.offsetWidth, mirrored, wall: band.classList.contains("is-wall") };
  });
  performance.measure("live-docs:capture-directories", { start: wiresDone });
  return { root, sheet, lies: lies === "none" ? "" : lies, corner: { x: lying.left - own.e, y: lying.top - own.f }, cards, ties: [...root.querySelectorAll<HTMLElement>(".thing-tie")], wires,
    lines: root.querySelector<HTMLElement>("#map-connections"), directories, ground: groundRound(root) };
}

/** The floor that the plan and the room share, as either sees it, where the board lies round both (passage.ts). */
export interface SharedFloor {
  flat: FloorSeen;
  room: FloorSeen;
  onSight(sight: FloorSeen): void;
  /** Where the building stands now that holds a file from outside the room; nothing for a file of the room itself. */
  buildingOf(file: string): TransitionPoint | null;
}

/** A hand that turns the one picture into the other in place of the clock (handTurn.ts). */
export interface Turning {
  /** How far the picture has come by now, 0 where it began to 1 at the other. */
  follow(now: number): number;
  /** Whether the hand wants it back where it began, and what happens once it is. */
  readonly home: boolean;
  back(): void;
  /** Set where it leads into one file, which then goes straight from where its ball stands to its card, or back. */
  readonly into?: object;
}

/**
 * Fold cards to named file tokens, then rearrange those tokens to the native
 * projection. Reverse the same sequence on approach. Canonical edges and pins
 * are not changed by this temporary, non-interactive drawing. It runs by the
 * clock, or as far as a hand turns it.
 */
export function animatePerspective(
  scene: LocalScene, graph: ForceScene, toGraph: boolean, focusId: string,
  viewport: DOMRect, onFinish: () => void, floors?: SharedFloor, hand?: Turning
): () => void {
  const { root, sheet, lies, corner, cards, ties, wires, lines, directories } = scene;
  // A hand moves what it moves, as it does a map it drags; only what would run by itself is left out where less motion is asked for.
  if (!hand && window.matchMedia("(prefers-reduced-motion: reduce)").matches || !cards.length && !directories.length) { onFinish(); return () => {}; }
  const layer = document.createElement("div");
  layer.className = "perspective-transition local-map-host";
  layer.dataset.graphFiles = String(graph.files.length);
  layer.setAttribute("aria-hidden", "true");
  layer.inert = true;
  layer.toggleAttribute("data-surrounded", Boolean(floors));
  Object.assign(layer.style, { left: `${viewport.left}px`, top: `${viewport.top}px`, width: `${viewport.width}px`, height: `${viewport.height}px` });
  const focus = cards.find(card => card.file.id === focusId)?.file;
  const pivot = focus && focus.x > viewport.left && focus.x < viewport.right && focus.y > viewport.top && focus.y < viewport.bottom
    ? focus : { x: viewport.left + viewport.width / 2, y: viewport.top + viewport.height / 2 };
  // The room stands behind the plan. Keep its walls on their own layer so we never
  // repaint them through every translucent mark. On return the toolbar clips the bottom of the
  // room. Its original bounds keep the two drawings registered.
  const { room } = graph, behind = document.createElement("div");
  behind.className = "perspective-behind";
  behind.setAttribute("aria-hidden", "true");
  Object.assign(behind.style, { left: layer.style.left, top: layer.style.top, width: layer.style.width, height: layer.style.height });
  if (room) {
    const { left, top, width, height } = room.frame;
    Object.assign(room.walls.style, { position: "absolute", left: `${left - viewport.left}px`, top: `${top - viewport.top}px`,
      width: `${width}px`, height: `${height}px` });
    behind.append(room.walls);
  }
  root.before(behind);
  root.classList.add("perspective-plan");
  // Each card shrinks toward its own title.
  for (const { element, scale, offsetX, offsetY } of cards) element.style.transformOrigin = `${offsetX / scale}px ${offsetY / scale}px`;
  const fading = new Map(cards.map(card => [card.fades, card]));
  // A file in a folder that 3D draws closed is a ball in that folder's skin, and its card comes out of that ball: or, where
  // the skin holds more than it draws, out of the middle of the innermost folder that is drawn.
  const inside = new Map<string, SceneFile>(), shown = new Set(graph.files.map(file => file.id)), bodies = graph.files.filter(file => file.body);
  const absent = new Set(cards.flatMap(({ file: { id } }) => shown.has(id) || /^(?:sheet|ribbon|rest|directory):/u.test(id) ? [] : [id]));
  for (const { body, x, y } of bodies) for (const { id, kind, color, alpha, boundary } of body!.units) {
    if (kind !== "file" || !absent.delete(id)) continue;
    const across = boundary.map(point => point.x), down = boundary.map(point => point.y), [left, right, top, bottom] = [Math.min(...across), Math.max(...across), Math.min(...down), Math.max(...down)];
    inside.set(id, { id, name: id.split("/").pop()!, x: x + (left + right) / 2, y: y + (top + bottom) / 2, radius: (bottom - top) / 2, color, alpha });
  }
  for (const id of absent) for (let folder = id; folder;) {
    folder = folder.slice(0, Math.max(0, folder.lastIndexOf("/")));
    const body = bodies.find(each => each.folder === folder);
    if (body) { inside.set(id, { id, name: id.split("/").pop()!, x: body.x, y: body.y, radius: 2, color: activePalette().scene.skin }); break; }
  }
  // A file of another system comes from that system's building, which stands outside, and goes back into it.
  const away = new Set([...absent].filter(id => !inside.has(id) && floors?.buildingOf(id)));
  for (const id of away) inside.set(id, { id, name: id.split("/").pop()!, x: 0, y: 0, radius: 5, color: activePalette().scene.skin, alpha: 0 });
  const files = [...graph.files, ...inside.values()];
  // A closed folder of 3D and its outline here are one skin, which turns from the one shape into the other. Folders that
  // hold only one another are one outline here, so the outermost inside it stands for a folder that has none of its own.
  // The rest of a folder that stands open beside it is inside that folder's own skin, which has the outline.
  const open = new Set(room?.skins.map(({ directoryPath }) => directoryPath));
  const skins = new Map(bodies.flatMap(({ id, folder: own, body }) => {
    const within = own === undefined || open.has(own) ? [] : directories.filter(({ directory }) => directory === own || directory.startsWith(`${own}/`)).sort((a, b) => a.depth - b.depth || a.directory.length - b.directory.length);
    const [folder, next] = within, outline = folder?.path && (folder.directory === own || !next || next.directory.startsWith(`${folder.directory}/`)) ? pathOutline(folder.path.replace(/Z\s*$/u, "")) : null;
    if (!outline || outline.length < 3 || body!.boundary.length < 3) return [];
    const { x, y, scale, mirrored } = folder, page = outline.map(point => ({ x: x + point.x * (mirrored ? -scale : scale), y: y + point.y * scale }));
    const [left, right, top, bottom] = [Math.min(...page.map(p => p.x)), Math.max(...page.map(p => p.x)), Math.min(...page.map(p => p.y)), Math.max(...page.map(p => p.y))];
    return [[id, { folder, middle: { x: (left + right) / 2, y: (top + bottom) / 2 }, across: (right - left) / 2, down: (bottom - top) / 2, rim: matchedRims(page, body!.boundary) }] as const];
  }));
  const bodyPaths = new Map(graph.files.flatMap(file => {
    if (!file.body) return [];
    const pathOf = (boundaries: readonly (readonly TransitionPoint[])[]): Path2D => {
      const path = new Path2D();
      for (const boundary of boundaries) {
        boundary.forEach((point, index) => { if (index) path.lineTo(point.x, point.y); else path.moveTo(point.x, point.y); });
        path.closePath();
      }
      return path;
    };
    return [[file.id, { boundary: pathOf([file.body.boundary]), units: file.body.units.map(unit => ({ ...unit, path: pathOf(unit.polygons ?? [unit.boundary]) })) }]] as const;
  }));
  const bodyPrimitives = graph.files.flatMap(file => {
    if (!file.body) return [];
    const paths = bodyPaths.get(file.id)!, body = file.body;
    return [
      ...paths.units.filter(unit => !inside.has(unit.id)).map(unit => ({ id: file.id, pass: unit.kind === "file" ? 0 : 1, order: unit.order, path: unit.path, unit })),
      { id: file.id, pass: body.kind === "balloon" ? 1 : 2, order: body.order, path: paths.boundary, unit: undefined }
    ];
  }).sort((a, b) => a.pass - b.pass || a.order - b.order);
  const levels = 1 + Math.max(0, ...directories.map(directory => directory.depth));
  const canvas = document.createElement("canvas");
  canvas.className = "perspective-files";
  canvas.width = Math.ceil(viewport.width * devicePixelRatio); canvas.height = Math.ceil(viewport.height * devicePixelRatio);
  Object.assign(canvas.style, { width: "100%", height: "100%", position: "absolute" });
  layer.append(canvas);
  const context = canvas.getContext("2d")!;
  context.scale(devicePixelRatio, devicePixelRatio);
  // The layer goes from the 2D map's ground to the 3D map's as the background phase runs; the wires fold in the roles'
  // colours, and the files and skins in the 3D map's own.
  const palette = activePalette();
  const light = room && palette.doorway[room.sky];
  const projected = new Map(files.map(file => [file.id, file]));
  const local = new Map(cards.map(card => [card.file.id, card]));
  const correspondences = perspectiveCorrespondences([...local.keys()], new Set(projected.keys()), graph.directoryRepresentatives);
  const localForFile = new Map([...correspondences].map(([localId, graphId]) => [graphId, local.get(localId)!]));
  // An open folder's skin is its outline here. What it holds that has no card, as the ball that stands for the folder
  // itself, comes out of the middle of what has one: the rest of a folder, of its own files.
  const carded = new Map(bodies.map(({ id, body }) => [id, body!.units.flatMap(unit => localForFile.has(unit.id) ? [unit.id] : [])]));
  const shapes = folderShapes(room?.skins ?? [], id => projected.get(id)?.radius, id => skins.has(id) ? [] : carded.get(id) ?? []), homes = new Map<string, TransitionPoint>();
  const middleOf = (ids: readonly string[]): TransitionPoint | null => {
    const at = ids.flatMap(id => localForFile.get(id)?.file ?? skins.get(id)?.middle ?? []);
    return at.length ? { x: at.reduce((sum, { x }) => sum + x, 0) / at.length, y: at.reduce((sum, { y }) => sum + y, 0) / at.length } : null;
  };
  for (const { members } of shapes) for (const { id } of members) if (!localForFile.has(id) && !skins.has(id)) {
    const home = middleOf(carded.get(id) ?? []) ?? middleOf(members.map(member => member.id));
    if (home) homes.set(id, home);
  }
  const shaped = new Set(shapes.map(({ folder }) => folder));
  const outlines = new Map(directories.flatMap(({ directory, path }) => {
    if (!path || !shaped.has(directory)) return [];
    // The far end of a folder can still enter the tilted plane when the flat map crops it.
    const outline = pathOutline(path.replace(/Z$/, ""));
    return outline?.length ? [[directory, outline] as const] : [];
  }));
  const graphPairs = new Set(graph.links.map(link => pairKey(link.source, link.target)));
  const pairs = new Map<string, WireSnapshot[]>();
  const pathPairs = new Set<string>();
  const landmarks = new Set([focusId]);
  for (const wire of wires) {
    const key = pairKey(wire.provider, wire.consumer);
    if (wire.path) {
      pathPairs.add(key);
      if (wire.provider === focusId) landmarks.add(wire.consumer);
      if (wire.consumer === focusId) landmarks.add(wire.provider);
    }
    const group = pairs.get(key) ?? [];
    group.push(wire); pairs.set(key, group);
  }
  layer.dataset.symbolWires = String(wires.length);
  layer.dataset.filePairs = String(pairs.size);
  const ghosts = cards.map(card => {
    const label = document.createElement("div");
    label.className = "perspective-file-name";
    label.dataset.nodeId = card.file.id;
    label.textContent = card.file.name;
    const held = card.file.id === focusId;
    const landmark = landmarks.has(card.file.id);
    if (landmark) {
      label.style.zIndex = held ? "2" : "1";
      label.style.background = palette.scene.travellingName;
      Object.assign(label.style, { maxWidth: "calc(100% - 8px)", overflow: "hidden", textOverflow: "ellipsis" });
      if (held) label.style.outline = `1px solid ${palette.state.selected}`;
    }
    layer.append(label);
    return { card, label, title: landmark ? card.title : null, landmark, held };
  });
  document.body.append(layer);
  const liftOf = (file: Pick<SceneFile, "body" | "radius">): number => (file.body ? file.radius : Math.min(MAX_TRANSITION_SPHERE_RADIUS, file.radius)) + 10;
  // Where one file stands at the same place of the screen in both, it stays there all the way, and everything moves round it.
  // Its card lies on one place of the floor and its ball stands over another. So the floor goes along for as long as there
  // are cards on it, and gets to where the room has it as they shrink into balls and leave it.
  const ball = focus && files.find(({ id }) => id === (correspondences.get(focusId) ?? focusId)), still = ball !== undefined && Math.hypot(ball.x - pivot.x, ball.y - pivot.y) < STANDS_STILL_PX;
  // What a hand leads into goes there the straight way where its card has no room at that same place.
  const straight = ball !== undefined && !still && focus === pivot && Boolean(hand?.into), led = still || straight;
  const held = (progress: number): TransitionPoint => {
    if (!straight) return pivot;
    const along = transitionEase(progress);
    return { x: pivot.x + (ball.x - pivot.x) * along, y: pivot.y + (ball.y - pivot.y) * along };
  };
  // One floor: the plan lies down on that of the room as the eye goes from the one to the other, and the board with it.
  const sightAt = (progress: number): FloorSeen => {
    const sight = betweenSights(floors!.flat, floors!.room, transitionEase(progress / .56));
    if (!led) return sight;
    const { x, y } = floorPlane(floors!.flat, sight, pivot).project(pivot), to = held(progress), along = 1 - transitionEase((progress - .3) / .36);
    return { ...sight, at: [sight.at[0] + (to.x - x) * along, sight.at[1] + (to.y - y) * along] };
  };
  const floorAt = (progress: number): Plane => floors ? floorPlane(floors.flat, sightAt(progress), pivot) : tiltedMap(progress, pivot, viewport.height);
  const planeAt = (progress: number): Plane => led ? keeping(floorAt(progress), pivot, held(progress)) : floorAt(progress);
  // Assign each file one side at the narrowest point of the turn. Keep it there throughout
  // the journey. A name yields as it passes a neighbour instead of jumping between slots.
  const slots = new Map<string, { width: number; height: number; offset: number }>();
  if (shapes.length) {
    const tilted = planeAt(.56);
    const boxes: TravellingLabelBox[] = [], spheres: TravellingLabelBox[] = [];
    const ids: string[] = [];
    for (const { card, label, landmark, held } of ghosts) {
      const file = projected.get(card.file.id);
      if (!file) continue;
      const { x, y } = tilted.project(card.file);
      const lift = liftOf(file), width = label.offsetWidth, height = label.offsetHeight;
      const above = y - lift - height;
      boxes.push({ x, y: landmark && !held ? above : y + lift, above, width, height, fixed: landmark });
      spheres.push({ x, y: y - file.radius, width: file.radius * 2, height: file.radius * 2, fixed: true });
      ids.push(file.id);
    }
    const offsets = resolveTravellingLabelOffsets([...boxes, ...spheres], 6, 26);
    ids.forEach((id, i) => slots.set(id, { width: boxes[i].width, height: boxes[i].height, offset: offsets[i] }));
  }
  let frameId = 0;
  const release = (): void => {
    cancelAnimationFrame(frameId);
    layer.remove(); behind.remove();
    // The plan lies as it lay.
    root.classList.remove("perspective-plan");
    sheet.style.transform = sheetStyle;
    for (const { element, title } of cards) { element.style.removeProperty("transform-origin"); element.style.removeProperty("scale"); title?.style.removeProperty("opacity"); }
    for (const element of fading.keys()) { element.style.removeProperty("opacity"); element.style.removeProperty("box-shadow"); }
    for (const element of [...ties, ...directories.flatMap(({ parts }) => parts), ...lines ? [lines] : []]) { element.style.removeProperty("opacity"); element.style.removeProperty("translate"); }
    canvas.width = 0;
    if (room) room.walls.width = room.scene.width = 0;
  };
  const start = performance.now(), sheetStyle = sheet.style.transform;
  /** How far it was drawn last: a hand at rest leaves the picture standing. */
  let drawn = -1;
  const frame = (now: number): void => {
    const elapsed = hand ? hand.follow(now) : Math.min(1, (now - start) / 1400);
    if (hand && elapsed === drawn) {
      if (hand.home) { release(); hand.back(); return; }
      frameId = requestAnimationFrame(frame);
      return;
    }
    drawn = elapsed;
    const progress = toGraph ? elapsed : 1 - elapsed;
    const { fold, move, background } = perspectivePhases(progress);
    const plane = planeAt(progress);
    floors?.onSight(sightAt(progress));
    const t = 1 - progress, flatten = flattened(t);
    const targets = new Map<string, { opacity: number; outline: TransitionPoint[] }>();
    sheet.style.transform = `translate(${pivot.x - corner.x}px, ${pivot.y - corner.y}px) ${plane.transform(corner.x, corner.y)} ${lies}`;
    // The lines are the plan's own until they gather, and then they are drawn from ball to ball above it.
    if (lines) lines.style.opacity = fold > 0 ? "0" : "";
    for (const tie of ties) tie.style.opacity = String(1 - fold);
    const under = led && floors ? floorAt(progress).project(pivot) : pivot, over = led && floors ? held(progress) : pivot, lying = new DOMMatrixReadOnly(sheet.style.transform);
    const slid = new DOMMatrixReadOnly([lying.a, lying.b, lying.c, lying.d, 0, 0]).inverse().transformPoint({ x: under.x - over.x, y: under.y - over.y });
    for (const { parts, x, y, scale, mirrored, depth, directory, wall } of directories) {
      // The ground inside the wall is the floor its walls rise from: it stays until they stand.
      const presence = wall && room ? 1 - transitionEase((progress - .46) / .2) : directoryOpacity(progress, depth, levels);
      for (const part of parts) {
        part.style.opacity = String(presence);
        if (wall && led) part.style.translate = `${mirrored ? -slid.x : slid.x}px ${slid.y}px`;
      }
      const outline = outlines.get(directory);
      if (outline && t > .4) {
        const points = presence === 1 ? [] : outline.map(p => plane.project({ x: x + p.x * (mirrored ? -scale : scale), y: y + p.y * scale }));
        targets.set(directory, { opacity: presence, outline: points });
      }
    }
    if (!floors) behind.style.backgroundColor = mix(scene.ground, room?.around ?? palette.scene.ground, background);
    const positions = new Map<string, SceneFile>();
    for (const each of files) {
      const file = away.has(each.id) ? { ...each, ...floors!.buildingOf(each.id) } : each;
      const card = localForFile.get(file.id), skin = skins.get(file.id);
      const from = card?.file ?? skin?.middle ?? homes.get(file.id), point = from && plane.project(from);
      positions.set(file.id, point ? { ...file, x: point.x + (file.x - point.x) * move, y: point.y + (file.y - point.y) * move } : file);
    }
    context.clearRect(0, 0, viewport.width, viewport.height);
    if (room) room.walls.style.opacity = String(transitionEase((progress - .22) / .34));
    const lightGround = groundKey(palette) === "light";
    /** Every folder's skin looks the same on the way, open or closed: like glass in the room, like a line on the plan. */
    const paintSkin = (weight: number, rim = .8, lit = false): void => {
      context.fillStyle = lit ? palette.history.changed : lightGround ? palette.ground.shade : palette.scene.skin;
      context.globalAlpha = weight * (.1 - .08 * flatten);
      context.fill("evenodd");
      context.strokeStyle = lit ? palette.history.changed : mix(palette.scene.skin, palette.line.membrane, flatten);
      context.lineWidth = 4;
      context.globalAlpha = weight * .16 * (1 - flatten);
      context.stroke();
      context.lineWidth = 1.7 - .7 * flatten;
      context.globalAlpha = rim * weight;
      context.stroke();
      context.lineWidth = 1;
    };
    if (shapes.length && progress > 0 && progress < 1) {
      const moving = new Map<string, MovingThing>();
      for (const { members } of shapes) for (const { id } of members) {
        if (moving.has(id)) continue;
        const card = localForFile.get(id), skin = skins.get(id), { x, y } = positions.get(id)!, whole = 1 - fold;
        // The corners draw in to where the ball stands.
        const box = card ? { left: card.file.x - card.offsetX * whole, top: card.file.y - card.offsetY * whole, right: card.file.x + (card.width * card.scale - card.offsetX) * whole, bottom: card.file.y + (card.height * card.scale - card.offsetY) * whole }
          : skin && { left: skin.middle.x - skin.across * whole, top: skin.middle.y - skin.down * whole, right: skin.middle.x + skin.across * whole, bottom: skin.middle.y + skin.down * whole };
        moving.set(id, { x, y, corners: fold === 1 || !box ? [] : [{ x: box.left, y: box.top }, { x: box.right, y: box.top }, { x: box.right, y: box.bottom }, { x: box.left, y: box.bottom }].map(plane.project) });
      }
      context.save();
      context.translate(-viewport.left, -viewport.top);
      context.lineJoin = "round";
      movingContours(shapes, moving, targets, viewport, t, fold, move, (loops, weight) => {
        if (!loops.length || weight <= 0) return;
        context.beginPath();
        for (const loop of loops) {
          let a = loop[loop.length - 1];
          context.moveTo((a.x + loop[0].x) / 2, (a.y + loop[0].y) / 2);
          for (let i = 0; i < loop.length; i++) {
            a = loop[i];
            const b = loop[(i + 1) % loop.length];
            context.quadraticCurveTo(a.x, a.y, (a.x + b.x) / 2, (a.y + b.y) / 2);
          }
          context.closePath();
        }
        paintSkin(weight);
      });
      context.restore();
    }
    layer.dataset.wireFold = String(fold);
    for (const [key, group] of pairs) {
      if (fold === 0 || fold === 1) break;
      const path = pathPairs.has(key);
      for (const wire of group) {
        const provider = local.get(wire.provider)?.file;
        const consumer = local.get(wire.consumer)?.file;
        if (!provider || !consumer) continue;
        const points = gatherWire(wire.points, provider, consumer, fold).map(plane.project);
        const a = points[0], b = points[points.length - 1];
        const gathered = graphPairs.has(key) ? (path ? 1 : .32) / group.length : 0;
        context.globalAlpha = wire.opacity * (1 - fold) + gathered * fold;
        context.lineWidth = wire.width * (1 - fold) + (path ? 2 : 1) * fold;
        const gradient = context.createLinearGradient(a.x - viewport.left, a.y - viewport.top, b.x - viewport.left, b.y - viewport.top);
        const offers = wire.back ? palette.signal.cue : palette.role.offers, uses = wire.back ? palette.signal.cue : palette.role.uses;
        gradient.addColorStop(0, path ? mix(offers, palette.scene.wire, fold) : offers);
        gradient.addColorStop(1, path ? mix(uses, palette.scene.wire, fold) : uses);
        context.strokeStyle = gradient;
        context.beginPath();
        points.forEach((point, i) => {
          if (i === 0) context.moveTo(point.x - viewport.left, point.y - viewport.top);
          else context.lineTo(point.x - viewport.left, point.y - viewport.top);
        });
        context.stroke();
      }
    }
    context.lineWidth = 1;
    for (const link of graph.links) {
      const a = positions.get(link.source), b = positions.get(link.target);
      if (!a || !b) continue;
      const localA = localForFile.get(a.id), localB = localForFile.get(b.id);
      const pair = localA && localB ? pairKey(localA.file.id, localB.file.id) : "";
      const inside = pairs.has(pair);
      if (fold < 1 && inside) continue;
      const path = pathPairs.has(pair);
      context.lineWidth = path ? 2 : 1;
      context.globalAlpha = path ? 1 : inside ? .32 : background * .16;
      context.strokeStyle = path ? palette.scene.wire : inside ? palette.role.offers : palette.scene.unmatchedWire;
      context.beginPath(); context.moveTo(a.x - viewport.left, a.y - viewport.top); context.lineTo(b.x - viewport.left, b.y - viewport.top); context.stroke();
    }
    context.lineWidth = 1;
    for (const file of positions.values()) {
      if (file.body) continue;
      context.globalAlpha = (localForFile.has(file.id) ? fold : background) * (1 + ((file.alpha ?? 1) - 1) * move);
      context.fillStyle = file.color;
      const radius = Math.max(.5, Math.min(MAX_TRANSITION_SPHERE_RADIUS, file.radius)), x = file.x - viewport.left, y = file.y - viewport.top;
      const door = room?.doors.get(file.id);
      const isLitDoor = Boolean(room && light && door && door > .35);
      if (isLitDoor && light) {
        const gradient = context.createLinearGradient(x, y - radius, x, y + radius);
        if (lightGround) {
          // Match Paper 3D doorway lighting: keep the ink body unmistakable with a restrained apical sheen + crown arc.
          gradient.addColorStop(0, mix(palette.scene.ground, light.wash, .42));
          gradient.addColorStop(.30, file.color);
        } else {
          gradient.addColorStop(0, mix(light.beam, light.wash, .4));
          gradient.addColorStop(.8, file.color);
        }
        context.fillStyle = gradient;
      }
      context.beginPath(); context.arc(x, y, radius, 0, 2 * Math.PI); context.fill();
      if (isLitDoor && light && lightGround && radius >= 4) {
        context.save();
        context.strokeStyle = mix(light.beam, light.wash, .52);
        context.lineWidth = Math.max(1.2, Math.min(2.4, radius * 0.14));
        context.beginPath();
        context.arc(x, y, Math.max(0.5, radius - context.lineWidth * 0.5), -Math.PI * 0.85, -Math.PI * 0.15);
        context.stroke();
        context.restore();
      }
      // The token wears its sphere's backing marks as the sphere does (the trial of 2026-11-27): the documentation's rim on
      // its edge, its rings outside it, held in pixels at the weight and strength its size gives them.
      const strength = file.backing ? backingStrength(radius) : 0;
      if (!strength) continue;
      const line = backingLine(radius), gap = backingGap(line), { hasTests, hasDocs } = palette;
      context.globalAlpha *= strength;
      context.lineWidth = line;
      if (file.backing!.rim) { context.strokeStyle = hasDocs.mark; context.beginPath(); context.arc(x, y, radius - line / 2, 0, 2 * Math.PI); context.stroke(); }
      file.backing!.rings.forEach((kind, index) => {
        context.strokeStyle = kind === "tests" ? rgba(hasTests.mark, .8) : hasDocs.mark;
        context.beginPath(); context.arc(x, y, radius + gap + line / 2 + index * (gap + line), 0, 2 * Math.PI); context.stroke();
      });
      context.lineWidth = 1;
    }
    // Match the native global passes: file marks, inner/fallback balloons, then outer skins.
    for (const primitive of bodyPrimitives) {
      const file = positions.get(primitive.id)!, body = file.body!;
      const presence = localForFile.has(file.id) ? fold : background;
      const skin = primitive.unit ? undefined : skins.get(primitive.id);
      if (skin) {
        const { x, y } = projected.get(primitive.id)!;
        context.beginPath();
        for (const [from, to] of skin.rim) { const at = plane.project(from); context.lineTo(at.x + (x + to.x - at.x) * move - viewport.left, at.y + (y + to.y - at.y) * move - viewport.top); }
        context.closePath();
        paintSkin(1 - directoryOpacity(progress, skin.folder.depth, levels), .8 + (body.alpha * .4 - .8) * move ** 3, body.lit);
        continue;
      }
      context.save(); context.translate(file.x - viewport.left, file.y - viewport.top);
      if (primitive.unit?.kind === "file") {
        context.globalAlpha = presence * primitive.unit.alpha;
        context.fillStyle = primitive.unit.color; context.fill(primitive.path);
      } else {
        const alpha = primitive.unit?.alpha ?? body.alpha;
        const veiled = primitive.unit?.veiled ?? false;
        const inner = !!primitive.unit || body.kind === "balloon";
        // A bubble or skin the step of the history lights folds white, as it was drawn (2026-11-11).
        const lit = primitive.unit ? !!primitive.unit.lit : !!body.lit;
        context.fillStyle = context.strokeStyle = lit ? palette.history.changed : palette.scene.skin;
        context.globalAlpha = presence * alpha * (veiled ? 0.42 : inner ? 0.015 : 0.05);
        context.fill(primitive.path);
        context.globalAlpha = presence * alpha * (veiled ? 0.62 : inner ? 0.315 : 0.27);
        context.stroke(primitive.path);
      }
      context.restore();
    }
    if (room && progress > .88) {
      const { left, top, width, height } = room.frame;
      context.globalAlpha = transitionEase((progress - .88) / .12);
      context.drawImage(room.scene, left - viewport.left, top - viewport.top, width, height);
    }
    context.globalAlpha = 1;
    for (const [element, { file }] of fading) {
      element.style.opacity = String(1 - fold);
      if (room && light && (room.doors.get(file.id) ?? 0) > .35) element.style.boxShadow = `0 -6px 24px ${rgba(light.beam, .52 * plane.incidence(room.key) * transitionEase(progress / .3))}`;
    }
    const labelPlacements: Array<{ ghost: (typeof ghosts)[number]; counterpart: SceneFile | undefined; x: number; baseY: number; lift: number; presence: number; fade: number }> = [];
    const collisionBoxes: TravellingLabelBox[] = [];
    const collisionMap: number[] = [];
    for (const ghost of ghosts) {
      const { card, held, landmark } = ghost;
      const counterpart = positions.get(correspondences.get(card.file.id) ?? "");
      const destination = counterpart ?? card.file;
      // A Structure folder travels to its cell hub or canonical sole file; an unmatched folder fades in/out;
      // showing only its name during the fold would leave unexplained floating text with no corresponding sphere.
      if (counterpart) card.element.style.scale = String(1 - fold);
      const x = destination.x - viewport.left;
      const lift = liftOf(destination);
      const slot = slots.get(destination.id);
      const baseY = destination.y - viewport.top + lift + (slot?.offset ?? 0);
      let presence = landmark ? transitionEase((progress - .14) / .08) : card.line ? 0 : tokenLabelPresence(fold);
      if (counterpart && landmark) {
        presence *= transitionEase(Math.min(x, viewport.width - x) / 16);
      } else if (slot) {
        const roomX = Math.min(x, viewport.width - x) - slot.width / 2;
        presence *= transitionEase(Math.min(roomX, baseY, viewport.height - baseY - slot.height) / 12);
      }
      const fade = held ? 0 : landmark ? transitionEase((progress - .67) / .12) : background;
      const finalOpacity = counterpart ? presence * (1 - fade) : 0;
      const entryIndex = labelPlacements.length;
      labelPlacements.push({ ghost, counterpart, x, baseY, lift, presence, fade });
      if (finalOpacity > 0.02) {
        collisionMap.push(entryIndex);
        collisionBoxes.push({
          x,
          y: baseY + (landmark && slot ? ((held ? fold : -fold) - 1) * (slot.height / 2 + lift) : 0),
          width: slot?.width ?? Math.max(36, Math.min(200, card.file.name.length * 6.0 + 12)),
          height: slot?.height ?? 17,
          fixed: landmark || Boolean(destination.body)
        });
      }
    }
    const nudgeByIndex = new Map<number, number>();
    if (slots.size) {
      for (const id of slots.keys()) {
        const { x, y, radius } = positions.get(id)!;
        collisionBoxes.push({ x: x - viewport.left, y: y - viewport.top - radius, width: radius * 2, height: radius * 2, fixed: true });
      }
      const clearances = travellingLabelClearance(collisionBoxes);
      collisionMap.forEach((index, i) => { labelPlacements[index].presence *= clearances[i]; });
    } else {
      const yOffsets = resolveTravellingLabelOffsets(collisionBoxes, 2, 26);
      collisionMap.forEach((index, i) => nudgeByIndex.set(index, yOffsets[i]));
    }
    for (let i = 0; i < labelPlacements.length; i++) {
      const { ghost: { label, title, held, landmark }, counterpart, x, baseY, lift, presence, fade } = labelPlacements[i];
      label.style.left = `${x}px`;
      label.style.top = `${baseY + (nudgeByIndex.get(i) ?? 0)}px`;
      // Hold a readable name over the shrinking title, then separate the two ends of the selected wire.
      if (counterpart && landmark) {
        const offset = (held ? fold : -fold) - 1;
        // On a phone, let each name enter with its centre. Keep the whole name in bounds without a layout read.
        const across = `clamp(${4 - x}px, -50%, ${viewport.width - x - 4}px - 100%)`;
        label.style.transform = `translate(${across}, calc(${50 * offset}% + ${lift * offset}px))`;
        if (title) title.style.opacity = String(1 - presence);
      }
      label.style.opacity = String(counterpart ? presence * (1 - fade) : 0);
    }
    layer.dataset.progress = String(elapsed);
    if (elapsed < 1) frameId = requestAnimationFrame(frame);
    else { release(); onFinish(); }
  };
  frame(start);
  return release;
}

/**
 * Hold the source picture while the destination renderer produces its first frame: the source surface itself stays
 * drawn, as it stands, over the destination until released (`perspective-held` in local.css). A held view is laid out
 * and drawn, so nothing need be copied; until 2026-11-07 the hold was a copy of the whole surface with every computed
 * property of every element, several seconds of the page's main thread on this repository's pictures, and on the way to
 * 2D a copy never seen, since the 2D map is ready at once and the cover went in the same task. A view put away is kept
 * and not drawn (`content-visibility` in shell.css), and the held one is put away when its hold lets go: until then it
 * is hidden from assistive technology, a transparent cover over the views' room takes the pointer, so that a click
 * meant for the held picture reaches neither it nor the destination drawing beneath it, and focus offered to it is
 * given back (`dom.ts`). It is not inert while held: making a drawn view inert has the browser work out the style of
 * every element in it again, 180 ms of each press of 3D on a map of 14,810 elements; made inert once it is not drawn,
 * it costs 3 ms (measured 2026-11-22; `settleViews`).
 *
 * The surface keeps the size and border it was drawn with while held, since leaving the 2D map takes away the room its
 * zoom controls kept below it, which would otherwise grow the held map into that room.
 */
export function holdPerspective(root: HTMLElement): () => void {
  let hold = holds.get(root);
  if (!hold) {
    // The cover spans the views' common room, so that the destination drawing beneath, which may reach past the held
    // source (the 3D picture into the 2D map's zoom controls' strip), takes no click either.
    const style = getComputedStyle(root), rect = (root.parentElement ?? root).getBoundingClientRect();
    // Put the 2D map's ground behind the held view, across the whole room (including the toolbar strip), so the arriving
    // scene cannot show through for a few frames before the turn starts.
    const ground = document.createElement("div");
    ground.className = "perspective-ground";
    ground.setAttribute("aria-hidden", "true");
    Object.assign(ground.style, { position: "absolute", inset: "0", pointerEvents: "none" });
    hold = { count: 0, height: root.style.height, borderBottom: root.style.borderBottom, ground, cover: document.createElement("div") };
    root.style.height = style.height;
    root.style.borderBottom = `${style.borderBottomWidth} ${style.borderBottomStyle} ${style.borderBottomColor}`;
    root.classList.add("perspective-held");
    ground.style.zIndex = style.zIndex;
    root.before(ground);
    hold.cover.className = "perspective-hold-cover";
    hold.cover.setAttribute("aria-hidden", "true");
    Object.assign(hold.cover.style, { left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px` });
    document.body.append(hold.cover);
    holds.set(root, hold);
  }
  hold.count++;
  const held = hold;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (--held.count > 0) return;
    holds.delete(root);
    held.cover.remove();
    held.ground.remove();
    // Gone at once, as the copy's cover went, rather than fading for the view's 0.4 s from here.
    const transition = root.style.transition;
    root.style.transition = "none";
    root.classList.remove("perspective-held");
    void getComputedStyle(root).opacity;
    root.style.transition = transition;
    root.style.height = held.height;
    root.style.borderBottom = held.borderBottom;
    // No longer drawn, the view is now made inert with the others put away.
    settleViews();
  };
}

/** The surfaces held: how many holds stand, the inline size and border each had before the first, and its cover. */
const holds = new WeakMap<HTMLElement, { count: number; height: string; borderBottom: string; ground: HTMLElement; cover: HTMLElement }>();
