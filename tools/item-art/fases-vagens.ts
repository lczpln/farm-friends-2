/** Pulses let dry on the plant, drawn at density 2: soja, ervilha-seca. */
import { FLAT_CROP } from './crop-accept'
import type { CropPiece, Stage } from './crop-piece'
import { blossom, plant, seedStage, sprout, stage, stalk, trifoliate, yellowing } from './fases-kit'
import { type Pt, ball, leaf, line, put } from './icon-kit'
import type { Canvas } from './painter'

// ---------- Soja: a three-leaved bush that drops its leaves, bare stems crowded with fuzzy tan pods ----------

/** A ripe stem: its lean at the top (share of the half width), height share, tone. Back ones first. */
const SOY_STEMS: readonly (readonly [lean: number, height: number, tone: number])[] = [
  [0.04, 1, -1],
  [-0.82, 0.86, 0],
  [0.86, 0.82, 0],
]
/** Art px between two pod clusters down a stem, how many px under its top the first one hangs, and the bare foot. */
const SOY_CLUSTERS = { step: 10, first: 1, bare: 9 } as const
/** A fuzzy pod, 8 px long, hanging out to the left with three beans bulging in it ('+' lit, 'o' its own tone,
 *  '-' shaded, ',' a hair): mirrored for the right. */
const SOY_POD: readonly string[] = ['...oo', '..+o-', ',+oo-', '.+o-.', '.+oo-', ',+oo-', '.+o-.', '..o,.']
const SOY_POD_TONES: Readonly<Record<string, number>> = { '+': 2, o: 0, '-': -2, ',': -1 }

/** Hangs a pod by its stalk end at (x, y). */
function soyPod(c: Canvas, x: number, y: number, side: -1 | 1, family: string, tone: number): void {
  const w = SOY_POD[0]!.length
  SOY_POD.forEach((row, j) => {
    for (let i = 0; i < w; i++) {
      const t = SOY_POD_TONES[row[i]!]
      if (t !== undefined) put(c, side < 0 ? x - w + 1 + i : x + w - 1 - i, y + j, family, tone + t)
    }
  })
}

function drySoy(w: number, h: number): Canvas {
  return plant(w, h, (c, cx, foot) => {
    for (const [lean, height, tone] of SOY_STEMS) {
      const tall = (foot - 5) * height
      const at = (t: number): Pt => [cx + lean * (w / 2 - 8) * t ** 0.7, foot - tall * t]
      for (let i = 0; i <= tall * 2; i++) {
        const [x, y] = at(i / (tall * 2))
        put(c, x, y, 'terra', tone + 1)
        put(c, x + 1, y, 'terra', tone - 1)
      }
      for (let d = SOY_CLUSTERS.first; d < tall - SOY_CLUSTERS.bare; d += SOY_CLUSTERS.step) {
        const [x, y] = at(1 - d / tall).map(Math.round) as [number, number]
        soyPod(c, x - 1, y, -1, 'palha', tone)
        soyPod(c, x + 2, y + 2, 1, 'palha', tone - 1)
      }
      // the last leaf holding on at the top, dry
      const top = at(1)
      leaf(c, top, [top[0] + (lean < 0 ? -5 : 5), top[1] - 3], 4, 'milho', { base: -1, fullness: 0.6 })
    }
  })
}

/** The soy in leaf: where each three-part leaf's stalk ends (share of the half width and of the height), tone. */
const SOY_LEAVES: readonly (readonly [u: number, v: number, tone: number])[] = [
  [0.05, 0.84, -1],
  [-0.4, 0.68, 0],
  [0.48, 0.66, -1],
  [-0.68, 0.38, 1],
  [0.7, 0.36, 0],
  [0.02, 0.46, 1],
  [-0.34, 0.14, 1],
  [0.36, 0.12, 0],
]

