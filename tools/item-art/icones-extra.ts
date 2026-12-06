import type { Icon, ToolIcon, ToolTiers } from './icons-build'
import { Canvas } from './painter'

/**
 * Extra item icons: tree fruit, processed goods, animal products, raw materials, tools (16 px cells).
 */
const R = { light: 2, dark: 1, shadow: 1, grad: 1 }
const I = { light: 1, dark: 1, shadow: 1 }
function c16() {
  return new Canvas(16, 16)
}

/** An open cloth sack, its contents heaped at the mouth. */
function sack(c: Canvas, fam = 'capacho', base = 0, fill?: string, fbase = 0) {
  if (fill) {
    c.stamp(['....####....', '..########..', '.##########.', '############'], 2, 3, fill, {
      base: fbase,
      light: 2,
      dark: 1,
      shadow: 0,
      grad: 1,
    })
  }
  c.stamp(
    [
      '.############.',
      '##############',
      '##############',
      '##############',
      '##############',
      '.############.',
      '..##########..',
    ],
    1,
    7,
    fam,
    { base: base, light: 1, dark: 2, shadow: 1, grad: 1 },
  )
  c.stamp(['.##########.', '############'], 2, 6, fam, { base: base + 1, light: 1, dark: 1, shadow: 1 }) // the rolled rim
  for (const [x, y] of [
    [4, 9],
    [9, 10],
    [6, 12],
  ] as const) {
    // folds
    c.dot(x, y, fam, base - 2)
  }
  return c
}

// ---------- tree fruit ----------
function uva() {
  const c = c16()
  c.stamp(['..##', '.###', '###.'], 8, 0, 'grama', { base: 0, ...I })
  c.stamp(['#', '#'], 7, 2, 'madeira-escura', { base: 0, light: 0, dark: 0, shadow: 0 })
  for (const [x, y] of [
    [3, 4],
    [6, 4],
    [9, 4],
    [4, 7],
    [7, 7],
    [10, 7],
    [5, 10],
    [8, 10],
  ] as const) {
    c.stamp(['.##.', '####', '####', '.##.'], x - 1, y - 1, 'uva', { base: 0, light: 2, dark: 1, shadow: 2 })
    c.dot(x, y, 'uva', 3)
  }
  return c
}

function jabuticaba() {
  const c = c16()
  c.stamp(['############'], 2, 11, 'madeira-escura', { base: 0, light: 1, dark: 1, shadow: 0 }) // on its trunk
  c.stamp(['############', '############'], 2, 12, 'madeira-escura', { base: -1, light: 0, dark: 1, shadow: 0 })
  for (const [x, y] of [
    [2, 6],
    [6, 5],
    [10, 6],
    [4, 9],
    [8, 9],
  ] as const) {
    c.stamp(['.###.', '#####', '#####', '.###.'], x, y, 'uva', { base: -3, light: 2, dark: 1, shadow: 2 })
    c.dot(x + 1, y + 1, 'uva', 0)
  }
  return c
}

function laranja() {
  const c = c16()
  c.stamp(
    [
      '..#########..',
      '.###########.',
      '#############',
      '#############',
      '#############',
      '#############',
      '.###########.',
      '..#########..',
    ],
    1,
    5,
    'laranja',
    { base: 0, ...R },
  )
  for (const [x, y] of [
    [4, 8],
    [8, 10],
    [10, 7],
  ] as const) {
    c.dot(x, y, 'laranja', -1)
  }
  c.dot(3, 6, 'laranja', 3)
  c.dot(4, 6, 'laranja', 2)
  c.stamp(['.####', '####.', '.##..'], 7, 2, 'pinho', { base: 2, ...I })
  c.dot(7, 4, 'madeira-escura', 0)
  return c
}

