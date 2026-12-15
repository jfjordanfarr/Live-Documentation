/** Remember the single pinned wire in a 2D address. Restore only if the drawing still contains its exact claim. */
export function bookmark(path: string, edit: (a: string, b: string) => void) {
  if (path.endsWith("/compressed-url-state.ts")) {
    const put = "if (snapshot.reference) payload.ref = snapshot.reference;";
    const get = '...(typeof payload.ref === "string" && payload.ref ? { reference: payload.ref } : {}),';
    edit(
      put,
      put +
        " if(snapshot.wire && snapshot.view==='map' && snapshot.perspective==='2d') payload.wire = snapshot.wire;",
    );
    edit(get, get + " ...(typeof payload.wire==='string' && payload.wire ? {wire:payload.wire}:{}),");
  }
  if (path.endsWith("/client/index.ts")) {
    const begin = "  let pathReference = initialExploration.reference;";
    edit(
      begin,
      begin +
        `
     window.day.pendingWire=initialExploration.wire;
     window.day.wireChanged=()=>{
       if(state.view==="map" && state.perspective==="2d" && !shownMoment) {
         try {writeUrlState(explorationSnapshot());}catch{}
       }
     };`,
    );
    const ref = "    pathReference = exploration.reference;";
    edit(
      ref,
      ref +
        " window.day.pendingWire = view==='map' && perspective==='2d' && !exploration.commit ? exploration.wire : undefined;",
    );
    const active = "      ...(pathReference ? { reference: pathReference } : {}),";
    edit(
      active,
      active +
        `
       wire: state.view==="map" && state.perspective==="2d" && !shownMoment ?
         (window.day.pendingWire ?? document.querySelector("#view-map .wire-answer.pinned:not([hidden])")?._bookmark) : undefined,`,
    );
    const render = "  function renderRestoredView(): void {";
    edit(render, render + "\n    requestAnimationFrame(()=>window.day.restoreWire?.());");
  }
  if (path.endsWith("/wire-answers.ts")) {
    const mount = "    host.view.append(this.hand, this.panel);";
    edit(
      mount,
      mount +
        `
      window.day.restoreWire=()=>{
        const id=window.day.pendingWire;
        if(!id||!this.host.enabled()||!this.host.referencesFor||!this.host.view.classList.contains("active"))return;
        const all=this.host.overlay.querySelectorAll(".wire-band:not(.run-band)");
        if(!all.length)return;
        const matched=[...all].filter(band=>{
          const answer=answerOf(band);
          if(!answer || answer.words.references!==1)return false;
          const refs=wireReferences(answer.carries,this.host.referencesFor).flat();
          return refs.length===1 && keyForTrip(refs[0])===id;
        });
        window.day.pendingWire=undefined;
        if(matched.length===1)this.show(matched[0],this.anchorOfBand(matched[0]),true,false);
      };`,
    );
    const redraw = "  redrawn(): void {";
    edit(redraw, redraw + "\n    window.day.restoreWire?.();");
    edit(
      "private show(band: SVGElement, anchor: Anchor, pinned: boolean)",
      "private show(band: SVGElement, anchor: Anchor, pinned: boolean, save=true)",
    );
    const placed = "    this.place(anchor);";
    edit(placed, placed + " if(pinned && save)window.day.wireChanged();");
    edit(
      "    this.panel.replaceChildren(body);",
      "    this.panel._bookmark=pinned && count===1 ? keyForTrip(pairs.flat()[0]) : undefined; this.panel.replaceChildren(body);",
    );
    const close = "  private dismissPin(): void {";
    edit(close, close + " queueMicrotask(()=>window.day.wireChanged());");
    const outside = "    else if (this.shown?.pinned) this.close();";
    edit(outside, "    else if (this.shown?.pinned){this.close();window.day.wireChanged();}");
  }
}
