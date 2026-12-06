import { Canvas, type Tone } from './painter'
import { type CropPiece, type Stage, seedStage } from './crop-piece'
import { stage, mound, stem, L } from './lote1'

// ---------- Mandioca (planted as a stem cutting; tall shrub with hand-shaped leaves on red stalks) ----------
const PALM = ['#.#.#', '#.#.#', '#####', '.###.', '..#..'] // a hand-shaped leaf (5 lobes)
const PALM_S = ['#.#', '###', '.#.']
function stalk(cv: Canvas, x: number, y0: number, y1: number, fam = 'madeira', base = 0) {
  for (let y = y0; y < y1 + 1; y++) {
    cv.dot(x, y, fam, base - (y % 3 === 0 ? 1 : 0))
  }
  return cv
}

function mandioca(): Stage[] {
  const s = new Canvas(7, 5) // the cutting (maniva) in its mound
  stalk(s, 3, 0, 2, 'madeira', 0)
  s.dot(3, 0, 'algodao', -1)
  mound(s)
  const b = new Canvas(9, 8)
  stalk(b, 4, 2, 5)
  b.stamp(PALM_S, 1, 0, 'grama', { base: 1, ...L })
  b.stamp(PALM_S, 5, 1, 'grama', { base: 1, ...L })
  mound(b, true)
  function shrub(
    cv: Canvas,
    h: number,
    leaves: readonly (readonly [x: number, y: number, big: boolean, base: number])[],
  ) {
    const x = Math.floor(cv.w / 2)
    stalk(cv, x, cv.h - 2 - h, cv.h - 3)
    stalk(cv, x + 1, cv.h - 2 - h + 2, cv.h - 3, 'madeira', -2)
    for (const [lx, ly, big, base] of leaves) {
      const stamp = big ? PALM : PALM_S
      // the leaf's red stalk back to the stem
      const cx = lx + Math.floor(stamp[0]!.length / 2)
      cv.stamp(stamp, lx, ly, 'folha', { base: base, ...L })
      cv.dot(cx, ly + stamp.length - 1, 'fruta', -1) // the red leaf stalk where it meets the leaf
    }
    return cv
  }

  const j = shrub(new Canvas(15, 14), 9, [
    [1, 3, true, 1],
    [9, 2, true, 1],
    [5, 0, true, 2],
  ])
  mound(j)
  const c = shrub(new Canvas(19, 22), 16, [
    [0, 8, true, 1],
    [13, 7, true, 1],
    [3, 3, true, 1],
    [11, 2, true, 2],
    [7, 0, true, 2],
    [2, 12, false, 1],
    [14, 11, false, 1],
  ])
  mound(c)
  const m = shrub(new Canvas(21, 28), 22, [
    [0, 12, true, 0],
    [15, 11, true, 0],
    [2, 6, true, 1],
    [14, 5, true, 1],
    [5, 2, true, 2],
    [11, 1, true, 2],
    [8, 0, true, 2],
    [1, 17, false, 1],
    [17, 16, false, 1],
    [6, 8, true, 1],
    [10, 7, true, 1],
  ])
  m.stamp(['.####.', '######'], 7, 25, 'terra-arada', { base: 1, shadow: 0 }) // the soil heaved by the roots
  m.stamp(['#.', '.#'], 6, 25, 'madeira-escura', { base: 0, light: 0, dark: 0, shadow: 0 })
  m.stamp(['.#', '#.'], 13, 25, 'madeira-escura', { base: 0, light: 0, dark: 0, shadow: 0 })
  mound(m)
  return [
    ['semente', 'Maniva', ...s.rows(), { own: true }],
    stage('broto', 'Broto', b),
    stage('jovem', 'Jovem', j),
    stage('crescida', 'Crescida', c),
    stage('madura', 'Madura', m),
  ]
}

