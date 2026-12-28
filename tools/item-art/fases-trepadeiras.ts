/** Climbing crops picked green, drawn at density 2: vagem, feijao-de-corda, ervilha-torta, chuchu. */
import { HEART, broadLeaf } from './broad-leaf'
import { FLAT_CROP } from './crop-accept'
import type { CropPiece, Stage } from './crop-piece'
import { type Stamp, blossom, plant, seedStage, setOff, sprout, stage, stake, stamp, trifoliate } from './fases-kit'
import { plantedPiece } from './fases-raizes'
import { peaLeaf } from './fases-vagens'
import { type Pt, line, put } from './icon-kit'
import type { Canvas } from './painter'

/** The dark line that sets a pale green pod off its leaves. */
const POD_SHADE = ['pinho', -4] as const
/**
 * A long pod hanging from `at`, bowed `bow` px sideways at its tip: `wide` px across, lit on its left, the beans
 * swelling it every few px.
 */
export function longPod(c: Canvas, at: Pt, len: number, bow: number, wide: number, family: string, tone: number): void {
  const draw = (layer: Canvas): void => {
    for (let i = 0; i <= len; i++) {
      const t = i / len
      const x = Math.round(at[0] + bow * t ** 1.8)
      const y = Math.round(at[1] + i)
      const w = i < 1 || i > len - 2 ? 1 : wide
      const swell = i % 4 === 2 ? 1 : 0
      for (let k = 0; k < w; k++) put(layer, x + k, y, family, tone + (k === 0 ? 1 + swell : k === w - 1 ? -1 : swell))
    }
    put(layer, at[0], at[1] - 1, 'grama', 0)
  }
  setOff(c, draw, POD_SHADE)
}

/** A pea or bean flower, a letter a px: a wide standard petal A over a keel B. */
const PEA_FLOWER = ['.AAA.', 'AAaAa', '.Bba.', '..b..'] as const

/** Lays a pea flower with its middle at (x, y), the keel in its own colour. */
export function peaFlower(c: Canvas, x: number, y: number, petal: string, keel = petal): void {
  const legend = { A: [petal, 2], a: [petal, 0], B: [keel, 1], b: [keel, -1] } as const
  setOff(c, (layer) => stamp(layer, { rows: PEA_FLOWER, legend }, x - 2, y - 2), POD_SHADE)
}

// ---------- Vagem: two crossed stakes thick with three-part leaves, bunches of long straight green pods ----------

/** The crossed stakes: how far off the middle each stands, and how far past the crossing its top goes. */
const CROSS = { foot: 11, top: 8 } as const
/** A leaf on the stakes: which stake (its foot's side), how far up it, how far off it (art px), the leaf's turn, tone.
 *  Back ones first. */
type StakeLeaf = readonly [side: -1 | 1, up: number, off: number, turn: number, tone: number]
const BEAN_LEAVES: readonly StakeLeaf[] = [
  [-1, 0.9, 2, 20, -1],
  [1, 0.88, -2, -20, 0],
  [-1, 0.72, 4, 50, -1],
  [1, 0.7, -4, -50, 0],
  [1, 0.5, 5, 40, -1],
  [-1, 0.48, -5, -40, 1],
  [-1, 0.3, 4, 20, 0],
  [1, 0.27, 6, 50, -1],
  [-1, 0.24, -6, -50, 1],
  [1, 0.06, 4, 30, 0],
  [-1, 0.06, -4, -30, 1],
]
/** The ripe pods, by twos: x off the middle, y above the foot of their top, length, bow. */
const BEAN_PODS: readonly (readonly [dx: number, up: number, len: number, bow: number])[] = [
  [-14, 40, 14, -2],
  [-11, 41, 13, 1],
  [12, 38, 14, 2],
  [-2, 27, 15, -1],
  [1, 28, 14, 2],
  [-18, 22, 14, -1],
  [16, 21, 14, 2],
  [13, 20, 13, -1],
]

