/**
 * Design faults a screenshot would show: labels that collide, text cut off.
 *
 * The owner asked (2026-09-29) whether Playwright could catch "text overflows
 * or other immediate design fails". It can, for the ones geometry can name:
 * two pieces of visible text whose boxes intersect, and text wider than the
 * box that clips it. Specs collect the boxes of a view's text, in one state,
 * and expect no faults, and expect some boxes, since a view that has not
 * finished appearing has no faults either. What the audit cannot judge is
 * taste; it only says whether words landed on top of each other.
 */

import type { Page } from "@playwright/test";

export interface TextBox {
  text: string;
  tag: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** What the text belongs to, when the spec asked for an owner attribute and the text has one. */
  owner?: string;
}

/** A shape drawn on the page, its corners in screen pixels, and what it belongs to. */
export interface Outline {
  owner: string;
  points: Array<[number, number]>;
}

/** Text drawn across a shape: a piece's edge through a label, which a screenshot shows as struck-through words. */
export interface Strike {
  text: TextBox;
  outline: Outline;
  /** Whether the shape belongs to the same thing as the text. */
  own: boolean;
}

export interface Overlap {
  a: TextBox;
  b: TextBox;
  /** Overlapping area in square pixels, past the tolerance. */
  area: number;
}

/**
 * The checks by which {@link truncations} finds text cut off: the text runs past the content box of the element itself;
 * a clip on an element between it and the text hides some of it; a clip on the element or an ancestor does; or two of
 * its fragments on one line overlap. An ellipsis lying over the text it replaces is counted with the clip of the
 * element that draws it, not as one text over another.
 */
export type TruncationCheck = "own-width" | "inner-clip" | "ancestor-clip" | "sibling";

export interface Truncation {
  text: string;
  tag: string;
  /** The greatest horizontal or vertical overrun in pixels. */
  hidden: number;
  /** Which of the audit's checks found an overrun of more than a pixel. */
  by: TruncationCheck[];
  /** For a symbol row's name in the Local Map, its card's file and its symbol: the key {@link farLookNames} gives it. */
  row?: string;
}

/** One row's name as the Local Map draws it, judged by the one standard for a name in the far looks. */
export interface FarLookName {
  /** Its card's file and its symbol, the key a {@link Truncation} of the same button carries. */
  row: string;
  name: string;
  /** Whether the map stood in a far look, the connections look or beyond, when the name was read. */
  far: boolean;
  /** How far what is drawn of it runs past its own button across, in pixels. */
  past: number;
  /** The lines it is drawn on. */
  lines: number;
  /** Whole; shortened as the standard allows; or a fault, with the reason. */
  verdict: "whole" | "shortened" | "fault";
  fault?: string;
}

/**
 * The one standard for a symbol row's name in the far looks (the root's ruling of 2026-11-22, from the design system's
 * fifth principle: where room runs out a name "is cut with an ellipsis or leaves the picture; it is never drawn
 * smaller"). In the connections look and beyond, a name is right when what is drawn of it stands inside its own button
 * and it is whole, or cut by its own ellipsis with its button's title saying the whole name. Its own ellipsis is the
 * stylesheet's on one line, the clamp's on its last line, or the one the card reading writes into a name cut at a seam.
 * Everything else is a fault: a name past its button, one clipped with no ellipsis, one shortened under no title or a
 * wrong one. At reading size nothing is shortened, and any cut is a fault.
 *
 * The names' case of `zoom-looks.spec.ts` asserts no fault; the still picture counts the shortened names apart from the
 * cut-offs it keeps at none (`still-picture.ts`, `scoreText`). One copy, so the two cannot come to disagree.
 */
export async function farLookNames(page: Page): Promise<FarLookName[]> {
  return page.evaluate(() => {
    const lod = document.querySelector<HTMLElement>("#map-container")?.dataset.lod;
    const far = lod === "far" || lod === "overview";
    const found: FarLookName[] = [];
    for (const row of document.querySelectorAll<HTMLElement>("#map-container .local-slot-card .symbol-row")) {
      const label = row.querySelector<HTMLElement>(".symbol-label"), text = row.querySelector<HTMLElement>(".symbol-label-text");
      if (!label || !text || !text.checkVisibility({ visibilityProperty: true }) || !label.offsetWidth) continue;
      const style = getComputedStyle(text), own = text.getBoundingClientRect(), box = label.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(text);
      // What is drawn of it: its line fragments inside its own box where that box clips, all of them where it does not.
      const clipsAcross = style.overflowX !== "visible", clipsDown = style.overflowY !== "visible";
      const drawn = [...range.getClientRects()].filter(rect => rect.width > 0 && rect.height > 0
        && (!clipsAcross || rect.left < own.right - 0.5) && (!clipsDown || rect.top < own.bottom - 0.5))
        .map(rect => ({ left: rect.left, right: clipsAcross ? Math.min(rect.right, own.right) : rect.right, top: rect.top }));
      if (!drawn.length) continue;
      const past = Math.round(Math.max(...drawn.map(rect => Math.max(rect.right - box.right, box.left - rect.left))) * 10) / 10;
      const cutAcross = text.scrollWidth > text.clientWidth + 1, cutDown = text.scrollHeight > text.clientHeight + 1;
      // Blink (Chrome 149+) computes `display: -webkit-box` with `-webkit-line-clamp` to `"flow-root"`; accept both.
      const clampedBox = style.webkitLineClamp !== "none" && (style.display === "-webkit-box" || style.display === "flow-root");
      const ellipsis = cutDown ? clampedBox && clipsDown
        : style.textOverflow === "ellipsis" && style.whiteSpace === "nowrap" && clipsAcross;
      const whole = (text.textContent ?? "").trim(), title = label.getAttribute("title");
      const fault = past > 0.5 ? `runs ${past} px past its button`
        : !(cutAcross || cutDown) ? null
        : !far ? "is cut at reading size"
        : !ellipsis ? "is clipped with no ellipsis"
        : title !== whole ? `is shortened and its button's title is ${title === null ? "absent" : `"${title}"`}`
        : null;
      found.push({
        row: `${row.closest<HTMLElement>(".node-card")?.dataset.id ?? ""}:${row.dataset.symbol ?? ""}`, name: whole, far, past,
        lines: new Set(drawn.map(rect => Math.round(rect.top))).size,
        verdict: fault ? "fault" : cutAcross || cutDown ? "shortened" : "whole", ...(fault ? { fault } : {})
      });
    }
    return found;
  });
}

/**
 * The screen boxes of every visible text-bearing element the selectors name,
 * one per line box, so that an inline element that wraps is measured line by
 * line rather than by the bounding box that spans its lines.
 * Hidden elements and those faded below a fifth by their ancestors are left
 * out, since the fade is the design's way of putting them out of the way; the
 * fade of a whole view as it appears is not counted, so a spec must wait for
 * the view before it audits. What a scrolling ancestor has scrolled out of its
 * own box is not drawn either: a box is cut to the part every such ancestor
 * shows, and left out when nothing of it shows (2026-12-16, when the Tuning
 * sheet's levers below its fold were taken to stand on the strip under the
 * sheet). A frame that clips without scrolling, as the map's does, cuts
 * nothing here: what the map holds beyond its frame is still audited. Given an
 * owner attribute, each box says what it belongs to: the attribute's value on
 * the text or its nearest ancestor that carries it.
 */
