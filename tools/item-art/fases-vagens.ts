/** Pulses let dry on the plant, drawn at density 2: soja, ervilha-seca. */
import { FLAT_CROP } from './crop-accept'
import type { CropPiece, Stage } from './crop-piece'
import { blossom, plant, seedStage, setOff, sprout, stage, stalk, trifoliate } from './fases-kit'
import { type Pt, ball, line, put, tiltedBall } from './icon-kit'
import type { Canvas } from './painter'

// ---------- Soja: a three-leaved bush that drops its leaves, bare stems hung with stout brown pods, some split ----------

/** A ripe stem: its lean at the top (share of the half width), height share, tone. Back ones first. */
const SOY_STEMS: readonly (readonly [lean: number, height: number, tone: number])[] = [
  [0.02, 1, 0],
  [-0.94, 0.8, 1],
  [0.96, 0.74, 0],
]
/** Where the pods hang off a stem: px under its top, the side, and whether the pod has split on its beans. */
const SOY_NODES: readonly (readonly [down: number, side: -1 | 1, open: boolean])[] = [
  [17, 1, false],
  [14, -1, true],
  [3, -1, false],
  [0, 1, true],
]
/** A pod hanging off a stem's right side, a letter a px: a stout finger, round over each of its three beans. L lit,
 *  M mid, D dark, S its stalk, B a bean and b its shaded half, seen only when the pod has split. */
const SOY_POD = [
  'SS....',
  '.LMM..',
  'LLBBD.',
  'LMBbD.',
  '.LMD..',
  'LLBBMD',
  '.LBbMD',
  '..LMD.',
  '.LLBBD',
  '.LMBbD',
  '..MMD.',
  '...MD.',
  '....D.',
] as const
const SOY_POD_TONES: Readonly<Record<string, number>> = { L: 2, M: -1, D: -4, S: -3, B: 0, b: -1 }
/** The split pod's beans: golden, a light and a shaded half. */
const SOY_BEAN: Readonly<Record<string, number>> = { B: 1, b: -1 }

/** A soy pod with its stalk at `at`, hanging out to `side`; the light stays on its upper left on both sides. */
function soyPod(c: Canvas, at: Pt, side: -1 | 1, tone: number, open: boolean): void {
  setOff(c, (layer) =>
    SOY_POD.forEach((row, j) => {
      const first = row.search(/[^.]/)
      const last = row.length - 1 - [...row].reverse().join('').search(/[^.]/)
      ;[...row].forEach((ch, i) => {
        if (ch === '.') return
        const [x, y] = [at[0] + side * i, at[1] + j]
        const bean = SOY_BEAN[ch]
        if (open && bean !== undefined) put(layer, x, y, 'milho', bean)
        else {
          // the letters' light is kept when the pod is turned to the left
          const letter = side > 0 ? ch : (row[first + last - i] ?? ch)
          put(layer, x, y, 'terra', tone + SOY_POD_TONES[letter]!)
        }
      })
    }),
  )
}

function drySoy(w: number, h: number): Canvas {
  return plant(w, h, (c, cx, foot) => {
    for (const [lean, height, tone] of SOY_STEMS) {
      const tall = (foot - 4) * height
      const at = (t: number): Pt => [cx + lean * (w / 2 - 8) * t ** 0.7, foot - tall * t]
      for (let i = 0; i <= tall * 2; i++) {
        const [x, y] = at(i / (tall * 2))
        put(c, x, y, 'palha', tone + 1)
        put(c, x + 1, y, 'palha', tone - 1)
      }
      for (const [down, side, open] of SOY_NODES) {
        if (down > tall - SOY_BARE) continue
        const [x, y] = at(1 - down / tall)
        soyPod(c, [Math.round(x) + (side > 0 ? 2 : -1), Math.round(y)], side, tone, open)
      }
    }
  })
}
/** Art px of bare stem kept over the soil. */
const SOY_BARE = 14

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
export function peaLeaf(c: Canvas, at: Pt, side: -1 | 1, family: string, tone: number, r = 2.6): void {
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

/** A dry pod split along its top: a straw husk like a small boat, its round green peas standing out of it. */
function openPod(c: Canvas, x: number, y: number, angle: number): void {
  const [ux, uy] = [Math.cos(angle), Math.sin(angle)]
  setOff(c, (layer) => {
    tiltedBall(layer, x - uy, y + ux, 7.6, 3.4, angle, 'palha', { base: 1, range: 2, dither: false })
    for (const along of [-4.4, 0, 4.4]) {
      const [px, py] = [Math.round(x + ux * along + uy * 1.5), Math.round(y + uy * along - ux * 1.5)]
      setOff(layer, (pea) => {
        for (const [dx, dy, t] of PEA) put(pea, px + dx, py + dy, 'grama', t)
      })
    }
  })
}
/** A pea in the pod: 4 px across, lit on its upper left. */
const PEA: readonly (readonly [dx: number, dy: number, tone: number])[] = [
  [-1, -2, 2],
  [0, -2, 1],
  [-2, -1, 2],
  [-1, -1, 4],
  [0, -1, 2],
  [1, -1, 0],
  [-2, 0, 1],
  [-1, 0, 2],
  [0, 0, 1],
  [1, 0, -1],
  [-1, 1, 0],
  [0, 1, -1],
]
/** Where the ripe tangle's pods hang, and how each is turned (radians). */
const PEA_PODS: readonly (readonly [x: number, y: number, angle: number])[] = [
  [15, 7, -0.25],
  [35, 8, 0.3],
  [25, 16, 0],
  [10, 20, 0.3],
  [40, 21, -0.3],
]

function ervilhaSeca(): Stage[] {
  const tangle = (w: number, h: number, flowers: boolean): Canvas =>
    plant(w, h, (c, cx, foot) =>
      peaVines(c, cx, foot, w / 2 - 6, foot - 5, 'folha-clara', (at, side, tone, i) => {
        peaLeaf(c, at, side, 'folha-fria', tone)
        if (flowers && i % 3 === 1) blossom(c, Math.round(at[0]), Math.round(at[1]) - 4, 'algodao', ['flor', 0])
      }),
    )
  const m = plant(50, 34, (c, cx, foot) => {
    peaVines(c, cx, foot, 18, foot - 9, 'palha', () => {})
    for (const [x, y, angle] of PEA_PODS) openPod(c, x, y, angle)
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
    'Crop: soybean by stage (seed mound, sprout, young three-leaved bush, bush in small lilac flowers, bare dry stems hung with stout brown pods, some split on their golden beans). One plant per plot tile.',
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
