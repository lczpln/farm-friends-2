/** Tall crops by stage, drawn at density 2: girassol, milho, tomate, mandioca, cana, café. */
import type { Stage } from './crop-piece'
import { blossom, bud, fan, mound, plant, seedMound, seedStage, sprout, stage, stalk, stem, toward } from './fases-kit'
import { type Pt, ball, leaf, line, put, tube } from './icon-kit'
import type { Canvas } from './painter'

/**
 * A long arching blade (corn, cane): from `at` toward `deg`, bending down by `droop` over its length, `width` px at
 * its base narrowing to a point, the upper edge lit.
 */
function blade(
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
  const steps = Math.ceil(len * 1.5)
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const x = at[0] + Math.cos(a) * len * t
    const y = at[1] + Math.sin(a) * len * t + droop * t * t
    const w = Math.max(1, Math.round(width * (1 - t * 0.85)))
    for (let k = 0; k < w; k++) put(c, x, y + k, family, tone + (k === 0 ? 1 : k === w - 1 && w > 1 ? -1 : 0))
  }
}

/** The ripe sunflower's height: the most a drawn piece may be (one ground tile, 64 art px). */
const GIRASSOL_HEIGHT = 64

// ---------- Girassol: a leafy stalk that grows tall, a closed bud, the big open head ----------

/** Pairs of heart leaves up a stalk from y0 to y1 at cx, smaller toward the top. */
function stalkLeaves(c: Canvas, cx: number, y0: number, y1: number, size: number, every: number): void {
  let side = -1
  for (let y = y0; y >= y1; y -= every) {
    const k = 0.6 + (0.4 * (y - y1)) / Math.max(1, y0 - y1)
    const deg = side < 0 ? -160 : -20
    leaf(c, [cx + (side < 0 ? 0 : 1), y], toward([cx, y], deg, size * k), size * k * 0.9, 'folha', {
      base: side < 0 ? 1 : -1,
      rib: 'grama',
      veins: 2,
      fullness: 0.5,
      shadow: 1,
    })
    side = -side
  }
}

/** The sunflower's open head: a ring of yellow petals round a dark seeded disc, tilted a little toward the viewer. */
function sunflowerHead(c: Canvas, cx: number, cy: number, r: number): void {
  const petals = 12
  for (let i = 0; i < petals; i++) {
    const deg = (360 * i) / petals + 8
    const at = toward([cx, cy], deg, r * 0.6)
    const lit = Math.cos(((deg + 135) * Math.PI) / 180) // petals toward the upper left catch the light
    leaf(c, at, toward(at, deg, r * 0.75), 3, 'milho', { base: Math.round(lit), fullness: 0.5 })
  }
  ball(c, cx, cy, r * 0.7, r * 0.65, 'madeira-escura', { base: -1, range: 2, shadow: 1 })
  for (let y = Math.ceil(cy - r * 0.5); y < cy + r * 0.5; y++)
    for (let x = Math.ceil(cx - r * 0.5); x < cx + r * 0.5; x++)
      if ((x * 3 + y * 5) % 4 === 0) put(c, x, y, 'madeira', -1) // seeds in rows
}

export function girassol(): Stage[] {
  const tall = (w: number, h: number, size: number, top: (c: Canvas, cx: number, y: number) => void) =>
    plant(w, h, (c, cx, foot) => {
      const y1 = 4
      stalk(c, [cx, foot], [cx, y1], 'grama', 0)
      stalkLeaves(c, cx, foot - 4, y1 + 6, size, 5)
      top(c, cx, y1)
    })
  const j = tall(22, 28, 8, (c, cx, y) => fan(c, [cx, y + 1], [{ deg: -90, len: 4, width: 4, tone: 1 }], 'folha'))
  const b = tall(26, 48, 9, (c, cx, y) => {
    ball(c, cx, y, 3, 3, 'grama', { base: 0, range: 2 })
    for (const dx of [-2, 0, 2]) put(c, cx + dx, y - 3, 'milho', 1) // the petals showing at its tip
  })
  const m = plant(32, GIRASSOL_HEIGHT, (c, cx, foot) => {
    const y1 = 12
    stalk(c, [cx, foot], [cx, y1], 'grama', 0)
    stalkLeaves(c, cx, foot - 4, y1 + 8, 11, 6)
    // the heavy head nods a little forward
    stem(c, [cx, y1], [cx + 1, y1 - 2], 'grama', -1)
    sunflowerHead(c, cx + 1, 10, 9)
  })
  return [
    seedStage(),
    stage('broto', 'Broto', sprout(14, 12, 'grama', 4)),
    stage('jovem', 'Jovem', j),
    stage('botao', 'Botão', b),
    stage('maduro', 'Maduro', m),
  ]
}