export async function textBoxes(page: Page, selectors: string[], ownerAttribute?: string): Promise<TextBox[]> {
  return page.evaluate(({ list, ownerAttribute }) => {
    const boxes: TextBox[] = [];
    const seen = new Set<Element>();
    // Each element's own box when it scrolls its content, and nothing when it does not; asked once an element.
    const scrollers = new Map<Element, DOMRect | null>();
    const scrollerBox = (element: Element): DOMRect | null => {
      let box = scrollers.get(element);
      if (box === undefined) {
        const style = getComputedStyle(element);
        box = /auto|scroll/u.test(`${style.overflowX} ${style.overflowY}`) ? element.getBoundingClientRect() : null;
        scrollers.set(element, box);
      }
      return box;
    };
    for (const selector of list) {
      for (const node of document.querySelectorAll(selector)) {
        if (seen.has(node)) {
          continue;
        }
        seen.add(node);
        const text = (node.textContent ?? "").replace(/\s+/gu, " ").trim();
        if (!text) {
          continue;
        }
        let opacity = 1;
        let hidden = false;
        // A closed <details> keeps its content laid out but unrendered (Chromium reports its boxes at their places), so
        // anything under one that is not its own summary is hidden, as display: none is (2026-10-08).
        let child: Element | null = null;
        for (let element: Element | null = node; element && element !== document.body; child = element, element = element.parentElement) {
          if (element.classList.contains("view-container")) {
            break;
          }
          if (element instanceof HTMLDetailsElement && !element.open && child !== null && !(child instanceof HTMLElement && child.tagName === "SUMMARY")) {
            hidden = true;
            break;
          }
          const style = getComputedStyle(element);
          if (style.display === "none" || style.visibility === "hidden") {
            hidden = true;
            break;
          }
          opacity *= Number(style.opacity || "1");
        }
        if (hidden || opacity < 0.2) {
          continue;
        }
        // An element's text occupies its line boxes: one for a block, one per line for an inline element that wraps, whose
        // bounding box would span every line and collide with whatever shares its last line (a membrane's name and the
        // count beside it, 2026-10-08).
        const className = node.getAttribute("class")?.split(" ")[0];
        const owner = ownerAttribute ? node.closest(`[${ownerAttribute}]`)?.getAttribute(ownerAttribute) ?? undefined : undefined;
        const frames: DOMRect[] = [];
        for (let element = node.parentElement; element && element !== document.body; element = element.parentElement) {
          const box = scrollerBox(element);
          if (box) {
            frames.push(box);
          }
        }
        for (const line of node.getClientRects()) {
          const rect = {
            left: Math.max(line.left, ...frames.map(frame => frame.left)), top: Math.max(line.top, ...frames.map(frame => frame.top)),
            right: Math.min(line.right, ...frames.map(frame => frame.right)), bottom: Math.min(line.bottom, ...frames.map(frame => frame.bottom))
          };
          const shown = { left: rect.left, top: rect.top, width: rect.right - rect.left, height: rect.bottom - rect.top };
          if (shown.width < 1 || shown.height < 1) {
            continue;
          }
          boxes.push({ text: text.slice(0, 60), tag: `${node.tagName.toLowerCase()}${className ? `.${className}` : ""}`, x: shown.left, y: shown.top, w: shown.width, h: shown.height, ...(owner === undefined ? {} : { owner }) });
        }
      }
    }
    return boxes;
  }, { list: selectors, ownerAttribute });
}

/**
 * The visible SVG polygons a selector names, each with its corners in screen pixels and the value of the owner
 * attribute on it or its nearest ancestor that carries it. Polygons faded below a fifth are left out, as text is.
 */
export async function outlines(page: Page, selector: string, ownerAttribute: string): Promise<Outline[]> {
  return page.evaluate(({ selector, ownerAttribute }) => {
    const result: Outline[] = [];
    for (const node of document.querySelectorAll<SVGPolygonElement>(selector)) {
      let opacity = 1;
      let hidden = false;
      for (let element: Element | null = node; element && element !== document.body; element = element.parentElement) {
        if (element.classList.contains("view-container")) {
          break;
        }
        const style = getComputedStyle(element);
        if (style.display === "none" || style.visibility === "hidden") {
          hidden = true;
          break;
        }
        opacity *= Number(style.opacity || "1");
      }
      const matrix = node.getScreenCTM();
      if (hidden || opacity < 0.2 || !matrix || !node.points) {
        continue;
      }
      const points: Array<[number, number]> = [];
      for (let i = 0; i < node.points.numberOfItems; i += 1) {
        const point = new DOMPoint(node.points.getItem(i).x, node.points.getItem(i).y).matrixTransform(matrix);
        points.push([point.x, point.y]);
      }
      if (points.length >= 3) {
        result.push({ owner: node.closest(`[${ownerAttribute}]`)?.getAttribute(ownerAttribute) ?? "", points });
      }
    }
    return result;
  }, { selector, ownerAttribute });
}

/**
 * Every text box that a shape crosses, holds or lies under, past the tolerance: the box is shrunk by it on each side,
 * then meets the polygon when one of the polygon's edges passes through it or it lies inside the polygon. One strike
 * for each text and each owner, however many of the owner's polygons meet it; a text's own shape is marked as such.
 */
export function textOverShapes(boxes: TextBox[], shapes: Outline[], tolerance = 1): Strike[] {
  const result: Strike[] = [];
  for (const text of boxes) {
    const left = text.x + tolerance;
    const top = text.y + tolerance;
    const right = text.x + text.w - tolerance;
    const bottom = text.y + text.h - tolerance;
    if (right <= left || bottom <= top) {
      continue;
    }
    const struck = new Set<string>();
    for (const outline of shapes) {
      if (struck.has(outline.owner) || !meets({ left, top, right, bottom }, outline.points)) {
        continue;
      }
      struck.add(outline.owner);
      result.push({ text, outline, own: text.owner !== undefined && text.owner === outline.owner });
    }
  }
  return result;
}

/** Whether a polygon and an axis-aligned box share any point: an edge clipped by the box, or the box inside the polygon. */
function meets(box: { left: number; top: number; right: number; bottom: number }, polygon: Array<[number, number]>): boolean {
  for (let i = 0; i < polygon.length; i += 1) {
    if (segmentMeetsBox(polygon[i], polygon[(i + 1) % polygon.length], box)) {
      return true;
    }
  }
  // No edge reaches the box, so the box is either wholly inside the polygon or wholly outside it: test one corner.
  let inside = false;
  const [x, y] = [box.left, box.top];
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

/** Whether a segment passes through a box (Liang and Barsky's clipping, keeping only the yes or no). */
function segmentMeetsBox(a: [number, number], b: [number, number], box: { left: number; top: number; right: number; bottom: number }): boolean {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  let t0 = 0;
  let t1 = 1;
  for (const [p, q] of [[-dx, a[0] - box.left], [dx, box.right - a[0]], [-dy, a[1] - box.top], [dy, box.bottom - a[1]]]) {
    if (p === 0) {
      if (q < 0) {
        return false;
      }
    } else {
      const t = q / p;
      if (p < 0) {
        t0 = Math.max(t0, t);
      } else {
        t1 = Math.min(t1, t);
      }
      if (t0 > t1) {
        return false;
      }
    }
  }
  return true;
}

/** Every pair of boxes that intersect by more than the tolerance on both axes. */
export function overlapsAmong(boxes: TextBox[], tolerance = 1): Overlap[] {
  const result: Overlap[] = [];
  for (let i = 0; i < boxes.length; i += 1) {
    for (let j = i + 1; j < boxes.length; j += 1) {
      const a = boxes[i];
      const b = boxes[j];
      const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) - tolerance;
      const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) - tolerance;
      if (w > 0 && h > 0) {
        result.push({ a, b, area: Math.round(w * h) });
      }
    }
  }
  return result.sort((p, q) => q.area - p.area);
}

/**
 * Visible elements the selectors name whose text overruns its own content box, a non-scrollable clipping ancestor, a
 * non-scrollable clip on an element between it and the text, or a sibling's text on the same line. Text is measured in line fragments rather than by its containing element:
 * a wrapped line is valid, while one hidden below a fixed-height box is not. Scrollports and the view boundary are
 * navigation frames, so panning or scrolling content out of them does not turn that content into a design fault.
 */
