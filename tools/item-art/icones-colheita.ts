import type { Icon } from './icons-build'
import { Canvas } from './painter'
import { reversed } from '../lib/seq'

/**
 * Inventory icons of the harvest (16 art px cells), drawn with the painter, light from the upper left.
 */
const I = { light: 1, dark: 1, shadow: 1 }
const R = { light: 2, dark: 1, shadow: 1, grad: 1 } // round produce: a strong lit rim and a top-to-bottom gradient
const LEAF = ['.##', '###', '###', '##.', '#..']
function c16() {
  return new Canvas(16, 16)
}

function rabanete() {
  const c = c16()
  c.stamp(LEAF, 3, 0, 'grama', { base: 0, flip: true, ...I })
  c.stamp(LEAF, 8, 0, 'grama', { base: 1, ...I })
  for (const y of [4, 5] as const) {
    c.dot(7, y, 'grama', -1)
    c.dot(8, y, 'grama', -2)
  }
  c.stamp(['..####..', '.######.', '########', '########', '.######.', '..####..'], 4, 5, 'rabanete', { base: 0, ...R })
  c.dot(5, 6, 'rabanete', 3)
  c.dot(6, 6, 'rabanete', 2)
  c.stamp(['##', '.#', '.#'], 7, 11, 'algodao', { base: 0, light: 0, dark: 1, shadow: 0 })
  return c
}

function alface() {
  const c = c16()
  const F = { light: 1, dark: 2, shadow: 2, rim: 2 }
  c.stamp(['.#.##.', '######', '######', '.####.'], 1, 3, 'grama', { base: -2, ...F })
  c.stamp(['.##.#.', '######', '######', '.####.'], 9, 3, 'grama', { base: -2, ...F })
  c.stamp(['.#.#.#.', '#######', '#######', '.#####.'], 4, 1, 'grama', { base: -1, ...F })
  c.stamp(['.###.', '#####', '#####', '.###.'], 5, 3, 'grama', { base: 1, ...F })
  c.stamp(['..#.##..', '.######.', '########', '.######.'], 1, 7, 'grama', { base: -1, ...F })
  c.stamp(['..##.#..', '.######.', '########', '.######.'], 7, 7, 'grama', { base: -1, ...F })
  c.stamp(['.#.#.#.', '#######', '#######', '.#####.'], 4, 8, 'grama', { base: 0, ...F })
  return c
}

function feijao() {
  const c = c16()
  const bean = ['..####..', '.######.', '########', '#######.', '.####...']
  for (const [x, y, b] of [
    [1, 3, 0],
    [7, 5, 1],
    [3, 9, 1],
  ] as const) {
    c.stamp(bean, x, y, 'capacho', { base: b + 1, light: 2, dark: 2, shadow: 2 })
    for (const [dx, dy] of [
      [2, 1],
      [3, 2],
      [5, 2],
      [4, 3],
      [1, 3],
    ] as const) {
      c.dot(x + dx, y + dy, 'madeira', -1) // carioca streaks
    }
    c.dot(x + 2, y + 4, 'algodao', 0) // the white eye
  }
  return c
}

function couve() {
  const c = c16()
  const leaf = [
    '......####',
    '....######',
    '..#######.',
    '.########.',
    '########..',
    '#######...',
    '.#####....',
    '..##......',
    '.#........',
    '#.........',
  ]
  c.stamp(leaf, 2, 1, 'couve', { base: 0, light: 2, dark: 1, shadow: 1, grad: 1 })
  for (const [x, y] of [
    [3, 8],
    [4, 7],
    [5, 6],
    [6, 5],
    [7, 4],
    [8, 3],
    [9, 2],
    [5, 4],
    [4, 4],
    [7, 6],
    [8, 6],
  ] as const) {
    c.dot(x, y, 'couve', 2)
  }
  for (const [x, y] of [
    [2, 9],
    [1, 10],
    [0, 11],
  ] as const) {
    c.dot(x + 2, y + 1, 'couve', 1)
  }
  return c
}

