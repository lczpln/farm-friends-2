import type { Icon } from './icons-build'
import { Canvas, type Spot } from './painter'

/**
 * Fish and bait icons (16 px cells, drawing 14 px at most; the line goes outside). Fish face left, back dark,
 * belly light, the project's light from the upper left.
 */
const SLENDER = [
  '....#####.....',
  '..#########..#',
  '.###########.#',
  '##############',
  '.###########.#',
  '..#########..#',
  '.....###......',
]
const SLENDER_BELLY = [
  '..............',
  '..............',
  '..............',
  '..............',
  '.###########..',
  '..#########...',
  '.....###......',
]
const DEEP = [
  '....######...',
  '..#########..',
  '.##########.#',
  '############.',
  '###########.#',
  '.##########..',
  '..########...',
  '....####.....',
]
const DEEP_BELLY = [
  '.............',
  '.............',
  '.............',
  '.............',
  '###########..',
  '.##########..',
  '..########...',
  '....####.....',
]
const LONG = [
  '......######..',
  '...##########.',
  '.############.',
  '##############',
  '.############.',
  '...#########..',
  '..............',
]
const CAT = [
  '.....#####....',
  '...#########.#',
  '.###########.#',
  '##############',
  '############.#',
  '.##########..#',
  '..............',
] // a catfish: flat head, the belly level
const CAT_BELLY = [
  '..............',
  '..............',
  '..............',
  '..............',
  '############..',
  '.##########...',
  '..............',
]
/** A fin drawn behind the body: rows, offset from the body's corner, family and tone. */
type Fin = readonly [rows: readonly string[], x: number, y: number, family: string, base: number]
/** A dot on the body: offset from the body's corner, family and tone. */
type Fleck = readonly [x: number, y: number, family: string, tone: number]

interface FishDetails {
  fins?: readonly Fin[]
  /** the eye, from the body's corner */
  eye?: readonly [x: number, y: number]
  spots?: readonly Fleck[]
  /** dark vertical bars across the body, centred at each point */
  bars?: readonly (readonly [x: number, y: number])[]
  /** draws more over the fish, given the body's corner */
  extra?: (c: Canvas, x: number, y: number) => void
}

/** A fish in a 16 px cell: body with its back and belly colours, then fins, bars, spots and the eye. */
function fish(
  body: readonly string[],
  belly: readonly string[] | undefined,
  back: string,
  backBase: number,
  bellyFam: string | undefined,
  bellyBase: number,
  details: FishDetails = {},
): Canvas {
  const { fins, eye = [2, 3], spots = [], bars = [], extra } = details
  const c = new Canvas(16, 16)
  const [w, h] = [body[0]!.length, body.length]
  const [x0, y0] = [Math.floor((16 - w) / 2), Math.floor((16 - h) / 2)]
  if (fins) {
    // fins behind the body: (rows, x, y, family, base)
    for (const [rows, fx, fy, fam, base] of fins) {
      c.stamp(rows, x0 + fx, y0 + fy, fam, { base, light: 1, dark: 1, shadow: 0 })
    }
  }
  c.stamp(body, x0, y0, back, { base: backBase, light: 1, dark: 1, shadow: 1, grad: -1 })
  if (belly) {
    c.stamp(belly, x0, y0, bellyFam!, { base: bellyBase, light: 0, dark: 1, shadow: 0 })
  }
  for (const [x, y] of bars) {
    for (let dy = -2; dy < 3; dy++) {
      if (c.px[y0 + y + dy]![x0 + x]!) {
        c.dot(x0 + x, y0 + y + dy, back, backBase - 2)
      }
    }
  }
  for (const [x, y, fam, t] of spots) {
    c.dot(x0 + x, y0 + y, fam, t)
  }
  if (extra) {
    extra(c, x0, y0)
  }
  const [ex, ey] = eye
  c.dot(x0 + ex, y0 + ey, 'contorno', 0)
  c.dot(x0 + ex, y0 + ey - 1, 'algodao', 1)
  return c
}

function lambari() {
  const body = ['....####....', '..#######..#', '.#########.#', '############', '.#########.#', '..#######..#']
  const belly = ['............', '............', '............', '............', '.#########..', '..#######...']
  return fish(body, belly, 'ardosia', 2, 'algodao', 0, {
    fins: [
      [['##'], 5, -1, 'milho', 0],
      [['#', '#'], 11, 1, 'milho', 0],
      [['#', '#'], 11, 4, 'milho', 0],
    ],
    eye: [2, 2],
    spots: [
      [8, 3, 'contorno', 0],
      [7, 2, 'ardosia', 3],
    ],
  })
}

