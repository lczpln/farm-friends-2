/**
 * The project's drawn materials (art/materials/<id>.json, "drawn"), drawn at the project's density 2: the new art
 * pixels go to what a coarser tile could not hold: chipped stone corners, a thin mortar line, specks and a lit top
 * on each stone; shingles with grain and a rounded foot; planks and staves with long grain strokes and knots; bricks
 * with a lit arris; a trunk's bark in plates and furrows. Joints stay where the density-1 tiles had them (x 2), so
 * every piece keeps its courses.
 * Usage: pnpm exec tsx tools/materials/drawn-materials.ts
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { isMain } from '../lib/cli'
import { ART_DIR, JSON_INDENT } from '../lib/paths'
import { type JsonValue, pyJson } from '../lib/pyJson'
import { PyRandom } from '../lib/pyRandom'

type Legend = Readonly<Record<string, string>>
type Grid = string[][]

const WOOD: Legend = { L: '@madeira+1', m: '@madeira', d: '@madeira-1', k: '@madeira-3', j: '@madeira-3' }
const WOOD_DARK: Legend = {
  L: '@madeira-escura',
  m: '@madeira-escura-1',
  d: '@madeira-escura-2',
  k: '@madeira-escura-3',
  j: '@madeira-escura-3',
}
const STONE: Legend = { l: '@pedra+3', L: '@pedra+2', p: '@pedra+1', d: '@pedra', j: '@pedra-3' }
const ROOF: Legend = { l: '@telhado+2', m: '@telhado+1', s: '@telhado', j: '@telhado-3' }
const BARK: Legend = {
  H: '@madeira-escura+2',
  L: '@madeira-escura+1',
  m: '@madeira-escura',
  d: '@madeira-escura-1',
  k: '@madeira-escura-2',
  j: '@madeira-escura-3',
}
const BRICK: Legend = { l: '@tijolo+2', L: '@tijolo+1', b: '@tijolo', d: '@tijolo-1', j: '@tijolo-3' }

/** Materials the density-1 project did not have: made from this skeleton when their file is missing. */
const NEW: Readonly<Record<string, JsonValue>> = {
  casca: {
    id: 'casca',
    label: 'Casca de árvore',
    size: [128, 256],
    groups: ['intensity', 'base', 'palette'],
    defaults: { color: '@madeira-escura', amplitude: 0.05 },
    ops: [],
    drawn: { legend: {}, rows: [], mix: 0.5 },
    surface: 'bark',
  },
}

/** Python's % (the result takes the divisor's sign): tiles wrap at their edges. */
const mod = (a: number, n: number): number => ((a % n) + n) % n
const grid = (w: number, h: number, fill: string): Grid =>
  Array.from({ length: h }, () => new Array<string>(w).fill(fill))
const out = (g: Grid): string[] => g.map((r) => r.join(''))

function write(id: string, legend: Legend, rows: string[], variants?: string[][]): void {
  const path = join(ART_DIR, 'materials', `${id}.json`)
  const m = JSON.parse(existsSync(path) ? readFileSync(path, 'utf8') : JSON.stringify(NEW[id])) as Record<
    string,
    JsonValue
  >
  const drawn = m.drawn as Record<string, JsonValue>
  const used = new Set([...rows, ...(variants ?? []).flat()].join(''))
  drawn.legend = Object.fromEntries(Object.entries(legend).filter(([k]) => used.has(k)))
  drawn.rows = rows
  if (variants) drawn.variants = variants
  else delete drawn.variants
  writeFileSync(path, pyJson(m, JSON_INDENT) + '\n')
  console.log('wrote', id, `${rows[0]!.length}x${rows.length}`, variants ? `+${variants.length} variants` : '')
}

/** 32 x 16: two courses of stones, joints where the density-1 tile had them (x 2), one art px of mortar. */
function stones(seed: number): string[] {
  const rnd = new PyRandom(seed)
  const W = 32
  const g = grid(W, 16, 'j')
  const courses = [
    [
      0,
      [
        [0, 15],
        [16, 31],
      ],
    ],
    [
      8,
      [
        [-8, 7],
        [8, 23],
        [24, 39],
      ],
    ],
  ] as const
  for (const [top, spans] of courses) {
    for (const [x0, x1] of spans) {
      const last = x1 - x0 - 1
      for (let i = 0; i < 7; i++) {
        for (let j = 0; j <= last; j++) {
          const X = mod(x0 + j, W)
          if ((i === 0 || i === 6) && (j === 0 || j === last)) continue // chipped corners
          if (rnd.random() < 0.03 && i === 6) continue // a nick in the foot
          let t = 'p'
          if (i === 0) t = 'l'
          else if (i === 1 && rnd.random() < 0.5) t = 'L'
          else if (i === 6 || j === last) t = 'd'
          else if (j === 0) t = 'L'
          else if (rnd.random() < 0.12) t = 'd'
          else if (rnd.random() < 0.05) t = 'L'
          g[top + i]![X] = t
        }
      }
    }
  }
  return out(g)
}

