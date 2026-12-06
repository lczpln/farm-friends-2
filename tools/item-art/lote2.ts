import { Canvas, type Spot, type Tone } from './painter'
import { type CropPiece, type Stage, seedStage } from './crop-piece'
import { stage, mound, stem, L } from './lote1'
import { zip } from '../lib/seq'

// ---------- Melancia (runner on the ground) ----------
export function vine(cv: Canvas, y: number, x0: number, x1: number, family = 'grama') {
  for (let x = x0; x < x1 + 1; x++) {
    cv.dot(x, y + (Math.floor(x / 3) % 2 ? 1 : 0), family, -1)
  }
}

export const BIGVLEAF = ['.#.##.', '######', '.#####', '..###.', '...#..']
function melancia(): Stage[] {
  const b = new Canvas(9, 6)
  stem(b, 4, 2, 3)
  b.stamp(['###', '###'], 1, 0, 'grama', { base: 1, ...L })
  b.stamp(['###', '###'], 5, 0, 'grama', { base: 1, ...L })
  mound(b, true)
  const r = new Canvas(21, 9)
  vine(r, 5, 2, 18)
  for (const [x, y, fl] of [
    [2, 2, true],
    [8, 1, false],
    [14, 3, false],
  ] as const) {
    r.stamp(BIGVLEAF, x, y, 'grama', { base: 0, flip: fl, ...L })
  }
  mound(r)
  const f = new Canvas(23, 10)
  vine(f, 6, 1, 21)
  for (const [x, y, fl] of [
    [1, 3, true],
    [7, 1, false],
    [14, 2, false],
    [17, 4, true],
  ] as const) {
    f.stamp(BIGVLEAF, x, y, 'grama', { base: 0, flip: fl, ...L })
  }
  for (const [x, y] of [
    [6, 1],
    [13, 2],
  ] as const) {
    f.stamp(['#+#', '.#.'], x, y, 'milho', { base: 0, light: 0, dark: 0, shadow: 1 })
  }
  mound(f)
  const m = new Canvas(25, 12)
  vine(m, 8, 1, 23)
  for (const [x, y, fl] of [
    [0, 4, true],
    [18, 3, false],
    [3, 2, false],
  ] as const) {
    m.stamp(BIGVLEAF, x, y, 'grama', { base: 0, flip: fl, ...L })
  }
  const melon = [
    '...#######...',
    '.###########.',
    '#############',
    '#############',
    '#############',
    '.###########.',
    '...#######...',
  ]
  m.stamp(melon, 6, 4, 'grama', { base: -1, light: 2, dark: 2, shadow: 2, grad: 1 })
  const stripes = [
    '....####.....',
    '.###....####.',
    '....#####...#',
    '###.....####.',
    '...#####....#',
    '.####....###.',
    '.............',
  ]
  m.stamp(stripes, 6, 4, 'pinho', { base: 0, light: 0, dark: 0, shadow: 0 })
  for (const [x, y] of [
    [8, 5],
    [9, 5],
    [7, 6],
  ] as const) {
    // gloss
    m.dot(x, y, 'grama', 2)
  }
  m.stamp(BIGVLEAF, 1, 7, 'grama', { base: 1, flip: true, ...L })
  return [
    seedStage(),
    stage('broto', 'Broto', b),
    stage('rama', 'Rama', r),
    stage('flor', 'Flor', f),
    stage('maduro', 'Maduro', m),
  ]
}

