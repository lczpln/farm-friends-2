/** Small seeds dried on the plant, drawn at density 2: linhaça, grão-de-bico, lentilha. */
import { FINE_LEAVES, FLAT_CROP } from './crop-accept'
import type { CropPiece, Stage } from './crop-piece'
import { type Stamp, plant, seedStage, setOff, sprout, stage, stamp, toward } from './fases-kit'
import { type Pt, ball, line, put } from './icon-kit'
import type { Canvas } from './painter'

// ---------- Linhaça: a spray of hair-thin stems, sky-blue flowers, then round golden seed balls ----------

/** A flax stem: x of its top off the middle, height share, how it forks at the top (px to each side), tone. */
type FlaxStem = readonly [top: number, height: number, fork: number, tone: number]
const FLAX_STEMS: readonly FlaxStem[] = [
  [1, 1, 4, 0],
  [-9, 0.93, 4, 1],
  [10, 0.9, 4, -1],
  [-17, 0.72, 3, 1],
  [18, 0.68, 3, -1],
]
/** How far below its top a flax stem forks, in art px. */
const FLAX_FORK = 9

/** The flax: its leafy stems; `on(tip, tone, i)` puts what each branch bears at its tip. */
function flax(
  w: number,
  h: number,
  tall: number,
  stems: readonly FlaxStem[],
  family: string,
  leaf: string,
  on: (c: Canvas, tip: Pt, tone: number, i: number) => void,
): Canvas {
  return plant(w, h, (c, cx, foot) => {
    const tips: [Pt, number][] = []
    for (const [top, height, fork, tone] of stems) {
      const rise = tall * height
      const at = (t: number): Pt => [cx + top * t ** 1.4, foot - rise * t]
      const n = Math.ceil(rise)
      for (let k = 0; k <= n; k++) {
        const [x, y] = at(k / n)
        put(c, x, y, family, tone)
        put(c, x + 1, y, family, tone - 2)
        // short narrow leaves by turns up the stem
        if (k % 4 === 2 && k < n * 0.72) {
          const side = k % 8 === 2 ? -1 : 1
          for (const d of [1, 2, 3]) put(c, x + (side > 0 ? 1 : 0) + side * d, y - d, leaf, tone + (side < 0 ? 1 : -1))
        }
      }
      const joint = at(1 - FLAX_FORK / rise)
      for (const side of [-1, 1] as const) {
        const tip: Pt = [joint[0] + side * fork, joint[1] - FLAX_FORK * (side < 0 ? 0.55 : 0.2)]
        line(joint, tip, (x, y) => put(c, x, y, family, tone))
        tips.push([tip, tone])
      }
      tips.push([at(1), tone])
    }
    tips.sort((a, b) => a[0][1] - b[0][1]).forEach(([tip, tone], i) => on(c, tip, tone, i))
  })
}

/** A flax flower, 5 px across: five round sky-blue petals and a pale heart. */
function flaxFlower(c: Canvas, [x, y]: Pt, tone: number): void {
  setOff(
    c,
    (layer) => {
      for (const [dx, dy, t] of [
        [0, -2, 2],
        [-1, -1, 2],
        [0, -1, 1],
        [1, -1, 0],
        [-2, 0, 2],
        [-1, 0, 1],
        [1, 0, 0],
        [2, 0, -1],
        [-1, 1, 1],
        [0, 1, 0],
        [1, 1, -1],
        [-1, 2, 0],
        [1, 2, -2],
      ] as const)
        put(layer, x + dx, y + dy, 'diamante', t + Math.min(0, tone))
      put(layer, x, y, 'algodao', 2)
    },
    ['folha', -3],
  )
}

/** A ripe flax ball, 5 px across: a round golden capsule, its seams, its short point. */
const FLAX_BALL: Stamp = {
  rows: ['..p..', '..m..', '.LsM.', 'LLsMD', 'LMsDD', '.MsD.', '..k..'],
  legend: {
    p: ['palha', -1],
    m: ['palha', 1],
    L: ['palha', 2],
    M: ['palha', 1],
    D: ['palha', -1],
    s: ['palha', -3],
    k: ['folha-clara', 0],
  },
}
function flaxBall(c: Canvas, [x, y]: Pt): void {
  setOff(c, (layer) => stamp(layer, FLAX_BALL, x - 2, y - 4))
}