function stakedBean(w: number, h: number, size: number, leaves: readonly StakeLeaf[], flowers = false): Canvas {
  return plant(w, h, (c, cx, foot) => {
    const at = (side: number, up: number): Pt => [
      cx + side * (CROSS.foot - up * (CROSS.foot + CROSS.top)),
      foot - up * (foot - 2),
    ]
    for (const side of [-1, 1] as const) {
      stake(c, at(side, 0), at(side, 1))
      // the vine, out of the mound to its stake and round it
      line([cx, foot], at(side, 0.12), (x, y) => put(c, x, y, 'folha-clara', 1))
    }
    for (const [side, up, off, turn, tone] of leaves) {
      const [x, y] = at(side, up)
      line([x, y], [x + off, y], (px, py) => put(c, px, py, 'folha-clara', tone))
      setOff(c, (layer) => trifoliate(layer, [x + off, y], size, tone, turn, 'folha'), POD_SHADE)
    }
    if (!flowers) return
    for (const [dx, up] of BEAN_PODS) peaFlower(c, cx + dx, foot - up, 'algodao')
  })
}

function vagem(): Stage[] {
  const m = stakedBean(50, 54, 6.6, BEAN_LEAVES)
  for (const [dx, up, len, bow] of BEAN_PODS) longPod(m, [25 + dx, m.H - 2 - up], len, bow, 3, 'grama', 2)
  return [
    seedStage(),
    stage('broto', 'Broto', sprout(14, 12, 'folha', 4)),
    stage('jovem', 'Jovem', stakedBean(40, 34, 6, BEAN_LEAVES.slice(6))),
    stage('flor', 'Flor', stakedBean(50, 54, 6.6, BEAN_LEAVES, true)),
    stage('maduro', 'Maduro', m),
  ]
}

// ---------- Feijão-de-corda: a low bush, tall bare stalks over it, each with a bunch of very long pods hanging ----------

/** The bush's leaves: x (share of the half width), y (share of the height), turn, tone. Back ones first. */
type BushLeaf = readonly [u: number, v: number, turn: number, tone: number]
const COWPEA_LEAVES: readonly BushLeaf[] = [
  [0.04, 1, 0, -1],
  [-0.42, 0.86, -24, 0],
  [0.48, 0.84, 24, -1],
  [-0.8, 0.52, -44, 1],
  [0.82, 0.48, 44, 0],
  [0.02, 0.56, 8, 1],
  [-0.44, 0.24, -20, 1],
  [0.46, 0.2, 20, 0],
]
/** A pod off its stalk's top: which side it falls to, how far out, its length, tone. Back one first. */
type CowpeaPod = readonly [side: -1 | 1, out: number, len: number, tone: number]
/** A pod stalk: x of its top off the middle, its height above the foot, its pair of pods, no two pairs alike. */
const COWPEA_STALKS: readonly (readonly [dx: number, up: number, pods: readonly CowpeaPod[]])[] = [
  [
    1,
    45,
    [
      [1, 7, 21, -1],
      [-1, 4, 27, 0],
    ],
  ],
  [
    -17,
    39,
    [
      [1, 4, 24, -1],
      [-1, 6, 18, 0],
    ],
  ],
  [
    18,
    35,
    [
      [-1, 5, 19, 0],
      [1, 6, 24, -1],
    ],
  ],
]

function cowpeaBush(c: Canvas, cx: number, foot: number, half: number, tall: number, size: number): void {
  const at = ([u, v]: BushLeaf): Pt => [cx + u * half, foot - 3 - v * tall]
  for (const l of COWPEA_LEAVES) line([cx, foot], at(l), (x, y) => put(c, x, y, 'folha-clara', l[3]))
  for (const l of COWPEA_LEAVES) trifoliate(c, at(l), size, l[3], l[2], 'folha')
}

function cowpeaStalks(c: Canvas, cx: number, foot: number): void {
  for (const [dx, up] of COWPEA_STALKS)
    line([cx + dx * 0.3, foot - 6], [cx + dx, foot - up], (x, y) => {
      put(c, x, y, 'grama', 1)
      put(c, x + 1, y, 'grama', -1)
    })
}

/** How a cowpea pod falls: how soon it swings out from its stalk (1 evenly, less sooner), how far round it bows
 *  (radians, past a right angle its tip comes back in), and its green neck (art px). */
const COWPEA_FALL = { swing: 0.85, bow: 2.1, neck: 3 } as const

/** Two very long smooth pods falling from one point, bowed apart, air between them. */
export function podBunch(c: Canvas, [x, y]: Pt, pods: readonly CowpeaPod[]): void {
  for (const [side, out, n, tone] of pods)
    setOff(
      c,
      (layer) => {
        for (let i = 0; i <= n; i++) {
          // out from the stalk, then its tip bowing back in
          const px = Math.round(x + side * (1 + out * Math.sin((i / n) ** COWPEA_FALL.swing * COWPEA_FALL.bow)))
          const family = i < COWPEA_FALL.neck ? 'grama' : 'palha'
          put(layer, px, y + i, family, tone + 2)
          put(layer, px + 1, y + i, family, tone + 1)
          if (i > 1 && i < n - 1) put(layer, px + 2, y + i, family, tone - 1)
        }
      },
      POD_SHADE,
    )
}