export async function truncations(page: Page, selectors: string[]): Promise<Truncation[]> {
  return page.evaluate((list) => {
    const result: Truncation[] = [];
    const seen = new Set<HTMLElement>();
    type OverflowMode = "cut" | "scroll" | "none";
    const overflowMode = (value: string): OverflowMode =>
      value === "hidden" || value === "clip" ? "cut" : value === "auto" || value === "scroll" ? "scroll" : "none";
    const contentBox = (element: HTMLElement): { left: number; right: number; top: number; bottom: number } => {
      const rect = element.getBoundingClientRect();
      const xScale = element.offsetWidth ? rect.width / element.offsetWidth : 1;
      const yScale = element.offsetHeight ? rect.height / element.offsetHeight : 1;
      const style = getComputedStyle(element);
      const left = rect.left + (parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft)) * xScale;
      const right = rect.right - (parseFloat(style.borderRightWidth) + parseFloat(style.paddingRight)) * xScale;
      const top = rect.top + (parseFloat(style.borderTopWidth) + parseFloat(style.paddingTop)) * yScale;
      const bottom = rect.bottom - (parseFloat(style.borderBottomWidth) + parseFloat(style.paddingBottom)) * yScale;
      return { left, right, top, bottom };
    };
    const paddingBox = (element: HTMLElement): { left: number; right: number; top: number; bottom: number } => {
      const rect = element.getBoundingClientRect();
      const xScale = element.offsetWidth ? rect.width / element.offsetWidth : 1;
      const yScale = element.offsetHeight ? rect.height / element.offsetHeight : 1;
      const left = rect.left + element.clientLeft * xScale;
      const top = rect.top + element.clientTop * yScale;
      return { left, right: left + element.clientWidth * xScale, top, bottom: top + element.clientHeight * yScale };
    };
    type Clip = ReturnType<typeof paddingBox> & { x: OverflowMode; y: OverflowMode };
    for (const selector of list) {
      for (const node of document.querySelectorAll<HTMLElement>(selector)) {
        if (seen.has(node)) continue;
        seen.add(node);
        const text = (node.textContent ?? "").trim();
        if (!text || node.offsetWidth === 0) {
          continue;
        }
        const ancestorClips: Clip[] = [];
        let hidden = false, opacity = 1;
        let child: Element | null = null;
        for (let element: Element | null = node; element && element !== document.body; child = element, element = element.parentElement) {
          // A view is the frame through which one pans a larger picture. Its off-frame content is not truncated text.
          if (element.classList.contains("view-container")) break;
          if (element instanceof HTMLDetailsElement && !element.open && child !== null && child.tagName !== "SUMMARY") {
            hidden = true;
            break;
          }
          const style = getComputedStyle(element);
          if (style.display === "none" || style.visibility === "hidden") { hidden = true; break; }
          opacity *= Number(style.opacity || "1");
          if (!(element instanceof HTMLElement)) continue;
          const x = overflowMode(style.overflowX), y = overflowMode(style.overflowY);
          if (x !== "none" || y !== "none") ancestorClips.push({ ...paddingBox(element), x, y });
        }
        if (hidden || opacity < 0.2) continue;
        const own = contentBox(node);
        const ownOverflowX = getComputedStyle(node).overflowX;
        const ownScrollsX = ownOverflowX === "auto" || ownOverflowX === "scroll";
        // Each text fragment with the clips that stand between it and the screen, from the text outward: those of the
        // elements between the audited element and the text, then the audited element's own and its ancestors'. A
        // name clipped by its own inner span (`overflow: hidden` on the text's wrapper inside a label) is cut as surely
        // as one clipped by the label; until 2026-11-18 only the label and its ancestors were read, and the scenario
        // suite's break-and-see check found a name clipped to a sliver that the audit passed.
        const rects: Array<{ rect: DOMRect; clips: Clip[]; inner: number; ellipsis: Element | null }> = [];
        // An element that is drawing an ellipsis over text it hides: on its one line, or at its clamp's last line. The
        // browser gives the ellipsis a fragment of its own, lying over the fragment of the text it replaces.
        const drawsEllipsis = (element: Element, style: CSSStyleDeclaration): boolean =>
          (style.textOverflow === "ellipsis" && style.whiteSpace === "nowrap" && overflowMode(style.overflowX) === "cut" && element.scrollWidth > element.clientWidth + 1)
          || (style.webkitLineClamp !== "none" && (style.display === "-webkit-box" || style.display === "flow-root") && overflowMode(style.overflowY) === "cut" && element.scrollHeight > element.clientHeight + 1);
        const nodeDrawsEllipsis = drawsEllipsis(node, getComputedStyle(node));
        const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
        for (let textNode = walker.nextNode(); textNode; textNode = walker.nextNode()) {
          if (!(textNode.textContent ?? "").trim()) continue;
          let textHidden = false, textOpacity = opacity;
          let child: Element | null = null;
          let ellipsis: Element | null = null;
          const innerClips: Clip[] = [];
          for (let parent: Element | null = textNode.parentElement; parent; child = parent, parent = parent.parentElement) {
            // A selected container can hold a closed details body. Chromium still gives that body's text a range box.
            if (parent instanceof HTMLDetailsElement && !parent.open && child?.tagName !== "SUMMARY") {
              textHidden = true;
              break;
            }
            if (parent === node) break;
            const style = getComputedStyle(parent);
            if (style.display === "none" || style.visibility === "hidden" || style.position === "absolute") {
              textHidden = true;
              break;
            }
            textOpacity *= Number(style.opacity || "1");
            if (textOpacity < 0.2) { textHidden = true; break; }
            if (parent instanceof HTMLElement) {
              const x = overflowMode(style.overflowX), y = overflowMode(style.overflowY);
              if (x !== "none" || y !== "none") innerClips.push({ ...paddingBox(parent), x, y });
              if (!ellipsis && drawsEllipsis(parent, style)) ellipsis = parent;
            }
          }
          if (textHidden) continue;
          if (!ellipsis && nodeDrawsEllipsis) ellipsis = node;
          const range = document.createRange();
          range.selectNodeContents(textNode);
          for (const rect of range.getClientRects()) if (rect.width > 0 && rect.height > 0) rects.push({ rect, clips: [...innerClips, ...ancestorClips], inner: innerClips.length, ellipsis });
        }
        if (!rects.length) continue;
        // Read the clips from the text outward. A scrollport exposes only the portion of a fragment inside its
        // padding box on the scrolling axis: outer fixed clips judge that exposed portion, not off-scroll content.
        // An inner non-scrollable clip still reports the lost text, including a fragment hidden altogether.
        // Each check keeps its own greatest overrun, so that a reader of the result can tell which of them found a cut.
        const found: Record<TruncationCheck, number> = { "own-width": 0, "inner-clip": 0, "ancestor-clip": 0, sibling: 0 };
        for (const { rect, clips, inner } of rects) {
          // Retain the existing own-width check, including text in padding, except where the element itself provides
          // horizontal scrolling to reach its contents.
          if (!ownScrollsX) found["own-width"] = Math.max(found["own-width"], rect.right - own.right, own.left - rect.left);
          const visible = { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom };
          for (const [index, clip] of clips.entries()) {
            const check: TruncationCheck = index < inner ? "inner-clip" : "ancestor-clip";
            if (clip.x === "cut") found[check] = Math.max(found[check], visible.right - clip.right, clip.left - visible.left);
            if (clip.y === "cut") found[check] = Math.max(found[check], visible.bottom - clip.bottom, clip.top - visible.top);
            if (clip.x !== "none") {
              visible.left = Math.max(visible.left, clip.left);
              visible.right = Math.min(visible.right, clip.right);
            }
            if (clip.y !== "none") {
              visible.top = Math.max(visible.top, clip.top);
              visible.bottom = Math.min(visible.bottom, clip.bottom);
            }
            if (visible.left >= visible.right || visible.top >= visible.bottom) break;
          }
        }
        for (let i = 0; i < rects.length; i += 1) {
          for (let j = i + 1; j < rects.length; j += 1) {
            const a = rects[i].rect;
            const b = rects[j].rect;
            if (Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 4) {
              // Two fragments inside one element that is drawing an ellipsis: the ellipsis over the text it replaces,
              // which is that element's clip found a second way. Any other pair is one text over another.
              const drawer = rects[i].ellipsis !== null && rects[i].ellipsis === rects[j].ellipsis ? rects[i].ellipsis : null;
              const check: TruncationCheck = drawer === null ? "sibling" : drawer === node ? "ancestor-clip" : "inner-clip";
              found[check] = Math.max(found[check], Math.min(a.right, b.right) - Math.max(a.left, b.left));
            }
          }
        }
        const overrun = Math.max(...Object.values(found));
        if (overrun > 1) {
          const className = node.getAttribute("class")?.split(" ")[0];
          const row = node.matches(".symbol-label") ? node.closest<HTMLElement>(".symbol-row") : null;
          result.push({ text: text.slice(0, 60), tag: `${node.tagName.toLowerCase()}${className ? `.${className}` : ""}`, hidden: Math.round(overrun),
            by: (Object.keys(found) as TruncationCheck[]).filter(check => found[check] > 1),
            ...(row ? { row: `${row.closest<HTMLElement>(".node-card")?.dataset.id ?? ""}:${row.dataset.symbol ?? ""}` } : {}) });
        }
      }
    }
    return result;
  }, selectors);
}

