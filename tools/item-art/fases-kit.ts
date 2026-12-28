/**
 * Shared pieces of the crop stages drawn at density 2 (one canvas px = one art px): the soil mound every stage stands
 * on, the seed stage, sprouts, stalks, leaves placed by angle, small flowers. Each stage keeps its foot on the bottom
 * row, in the middle: the piece stands on the plot tile there.
 */
import type { Stage } from './crop-piece'
import { MOUND_FRONT, type MoundLook, heavedSoil } from './heaved-soil'
import { type Pt, ball, canvas, leaf, line, nudge, put, tiltedBall } from './icon-kit'
import type { Canvas } from './painter'

/** The soil mound: half its width and its height, in art px. */
export const MOUND_HALF_WIDTH = 7
const MOUND_HEIGHT = 3
/** The seed stage's canvas: a mound and its planting hole. */
const SEED_SIZE: Pt = [18, 6]

/** A stage from a canvas drawn in art px. */
export function stage(key: string, label: string, c: Canvas): Stage {
  despeckle(c)
  const [rows, legend] = c.rows()
  return [key, label, rows, legend, { own: true }]
}

/** A ripe root crop's stage: the plant over the raised soil that hides the root (heaved-soil.ts), on canvases of one
 *  size whose last MOUND_FRONT rows lie below the plant's foot. */
export function buriedStage(key: string, label: string, plant: Canvas, soil: Canvas): Stage {
  const [, , rows, legend] = stage(key, label, plant)
  const [soilRows, soilLegend] = soil.rows()
  return [key, label, rows, legend, { own: true, behind: { rows: soilRows, legend: soilLegend }, below: MOUND_FRONT }]
}

/** A ripe root crop's mound: half its width, its height, how far up it the plant leaves the soil (art px), its shape. */
export interface RipeMound {
  half: number
  height: number
  crown: number
  look: MoundLook
}

/** The ripe stage of a crop dug from the soil: `draw` paints the plant from its crown (cx, foot) on the mound. */
export function ripeUnderground(
  w: number,
  h: number,
  mound: RipeMound,
  draw: (c: Canvas, cx: number, foot: number) => void,
): Stage {
  const c = canvas(w, h)
  draw(c, w / 2, h - 1 - MOUND_FRONT - mound.crown)
  return buriedStage('maduro', 'Maduro', c, heavedSoil(w, h, mound.half, mound.height, mound.look))
}

/** A small mound of tilled soil at the foot (cx, the canvas's bottom row), lit from the upper left. */
export function mound(c: Canvas, cx: number, half = MOUND_HALF_WIDTH): void {
  const base = c.H - 1
  ball(c, cx, base + 0.5, half, MOUND_HEIGHT, 'terra-arada', { base: 1, range: 2, cut: (_x, y) => y > base })
  for (let x = cx - half + 2; x <= cx + half - 2; x += 3) nudge(c, x, base - 1, 1) // crumbs catch the light
}

/** The bare mound canvas of a seed-like stage, for a crop whose first stage is not a seed (a cutting). */
export function seedMound(): Canvas {
  const c = canvas(...SEED_SIZE)
  mound(c, SEED_SIZE[0] / 2, SEED_SIZE[0] / 2 - 1)
  return c
}

/** Where the seed stage's grains lie (each 2 px: lit, shaded), round the hole. */
const SEED_GRAINS: readonly Pt[] = [
  [12, 2],
  [5, 3],
  [11, 4],
]

/** The seed stage, shared by every crop sown from seed: a mound with the planting hole pressed in. */
export function seedStage(key = 'semente', label = 'Semente'): Stage {
  const c = seedMound()
  for (const [x, y, t] of [
    [8, 3, -3],
    [9, 3, -3],
    [10, 3, -2],
    [8, 2, -1],
    [9, 2, -2],
  ] as const)
    put(c, x, y, 'terra-arada', t)
  put(c, 7, 2, 'terra-arada', 3)
  // the seeds dropped beside the hole, lit on top
  for (const [x, y] of SEED_GRAINS) {
    put(c, x, y, 'palha', 1)
    put(c, x + 1, y, 'palha', -1)
  }
  return stage(key, label, c)
}

