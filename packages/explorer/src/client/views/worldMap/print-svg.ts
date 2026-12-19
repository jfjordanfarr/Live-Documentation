/**
 * Give a detached World Map SVG its own names before it sits beside the live drawing.
 * Work on DOM attributes, where XML quotes have already been decoded. A label or a
 * data attribute can contain the same words as a definition without referring to it.
 */
const URL_ATTRIBUTES = new Set([
  "style", "fill", "stroke", "filter", "clip-path", "mask", "cursor",
  "marker", "marker-start", "marker-mid", "marker-end"
]);

/** Rewrite a single attribute using the complete set of original IDs, including forward references. */
export function worldPrintAttributes(ids: readonly string[]): (name: string, value: string) => string {
  const names = new Set(ids);
  let prefix = "world-print-";
  // Keep the whole original name, even when it already resembles one of the printed IDs.
  for (let n = 1; ids.some(id => id.startsWith(prefix)); n++) prefix = `world-print-${n}-`;

  return (name, value) => {
    if (name === "id") return names.has(value) ? prefix + value : value;
    if (name === "href" || name === "xlink:href") {
      const id = value.slice(1);
      return value.startsWith("#") && names.has(id) ? "#" + prefix + id : value;
    }
    if (!URL_ATTRIBUTES.has(name)) return value;
    return value.replace(/(\burl\(\s*(['"]?)#)([^)'"\s]+)(\2\s*\))/giu,
      (match, start: string, _quote: string, id: string, end: string) => names.has(id) ? start + prefix + id + end : match);
  };
}

/** Apply once, to a fresh clone only. Leave the live SVG and the user's visible text untouched. */
export function namespaceWorldPrintIds(svg: SVGSVGElement): void {
  const elements = [svg, ...svg.querySelectorAll("*")];
  const ids = elements.map(element => element.id).filter(Boolean);
  if (!ids.length) return;
  const printed = worldPrintAttributes(ids);
  for (const element of elements) {
    for (const attribute of element.attributes) {
      const value = printed(attribute.name, attribute.value);
      if (value !== attribute.value) attribute.value = value;
    }
    if (element.localName === "style" && element.textContent) {
      const css = printed("style", element.textContent);
      if (css !== element.textContent) element.textContent = css;
    }
  }
}