/** The faults in words, for an assertion's message. */
export function describeFaults(overlaps: Overlap[], cut: Truncation[] = [], strikes: Strike[] = []): string {
  const lines = [
    ...overlaps.map((overlap) => `"${overlap.a.text}" (${overlap.a.tag}) collides with "${overlap.b.text}" (${overlap.b.tag}) over ${overlap.area} px²`),
    ...cut.map((item) => `"${item.text}" (${item.tag}) is cut off by ${item.hidden} px`),
    ...strikes.map((strike) => `"${strike.text.text}" (${strike.text.tag}) is drawn across ${strike.own ? "its own" : `${strike.outline.owner}'s`} outline`)
  ];
  return lines.length ? lines.join("\n") : "no faults";
}

// ─── Product-truth visual & UX invariants (breakpoint-agnostic) ───────────

/** An axis-aligned box in screen pixels. */
export interface ScreenRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** One item checked against the safe viewport area (such as a pinned card with its outer backing ring). */
export interface SafeAreaItem {
  id: string;
  rect: ScreenRect;
  /** Optional expanded painted rect including external pseudo-element rings (`.test-backed::before`). */
  outerRect?: ScreenRect;
}

/** A safe-area violation: an element clipped past the map frame or hidden behind top/bottom chrome. */
export interface SafeAreaViolation {
  id: string;
  edge: "left" | "top" | "right" | "bottom";
  clippedPx: number;
  occludedBy: string;
  rect: ScreenRect;
}

/** Chrome edge names for describing what clipped an element. */
export interface SafeAreaEdges {
  left?: string;
  top?: string;
  right?: string;
  bottom?: string;
}

/**
 * Pure check of whether every item (including its optional outer backing ring) stands cleanly inside the safe viewport
 * rect between chrome bars (`#search-bar` above, `.perspective-controls` below, reader right).
 */
export function checkSafeAreaContainment(
  safeRect: ScreenRect,
  items: readonly SafeAreaItem[],
  tolerancePx = 1,
  edgeLabels: SafeAreaEdges = {}
): SafeAreaViolation[] {
  const violations: SafeAreaViolation[] = [];
  const labels = {
    left: edgeLabels.left ?? "left viewport edge",
    top: edgeLabels.top ?? "top chrome (#search-bar)",
    right: edgeLabels.right ?? "right viewport edge",
    bottom: edgeLabels.bottom ?? "bottom chrome (.perspective-controls)"
  };
  for (const item of items) {
    const box = item.outerRect ?? item.rect;
    const checks: Array<{ edge: SafeAreaViolation["edge"]; over: number; by: string }> = [
      { edge: "left", over: safeRect.left - box.left, by: labels.left },
      { edge: "top", over: safeRect.top - box.top, by: labels.top },
      { edge: "right", over: box.right - safeRect.right, by: labels.right },
      { edge: "bottom", over: box.bottom - safeRect.bottom, by: labels.bottom }
    ];
    for (const check of checks) {
      if (check.over > tolerancePx) {
        violations.push({
          id: item.id,
          edge: check.edge,
          clippedPx: Math.round(check.over * 10) / 10,
          occludedBy: check.by,
          rect: box
        });
      }
    }
  }
  return violations.sort((a, b) => b.clippedPx - a.clippedPx);
}

/**
 * Measures the live safe map rect inside `#view-map` (clearing visible `#search-bar`, `.perspective-controls`,
 * `.history-scrubber`, and `#detail-panel`) and checks every visible element matching `selector`. For `.test-backed`
 * cards, expands each card's bounding box by its external `::before` ring inset scaled by viewport transform `k`.
 */
export async function safeAreaViolations(
  page: Page,
  selector: string,
  tolerancePx = 1
): Promise<{ safeRect: ScreenRect; checked: number; violations: SafeAreaViolation[] }> {
  const snapshot = await page.evaluate((sel) => {
    const view = document.querySelector<HTMLElement>("#view-map") ?? document.querySelector<HTMLElement>("#main") ?? document.body;
    const viewRect = view.getBoundingClientRect();
    const left = viewRect.left;
    let top = viewRect.top;
    let right = viewRect.right;
    let bottom = viewRect.bottom;
    let topLabel = "top viewport edge";
    let bottomLabel = "bottom viewport edge";
    let rightLabel = "right viewport edge";

    const isShown = (el: Element | null): el is HTMLElement => {
      if (!(el instanceof HTMLElement)) return false;
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity || "1") < 0.1) return false;
      const r = el.getBoundingClientRect();
      return r.width > 1 && r.height > 1;
    };

    const search = document.querySelector("#search-bar");
    if (isShown(search)) {
      const r = search.getBoundingClientRect();
      if (r.bottom > top && r.top < viewRect.top + 200) {
        top = Math.max(top, r.bottom);
        topLabel = "#search-bar";
      }
    }
    const dock = document.querySelector(".perspective-controls");
    if (isShown(dock)) {
      const r = dock.getBoundingClientRect();
      if (r.top < bottom && r.bottom > viewRect.bottom - 200) {
        bottom = Math.min(bottom, r.top);
        bottomLabel = ".perspective-controls";
      }
    }
    const scrubber = document.querySelector(".history-scrubber");
    if (isShown(scrubber)) {
      const r = scrubber.getBoundingClientRect();
      if (r.top < bottom && r.bottom > viewRect.bottom - 260) {
        bottom = Math.min(bottom, r.top);
        bottomLabel = ".history-scrubber";
      }
    }
    const detail = document.querySelector("#detail-panel");
    if (isShown(detail) && detail.getAttribute("aria-hidden") !== "true") {
      const r = detail.getBoundingClientRect();
      if (r.left < right && r.right >= viewRect.right - 20) {
        right = Math.min(right, r.left);
        rightLabel = "#detail-panel";
      }
    }

    const viewport = document.querySelector<HTMLElement>("#map-viewport");
    const viewportScale = viewport ? Math.abs(new DOMMatrix(getComputedStyle(viewport).transform).a) || 1 : 1;

    const items: SafeAreaItem[] = [];
    for (const el of document.querySelectorAll<HTMLElement>(sel)) {
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity || "1") < 0.2) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      const rect: ScreenRect = { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
      let outerRect: ScreenRect = rect;
      if (el.classList.contains("test-backed") && cs.overflowX !== "hidden" && cs.overflowX !== "clip" && cs.overflowY !== "hidden" && cs.overflowY !== "clip") {
        const before = getComputedStyle(el, "::before");
        if (before.content && before.content !== "none") {
          const padLeft = Math.max(0, -(parseFloat(before.left) || 0)) * viewportScale;
          const padTop = Math.max(0, -(parseFloat(before.top) || 0)) * viewportScale;
          const padRight = Math.max(0, -(parseFloat(before.right) || 0)) * viewportScale;
          const padBottom = Math.max(0, -(parseFloat(before.bottom) || 0)) * viewportScale;
          outerRect = {
            left: rect.left - padLeft,
            top: rect.top - padTop,
            right: rect.right + padRight,
            bottom: rect.bottom + padBottom
          };
        }
      }
      const id = el.dataset.id ?? el.dataset.directory ?? el.id ?? (el.textContent ?? "").trim().slice(0, 40);
      items.push({ id, rect, outerRect });
    }
    return {
      safeRect: { left, top, right, bottom },
      edgeLabels: { left: "left viewport edge", top: topLabel, right: rightLabel, bottom: bottomLabel },
      items
    };
  }, selector);

  return {
    safeRect: snapshot.safeRect,
    checked: snapshot.items.length,
    violations: checkSafeAreaContainment(snapshot.safeRect, snapshot.items, tolerancePx, snapshot.edgeLabels)
  };
}

