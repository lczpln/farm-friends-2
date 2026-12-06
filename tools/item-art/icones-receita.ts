import type { Icon } from './icons-build'
import { Canvas } from './painter'

/**
 * Dish icons (16 px cells, drawing 14 px at most), seen a little from above: plates, clay bowls, pans.
 */
const PLATE = ['...########...', '.############.', '##############', '.############.', '...########...']
const BOWL_RIM = ['...########...', '.############.', '##############', '##############']
const BOWL_BODY = [
  '##############',
  '##############',
  '.############.',
  '.############.',
  '..##########..',
  '....######....',
]
const FOOD_IN = ['...########...', '.############.', '.############.'] // what fills the bowl, under its near rim
const PAN = [
  '...#######...',
  '.###########.',
  '#############',
  '#############',
  '#############',
  '.###########.',
  '..#########..',
]
const PAN_FOOD = ['...#######...', '.###########.', '.###########.']
function c16() {
  return new Canvas(16, 16)
}

function plate(c: Canvas, y = 10, fam = 'algodao', base = 0) {
  c.stamp(PLATE, 1, y, fam, { base: base, light: 1, dark: 2, shadow: 0 })
  c.stamp(['..........', '..........'], 3, y + 1, fam, { base: base - 1, light: 0, dark: 0, shadow: 0 })
  return c
}

/** A bowl whose rim top is at y, food of family `food` filling it. */
function bowl(c: Canvas, y: number, fam: string, base: number, food: string, fbase: number) {
  c.stamp(BOWL_RIM, 1, y, fam, { base: base + 1, light: 1, dark: 1, shadow: 0 })
  c.stamp(FOOD_IN, 1, y, food, { base: fbase, light: 1, dark: 0, shadow: 0, grad: 1 })
  c.stamp(BOWL_BODY, 1, y + 3, fam, { base: base, light: 1, dark: 2, shadow: 1, grad: 1 })
  return c
}

/** A shallow iron pan, a little from above: rim, food, near wall; the handle to the right. */
function pan(c: Canvas, y: number, food: string, fbase: number, fam = 'ferro', handle = true) {
  if (handle) {
    c.stamp(['##', '#.'], 12, y + 2, fam, { base: -1, light: 1, dark: 0, shadow: 0 })
  }
  c.stamp(PAN, 0, y, fam, { base: 0, light: 1, dark: 2, shadow: 0, grad: 1 })
  c.stamp(PAN_FOOD, 0, y + 1, food, { base: fbase, light: 1, dark: 0, shadow: 0, grad: 1 })
  c.stamp(['#############', '.###########.', '..#########..'], 0, y + 4, fam, {
    base: -1,
    light: 1,
    dark: 2,
    shadow: 1,
  })
  return c
}

function ovoCozido() {
  const c = plate(c16(), 9)
  for (const x of [2, 8]) {
    c.stamp(['.####.', '######', '######', '.####.'], x, 6, 'algodao', { base: 1, light: 1, dark: 1, shadow: 1 })
    c.stamp(['.##.', '####', '.##.'], x + 1, 6, 'milho', { base: 0, light: 2, dark: 1, shadow: 0 })
  }
  return c
}

function pamonha() {
  const c = c16()
  c.stamp(
    ['...####.....', '.########...', '###########.', '############', '.###########', '...#########', '......####..'],
    2,
    4,
    'grama',
    { base: 1, light: 2, dark: 1, shadow: 1, grad: 1 },
  )
  for (const x of [4, 7, 10, 12] as const) {
    c.dot(x, 6, 'grama', -1)
    c.dot(x - 1, 7, 'grama', -1)
  }
  c.stamp(['#', '#', '#', '#', '#'], 7, 4, 'palha', { base: 1, light: 0, dark: 0, shadow: 0 }) // the tie
  c.stamp(['.##', '#.#'], 1, 3, 'palha', { base: 0, light: 0, dark: 0, shadow: 0 })
  c.dot(13, 7, 'milho', 1)
  c.dot(12, 7, 'milho', 0)
  return c
}

function cuscuz() {
  const c = plate(c16(), 10)
  c.stamp(
    ['....####....', '..########..', '.##########.', '############', '############', '############', '.##########.'],
    2,
    3,
    'milho',
    { base: -1, light: 2, dark: 1, shadow: 1, grad: 1 },
  )
  for (const [x, y] of [
    [4, 7],
    [7, 6],
    [10, 8],
    [6, 9],
    [9, 7],
    [3, 9],
  ] as const) {
    c.dot(x, y, 'milho', 1)
  }
  c.stamp(['.##.', '####'], 6, 2, 'algodao', { base: 0, light: 1, dark: 1, shadow: 1 }) // a slice of egg on top
  c.dot(7, 2, 'milho', 1)
  return c
}