/** The planted tree seed's mound (#151): its canvas, the mound's half width and height, in art px. */
const TREE_MOUND = { size: [23, 16] as Pt, half: 8, height: 6 } as const
/** Clods of dug soil round the mound: where they lie (x, y from the bottom) and their radius. */
const TREE_MOUND_CLODS: readonly (readonly [x: number, up: number, r: number])[] = [
  [1, 0, 1.3],
  [21, 0, 1.2],
  [17, 0, 1.2],
]
/** The mound's value: its tone range from the lit upper left to the shaded base, and the dark line at its foot. */
const TREE_MOUND_LIGHT = { base: -2, range: 3, foot: -5 } as const
/** The dug ring of dark soil the mound sits in, flat on the grass: how much wider than the mound, its height, tone. */
const TREE_MOUND_RING = { grow: 2, ry: 2, tone: -4 } as const
/** The seedling out of the mound: its stem from the mound's top up, and its two seed leaves (stalk end to tip). */
const TREE_SPROUT = {
  stem: [
    [11, 11],
    [12, 5],
  ] as const,
  leaves: [
    [[12, 5], [6, 4], 3],
    [[12, 5], [18, 2], 3],
  ] as const,
} as const

/** The seed's top out of the hole: its middle (on the mound's crown, its lower half under the soil) and radii. */
const TREE_SEED_TIP = { at: [11, 10] as Pt, r: [3.2, 2.6] as Pt, tilt: -0.3 } as const
/** The darker soil ring round the seed's top: how much wider than the seed, and its tone. */
const TREE_SEED_RING = { grow: 1.2, tone: -4 } as const

/** The dug mound of a planted tree (terra, darker than the path, not the plot's tilled soil) with clods round it. */
function treeMound(c: Canvas): void {
  const base = c.H - 1
  // the dug ring first, so the mound covers its middle and only its rim shows: "dug here, will grow" (critic #150 r1)
  ball(c, c.W / 2, base - 1, TREE_MOUND.half + TREE_MOUND_RING.grow, TREE_MOUND_RING.ry, 'terra', {
    base: TREE_MOUND_RING.tone,
    range: 0,
  })
  ball(c, c.W / 2, base + 0.5, TREE_MOUND.half, TREE_MOUND.height, 'terra', {
    base: TREE_MOUND_LIGHT.base,
    range: TREE_MOUND_LIGHT.range,
    cut: (_x, y) => y > base,
  })
  // a dark line where the mound meets the grass, so it sits on the ground (critic #150 r1)
  for (let x = c.W / 2 - TREE_MOUND.half + 2; x <= c.W / 2 + TREE_MOUND.half - 2; x++) {
    put(c, x, base, 'terra', TREE_MOUND_LIGHT.foot)
  }
  for (const [x, up, r] of TREE_MOUND_CLODS) ball(c, x, base - up, r, r * 0.8, 'terra', { base: -1, range: 2 })
}

/**
 * A tree seed just planted on grass (#151, the first stage, 8 days left): the dug mound with the round dark top of
 * the seed showing in it, as on the seed packet's label.
 */
export function treeSeedMound(): Canvas {
  const [w, h] = TREE_MOUND.size
  const c = canvas(w, h)
  const { at, r, tilt } = TREE_SEED_TIP
  treeMound(c)
  // the seed's top half stays above the soil: the mound is laid over its lower half only
  // the hole's rim: a ring of darker soil round the seed, so its round top stands off the mound
  ball(c, at[0], at[1] + 1, r[0] + TREE_SEED_RING.grow, r[1] + TREE_SEED_RING.grow, 'terra', {
    base: TREE_SEED_RING.tone,
    range: 1,
    cut: (_x, y) => y < at[1] - 1 || y > at[1] + 2,
  })
  // the seed's top: two tones of brown and the packet's glint
  tiltedBall(c, at[0], at[1], r[0], r[1], tilt, 'madeira', {
    base: -3,
    range: 1,
    glint: ['palha', 2],
    cut: (_x, y) => y > at[1],
  })
  return c
}

/**
 * The planted tree's sprout (#151, 5 days left): the same mound with the seedling's first two green leaves out of
 * it, much smaller than the sapling it becomes.
 */