// ---------- Cenoura (feathery fronds, orange shoulder) ----------
const FEATHER_UP = ['.#.', '###', '#|#', '.|.', '#|#', '.|.', '.|.', '.|.']
const FEATHER_R = ['...##', '..###', '.#|#.', '##|..', '.|#..', '.|...', '|....', '|....']
function cenoura(): Stage[] {
  const b = new Canvas(9, 7)
  b.stamp(FEATHER_R.slice(3), 4, 0, 'grama', { base: 1, ...L })
  b.stamp(FEATHER_R.slice(3), 0, 0, 'grama', { base: 0, flip: true, ...L })
  mound(b, true)
  const j = new Canvas(13, 11)
  j.stamp(FEATHER_R, 1, 1, 'grama', { base: 0, flip: true, ...L })
  j.stamp(FEATHER_R, 7, 1, 'grama', { base: 0, ...L })
  j.stamp(FEATHER_UP, 5, 0, 'grama', { base: 1, ...L })
  mound(j)
  const m = new Canvas(17, 16)
  m.stamp(FEATHER_R, 2, 2, 'folha', { base: 1, flip: true, ...L })
  m.stamp(FEATHER_R, 10, 2, 'folha', { base: 1, ...L })
  m.stamp([...FEATHER_UP, ...['.|.']], 7, 0, 'grama', { base: 1, ...L })
  m.stamp(FEATHER_R, 3, 4, 'grama', { base: 1, flip: true, ...L })
  m.stamp(FEATHER_R, 9, 4, 'grama', { base: 1, ...L })
  m.stamp(['.#####.', '#######', '.#####.', '..###..'], 5, 11, 'laranja', { base: 0, light: 2, dark: 1, shadow: 1 })
  m.stamp(['.666.666.', '222222222'], 4, 14, 'terra-arada', { shadow: 0 })
  return [seedStage(), stage('broto', 'Broto', b), stage('jovem', 'Jovem', j), stage('maduro', 'Maduro', m)]
}

// ---------- Amendoim (low clover bush, yellow flowers, yellowing when ripe) ----------
const QUAD = ['##.##', '#####', '.###.', '..#..'] // four leaflets
function amendoim(): Stage[] {
  const b = new Canvas(9, 6)
  stem(b, 4, 2, 3)
  b.stamp(['##.##', '#####'], 2, 0, 'grama', { base: 1, ...L })
  mound(b, true)
  function bush(cv: Canvas, fams: readonly Tone[], top = 0) {
    stem(cv, Math.floor(cv.w / 2), top + 4, cv.h - 3)
    const spots: Spot[] = [
      [1, top + 3],
      [cv.w - 6, top + 3],
      [Math.floor(cv.w / 2) - 2, top],
      [3, top + 5],
      [cv.w - 8, top + 5],
      [Math.floor(cv.w / 2) - 2, top + 4],
    ]
    for (const [[x, y], [fam, base]] of zip(spots, fams)) {
      cv.stamp(QUAD, x, y, fam, { base, ...L })
    }
    return cv
  }

  const g: Tone[] = [
    ['grama', 0],
    ['grama', 0],
    ['grama', 1],
    ['grama', 1],
    ['grama', 1],
    ['grama', 2],
  ]
  const j = bush(new Canvas(13, 11), g.slice(0, 5))
  mound(j)
  const f = bush(new Canvas(15, 12), g)
  for (const [x, y] of [
    [2, 3],
    [11, 4],
    [7, 2],
    [4, 8],
    [10, 8],
  ] as const) {
    f.stamp(['+'], x, y, 'milho', { base: 0, light: 0, dark: 0, shadow: 1 })
  }
  mound(f)
  const y: Tone[] = [
    ['palha', -1],
    ['grama', 0],
    ['palha', 0],
    ['grama', 1],
    ['palha', 0],
    ['grama', 1],
  ]
  const m = bush(new Canvas(15, 13), y)
  for (const [x, yy] of [
    [3, 10],
    [10, 10],
  ] as const) {
    m.stamp(['##', '-#'], x, yy, 'palha', { base: 1, light: 1, dark: 1, shadow: 1 }) // pods dug at the foot
  }
  mound(m)
  return [
    seedStage(),
    stage('broto', 'Broto', b),
    stage('jovem', 'Jovem', j),
    stage('flor', 'Flor', f),
    stage('maduro', 'Maduro', m),
  ]
}