function tilapia() {
  return fish(DEEP, DEEP_BELLY, 'ardosia', 0, 'ardosia', 2, {
    fins: [
      [['.#####.', '#######'], 3, -1, 'ardosia', -1],
      [['##', '#.'], 11, 1, 'fruta', -1],
    ],
    eye: [2, 3],
    bars: [
      [5, 3],
      [7, 4],
      [9, 3],
    ],
  })
}

function cara() {
  const body = [
    '...#####....',
    '.########...',
    '##########.#',
    '###########.',
    '##########.#',
    '.########...',
    '...#####....',
  ]
  const belly = [
    '............',
    '............',
    '............',
    '............',
    '##########..',
    '.########...',
    '...#####....',
  ]
  return fish(body, belly, 'folha', 0, 'palha', 0, {
    fins: [
      [['.########', '#########'], 1, -1, 'folha', -1],
      [['..#####'], 2, 7, 'folha', -1],
    ],
    eye: [2, 2],
    spots: [
      [6, 3, 'contorno', 0],
      [6, 2, 'pinho', -1],
    ],
  })
}

function piau() {
  return fish(SLENDER, SLENDER_BELLY, 'palha', -1, 'palha', 2, {
    fins: [[['##'], 6, -1, 'palha', -2]],
    eye: [2, 3],
    spots: [
      [5, 3, 'contorno', 0],
      [8, 3, 'contorno', 0],
      [11, 3, 'contorno', 0],
    ],
  })
}

function cascudo() {
  const body = [
    '......####....',
    '....#######..#',
    '..##########.#',
    '##############',
    '############.#',
    '..##########.#',
  ]
  const fins: Fin[] = [[['...######', '.########', '#########'], 3, -3, 'cabelo', 0]]
  const spots: Fleck[] = [
    [3, 2, 'palha', -1],
    [6, 3, 'palha', -1],
    [9, 2, 'palha', -1],
    [5, 4, 'palha', -1],
    [10, 4, 'palha', -1],
    [7, 1, 'palha', -1],
  ]
  return fish(body, undefined, 'cabelo', 1, undefined, 0, {
    fins: fins,
    eye: [3, 2],
    spots: spots,
    extra: (c: Canvas, x: number, y: number) =>
      c.stamp(['##'], x, y + 5, 'pele-escura', { base: 0, light: 0, dark: 0, shadow: 0 }),
  })
}

function bagre() {
  function whiskers(c: Canvas, x: number, y: number) {
    for (const [dx, dy] of [
      [0, 4],
      [0, 5],
      [1, 6],
      [2, 6],
    ] as const) {
      c.dot(x + dx, y + dy, 'pele-escura', -1)
    }
  }

  return fish(CAT, CAT_BELLY, 'pedra', 0, 'capacho', 1, {
    fins: [[['.##', '###'], 5, -1, 'pedra', -1]],
    eye: [2, 3],
    extra: whiskers,
  })
}

function mandi() {
  function whiskers(c: Canvas, x: number, y: number) {
    for (const [dx, dy] of [
      [0, 4],
      [0, 5],
      [1, 6],
    ] as const) {
      c.dot(x + dx, y + dy, 'madeira-escura', 0)
    }
    c.stamp(['#', '#'], x + 4, y - 2, 'pedra', { base: 1, light: 0, dark: 0, shadow: 0 }) // the spine
  }

  return fish(CAT, CAT_BELLY, 'palha', -1, 'palha', 2, {
    eye: [2, 3],
    bars: [
      [5, 2],
      [9, 2],
    ],
    extra: whiskers,
  })
}

function traira() {
  const spots: Fleck[] = [
    [4, 2, 'pinho', 0],
    [7, 3, 'pinho', 0],
    [10, 2, 'pinho', 0],
    [6, 4, 'pinho', 0],
    [9, 4, 'pinho', 0],
  ]
  function mouth(c: Canvas, x: number, y: number) {
    c.dot(x, y + 3, 'contorno', 0)
    c.dot(x + 1, y + 3, 'algodao', 1)
  }

  return fish(LONG, [...SLENDER_BELLY.slice(0, -1), ...['..............']], 'folha', -1, 'capacho', 0, {
    fins: [[['####'], 7, -1, 'folha', -2]],
    eye: [3, 2],
    spots: spots,
    extra: mouth,
  })
}