// ---------- Cana (planted as cuttings; clump of jointed stalks, long arching leaves) ----------
const ARCH_R = ['..####.', '.#....#', '#......'] // a long blade arching out to the right
const ARCH_L = ['.####..', '#....#.', '......#']
function cana(): Stage[] {
  const s = new Canvas(9, 3)
  s.stamp(['######'], 1, 0, 'grama', { base: -1, light: 1, dark: 1, shadow: 0 })
  s.dot(3, 0, 'palha', 0)
  s.dot(5, 0, 'palha', 0)
  mound(s)
  const b = new Canvas(9, 8)
  for (const [x, h] of [
    [3, 4],
    [5, 5],
  ] as const) {
    for (let y = 6 - h; y < 6; y++) {
      b.dot(x, y, 'grama', x === 3 ? 1 : 0)
    }
  }
  b.stamp(['#...', '.#..'], 1, 1, 'grama', { base: 1, light: 0, dark: 0, shadow: 0 })
  mound(b, true)
  function clump(cv: Canvas, canes: readonly (readonly [x: number, h: number])[], ripe = false) {
    const bottom = cv.h - 3
    for (const [x, h] of canes) {
      // canes two pixels wide, a pixel apart (the line between reads as their edge)
      for (let y = bottom - h; y < bottom + 1; y++) {
        const joint = (bottom - y) % 4 === 0 && y < bottom - 1
        const [lit, shd]: [Tone, Tone] = [
          joint ? ['palha', 1] : ripe ? ['palha', -1] : ['grama', -1],
          joint ? ['palha', -2] : ripe ? ['uva', 1] : ['folha', 0],
        ]
        cv.dot(x, y, ...lit)
        cv.dot(x + 1, y, ...shd)
      }
    }
    for (const [i, [x, h]] of [...canes.entries()]) {
      // a fountain of long blades from each top, and some lower down
      const top = bottom - h
      for (const dy of h > 12 ? [0, 3] : [0]) {
        if (i % 2 === 0 || dy === 0) {
          cv.stamp(ARCH_L, x - 6, top + dy, dy ? 'folha' : 'grama', { base: 1, light: 1, dark: 1, shadow: 0 })
        }
        if (i % 2 === 1 || dy === 0) {
          cv.stamp(ARCH_R, x + 1, top + dy, 'grama', { base: dy ? 1 : 2, light: 1, dark: 1, shadow: 0 })
        }
      }
    }
    return cv
  }

  const j = clump(new Canvas(19, 14), [
    [6, 7],
    [9, 9],
    [12, 6],
  ])
  mound(j)
  const c = clump(new Canvas(23, 24), [
    [5, 13],
    [8, 18],
    [11, 16],
    [14, 14],
    [17, 11],
  ])
  mound(c)
  const m = clump(
    new Canvas(25, 34),
    [
      [5, 20],
      [8, 27],
      [11, 24],
      [14, 28],
      [17, 22],
      [20, 17],
    ],
    true,
  )
  mound(m)
  return [
    ['semente', 'Tolete', ...s.rows(), { own: true }],
    stage('broto', 'Broto', b),
    stage('jovem', 'Jovem', j),
    stage('crescida', 'Crescida', c),
    stage('madura', 'Madura', m),
  ]
}

// ---------- Café (glossy shrub; white flowers; red cherries along the branches) ----------
const GLOSSY = ['.##.', '####', '.##.']
function cafe(): Stage[] {
  const b = new Canvas(9, 7)
  stem(b, 4, 2, 4, 'madeira', 0)
  b.stamp(['##.', '###'], 1, 0, 'pinho', { base: 2, ...L })
  b.stamp(['.##', '###'], 5, 0, 'pinho', { base: 2, ...L })
  mound(b, true)
  function shrub(cv: Canvas, layers: readonly number[]) {
    const x = Math.floor(cv.w / 2)
    const top = cv.h - 2 - layers.length * 3 - 2
    stalk(cv, x, top + 2, cv.h - 3, 'madeira-escura', 1)
    for (const [i, n] of [...layers.entries()]) {
      // tiers of branches, wider at the bottom
      const y = top + i * 3
      for (let k = 0; k < n; k++) {
        const lx = x - n * 2 + k * 4
        cv.stamp(GLOSSY, lx, y + (k % 2), 'pinho', { base: i < 2 ? 2 : 1, light: 2, dark: 1, shadow: 1 })
      }
    }
    return cv
  }

  const j = shrub(new Canvas(13, 12), [1, 2, 2])
  mound(j)
  const c = shrub(new Canvas(17, 18), [1, 2, 3, 3, 4])
  mound(c)
  const f = shrub(new Canvas(17, 18), [1, 2, 3, 3, 4])
  for (const [x, y] of [
    [5, 6],
    [10, 5],
    [3, 10],
    [12, 9],
    [8, 12],
    [6, 2],
  ] as const) {
    f.stamp(['+#'], x, y, 'algodao', { base: 0, light: 0, dark: 0, shadow: 1 })
  }
  mound(f)
  const m = shrub(new Canvas(17, 20), [1, 2, 3, 4, 4, 4])
  for (const [x, y] of [
    [5, 6],
    [10, 5],
    [3, 10],
    [12, 9],
    [8, 12],
    [6, 3],
    [2, 14],
    [13, 13],
    [9, 8],
    [5, 15],
    [11, 16],
  ] as const) {
    m.stamp(['##', '#-'], x, y, 'fruta', { base: 0, light: 2, dark: 0, shadow: 1 })
  }
  mound(m)
  return [
    seedStage(),
    stage('muda', 'Muda', b),
    stage('jovem', 'Jovem', j),
    stage('flor', 'Flor', f),
    stage('maduro', 'Maduro', m),
  ]
}

export const CROPS: readonly CropPiece[] = [
  [
    'mandioca',
    'Mandioca',
    'Crop: cassava by stage (stem cutting in its mound, sprout, young shrub, tall shrub with hand-shaped leaves on red stalks, ripe with the soil heaved by its roots). One plant per plot tile.',
    mandioca(),
  ],
  [
    'cana',
    'Cana',
    'Crop: sugarcane by stage (cutting laid in its mound, two shoots, young clump, tall clump of jointed canes, ripe canes with purple bands). One plant per plot tile.',
    cana(),
  ],
  [
    'cafe',
    'Café',
    'Crop: coffee by stage (seed mound, seedling, young shrub, shrub in white flower, shrub with red cherries along the branches). One plant per plot tile.',
    cafe(),
  ],
]