function manga() {
  const c = c16()
  c.stamp(
    [
      '....######..',
      '..#########.',
      '.##########.',
      '###########.',
      '###########.',
      '##########..',
      '.########...',
      '...####.....',
    ],
    2,
    4,
    'milho',
    { base: -1, light: 2, dark: 1, shadow: 1, grad: 1 },
  )
  c.stamp(['....###...', '..####....', '.###......'], 3, 4, 'fruta', { base: 0, light: 1, dark: 0, shadow: 0 }) // the blush
  c.stamp(['##', '#.'], 10, 3, 'madeira-escura', { base: 0, light: 0, dark: 0, shadow: 0 })
  c.stamp(['.###', '####', '##..'], 11, 1, 'pinho', { base: 2, ...I })
  return c
}

// ---------- processed goods ----------
function fuba() {
  return sack(c16(), 'capacho', 0, 'milho', 0)
}

function farinha() {
  return sack(c16(), 'capacho', 0, 'palha', 2)
}

function cafeTorrado() {
  const c = sack(c16(), 'capacho', 0, 'cabelo', 1)
  for (const [x, y] of [
    [4, 3],
    [7, 3],
    [10, 4],
    [6, 4],
  ] as const) {
    c.dot(x, y, 'cabelo', 3)
  }
  return c
}

function rapadura() {
  const c = c16()
  c.stamp(
    ['.##########.', '############', '############', '############', '############', '############'],
    2,
    5,
    'madeira',
    { base: 0, light: 2, dark: 2, shadow: 0, grad: 1 },
  )
  c.stamp(['..##########', '.##########.', '##########..'], 2, 3, 'madeira', { base: 1, light: 2, dark: 1, shadow: 1 })
  for (const [x, y] of [
    [4, 8],
    [9, 7],
    [6, 10],
    [11, 9],
  ] as const) {
    c.dot(x, y, 'madeira', -2)
  }
  c.stamp(['.....#', '...##.', '.##...', '#.....'], 2, 0, 'capacho', { base: 1, light: 0, dark: 0, shadow: 0 }) // straw tie
  return c
}

function queijo() {
  const c = c16()
  c.stamp(['##############', '##############', '##############', '.############.', '..##########..'], 1, 7, 'algodao', {
    base: -2,
    light: 1,
    dark: 2,
    shadow: 0,
    grad: 1,
  })
  c.stamp(['...########...', '.############.', '##############', '##############', '.############.'], 1, 4, 'algodao', {
    base: 0,
    light: 2,
    dark: 1,
    shadow: 1,
  })
  c.stamp(['....######', '..##......'], 3, 5, 'algodao', { base: 1, light: 0, dark: 0, shadow: 0 })
  for (const [x, y] of [
    [4, 9],
    [10, 10],
    [7, 9],
  ] as const) {
    // the cloth's marks on the rind
    c.dot(x, y, 'algodao', -3)
  }
  return c
}

function doceDeLeite() {
  const c = c16()
  c.stamp(
    ['.##########.', '############', '############', '############', '############', '############', '.##########.'],
    2,
    6,
    'janela',
    { base: 0, light: 2, dark: 1, shadow: 0, grad: 1 },
  ) // a glass jar
  c.stamp(['##########', '##########', '##########', '##########', '.########.'], 3, 8, 'madeira', {
    base: 1,
    light: 1,
    dark: 1,
    shadow: 0,
  })
  c.stamp(['.##########.', '############'], 2, 3, 'fruta', { base: 0, light: 1, dark: 1, shadow: 1 }) // cloth lid
  c.stamp(['.#.#.#.#.#.#'], 2, 5, 'fruta', { base: -1, light: 0, dark: 0, shadow: 0 })
  c.dot(4, 9, 'madeira', 3)
  c.dot(4, 10, 'madeira', 3)
  return c
}

function tabua() {
  const c = c16()
  for (const [i, [x, y]] of (
    [
      [1, 8],
      [1, 5],
    ] as const
  ).entries()) {
    c.stamp(['....#########', '..###########', '###########..', '#########....'], x, y, 'madeira', {
      base: 1 - i,
      light: 2,
      dark: 2,
      shadow: 2,
    })
  }
  for (const [x, y] of [
    [6, 7],
    [10, 6],
    [5, 10],
    [9, 9],
  ] as const) {
    c.dot(x, y, 'madeira', -1)
  }
  return c
}