/** Visual style summary of a card for judging whether pinned cards stand apart from unpinned neighbors on screen. */
export interface CardVisualProfile {
  id: string;
  pinned: boolean;
  testBacked: boolean;
  docBacked: boolean;
  /** Viewport CSS transform scale `k` at which this card is drawn. */
  scale: number;
  /** Effective screen-space stroke width (px) of border/outline/spread-shadow rings whose colour is distinct from baseline unpinned cards. */
  distinctRingScreenPx: number;
  /** Card border colour string. */
  borderColor: string;
  /** Card background fill colour string (`rgb(...)` / `rgba(...)`). */
  backgroundColor: string;
  /** Dedicated visible pin badge/pill/overlay marker on screen (`>= 8×8` screen px, opaque, exclusive to pinned cards). */
  hasVisiblePinMarker: boolean;
}

/** Verdict for one pinned card's visual salience against unpinned neighbors. */
export interface PinSalienceResult {
  id: string;
  salient: boolean;
  distinctRingScreenPx: number;
  surfaceDelta: number;
  hasVisiblePinMarker: boolean;
  reason?: string;
}

/** Parse `rgb(r, g, b)` or `rgba(r, g, b, a)` into `[r, g, b, a]`, or null if unparseable. */
export function parseCssRgba(color: string): [number, number, number, number] | null {
  const match = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,/\s]+([\d.]+%?))?\s*\)/iu.exec(color);
  if (!match) return null;
  const r = Number(match[1]), g = Number(match[2]), b = Number(match[3]);
  const rawAlpha = match[4];
  const a = rawAlpha === undefined ? 1 : rawAlpha.endsWith("%") ? parseFloat(rawAlpha) / 100 : Number(rawAlpha);
  return [r, g, b, Math.max(0, Math.min(1, a))];
}

/** Euclidean RGB colour distance (0..441.67) between two CSS colours; 0 when either cannot be parsed. */
export function colorDistance(first: string, second: string): number {
  const a = parseCssRgba(first);
  const b = parseCssRgba(second);
  if (!a || !b) return 0;
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

/**
 * Extracts the largest solid/translucent spread-ring thickness (in CSS px, weighted by colour alpha) from a computed
 * CSS `box-shadow` string (e.g. `rgb(...) 0px 0px 0px 2px` -> `2`). Blur shadows (spread <= 0 or blur > spread * 2)
 * do not read as crisp borders at small scales and are excluded.
 */
export function parseSpreadRingPx(boxShadow: string): Array<{ spreadPx: number; color: string; alpha: number }> {
  if (!boxShadow || boxShadow === "none") return [];
  const rings: Array<{ spreadPx: number; color: string; alpha: number }> = [];
  // Split top-level comma-separated shadows without breaking inside rgb(...)/rgba(...).
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < boxShadow.length; i++) {
    const ch = boxShadow[i];
    if (ch === "(") depth++;
    else if (ch === ")") depth = Math.max(0, depth - 1);
    else if (ch === "," && depth === 0) {
      parts.push(boxShadow.slice(start, i).trim());
      start = i + 1;
    }
  }
  parts.push(boxShadow.slice(start).trim());
  for (const part of parts) {
    if (/\binset\b/iu.test(part)) continue;
    const colorMatch = /rgba?\([^)]+\)/iu.exec(part);
    const color = colorMatch ? colorMatch[0] : "";
    const parsed = parseCssRgba(color);
    const alpha = parsed ? parsed[3] : 1;
    const withoutColor = part.replace(/rgba?\([^)]+\)/giu, "").trim();
    const lengths = (withoutColor.match(/-?[\d.]+px/giu) ?? []).map(v => parseFloat(v));
    // Standard computed order: offsetX offsetY blur spread
    if (lengths.length >= 4) {
      const [ox, oy, blur, spread] = lengths;
      if (Math.abs(ox) <= 1 && Math.abs(oy) <= 1 && spread > 0 && blur <= spread * 1.5) {
        rings.push({ spreadPx: spread * alpha, color, alpha });
      }
    }
  }
  return rings;
}

/**
 * Pure judge of 2D pin visual salience: every pinned card must be unmistakably distinguishable from unpinned neighbors
 * at the actual rendered scale — via a dedicated visible pin badge/pill/marker, OR a `>= 2.0 screen px` distinct
 * opaque border/outline/spread-ring, OR a clearly distinct card fill (`RGB distance >= 35`).
 */
export function evaluatePinSalience(
  pinned: readonly CardVisualProfile[],
  unpinned: readonly CardVisualProfile[],
  minDistinctRingScreenPx = 2.0,
  minSurfaceDelta = 35
): PinSalienceResult[] {
  const unpinnedBg = unpinned.map(card => card.backgroundColor);
  return pinned.map(card => {
    const matchingUnpinned = unpinned.filter(u => u.testBacked === card.testBacked && u.docBacked === card.docBacked);
    const baseline = matchingUnpinned.length ? matchingUnpinned : unpinned;
    const surfaceDelta = baseline.length
      ? Math.min(...baseline.map(u => colorDistance(card.backgroundColor, u.backgroundColor)))
      : (unpinnedBg.length ? Math.min(...unpinnedBg.map(bg => colorDistance(card.backgroundColor, bg))) : 0);
    const salient = card.hasVisiblePinMarker
      || card.distinctRingScreenPx >= minDistinctRingScreenPx
      || surfaceDelta >= minSurfaceDelta;
    const reason = salient
      ? undefined
      : `indistinguishable at scale ${card.scale.toFixed(2)}: distinct ring is ${card.distinctRingScreenPx.toFixed(2)} screen px (< ${minDistinctRingScreenPx} px), surface delta ${Math.round(surfaceDelta)} (< ${minSurfaceDelta}), and no visible pin badge/pill`;
    return {
      id: card.id,
      salient,
      distinctRingScreenPx: Math.round(card.distinctRingScreenPx * 100) / 100,
      surfaceDelta: Math.round(surfaceDelta),
      hasVisiblePinMarker: card.hasVisiblePinMarker,
      ...(reason ? { reason } : {})
    };
  });
}

/**
 * Audits whether every visible pinned 2D card (`.node-card.file-pinned`) stands visually apart from unpinned neighbors
 * at the current zoom scale, without hardcoding a single CSS technique.
 */