function soyBush(w: number, h: number, size: number, leaves = SOY_LEAVES): Canvas {
  return plant(w, h, (c, cx, foot) => {
    const at = ([u, v]: readonly [number, number, number]): Pt => [
      cx + u * (w / 2 - size * 0.4),
      foot - v * (foot - size * 0.4),
    ]
    stalk(c, [cx, foot], [cx, at(leaves[0]!)[1]], 'folha-clara', 0)
    for (const l of leaves) {
      const to = at(l)
      line([cx, Math.min(foot, to[1] + Math.abs(to[0] - cx) * 0.6)], to, (x, y) =>
        put(c, x, y, 'folha-clara', l[2] - 1),
      )
    }
    for (const l of leaves) trifoliate(c, at(l), size, l[2], l[0] * 34, 'folha-clara')
  })
}
/** Where the small lilac flowers sit on the blooming bush. */
const SOY_FLOWERS: readonly Pt[] = [
  [12, 19],
  [20, 14],
  [28, 18],
  [16, 27],
  [25, 27],
]

function soja(): Stage[] {
  const f = soyBush(42, 38, 9)
  for (const [x, y] of SOY_FLOWERS)
    for (const [dx, dy, t] of [
      [0, 0, 2],
      [1, 0, 1],
      [0, 1, 0],
      [1, 1, -1],
    ] as const)
      put(f, x + dx, y + dy, 'flor', t)
  return [
    seedStage(),
    stage('broto', 'Broto', sprout(14, 12, 'folha-clara', 4)),
    stage('jovem', 'Jovem', soyBush(28, 25, 7, SOY_LEAVES.slice(0, 5))),
    stage('flor', 'Flor', f),
    stage('maduro', 'Maduro', drySoy(46, 42)),
  ]
}

// ---------- Ervilha seca: a low climbing tangle on short twigs that dries to straw, its pods split round the peas ----------

/** The vines of the tangle: from the crown over a hump to the ground: how far out, how high, tone. */
const PEA_VINES: readonly (readonly [out: number, up: number, tone: number])[] = [
  [-0.35, 1, -1],
  [0.4, 0.96, -2],
  [-0.98, 0.72, 0],
  [1, 0.68, -1],
  [-0.6, 0.5, 1],
  [0.62, 0.46, 0],
]

/** A pea leaf: two round leaflets on the vine and a tendril curling off its tip. */
function peaLeaf(c: Canvas, at: Pt, side: -1 | 1, family: string, tone: number, r = 2.6): void {
  ball(c, at[0] - 2, at[1] - 1, r, r * 0.8, family, { base: tone + 1, range: 1, shadow: 1 })
  ball(c, at[0] + 2, at[1] - 1.5, r, r * 0.8, family, { base: tone, range: 1, shadow: 1 })
  const [x, y] = [Math.round(at[0] + side * 4), Math.round(at[1] - 3)]
  for (const [dx, dy] of [
    [0, 0],
    [1, -1],
    [2, -1],
    [2, 0],
  ] as const)
    put(c, x + side * dx, y + dy, family, tone + 1)
}

/** The tangle; each vine's points are given to `on(at, side, tone, i)` for its leaves, flowers and pods. */
function peaVines(
  c: Canvas,
  cx: number,
  foot: number,
  spread: number,
  tall: number,
  family: string,
  on: (at: Pt, side: -1 | 1, tone: number, i: number) => void,
): void {
  let i = 0
  for (const [out, up, tone] of PEA_VINES) {
    const at = (t: number): Pt => [
      cx + out * spread * Math.sin((t * Math.PI) / 2),
      foot - tall * up * Math.sin(t * Math.PI * 0.8),
    ]
    let last = at(0)
    for (let k = 1; k <= 16; k++) {
      const q = at(k / 16)
      line(last, q, (x, y) => put(c, x, y, family, tone))
      last = q
    }
    for (const t of [0.36, 0.62, 0.92]) on(at(t), out < 0 ? -1 : 1, tone, i++)
  }
}