function carvao() {
  const c = c16()
  for (const [x, y, b] of [
    [1, 7, 0],
    [6, 5, 1],
    [9, 8, 0],
    [4, 9, 1],
  ] as const) {
    c.stamp(['.####.', '######', '######', '.###..'], x, y, 'ferro', { base: b - 3, light: 3, dark: 1, shadow: 2 })
  }
  return c
}

function barraFerro() {
  const c = c16()
  for (const [i, y] of ([9, 5] as const).entries()) {
    c.stamp(['...#########', '.###########', '###########.', '#########...'], 1 + i, y, 'ferro', {
      base: 1 - i,
      light: 3,
      dark: 2,
      shadow: 2,
    })
  }
  return c
}

function tijolo() {
  const c = c16()
  c.stamp(['....##########', '..############', '##############', '############..', '##########....'], 1, 4, 'tijolo', {
    base: 1,
    light: 2,
    dark: 1,
    shadow: 0,
  })
  c.stamp(['##########....', '############..', '##############', '..############', '....##########'], 1, 8, 'tijolo', {
    base: -1,
    light: 1,
    dark: 2,
    shadow: 1,
  })
  return c
}

function telha() {
  const c = c16()
  c.stamp(
    [
      '...########...',
      '.############.',
      '##############',
      '##############',
      '##############',
      '##.########.##',
      '#....####....#',
    ],
    1,
    5,
    'telhado',
    { base: 1, light: 2, dark: 2, shadow: 1, grad: 1 },
  )
  for (let y = 6; y < 10; y++) {
    c.dot(7, y, 'telhado', 3)
  }
  return c
}

function cal() {
  return sack(c16(), 'sombra', -1, 'algodao', 1)
}

function vidro() {
  const c = c16()
  c.stamp(['..##########', '.##########.', '##########..', '#########...', '########....'], 2, 4, 'agua', {
    base: 1,
    light: 3,
    dark: 1,
    shadow: 0,
  })
  for (const [x, y] of [
    [5, 5],
    [6, 5],
    [4, 6],
    [10, 4],
  ] as const) {
    c.dot(x, y, 'agua', 3)
  }
  c.stamp(['..##########', '.##########.'], 2, 10, 'agua', { base: -1, light: 1, dark: 1, shadow: 0 })
  return c
}

// ---------- animal products ----------
function ovo() {
  const c = c16()
  c.stamp(['..###..', '.#####.', '#######', '#######', '#######', '#######', '.#####.', '..###..'], 2, 5, 'algodao', {
    base: 0,
    ...R,
  })
  c.stamp(['..###..', '.#####.', '#######', '#######', '#######', '#######', '.#####.', '..###..'], 7, 3, 'capacho', {
    base: 2,
    ...R,
  })
  return c
}

function bottle(c: Canvas, fill: string, fbase: number) {
  c.stamp(['.##.', '.##.', '####'], 6, 1, 'capacho', { base: 1, light: 1, dark: 1, shadow: 0 }) // cork
  c.stamp(
    ['..####..', '.######.', '########', '########', '########', '########', '########', '.######.'],
    4,
    4,
    fill,
    { base: fbase, light: 2, dark: 1, shadow: 0, grad: 1 },
  )
  c.stamp(['...##...', '...##...'], 4, 3, 'agua', { base: 2, light: 0, dark: 0, shadow: 0 })
  c.dot(5, 6, 'algodao', 1)
  c.dot(5, 7, 'algodao', 1)
  return c
}

function leite() {
  const c = c16()
  c.stamp(
    ['.######.', '########', '########', '########', '########', '########', '########', '.######.'],
    4,
    5,
    'ferro',
    { base: 2, light: 2, dark: 1, shadow: 0, grad: 1 },
  ) // a tin milk can
  c.stamp(['.####.', '######'], 5, 3, 'ferro', { base: 1, light: 1, dark: 1, shadow: 1 })
  c.stamp(['.##.'], 5, 2, 'ferro', { base: 0, light: 0, dark: 0, shadow: 0 })
  c.stamp(['########'], 4, 7, 'ferro', { base: 0, light: 0, dark: 0, shadow: 0 })
  return c
}

