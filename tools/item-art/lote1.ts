import { Canvas } from './painter'
import { type CropPiece, type Stage, seedStage } from './crop-piece'

const MOUND = ['.66266.', '2222222']
const MOUND_S = ['.626.', '22222']
/** A grown stage: the canvas' trimmed rows with their own legend. */
export function stage(key: string, label: string, cv: Canvas): Stage {
  const [rows, legend] = cv.rows()
  return [key, label, rows, legend, { own: true }]
}

export function mound(cv: Canvas, small = false, y?: number) {
  const m = small ? MOUND_S : MOUND
  const w = m[0]!.length
  const x = Math.floor(cv.w / 2) - Math.floor(w / 2)
  return cv.stamp(m, x, y === undefined ? cv.h - 2 : y, 'terra-arada', { shadow: 0 })
}

export function stem(cv: Canvas, x: number, y0: number, y1: number, family = 'grama', base = -1) {
  for (let y = y0; y < y1 + 1; y++) {
    cv.dot(x, y, family, base)
  }
  return cv
}

export const L = { light: 1, dark: 2, shadow: 2 } // the default leaf look: lit top-left rim, dark lower rim, contact shadow
// ---------- Rabanete ----------
const KIDNEY = ['.##.', '####', '.##.']
const LOBE_R = ['...##.', '..####', '.##||.', '.#|#..', '.|....', '|.....']
const UP = ['.##.', '####', '#|##', '#|##', '.|#.', '.|..', '.|..']
const ROOT = ['.##.', '####', '####', '.##.']
function rabanete(): Stage[] {
  const b = new Canvas(11, 7)
  stem(b, 5, 2, 4)
  b.stamp(KIDNEY, 1, 0, 'grama', { base: 1, ...L })
  b.stamp(KIDNEY, 6, 0, 'grama', { base: 1, ...L })
  mound(b, true)
  const j = new Canvas(13, 10)
  j.stamp(LOBE_R, 1, 1, 'folha', { base: 0, flip: true, ...L })
  j.stamp(LOBE_R, 6, 1, 'folha', { base: 0, ...L })
  j.stamp(UP, 5, 0, 'grama', { base: 0, ...L })
  j.stamp(LOBE_R.slice(1), 0, 3, 'grama', { base: 1, flip: true, ...L })
  j.stamp(LOBE_R.slice(1), 7, 3, 'grama', { base: 1, ...L })
  mound(j)
  const m = new Canvas(15, 14)
  m.stamp(LOBE_R, 1, 2, 'folha', { base: 0, flip: true, ...L })
  m.stamp(LOBE_R, 8, 2, 'folha', { base: 0, ...L })
  m.stamp(UP, 5, 0, 'grama', { base: 0, ...L })
  m.stamp(UP, 7, 1, 'folha', { base: 1, ...L })
  m.stamp(LOBE_R, 0, 4, 'grama', { base: 1, flip: true, ...L })
  m.stamp(LOBE_R, 8, 4, 'grama', { base: 1, ...L })
  m.stamp(ROOT, 5, 8, 'rabanete', { base: 0, light: 2, dark: 1, grad: 1, shadow: 1 })
  m.stamp(['.666666.', '22222222'], 3, 12, 'terra-arada', { shadow: 0 })
  m.dot(7, 13, 'algodao', 0)
  return [seedStage(), stage('broto', 'Broto', b), stage('jovem', 'Jovem', j), stage('maduro', 'Maduro', m)]
}