// ---------- Milho: arching blades up a jointed stalk, the tassel, ears in their husks ----------

/** The corn stalk and its blades: blades alternate sides from the foot up, the lower ones longer and drooping more. */
function cornPlant(c: Canvas, cx: number, foot: number, height: number, blades: number, dry: (i: number) => boolean) {
  const top = foot - height
  stalk(c, [cx, foot], [cx, top], 'grama', 0)
  for (let i = 0; i < blades; i++) {
    const y = foot - 3 - (i * (height - 6)) / blades
    const side = i % 2 === 0 ? -1 : 1
    const len = Math.max(8, height * 0.42 - i * 1.5)
    const family = dry(i) ? 'palha' : 'grama'
    blade(c, [cx + (side > 0 ? 1 : 0), y], side < 0 ? -140 : -40, len, len * 0.55, 4, family, side < 0 ? 0 : -1)
  }
  return top
}

/** The tassel: a spray of thin golden spikes over the stalk's top. */
function tassel(c: Canvas, cx: number, top: number): void {
  for (const [dx, dy, len] of [
    [0, -1, 6],
    [-1, 0, 4],
    [1, 0, 4],
  ] as const)
    line([cx, top], [cx + dx * len, top + dy * len - (dx ? 3 : 0)], (x, y, k) => put(c, x, y, 'palha', k % 2 ? 1 : 0))
  for (let k = 1; k < 5; k++) put(c, cx + (k % 2 ? -1 : 2), top - k, 'milho', 1)
}

/** An ear of corn on the stalk at (x, y): a husk leaning out, its silk tuft at the tip. */
function ear(c: Canvas, x: number, y: number, side: number, ripe: boolean): void {
  const tip: Pt = [x + side * 3, y - 8]
  tube(c, [x, y], tip, 2, 1.2, ripe ? 'palha' : 'grama', { base: ripe ? 0 : 1, range: 2, round: true })
  if (ripe) put(c, x + side * 1, y - 4, 'milho', 2) // kernels showing through the opened husk
  put(c, tip[0], tip[1] - 1, 'madeira', 0)
  put(c, tip[0] + side, tip[1] - 2, 'madeira', 1)
}

export function milho(): Stage[] {
  const j = plant(30, 22, (c, cx, foot) => {
    cornPlant(c, cx, foot, 16, 3, () => false)
  })
  const p = plant(38, 64, (c, cx, foot) =>
    tassel(
      c,
      cx,
      cornPlant(c, cx, foot, 52, 7, () => false),
    ),
  )
  const m = plant(38, 64, (c, cx, foot) => {
    tassel(
      c,
      cx,
      cornPlant(c, cx, foot, 52, 7, (i) => i < 2),
    )
    ear(c, cx + 2, foot - 22, 1, true)
    ear(c, cx - 1, foot - 30, -1, true)
  })
  return [
    seedStage(),
    stage('broto', 'Broto', sprout(14, 12, 'grama', 4)),
    stage('jovem', 'Jovem', j),
    stage('pendao', 'Pendao', p),
    stage('maduro', 'Maduro', m),
  ]
}

// ---------- Tomate: a bush, then tied to a stake: yellow flowers, green fruit, ripe red fruit ----------