function leiteCabra() {
  return bottle(c16(), 'algodao', 0)
}

function mel() {
  const c = c16()
  c.stamp(
    ['.########.', '##########', '##########', '##########', '##########', '##########', '.########.'],
    3,
    6,
    'milho',
    { base: -2, light: 2, dark: 1, shadow: 0, grad: 1 },
  ) // a jar of honey
  c.stamp(['.########.', '##########'], 3, 4, 'capacho', { base: 0, light: 1, dark: 1, shadow: 1 })
  c.stamp(['....##', '...##.', '..##..', '.###..', '####..'], 9, 0, 'madeira', {
    base: 1,
    light: 1,
    dark: 1,
    shadow: 1,
  }) // dipper
  c.dot(5, 8, 'milho', 2)
  c.dot(5, 9, 'milho', 1)
  return c
}

function la() {
  const c = c16()
  c.stamp(
    [
      '...######...',
      '.##########.',
      '############',
      '############',
      '############',
      '############',
      '.##########.',
      '...######...',
    ],
    2,
    4,
    'algodao',
    { base: 0, light: 2, dark: 2, shadow: 1, grad: 1 },
  )
  for (let k = 0; k < 5; k++) {
    c.dot(4 + 2 * k, 6 + (k % 2), 'algodao', -2)
    c.dot(3 + 2 * k, 8 + (k % 2), 'algodao', -2)
  }
  c.stamp(['...##', '..#..', '.#...', '#....'], 11, 9, 'algodao', { base: -1, light: 0, dark: 0, shadow: 0 }) // a loose end
  return c
}

// ---------- raw materials ----------
function madeira() {
  const c = c16()
  for (const [x, y] of [
    [1, 8],
    [7, 8],
    [4, 3],
  ] as const) {
    // three logs seen end-on, a little pyramid
    c.stamp(
      ['..####..', '.######.', '########', '########', '########', '.######.', '..####..'],
      x - 1,
      y - 1,
      'madeira',
      { base: 0, light: 1, dark: 2, shadow: 2 },
    )
    c.stamp(['.###.', '#####', '#####', '.###.'], x, y, 'capacho', { base: 1, light: 1, dark: 1, shadow: 0 })
    c.dot(x + 2, y + 1, 'capacho', -1)
    c.dot(x + 1, y + 2, 'capacho', -1)
    c.dot(x + 3, y + 2, 'capacho', -1)
  }
  return c
}

function rock(fam: string, base: number, flecks?: string, fbase = 0) {
  const c = c16()
  c.stamp(
    [
      '....#####.....',
      '..#########...',
      '.###########..',
      '#############.',
      '##############',
      '##############',
      '.############.',
      '...########...',
    ],
    1,
    4,
    fam,
    { base: base, light: 2, dark: 2, shadow: 1, grad: 1 },
  )
  c.stamp(['....###', '..####.', '.###...'], 3, 5, fam, { base: base + 1, light: 1, dark: 0, shadow: 0 }) // a facet
  if (flecks) {
    for (const [x, y] of [
      [4, 8],
      [8, 7],
      [10, 9],
      [6, 10],
      [11, 6],
    ] as const) {
      c.dot(x, y, flecks, fbase)
    }
  }
  return c
}

function pedra() {
  return rock('pedra', 0)
}

function calcario() {
  return rock('sombra', 0)
}

function minerioFerro() {
  return rock('pedra', -1, 'fruta', -2)
}