export async function pinSalienceAudit(
  page: Page,
  minDistinctRingScreenPx = 2.0
): Promise<{ checked: number; unpinnedCompared: number; results: PinSalienceResult[]; failures: PinSalienceResult[] }> {
  const raw = await page.evaluate(() => {
    const viewport = document.querySelector<HTMLElement>("#map-viewport");
    const scale = viewport ? Math.abs(new DOMMatrix(getComputedStyle(viewport).transform).a) || 1 : 1;
    const isVisiblyPainted = (el: Element | null): boolean => {
      if (!(el instanceof HTMLElement)) return false;
      for (let at: Element | null = el; at && at !== document.body; at = at.parentElement) {
        const cs = getComputedStyle(at);
        if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity || "1") < 0.25) return false;
      }
      const r = el.getBoundingClientRect();
      return r.width >= 8 && r.height >= 8;
    };

    const cards: Array<{
      id: string;
      pinned: boolean;
      testBacked: boolean;
      docBacked: boolean;
      scale: number;
      borderWidth: number;
      borderColor: string;
      outlineWidth: number;
      outlineColor: string;
      boxShadow: string;
      backgroundColor: string;
      hasVisiblePinMarker: boolean;
    }> = [];

    for (const card of document.querySelectorAll<HTMLElement>("#map-container .node-card")) {
      const cs = getComputedStyle(card);
      if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity || "1") < 0.2) continue;
      const rect = card.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) continue;
      const id = card.dataset.id ?? "";
      // Dedicated pin badge/pill inside card OR screen-space overlay pill carrying data-pinned="true" for this node.
      const innerMarker = card.querySelector(".local-pin-badge, .file-pin-pill, [data-pin-badge]");
      const overlayMarker = id
        ? document.querySelector(`[data-pin-pill][data-node-id="${CSS.escape(id)}"], [data-file-pill][data-pinned="true"][data-node-id="${CSS.escape(id)}"]`)
        : null;
      // A filled high-contrast pressed pin button (`>= 14×14` screen px with non-transparent background fill) also counts.
      const pinBtn = card.querySelector<HTMLElement>('.local-file-pin[aria-pressed="true"]');
      let pressedPinPill = false;
      if (pinBtn && isVisiblyPainted(pinBtn)) {
        const pr = pinBtn.getBoundingClientRect();
        const pbg = getComputedStyle(pinBtn).backgroundColor;
        const transparent = !pbg || pbg === "transparent" || /rgba\([^,]+,[^,]+,[^,]+,\s*0(?:\.0+)?\)/u.test(pbg);
        if (pr.width >= 14 && pr.height >= 14 && !transparent) pressedPinPill = true;
      }

      cards.push({
        id,
        pinned: card.classList.contains("file-pinned"),
        testBacked: card.classList.contains("test-backed"),
        docBacked: card.classList.contains("doc-backed"),
        scale,
        borderWidth: parseFloat(cs.borderTopWidth) || 0,
        borderColor: cs.borderTopColor,
        outlineWidth: cs.outlineStyle !== "none" ? (parseFloat(cs.outlineWidth) || 0) : 0,
        outlineColor: cs.outlineColor,
        boxShadow: cs.boxShadow,
        backgroundColor: cs.backgroundColor,
        hasVisiblePinMarker: isVisiblyPainted(innerMarker) || isVisiblyPainted(overlayMarker) || pressedPinPill
      });
    }
    return cards;
  });

  const unpinnedRaw = raw.filter(c => !c.pinned);
  const typicalUnpinnedBorder = unpinnedRaw[0]?.borderColor ?? "";
  const baselineSpreadByColor = (color: string): number => {
    let maxSame = 0;
    for (const u of unpinnedRaw) {
      for (const ring of parseSpreadRingPx(u.boxShadow)) {
        if (!color || colorDistance(ring.color, color) < 35) maxSame = Math.max(maxSame, ring.spreadPx);
      }
    }
    return maxSame;
  };
  const toProfile = (c: typeof raw[number]): CardVisualProfile => {
    const spreadRings = parseSpreadRingPx(c.boxShadow);
    const maxSpread = spreadRings.reduce((most, ring) => {
      const base = c.pinned ? baselineSpreadByColor(ring.color) : 0;
      return Math.max(most, Math.max(0, ring.spreadPx - base));
    }, 0);
    // Border only counts as a distinct pin cue if its colour visibly diverges from an unpinned card's border.
    const borderDistinct = typicalUnpinnedBorder && colorDistance(c.borderColor, typicalUnpinnedBorder) >= 35 ? c.borderWidth : 0;
    const outlineDistinct = c.outlineWidth > 0 && (!typicalUnpinnedBorder || colorDistance(c.outlineColor, typicalUnpinnedBorder) >= 35) ? c.outlineWidth : 0;
    // Notice: if a card is doc-backed, its `::after` sits on top of its border; spread rings & outlines remain outside.
    const rawDistinctCssPx = Math.max(maxSpread, outlineDistinct, c.docBacked ? 0 : borderDistinct);
    return {
      id: c.id,
      pinned: c.pinned,
      testBacked: c.testBacked,
      docBacked: c.docBacked,
      scale: c.scale,
      distinctRingScreenPx: rawDistinctCssPx * c.scale,
      borderColor: c.borderColor,
      backgroundColor: c.backgroundColor,
      hasVisiblePinMarker: c.hasVisiblePinMarker
    };
  };

  const pinnedProfiles = raw.filter(c => c.pinned).map(toProfile);
  const unpinnedProfiles = unpinnedRaw.map(toProfile);
  const results = evaluatePinSalience(pinnedProfiles, unpinnedProfiles, minDistinctRingScreenPx);
  return {
    checked: pinnedProfiles.length,
    unpinnedCompared: unpinnedProfiles.length,
    results,
    failures: results.filter(r => !r.salient)
  };
}

/** One card-prose hygiene defect (raw JSDoc tag or four-dot truncation). */
export interface ProseHygieneIssue {
  owner: string;
  kind: "raw-jsdoc-tag" | "four-dot-truncation";
  match: string;
  excerpt: string;
}

const RAW_JSDOC_TAG_RE = /\{@(?:link|linkcode|linkplain|see|inheritdoc|tutorial)\b[^}]*\}/gu;
const FOUR_DOT_TRUNCATION_RE = /\.{4,}|\.\s*…|\.{2,}…/gu;

/**
 * Pure detector for raw JSDoc tags (`{@link Foo}`, `{@see Bar}`) and four-dot truncation artifacts (`location....`,
 * `location.…`) leaking into visible rendered prose.
 */
export function findProseHygieneIssues(entries: readonly { owner: string; text: string }[]): ProseHygieneIssue[] {
  const issues: ProseHygieneIssue[] = [];
  for (const entry of entries) {
    for (const match of entry.text.matchAll(RAW_JSDOC_TAG_RE)) {
      issues.push({
        owner: entry.owner,
        kind: "raw-jsdoc-tag",
        match: match[0],
        excerpt: entry.text.slice(Math.max(0, (match.index ?? 0) - 24), (match.index ?? 0) + match[0].length + 24).trim()
      });
    }
    for (const match of entry.text.matchAll(FOUR_DOT_TRUNCATION_RE)) {
      issues.push({
        owner: entry.owner,
        kind: "four-dot-truncation",
        match: match[0],
        excerpt: entry.text.slice(Math.max(0, (match.index ?? 0) - 24), (match.index ?? 0) + match[0].length + 24).trim()
      });
    }
  }
  return issues;
}