function caldoMandioca() {
  const c = bowl(c16(), 4, 'tijolo', 0, 'milho', -1)
  for (const [x, y] of [
    [4, 5],
    [9, 5],
    [7, 6],
  ] as const) {
    c.dot(x, y, 'couve', 0)
    c.dot(x + 1, y, 'couve', 1)
  }
  for (const [x, y] of [
    [6, 1],
    [8, 0],
    [7, 2],
  ] as const) {
    // steam
    c.dot(x, y, 'algodao', 1)
  }
  return c
}

function peixeFrito() {
  const c = plate(c16(), 10)
  const body = ['....######..#', '..#########.#', '.############', '..#########.#', '....######..#']
  c.stamp(body, 1, 6, 'palha', { base: 0, light: 2, dark: 1, shadow: 1, grad: 1 })
  for (const x of [5, 7, 9] as const) {
    c.dot(x, 7, 'palha', -2)
    c.dot(x, 9, 'palha', -2)
  }
  c.dot(3, 7, 'contorno', 0)
  c.stamp(['.##', '###', '.##'], 12, 8, 'grama', { base: 1, light: 1, dark: 1, shadow: 1 }) // a lime wedge
  return c
}

function boloFuba() {
  const c = c16()
  const ring = [
    '...########...',
    '.############.',
    '##############',
    '##############',
    '##############',
    '##############',
    '.############.',
    '...########...',
  ]
  c.stamp(ring, 1, 4, 'milho', { base: -1, light: 2, dark: 2, shadow: 1, grad: 1 })
  c.stamp(['.####.', '######', '.####.'], 5, 5, 'madeira', { base: -1, light: 0, dark: 0, shadow: 0 }) // the hole
  for (const [x, y] of [
    [3, 8],
    [6, 10],
    [10, 9],
    [11, 7],
    [4, 10],
  ] as const) {
    c.dot(x, y, 'milho', -3)
  }
  for (const [x, y] of [
    [3, 5],
    [10, 5],
    [2, 6],
  ] as const) {
    // sugar
    c.dot(x, y, 'algodao', 1)
  }
  return c
}

function tutu() {
  const c = bowl(c16(), 4, 'tijolo', 0, 'madeira-escura', 0)
  for (const [x, y] of [
    [4, 5],
    [8, 5],
    [11, 6],
  ] as const) {
    // farinha on top
    c.dot(x, y, 'palha', 1)
  }
  c.stamp(['.#', '##'], 6, 3, 'couve', { base: 0, light: 1, dark: 1, shadow: 1 })
  return c
}

function canjica() {
  const c = bowl(c16(), 4, 'algodao', -1, 'algodao', 1)
  for (const [x, y] of [
    [4, 5],
    [6, 6],
    [9, 5],
    [11, 6],
    [7, 5],
    [3, 6],
  ] as const) {
    // the white kernels
    c.dot(x, y, 'janela', -2)
  }
  for (const [x, y] of [
    [8, 4],
    [5, 4],
  ] as const) {
    // cinnamon
    c.dot(x, y, 'madeira', 0)
  }
  return c
}

function paoDeQueijo() {
  const c = c16()
  c.stamp(['.############.', '##############', '.############.', '...########...'], 1, 10, 'capacho', {
    base: 0,
    light: 1,
    dark: 2,
    shadow: 0,
  }) // a straw basket
  for (const [x, y, b] of [
    [1, 5, 0],
    [6, 4, 1],
    [10, 6, 0],
    [4, 8, 1],
    [8, 8, 0],
  ] as const) {
    c.stamp(['.###.', '#####', '#####', '.###.'], x, y, 'palha', { base: b, light: 2, dark: 1, shadow: 2, grad: 1 })
  }
  return c
}

function feijaoTropeiro() {
  const c = pan(c16(), 5, 'palha', 0)
  for (const [x, y] of [
    [3, 6],
    [5, 7],
    [8, 6],
    [10, 7],
    [6, 8],
    [2, 8],
  ] as const) {
    c.dot(x, y, 'madeira-escura', 0)
  }
  for (const [x, y] of [
    [4, 7],
    [9, 8],
    [11, 6],
  ] as const) {
    c.dot(x, y, 'couve', 1)
  }
  c.stamp(['.##.', '####'], 5, 4, 'algodao', { base: 0, light: 1, dark: 1, shadow: 1 })
  c.dot(6, 4, 'milho', 1)
  c.stamp(['##', '#.'], 9, 4, 'fruta', { base: -1, light: 1, dark: 0, shadow: 1 }) // a bit of sausage
  return c
}

function galinhada() {
  const c = pan(c16(), 5, 'milho', 0)
  for (const [x, y] of [
    [2, 4],
    [7, 3],
  ] as const) {
    c.stamp(['.##.', '####', '###.'], x, y, 'madeira', { base: 1, light: 2, dark: 1, shadow: 1 })
  }
  for (const [x, y] of [
    [5, 8],
    [10, 7],
    [3, 8],
  ] as const) {
    c.dot(x, y, 'laranja', 0)
  }
  for (const [x, y] of [
    [6, 7],
    [11, 6],
  ] as const) {
    c.dot(x, y, 'grama', 1)
  }
  return c
}

