/**
 * The .NET readers' one reading of XML. Its first step every reader takes: an XML comment is no element, so it is
 * taken out before anything else is read. Project files, solutions in their XML form (`.slnx`), `Web.config`,
 * `App.config` and `packages.config` are read by patterns, and until 2026-11-21 a `<ProjectReference>`, a
 * `<PackageReference>`, a setting or a project a person had commented out was read as real (an independent review of
 * the readers' joining; MSBuild, asked the same file, reads none of them).
 *
 * The readers that read a file element by element (configuration files and the designer files of data access) walk it
 * with {@link xmlElements}, one walker for the format. Until 2026-12-04 the configuration reader had a walker of its
 * own, which ended a tag at the first `>` even inside a quoted value, read tags inside a CDATA section, and left
 * entities undecoded (`&amp;` in an address); the designer readers' walker, written that day and reviewed, became the
 * one (AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/designer-files/README.md).
 *
 * @module
 */
import { inSpaces } from "./spaces";

/**
 * The text with every XML comment (`<!-- … -->`) written over in spaces, its line breaks kept, so that a position
 * found in the result is the same position in the text. A comment left open runs to the end. A CDATA section is
 * passed over whole, since `<!--` inside one is its text, not a comment.
 */
export function withoutXmlComments(text: string): string {
  let result = "";
  let at = 0;
  // The next comment and the next CDATA section are each searched for again only once they lie behind: searched
  // afresh at every step, a file of many comments and no CDATA, or of many CDATA sections and one comment at its end,
  // was read to its end once per step (2026-12-04: an 8 MB Entity Framework model; 40,000 CDATA sections, an
  // independent review's case).
  let comment = -2;
  let cdata = -2;
  for (;;) {
    if (comment !== -1 && comment < at) comment = text.indexOf("<!--", at);
    if (cdata !== -1 && cdata < at) cdata = text.indexOf("<![CDATA[", at);
    if (comment === -1) return result + text.slice(at);
    if (cdata !== -1 && cdata < comment) {
      const end = text.indexOf("]]>", cdata);
      const until = end === -1 ? text.length : end + 3;
      result += text.slice(at, until);
      at = until;
      continue;
    }
    const end = text.indexOf("-->", comment + 4);
    const until = end === -1 ? text.length : end + 3;
    result += text.slice(at, comment) + inSpaces(text.slice(comment, until));
    at = until;
  }
}

/** One element of an XML file: its local name (its prefix off), its attributes as written, where it stands and what it holds. */
export interface XmlElement {
  name: string;
  /** Its prefix as written (`ssdl` of `ssdl:EntitySet`); absent for a name written without one. */
  prefix?: string;
  attributes: Map<string, string>;
  line: number;
  /** Where its start tag begins in the text. */
  index: number;
  parent?: XmlElement;
  children: XmlElement[];
  /** Where its content begins and ends in the text; equal for an empty element. */
  contentStart: number;
  contentEnd: number;
}

