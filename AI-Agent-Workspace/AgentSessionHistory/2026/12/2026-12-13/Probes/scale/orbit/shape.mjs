// Compare equal boxes against two shells sized for the same set of offers.
// Put any shorter rows at the top of each face. Opposite faces differ by at most one.
export function shell(n, mode) {
  const tiers = n <= 8 ? 1 : Math.round(Math.sqrt(n / 5.6))
  const facets = n <= 2 ? 4 : n <= 8 ? n : Math.max(3, Math.ceil(n / (tiers * 4)))
  const sides = mode === "radial" ? facets : 4
  const columns = Math.ceil(n / (tiers * sides))
  const width = mode === "fixed" ? 5.84 : Math.max(2 * 1.02 * Math.tan(Math.PI / sides), columns * .28)
  const radius = width / (2 * Math.sin(Math.PI / sides)), inset = radius * Math.cos(Math.PI / sides)
  const height = mode === "fixed" ? 3.45 : n === 0 ? .22 : Math.max(.72, .26 * tiers + .25)
  const panes = []
  for (let face = 0; face < sides; face++) {
    const total = Math.round((face+1)*n/sides) - Math.round(face*n/sides)
    const dy = (height - .13) / tiers
    const size = Math.min(.41, width / (columns + .16) * .79, dy * .79)
    for (let row = 0; row < tiers; row++) {
      const count = Math.floor(total / tiers) + Number(row < total % tiers)
      for (let j = 0; j < count; j++) {
        panes.push({face, y: .065 + (row+.5)*dy, x: ((j+.5)/count-.5)*width, size})
      }
    }
  }
  return {height, sides, tiers, width, radius, inset, panes}
}

// Transpose the same manifest × label table without changing its weight.
// Each column has the same cross-section, each pair the same depth.
export function columns(labels, group) {
  if (group === "labels") return labels
  const paths = new Map()
  for (const label of labels) {
    for (const name of label.paths) {
      if (!paths.has(name)) paths.set(name, {name, kind:"manifest", paths:[], assemblies:0})
      const file = paths.get(name)
      file.paths.push(label.name)
      if (label.kind === "assembly") file.assemblies++
    }
  }
  return Array.from(paths.values())
}

// Pack the longest columns nearest the centre. A hexagon fits within the
// nearest six neighbours at this pitch. Sorting by squared distance fills a disk.
export const barRadius = .181
export const unit = .087
export function foundation(items) {
  const places = []
  const step = .36, bound = Math.ceil(Math.sqrt(items.length))
  for (let z = -bound; z <= bound; z++) {
    for (let x = -bound; x <= bound; x++) {
      const a = x + .5*z, b = z*Math.sqrt(.75)
      places.push({x:a*step, z:b*step, d:x*x+x*z+z*z, angle:Math.atan2(b,a)})
    }
  }
  places.sort((a,b) => a.d-b.d || a.angle-b.angle)
  return [...items].sort((a,b) => b.paths.length-a.paths.length).map((item,i) => {
    const {x,z} = places[i]
    const assemblies = item.assemblies ?? (item.kind === "assembly" ? item.paths.length : 0)
    return {item, x, z, assemblies, packages:item.paths.length-assemblies}
  })
}
