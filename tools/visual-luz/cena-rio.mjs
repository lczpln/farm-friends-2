// Test scene for the soft-light experiment: a river with stone banks, trees and grass, laid as the game lays it
// (iso corner tiles of a tileset, pieces sorted by their foot), cropped to the phone column (180 x 320 art px).
// usage: node cena-rio.mjs <asset-atelier dir> <art project dir> <out.png> [--tileset chao-rio] [--frame n] [--layers dir]
// --layers writes ground.png, shadows.png, pieces.png and water-mask.png (art px) so a runtime pass can be tried on them.
import { writeFileSync, mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const args = process.argv.slice(2),
  flag = (k, d) => {
    const i = args.indexOf(`--${k}`)
    if (i < 0) return d
    const v = args[i + 1]
    args.splice(i, 2)
    return v
  }
const TILESET = flag('tileset', 'chao-rio'),
  FRAME = +flag('frame', 0),
  LAYERS = flag('layers', null)
const [atelier, dir, out] = args.map((a) => resolve(a))
const imp = (p) => import(pathToFileURL(join(atelier, p)).href)
const { loadProject, renderTilesetOf, envOf, toPng } = await imp('node/project.mjs')
const { renderPiece } = await imp('engine/piece.mjs')
const { upscale } = await imp('engine/render.mjs')

const MAP = 30,
  VIEW = [180, 320]
const P = loadProject(dir),
  env = envOf(P),
  ts = P.tilesets.get(TILESET)
const r = renderTilesetOf(P, TILESET, { frame: FRAME }),
  [tw, th] = r.tile,
  T = ts.terrains.map((t) => t.id)
const WATER = T.indexOf('agua'),
  MUD = T.indexOf('terra'),
  GRASS = T.indexOf('grama')

// the river: a band along the screen's vertical (p = q in cells), wandering
let seed = 7
const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280
const sideOf = (x, y) => x - y - (2.6 * Math.sin((x + y) * 0.22) + 1.2 * Math.sin((x + y) * 0.57 + 1))
const V = []
for (let y = 0; y <= MAP; y++) {
  V.push([])
  for (let x = 0; x <= MAP; x++) {
    const d = Math.abs(sideOf(x, y))
    V[y].push(d < 2.2 ? WATER : d < 4.4 ? MUD : GRASS)
  }
}
for (let changed = true; changed;) {
  changed = false
  for (let y = 0; y < MAP; y++)
    for (let x = 0; x < MAP; x++) {
      const q = [
          [y, x],
          [y, x + 1],
          [y + 1, x],
          [y + 1, x + 1],
        ],
        v = q.map(([a, b]) => V[a][b]),
        lo = Math.min(...v),
        hi = Math.max(...v)
      for (const [a, b] of q)
        if (V[a][b] !== lo && V[a][b] !== hi) {
          V[a][b] = lo
          changed = true
        }
    }
}

const W = MAP * tw,
  H = MAP * th,
  CORNER = [1, 2, 4, 8]
const ground = new Uint8ClampedArray(W * H * 4),
  water = new Uint8ClampedArray(W * H * 4)
const screenOf = (x, y) => [((x - y + MAP) * tw) / 2, ((x + y) * th) / 2] // a map point (cells) -> art px
for (let y = 0; y < MAP; y++)
  for (let x = 0; x < MAP; x++) {
    const c = [V[y][x], V[y][x + 1], V[y + 1][x], V[y + 1][x + 1]],
      lo = Math.min(...c),
      hi = Math.max(...c)
    const at = (q) => q.at[0] === x % r.period && q.at[1] === y % r.period
    const tile =
      lo === hi
        ? r.tiles.find((q) => !q.state && q.terrain === T[lo] && at(q))
        : r.tiles.find(
            (q) =>
              !q.state &&
              q.pair &&
              q.pair[0] === T[lo] &&
              q.pair[1] === T[hi] &&
              q.mask === c.reduce((m, v, k) => m | (v === hi ? CORNER[k] : 0), 0) &&
              at(q),
          )
    const [X0, Y0] = screenOf(x, y)
    for (let j = 0; j < th; j++)
      for (let i = 0; i < tw; i++) {
        const s = ((tile.row * th + j) * r.w + tile.col * tw + i) * 4
        if (!r.data[s + 3]) continue
        const X = X0 - tw / 2 + i,
          Y = Y0 + j
        if (X < 0 || Y < 0 || X >= W || Y >= H) continue
        ground.set(r.data.subarray(s, s + 4), (Y * W + X) * 4)
      }
    // the water mask: cells whose corners are water, filled by the corners' share (a runtime pass reads it)
    const share = c.filter((v) => v === WATER).length / 4
    if (share)
      for (let j = 0; j < th; j++)
        for (let i = 0; i < tw; i++) {
          const X = X0 - tw / 2 + i,
            Y = Y0 + j
          if (X < 0 || Y < 0 || X >= W || Y >= H) continue
          const u = (i + 0.5 - tw / 2) / (tw / 2),
            v = (j + 0.5) / (th / 2),
            a = (u + v) / 2,
            b = (v - u) / 2
          if (a < 0 || a >= 1 || b < 0 || b >= 1) continue
          const k = (Y * W + X) * 4,
            w =
              (c[0] === WATER) * (1 - a) * (1 - b) +
              (c[1] === WATER) * a * (1 - b) +
              (c[2] === WATER) * (1 - a) * b +
              (c[3] === WATER) * a * b
          water[k] = water[k + 1] = water[k + 2] = 255
          water[k + 3] = Math.round(255 * w)
        }
  }

// what stands on the ground
const items = [],
  put = (piece, x, y, preset, values) => items.push({ piece, x, y, preset, values })
for (let t = 0.5; t < MAP * 2; t += 1.15)
  for (const side of [-1, 1]) {
    // stones along both banks, just past the mud
    if (rnd() < 0.25) continue
    const x0 = t / 2,
      y0 = t / 2
    let x = x0,
      y = y0
    for (let k = 0; k < 40 && Math.abs(sideOf(x, y) - side * 3.0) > 0.15; k++) {
      const e = sideOf(x, y) - side * 3.0
      x -= e * 0.25
      y += e * 0.25
    }
    if (x < 0 || y < 0 || x > MAP || y > MAP) continue
    const roll = rnd()
    put(roll < 0.08 ? 'rochedo' : 'rocha', x, y, roll < 0.08 ? undefined : roll < 0.65 ? 'Grande' : 'Pequena')
  }
const free = (x, y, m) => Math.abs(sideOf(x, y)) > m && items.every((q) => Math.hypot(q.x - x, q.y - y) > 1.1)
for (let n = 0; n < 120; n++) {
  const x = rnd() * MAP,
    y = rnd() * MAP
  if (!free(x, y, 6)) continue
  const k = rnd()
  put(k < 0.4 ? 'pinheiro' : k < 0.75 ? 'arvore' : 'arbusto', x, y)
}
for (let n = 0; n < 300; n++) {
  const x = rnd() * MAP,
    y = rnd() * MAP
  if (!free(x, y, 4.6)) continue
  const k = rnd()
  put(
    k < 0.45 ? 'tufo' : k < 0.7 ? 'florzinhas' : k < 0.85 ? 'mato' : 'pedrinhas',
    x,
    y,
    k < 0.85 && k >= 0.7 ? undefined : ['P', 'M', 'G'][Math.floor(rnd() * 3)],
  )
}

const cache = new Map(),
  spriteOf = (it) => {
    const key = JSON.stringify([it.piece, it.preset, it.values])
    if (!cache.has(key)) {
      const base = env.pieceState?.(it.piece) ?? {}
      cache.set(
        key,
        renderPiece(P.pieces.get(it.piece), { ...base, ...(it.preset ? { preset: it.preset, values: {} } : {}) }, env),
      )
    }
    return cache.get(key)
  }
const shadows = new Uint8ClampedArray(W * H * 4),
  pieces = new Uint8ClampedArray(W * H * 4)
const over = (dst, s, src, X0, Y0) => {
  for (let j = 0; j < s.h; j++)
    for (let i = 0; i < s.w; i++) {
      const k = (j * s.w + i) * 4,
        a = src[k + 3]
      if (!a) continue
      const X = X0 + i,
        Y = Y0 + j
      if (X < 0 || Y < 0 || X >= W || Y >= H) continue
      const d = (Y * W + X) * 4,
        f = a / 255,
        g = dst[d + 3] / 255,
        o = f + g * (1 - f)
      for (let c = 0; c < 3; c++) dst[d + c] = (src[k + c] * f + dst[d + c] * g * (1 - f)) / o
      dst[d + 3] = o * 255
    }
}
const SHADOW = [0x2b, 0x1b, 0x0c, Math.round(0.35 * 255)] // the game's SHADOW_COLOUR and SHADOW_ALPHA
const stamp = (s, X0, Y0) => {
  for (let j = 0; j < s.h; j++)
    for (let i = 0; i < s.w; i++) {
      if (s.shadow[(j * s.w + i) * 4 + 3] < 128) continue
      const X = X0 + i,
        Y = Y0 + j
      if (X < 0 || Y < 0 || X >= W || Y >= H) continue
      shadows.set(SHADOW, (Y * W + X) * 4)
    }
}
items.sort((a, b) => a.x + a.y - (b.x + b.y))
for (const it of items) {
  const s = spriteOf(it),
    [X, Y] = screenOf(it.x, it.y),
    X0 = Math.round(X - s.pivot[0]),
    Y0 = Math.round(Y - s.pivot[1])
  if (s.shadow) stamp(s, X0, Y0)
  over(pieces, s, s.data, X0, Y0)
}

// compose and crop to the phone column
const crop = (src) => {
  const [cw, ch] = VIEW,
    x0 = Math.round((W - cw) / 2),
    y0 = Math.round((H - ch) / 2),
    o = new Uint8ClampedArray(cw * ch * 4)
  for (let y = 0; y < ch; y++) o.set(src.subarray(((y0 + y) * W + x0) * 4, ((y0 + y) * W + x0 + cw) * 4), y * cw * 4)
  return { w: cw, h: ch, data: o }
}
const all = new Uint8ClampedArray(ground)
over(all, { w: W, h: H }, shadows, 0, 0)
over(all, { w: W, h: H }, pieces, 0, 0)
mkdirSync(join(out, '..'), { recursive: true })
writeFileSync(out, toPng(upscale(crop(all), 4)))
if (LAYERS) {
  mkdirSync(LAYERS, { recursive: true })
  for (const [n, d] of Object.entries({ ground, shadows, pieces, 'water-mask': water }))
    writeFileSync(join(LAYERS, `${n}.png`), toPng(crop(d)))
}
console.log(out, `${items.length} items, ${cache.size} sprites`)