/** A tomato leaf: a blade with small leaflets in pairs along it. */
function tomatoLeaf(c: Canvas, from: Pt, to: Pt, tone: number): void {
  stem(c, from, to)
  const deg = (Math.atan2(to[1] - from[1], to[0] - from[0]) * 180) / Math.PI
  for (const t of [0.45, 0.8]) {
    const at: Pt = [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t]
    for (const side of [-1, 1])
      leaf(c, at, toward(at, deg + side * 65, 4.5), 4, 'folha', {
        base: tone + (side < 0 ? 1 : 0),
        fullness: 0.7,
        shadow: 1,
      })
  }
  leaf(c, to, toward(to, deg - 20, 5), 4.5, 'folha', { base: tone + 1, fullness: 0.7, shadow: 1 })
}

/** The staked tomato: a stake taller than the plant, branches tied up it, leaves out both sides. */
function stakedTomato(w: number, h: number): { c: Canvas; branches: Pt[] } {
  const branches: Pt[] = []
  const c = plant(w, h, (cv, cx, foot) => {
    tube(cv, [cx + 1, foot], [cx + 1, 1], 1.2, 1, 'madeira', { base: 0, range: 1 })
    stalk(cv, [cx, foot], [cx - 1, 6], 'grama', 0)
    for (let y = foot - 5, i = 0; y > 6; y -= 5, i++) {
      const side = i % 2 === 0 ? -1 : 1
      const to: Pt = [cx + side * (w / 2 - 4 - (i % 3)), y - 7 + (i % 2) * 2]
      tomatoLeaf(cv, [cx, y], to, side < 0 ? 0 : -1)
      branches.push([cx + side * (w / 4), y - 1])
      put(cv, cx + 1, y, 'algodao', -1) // the tie on the stake
    }
  })
  return { c, branches }
}

export function tomate(): Stage[] {
  const j = plant(20, 18, (c, cx, foot) =>
    fan(
      c,
      [cx, foot],
      [
        { deg: -140, len: 7, width: 5, tone: 0, petiole: 2 },
        { deg: -40, len: 7, width: 5, tone: -1, petiole: 2 },
        { deg: -90, len: 8, width: 5, tone: 1, petiole: 3 },
      ],
      'folha',
      { rib: 'grama', veins: 2 },
    ),
  )
  const f = stakedTomato(30, 44)
  for (const [x, y] of f.branches) bud(f.c, x, y + 2, 'milho', 1)
  const v = stakedTomato(32, 46)
  for (const [x, y] of v.branches) ball(v.c, x, y + 3, 2.2, 2.2, 'grama', { base: 1, range: 2, glint: ['grama', 3] })
  const m = stakedTomato(32, 46)
  m.branches.forEach(([x, y], i) => {
    ball(m.c, x, y + 3, 2.6, 2.4, 'fruta', { base: 0, range: 2, glint: ['fruta', 3] })
    if (i % 2 === 0) ball(m.c, x + 3, y + 5, 2.2, 2, 'fruta', { base: -1, range: 2 })
  })
  return [
    seedStage(),
    stage('broto', 'Broto', sprout(14, 12, 'folha', 4)),
    stage('jovem', 'Jovem', j),
    stage('flor', 'Flor', f.c),
    stage('verde', 'Verde', v.c),
    stage('maduro', 'Maduro', m.c),
  ]
}

// ---------- Mandioca: a stem cutting, a woody shrub with hand-shaped leaves on red stalks ----------

/** A cassava leaf: five to seven narrow lobes fanned from a red petiole's tip. */
function palmLeaf(c: Canvas, at: Pt, deg: number, size: number, tone: number): void {
  const tip = toward(at, deg, size * 0.5)
  stem(c, at, tip, 'fruta', -1)
  for (const turn of [-70, -35, 0, 35, 70]) {
    leaf(c, tip, toward(tip, deg + turn, size * (turn === 0 ? 1 : 0.8)), 2.6, 'folha', {
      base: tone + (turn < 0 ? 1 : 0),
      fullness: 0.6,
      shadow: 1,
    })
  }
}