function melancia() {
  const c = c16()
  const flesh = [
    '..##########..',
    '.############.',
    '##############',
    '##############',
    '.############.',
    '..##########..',
    '....######....',
  ]
  c.stamp(['..##########..', '.############.'], 1, 3, 'fruta', { base: 1, light: 1, dark: 0, shadow: 0 })
  c.stamp(flesh, 1, 4, 'fruta', { base: 0, light: 1, dark: 1, shadow: 0, grad: 1 })
  c.stamp(['##############', '.############.', '..##########..', '....######....'], 1, 8, 'algodao', {
    base: -1,
    light: 0,
    dark: 1,
    shadow: 0,
  })
  c.stamp(['##############', '.############.', '...########...'], 1, 9, 'grama', {
    base: -2,
    light: 1,
    dark: 1,
    shadow: 0,
  })
  c.stamp(['.....#####....'], 1, 11, 'pinho', { base: 0, light: 0, dark: 0, shadow: 0 })
  for (const [x, y] of [
    [4, 5],
    [7, 5],
    [10, 5],
    [12, 6],
    [5, 7],
    [8, 7],
    [2, 6],
  ] as const) {
    c.dot(x, y, 'contorno', 0)
  }
  for (const [x, y] of [
    [4, 4],
    [5, 4],
  ] as const) {
    c.dot(x, y, 'fruta', 3)
  }
  return c
}

function cenoura() {
  const c = c16()
  const body = ['.....####', '....#####', '...#####.', '..#####..', '.####....', '###......', '##.......', '#........']
  c.stamp(body, 2, 6, 'laranja', { base: 0, light: 2, dark: 1, shadow: 1 })
  for (const [x, y] of [
    [6, 8],
    [4, 10],
    [8, 7],
  ] as const) {
    c.dot(x, y, 'laranja', -2)
  }
  c.stamp(['.#.#.', '#.#.#', '.###.', '..#..'], 9, 2, 'grama', { base: 0, ...I })
  c.stamp(['#.#', '.#.', '.#.'], 12, 1, 'grama', { base: 1, ...I })
  c.stamp(['.#.#', '#.#.', '.##.'], 7, 1, 'folha', { base: 1, ...I })
  return c
}

function amendoim() {
  const c = c16()
  const nut = ['.###.', '#####', '#####', '.###.', '.###.', '#####', '#####', '.###.']
  c.stamp(nut, 2, 2, 'palha', { base: 0, light: 2, dark: 2, shadow: 2 })
  c.stamp(nut, 8, 5, 'palha', { base: 1, light: 2, dark: 2, shadow: 2 })
  for (const [x, y] of [
    [4, 4],
    [3, 7],
    [10, 7],
    [9, 10],
    [11, 11],
  ] as const) {
    c.dot(x, y, 'palha', -2)
  }
  return c
}

function girassol() {
  const c = c16()
  const petals = [
    '....#.#.#....',
    '..#########..',
    '.###########.',
    '#############',
    '.###########.',
    '#############',
    '.###########.',
    '..#########..',
    '....#.#.#....',
  ]
  c.stamp(petals, 1, 2, 'milho', { base: 0, light: 1, dark: 2, shadow: 1 })
  c.stamp(['.#####.', '#######', '#######', '#######', '.#####.'], 4, 4, 'madeira-escura', {
    base: -1,
    light: 1,
    dark: 1,
    shadow: 1,
  })
  for (const [x, y] of [
    [5, 5],
    [7, 6],
    [9, 5],
    [6, 7],
    [8, 8],
  ] as const) {
    c.dot(x, y, 'madeira-escura', 1)
  }
  c.stamp(['#', '#', '#', '#'], 7, 11, 'grama', { base: -1, light: 0, dark: 0, shadow: 0 })
  c.stamp(['..##', '.###', '###.'], 8, 12, 'grama', { base: 0, ...I })
  return c
}