/** Scans visible rendered prose inside 2D cards (or custom selectors) for raw JSDoc tags and `....` truncations (both literal and CSS line-clamp period + ellipsis). */
export async function proseHygieneViolations(
  page: Page,
  selectors: string[] = [
    "#map-container .thing-card .thing-about",
    "#map-container .node-card .local-file-kept",
    "#map-container .node-card .local-row-kept"
  ]
): Promise<ProseHygieneIssue[]> {
  const raw = await page.evaluate((list) => {
    const entries: Array<{ owner: string; text: string }> = [];
    const clampedPeriodIssues: ProseHygieneIssue[] = [];
    const seen = new Set<Element>();
    for (const sel of list) {
      for (const el of document.querySelectorAll<HTMLElement>(sel)) {
        if (seen.has(el)) continue;
        seen.add(el);
        let hidden = false;
        let opacity = 1;
        for (let at: Element | null = el; at && at !== document.body; at = at.parentElement) {
          if (at.classList.contains("view-container")) break;
          const cs = getComputedStyle(at);
          if (cs.display === "none" || cs.visibility === "hidden") { hidden = true; break; }
          opacity *= Number(cs.opacity || "1");
        }
        if (hidden || opacity < 0.2) continue;
        const text = (el.textContent ?? "").replace(/\s+/gu, " ").trim();
        if (!text) continue;
        const card = el.closest<HTMLElement>(".node-card");
        const sym = el.closest<HTMLElement>("[data-symbol]")?.dataset.symbol;
        const owner = card ? (sym ? `${card.dataset.id ?? "?"}:${sym}` : (card.dataset.id ?? "?")) : sel;
        entries.push({ owner, text });

        // Detect CSS `-webkit-line-clamp` / `text-overflow: ellipsis` drawing `…` directly after a trailing period (`....`).
        const cs = getComputedStyle(el);
        const clampedDown = cs.webkitLineClamp !== "none" && el.scrollHeight > el.clientHeight + 1;
        const clampedAcross = cs.textOverflow === "ellipsis" && cs.whiteSpace === "nowrap" && el.scrollWidth > el.clientWidth + 1;
        if (clampedDown || clampedAcross) {
          const box = el.getBoundingClientRect();
          let visibleText = "";
          const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
          for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            const str = node.textContent ?? "";
            for (let i = 0; i < str.length; i++) {
              const range = document.createRange();
              range.setStart(node, i);
              range.setEnd(node, i + 1);
              const r = range.getBoundingClientRect();
              if (r.width <= 0 || r.height <= 0) continue;
              if (clampedDown && r.top >= box.bottom - 2) continue;
              if (clampedAcross && r.left >= box.right - 2) continue;
              visibleText += str[i];
            }
          }
          const trimmed = visibleText.replace(/\s+/gu, " ").trim();
          // Also check the last few characters before a clamp boundary where Blink omits only the final word onto the ellipsis.
          if (trimmed.endsWith(".") && !trimmed.endsWith("...")) {
            clampedPeriodIssues.push({
              owner,
              kind: "four-dot-truncation",
              match: ".…",
              excerpt: trimmed.slice(-48)
            });
          }
        }
      }
    }
    return { entries, clampedPeriodIssues };
  }, selectors);
  return [...findProseHygieneIssues(raw.entries), ...raw.clampedPeriodIssues];
}

/** One visible directory handle's screen geometry and rendered font size. */
export interface DirectoryHandleMetric {
  directory: string;
  text: string;
  box: TextBox;
  renderedFontPx: number;
}

/** A directory handle whose `.local-directory-parent` prefix is clipped mid-word without ellipsis or collides with its leaf (`pacsrc`). */
export interface DirectoryPrefixGlitch {
  directory: string;
  parentText: string;
  leafText: string;
  reason: string;
}

/** Result of auditing directory handles for pairwise label collisions (`pacsrc`), clipped prefix run-togethers, and microscopic `< minFontPx` text. */
export interface DirectoryHandleAuditResult {
  checked: number;
  overlaps: Overlap[];
  microscopic: DirectoryHandleMetric[];
  prefixGlitches: DirectoryPrefixGlitch[];
}

/** Pure evaluator of directory handle collisions and rendered screen-space font-size floor. */
export function evaluateDirectoryHandles(
  handles: readonly DirectoryHandleMetric[],
  minFontPx = 8,
  overlapTolerancePx = 1,
  prefixGlitches: readonly DirectoryPrefixGlitch[] = []
): DirectoryHandleAuditResult {
  const overlaps = overlapsAmong(handles.map(h => h.box), overlapTolerancePx);
  const microscopic = handles.filter(h => h.renderedFontPx < minFontPx).sort((a, b) => a.renderedFontPx - b.renderedFontPx);
  return { checked: handles.length, overlaps, microscopic, prefixGlitches: [...prefixGlitches] };
}

/**
 * Audits visible `.local-directory-label` handles on the 2D map for pairwise collisions, clipped prefix run-togethers
 * (such as `.local-directory-parent` clipped mid-word against `.local-directory-leaf` into `pacsrc`), and microscopic
 * rendered font sizes below `minFontPx` (default `8 px`).
 */
export async function directoryHandleAudit(
  page: Page,
  options: { minFontPx?: number; overlapTolerancePx?: number } = {}
): Promise<DirectoryHandleAuditResult> {
  const minFontPx = options.minFontPx ?? 8;
  const overlapTolerancePx = options.overlapTolerancePx ?? 1;
  const raw = await page.evaluate(() => {
    const handles: DirectoryHandleMetric[] = [];
    const prefixGlitches: DirectoryPrefixGlitch[] = [];
    const scaleYOf = (el: Element): number => {
      let scale = 1;
      for (let at: Element | null = el; at && at !== document.body; at = at.parentElement) {
        if (at.classList.contains("view-container")) break;
        const transform = getComputedStyle(at).transform;
        if (transform && transform !== "none") {
          const m = new DOMMatrix(transform);
          scale *= Math.hypot(m.c, m.d) || 1;
        }
      }
      return scale;
    };
    const isVisible = (el: Element): boolean => {
      let opacity = 1;
      for (let at: Element | null = el; at && at !== document.body; at = at.parentElement) {
        if (at.classList.contains("view-container")) break;
        const cs = getComputedStyle(at);
        if (cs.display === "none" || cs.visibility === "hidden") return false;
        opacity *= Number(cs.opacity || "1");
      }
      return opacity >= 0.2;
    };

    for (const label of document.querySelectorAll<HTMLElement>("#map-container .local-directory-label")) {
      if (!isVisible(label)) continue;
      const caption = label.querySelector<HTMLElement>(".local-directory-caption") ?? label;
      const leaf = label.querySelector<HTMLElement>(".local-directory-leaf") ?? caption;
      const parentPrefix = label.querySelector<HTMLElement>(".local-directory-parent");
      const text = (caption.textContent ?? "").replace(/\s+/gu, " ").trim();
      if (!text) continue;
      const directory = label.dataset.directory ?? text;

      // Detect clipped `.local-directory-parent` jammed into `.local-directory-leaf` (`pacsrc`).
      if (parentPrefix && isVisible(parentPrefix) && isVisible(leaf)) {
        const pr = parentPrefix.getBoundingClientRect();
        const lr = leaf.getBoundingClientRect();
        const pText = (parentPrefix.textContent ?? "").trim();
        const lText = (leaf.textContent ?? "").trim();
        if (pText && pr.width > 1 && lr.width > 1) {
          const pcs = getComputedStyle(parentPrefix);
          const clippedNoEllipsis = parentPrefix.scrollWidth > parentPrefix.clientWidth + 1 && pcs.textOverflow !== "ellipsis";
          const overlapsLeaf = pr.right > lr.left + 1 && Math.min(pr.bottom, lr.bottom) - Math.max(pr.top, lr.top) > 2;
          if (overlapsLeaf) {
            prefixGlitches.push({ directory, parentText: pText, leafText: lText, reason: `parent prefix "${pText}" overlaps leaf "${lText}"` });
          } else if (clippedNoEllipsis) {
            prefixGlitches.push({ directory, parentText: pText, leafText: lText, reason: `parent prefix "${pText}" clips mid-word without ellipsis right against "${lText}"` });
          }
        }
      }

      // Measure actual rendered text fragments inside the caption so padding/empty flex room does not cause false collisions.
      const rects: DOMRect[] = [];
      const walker = document.createTreeWalker(caption, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (!(node.textContent ?? "").trim()) continue;
        const parent = node.parentElement;
        if (parent && !isVisible(parent)) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        for (const r of range.getClientRects()) if (r.width >= 0.5 && r.height >= 0.5) rects.push(r);
      }
      if (!rects.length) continue;
      const left = Math.min(...rects.map(r => r.left));
      const top = Math.min(...rects.map(r => r.top));
      const right = Math.max(...rects.map(r => r.right));
      const bottom = Math.max(...rects.map(r => r.bottom));
      const fontPx = (parseFloat(getComputedStyle(leaf).fontSize) || 0) * scaleYOf(leaf);
      handles.push({
        directory,
        text: text.slice(0, 60),
        box: { text: text.slice(0, 60), tag: "directory-handle", x: left, y: top, w: right - left, h: bottom - top, owner: directory },
        renderedFontPx: Math.round(fontPx * 10) / 10
      });
    }
    return { handles, prefixGlitches };
  });
  return evaluateDirectoryHandles(raw.handles, minFontPx, overlapTolerancePx, raw.prefixGlitches);
}

