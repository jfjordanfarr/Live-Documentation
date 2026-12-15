// Read the actual framebuffer immediately after drawing, with screen-space positions held still.
// A positive centroid is on the window side of the file. Measure RGB changes, not the body's baseline hue.
() => {
  const day = window.day,
    graph = day.graph,
    gl = graph.gpu.getContext();
  const w = gl.drawingBufferWidth,
    h = gl.drawingBufferHeight;
  const pose = day.state();
  const project = (p) => graph.graph2ScreenCoords(...p);
  const metrics = [];
  let maxShift = 0,
    unmatched = 0,
    leak = 0;
  const previous = day.uniforms.uFinish.value;
  const read = (mode) => {
    day.change("m", mode);
    const now = day.state();
    let mismatch = now.rows.length !== pose.rows.length;
    for (const row of now.rows) {
      const old = pose.rows.find((r) => r.id === row.id);
      if (!old) {
        mismatch = true;
        continue;
      }
      if (old.slot !== row.slot || old.opacity !== row.opacity) mismatch = true;
      maxShift = Math.max(maxShift, Math.hypot(old.x - row.x, old.y - row.y), Math.abs(old.rpx - row.rpx));
      if (row.slot > 0 && !now.windows[row.slot - 1]?.fileIds.includes(row.id)) unmatched++;
    }
    if (mismatch) throw Error("The view moved");
    const data = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, data);
    return data;
  };
  const plain = read(1);
  for (const mode of [0, 2, 3, 4]) {
    const data = read(mode);
    let globalPixels = 0;
    for (let i = 0; i < data.length; i += 4)
      if (data[i] !== plain[i] || data[i + 1] !== plain[i + 1] || data[i + 2] !== plain[i + 2])
        globalPixels++;
    if (!pose.windows.length && mode !== 0) leak += globalPixels;
    const rows = [];
    for (const row of pose.rows) {
      if (row.z <= 0 || row.rpx <= 2) continue;
      let { x, y, rpx: r } = row;
      // Use a short step toward the aperture. Projecting the aperture itself reverses the
      // screen bearing if it lies behind the camera, especially in the Glint close-up.
      const anchor =
        row.slot > 0
          ? project(row.p.map((v, i) => v + 0.001 * (pose.windows[row.slot - 1].anchor[i] - v)))
          : null;
      const ux = anchor ? anchor.x - x : 0,
        uy = anchor ? anchor.y - y : 0;
      const dx = ux / (Math.hypot(ux, uy) || 1),
        dy = uy / (Math.hypot(ux, uy) || 1);
      const rx = w / pose.size[0],
        ry = h / pose.size[1];
      let limbN = 0,
        limbSum = 0,
        limbToward = 0;
      let n = 0,
        sum = 0,
        behind = 0,
        position = 0,
        above = 0,
        peak = 0;
      for (let v = Math.max(0, Math.floor((y - r) * ry)); v < Math.min(h, (y + r) * ry); ++v)
        for (let u = Math.max(0, Math.floor((x - r) * rx)); u < Math.min(w, (x + r) * rx); ++u) {
          const qx = ((u + 0.5) / rx - x) / r,
            qy = ((v + 0.5) / ry - y) / r;
          if (qx * qx + qy * qy > 1) continue;
          const k = ((h - 1 - v) * w + u) * 4;
          const delta =
            Math.hypot(data[k] - plain[k], data[k + 1] - plain[k + 1], data[k + 2] - plain[k + 2]) /
            Math.sqrt(3);
          const alignment = dx * qx + dy * qy;
          if (qx * qx + qy * qy > 0.84) {
            limbN++;
            limbSum += delta;
            if (alignment > 0) limbToward += delta;
            continue;
          }
          sum += delta;
          if (alignment < 0) behind += delta;
          if (delta >= 16) above++;
          position += alignment * delta;
          peak = Math.max(delta, peak);
          n++;
        }
      if (n)
        rows.push({
          id: row.id,
          slot: row.slot,
          opacity: row.opacity,
          inside: row.inside,
          n,
          delta: sum / n,
          peak,
          share: above / n,
          limbMean: limbN ? limbSum / limbN : 0,
          limbFront: limbSum && anchor ? limbToward / limbSum : null,
          toward: sum && anchor ? position / sum : null,
          frontFraction: sum && anchor ? (sum - behind) / sum : null,
        });
    }
    metrics.push({ mode, globalPixels, rows });
  }
  day.change("m", previous);
  return { pose, metrics, maxShift, unmatched, leak };
}