function milho() {
  const c = c16()
  const huskL = ['.#....', '##....', '##....', '###...', '.##...', '.###..', '..###.', '...###']
  const cob = ['..##..', '.####.', '######', '######', '######', '######', '######', '.####.', '..##..']
  c.stamp(cob, 5, 1, 'milho', { base: 0, light: 2, dark: 1, shadow: 1, grad: 1 })
  for (let y = 2; y < 9; y++) {
    for (let x = y > 2 ? 6 : 7; x < (y > 2 ? 11 : 9); x += 2) {
      c.dot(x + (y % 2), y, 'milho', -2)
    }
  }
  c.stamp(huskL, 2, 4, 'grama', { base: 0, ...I })
  c.stamp(
    huskL.map((r) => reversed(r)),
    8,
    4,
    'grama',
    { base: -1, ...I },
  )
  c.stamp(['##', '.#'], 7, 11, 'grama', { base: -1, light: 0, dark: 1, shadow: 0 })
  c.stamp(['#.#', '.#.'], 6, 0, 'palha', { base: 0, light: 0, dark: 0, shadow: 0 }) // the silk
  return c
}

function abobora() {
  const c = c16()
  const body = [
    '....##.##....',
    '..#########..',
    '.###########.',
    '#############',
    '#############',
    '#############',
    '.###########.',
    '..#########..',
  ]
  c.stamp(body, 1, 4, 'laranja', { base: 0, light: 2, dark: 2, shadow: 1, grad: 1 })
  for (let y = 5; y < 11; y++) {
    for (const x of [4, 7, 10] as const) {
      c.dot(x, y, 'laranja', -2)
    }
  }
  c.dot(3, 6, 'laranja', 2)
  c.dot(2, 7, 'laranja', 2)
  c.dot(5, 5, 'laranja', 2)
  c.stamp(['.#', '##', '#.'], 6, 2, 'grama', { base: -1, light: 1, dark: 1, shadow: 0 })
  c.stamp(['.###', '####', '..#.'], 8, 1, 'folha', { base: 1, ...I })
  return c
}

function batata() {
  const c = c16()
  c.stamp(['..#####..', '.#######.', '#########', '#########', '.#######.', '..#####..'], 1, 3, 'terra', {
    base: 1,
    ...R,
  })
  c.stamp(['..####..', '.######.', '########', '########', '.######.', '..####..'], 7, 8, 'terra', { base: 1, ...R })
  for (const [x, y] of [
    [3, 5],
    [7, 6],
    [5, 8],
    [10, 10],
    [12, 12],
  ] as const) {
    c.dot(x, y, 'terra', -2)
  }
  return c
}

function tomate() {
  const c = c16()
  c.stamp(
    [
      '..#######..',
      '.#########.',
      '###########',
      '###########',
      '###########',
      '###########',
      '.#########.',
      '..#######..',
    ],
    2,
    4,
    'fruta',
    { base: 0, ...R },
  )
  c.dot(4, 5, 'fruta', 3)
  c.dot(5, 5, 'fruta', 3)
  c.dot(4, 6, 'fruta', 2)
  c.stamp(['#.#.#', '.###.', '#...#'], 5, 2, 'grama', { base: 0, light: 1, dark: 1, shadow: 2 })
  c.stamp(['#', '#'], 7, 0, 'grama', { base: -1, light: 0, dark: 0, shadow: 0 })
  return c
}

function morango() {
  const c = c16()
  const berry = ['#########', '#########', '#########', '.#######.', '.#######.', '..#####..', '...###...', '....#....']
  c.stamp(berry, 3, 4, 'fruta', { base: 0, light: 2, dark: 1, shadow: 1, grad: 1 })
  for (const [x, y] of [
    [5, 5],
    [8, 5],
    [10, 6],
    [4, 7],
    [7, 7],
    [9, 8],
    [6, 9],
    [8, 10],
    [7, 11],
  ] as const) {
    c.dot(x, y, 'milho', 1)
  }
  c.stamp(['#.#.#.#', '#######', '.#.#.#.'], 4, 2, 'grama', { base: 0, light: 1, dark: 1, shadow: 2 })
  c.stamp(['#', '#'], 7, 0, 'grama', { base: -1, light: 0, dark: 0, shadow: 0 })
  return c
}

