/** Let the other branch recede when the four cards together grow too large for the available space. */
function compare(branch: HTMLElement, files: string[]) {
  const map = document.getElementById("view-map")!;
  const layer = document.getElementById("map-viewport")!;
  let tick = 0;
  const refresh = () => {
    tick = 0;
    if (!branch.isConnected) {
      size.disconnect();
      change.disconnect();
      return;
    }
    const cards = files.map(file => map.querySelector<HTMLElement>('.node-card[data-id="'+CSS.escape(file)+'"]')?.getBoundingClientRect());
    const rects = cards.filter((r): r is DOMRect => !!r && r.width > 0);
    if (rects.length !== 4) return;
    const width = Math.max(...rects.map(r => r.right)) - Math.min(...rects.map(r => r.left));
    const height = Math.max(...rects.map(r => r.bottom)) - Math.min(...rects.map(r => r.top));
    const area = map.getBoundingClientRect();
    const dock = document.querySelector(".perspective-controls")?.getBoundingClientRect();
    const bottom = dock?.height ? Math.min(dock.top, area.bottom) : area.bottom;
    const ratio = Math.max(width / area.width, height / (bottom - area.top));
    // A quarter turn of the wheel should never flip the chosen file or change the layout.
    const mix = Math.min(1, Math.max(0, (ratio - 1) / .42));
    map.style.setProperty("--peer", String(1 - .68 * mix));
    map.style.setProperty("--other-wire", String(1 - .83 * mix));
  };
  const request = () => { tick ||= requestAnimationFrame(refresh); };
  const size = new ResizeObserver(request);
  size.observe(map);
  const change = new MutationObserver(request);
  change.observe(layer, { attributes:true, attributeFilter:["style"], childList:true, subtree:true });
  change.observe(document.getElementById("path-report")!, {childList:true, subtree:true});
  request();
}