function moqueca() {
  const c = c16()
  c.stamp(BOWL_RIM, 1, 4, 'cabelo', { base: 1, light: 1, dark: 1, shadow: 0 })
  c.stamp(FOOD_IN, 1, 4, 'laranja', { base: -1, light: 1, dark: 0, shadow: 0, grad: 1 })
  for (const [x, y] of [
    [4, 5],
    [9, 5],
  ] as const) {
    c.stamp(['###', '.#.'], x, y, 'algodao', { base: 0, light: 1, dark: 1, shadow: 1 })
  }
  for (const [x, y] of [
    [7, 6],
    [12, 6],
    [3, 6],
    [8, 4],
  ] as const) {
    c.dot(x, y, 'grama', 1)
  }
  c.stamp(BOWL_BODY, 1, 7, 'cabelo', { base: 0, light: 1, dark: 2, shadow: 1, grad: 1 })
  return c
}

function cafeRapadura() {
  const c = c16()
  c.stamp(['.######.', '########', '########', '########', '########', '.######.'], 1, 6, 'ardosia', {
    base: 1,
    light: 2,
    dark: 1,
    shadow: 0,
    grad: 1,
  }) // an enamel mug
  c.stamp(['.####.', '######'], 2, 6, 'cabelo', { base: -1, light: 0, dark: 0, shadow: 0 }) // the coffee
  c.stamp(['##', '.#', '##'], 9, 7, 'ardosia', { base: 0, light: 0, dark: 0, shadow: 0 })
  c.stamp(['.#####', '######', '######', '#####.'], 9, 9, 'madeira', { base: 0, light: 2, dark: 1, shadow: 2 }) // rapadura
  for (const [x, y] of [
    [3, 4],
    [5, 3],
    [4, 2],
  ] as const) {
    c.dot(x, y, 'algodao', 1)
  }
  return c
}

function queijoDoceLaranja() {
  const c = c16()
  c.stamp(['....######', '..########', '##########', '##########', '##########'], 1, 6, 'janela', {
    base: -1,
    light: 1,
    dark: 2,
    shadow: 0,
    grad: 1,
  }) // a wedge of cheese
  c.stamp(['....######', '..########'], 1, 6, 'janela', { base: 0, light: 1, dark: 0, shadow: 0 })
  c.stamp(['.####.', '######', '######', '.####.'], 8, 4, 'laranja', { base: -1, light: 2, dark: 1, shadow: 2 }) // orange sweet
  c.dot(9, 5, 'laranja', 2)
  return c
}

function mesaFarta() {
  const c = c16()
  c.stamp(['..##########..', '.############.', '##############', '##############', '.############.'], 1, 8, 'fruta', {
    base: 0,
    light: 1,
    dark: 1,
    shadow: 0,
  }) // the tablecloth
  for (const x of [3, 7, 11] as const) {
    c.dot(x, 9, 'algodao', 0)
    c.dot(x - 1, 10, 'algodao', 0)
    c.dot(x + 1, 11, 'algodao', 0)
  }
  c.stamp(['.####.', '######', '.####.'], 1, 6, 'palha', { base: 0, light: 2, dark: 1, shadow: 2 }) // pão de queijo
  c.stamp(['.###.', '#####', '#####', '.###.'], 9, 4, 'ferro', { base: 1, light: 2, dark: 1, shadow: 2 }) // coffee pot
  c.stamp(['#.', '##'], 13, 5, 'ferro', { base: 0, light: 0, dark: 0, shadow: 0 })
  c.stamp(['.####.', '######', '.####.'], 4, 9, 'tijolo', { base: 0, light: 1, dark: 1, shadow: 2 }) // a bowl of tutu
  c.stamp(['.##.', '####'], 5, 8, 'madeira-escura', { base: 1, light: 0, dark: 0, shadow: 0 })
  return c
}

export const ICONS: readonly Icon[] = [
  ['prato-ovo-cozido', 'Ovo cozido', ovoCozido],
  ['prato-pamonha', 'Pamonha', pamonha],
  ['prato-cuscuz', 'Cuscuz', cuscuz],
  ['prato-caldo-de-mandioca', 'Caldo de mandioca', caldoMandioca],
  ['prato-peixe-frito', 'Peixe frito', peixeFrito],
  ['prato-bolo-de-fuba', 'Bolo de fubá', boloFuba],
  ['prato-tutu-de-feijao', 'Tutu de feijão', tutu],
  ['prato-canjica', 'Canjica', canjica],
  ['prato-pao-de-queijo', 'Pão de queijo', paoDeQueijo],
  ['prato-feijao-tropeiro', 'Feijão tropeiro', feijaoTropeiro],
  ['prato-galinhada', 'Galinhada', galinhada],
  ['prato-moqueca', 'Moqueca de peixe', moqueca],
  ['prato-cafe-com-rapadura', 'Café com rapadura', cafeRapadura],
  ['prato-queijo-com-doce-de-laranja', 'Queijo com doce de laranja', queijoDoceLaranja],
  ['prato-mesa-farta', 'Mesa farta', mesaFarta],
]
