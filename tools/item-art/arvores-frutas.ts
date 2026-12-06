/**
 * The fruit trees of the world: orange, mango and jabuticaba trees on the project's kit tree, and a grape vine on a
 * two-post trellis (the kit fence). Written by arvores.ts.
 */
import { pyRound } from '../lib/pyFormat'
import type { JsonValue } from '../lib/pyJson'
import { PyRandom } from '../lib/pyRandom'
import {
  type Overlay,
  type Point,
  type TreeSize,
  type TreeStage,
  dots,
  onCrown,
  scatter,
  writeTree as tree,
  writeTreePiece,
} from './fruit-tree'
import { Canvas, type Drawing, grid } from './painter'

const GREEN = { leaf: 'folha', shade: 'pinho', tip: 'grama', bark: 'madeira-escura', ridge: 'madeira' }
const DARK = { leaf: 'pinho', shade: 'pinho', tip: 'folha', bark: 'madeira-escura', ridge: 'madeira' }
const PALE_BARK = { leaf: 'pinho', shade: 'pinho', tip: 'folha', bark: 'pedra', ridge: 'algodao' }
const ORANGE = ['.oo.', 'oOoo', 'oooo', '.oo.']
const MANGO = ['.s', 'mm.', 'mMm', 'mmr', '.rr']
const BERRY = ['jj', 'jJ']
/** Growth stages: sapling, young, adult; the adult's size for flower and fruit. */
function grown(adult: TreeSize, sapling: TreeSize, young: TreeSize): TreeStage[] {
  return [
    ['muda', 'Muda', sapling],
    ['jovem', 'Jovem', young],
    ['adulta', 'Adulta', adult],
    ['flor', 'Flor', adult],
    ['fruta', 'Com fruta', adult],
  ]
}

function laranjeira() {
  const a = { crownW: 40, crownH: 36, trunkH: 14, trunkW: 6 }
  const st = grown(
    a,
    { crownW: 16, crownH: 16, trunkH: 6, trunkW: 3, roots: 0 },
    { crownW: 28, crownH: 26, trunkH: 10, trunkW: 4 },
  )
  const [w, h] = [a.crownW - 4, a.crownH - 4]
  const flores = dots(w, h, scatter(w, h, 22, 3, { size: 2 }), ['f', 'fF'])
  const frutas = dots(w, h, scatter(w, h, 10, 7, { size: 4, low: 0.15 }), ORANGE)
  const ov: Overlay[] = [
    ['flores', [3], onCrown(a, flores, { f: '@algodao+1', F: '@algodao+3' }, undefined, false)],
    ['frutas', [4], onCrown(a, frutas, { o: '@laranja', O: '@laranja+2' })],
  ]
  tree(
    'laranjeira',
    'Laranjeira',
    'Fruit tree: orange tree by stage (sapling, young, adult, white blossom, oranges on the crown).',
    GREEN,
    st,
    ov,
  )
}

function mangueira() {
  const a = { crownW: 50, crownH: 40, trunkH: 14, trunkW: 8 }
  const st = grown(
    a,
    { crownW: 16, crownH: 18, trunkH: 6, trunkW: 3, roots: 0 },
    { crownW: 32, crownH: 28, trunkH: 10, trunkW: 5 },
  )
  const [w, h] = [a.crownW - 4, a.crownH - 4]
  const flores = dots(w, h, scatter(w, h, 16, 11, { size: 3, low: 0 }), ['.p.', 'pPp', '.p.'])
  const frutas = dots(w, h, scatter(w, h, 9, 5, { size: 4, low: 0.35 }), MANGO)
  const ov: Overlay[] = [
    ['flores', [3], onCrown(a, flores, { p: '@milho-1', P: '@milho+1' }, undefined, false)],
    ['frutas', [4], onCrown(a, frutas, { m: '@milho', M: '@milho+2', r: '@laranja', s: '@madeira-escura' })],
  ]
  tree(
    'mangueira',
    'Mangueira',
    'Fruit tree: mango tree by stage (sapling, young, adult with a broad dark crown, yellow flower spikes, mangoes hanging low on the crown).',
    DARK,
    st,
    ov,
  )
}