// ---------- Alface ----------
const ROUND_S = ['.##.', '####', '.##.']
const ROUND_M = ['.###.', '#####', '#####', '.###.']
const ROUND_L = ['.#.##.', '######', '######', '.####.']
const SKIRT = ['..#.##..', '.######.', '########', '.######.']
const FRILL = ['.#.#.#.', '#######', '#######', '.#####.']
function alface(): Stage[] {
  const b = new Canvas(9, 7)
  stem(b, 4, 3, 4)
  b.stamp(ROUND_S, 1, 1, 'grama', { base: 1, ...L })
  b.stamp(ROUND_S, 4, 1, 'grama', { base: 1, ...L })
  b.stamp(ROUND_S, 2, 0, 'grama', { base: 2, ...L })
  mound(b, true)
  const j = new Canvas(13, 9)
  j.stamp(ROUND_M, 1, 2, 'grama', { base: 0, ...L })
  j.stamp(ROUND_M, 7, 2, 'grama', { base: 0, ...L })
  j.stamp(ROUND_M, 4, 0, 'grama', { base: 1, ...L })
  j.stamp(ROUND_M, 2, 4, 'grama', { base: 1, ...L })
  j.stamp(ROUND_M, 6, 4, 'grama', { base: 1, ...L })
  mound(j)
  const m = new Canvas(17, 11)
  const R = { light: 1, dark: 2, shadow: 2, rim: 2 }
  m.stamp(ROUND_L, 1, 3, 'grama', { base: -2, ...R })
  m.stamp(ROUND_L, 10, 3, 'grama', { base: -2, ...R })
  m.stamp(FRILL, 5, 0, 'grama', { base: -1, ...R })
  m.stamp(ROUND_M, 3, 2, 'grama', { base: -1, ...R })
  m.stamp(ROUND_M, 9, 2, 'grama', { base: -1, ...R })
  m.stamp(ROUND_M, 6, 2, 'grama', { base: 1, ...R })
  m.stamp(SKIRT, 0, 6, 'grama', { base: -1, ...R })
  m.stamp(SKIRT, 9, 6, 'grama', { base: -1, ...R })
  m.stamp(FRILL, 5, 6, 'grama', { base: 0, ...R })
  return [seedStage(), stage('broto', 'Broto', b), stage('jovem', 'Jovem', j), stage('maduro', 'Maduro', m)]
}

// ---------- Feijão ----------
export const TRI = ['.##.##.', '#######', '.#####.', '..###..', '...#...']
const POD = ['#.', '#.', '##', '.-']
export function tri(cv: Canvas, x: number, y: number, family = 'grama', base = 0, flip = false) {
  return cv.stamp(TRI, x, y, family, { base: base, flip: flip, ...L })
}

function feijao(): Stage[] {
  const b = new Canvas(9, 8)
  stem(b, 4, 2, 5)
  b.stamp(['##..', '###.', '.###'], 1, 0, 'grama', { base: 1, ...L })
  b.stamp(['..##', '.###', '###.'], 4, 0, 'grama', { base: 1, ...L })
  mound(b, true)
  const j = new Canvas(15, 12)
  stem(j, 7, 4, 9)
  tri(j, 1, 2, 'folha')
  tri(j, 7, 1, 'folha', undefined, true)
  tri(j, 4, 0, 'grama', 1)
  tri(j, 0, 5, 'grama', 0)
  tri(j, 8, 5, 'grama', 0, true)
  mound(j)
  function bush(cv: Canvas, top = 0, under?: (cv: Canvas) => void) {
    stem(cv, 8, top + 5, cv.h - 3)
    tri(cv, 1, top + 3, 'folha')
    tri(cv, 9, top + 2, 'folha', undefined, true)
    tri(cv, 5, top + 0, 'grama', 1)
    if (under) {
      under(cv)
    }
    tri(cv, 0, top + 6, 'grama', 0)
    tri(cv, 10, top + 6, 'grama', 0, true)
    tri(cv, 5, top + 5, 'grama', 1)
    return cv
  }

  const f = bush(new Canvas(17, 14))
  for (const [x, y] of [
    [3, 2],
    [12, 4],
    [7, 9],
    [14, 9],
    [1, 9],
  ] as const) {
    f.stamp(['+#', '#-'], x, y, 'flor', { base: 0, light: 0, dark: 0, shadow: 1 })
  }
  mound(f)
  function pods(cv: Canvas) {
    for (const [x, y] of [
      [3, 8],
      [6, 9],
      [11, 8],
      [14, 9],
      [9, 10],
    ] as const) {
      cv.stamp(POD, x, y, 'palha', { base: 0, light: 1, dark: 1, shadow: 1 })
    }
  }

  const m = bush(new Canvas(17, 15), undefined, pods)
  m.stamp(['##', '#.'], 9, 1, 'palha', { base: 0 }) // a yellowing leaf: the plant is drying
  m.stamp(['.#', '##'], 2, 4, 'palha', { base: -1 })
  mound(m)
  return [
    seedStage(),
    stage('broto', 'Broto', b),
    stage('jovem', 'Jovem', j),
    stage('flor', 'Flor', f),
    stage('maduro', 'Maduro', m),
  ]
}

