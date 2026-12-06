import { Canvas, type Spot, type Tone } from './painter'
import { type CropPiece, type Stage, seedStage } from './crop-piece'
import { stage, mound, stem, L } from './lote1'
import { vine } from './lote2'
import { zip } from '../lib/seq'

// ---------- Abóbora (runner, big leaves, ribbed orange pumpkin) ----------
const PUMPKIN = [
  '....#.#....',
  '..#######..',
  '.#########.',
  '###########',
  '###########',
  '###########',
  '.#########.',
  '..#######..',
]
const RIBS = [
  '...........',
  '...|...|...',
  '..|..|..|..',
  '..|..|..|..',
  '..|..|..|..',
  '..|..|..|..',
  '...|...|...',
  '...........',
]
const HUGE_LEAF = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...']
function abobora(): Stage[] {
  const b = new Canvas(9, 6)
  stem(b, 4, 2, 3)
  b.stamp(['.##', '###', '##.'], 1, 0, 'grama', { base: 1, ...L })
  b.stamp(['##.', '###', '.##'], 5, 0, 'grama', { base: 1, ...L })
  mound(b, true)
  const r = new Canvas(23, 10)
  vine(r, 6, 2, 20)
  for (const [x, y, fl] of [
    [1, 3, true],
    [8, 1, false],
    [15, 3, false],
  ] as const) {
    r.stamp(HUGE_LEAF, x, y, 'folha', { base: 1, flip: fl, ...L })
  }
  mound(r)
  const f = new Canvas(23, 11)
  vine(f, 7, 1, 21)
  for (const [x, y, fl] of [
    [0, 4, true],
    [7, 1, false],
    [15, 3, false],
  ] as const) {
    f.stamp(HUGE_LEAF, x, y, 'folha', { base: 1, flip: fl, ...L })
  }
  f.stamp(['#.#.#', '#####', '.###.', '..#..'], 12, 0, 'milho', { base: 0, light: 1, dark: 1, shadow: 1 }) // big flower
  mound(f)
  const m = new Canvas(25, 13)
  vine(m, 9, 1, 23)
  for (const [x, y, fl] of [
    [0, 4, true],
    [17, 3, false],
  ] as const) {
    m.stamp(HUGE_LEAF, x, y, 'folha', { base: 1, flip: fl, ...L })
  }
  m.stamp(PUMPKIN, 7, 4, 'laranja', { base: 0, light: 2, dark: 2, shadow: 2, grad: 1 })
  m.stamp(RIBS, 7, 4, 'laranja', { base: -1, light: 0, dark: 0, shadow: 0 })
  m.stamp(['#', '#'], 12, 2, 'grama', { base: -1, light: 0, dark: 0, shadow: 0 }) // the stalk
  m.stamp(HUGE_LEAF, 2, 7, 'folha', { base: 2, flip: true, ...L })
  return [
    seedStage(),
    stage('broto', 'Broto', b),
    stage('rama', 'Rama', r),
    stage('flor', 'Flor', f),
    stage('maduro', 'Maduro', m),
  ]
}

// ---------- Batata (bushy, white-lilac flowers, dies back; potatoes at the foot) ----------
const POTLEAF = ['.##.', '####', '####', '.##.']
function bushy(cv: Canvas, famList: readonly Tone[], leaf = POTLEAF, top = 0) {
  const w = cv.w
  const spots: Spot[] = [
    [1, top + 4],
    [w - 5, top + 4],
    [Math.floor(w / 2) - 2, top],
    [3, top + 2],
    [w - 7, top + 2],
    [0, top + 7],
    [w - 4, top + 7],
    [Math.floor(w / 2) - 2, top + 4],
    [Math.floor(w / 2) - 5, top + 6],
    [Math.floor(w / 2) + 1, top + 6],
  ]
  stem(cv, Math.floor(w / 2), top + 3, cv.h - 3, 'grama', -1)
  for (const [[x, y], [fam, base]] of zip(spots, famList)) {
    cv.stamp(leaf, x, y, fam, { base, ...L })
  }
  return cv
}

function batata(): Stage[] {
  const b = new Canvas(9, 7)
  stem(b, 4, 2, 4)
  b.stamp(['.##.', '####', '.##.'], 1, 0, 'folha', { base: 1, ...L })
  b.stamp(['.##.', '####', '.##.'], 4, 0, 'folha', { base: 2, ...L })
  mound(b, true)
  const g: Tone[] = [
    ...Array<Tone>(2).fill(['folha', 1]),
    ...Array<Tone>(3).fill(['folha', 2]),
    ...Array<Tone>(2).fill(['grama', 0]),
    ...Array<Tone>(3).fill(['grama', 1]),
  ]
  const j = bushy(new Canvas(13, 11), g.slice(0, 7))
  mound(j)
  const f = bushy(new Canvas(15, 13), g)
  for (const [x, y] of [
    [3, 1],
    [7, 0],
    [11, 2],
    [5, 5],
  ] as const) {
    f.stamp(['+#', '#-'], x, y, 'algodao', { base: 0, light: 0, dark: 0, shadow: 1 })
    f.dot(x + 1, y + 1, 'milho', 1)
  }
  mound(f)
  const y: Tone[] = [
    ['folha', 0],
    ['folha', 1],
    ['palha', 0],
    ['folha', 1],
    ['folha', 1],
    ['palha', -1],
    ['grama', 0],
    ['folha', 2],
    ['grama', 0],
    ['palha', 0],
  ]
  const m = bushy(new Canvas(17, 15), y, undefined, 0)
  m.stamp(['.666666666666.', '22222222222222'], 1, 12, 'terra-arada', { shadow: 0 })
  for (const [x, yy] of [
    [1, 10],
    [11, 10],
    [6, 11],
  ] as const) {
    m.stamp(['.###.', '#####', '.###.'], x, yy, 'capacho', { base: 1, light: 2, dark: 1, shadow: 2 })
    m.dot(x + 2, yy + 1, 'capacho', -2)
  }
  return [
    seedStage(),
    stage('broto', 'Broto', b),
    stage('jovem', 'Jovem', j),
    stage('flor', 'Flor', f),
    stage('maduro', 'Maduro', m),
  ]
}