function feijaoDeCorda(): Stage[] {
  const bush = (w: number, h: number, half: number, tall: number, size: number): Canvas =>
    plant(w, h, (c, cx, foot) => cowpeaBush(c, cx, foot, half, tall, size))
  const tallBush = (draw: (c: Canvas, at: Pt, pods: readonly CowpeaPod[]) => void): Canvas =>
    plant(62, 52, (c, cx, foot) => {
      cowpeaStalks(c, cx, foot)
      cowpeaBush(c, cx, foot, 21, 17, 8)
      for (const [dx, up, pods] of COWPEA_STALKS) draw(c, [cx + dx, foot - up], pods)
    })
  return [
    seedStage(),
    stage('broto', 'Broto', sprout(14, 12, 'folha', 4)),
    stage('jovem', 'Jovem', bush(36, 24, 12, 12, 6.5)),
    stage(
      'flor',
      'Flor',
      tallBush((c, [x, y]) => peaFlower(c, x, y, 'flor', 'algodao')),
    ),
    stage('maduro', 'Maduro', tallBush(podBunch)),
  ]
}

// ---------- Ervilha-torta: a vine on a string trellis, white and pink flowers, wide flat green pods ----------

/** The trellis: how far off the middle its two stakes stand, how high its strings run (shares of the height). */
const TRELLIS = { half: 17, strings: [0.88, 0.58, 0.28] } as const
/** The trellis's leaves: x off the middle (share of its half), how far up, side, tone. Back ones first. */
type TrellisLeaf = readonly [u: number, up: number, side: -1 | 1, tone: number]
const SNOW_PEA_LEAVES: readonly TrellisLeaf[] = [
  [-0.3, 1, -1, 0],
  [0.36, 0.98, 1, -1],
  [-0.94, 0.84, -1, 1],
  [0.92, 0.82, 1, 0],
  [0, 0.76, 1, 0],
  [-0.52, 0.64, -1, 1],
  [0.54, 0.58, 1, 0],
  [-0.96, 0.44, -1, 1],
  [0.98, 0.4, 1, 0],
  [0.04, 0.4, -1, 1],
  [-0.5, 0.2, -1, 1],
  [0.5, 0.18, 1, 0],
]
/** The flat pods, hung clear of the leaves: x off the middle, y above the foot of their stalk, whether they lean left. */
const FLAT_PODS: readonly (readonly [dx: number, up: number, flip: boolean])[] = [
  [-19, 41, true],
  [19, 42, false],
  [-3, 37, true],
  [7, 28, false],
  [-18, 21, true],
  [20, 21, false],
]
/** A flat pea pod, a letter a px, hung by its stalk k from its cap c: long, broad and thin, bowed to a point, the small
 *  peas showing as bumps b. */
export const FLAT_POD = {
  rows: [
    '..k......',
    '..kk.....',
    '.cccc....',
    'LMMcc....',
    'LMMMMD...',
    'LMbbMMD..',
    'LMbbMMD..',
    '.LMMMMMD.',
    '.LMMbbMD.',
    '..LMbbMD.',
    '..LMMMMMD',
    '...LMbbMD',
    '...LMbbMD',
    '....LMMMD',
    '.....LMMD',
    '......LMD',
    '........D',
  ],
  legend: {
    k: ['folha-clara', 0],
    c: ['folha', -1],
    L: ['grama', 3],
    M: ['grama', 2],
    b: ['grama', 3],
    D: ['grama', 0],
  },
} as const satisfies Stamp
/** Columns from the pod's left edge to its stalk, as drawn and turned over. */
const FLAT_POD_STALK = { plain: 2, flip: 6 } as const

/** The full trellis with the pods hanging off its sides, art px. */
const SNOW_PEA = { w: 64, h: 48 } as const