function jabuticabeira() {
  // jabuticaba fruits grow straight on the trunk and limbs: a short, wide trunk shows under a low crown
  const a = { crownW: 40, crownH: 28, trunkH: 18, trunkW: 9, branches: 3, fork: 8 }
  const st = grown(
    a,
    { crownW: 16, crownH: 14, trunkH: 6, trunkW: 3, roots: 0 },
    { crownW: 28, crownH: 22, trunkH: 12, trunkW: 6 },
  )
  const [tw, th] = [a.trunkW + 4, a.trunkH + 2]
  const onTrunk = (rows: readonly string[], legend: Record<string, string>, line: boolean): JsonValue => ({
    at: [0, 0, 0],
    on: { part: 'tronco', face: 'view', cell: 1, line },
    legend,
    rows,
  })
  const florTr = dots(tw, th, scatter(tw, th, 16, 2, { size: 1 }), ['f'])
  const frutTr = dots(tw, th, scatter(tw, th, 18, 4, { size: 2, gap: 1 }), BERRY)
  const [w, h] = [a.crownW - 4, a.crownH - 4]
  const frutCr = dots(w, h, scatter(w, h, 4, 9, { size: 2, low: 0.6 }), BERRY)
  const ov: Overlay[] = [
    ['flores', [3], onTrunk(florTr, { f: '@algodao+2' }, false)],
    ['frutas', [4], onTrunk(frutTr, { j: '@uva-2', J: '@uva+1' }, true)],
    ['frutas-copa', [4], onCrown(a, frutCr, { j: '@uva-2', J: '@uva+1' })],
  ]
  tree(
    'jabuticabeira',
    'Jabuticabeira',
    'Fruit tree: jabuticaba tree by stage (sapling, young, adult with a pale trunk and a low crown, white flowers on the trunk, dark berries straight on the trunk and limbs).',
    PALE_BARK,
    st,
    ov,
  )
}

// ---- parreira: a grape vine trained on a two-post trellis (the project's kit fence) with a wire between the post tops
/** The vine's drawing; its bottom middle is the trellis' foot (pivot). */
const VW = 32
const VH = 34
/** Tops of the two posts in the drawing (left back, right front). */
const POST_L: Point = [7, 7]
const POST_R: Point = [23, 14]
/** The wire is cut in this many steps from post to post; leaves and bunches sit on the steps. */
const WIRE_STEPS = 8
const LEAF = ['.##.', '####', '####', '.##.']
const LEAF_S = ['##', '##']
const BUNCH = ['.##.', '####', '####', '.###', '.##.', '..#.']
function wire(cv: Canvas) {
  const [x0, y0] = POST_L
  const [x1, y1] = POST_R
  for (let x = x0; x < x1 + 1; x++) {
    cv.dot(x, pyRound(y0 + ((y1 - y0) * (x - x0)) / (x1 - x0)), 'ferro', -1)
  }
}

/** The vine's woody stem winding up the front of the left post (a lighter, greyer wood than the post). */
function trunk(cv: Canvas, top: number) {
  for (let y = top; y < VH - 1; y++) {
    const x = POST_L[0] + 1 + (Math.floor(y / 3) % 2 ? 1 : 0)
    cv.dot(x, y, 'madeira', -1)
    cv.dot(x + 1, y, 'madeira', -3)
  }
}

/** Leaves along the wire from the left post up to the share `upto` of its length, a few hanging below. */
function canopy(cv: Canvas, upto: number, hang = 4, seed = 1) {
  const rnd = new PyRandom(seed)
  const [x0, y0] = POST_L
  const [x1, y1] = POST_R
  const n = Math.trunc(WIRE_STEPS * upto)
  for (let k = 0; k < n + 1; k++) {
    const x = x0 + ((x1 - x0) * k) / WIRE_STEPS
    const y = y0 + ((y1 - y0) * k) / WIRE_STEPS
    cv.stamp(LEAF, pyRound(x) - 2, pyRound(y) - 4, 'folha', { base: 0, light: 1, dark: 1, shadow: 1 })
    cv.stamp(LEAF, pyRound(x) - 1, pyRound(y) - 1, 'folha', { base: -1, light: 1, dark: 1, shadow: 1 })
    if (hang && k % 2 === 0) {
      cv.stamp(LEAF, pyRound(x) - 2 + rnd.choice([-1, 1]), pyRound(y) + rnd.randint(1, hang), 'folha', {
        base: -1,
        light: 1,
        dark: 1,
        shadow: 1,
      })
    }
    if (k % 2 === 1) {
      cv.stamp(LEAF_S, pyRound(x) + 1, pyRound(y) - 5, 'grama', { base: 0, light: 1, dark: 0, shadow: 0 })
    }
  }
}