/** The cassava shrub: a knotty woody stem, leaves up its top on red stalks. */
function cassava(w: number, h: number, size: number, leaves: number, heave: boolean): Canvas {
  return plant(w, h, (c, cx, foot) => {
    const top = Math.round(size * 0.9)
    tube(c, [cx, foot], [cx, top], 1.6, 1.1, 'madeira', { base: 0, range: 1 })
    for (let y = foot - 4; y > top; y -= 4) put(c, cx + 1, y, 'madeira', -2) // leaf scars
    for (let i = 0; i < leaves; i++) {
      const y = top + (i * (h * 0.35)) / leaves
      const side = i % 2 === 0 ? -1 : 1
      palmLeaf(c, [cx, y], side < 0 ? -125 - i * 6 : -55 + i * 6, size, side < 0 ? 0 : -1)
    }
    palmLeaf(c, [cx, top], -90, size * 0.8, 1)
    if (heave) {
      // the soil cracked open by the roots
      for (const [dx, t] of [
        [-8, 1],
        [-7, -1],
        [7, 0],
        [8, -2],
      ] as const)
        put(c, cx + dx, foot, 'terra-arada', t)
    }
  })
}

export function mandioca(): Stage[] {
  const maniva = seedMound()
  tube(maniva, [9, 4], [9, 0], 1.2, 1.2, 'madeira', { base: 0, range: 1 })
  put(maniva, 9, 2, 'madeira', -2)
  const b = plant(14, 14, (c, cx, foot) => {
    tube(c, [cx, foot], [cx, foot - 5], 1.2, 1.2, 'madeira', { base: 0, range: 1 })
    palmLeaf(c, [cx, foot - 5], -90, 6, 0)
  })
  const madura = cassava(44, 60, 12, 6, true)
  mound(madura, 22, 10)
  return [
    stage('semente', 'Maniva', maniva),
    stage('broto', 'Broto', b),
    stage('jovem', 'Jovem', cassava(28, 30, 9, 3, false)),
    stage('crescida', 'Crescida', cassava(36, 50, 11, 5, false)),
    stage('madura', 'Madura', madura),
  ]
}

// ---------- Cana: a cutting laid in the soil, a clump of jointed canes, ripe canes banded purple ----------

/** Px between the canes of a clump. */
const CANE_GAP = 5

/** A cane: a tube with darker joints every few px, from the foot up to `top`. */
function cane(
  c: Canvas,
  x: number,
  foot: number,
  top: number,
  family: string,
  band: boolean,
  offset: number,
  base = 0,
) {
  tube(c, [x, foot], [x, top], 1.5, 1.3, family, { base, range: 2 })
  for (let y = foot - 3 - offset; y > top + 1; y -= 6) {
    for (const dx of [-1, 0, 1]) put(c, x + dx, y, family, dx < 0 ? 0 : -2) // the joint's ring
    if (band) for (const dx of [-1, 0, 1]) put(c, x + dx, y + 1, 'palha', dx < 0 ? 1 : -1) // the pale wax band
  }
}

/** A clump of canes, the middle ones tallest, with blades arching from their tops. */
function caneClump(w: number, h: number, canes: number, ripe: boolean): Canvas {
  return plant(
    w,
    h,
    (c, cx, foot) => {
      const xs = Array.from({ length: canes }, (_, i) => cx - ((canes - 1) * CANE_GAP) / 2 + i * CANE_GAP)
      const tops = xs.map((x, i) => Math.round(h * 0.25 + Math.abs(x - cx) * 0.7 + (i % 2) * 3))
      xs.forEach((x, i) => {
        cane(c, x, foot, tops[i]!, ripe ? 'uva' : 'grama', ripe, (i * 2) % 5, ripe ? 1 : 0)
        // an old leaf down the cane, dry on ripe canes
        const side = x < cx ? -1 : 1
        const mid = Math.round((foot + tops[i]!) / 2) + (i % 2) * 4
        blade(c, [x, mid], side < 0 ? -150 : -30, h * 0.18, h * 0.12, 2, ripe ? 'palha' : 'grama', -1)
      })
      xs.forEach((x, i) => {
        const t = tops[i]!
        const side = x < cx ? -1 : 1
        blade(c, [x, t], side < 0 ? -115 : -65, h * 0.3, h * 0.14, 2, 'grama', side < 0 ? 1 : -1)
        blade(c, [x, t + 1], side < 0 ? -160 : -20, h * 0.25, h * 0.18, 2, 'grama', 0)
      })
    },
    Math.max(6, (canes * CANE_GAP) / 2 + 2),
  )
}