function trellisPea(w: number, h: number, r: number, leaves: readonly TrellisLeaf[], flowers = false): Canvas {
  return plant(w, h, (c, cx, foot) => {
    const half = Math.min(TRELLIS.half, w / 2 - 7)
    const tall = foot - 2
    for (const side of [-1, 1] as const) stake(c, [cx + side * half, foot], [cx + side * half, 1])
    for (const up of TRELLIS.strings)
      line([cx - half, foot - up * tall], [cx + half, foot - up * tall], (x, y, k) =>
        put(c, x, y, 'palha', k % 3 ? 1 : -1),
      )
    const at = ([u, up]: TrellisLeaf): Pt => [cx + u * half, foot - 1 - up * (tall - 7)]
    for (const l of leaves) line([cx + l[0] * 5, foot], at(l), (x, y) => put(c, x, y, 'folha-clara', l[3]))
    for (const l of leaves) peaLeaf(c, at(l), l[2], 'folha-fria', l[3], r)
    if (!flowers) return
    FLAT_PODS.forEach(([dx, up], i) => peaFlower(c, cx + dx, foot - up, i % 2 ? 'algodao' : 'flor', 'rabanete'))
  })
}

function ervilhaTorta(): Stage[] {
  const m = trellisPea(SNOW_PEA.w, SNOW_PEA.h, 3.3, SNOW_PEA_LEAVES)
  for (const [dx, up, flip] of FLAT_PODS) {
    const x = SNOW_PEA.w / 2 + dx - FLAT_POD_STALK[flip ? 'flip' : 'plain']
    setOff(m, (layer) => stamp(layer, FLAT_POD, x, m.H - 2 - up, flip), POD_SHADE)
  }
  return [
    seedStage(),
    stage('broto', 'Broto', sprout(14, 12, 'folha-fria', 4)),
    stage('jovem', 'Jovem', trellisPea(42, 32, 2.8, SNOW_PEA_LEAVES.slice(6))),
    stage('flor', 'Flor', trellisPea(SNOW_PEA.w, SNOW_PEA.h, 3.3, SNOW_PEA_LEAVES, true)),
    stage('maduro', 'Maduro', m),
  ]
}

// ---------- Chuchu: a vine thick on top of a wooden frame, pear-shaped pale green fruit hanging under it ----------

/** The frame: how far off the middle its posts stand, how thick its beam is, and the room over it for the
 *  leaves (art px). */
const FRAME = { half: 19, beam: 3, room: 17 } as const
/** The leaves on the frame: x off the middle (share of its half), y off the beam (up is negative), degrees, size, tone.
 *  Back ones first. */
type RoofLeaf = readonly [u: number, dy: number, deg: number, size: number, tone: number]
const CHAYOTE_LEAVES: readonly RoofLeaf[] = [
  [-0.72, -7, -110, 0.8, 0],
  [-0.2, -8, -84, 0.85, -1],
  [0.34, -7, -70, 0.85, -1],
  [0.82, -5, -40, 0.8, -1],
  [-0.98, -2, 150, 1, 1],
  [-0.5, -4, 112, 1, 1],
  [0, -5, 84, 1, 0],
  [0.5, -4, 70, 1, 0],
  [1, -2, 34, 1, -1],
]
/** The fruit: x off the middle, how far under the beam its stalk's end is. */
const CHAYOTES: readonly (readonly [dx: number, down: number])[] = [
  [-12, 9],
  [1, 13],
  [13, 8],
]

/** Half the width of a chayote down its length (0 at its stalk, 1 at its end), as a share of its widest. */
const CHAYOTE_SHAPE = [0.34, 0.46, 0.52, 0.6, 0.74, 0.88, 0.97, 1, 1, 0.96, 0.84, 0.6] as const

/** A chayote hanging from its stalk's end: a pale pear, narrow at the top, with folds down to its puckered end. */
export function chayoteFruit(c: Canvas, x: number, y: number, r: number): void {
  const tall = Math.round(r * 2.9)
  setOff(
    c,
    (layer) => {
      for (let i = 0; i < tall; i++) {
        const half = r * CHAYOTE_SHAPE[Math.floor((i / tall) * CHAYOTE_SHAPE.length)]!
        for (let dx = -Math.round(half); dx <= Math.round(half); dx++) {
          const u = dx / Math.max(1, half) // the light falls from the upper left
          const fold = Math.abs(u) > 0.25 && Math.abs(u) < 0.5 && i > tall * 0.4
          const light = 2.2 - u * 1.6 - (i / tall) * 1.2 - (fold ? 1 : 0)
          put(layer, x + dx, y + i, 'grama', Math.max(-1, Math.min(4, Math.round(light))))
        }
      }
      put(layer, x, y + tall - 1, 'folha', -2)
    },
    POD_SHADE,
  )
}