/** The vine's stages: cutting, young vine up the post, leafy vine along the wire, bunches of grapes. */
function vineStages(): (readonly [key: string, label: string, drawing: Canvas])[] {
  const m = new Canvas(VW, VH)
  trunk(m, VH - 7)
  m.stamp(LEAF, POST_L[0] - 2, VH - 11, 'folha', { base: 0 })
  m.stamp(LEAF, POST_L[0] + 2, VH - 9, 'folha', { base: -1 })
  m.stamp(LEAF_S, POST_L[0] + 1, VH - 13, 'grama', { base: 0 })
  const j = new Canvas(VW, VH)
  wire(j)
  trunk(j, POST_L[1] + 2)
  for (let y = POST_L[1] + 5; y < VH - 6; y += 5) {
    j.stamp(LEAF, POST_L[0] - 1 + (y % 3), y, 'folha', { base: 0 })
  }
  canopy(j, 0.4, 0)
  const a = new Canvas(VW, VH)
  wire(a)
  trunk(a, POST_L[1] + 2)
  canopy(a, 1.0)
  const u = new Canvas(VW, VH)
  wire(u)
  trunk(u, POST_L[1] + 2)
  canopy(u, 1.0)
  const [x0, y0] = POST_L
  const [x1, y1] = POST_R
  for (const [k, d] of [
    [1.2, 3],
    [4, 4],
    [6.8, 3],
  ] as const) {
    const x = x0 + ((x1 - x0) * k) / WIRE_STEPS
    const y = y0 + ((y1 - y0) * k) / WIRE_STEPS
    u.stamp(BUNCH, pyRound(x) - 1, pyRound(y) + d, 'uva', { base: 0, light: 1, dark: 1, shadow: 1 })
  }
  return [
    ['muda', 'Muda', m],
    ['jovem', 'Jovem', j],
    ['adulta', 'Adulta', a],
    ['fruta', 'Com uva', u],
  ]
}

function parreira() {
  const stages = vineStages()
  const add: JsonValue[] = []
  for (const [i, [, , cv]] of stages.entries()) {
    const [rows, legend] = fullRows(cv)
    add.push({
      id: `vinha-${i}`,
      if: `$fase == ${i}`,
      relief: false,
      pixels: { at: ['12 * $art', '9.8 * $art', '12 * $art'], shade: 0.2, legend, rows },
    })
  }
  const piece = {
    id: 'parreira',
    label: 'Parreira',
    note: "Fruit vine: grape vine on a two-post trellis by stage (cutting at the post's foot, young vine up the post, leafy vine along the wire, bunches of grapes). The vine is drawn in front of the trellis (a kit fence), moved toward the eye so the posts never cut it.",
    kit: 'fence',
    colors: { wood: 'madeira', post: 'madeira-escura', nail: 'ferro' },
    values: { posts: 2, gap: 22, h: 26, postW: 4, rails: 1, railH: 1, nails: 0, point: 1 },
    addGroups: [
      {
        id: 'crescimento',
        label: 'Crescimento',
        params: [
          {
            id: 'fase',
            label: 'Fase',
            type: 'select',
            default: stages.length - 1,
            options: stages.map(([, lab], i) => [i, lab]),
          },
        ],
      },
    ],
    presets: new Map(stages.map(([, lab], i) => [lab, { fase: i }])),
    addParts: add,
  }
  writeTreePiece('parreira', piece)
  console.log('parreira', stages.length, 'stages')
}

/** Rows of the whole canvas (not trimmed): the drawing's bottom middle must stay on the trellis' foot. */
function fullRows(cv: Canvas): Drawing {
  const [rows, legend] = grid(cv)
  while (rows.length && /^\.+$/.test(rows[0]!)) rows.shift() // empty rows on top only: the foot stays put
  return [rows, legend]
}

/** Writes every fruit tree piece. */
export function build(): void {
  laranjeira()
  mangueira()
  jabuticabeira()
  parreira()
}