/** 36 x 28: two courses of shingles, offset; grain streaks, a lit top, a dark rounded foot. */
function shingles(seed: number): string[] {
  const rnd = new PyRandom(seed)
  const W = 36
  const g = grid(W, 28, 'j')
  for (const [top, off] of [
    [0, 0],
    [14, 9],
  ] as const) {
    for (let k = 0; k < 2; k++) {
      const x0 = off + k * 18
      const streaks = new Set([rnd.randrange(3, 14), rnd.randrange(3, 14)])
      for (let i = 0; i < 13; i++) {
        for (let j = 0; j < 17; j++) {
          if (i >= 11 && (j === 0 || j === 16)) continue // rounded foot
          let t = 'm'
          if (i < 2) t = 'l'
          else if (i >= 11) t = 's'
          else if (i === 10) t = j % 2 ? 's' : 'm'
          else if (streaks.has(j) && i >= 3 && i <= 9) t = 's'
          else if (j === 16) t = 's'
          else if (j === 0) t = 'l'
          g[top + i]![mod(x0 + j, W)] = t
        }
      }
    }
  }
  return out(g)
}

/** Long thin grain strokes along a board (rows top+1 .. top+h-2). */
function grain(g: Grid, rnd: PyRandom, top: number, h: number, W: number, n = 4, lo = 6, hi = 16): void {
  for (let s = 0; s < n; s++) {
    const y = top + rnd.randrange(1, h - 1)
    const x0 = rnd.randrange(0, W)
    const length = rnd.randrange(lo, hi)
    for (let k = 0; k < length; k++) {
      const x = mod(x0 + k, W)
      if (g[y]![x] === 'm') g[y]![x] = 'd'
    }
  }
}

/** A knot: a dark eye with a lit rim, somewhere on the board, away from the butt joints. */
function knot(g: Grid, rnd: PyRandom, top: number, h: number, W: number, avoid: readonly number[]): void {
  let kx = 0
  for (let tries = 0; tries < 20; tries++) {
    kx = rnd.randrange(3, W - 4)
    if (avoid.every((a) => Math.abs(kx - a) > 3)) break
  }
  const ky = top + Math.floor(h / 2)
  const eye = [
    [0, 0, 'k'],
    [1, 0, 'k'],
    [-1, 0, 'd'],
    [2, 0, 'd'],
    [0, -1, 'd'],
    [1, -1, 'L'],
    [0, 1, 'd'],
    [1, 1, 'd'],
  ] as const
  for (const [dx, dy, t] of eye) {
    const y = ky + dy
    const x = mod(kx + dx, W)
    if (y >= top && y < top + h && g[y]![x] !== 'j') g[y]![x] = t
  }
}

/** 48 x 16: two rows of planks 7 art px tall and a joint, butt joints where the density-1 tile had them (x 2). */
function planks(seed: number, butts: readonly (number | null)[], knots = true): string[] {
  const rnd = new PyRandom(seed)
  const W = 48
  const g = grid(W, 16, 'j')
  ;[0, 8].forEach((top, row) => {
    const butt = butts[row] ?? null
    for (let i = 0; i < 7; i++) {
      for (let x = 0; x < W; x++) {
        if (butt !== null && x === butt) continue
        g[top + i]![x] = i === 0 ? 'L' : i === 6 ? 'd' : 'm'
      }
    }
    grain(g, rnd, top, 7, W)
    if (knots && rnd.random() < 0.7) knot(g, rnd, top, 7, W, butt ? [butt] : [])
  })
  return out(g)
}

/** 48 x 12: floor boards 5 art px and a joint, a butt joint on the second (the density-1 tile's, x 2). */
function boards(seed: number): string[] {
  const rnd = new PyRandom(seed)
  const W = 48
  const g = grid(W, 12, 'j')
  for (const [top, butt] of [
    [0, null],
    [6, 27],
  ] as const) {
    for (let i = 0; i < 5; i++) {
      for (let x = 0; x < W; x++) {
        if (butt !== null && x === butt) continue
        g[top + i]![x] = i === 0 ? 'L' : i === 4 ? 'd' : 'm'
      }
    }
    grain(g, rnd, top, 5, W, 3)
  }
  return out(g)
}

/** 10 x 24: one barrel stave: lit left edge, grain running down, a dark right edge and the joint. */
function staves(seed: number): string[] {
  const rnd = new PyRandom(seed)
  const H = 24
  const g = grid(10, H, 'm')
  for (let y = 0; y < H; y++) {
    const r = g[y]!
    r[0] = 'L'
    r[1] = y % 5 ? 'L' : 'm'
    r[7] = 'd'
    r[8] = 'j'
    r[9] = 'j'
  }
  for (let s = 0; s < 3; s++) {
    const x = rnd.randrange(2, 7)
    const y0 = rnd.randrange(0, H)
    const n = rnd.randrange(5, 12)
    for (let k = 0; k < n; k++) g[mod(y0 + k, H)]![x] = 'd'
  }
  return out(g)
}

