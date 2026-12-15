/** Point to the published claim in the Reader. A file import only establishes a dependency. */
function pointToFact(target, line, to) {
  const body = document.querySelector("#detail-panel.visible #detail-body");
  if (!body) return;
  const section = [...body.querySelectorAll("[data-reader-symbol]")].find(
    (el) => el.dataset.readerSymbol === target.symbol,
  );
  const linksToTarget = (box) =>
    [...box.querySelectorAll("a[data-node-id]")].some(
      (a) => a.dataset.nodeId === line.to && (!to || a.dataset.symbol === to),
    );
  let found;
  if (line.basis === "contract") {
    const matches = [...(section?.querySelectorAll(".reader-symbol-fact--opening code") ?? [])].filter(
      (c) => line.label === c.textContent || line.label.endsWith("." + c.textContent),
    );
    if (matches.length === 1) found = matches[0].closest(".reader-symbol-fact");
  } else if (line.basis === "configuration") {
    const matches = [...(section?.querySelectorAll("p") ?? [])].filter(linksToTarget);
    if (matches.length === 1) found = matches[0];
  } else if (line.kind === "parameter" || line.kind === "returns") {
    const facts = [...(section?.querySelectorAll(".reader-symbol-fact") ?? [])];
    const fact = facts.find(
      (el) => el.querySelector("dt").textContent === (line.kind === "parameter" ? "Parameters" : "Returns"),
    );
    if (fact && linksToTarget(fact)) {
      const exact =
        line.parameter && [...fact.querySelectorAll("code")].filter((c) => c.textContent === line.parameter);
      found = exact?.length === 1 ? exact[0] : fact;
    }
  } else if (line.kind === "import") {
    const entries = [...body.querySelectorAll(".dep-item")].filter(linksToTarget);
    const exact = entries.filter((e) =>
      [...e.querySelectorAll("a[data-node-id]")].some((a) => a.dataset.symbol === to),
    );
    if (exact.length === 1) found = exact[0];
    else if (entries.length === 1 && !line.toSymbol) found = entries[0];
  }
  pointToRow(body, found);
}
function pointToRow(body, found) {
  if (!found) return;
  found.classList.add("wire-evidence");
  found.tabIndex = -1;
  body.scrollTop += found.getBoundingClientRect().top - body.getBoundingClientRect().top - 100;
  found.focus({ preventScroll: true });
}

/** The scan includes the authored board only when its bundled copy matches. Identify a unique list item. */
function pointToDeclaration(line) {
  const body = document.querySelector("#detail-panel.visible #detail-body");
  if (!body) return;
  const names = [line.from, line.to, line.door?.name, line.over].filter(Boolean);
  const matches = [...body.querySelectorAll("li")].filter((li) => {
    const code = [...li.querySelectorAll("code")];
    return names.length === code.length && code.every((c, i) => c.textContent === names[i]);
  });
  if (matches.length === 1) pointToRow(body, matches[0]);
}