export function cana(): Stage[] {
  const tolete = seedMound()
  tube(tolete, [4, 3], [14, 3], 1.4, 1.4, 'palha', { base: 0, range: 1 })
  for (const x of [7, 11]) put(tolete, x, 3, 'palha', -2)
  const b = plant(
    14,
    14,
    (c, cx, foot) => {
      blade(c, [cx - 1, foot - 1], -105, 9, 1, 2, 'grama', 1)
      blade(c, [cx + 1, foot - 1], -70, 8, 2, 2, 'grama', -1)
    },
    5,
  )
  return [
    stage('semente', 'Tolete', tolete),
    stage('broto', 'Broto', b),
    stage('jovem', 'Jovem', caneClump(30, 28, 3, false)),
    stage('crescida', 'Crescida', caneClump(44, 50, 5, false)),
    stage('madura', 'Madura', caneClump(52, 64, 6, true)),
  ]
}

// ---------- Café: a seedling, then a shrub with tiers of glossy leaves, white flowers, red cherries ----------

/** The coffee shrub: a trunk with tiers of branches, each with pairs of dark glossy leaves; returns the branch spots. */
function coffeeShrub(w: number, h: number): { c: Canvas; spots: Pt[] } {
  const spots: Pt[] = []
  const c = plant(w, h, (cv, cx, foot) => {
    tube(cv, [cx, foot], [cx, 3], 1.2, 0.8, 'madeira-escura', { base: 0, range: 1 })
    const tiers = Math.floor((h - 8) / 5)
    for (let i = 0; i < tiers; i++) {
      const y = foot - 4 - i * 5
      const reach = (w / 2 - 3) * Math.sqrt(Math.max(0.1, 1 - ((i + 0.5) / tiers - 0.3) ** 2 * 2.2)) // an oval shrub, narrow at the top
      for (const side of [-1, 1]) {
        const end: Pt = [cx + side * reach, y + 1]
        stem(cv, [cx, y], end, 'madeira-escura', -1)
        for (let t = 0; t <= 1.01; t += 0.2) {
          const at: Pt = [cx + side * reach * t, y + t]
          leaf(cv, at, [at[0] + side * 2, at[1] - 4], 3, 'pinho', { base: side < 0 ? 1 : 0, fullness: 0.6, shadow: 1 })
          leaf(cv, at, [at[0] + side * 3, at[1] + 2], 3, 'pinho', { base: side < 0 ? 0 : -1, fullness: 0.6 })
          spots.push([Math.round(at[0]), Math.round(at[1])])
        }
      }
    }
    leaf(cv, [cx, 4], [cx, 0], 3, 'pinho', { base: 1 })
  })
  return { c, spots }
}

export function cafe(): Stage[] {
  const muda = plant(14, 16, (c, cx, foot) => {
    stem(c, [cx, foot], [cx, foot - 9], 'grama', 0)
    for (const y of [foot - 4, foot - 9])
      for (const side of [-1, 1])
        leaf(c, [cx, y], [cx + side * 5, y - 2], 3.5, 'pinho', { base: side < 0 ? 1 : 0, fullness: 0.6 })
  })
  const j = coffeeShrub(24, 28)
  const f = coffeeShrub(32, 40)
  f.spots.forEach(([x, y], i) => i % 3 === 1 && blossom(f.c, x + (i % 2), y + 1, 'algodao', ['algodao', 0]))
  const m = coffeeShrub(36, 42)
  m.spots.forEach(([x, y], i) => {
    if (i % 3 === 2) return
    put(m.c, x, y + 1, 'fruta', 1)
    put(m.c, x + 1, y + 1, 'fruta', -1)
    put(m.c, x, y + 2, 'fruta', 0)
  })
  return [
    seedStage(),
    stage('muda', 'Muda', muda),
    stage('jovem', 'Jovem', j.c),
    stage('flor', 'Flor', f.c),
    stage('maduro', 'Maduro', m.c),
  ]
}