function linhaca(): Stage[] {
  const bare = (): void => {}
  const j = flax(28, 24, 19, FLAX_STEMS.slice(0, 3), 'folha-clara', 'folha-clara', bare)
  const f = flax(46, 42, 34, FLAX_STEMS, 'folha-clara', 'folha-clara', (c, tip, tone, i) => {
    if (i % 4 !== 3) flaxFlower(c, [Math.round(tip[0]), Math.round(tip[1])], tone)
  })
  const m = flax(52, 48, 38, FLAX_STEMS, 'folha-clara', 'folha-clara', (c, tip) => {
    flaxBall(c, [Math.round(tip[0]), Math.round(tip[1])])
  })
  return [
    seedStage(),
    stage('broto', 'Broto', sprout(14, 12, 'folha-clara', 3)),
    stage('jovem', 'Jovem', j),
    stage('flor', 'Flor', f),
    stage('maduro', 'Maduro', m),
  ]
}

// ---------- What chickpea and lentil share: leaves of small leaflets in two rows along a rib ----------

/** A feather leaf from `at` toward `deg`: round leaflets in pairs along its rib and one at the tip. */
function featherLeaf(
  c: Canvas,
  at: Pt,
  deg: number,
  len: number,
  droop: number,
  family: string,
  tone: number,
  r = 1.6,
) {
  const spot = (t: number): Pt => {
    const [x, y] = toward(at, deg, len * t)
    return [x, y + droop * t * t]
  }
  line(at, spot(1), (x, y) => put(c, x, y, family, tone - 1))
  const pairs = Math.max(2, Math.round(len / (r * 2.1)))
  for (let i = 1; i <= pairs; i++) {
    const [x, y] = spot(i / pairs)
    if (i === pairs) ball(c, x + 0.5, y, r, r, family, { base: tone + 1, range: 1, dither: false })
    else
      for (const side of [1, -1]) {
        const [lx, ly] = toward([x, y], deg + 90 * side, r * 1.25)
        ball(c, lx + 0.5, ly + 0.5, r, r * 0.85, family, { base: tone + (ly < y ? 1 : -1), range: 1, dither: false })
      }
  }
}

// ---------- Grão-de-bico: a stiff ferny bush, plump beaked pods, some split on a round cream pea ----------

/** The bush's leaves: x of its start off the middle, how far up (px), degrees, length share, tone. Back ones first. */
type Fern = readonly [dx: number, up: number, deg: number, len: number, tone: number]
const CHICKPEA_LEAVES: readonly Fern[] = [
  [0, 12, -96, 1, -1],
  [2, 11, -62, 1, -2],
  [-2, 11, -126, 1, 0],
  [3, 7, -38, 1, -1],
  [-3, 7, -146, 1, 1],
  [1, 6, -78, 0.8, 0],
  [3, 3, -20, 0.9, 0],
  [-3, 3, -160, 0.9, 1],
  [-1, 4, -112, 0.7, 1],
]
/** The ripe bush's pods, by their cap: x off the middle, y above the foot, whether it has split. */
const CHICKPEA_PODS: readonly (readonly [dx: number, up: number, open: boolean])[] = [
  [-3, 33, false],
  [-15, 27, true],
  [9, 28, true],
  [-21, 15, false],
  [15, 17, false],
  [-8, 16, false],
  [3, 18, true],
]
/** A chickpea pod hanging by its cap, a letter a px: a short inflated purse with a beak. L lit, M mid, D dark, d its
 *  beak, G its cap; split (second one), its one round pea: P lit, p shaded, N the pea's own small nose, x the dark round
 *  it. */
const CHICKPEA_POD = {
  closed: [
    '..GG......',
    '.GLMg.....',
    '.LLMM.....',
    'LLMMMD....',
    'LLMMMD....',
    'LMMMMDD...',
    '.MMMMDD...',
    '..MMDDDd..',
    '.....dddd.',
    '........d.',
  ],
  open: [
    '...GGg....',
    '..Gxxxg...',
    '.LxNPPxM..',
    'LxNPPPpxD.',
    'LxPPPPpxD.',
    'LxPPPppxD.',
    'LLxpppxDD.',
    '.LMxxxDDd.',
    '..MMMDDddd',
    '.........d',
  ],
} as const
const CHICKPEA_TONES: Readonly<Record<string, readonly [family: string, tone: number]>> = {
  L: ['palha', 1],
  M: ['palha', 0],
  D: ['palha', -1],
  d: ['palha', -2],
  x: ['palha', -5],
  G: ['folha-clara', 1],
  g: ['folha-clara', -1],
  N: ['algodao', 3],
  P: ['palha', 3],
  p: ['palha', 2],
}