export function treeSprout(): Canvas {
  const [w, h] = TREE_MOUND.size
  const c = canvas(w, h)
  treeMound(c)
  const [from, to] = TREE_SPROUT.stem
  stem(c, from, to, 'grama', -1)
  for (const [a, b, width] of TREE_SPROUT.leaves) leaf(c, a, b, width, 'folha', { base: 1, shadow: 1 })
  return c
}

/** A stalk from `from` to `to`, two px thick, lit on its left. */
export function stalk(c: Canvas, from: Pt, to: Pt, family = 'grama', tone = 0): void {
  line(from, to, (x, y) => {
    put(c, x, y, family, tone)
    put(c, x + 1, y, family, tone - 2)
  })
}

/** A stake of raw wood, two px thick, from its foot to its top. */
export function stake(c: Canvas, from: Pt, to: Pt): void {
  line(from, to, (x, y) => {
    put(c, x, y, 'madeira', 1)
    put(c, x + 1, y, 'madeira', -2)
  })
}

/**
 * A long arching blade (corn, cane): from `at` toward `deg`, bending down by `droop` over its length, `width` px at
 * its base narrowing to a point, the upper edge lit.
 */
export function blade(
  c: Canvas,
  at: Pt,
  deg: number,
  len: number,
  droop: number,
  width: number,
  family: string,
  tone: number,
) {
  const a = (deg * Math.PI) / 180
  const steps = Math.ceil(len * 2)
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const x = at[0] + Math.cos(a) * len * t
    const y = at[1] + Math.sin(a) * len * t + droop * t * t
    const w = Math.max(1, Math.round(width * (1 - t * 0.8)))
    const rib = Math.floor(w / 2)
    for (let k = 0; k < w; k++) {
      const edge = k === 0 ? 1 : k === w - 1 && w > 2 ? -1 : 0 // the top edge catches the light, the underside is shaded
      put(c, x, y + k - rib, family, tone + edge + (k === rib && w > 2 && t < 0.85 ? 1 : 0))
    }
  }
}

/** A one px stem (a petiole, a runner, a branch). */
export function stem(c: Canvas, from: Pt, to: Pt, family = 'grama', tone = -1): void {
  line(from, to, (x, y) => put(c, x, y, family, tone))
}

/** The point `len` px from `at` toward `deg` degrees (0 right, -90 up). */
export function toward(at: Pt, deg: number, len: number): Pt {
  const a = (deg * Math.PI) / 180
  return [at[0] + Math.cos(a) * len, at[1] + Math.sin(a) * len]
}

export interface LeafAt {
  /** degrees, 0 right, -90 up */
  deg: number
  len: number
  width: number
  tone: number
  /** px of bare petiole before the blade */
  petiole?: number
}

/** Leaves fanned from one point, painted in the order given (back first). */
export function fan(
  c: Canvas,
  at: Pt,
  leaves: readonly LeafAt[],
  family = 'folha',
  o: { rib?: string; veins?: number; fullness?: number; stemFamily?: string } = {},
): void {
  for (const l of leaves) {
    const start = l.petiole ? toward(at, l.deg, l.petiole) : at
    if (l.petiole) stem(c, at, start, o.stemFamily ?? 'grama', l.tone - 1)
    leaf(c, start, toward(start, l.deg, l.len), l.width, family, {
      base: l.tone,
      rib: o.rib,
      veins: o.veins ?? 0,
      fullness: o.fullness ?? 0.6,
      shadow: 1,
    })
  }
}

/** The common sprout: a short stalk with two seed leaves, on a small mound. */
export function sprout(w = 14, h = 12, family = 'grama', leafSize = 4): Canvas {
  const c = canvas(w, h)
  const cx = Math.floor(w / 2)
  const top: Pt = [cx, h - 2 - leafSize]
  stalk(c, [cx, h - 2], top, family, 0)
  leaf(c, top, [top[0] - leafSize, top[1] - leafSize * 0.5], leafSize * 0.8, family, { base: 1, fullness: 0.5 })
  leaf(c, [top[0] + 1, top[1]], [top[0] + 1 + leafSize, top[1] - leafSize * 0.6], leafSize * 0.8, family, {
    base: 0,
    fullness: 0.5,
  })
  mound(c, cx, 5)
  return c
}

