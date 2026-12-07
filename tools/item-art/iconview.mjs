// usage: node iconview.mjs <atelier> <project> <out.png> <prefix or id,...> [zoom]
// Renders the chosen icons on wood slots, in a row of up to 10, for a quick look.
import { writeFileSync } from 'node:fs'
const [atelier, proj, out, sel, zArg] = process.argv.slice(2),
  Z = Number(zArg ?? 6)
const { loadProject, envOf } = await import(atelier + '/node/project.mjs')
const { renderIcon } = await import(atelier + '/engine/icon.mjs')
const { encodePngSmall } = await import(atelier + '/node/png.mjs')
const P = loadProject(proj),
  env = envOf(P),
  keys = sel.split(',')
const ids = [...P.icons.keys()]
  .filter((id) => keys.some((k) => id === k || (k.endsWith('*') && id.startsWith(k.slice(0, -1)))))
  .sort()
const COLS = Math.min(10, ids.length),
  CELL = Math.max(...ids.map((id) => P.icons.get(id).size ?? 16)) + 4,
  rows = Math.ceil(ids.length / COLS),
  W = COLS * CELL * Z,
  H = rows * CELL * Z
const img = new Uint8ClampedArray(W * H * 4)
for (let i = 0; i < W * H; i++) img.set([40, 34, 40, 255], i * 4)
ids.forEach((id, n) => {
  const r = renderIcon(P.icons.get(id), env),
    cx = (n % COLS) * CELL,
    cy = Math.floor(n / COLS) * CELL
  for (let y = 0; y < CELL - 2; y++)
    for (let x = 0; x < CELL - 2; x++) {
      const wood = y % 6 === 5 ? [120, 62, 36] : [168, 92, 52]
      for (let b = 0; b < Z; b++)
        for (let a = 0; a < Z; a++) img.set([...wood, 255], (((cy + y + 1) * Z + b) * W + (cx + x + 1) * Z + a) * 4)
    }
  for (let y = 0; y < r.h; y++)
    for (let x = 0; x < r.w; x++) {
      const s = (y * r.w + x) * 4
      if (!r.data[s + 3]) continue
      for (let b = 0; b < Z; b++)
        for (let a = 0; a < Z; a++)
          img.set(r.data.subarray(s, s + 4), (((cy + y + 2) * Z + b) * W + (cx + x + 2) * Z + a) * 4)
    }
})
writeFileSync(out, encodePngSmall(W, H, img))
console.log(out, ids.join(' '))
