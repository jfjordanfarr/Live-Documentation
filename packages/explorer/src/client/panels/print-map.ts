/** Offer the same 2D map sheets through the Explorer button and the browser's Print menu. */
import { renderLocalPrintSheets } from "../views/localView/print-sheets";
import { iconButton } from "./icon-button";

/** Capture the drawing while its screen geometry is intact, then leave the Explorer untouched behind the dialog. */
export function installMapPrinting(share: HTMLButtonElement, signal: AbortSignal): void {
  const button = iconButton("Print visible map", '<path d="M6 9V3h12v6M6 18H3V9h18v9h-3M6 14h12v7H6zM17 11.5h1"/>');
  button.id = "print-map-btn";
  button.title = "Print visible map. Fit the map first to include everything.";
  share.after(button);

  const host = document.createElement("section");
  host.id = "map-print";
  let requested: ReturnType<typeof renderLocalPrintSheets> | undefined;
  button.addEventListener("click", () => {
    const sheets = renderLocalPrintSheets();
    if (!sheets.pages.length) {
      window.alert(sheets.message);
      return;
    }
    if (sheets.pages.length > 1 && !window.confirm(`The visible map fills ${sheets.pages.length} sheets. Open print preview?`)) return;
    requested = sheets;
    try {
      window.print();
    } finally {
      requested = undefined;
    }
  }, { signal });

  window.addEventListener("beforeprint", () => {
    if (!document.querySelector("#view-map.active")) return;
    const { pages, message } = requested ?? renderLocalPrintSheets();
    host.replaceChildren();
    for (const page of pages) {
      const sheet = document.createElement("div");
      sheet.append(page);
      host.append(sheet);
    }
    // A menu command cannot be cancelled by the page. Explain an empty result in the preview itself.
    if (!pages.length) host.textContent = message ?? "";
    document.body.append(host);
  }, { signal });
  const clear = (): void => {
    host.remove();
    host.replaceChildren();
  };
  window.addEventListener("afterprint", clear, { signal });
  signal.addEventListener("abort", () => {
    clear();
    button.remove();
  }, { once: true });
}