/** A five-petal flower 3 px across: petals in `petal`, a heart in `heart`. */
export function blossom(
  c: Canvas,
  x: number,
  y: number,
  petal = 'algodao',
  heart: readonly [string, number] = ['milho', 1],
) {
  for (const [dx, dy, t] of [
    [0, -1, 2],
    [-1, 0, 2],
    [1, 0, 0],
    [-1, 1, 1],
    [1, 1, -1],
  ] as const)
    put(c, x + dx, y + dy, petal, t)
  put(c, x, y, heart[0], heart[1])
}

/** The line `setOff` draws round what it lays. */
export const SET_OFF_LINE: readonly [string, number] = ['terra', -5]

/**
 * Lays what `draw` paints over the plant with a dark line round it, one px wide, only where it lies over the plant:
 * a fruit, a pod or a root stands off its leaves, and its free edge keeps the piece's own outline.
 */
export function setOff(c: Canvas, draw: (layer: Canvas) => void, line: readonly [string, number] = SET_OFF_LINE): void {
  const layer = canvas(c.W, c.H)
  draw(layer)
  const drawn = (x: number, y: number): boolean => layer.contains(x, y) && !!layer.px[y]![x]
  for (let y = 0; y < c.H; y++)
    for (let x = 0; x < c.W; x++) {
      const own = layer.px[y]![x]
      if (own) put(c, x, y, own[0], own[1])
      else if (c.px[y]![x] && (drawn(x - 1, y) || drawn(x + 1, y) || drawn(x, y - 1) || drawn(x, y + 1)))
        put(c, x, y, line[0], line[1])
    }
}

/** A tiny flower: two px, lit and shaded. */
export function bud(c: Canvas, x: number, y: number, family: string, tone = 1): void {
  put(c, x, y, family, tone)
  put(c, x + 1, y, family, tone - 1)
  put(c, x, y - 1, family, tone + 1)
}

/** A canvas with the plant drawn by `draw` around its foot (cx, bottom row), the mound laid over the stems. */
export function plant(w: number, h: number, draw: (c: Canvas, cx: number, foot: number) => void, half?: number) {
  const c = canvas(w, h)
  const cx = Math.floor(w / 2)
  draw(c, cx, h - 2)
  mound(c, cx, half)
  return c
}

/** How much shorter than the dome a leaf may reach (share of the radius). */
const BUSH_JITTER = 0.22
/** A steady 0..1 pick for leaf i of a ring. */
const jitter = (i: number, ring: number): number => (((i * 7 + Math.round(ring * 10) * 3) % 5) + 0.5) / 5

/** Whether leaf i is one of the few turned yellow on a ripening plant (about one in `every`). */
export const yellowing = (i: number, every = 3): boolean => (i * 5 + 2) % every === 0

export interface BushOptions {
  /** half width and height of the dome the leaf tips reach */
  rx: number
  ry: number
  /** leaves on the outer ring; the inner ring gets two fewer */
  leaves: number
  len: number
  width: number
  family?: string
  /** tone of a leaf from its place: u -1 (left) .. 1 (right), v 0 (outer ring) or 1 (inner) */
  tone?: (u: number, v: number) => number
  /** paint each leaf (default: a plain leaf blade with a rib); `i` counts the leaves, for picking a few */
  draw?: (c: Canvas, from: Pt, to: Pt, tone: number, i: number) => void
  rib?: string
  fullness?: number
  /** leaves low in front, over the stems at the foot (none by default) */
  front?: number
}

/**
 * A rounded bush of leaves on stems from the crown (cx, foot): an outer ring along a dome and an inner ring filling
 * its middle. Leaves are painted top first, so the lower (nearer) ones lie over them.
 */