/**
 * 16 x 32: a trunk's bark in vertical plates between dark furrows that wander a pixel left and right; each plate lit
 * on its left edge (the light's side), dark on its right, broken across here and there by a crack whose lower lip
 * catches the light (the ladder of an oak's bark).
 */
function bark(seed: number): string[] {
  const rnd = new PyRandom(seed)
  const W = 16
  const H = 32
  /** the last rows bring each furrow back to its column, so the tile meets itself at the seam */
  const SEAM_ROWS = 4
  const g = grid(W, H, 'm')
  const furrows: number[][] = []
  for (const x0 of [0, 8]) {
    const xs: number[] = []
    let x = x0
    for (let y = 0; y < H; y++) {
      if (y < H - SEAM_ROWS && rnd.random() < 0.25) x = Math.max(x0 - 1, Math.min(x0 + 1, x + rnd.choice([-1, 1])))
      else if (y >= H - SEAM_ROWS && x !== x0) x += x < x0 ? 1 : -1
      xs.push(mod(x, W))
    }
    furrows.push(xs)
  }
  for (let y = 0; y < H; y++) {
    const r = g[y]!
    const cols = [furrows[0]![y]!, furrows[1]![y]!]
    for (const x of cols) {
      r[x] = 'j'
      r[mod(x - 1, W)] = r[mod(x - 1, W)] !== 'j' ? 'k' : 'j'
      r[mod(x + 1, W)] = 'H'
      r[mod(x + 2, W)] = 'L'
      if (r[mod(x - 2, W)] === 'm') r[mod(x - 2, W)] = 'd'
    }
    for (const x of cols) {
      // mid-plate grain: a darker stroke now and then
      if (rnd.random() < 0.3 && r[mod(x + 4, W)] === 'm') r[mod(x + 4, W)] = 'd'
    }
  }
  for (const left of [0, 1]) {
    // cracks across each plate, two per plate per tile, a lit lip under each
    for (let c = 0; c < 2; c++) {
      const y = rnd.randrange(1, H - 2)
      const x0 = furrows[left]![y]! + 1
      const x1 = left === 0 ? furrows[1]![y]! - 1 : furrows[0]![y]! - 1 + W
      for (let x = x0; x < x1; x++) {
        const X = mod(x, W)
        if (g[y]![X] !== 'j') g[y]![X] = 'k'
        const below = g[mod(y + 1, H)]!
        if (below[X] !== 'j' && below[X] !== 'k') below[X] = x < Math.floor((x0 + x1) / 2) ? 'H' : 'L'
      }
    }
  }
  return out(g)
}

/** 24 x 12: two courses of bricks 5 art px tall and a joint, head joints where the density-1 tile had them (x 2). */
function bricks(seed: number): string[] {
  const rnd = new PyRandom(seed)
  const W = 24
  const g = grid(W, 12, 'j')
  for (const [top, heads] of [
    [0, [10, 22]],
    [6, [4, 16]],
  ] as const) {
    const joint = new Set(heads.flatMap((hx) => [hx, hx + 1]))
    for (let i = 0; i < 5; i++) {
      for (let x = 0; x < W; x++) {
        if (joint.has(x)) continue
        let t = 'b'
        if (i === 0) t = 'l'
        else if (i === 1) t = rnd.random() < 0.6 ? 'L' : 'b'
        else if (i === 4) t = 'd'
        else if (rnd.random() < 0.1) t = 'd'
        g[top + i]![x] = t
      }
    }
    for (const hx of heads) {
      // the arris beside each head joint: lit on the left of a brick, dark on its right
      for (let i = 1; i < 5; i++) {
        g[top + i]![mod(hx + 2, W)] = i < 4 ? 'L' : 'b'
        g[top + i]![mod(hx - 1, W)] = 'd'
      }
    }
  }
  return out(g)
}

/** A butt joint on the second row only; the variant has none. */
const BUTT_SECOND = [null, 23] as const
const NO_BUTTS = [null, null] as const
const BOARD_WOOD: Legend = { ...WOOD, j: '@madeira-1' }

if (isMain(import.meta.url)) {
  write('pedra-base', STONE, stones(3))
  write('pedra-kit', STONE, stones(4))
  write('telha', ROOF, shingles(5))
  write('telha-kit', ROOF, shingles(6))
  write('tabuas', WOOD, planks(7, BUTT_SECOND), [planks(8, NO_BUTTS)])
  write('tabuas-kit', WOOD, planks(9, BUTT_SECOND), [planks(10, NO_BUTTS)])
  write('painel-tabua', WOOD, planks(11, BUTT_SECOND), [planks(12, NO_BUTTS)])
  write('encaixe', WOOD_DARK, planks(13, BUTT_SECOND, false), [planks(14, NO_BUTTS, false)])
  write('assoalho', BOARD_WOOD, boards(15))
  write('madeira-kit', BOARD_WOOD, boards(16))
  write('aduelas', WOOD, staves(17))
  write('tijolo-chamine', BRICK, bricks(18))
  write('casca', BARK, bark(19), [bark(20)])
}