const TAG = /<(\/?)([A-Za-z_][\w.:-]*)((?:\s+[^\s=/>]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/uy;
const ATTRIBUTE = /([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/gu;

/** XML's five named entities and its character references, decoded; a reference to no character of Unicode is left as written. */
function decodeEntities(text: string): string {
  return text.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(lt|gt|amp|quot|apos));/giu, (whole, hex: string | undefined, decimal: string | undefined, named: string | undefined) => {
    if (hex !== undefined || decimal !== undefined) {
      const code = hex !== undefined ? Number.parseInt(hex, 16) : Number.parseInt(decimal!, 10);
      return code <= 0x10ffff ? String.fromCodePoint(code) : whole;
    }
    return { lt: "<", gt: ">", amp: "&", quot: "\"", apos: "'" }[named!.toLowerCase() as "lt"] ?? whole;
  });
}

/**
 * The index just past a declaration opening at `at` (`<!DOCTYPE …>`, `<!ENTITY …>`): its quoted literals passed over
 * whole, and a document type's internal subset (`[ … ]`) with its own declarations, so that a `>` or a tag written
 * inside either is no end and no element. The text's end when it never closes.
 */
function declarationEnd(text: string, at: number): number {
  let depth = 0;
  for (let index = at + 2; index < text.length; index += 1) {
    const char = text[index];
    if (char === "\"" || char === "'") {
      const close = text.indexOf(char, index + 1);
      if (close === -1) return text.length;
      index = close;
    } else if (char === "[") {
      depth += 1;
    } else if (char === "]") {
      depth -= 1;
    } else if (char === ">" && depth <= 0) {
      return index + 1;
    }
  }
  return text.length;
}

/**
 * The elements of an XML text, in document order, each with its parent. An XML comment is written over first
 * ({@link withoutXmlComments}), so nothing a comment holds is an element; a CDATA section, a processing instruction and
 * a declaration are passed over whole, a document type's internal subset included. A tag ends at the `>` after its
 * attributes, a `>` inside a quoted value being the value's; values are decoded. A close tag closes the nearest open
 * element of its name; one that matches none is passed over.
 */
export function xmlElements(source: string): { elements: XmlElement[]; text: string } {
  const text = withoutXmlComments(source);
  const lineStarts = [0];
  for (let index = text.indexOf("\n"); index !== -1; index = text.indexOf("\n", index + 1)) lineStarts.push(index + 1);
  const lineOf = (at: number): number => {
    let low = 0;
    let high = lineStarts.length - 1;
    while (low < high) {
      const middle = (low + high + 1) >> 1;
      if (lineStarts[middle] <= at) low = middle;
      else high = middle - 1;
    }
    return low + 1;
  };
  const elements: XmlElement[] = [];
  const open: XmlElement[] = [];
  let at = text.indexOf("<");
  while (at !== -1) {
    if (text.startsWith("<![CDATA[", at)) {
      const end = text.indexOf("]]>", at);
      at = end === -1 ? -1 : text.indexOf("<", end + 3);
      continue;
    }
    if (text.startsWith("<?", at)) {
      const end = text.indexOf("?>", at);
      at = end === -1 ? -1 : text.indexOf("<", end + 2);
      continue;
    }
    if (text.startsWith("<!", at)) {
      at = text.indexOf("<", declarationEnd(text, at));
      continue;
    }
    TAG.lastIndex = at;
    const match = TAG.exec(text);
    if (!match) {
      at = text.indexOf("<", at + 1);
      continue;
    }
    const [whole, closing, qualified, attributeText, selfClosing] = match;
    const name = qualified.slice(qualified.indexOf(":") + 1);
    const after = at + whole.length;
    if (closing) {
      let depth = open.length - 1;
      while (depth >= 0 && open[depth].name !== name) depth -= 1;
      if (depth !== -1) {
        open[depth].contentEnd = at;
        open.length = depth;
      }
    } else {
      const attributes = new Map<string, string>();
      for (const attribute of attributeText.matchAll(ATTRIBUTE)) attributes.set(attribute[1], decodeEntities(attribute[2] ?? attribute[3]));
      const parent = open[open.length - 1];
      const prefix = qualified.includes(":") ? qualified.slice(0, qualified.indexOf(":")) : undefined;
      const element: XmlElement = { name, ...(prefix === undefined ? {} : { prefix }), attributes, line: lineOf(at), index: at, parent, children: [], contentStart: after, contentEnd: after };
      parent?.children.push(element);
      elements.push(element);
      if (!selfClosing) open.push(element);
    }
    at = text.indexOf("<", after);
  }
  return { elements, text };
}

/** What an element holds as text, its CDATA sections' text as written and its entities decoded; its child elements' tags, if any, left in. */
export function xmlText(text: string, element: XmlElement): string {
  const raw = text.slice(element.contentStart, element.contentEnd);
  let result = "";
  let at = 0;
  for (;;) {
    const cdata = raw.indexOf("<![CDATA[", at);
    if (cdata === -1) return result + decodeEntities(raw.slice(at));
    const end = raw.indexOf("]]>", cdata);
    result += decodeEntities(raw.slice(at, cdata)) + raw.slice(cdata + 9, end === -1 ? raw.length : end);
    if (end === -1) return result;
    at = end + 3;
  }
}

/**
 * The document's root element: the first with no element above it; none for a text that holds no element. A reader of a
 * kind of XML document tells its own files by it, `<configuration>` from `<log4net>`.
 */
export function xmlRoot(elements: readonly XmlElement[]): XmlElement | undefined {
  return elements.find((element) => element.parent === undefined);
}

/** The nearest element above of that name, at any depth. */
export function xmlAncestor(element: XmlElement, name: string): XmlElement | undefined {
  for (let parent = element.parent; parent; parent = parent.parent) if (parent.name === name) return parent;
  return undefined;
}

/** The element's first child of that name. */
export function xmlChild(element: XmlElement, name: string): XmlElement | undefined {
  return element.children.find((child) => child.name === name);
}