/** A chickpea pod hung with its cap at (x, y). */
function chickpeaPod(c: Canvas, x: number, y: number, open: boolean): void {
  setOff(c, (layer) => stamp(layer, { rows: CHICKPEA_POD[open ? 'open' : 'closed'], legend: CHICKPEA_TONES }, x, y))
}

function chickpea(
  w: number,
  h: number,
  size: number,
  leaves: readonly Fern[],
  look: (i: number) => readonly [string, number],
) {
  return plant(w, h, (c, cx, foot) => {
    for (const [dx, up, deg, len, tone] of leaves) {
      const from = toward([cx, foot], deg, 3)
      line([cx + dx * 0.4, foot], [cx + dx, foot - up], (x, y) => put(c, x, y, 'folha-clara', -1))
      const i = leaves.findIndex((l) => l[2] === deg)
      const [family, shift] = look(i)
      featherLeaf(c, [from[0] + dx * 0.4, foot - up], deg, size * len, size * 0.12, family, tone + shift)
    }
  })
}

function graoDeBico(): Stage[] {
  const green = (): readonly [string, number] => ['folha', 1]
  const f = chickpea(44, 34, 18, CHICKPEA_LEAVES, green)
  for (const [dx, up] of CHICKPEA_PODS.slice(0, 6)) {
    const [x, y] = [22 + Math.round(dx * 0.9), f.H - 2 - Math.round(up * 0.9)]
    for (const [px, py, t] of [
      [0, 0, 2],
      [1, 0, 1],
      [0, 1, 1],
      [1, 1, -1],
      [0, -1, 3],
    ] as const)
      put(f, x + px, y + py, 'flor', t)
  }
  const m = chickpea(48, 38, 19, CHICKPEA_LEAVES, () => ['grama', 0])
  for (const [dx, up, open] of CHICKPEA_PODS) chickpeaPod(m, 24 + dx, m.H - 2 - up, open)
  return [
    seedStage(),
    stage('broto', 'Broto', sprout(14, 12, 'folha', 4)),
    stage('jovem', 'Jovem', chickpea(30, 23, 11, CHICKPEA_LEAVES.slice(3), green)),
    stage('flor', 'Flor', f),
    stage('maduro', 'Maduro', m),
  ]
}

// ---------- Lentilha: a low fountain of thin stems, flat pods like coins hung on it, two orange lentils in each ----------

/** A lentil stem: how far out and how high it arches, its tone. Back ones first. */
type Arch = readonly [out: number, up: number, tone: number]
const LENTIL_ARCHES: readonly Arch[] = [
  [-6, 1, -1],
  [7, 0.96, -2],
  [-16, 0.86, 0],
  [17, 0.8, -1],
  [-23, 0.56, 1],
  [23, 0.5, 0],
]
/** Where the ripe pods hang: x off the middle, y above the foot (their short stalk), whether it has split. */
const LENTIL_PODS: readonly (readonly [dx: number, up: number, open: boolean])[] = [
  [-6, 31, true],
  [5, 28, false],
  [-17, 26, false],
  [15, 24, true],
  [-3, 20, false],
  [-24, 15, true],
  [23, 13, false],
  [-13, 13, false],
  [8, 14, true],
]
/** A lentil's flat pod, a letter a px, hung aslant by its stalk s: a short lozenge of pale straw with a point. Split, it
 *  shows its two flat orange lentils, one over the other. */