function quartzo() {
  const c = c16()
  for (const [x, y, h, b] of [
    [3, 5, 8, 1],
    [6, 2, 11, 2],
    [9, 4, 9, 1],
    [11, 7, 6, 0],
  ] as const) {
    const rows = [...['.#.', '###'], ...new Array(h - 2).fill('###')]
    c.stamp(rows, x, y, 'algodao', { base: b, light: 2, dark: 2, shadow: 1 })
  }
  c.stamp(['..##########..', '##############'], 1, 12, 'pedra', { base: 0, light: 1, dark: 1, shadow: 1 })
  return c
}

function ouro() {
  const c = c16()
  c.stamp(['...####...', '.#######..', '#########.', '##########', '.########.', '...####...'], 3, 5, 'milho', {
    base: -1,
    light: 3,
    dark: 2,
    shadow: 1,
    grad: 1,
  })
  c.dot(5, 6, 'milho', 3)
  c.dot(6, 6, 'milho', 3)
  c.dot(10, 9, 'milho', -3)
  return c
}

function argila() {
  const c = c16()
  c.stamp(
    ['....######....', '..##########..', '.############.', '##############', '##############', '.############.'],
    1,
    6,
    'tijolo',
    { base: 0, light: 2, dark: 2, shadow: 1, grad: 1 },
  )
  for (const [x, y] of [
    [4, 8],
    [9, 7],
  ] as const) {
    c.dot(x, y, 'tijolo', -2)
  }
  return c
}

function areia() {
  const c = c16()
  c.stamp(['......##......', '....######....', '..##########..', '.############.', '##############'], 1, 7, 'terra', {
    base: 2,
    light: 2,
    dark: 1,
    shadow: 1,
    grad: 1,
  })
  for (const [x, y] of [
    [5, 9],
    [8, 10],
    [10, 9],
    [3, 11],
    [7, 8],
  ] as const) {
    c.dot(x, y, 'terra', 0)
  }
  return c
}

function capim() {
  const c = c16()
  for (let x = 3; x < 13; x++) {
    // a bundle of hay, fanning out at the top
    const top = 2 + Math.floor(Math.abs(x - 8) / 2) + (x % 3 === 0 ? 1 : 0)
    const lean = x < 7 ? -1 : x > 9 ? 1 : 0
    for (let y = top; y < 14; y++) {
      const xx = x + (y < 6 ? lean : 0)
      c.dot(xx, y, 'palha', ((x + Math.floor(y / 3)) % 2 ? 1 : -1) - (y > 11 ? 1 : 0))
    }
  }
  c.stamp(['##########'], 3, 8, 'madeira', { base: -1, light: 0, dark: 0, shadow: 0 }) // the tie
  c.stamp(['##########'], 3, 9, 'madeira', { base: -2, light: 0, dark: 0, shadow: 0 })
  return c
}

// ---------- tools (one drawing each; the tiers are linked variants that swap the head's metal) ----------
function handle(c: Canvas, n = 11) {
  for (let i = 0; i < n; i++) {
    c.dot(2 + i, 14 - i, 'madeira', 1)
    c.dot(3 + i, 14 - i, 'madeira', -1)
  }
  return c
}

function enxada() {
  const c = handle(c16(), 10)
  c.stamp(['.####', '#####', '#####', '####.', '###..'], 9, 1, 'ferro', { base: 1, light: 2, dark: 1, shadow: 1 })
  return c
}

function regador() {
  const c = c16()
  c.stamp(['.########.', '##########', '##########', '##########', '##########', '.########.'], 2, 6, 'ferro', {
    base: 1,
    light: 2,
    dark: 1,
    shadow: 0,
    grad: 1,
  })
  c.stamp(['.######.', '#......#', '#......#'], 3, 3, 'ferro', { base: 0, light: 0, dark: 0, shadow: 0 }) // the handle
  for (let i = 0; i < 4; i++) {
    c.dot(12 + Math.floor(i / 2), 8 - i, 'ferro', 0)
  }
  c.stamp(['###', '###'], 13, 3, 'ferro', { base: 2, light: 1, dark: 1, shadow: 0 }) // the rose
  return c
}