function chayoteFrame(w: number, h: number, size: number, ripe: boolean): Canvas {
  return plant(w, h, (c, cx, foot) => {
    const beam = FRAME.room
    for (const side of [-1, 1] as const) {
      const x = cx + side * FRAME.half
      for (let y = beam; y <= foot; y++) {
        put(c, x - 1, y, 'madeira', 2)
        put(c, x, y, 'madeira', 0)
        put(c, x + 1, y, 'madeira', -2)
      }
    }
    for (let x = cx - FRAME.half - 4; x <= cx + FRAME.half + 4; x++)
      for (let k = 0; k < FRAME.beam; k++) put(c, x, beam + k, 'madeira', k === 0 ? 2 : k === 1 ? 0 : -2)
    // the vine: two twisted stems from the mound up to the roof
    for (let y = foot; y >= beam; y--) {
      const swing = Math.sin((foot - y) * 0.36) * 1.6
      put(c, cx + swing, y, 'grama', 1)
      put(c, cx + 1 + swing, y, 'grama', -1)
      put(c, cx - swing, y, 'folha-clara', 0)
    }
    if (ripe)
      for (const [dx, down] of CHAYOTES) {
        line([cx + dx, beam], [cx + dx, beam + down], (x, y) => put(c, x, y, 'grama', 0))
        chayoteFruit(c, cx + dx, beam + down, 5)
      }
    for (const [u, dy, deg, k, tone] of CHAYOTE_LEAVES)
      setOff(
        c,
        (layer) =>
          broadLeaf(layer, [cx + u * FRAME.half, beam + dy], deg, size * k, size * k, HEART, 'folha', {
            base: tone,
            rib: ['grama', 2],
            bend: 1,
          }),
        ['pinho', -4],
      )
    if (!ripe) for (const [dx, down] of CHAYOTES) blossom(c, cx + dx, beam + down, 'palha', ['milho', 1])
  })
}

function chuchu(): Stage[] {
  const b = plant(
    18,
    18,
    (c, cx, foot) => {
      line([cx, foot], [cx + 1, foot - 14], (x, y) => put(c, x, y, 'grama', 1))
      for (const [up, deg, size, tone] of [
        [7, 145, 7, 1],
        [11, 30, 6, 0],
      ] as const)
        broadLeaf(c, [cx, foot - up], deg, size, size, HEART, 'folha', { base: tone })
    },
    5,
  )
  const j = plant(34, 34, (c, cx, foot) => {
    stake(c, [cx, foot], [cx, 1])
    for (const [up, deg, size, tone] of [
      [27, 60, 9, 0],
      [21, 135, 10, 1],
      [14, 45, 11, 0],
      [8, 140, 11, 1],
    ] as const)
      broadLeaf(c, [cx + (deg > 90 ? -3 : 3), foot - up], deg, size, size, HEART, 'folha', {
        base: tone,
        rib: ['grama', 2],
        bend: 1,
      })
  })
  return [
    plantedPiece('Chuchu brotado', 'grama', 1, ['folha', 1]),
    stage('broto', 'Broto', b),
    stage('jovem', 'Jovem', j),
    stage('flor', 'Flor', chayoteFrame(66, 57, 13, false)),
    stage('maduro', 'Maduro', chayoteFrame(66, 57, 13, true)),
  ]
}

export const CROPS: readonly CropPiece[] = [
  [
    'vagem',
    'Vagem',
    'Crop: green bean by stage (seed mound, sprout, young vine on two crossed stakes, the vine in white flower, bunches of long straight green pods). One plant per plot tile.',
    vagem(),
    FLAT_CROP,
  ],
  [
    'feijao-de-corda',
    'Feijão-de-corda',
    'Crop: cowpea by stage (seed mound, sprout, low bush, tall bare stalks in lilac flower over it, bunches of very long pale pods hanging from the stalks). One plant per plot tile.',
    feijaoDeCorda(),
    FLAT_CROP,
  ],
  [
    'ervilha-torta',
    'Ervilha-torta',
    'Crop: snow pea by stage (seed mound, sprout, young vine on a string trellis, the vine in white and pink flower, wide flat green pods). One plant per plot tile.',
    ervilhaTorta(),
    FLAT_CROP,
  ],
  [
    'chuchu',
    'Chuchu',
    'Crop: chayote by stage (sprouted fruit in its mound, sprout, vine on a stake, vine over a wooden frame in small flowers, pale green pears hanging under it). One plant per plot tile.',
    chuchu(),
    FLAT_CROP,
  ],
]
