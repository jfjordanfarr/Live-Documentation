// Read the saved rectangles. A header is the full card width by its first 48 authored pixels.
for (const label of ['original','centered','with-pair']) {
  for (const [view, rows] of Object.entries(require('./' + label + '.json'))) {
    const bottom = view.endsWith('390') ? 716 : view.endsWith('1280') ? 730 : 830
    let pair = 0, both = 0, title = 0
    for (const [step, scale, [x, y, w, h], boxes] of rows) {
      const visible = ([left, top, width, height], extent = height) =>
        left >= x && left + width <= x + w && top >= y + h && top + Math.min(extent, height) <= bottom
      const head = box => visible(box, 48 * scale)
      const current = boxes[step - 1], last = boxes[step - 2]
      if (head(current)) ++title
      if (!last) continue
      if (head(current) && head(last)) ++pair
      if (visible(current) && visible(last)) ++both
    }
    console.log(label, view, title+'/'+rows.length, pair+'/'+(rows.length-1), both+'/'+(rows.length-1))
  }
}