function machado() {
  const c = handle(c16(), 10)
  c.stamp(['###..', '####.', '#####', '#####', '####.', '###..'], 9, 1, 'ferro', {
    base: 1,
    light: 2,
    dark: 1,
    shadow: 1,
  })
  return c
}

function picareta() {
  const c = handle(c16(), 9)
  const head = [
    '.##.........',
    '####........',
    '.#####......',
    '...#####....',
    '.....#####..',
    '.......####.',
    '.........###',
    '..........##',
    '...........#',
  ]
  c.stamp(head, 3, 1, 'ferro', { base: 1, light: 2, dark: 1, shadow: 1 })
  return c
}

function vara() {
  const c = c16()
  for (let i = 0; i < 13; i++) {
    const [x, y] = [1 + i, 14 - i]
    c.dot(x, y, 'ferro', i % 4 ? 1 : -1) // the rod: its shaft swaps with the tier (bamboo first)
  }
  c.stamp(['.##.', '####', '####', '.##.'], 2, 9, 'ardosia', { base: 0, light: 2, dark: 1, shadow: 1 }) // the reel
  c.stamp(['#', '#', '#', '#', '#', '#', '#'], 14, 2, 'algodao', { base: 0, light: 0, dark: 0, shadow: 0 }) // the line
  c.dot(14, 9, 'fruta', 0) // bobber
  return c
}

/** label suffix and swap of the head's metal, per tier */
const TIERS: ToolTiers = {
  madeira: ['de madeira', { ferro: 'madeira-escura' }],
  ferro: ['de ferro', {}],
  aco: ['de aço', { ferro: 'ardosia' }],
  temperado: ['de aço temperado', { ferro: 'agua' }],
}
const ROD_TIERS: ToolTiers = {
  bambu: ['de bambu', { ferro: 'palha' }],
  ferro: ['de ferro', {}],
  aco: ['de aço', { ferro: 'ardosia' }],
  temperado: ['de aço temperado', { ferro: 'agua' }],
}
export const ICONS: readonly Icon[] = [
  ['fruta-uva', 'Uva', uva],
  ['fruta-jabuticaba', 'Jabuticaba', jabuticaba],
  ['fruta-laranja', 'Laranja', laranja],
  ['fruta-manga', 'Manga', manga],
  ['fuba', 'Fubá', fuba],
  ['farinha', 'Farinha', farinha],
  ['cafe-torrado', 'Café torrado', cafeTorrado],
  ['rapadura', 'Rapadura', rapadura],
  ['queijo-minas', 'Queijo minas', queijo],
  ['doce-de-leite', 'Doce de leite', doceDeLeite],
  ['tabua', 'Tábua', tabua],
  ['carvao', 'Carvão', carvao],
  ['barra-de-ferro', 'Barra de ferro', barraFerro],
  ['tijolo', 'Tijolo', tijolo],
  ['telha', 'Telha', telha],
  ['cal', 'Cal', cal],
  ['vidro', 'Vidro', vidro],
  ['ovo', 'Ovo', ovo],
  ['leite', 'Leite', leite],
  ['leite-de-cabra', 'Leite de cabra', leiteCabra],
  ['mel', 'Mel', mel],
  ['la', 'Lã', la],
  ['madeira', 'Madeira', madeira],
  ['pedra', 'Pedra', pedra],
  ['argila', 'Argila', argila],
  ['areia', 'Areia', areia],
  ['calcario', 'Calcário', calcario],
  ['minerio-de-ferro', 'Minério de ferro', minerioFerro],
  ['quartzo', 'Quartzo', quartzo],
  ['ouro', 'Ouro', ouro],
  ['capim', 'Capim', capim],
]
export const TOOLS: readonly ToolIcon[] = [
  ['ferramenta-enxada', 'Enxada', enxada, TIERS],
  ['ferramenta-regador', 'Regador', regador, TIERS],
  ['ferramenta-machado', 'Machado', machado, TIERS],
  ['ferramenta-picareta', 'Picareta', picareta, TIERS],
  ['ferramenta-vara', 'Vara de pescar', vara, ROD_TIERS],
]