export function bush(c: Canvas, cx: number, foot: number, o: BushOptions): void {
  const family = o.family ?? 'folha'
  const tone = o.tone ?? ((u, v) => (u < -0.3 ? 1 : u > 0.5 ? -1 : 0) + (v ? 1 : -1)) // the back ring in shade
  const crown: Pt = [cx, foot - 1]
  const spots: { from: Pt; to: Pt; t: number; i: number }[] = []
  for (const [ring, n, scale] of [
    [0, o.leaves, 1],
    [1, o.leaves - 2, 0.6],
  ] as const) {
    for (let i = 0; i < n; i++) {
      const a = Math.PI + (Math.PI * (i + 0.5)) / n // left to right over the top
      const u = Math.cos(a)
      // tips at uneven reach, so the silhouette shows single leaves instead of a smooth dome
      const reach = scale * (1 - BUSH_JITTER * jitter(i, scale))
      const tip: Pt = [cx + u * o.rx * reach, foot - 2 + Math.sin(a) * o.ry * reach - (ring ? o.ry * 0.25 : 0)]
      const along = Math.hypot(tip[0] - crown[0], tip[1] - crown[1]) || 1
      const back = Math.min(o.len, along * 0.8)
      const from: Pt = [tip[0] - ((tip[0] - crown[0]) / along) * back, tip[1] - ((tip[1] - crown[1]) / along) * back]
      spots.push({ from, to: tip, t: tone(u, ring), i: spots.length })
    }
  }
  // the front row: short leaves lying out from the foot, hiding the stems
  const front = o.front ?? 0
  for (let i = 0; i < front; i++) {
    const u = front === 1 ? 0 : -0.8 + (1.6 * i) / (front - 1)
    const to: Pt = [cx + u * o.rx * 0.85, foot - 1 - (1 - Math.abs(u)) * 2]
    const from: Pt = [cx + u * o.rx * 0.2, foot - 2]
    spots.push({ from, to, t: tone(u, 1) + 1, i: spots.length })
  }
  spots.sort((p, q) => Math.max(p.from[1], p.to[1]) - Math.max(q.from[1], q.to[1]))
  for (const s of spots) {
    if (o.draw) o.draw(c, s.from, s.to, s.t, s.i)
    else leaf(c, s.from, s.to, o.width, family, { base: s.t, rib: o.rib, fullness: o.fullness ?? 0.6, shadow: 1 })
  }
}

/** A three-part leaf (bean, strawberry): three leaflets fanned from the petiole's tip, plain (veins at this size
 *  only stripe them). */
export function trifoliate(c: Canvas, at: Pt, size: number, tone: number, turn = 0, family = 'folha'): void {
  for (const [deg, k] of [
    [-140, 0.9],
    [-40, 0.9],
    [-90, 1],
  ] as const) {
    leaf(c, at, toward(at, deg + turn, size * k), size * 0.85, family, {
      base: tone,
      rib: 'grama',
      fullness: 0.55,
      shadow: 1,
    })
  }
}

/** A hand-drawn template: rows of letters, each letter a [family, tone] of the legend, '.' empty. */
export interface Stamp {
  rows: readonly string[]
  legend: Readonly<Record<string, readonly [family: string, tone: number]>>
}

/** Lays a hand-drawn template with its top left at (x, y), mirrored left to right when `flip`. */
export function stamp(c: Canvas, s: Stamp, x: number, y: number, flip = false): void {
  s.rows.forEach((row, j) => {
    const w = row.length
    for (let i = 0; i < w; i++) {
      const ch = row[flip ? w - 1 - i : i]!
      const px = s.legend[ch]
      if (px) put(c, x + i, y + j, px[0], px[1])
    }
  })
}

/**
 * The hand pass a pixel artist does last: a pixel whose four neighbours are all painted but none in its own colour is
 * a speck; it takes the colour most of them share. Clusters of 2 px or more stay.
 */
export function despeckle(c: Canvas): void {
  const key = (p: readonly [string, number] | undefined) => (p ? `${p[0]}|${p[1]}` : '')
  const fixes: [number, number, readonly [string, number]][] = []
  for (let y = 1; y < c.H - 1; y++) {
    for (let x = 1; x < c.W - 1; x++) {
      const p = c.px[y]![x]
      if (!p) continue
      const around = [c.px[y - 1]![x], c.px[y + 1]![x], c.px[y]![x - 1], c.px[y]![x + 1]]
      if (around.some((q) => !q) || around.some((q) => key(q) === key(p))) continue
      const count = new Map<string, number>()
      for (const q of around) count.set(key(q), (count.get(key(q)) ?? 0) + 1)
      const best = [...count.entries()].sort((a, b) => b[1] - a[1])[0]![0]
      const q = around.find((n) => key(n) === best)!
      fixes.push([x, y, q])
    }
  }
  for (const [x, y, q] of fixes) c.px[y]![x] = [q[0], q[1]]
}
