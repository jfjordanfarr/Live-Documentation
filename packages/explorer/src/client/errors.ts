/**
 * Formats fatal startup and runtime failures for the Explorer shell, splitting
 * actionable refusals from unexpected code faults.
 *
 * An `ExplorerRefusal` (such as opening the page over `file:` or pointing at
 * off-origin data) prints a single plain sentence where the map would sit;
 * unhandled faults open the detail panel with an accessible alert and stack.
 */

const encodeHtml = (value: string): string =>
  value.replace(/[&<>]/g, character => {
    switch (character) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      default:
        return character;
    }
  });

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

/** What stops the Explorer that the reader can act on, said in one plain sentence: shown where the map would be, never with a stack. */
export class ExplorerRefusal extends Error {}

/** The refusal of a page opened as a file, whose browser lets it read nothing beside it (2026-11-12). */
export const OPENED_AS_FILE = "The Explorer cannot load its data when opened as a file; serve its folder with a web server and open that address.";

const describeError = (error: unknown): { message: string; stack: string } => {
  if (error instanceof Error) {
    const stack = error.stack ?? error.message;
    return { message: error.message, stack };
  }

  if (typeof error === "string") {
    return { message: error, stack: error };
  }

  if (typeof error === "number" || typeof error === "boolean") {
    const text = String(error);
    return { message: text, stack: text };
  }

  if (isObject(error)) {
    try {
      const serialised = JSON.stringify(error, null, 2);
      return { message: "Unexpected error", stack: serialised };
    } catch {
      const fallback = Object.prototype.toString.call(error);
      return { message: fallback, stack: fallback };
    }
  }

  return { message: "Unknown error", stack: "Unknown error" };
};

/**
 * Says what stopped the Explorer in the status line, as `Error: <message>`. A refusal is also its one sentence where
 * the map would be, at reading size and alone; a fault the reader cannot act on opens the detail panel under the
 * heading "The Explorer stopped", its message announced as an alert and its encoded stack below. The panel is made
 * reachable as the reader's own `reveal` makes it: until 2026-11-19 it was shown still `inert` and `aria-hidden`,
 * under "Select a Node", where neither a keyboard nor a screen reader could reach it.
 */
export function reportFatalExplorerError(error: unknown): void {
  console.error("Live Documentation fatal error", error);

  const { message, stack } = describeError(error);

  const statsLine = document.getElementById("stats-line");
  if (statsLine) {
    statsLine.textContent = `Error: ${message}`;
  }

  if (error instanceof ExplorerRefusal) {
    // One sentence in the main area, never two: a second refusal replaces the first.
    const views = document.getElementById("views");
    if (views) {
      let sentence = document.getElementById("explorer-refusal");
      if (!sentence) {
        sentence = document.createElement("p");
        sentence.id = "explorer-refusal";
        sentence.className = "explorer-refusal";
        sentence.setAttribute("role", "alert");
        views.append(sentence);
      }
      sentence.textContent = message;
    }
  } else {
    const title = document.getElementById("detail-title");
    if (title) title.textContent = "The Explorer stopped";
    const detailBody = document.getElementById("detail-body");
    if (detailBody) {
      detailBody.innerHTML = `<p class="fatal-message" role="alert">${encodeHtml(message)}</p><pre class="fatal-stack">${encodeHtml(stack)}</pre>`;
    }

    const panel = document.getElementById("detail-panel");
    if (panel) {
      panel.inert = false;
      panel.removeAttribute("aria-hidden");
      panel.classList.add("visible");
      const main = document.getElementById("main");
      if (main) {
        if (panel.classList.contains("reading-dialog")) delete main.dataset.detailDrawer;
        else main.dataset.detailDrawer = "open";
      }
    }
  }

  (window as Window & { __liveDocsExplorerError?: unknown }).__liveDocsExplorerError = error;
}

/**
 * Installs a `window.error` listener that delegates to {@link reportFatalExplorerError}. The browser tells one thing
 * there that is no fault: that somebody watching sizes hears of one a frame later. Nothing has stopped then, and the
 * page does not say so.
 */
export function attachGlobalErrorHandler(): void {
  window.addEventListener("error", (event: ErrorEvent) => {
    const globalWindow = window as Window & { __liveDocsExplorerError?: unknown };
    if (globalWindow.__liveDocsExplorerError) {
      return;
    }
    if (!event.error && event.message?.startsWith("ResizeObserver loop")) return;
    const payload: unknown = event.error ?? event.message ?? event;
    reportFatalExplorerError(payload);
  });
}