const LENTIL_POD: Readonly<Record<'closed' | 'open', readonly string[]>> = {
  closed: ['.s.......', '.LLL.....', 'LLMMMM...', 'LMMdMMM..', '.MMMMdMD.', '..MMMMMDD', '....DDDDD', '........d'],
  open: ['.s.......', '.LLL.....', 'LOOoxM...', 'LOooxOo..', '.xxxOooxD', '..MMOooxD', '....DxxDD', '........d'],
}
const LENTIL_TONES: Stamp['legend'] = {
  s: ['palha', -3],
  L: ['palha', 2],
  M: ['palha', 1],
  D: ['palha', -1],
  d: ['palha', -3],
  O: ['laranja', 2],
  o: ['laranja', 0],
  x: ['laranja', -4],
}

function lentil(
  w: number,
  h: number,
  spread: number,
  arches: readonly Arch[],
  look: (i: number) => readonly [string, number],
  on?: (c: Canvas, at: Pt, tone: number, i: number) => void,
): Canvas {
  return plant(w, h, (c, cx, foot) => {
    const tall = foot - 4
    const curves = arches.map(([out, up, tone]) => ({
      tone,
      at: (t: number): Pt => [
        cx + (out / 23) * spread * Math.sin((t * Math.PI) / 2),
        foot -
          tall * up * Math.sin(Math.min(1, t * 1.25) * (Math.PI / 2)) +
          tall * 0.22 * Math.max(0, t - 0.6) ** 2 * 6,
      ],
    }))
    curves.forEach(({ at, tone }, i) => {
      const [family, shift] = look(i)
      for (let k = 0; k < 24; k++) line(at(k / 24), at((k + 1) / 24), (x, y) => put(c, x, y, family, tone + shift))
      const side = arches[i]![0] < 0 ? -1 : 1
      for (const t of [0.34, 0.58, 0.8, 1]) {
        const [x, y] = at(t)
        featherLeaf(c, [x, y], side < 0 ? -128 : -52, spread * 0.3, 1, family, tone + shift, 1.3)
      }
    })
    if (on) curves.forEach(({ at, tone }, i) => [0.62, 0.98].forEach((t, k) => on(c, at(t), tone, i * 2 + k)))
  })
}

function lentilha(): Stage[] {
  const green = (): readonly [string, number] => ['folha-clara', 0]
  const f = lentil(48, 28, 20, LENTIL_ARCHES, green, (c, [x, y], _tone, i) => {
    if (i % 3 === 2) return
    for (const [dx, dy, t] of [
      [0, 0, 3],
      [1, 0, 2],
      [0, 1, 1],
      [1, 1, 0],
    ] as const)
      put(c, Math.round(x) + dx, Math.round(y) - 2 + dy, 'algodao', t)
  })
  const m = lentil(56, 38, 21, LENTIL_ARCHES, (i) => (i % 2 ? ['palha', -1] : ['grama', 0]))
  for (const [dx, up, open] of LENTIL_PODS) {
    const rows = LENTIL_POD[open ? 'open' : 'closed'].map((row) => (dx > 0 ? [...row].reverse().join('') : row))
    setOff(m, (layer) => stamp(layer, { rows, legend: LENTIL_TONES }, 28 + dx - 4, m.H - 2 - up))
  }
  return [
    seedStage(),
    stage('broto', 'Broto', sprout(14, 12, 'folha-clara', 3)),
    stage('jovem', 'Jovem', lentil(34, 20, 13, LENTIL_ARCHES.slice(0, 4), green)),
    stage('flor', 'Flor', f),
    stage('maduro', 'Maduro', m),
  ]
}

export const CROPS: readonly CropPiece[] = [
  [
    'linhaca',
    'Linhaça',
    'Crop: flax by stage (seed mound, sprout, thin stems, a spray in sky-blue flowers, straw stems tipped with round golden seed balls). One plant per plot tile.',
    linhaca(),
    [...FLAT_CROP, FINE_LEAVES],
  ],
  [
    'grao-de-bico',
    'Grão-de-bico',
    'Crop: chickpea by stage (seed mound, sprout, ferny bush, bush in lilac flower, yellowing bush with plump straw pods, some split on a cream pea). One plant per plot tile.',
    graoDeBico(),
    [...FLAT_CROP, FINE_LEAVES],
  ],
  [
    'lentilha',
    'Lentilha',
    'Crop: lentil by stage (seed mound, sprout, low arching stems, stems in small white flowers, straw stems hung with flat pods of two orange lentils). One plant per plot tile.',
    lentilha(),
    [...FLAT_CROP, FINE_LEAVES],
  ],
]