/** One card whose interior is overwhelmingly empty whitespace (such as giant blank boxes in overview / Paper). */
export interface EmptyCardIssue {
  id: string;
  emptyRatio: number;
  cardWidth: number;
  cardHeight: number;
}

/** One filename or path wrapped mid-word across lines rather than at a natural seam (`.`, `-`, `_`, `/`, camelCase). */
export interface MidWordWrapIssue {
  owner: string;
  lines: string[];
  breakBetween: [string, string];
}

/**
 * Pure check for mid-word line breaks: flags a wrap between two lines when the previous line ends with a letter/digit
 * and the next line begins with a lowercase letter/digit (e.g. `stored / Form.bl / ind.test`, breaking `blind` as
 * `bl` + `ind`), or when a dot-extension starts with a bare dot after a lowercase token inside an identifier.
 */
export function findMidWordBreak(lines: readonly string[]): [string, string] | null {
  const cleaned = lines.map(line => line.trim()).filter(Boolean);
  for (let i = 0; i + 1 < cleaned.length; i++) {
    const prev = cleaned[i];
    const next = cleaned[i + 1];
    const lastChar = prev[prev.length - 1];
    const firstChar = next[0];
    // Allow natural breaks after `/`, `-`, `_`, `.`, space, or before camelCase uppercase (`stored` | `Form`).
    if (/[\p{L}\p{N}]/u.test(lastChar) && /[\p{Ll}\p{N}]/u.test(firstChar)) {
      return [prev, next];
    }
  }
  return null;
}

/** Pure check for excessive empty-card area ratio. */
export function evaluateCardWhitespace(
  cards: readonly { id: string; cardArea: number; contentArea: number; cardWidth: number; cardHeight: number }[],
  maxEmptyRatio = 0.72
): EmptyCardIssue[] {
  const issues: EmptyCardIssue[] = [];
  for (const card of cards) {
    if (card.cardArea <= 0) continue;
    const emptyRatio = Math.max(0, Math.min(1, 1 - card.contentArea / card.cardArea));
    if (emptyRatio > maxEmptyRatio) {
      issues.push({
        id: card.id,
        emptyRatio: Math.round(emptyRatio * 1000) / 1000,
        cardWidth: Math.round(card.cardWidth),
        cardHeight: Math.round(card.cardHeight)
      });
    }
  }
  return issues.sort((a, b) => b.emptyRatio - a.emptyRatio);
}

/**
 * Audits visible 2D cards for excessive empty whitespace (default `> 72%` empty area) and mid-word filename wrapping
 * across both plain names, held `::after` names, and visible pin-tray paths.
 */
export async function cardLayoutHygiene(
  page: Page,
  options: { maxEmptyRatio?: number } = {}
): Promise<{ checkedCards: number; emptyCards: EmptyCardIssue[]; midWordWraps: MidWordWrapIssue[] }> {
  const maxEmptyRatio = options.maxEmptyRatio ?? 0.72;
  const raw = await page.evaluate(() => {
    const isShown = (el: Element): boolean => {
      let opacity = 1;
      for (let at: Element | null = el; at && at !== document.body; at = at.parentElement) {
        if (at.classList.contains("view-container")) break;
        const cs = getComputedStyle(at);
        if (cs.display === "none" || cs.visibility === "hidden") return false;
        opacity *= Number(cs.opacity || "1");
      }
      return opacity >= 0.2;
    };
    const generatedLines = (el: Element): string[] => {
      const content = getComputedStyle(el, "::after").content;
      if (!content || !content.startsWith("\"")) return [];
      return content.slice(1, -1).replace(/\\a ?/gu, "\n").replace(/\\(.)/gu, "$1").split("\n").map(s => s.trim()).filter(Boolean);
    };
    const textLines = (el: HTMLElement): string[] => {
      const full = (el.textContent ?? "").trim();
      if (!full) return [];
      const lineMap = new Map<number, string>();
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const str = node.textContent ?? "";
        for (let i = 0; i < str.length; i++) {
          const range = document.createRange();
          range.setStart(node, i);
          range.setEnd(node, i + 1);
          const r = range.getBoundingClientRect();
          if (r.width <= 0 || r.height <= 0) continue;
          const bucket = Math.round(r.top / 4) * 4;
          lineMap.set(bucket, (lineMap.get(bucket) ?? "") + str[i]);
        }
      }
      return [...lineMap.entries()].sort((a, b) => a[0] - b[0]).map(([, line]) => line.trim()).filter(Boolean);
    };

    const cards: Array<{ id: string; cardArea: number; contentArea: number; cardWidth: number; cardHeight: number }> = [];
    const nameEntries: Array<{ owner: string; lines: string[] }> = [];

    for (const card of document.querySelectorAll<HTMLElement>("#map-container .node-card")) {
      if (!isShown(card)) continue;
      const cr = card.getBoundingClientRect();
      if (cr.width < 10 || cr.height < 10) continue;
      const id = card.dataset.id ?? "?";
      // Measure visible painted descendant boxes inside the card (excluding anchors on edges).
      let minL = Infinity, minT = Infinity, maxR = -Infinity, maxB = -Infinity;
      for (const child of card.querySelectorAll<HTMLElement>(".local-file-name-text, .local-file-name-held, .node-path, .local-reading-prose, .local-file-kept, .symbol-row, .thing-row, .thing-cells, .thing-about, .node-meta, .local-disclosure, .local-file-unsupported-note")) {
        if (!isShown(child)) continue;
        const r = child.getBoundingClientRect();
        if (r.width < 1 || r.height < 1) continue;
        minL = Math.min(minL, Math.max(cr.left, r.left));
        minT = Math.min(minT, Math.max(cr.top, r.top));
        maxR = Math.max(maxR, Math.min(cr.right, r.right));
        maxB = Math.max(maxB, Math.min(cr.bottom, r.bottom));
      }
      const contentArea = minL < maxR && minT < maxB ? (maxR - minL) * (maxB - minT) : 0;
      cards.push({ id, cardArea: cr.width * cr.height, contentArea, cardWidth: cr.width, cardHeight: cr.height });

      const held = card.querySelector<HTMLElement>(".local-file-name-held");
      const plain = card.querySelector<HTMLElement>(".local-file-name-text");
      if (held && isShown(held)) {
        const lines = generatedLines(held);
        if (lines.length > 1) nameEntries.push({ owner: id, lines });
      } else if (plain && isShown(plain)) {
        const lines = textLines(plain);
        if (lines.length > 1) nameEntries.push({ owner: id, lines });
      }
    }
    // Also check visible pin-tray file labels if pin tray is open.
    for (const label of document.querySelectorAll<HTMLElement>(".pin-tray .pin-tray-name, .pin-tray .pin-tray-context, .pin-tray .pin-tray-path, .pin-tray .pin-item-path, .pin-tray .pin-item-name")) {
      if (!isShown(label)) continue;
      const lines = textLines(label);
      if (lines.length > 1) nameEntries.push({ owner: `pin-tray:${(label.textContent ?? "").trim().slice(0, 40)}`, lines });
    }
    return { cards, nameEntries };
  });

  const emptyCards = evaluateCardWhitespace(raw.cards, maxEmptyRatio);
  const midWordWraps: MidWordWrapIssue[] = [];
  for (const entry of raw.nameEntries) {
    const bad = findMidWordBreak(entry.lines);
    if (bad) midWordWraps.push({ owner: entry.owner, lines: entry.lines, breakBetween: bad });
  }
  return { checkedCards: raw.cards.length, emptyCards, midWordWraps };
}
