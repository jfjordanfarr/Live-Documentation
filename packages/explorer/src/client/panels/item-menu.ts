/**
 * Transient context menu for map entities, shared by card More buttons, pin
 * tray actions, and pointer context-menu gestures.
 *
 * Owns only menu geometry, keyboard navigation, and focus restoration—returning
 * focus to the opener before firing `onClose` so temporary 3D action strips
 * stay alive while the menu is open—while application callbacks own every action.
 */

/** Contextual commands for a map entity, reached by More or the platform context-menu gesture. */
export interface ItemCommand {
  label: string;
  detail?: string;
  run(): void;
}

/** A transient command menu. Application callbacks own every change it offers. */
export function createItemMenu(): {
  show(anchor: { x: number; y: number }, commands: readonly ItemCommand[], onClose?: () => void, title?: string): void;
  close(): void;
  dispose(): void;
} {
  const lifetime = new AbortController();
  const menu = document.createElement("div");
  menu.className = "item-menu";
  menu.setAttribute("role", "menu");
  menu.setAttribute("aria-label", "Item actions");
  menu.hidden = true;
  document.body.append(menu);
  let opener: HTMLElement | null = null;
  let afterClose: (() => void) | undefined;

  function close(): void {
    const heldFocus = menu.contains(document.activeElement);
    menu.hidden = true;
    if (heldFocus && opener?.isConnected) opener.focus({ preventScroll: true });
    opener = null;
    const notify = afterClose;
    afterClose = undefined;
    notify?.();
  }

  menu.addEventListener("keydown", event => {
    const buttons = [...menu.querySelectorAll<HTMLButtonElement>("button")];
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(); }
    else if (event.key === "Tab") close();
    else if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
      event.preventDefault();
      const next = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1
        : (index + (event.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length;
      buttons[next]?.focus();
    }
  }, { signal: lifetime.signal });
  // A press on the menu's own ground keeps the menu's focus: the ground of a menu is the menu (the root's ruling of
  // 2026-11-22). The browser's default for a press on something that cannot hold the focus is to take the focus from
  // whatever has it, and a menu without the focus hears no Escape and no arrow key. A reader meets it by holding a
  // card on a touch screen: the menu opens under the finger, and when the finger lifts the browser sends its own mouse
  // press for the touch to the point it lifted from, which is now the menu's ground beside its first item
  // (tests/e2e/local-map-learning.spec.ts, "touch taps retain command activation…"). A press on an item is the item's.
  menu.addEventListener("mousedown", event => {
    if (!(event.target instanceof Element && event.target.closest("button, a[href], input, select, textarea"))) event.preventDefault();
  }, { signal: lifetime.signal });
  document.addEventListener("pointerdown", event => {
    if (!menu.hidden && event.target instanceof Node && !menu.contains(event.target)) close();
  }, { capture: true, signal: lifetime.signal });
  window.addEventListener("resize", close, { signal: lifetime.signal });
  window.addEventListener("popstate", close, { signal: lifetime.signal });

  return {
    close,
    dispose(): void { close(); lifetime.abort(); menu.remove(); },
    show(anchor, commands, onClose, title): void {
      close();
      menu.setAttribute("aria-label", title ?? "Item actions");
      opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      afterClose = onClose;
      menu.replaceChildren(...commands.map(command => {
        const button = document.createElement("button");
        button.type = "button";
        button.setAttribute("role", "menuitem");
        button.tabIndex = -1;
        button.textContent = command.label;
        if (command.detail) {
          const detail = document.createElement("span");
          detail.className = "item-menu-detail";
          detail.textContent = command.detail;
          button.append(detail);
        }
        button.addEventListener("pointerenter", () => { button.focus({ preventScroll: true }); });
        button.addEventListener("click", () => { close(); command.run(); });
        return button;
      }));
      if (title) {
        const heading = document.createElement("div");
        heading.className = "item-menu-heading";
        heading.setAttribute("role", "presentation");
        heading.textContent = title;
        menu.prepend(heading);
      }
      menu.hidden = false;
      menu.style.left = "0px";
      menu.style.top = "0px";
      const box = menu.getBoundingClientRect();
      menu.style.left = `${Math.max(8, Math.min(anchor.x, window.innerWidth - box.width - 8))}px`;
      menu.style.top = `${Math.max(8, Math.min(anchor.y, window.innerHeight - box.height - 8))}px`;
      menu.querySelector<HTMLButtonElement>("button")?.focus();
    }
  };
}
