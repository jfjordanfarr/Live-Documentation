/** Make one target of a file and its named row. Keep each distinct fact separately addressable. */
function makeReadable(pair, lines, graph, uses, offers, join, connect) {
  const one = lines[0];
  const name = (id, slug) => referenceRowName(graph, id, slug);
  const file = (nodeId, symbol) => ({ kind: "file", nodeId, ...(symbol ? { symbol } : {}) });
  const origin = file(one.from, name(one.from, one.fromSymbol) ?? INTERNAL_SYMBOL);
  const provided = file(one.to, name(one.to, one.toSymbol));
  const press = (part, destination, title, go) => {
    const button = document.createElement("button");
    button.type = "button";
    button.title = title;
    button.className = part.className + " claim";
    button.dataset.claim = destination;
    button.setAttribute("aria-label", title);
    button.append(...part.childNodes);
    button.addEventListener("click", (e) => {
      const selection = getSelection();
      if (e.detail && selection && !selection.isCollapsed && selection.containsNode(button, true)) return;
      go();
    });
    part.replaceWith(button);
    return button;
  };
  for (const [box, to, side] of [
    [offers, provided, "offers"],
    [uses, origin, "uses"],
  ]) {
    const file = box.firstChild;
    const parts = file.textContent.split(/(?<=\/)/);
    file.replaceChildren();
    parts.forEach((word, i) => {
      if (i) file.append(document.createElement("wbr"));
      file.append(word);
    });
    const words = to.symbol === INTERNAL_SYMBOL ? "Internals" : to.symbol;
    press(box, side, "Read " + to.nodeId + (words ? " · " + words : ""), () => connect(to));
  }
  const details = Array.from(pair.querySelectorAll(".reference-pair-detail"));
  const follow = details.length === 1 && details[0].querySelector(".follow");
  if (follow) {
    // A single miniature can stand for a single action. A bundle keeps one action per fact.
    const button = press(join, "follow", follow.getAttribute("aria-label"), () => follow.click());
    button.classList.add("follow");
    const caption = document.createElement("span");
    caption.textContent = "Follow";
    button.append(caption);
    follow.remove();
  }
  for (const [i, line] of lines.entries()) {
    const row = details[i],
      label = row.querySelector(".reference-pair-label");
    if (!label) continue;
    const to = line.basis === "contract" ? provided : origin;
    press(label, "fact", "Read " + label.textContent + " · " + to.nodeId, () => connect(to, line));
    const world = row.querySelector(".world-reference");
    if (world) world.title = world.getAttribute("aria-label");
  }
}