/** A dry pod split open, 6 x 12 px: a pale husk ('+' lit, 'o' its own tone, '-' shaded) round three green peas ('P' lit,
 *  'p' shaded) in the dark of its slit ('x'). */
const OPEN_POD: readonly string[] = [
  '..-o..',
  '.+oo-.',
  '+oxxo-',
  '+oPpo-',
  '+oppo-',
  '+oPpo-',
  '+oppo-',
  '+oPpo-',
  '.+ppo-',
  '.+oxo-',
  '..+o-.',
  '...o..',
]
const OPEN_POD_PX: Readonly<Record<string, readonly [string, number]>> = {
  '+': ['algodao', 1],
  o: ['palha', 2],
  '-': ['palha', -1],
  x: ['palha', -4],
  P: ['grama', 2],
  p: ['grama', 0],
}

/** Hangs an open pod by its top at (x, y), a dark ring round it so it stands off the straw. */
function openPod(c: Canvas, x: number, y: number, flip: boolean): void {
  const w = OPEN_POD[0]!.length
  const cell = (i: number, j: number): string => OPEN_POD[j]?.[flip ? w - 1 - i : i] ?? '.'
  for (let j = -1; j <= OPEN_POD.length; j++)
    for (let i = -1; i <= w; i++) {
      const own = OPEN_POD_PX[cell(i, j)]
      const beside = [cell(i - 1, j), cell(i + 1, j), cell(i, j - 1), cell(i, j + 1)].some((k) => k !== '.')
      const [px, py] = [x - w / 2 + i, y + j]
      if (own) put(c, px, py, own[0], own[1])
      else if (beside && c.contains(px, py) && c.px[py]![px]) put(c, px, py, 'palha', -4)
    }
}
/** Where the ripe tangle's pods hang, and which are turned. */
const PEA_PODS: readonly (readonly [x: number, y: number, flip: boolean])[] = [
  [30, 6, true],
  [18, 5, false],
  [38, 14, true],
  [9, 13, false],
  [24, 14, false],
]

function ervilhaSeca(): Stage[] {
  const tangle = (w: number, h: number, flowers: boolean): Canvas =>
    plant(w, h, (c, cx, foot) =>
      peaVines(c, cx, foot, w / 2 - 6, foot - 5, 'folha-clara', (at, side, tone, i) => {
        peaLeaf(c, at, side, 'folha-fria', tone)
        if (flowers && i % 3 === 1) blossom(c, Math.round(at[0]), Math.round(at[1]) - 4, 'algodao', ['flor', 0])
      }),
    )
  const m = plant(48, 32, (c, cx, foot) => {
    peaVines(c, cx, foot, 18, foot - 5, 'palha', (at, side, tone, i) =>
      peaLeaf(c, at, side, 'palha', tone - (yellowing(i, 4) ? 2 : 0), 1.9),
    )
    for (const [x, y, flip] of PEA_PODS) openPod(c, x, y, flip)
  })
  return [
    seedStage(),
    stage('broto', 'Broto', sprout(14, 12, 'folha-fria', 4)),
    stage('jovem', 'Jovem', tangle(32, 22, false)),
    stage('flor', 'Flor', tangle(44, 30, true)),
    stage('maduro', 'Maduro', m),
  ]
}

export const CROPS: readonly CropPiece[] = [
  [
    'soja',
    'Soja',
    'Crop: soybean by stage (seed mound, sprout, young three-leaved bush, bush in small lilac flowers, bare dry stems crowded with fuzzy tan pods). One plant per plot tile.',
    soja(),
    FLAT_CROP,
  ],
  [
    'ervilha-seca',
    'Ervilha seca',
    'Crop: dry pea by stage (seed mound, sprout, low tangle, tangle in white flower, the vine dried to straw with split pods showing green peas). One plant per plot tile.',
    ervilhaSeca(),
    FLAT_CROP,
  ],
]
