/** A pressed road already has buttons for its two files. Open what a particular row claims. */
function linkRoadFacts(view, box, pin) {
  const road = pin.kind === "road" ? view.model.roads.find((item) => item.id === pin.id) : null;
  const crossing = pin.kind === "crossing" ? view.model.crossings.find((item) => item.id === pin.id) : null;
  const door = pin.kind === "door" ? view.doors.find((d) => d.key === pin.id) : null;
  if (!road && !crossing && !door) return;
  const link = (node, title, run) => {
    if (!node) return;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "road-fact";
    button.title = title;
    button.setAttribute("aria-label", title);
    button.append(...node.childNodes);
    button.onclick = (e) => {
      const range = getSelection();
      if (e.detail && range && !range.isCollapsed && range.containsNode(button, true)) return;
      run();
    };
    node.append(button);
  };
  const tier = box.querySelector(".head .tier");
  if (door) {
    // A window can serve more than one reference. Never appoint the first one its source.
    if (door.role !== "offers" || !view.readFact || door.declared || door.ghost) return;
    const lines = view.model.roads
      .filter((road) => door.roads.includes(road.id))
      .flatMap((road) => road.lines);
    if (lines.length !== 1 || lines[0].basis !== "contract") return;
    const line = lines[0];
    const target = view.doorTarget(door);
    if (
      !target?.symbol ||
      target.file !== line.to ||
      target.symbol !== referenceRowName(view.graph, line.to, line.toSymbol)
    )
      return;
    const sub = box.querySelector(".door-kind");
    if (tier && sub?.textContent === "route") {
      tier.textContent = "Offers route";
      sub.remove();
    }
    link(box.querySelector("#world-evidence-title"), "Read " + door.label + " · " + line.to, () =>
      view.readFact(line),
    );
    return;
  }
  if (crossing || road.basis === "declared") {
    if (view.readDeclaration) {
      const read = () => view.readDeclaration(crossing ?? road);
      link(tier, "Read the board declaration", read);
      link(box.querySelector(".declaration"), "Read " + (crossing?.over ?? "the declaration"), read);
    }
    return;
  }
  const read = (line) => view.readFact?.(line);
  if (road.lines.length === 1) {
    link(tier, "Read " + road.lines[0].label, () => read(road.lines[0]));
  } else if (road.lines.length > 1) {
    const list = box.querySelector(".road-rows");
    if (list)
      link(tier, "Show or hide these references", () => {
        list.open = !list.open;
      });
  }
  for (const [i, item] of [...box.querySelectorAll(".reference")].entries()) {
    const line = road.lines[i];
    if (!line) continue;
    const via = item.querySelector(".via");
    const title = "Read " + (line.parameter ?? line.label) + " · " + line.from;
    if (via) link(via, title, () => read(line));
    for (const word of item.querySelectorAll("strong")) link(word, title, () => read(line));
  }
}