function dourado() {
  const fins: Fin[] = [
    [['..####', '######'], 4, -1, 'laranja', 0],
    [['##', '.#'], 12, 1, 'laranja', -1],
    [['.#', '##'], 12, 4, 'laranja', -1],
  ]
  return fish(SLENDER, SLENDER_BELLY, 'milho', -1, 'milho', 1, {
    fins: fins,
    eye: [2, 3],
    spots: [
      [5, 2, 'milho', 2],
      [6, 2, 'milho', 2],
    ],
  })
}

function pacu() {
  return fish(DEEP, DEEP_BELLY, 'ardosia', -1, 'laranja', 0, {
    fins: [[['..####', '######'], 4, -1, 'ardosia', -2]],
    eye: [2, 3],
  })
}

function tucunare() {
  const fins: Fin[] = [[['..######', '########'], 2, -1, 'grama', -1]]
  function ocellus(c: Canvas, x: number, y: number) {
    c.dot(x + 11, y + 3, 'contorno', 0)
    c.dot(x + 10, y + 3, 'laranja', 0)
    c.dot(x + 11, y + 2, 'laranja', 0)
  }

  return fish(SLENDER, SLENDER_BELLY, 'grama', 0, 'milho', 0, {
    fins: fins,
    eye: [2, 3],
    bars: [
      [4, 3],
      [7, 3],
      [9, 3],
    ],
    extra: ocellus,
  })
}

function pintado() {
  const body = [
    '.....######...',
    '..##########.#',
    '#############.',
    '##############',
    '#############.',
    '..##########.#',
  ]
  const belly = [
    '..............',
    '..............',
    '..............',
    '..............',
    '#############.',
    '..##########..',
  ]
  const spots: Fleck[] = [
    [3, 1, 'contorno', 0],
    [6, 2, 'contorno', 0],
    [9, 1, 'contorno', 0],
    [11, 2, 'contorno', 0],
    [5, 3, 'contorno', 0],
    [8, 3, 'contorno', 0],
    [10, 3, 'contorno', 0],
    [12, 3, 'contorno', 0],
  ]
  function whiskers(c: Canvas, x: number, y: number) {
    for (const [dx, dy] of [
      [0, 4],
      [0, 5],
      [1, 6],
      [2, 6],
    ] as const) {
      c.dot(x + dx, y + dy, 'pedra', -1)
    }
  }

  return fish(body, belly, 'ardosia', 1, 'algodao', -1, {
    fins: [[['.##', '###'], 6, -1, 'ardosia', 0]],
    eye: [2, 2],
    spots: spots,
    extra: whiskers,
  })
}

function arraia() {
  const c = new Canvas(16, 16)
  const disc = [
    '....######....',
    '..##########..',
    '.############.',
    '##############',
    '##############',
    '##############',
    '.############.',
    '..##########..',
    '....######....',
  ]
  c.stamp(disc, 1, 1, 'pedra', { base: 0, light: 2, dark: 1, shadow: 1, grad: 1 })
  for (const [x, y] of [
    [4, 3],
    [8, 3],
    [11, 4],
    [3, 6],
    [6, 5],
    [9, 6],
    [12, 7],
    [5, 8],
    [8, 8],
  ] as const) {
    c.dot(x, y, 'milho', -1)
    c.dot(x + 1, y, 'contorno', 0)
  }
  for (let i = 0; i < 4; i++) {
    // the tail with its sting
    c.dot(8 + Math.floor(i / 2), 10 + i, 'pedra', -1)
  }
  c.dot(9, 14, 'algodao', -1)
  c.dot(6, 2, 'contorno', 0)
  c.dot(9, 2, 'contorno', 0)
  return c
}

function pirarucu() {
  const body = [
    '......#####...',
    '..##########..',
    '.###########.#',
    '##############',
    '.############.',
    '..##########.#',
    '.....####.....',
  ]
  const belly = [
    '..............',
    '..............',
    '..............',
    '..............',
    '.###########..',
    '..##########..',
    '.....####.....',
  ]
  function scales(c: Canvas, x: number, y: number) {
    for (let sx = 7; sx < 13; sx++) {
      for (let sy = 1; sy < 6; sy++) {
        if (c.px[y + sy]![x + sx]! && (sx + sy) % 2 === 0) {
          c.dot(x + sx, y + sy, 'fruta', -1)
        }
      }
    }
  }

  return fish(body, belly, 'pinho', 1, 'algodao', -2, {
    fins: [[['###'], 9, -1, 'fruta', -2]],
    eye: [2, 3],
    extra: scales,
  })
}