// ---------- Girassol (tall stalk, big head facing the light) ----------
const BIGLEAF = ['.###.', '#####', '#####', '.##..', '..#..']
const HEAD_PETALS = [
  '...#.#.#...',
  '..#######..',
  '.#########.',
  '###########',
  '.#########.',
  '###########',
  '.#########.',
  '..#######..',
  '...#.#.#...',
]
const DISC = ['.###.', '#####', '#####', '#####', '.###.']
function girassol(): Stage[] {
  const b = new Canvas(9, 7)
  stem(b, 4, 2, 4)
  b.stamp(['.##', '###', '##.'], 1, 0, 'grama', { base: 1, ...L })
  b.stamp(['##.', '###', '.##'], 5, 0, 'grama', { base: 1, ...L })
  mound(b, true)
  function plant(cv: Canvas, h: number, leaves: readonly (readonly [y: number, side: number])[]) {
    const x = Math.floor(cv.w / 2)
    for (let y = cv.h - 2 - h; y < cv.h - 2; y++) {
      cv.dot(x, y, 'grama', -1)
      cv.dot(x + 1, y, 'folha', -1)
    }
    for (const [yy, side] of leaves) {
      cv.stamp(BIGLEAF, side < 0 ? x - 5 : x + 2, cv.h - 2 - yy, 'grama', { base: 0, flip: side < 0, ...L })
    }
    return cv
  }

  const j = plant(new Canvas(15, 16), 11, [
    [10, -1],
    [11, 1],
    [6, -1],
    [7, 1],
  ])
  j.stamp(['.###.', '#####', '.###.'], 5, 0, 'grama', { base: 1, ...L })
  mound(j)
  const bt = plant(new Canvas(15, 24), 18, [
    [9, -1],
    [11, 1],
    [14, -1],
    [16, 1],
  ])
  bt.stamp(['.###.', '#####', '#####', '.###.'], 5, 1, 'grama', { base: 0, ...L })
  bt.stamp(['#.#.#'], 5, 0, 'milho', { base: 0, light: 0, dark: 0, shadow: 0 })
  mound(bt)
  const m = plant(new Canvas(17, 30), 20, [
    [9, -1],
    [11, 1],
    [15, -1],
    [17, 1],
  ])
  m.stamp(HEAD_PETALS, 3, 0, 'milho', { base: 0, light: 1, dark: 1, shadow: 2 })
  m.stamp(DISC, 6, 2, 'madeira-escura', { base: -1, light: 1, dark: 1, shadow: 1 })
  for (const [x, y] of [
    [7, 3],
    [9, 4],
    [8, 5],
  ] as const) {
    m.dot(x, y, 'madeira-escura', 1)
  }
  mound(m)
  return [
    seedStage(),
    stage('broto', 'Broto', b),
    stage('jovem', 'Jovem', j),
    stage('botao', 'Botão', bt),
    stage('maduro', 'Maduro', m),
  ]
}

export const CROPS: readonly CropPiece[] = [
  [
    'melancia',
    'Melancia',
    'Crop: watermelon by stage (seed mound, sprout, runner vine, vine in yellow flower, striped melon on the ground). One plant per plot tile.',
    melancia(),
  ],
  [
    'cenoura',
    'Cenoura',
    'Crop: carrot by stage (seed mound, two fronds, feathery tuft, full tuft with the orange shoulder out of the soil). One plant per plot tile.',
    cenoura(),
  ],
  [
    'amendoim',
    'Amendoim',
    'Crop: peanut by stage (seed mound, sprout, low clover bush, bush with small yellow flowers, yellowing bush with pods at the foot). One plant per plot tile.',
    amendoim(),
  ],
  [
    'girassol',
    'Girassol',
    'Crop: sunflower by stage (seed mound, sprout, leafy stalk, tall stalk with a closed bud, big open head). One plant per plot tile.',
    girassol(),
  ],
]