// ---------- Morango (low rosette, white flowers, red berries hanging out) ----------
const TRIF = ['##.##', '#####', '.###.', '..#..']
const BERRY = ['###', '###', '.#.']
function morango(): Stage[] {
  const b = new Canvas(9, 6)
  stem(b, 4, 2, 3)
  b.stamp(['##.##', '#####'], 2, 0, 'folha', { base: 2, ...L })
  mound(b, true)
  function rosette(cv: Canvas, top = 0) {
    const w = cv.w
    const spots: Spot[] = [
      [0, top + 3],
      [w - 5, top + 3],
      [Math.floor(w / 2) - 2, top],
      [2, top + 5],
      [w - 7, top + 5],
    ]
    for (const [[x, y], base] of zip(spots, [1, 1, 2, 2, 2])) {
      cv.stamp(TRIF, x, y, 'folha', { base, ...L })
    }
    return cv
  }

  const j = rosette(new Canvas(13, 10))
  mound(j)
  const f = rosette(new Canvas(15, 11))
  for (const [x, y] of [
    [1, 2],
    [12, 4],
    [7, 6],
  ] as const) {
    f.stamp(['.#.', '#+#', '.#.'], x, y, 'algodao', { base: 0, light: 0, dark: 0, shadow: 1 })
    f.dot(x + 1, y + 1, 'milho', 1)
  }
  mound(f)
  const m = rosette(new Canvas(17, 12))
  for (const [x, y] of [
    [0, 6],
    [13, 6],
    [4, 8],
    [10, 8],
  ] as const) {
    m.stamp(['.#', '#.'], x + 1, y - 1, 'grama', { base: 0, light: 0, dark: 0, shadow: 0 })
    m.stamp(BERRY, x, y, 'fruta', { base: 0, light: 2, dark: 1, shadow: 1 })
    m.dot(x + 1, y + 1, 'milho', 1)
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

// ---------- Batata-doce (sprawling vine, heart leaves with purple stems, purple-pink root) ----------
const HEARTLEAF = ['##.##', '#####', '#####', '.###.', '..#..']
function batataDoce(): Stage[] {
  const b = new Canvas(9, 6)
  stem(b, 4, 2, 3, 'uva', 1)
  b.stamp(['##.##', '#####', '.###.'], 2, 0, 'grama', { base: 1, ...L })
  mound(b, true)
  function sprawl(cv: Canvas, n: number) {
    const w = cv.w
    vine(cv, cv.h - 4, 1, w - 2, 'uva')
    const spots: (readonly [x: number, y: number, flip: boolean])[] = [
      [1, cv.h - 9, true],
      [w - 7, cv.h - 9, false],
      [Math.floor(w / 2) - 3, cv.h - 11, false],
      [4, cv.h - 7, false],
      [w - 10, cv.h - 7, true],
      [Math.floor(w / 2) - 2, cv.h - 8, true],
    ]
    for (const [[x, y, fl], base] of zip(spots.slice(0, n), [0, 0, 1, 1, 1, 2])) {
      cv.stamp(HEARTLEAF, x, y, 'grama', { base, flip: fl, ...L })
    }
    return cv
  }

  const j = sprawl(new Canvas(19, 12), 4)
  mound(j)
  const c = sprawl(new Canvas(23, 13), 6)
  mound(c)
  const m = sprawl(new Canvas(23, 14), 6)
  m.stamp(['..####.', '.######', '#######', '.#####.'], 8, 9, 'rabanete', { base: -1, light: 2, dark: 1, shadow: 1 })
  m.stamp(['.66666666666.', '2222222222222'], 5, 12, 'terra-arada', { shadow: 0 })
  return [
    seedStage(),
    stage('broto', 'Broto', b),
    stage('jovem', 'Jovem', j),
    stage('rama', 'Rama', c),
    stage('maduro', 'Maduro', m),
  ]
}

export const CROPS: readonly CropPiece[] = [
  [
    'abobora',
    'Abóbora',
    'Crop: pumpkin by stage (seed mound, sprout, runner vine with big leaves, vine with a yellow flower, ribbed orange pumpkin on the ground). One plant per plot tile.',
    abobora(),
  ],
  [
    'batata',
    'Batata',
    'Crop: potato by stage (seed mound, sprout, leafy bush, bush in white flower, yellowing bush with potatoes dug at the foot). One plant per plot tile.',
    batata(),
  ],
  [
    'morango',
    'Morango',
    'Crop: strawberry by stage (seed mound, sprout, low rosette, rosette in white flower, rosette with red berries hanging out). One plant per plot tile; picked many times.',
    morango(),
  ],
  [
    'batata-doce',
    'Batata-doce',
    'Crop: sweet potato by stage (seed mound, sprout, young vine, sprawling vine with heart leaves on purple stems, vine with the rose-purple root out of the soil). One plant per plot tile.',
    batataDoce(),
  ],
]