// ---------- Bait ----------
function minhoca() {
  const c = new Canvas(16, 16)
  const path: Spot[] = [
    [3, 10],
    [4, 9],
    [5, 9],
    [6, 10],
    [7, 11],
    [8, 11],
    [9, 10],
    [10, 9],
    [10, 8],
    [9, 7],
    [8, 6],
    [8, 5],
    [9, 4],
    [10, 4],
    [11, 5],
  ]
  for (const [i, [x, y]] of [...path.entries()]) {
    c.dot(x, y, 'rabanete', i % 3 ? 1 : 0)
    c.dot(x, y + 1, 'rabanete', -1)
  }
  c.dot(11, 4, 'contorno', 0)
  return c
}

function massa() {
  const c = new Canvas(16, 16)
  c.stamp(['..######..', '.########.', '##########', '##########', '.########.', '..######..'], 3, 6, 'milho', {
    base: -1,
    light: 2,
    dark: 1,
    shadow: 1,
    grad: 1,
  })
  c.stamp(['.###.', '#####', '.###.'], 4, 3, 'milho', { base: 0, light: 2, dark: 1, shadow: 1 })
  for (const [x, y] of [
    [6, 8],
    [9, 9],
    [5, 10],
    [10, 7],
  ] as const) {
    c.dot(x, y, 'palha', -1)
  }
  return c
}

function iscaFruta() {
  const c = new Canvas(16, 16)
  c.stamp(['.....#', '....#.', '...#..', '..#...', '.#....', '#.....'], 9, 1, 'ferro', {
    base: 1,
    light: 0,
    dark: 0,
    shadow: 0,
  })
  c.stamp(['..####.', '.######', '#######', '######.', '.####..'], 3, 7, 'laranja', {
    base: 0,
    light: 2,
    dark: 1,
    shadow: 1,
    grad: 1,
  })
  c.stamp(['..#', '.##'], 3, 6, 'grama', { base: 0, light: 0, dark: 0, shadow: 0 })
  for (const [x, y] of [
    [6, 9],
    [8, 10],
  ] as const) {
    c.dot(x, y, 'laranja', -2)
  }
  return c
}

function iscaBoa() {
  const c = new Canvas(16, 16)
  const body = ['..######..', '.########.', '##########', '.########.', '..######..']
  c.stamp(body, 2, 5, 'fruta', { base: 0, light: 2, dark: 1, shadow: 1, grad: 1 })
  c.stamp(['..........', '..........', '##########', '.########.', '..######..'], 2, 5, 'algodao', {
    base: 0,
    light: 0,
    dark: 1,
    shadow: 0,
  })
  c.stamp(['##', '.#'], 1, 6, 'ardosia', { base: 1, light: 1, dark: 0, shadow: 0 }) // the lip
  c.dot(4, 6, 'contorno', 0)
  c.dot(4, 5, 'milho', 1)
  for (const [x, y] of [
    [12, 7],
    [13, 8],
    [14, 9],
    [13, 10],
    [12, 9],
  ] as const) {
    // the hook
    c.dot(x, y, 'ferro', 1)
  }
  c.dot(7, 11, 'ferro', 1)
  c.dot(7, 12, 'ferro', 1)
  c.dot(6, 13, 'ferro', 1)
  c.dot(8, 13, 'ferro', 1)
  return c
}

export const ICONS: readonly Icon[] = [
  ['peixe-lambari', 'Lambari', lambari],
  ['peixe-tilapia', 'Tilápia', tilapia],
  ['peixe-cara', 'Cará', cara],
  ['peixe-piau', 'Piau', piau],
  ['peixe-cascudo', 'Cascudo', cascudo],
  ['peixe-bagre', 'Bagre', bagre],
  ['peixe-mandi', 'Mandi', mandi],
  ['peixe-traira', 'Traíra', traira],
  ['peixe-dourado', 'Dourado', dourado],
  ['peixe-pacu', 'Pacu', pacu],
  ['peixe-tucunare', 'Tucunaré', tucunare],
  ['peixe-pintado', 'Pintado', pintado],
  ['peixe-arraia', 'Arraia', arraia],
  ['peixe-pirarucu', 'Pirarucu', pirarucu],
  ['isca-minhoca', 'Minhoca', minhoca],
  ['isca-massa', 'Massa de fubá', massa],
  ['isca-fruta', 'Isca de fruta', iscaFruta],
  ['isca-boa', 'Isca boa', iscaBoa],
]