function batataDoce() {
  const c = c16()
  const body = [
    '.......####.',
    '.....#######',
    '...########.',
    '.#########..',
    '#########...',
    '#######.....',
    '.####.......',
  ]
  c.stamp(body, 2, 3, 'rabanete', { base: -1, light: 2, dark: 1, shadow: 1, grad: 1 })
  c.stamp(['##', '#.'], 1, 9, 'uva', { base: 0, light: 0, dark: 0, shadow: 0 })
  c.stamp(['.##', '###', '##.'], 11, 2, 'palha', { base: 2, light: 0, dark: 1, shadow: 0 }) // the cut end
  for (const [x, y] of [
    [6, 6],
    [9, 5],
    [4, 8],
  ] as const) {
    c.dot(x, y, 'rabanete', -3)
  }
  return c
}

function mandioca() {
  const c = c16()
  const root = [
    '........#####',
    '......#######',
    '.....########',
    '...########..',
    '..#######....',
    '.######......',
    '#####........',
    '###..........',
    '#............',
  ]
  c.stamp(root, 1, 3, 'madeira-escura', { base: 1, light: 2, dark: 1, shadow: 1, grad: 1 })
  for (const [x, y] of [
    [4, 9],
    [7, 7],
    [10, 5],
    [6, 8],
  ] as const) {
    c.dot(x, y, 'madeira-escura', -2)
  }
  c.stamp(['.###.', '#####', '#####', '.###.'], 10, 2, 'algodao', { base: 0, light: 1, dark: 1, shadow: 0 }) // the cut flesh
  c.dot(12, 3, 'palha', 1)
  return c
}

function cana() {
  const c = c16()
  for (const [x0, b] of [
    [3, 0],
    [8, 1],
  ] as const) {
    for (let y = 2; y < 14; y++) {
      const joint = (y - 3) % 4 === 0
      const fam = joint ? 'palha' : 'grama'
      c.dot(x0, y, fam, b + 1)
      c.dot(x0 + 1, y, fam, b)
      c.dot(x0 + 2, y, joint ? fam : 'uva', joint ? b - 1 : 1)
    }
    c.stamp(['###'], x0, 1, 'algodao', { base: 0, light: 0, dark: 0, shadow: 0 }) // the cut, juicy end
  }
  c.stamp(['..###', '.#...', '#....'], 10, 6, 'grama', { base: 1, light: 1, dark: 0, shadow: 0 }) // a blade
  return c
}

function cafe() {
  const c = c16()
  c.stamp(['.....##', '...####', '.######', '######.', '####...', '.##....'], 1, 1, 'pinho', {
    base: 2,
    light: 2,
    dark: 1,
    shadow: 1,
  })
  c.stamp(['##.....', '####...', '######.', '.######', '...####', '.....##'], 8, 2, 'pinho', {
    base: 1,
    light: 2,
    dark: 1,
    shadow: 1,
  })
  c.stamp(['#', '#', '#', '#', '#', '#'], 7, 3, 'madeira-escura', { base: 0, light: 0, dark: 0, shadow: 0 })
  for (const [x, y, b] of [
    [4, 7, 0],
    [8, 6, 1],
    [6, 10, 0],
    [9, 9, 0],
    [3, 11, -1],
    [10, 11, -1],
  ] as const) {
    c.stamp(['.##.', '####', '####', '.##.'], x, y, 'fruta', { base: b, light: 2, dark: 1, shadow: 2 })
    c.dot(x + 1, y + 1, 'fruta', 3)
  }
  return c
}

export const ICONS: readonly Icon[] = [
  ['rabanete', 'Rabanete', rabanete],
  ['alface', 'Alface', alface],
  ['feijao', 'Feijão', feijao],
  ['couve', 'Couve', couve],
  ['melancia', 'Melancia', melancia],
  ['cenoura', 'Cenoura', cenoura],
  ['amendoim', 'Amendoim', amendoim],
  ['girassol', 'Girassol', girassol],
  ['milho', 'Milho', milho],
  ['abobora', 'Abóbora', abobora],
  ['batata', 'Batata', batata],
  ['tomate', 'Tomate', tomate],
  ['morango', 'Morango', morango],
  ['batata-doce', 'Batata-doce', batataDoce],
  ['mandioca', 'Mandioca', mandioca],
  ['cana', 'Cana', cana],
  ['cafe', 'Café', cafe],
]
