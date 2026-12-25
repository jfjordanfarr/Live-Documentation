/**
 * The one line of text at the lower left that says what the pointer or the keyboard is on, in every view: a system, a
 * folder, a file, a public name, a line between two. While nothing is pointed at it says what was pressed last, and
 * pressing it goes back there. The place never changes, so that a name is found without looking for it.
 */

import { iconButton } from "./icon-button";

/** What the line says: a name, and where it lives. */
export interface Named { name: string; home?: string; /** The shape of what it names. */ kind: "system" | "folder" | "file" | "name" | "line" }
/** The line's two sources: what is pointed at now, and what was pressed last. */
export interface NameLine {
  point(what: Named | null): void;
  last(what: (Named & { go: () => void }) | null): void;
}

const RETURN = '<path d="M9 7 4 12l5 5M4 12h11a5 5 0 0 1 0 10h-2"/>';

/** Stand the line in the page. */
export function createNameLine(parent: HTMLElement): NameLine {
  const line = iconButton("", RETURN), name = document.createElement("b"), home = document.createElement("span");
  line.id = "name-line";
  line.removeAttribute("aria-label");
  line.append(name, home);
  line.hidden = true;
  parent.append(line);
  let pointed: Named | null = null, pressed: (Named & { go: () => void }) | null = null;
  const say = (): void => {
    const what = pointed ?? pressed;
    line.hidden = what === null;
    if (!what) return;
    name.textContent = what.name;
    home.textContent = what.home ?? "";
    line.dataset.kind = what.kind;
    line.classList.toggle("name-line--last", pointed === null);
    line.title = pointed === null ? `Back to ${what.name}` : what.home ? `${what.name}\n${what.home}` : what.name;
  };
  line.addEventListener("click", () => pressed?.go());
  return {
    point(what) { if (what?.name === pointed?.name && what?.home === pointed?.home && what?.kind === pointed?.kind) return; pointed = what; say(); },
    last(what) { pressed = what; say(); }
  };
}