// ---------- Couve ----------
const OVAL_R = ['..#.##', '.####+', '###++#', '#++##.', '+###..'] // a big leaf rising to the right
const PADDLE = ['.###.', '#####', '#####', '#####', '.###.', '..#..']
function couve(): Stage[] {
  const b = new Canvas(9, 6)
  stem(b, 4, 2, 3, 'couve')
  b.stamp(['.##', '###', '##.'], 1, 0, 'couve', { base: 1, ...L })
  b.stamp(['##.', '###', '.##'], 5, 0, 'couve', { base: 1, ...L })
  mound(b, true)
  const j = new Canvas(15, 10)
  j.stamp(OVAL_R, 0, 2, 'couve', { base: 0, flip: true, ...L })
  j.stamp(OVAL_R, 8, 2, 'couve', { base: 0, ...L })
  j.stamp(PADDLE, 5, 0, 'couve', { base: 1, ...L })
  stem(j, 7, 6, 7, 'couve', -1)
  mound(j)
  const m = new Canvas(19, 18)
  m.stamp(OVAL_R, 0, 3, 'couve', { base: -1, flip: true, ...L })
  m.stamp(OVAL_R, 13, 3, 'couve', { base: -1, ...L })
  m.stamp(PADDLE, 7, 0, 'couve', { base: 0, ...L })
  const side = ['..##.##', '.####+#', '###++##', '#++###.', '+####..']
  m.stamp(side, 1, 6, 'couve', { base: 1, flip: true, ...L })
  m.stamp(side, 11, 6, 'couve', { base: 1, ...L })
  m.stamp(['.###.', '#####', '##+##', '#+#+#', '.#+#.', '..+..'], 7, 4, 'couve', { base: 1, ...L })
  for (let y = 11; y < 16; y++) {
    // the stem with the scars of picked leaves
    m.dot(9, y, 'couve', y % 2 ? -2 : -1)
    m.dot(10, y, 'couve', -3)
  }
  mound(m)
  return [seedStage(), stage('broto', 'Broto', b), stage('jovem', 'Jovem', j), stage('maduro', 'Maduro', m)]
}

export const CROPS: readonly CropPiece[] = [
  [
    'rabanete',
    'Rabanete',
    'Crop: radish by stage (seed mound, kidney-leaf sprout, rosette, rosette with the pink root out of the soil). One plant per plot tile.',
    rabanete(),
  ],
  [
    'alface',
    'Alface',
    'Crop: lettuce by stage (seed mound, three-leaf sprout, loose rosette, full head). One plant per plot tile.',
    alface(),
  ],
  [
    'feijao',
    'Feijão',
    'Crop: bean by stage (seed mound, two heart leaves, trifoliate bush, bush in lilac flower, drying bush with pods). One plant per plot tile.',
    feijao(),
  ],
  [
    'couve',
    'Couve',
    'Crop: kale by stage (seed mound, round blue-green sprout, young fan, stem with a crown of big leaves to pick). One plant per plot tile; picked many times.',
    couve(),
  ],
]
