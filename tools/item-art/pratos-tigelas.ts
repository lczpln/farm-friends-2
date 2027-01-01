/** Dishes served in a bowl, a cup or a pot (Lucas 2026-12-29): soups, stews, porridges and heaped grains. */
import { type Stamp, setOff, stamp } from './fases-kit'
import type { Icon } from './icons-build'
import { type Pt, ball, box, canvas, leaf, line, nudge, polygonRows, put, speck, tiltedBall, tube } from './icon-kit'
import { bead, heap, moved, rice, spoon, vessel } from './louca'
import type { Canvas } from './painter'

/** The darker far side and the shaded right of a soup: how far a px of its surface is from its middle tone. */
const still = (u: number, v: number): number => (v < -0.45 ? -1 : 0) + (u > 0.62 ? -1 : 0) + (u < -0.5 && v > 0 ? 1 : 0)

/** Bits of vegetable, a letter a px. */
const CARROT: Stamp = {
  rows: ['.ooo.', 'oyooo', 'ooood', '.ddd.'],
  legend: { o: ['laranja', 1], y: ['laranja', 3], d: ['laranja', -1] },
}
const TOMATO: Stamp = {
  rows: ['.lr', 'lrr', 'rdd'],
  legend: { r: ['fruta', 1], l: ['fruta', 3], d: ['fruta', -2] },
}
/** A maxixe cut in two: spines round a pale middle and its ring of seeds. */
const MAXIXE: Stamp = {
  rows: [
    '..d..d..d..',
    '.dggggggggd',
    '.ggwwwwwgg.',
    'dgwswswswgd',
    '.gwwwwwwwg.',
    '.ggwswswgg.',
    'd.ggggggg.d',
    '...d..d....',
  ],
  legend: { d: ['folha', -1], g: ['folha-clara', 1], w: ['grama', 3], s: ['grama', 0] },
}
/** Ground cinnamon let fall in a turn. */
const CINNAMON: Stamp = {
  rows: [
    '...aaaaaaaa...',
    '.aab.....baaa.',
    'aab..aaaa..baa',
    'aa..aa..aa..aa',
    'aab..ba.aa..aa',
    '.aab....aa.ba.',
    '...aaaaaa.....',
  ],
  legend: { a: ['madeira', 0], b: ['madeira', 2] },
}
/** Lays small bits at these places, each with a dark line round it over what is behind. */
function strew(c: Canvas, bits: Stamp, places: readonly Pt[]): void {
  for (const [x, y] of places) setOff(c, (layer) => stamp(layer, bits, x, y))
}

function refogadoDaHorta(): Canvas {
  const c = canvas()
  line([25, 14], [29, 7], (x, y) => {
    put(c, x, y, 'madeira', 2)
    put(c, x + 1, y, 'madeira', 0)
    put(c, x + 1, y + 1, 'madeira', -2)
  })
  vessel(c, { at: [14, 18], rx: 13, ry: 6, depth: 9, family: 'ferro', fill: (x, y) => put(c, x, y, 'ferro', -3) })
  // wilted leaves of three greens, piled up and folded over each other
  for (const [a, b, w, family, base] of [
    [[5, 18], [13, 10], 6, 'pinho', 1],
    [[23, 18], [15, 9], 6, 'couve', 0],
    [[4, 20], [13, 15], 6, 'grama', 0],
    [[24, 20], [15, 14], 6, 'folha', 1],
    [[10, 22], [15, 13], 6, 'folha-clara', 2],
    [[20, 22], [10, 17], 6, 'couve', 1],
    [[8, 22], [20, 20], 5, 'grama', 1],
  ] as const)
    leaf(c, a, b, w, family, { base, rib: 'grama', shadow: 2, fullness: 0.6 })
  // browned garlic
  for (const [x, y] of [
    [9, 15],
    [17, 13],
    [19, 19],
    [13, 19],
  ] as const) {
    put(c, x, y, 'palha', 3)
    put(c, x + 1, y, 'palha', 1)
  }
  return c
}

function mingauDePainco(): Canvas {
  const c = canvas()
  vessel(c, {
    at: [15, 16],
    rx: 14,
    ry: 6,
    depth: 12,
    family: 'agua',
    base: 1,
    foot: 6,
    fill: (x, y, u, v) => {
      const [family, tone] = bead(x, y, 1 + still(u, v), 'milho')
      put(c, x, y, family, Math.max(0, tone))
    },
  })
  stamp(c, CINNAMON, 5, 12)
  spoon(c, [21, 15], [28, 5])
  return c
}

function doceDeMelancia(): Canvas {
  const c = canvas()
  // a stemmed glass dish
  ball(c, 16, 28, 7.5, 2, 'agua-brilho', { base: 0, range: 2 })
  box(c, 15, 21, 2, 6, 1, 'agua-brilho', { base: 0 })
  vessel(c, {
    at: [16, 14],
    rx: 13,
    ry: 4.5,
    depth: 9,
    family: 'agua-brilho',
    base: 1,
    fill: (x, y) => put(c, x, y, 'fruta', -1),
  })
  // cubes of watermelon shining in syrup, one still with its rind
  for (const [x, y] of [
    [6, 11],
    [18, 11],
    [12, 8],
    [10, 13],
    [17, 14],
  ] as const)
    box(c, x, y, 5, 4, 2, 'fruta', {
      base: 1,
      texture: (face, px, py) => (face === 'front' && px === x + 1 && py === y ? 2 : 0),
    })
  for (const [x, y] of [
    [8, 12],
    [20, 13],
    [14, 10],
    [12, 15],
    [19, 16],
  ] as const)
    put(c, x, y, 'contorno', 1)
  // a slice standing at the back
  for (let y = 0; y < 9; y++)
    for (let x = -y; x <= y; x++) {
      const rind = y >= 7
      put(
        c,
        23 + x * 0.7 - (y - 8) * 0.2,
        9 - y,
        rind ? (y === 8 ? 'pinho' : 'algodao') : 'fruta',
        rind ? 1 : x < 0 ? 2 : 0,
      )
    }
  return c
}

/** Okra stewed thick and green in a clay pot, its rounds on top with peanuts and a little pepper. */
function caruru(): Canvas {
  const c = canvas()
  for (const x of [1, 2, 29, 30]) for (const y of [18, 19]) put(c, x, y, 'madeira-escura', y === 18 ? 1 : -2)
  vessel(c, {
    at: [16, 16],
    rx: 13.4,
    ry: 7.4,
    depth: 13,
    family: 'madeira-escura',
    fill: (x, y, u, v) => put(c, x, y, 'folha', still(u, v) + (speck(x >> 1, y, 3, 5) ? 1 : 0)),
  })
  for (const [x, y] of [
    [8, 14],
    [15, 11.6],
    [22.4, 13],
    [13, 18.4],
    [20.6, 18.6],
  ] as const)
    setOff(c, (layer) => okraRound(layer, x, y), ['folha', -3])
  for (const [x, y] of [
    [18.4, 14.6],
    [8, 18.6],
    [26, 16.8],
  ] as const)
    setOff(c, (layer) => tiltedBall(layer, x, y, 2, 1.5, 0.5, 'laranja', { base: 1, range: 2 }), ['folha', -3])
  // the pepper, chopped small
  for (const [x, y] of [
    [11, 15],
    [18, 10],
    [16, 21],
    [25, 10],
    [5, 16],
  ] as const) {
    put(c, x, y, 'fruta', 2)
    put(c, x + 1, y, 'fruta', 0)
    put(c, x, y + 1, 'fruta', 0)
  }
  return c
}

/** A cut of okra: five ribs round five white seeds. */
function okraRound(c: Canvas, x: number, y: number): void {
  for (let k = 0; k < 5; k++) {
    const a = -Math.PI / 2 + (k * 2 * Math.PI) / 5
    ball(c, x + 2.5 * Math.cos(a), y + 1.9 * Math.sin(a), 1.9, 1.6, 'folha-clara', { base: 1, range: 1 })
  }
  ball(c, x, y, 2.6, 2, 'grama', { base: 3, range: 0 })
  for (const [dx, dy] of [
    [-1.6, -0.4],
    [0.6, -0.4],
    [-0.6, 1],
  ] as const)
    put(c, x + dx, y + dy, 'algodao', 3)
  put(c, x - 0.4, y - 0.4, 'folha', 0)
}

function maxixada(): Canvas {
  const c = canvas()
  for (const x of [1, 30]) for (const y of [17, 18, 19]) put(c, x, y, 'ferro', y === 17 ? 2 : -1)
  vessel(c, {
    at: [16, 17],
    rx: 14,
    ry: 6.4,
    depth: 13,
    family: 'ferro',
    base: 0,
    fill: (x, y, u, v) => put(c, x, y, 'laranja', -1 + still(u, v)),
  })
  strew(c, MAXIXE, [
    [3, 10],
    [16, 9],
    [10, 15],
  ])
  // black-eyed peas
  for (const [x, y] of [
    [23, 19],
    [6, 19.5],
    [26, 17.5],
  ] as const)
    setOff(c, (layer) => {
      ball(layer, x, y, 2, 1.7, 'algodao', { base: 1, range: 1 })
      put(layer, x, y, 'contorno', 1)
    })
  return c
}

function caldoVerde(): Canvas {
  const c = canvas()
  // a white cup with two ears
  for (const x of [4, 28]) {
    ball(c, x, 16.5, 3.2, 3.6, 'algodao', { base: 0, range: 2 })
    ball(c, x, 16.5, 1.5, 1.8, 'algodao', { base: -4, range: 0 })
  }
  vessel(c, {
    at: [16, 14],
    rx: 11.6,
    ry: 5.6,
    depth: 14,
    family: 'algodao',
    base: 0,
    band: { family: 'couve', from: 0.46, to: 0.6, tone: 0 },
    foot: 6,
    fill: (x, y, u, v) => put(c, x, y, 'folha-clara', 2 + still(u, v)),
  })
  // kale cut in fine ribbons
  for (const [a, b] of [
    [
      [8, 13],
      [13, 11],
    ],
    [
      [9, 16],
      [14, 14],
    ],
    [
      [15, 12],
      [21, 11],
    ],
    [
      [16, 15],
      [23, 13],
    ],
    [
      [12, 17],
      [18, 17],
    ],
    [
      [20, 16],
      [24, 15],
    ],
  ] as const)
    line(a, b, (x, y, k) => {
      put(c, x, y, 'pinho', k % 3 === 1 ? 2 : 1)
      put(c, x, y + 1, 'pinho', -1)
    })
  return c
}

function sopaDeErvilha(): Canvas {
  const c = canvas()
  vessel(c, {
    at: [15, 14],
    rx: 13,
    ry: 6,
    depth: 13,
    family: 'terra',
    base: 0,
    foot: 6,
    fill: (x, y, u, v) => put(c, x, y, 'grama', 1 + still(u, v)),
  })
  for (const [x, y] of [
    [6, 13],
    [11, 10],
  ] as const)
    setOff(c, (layer) => box(layer, x, y, 3, 3, 2, 'palha', { base: 1, top: 'palha', side: 'madeira' }))
  for (const [x, y] of [
    [14.5, 16],
    [19, 12],
    [21, 15.5],
  ] as const)
    setOff(c, (layer) => pea(layer, x, y))
  // a pod open on its peas, leaning on the bowl
  setOff(c, (layer) => {
    leaf(layer, [12, 28], [30, 17], 10, 'folha-clara', { base: 1 })
    leaf(layer, [15, 26], [28, 18.4], 5.6, 'folha', { base: -1 })
    for (const [x, y] of [
      [18, 24.6],
      [22, 22],
      [26, 19.6],
    ] as const)
      pea(layer, x, y)
  })
  return c
}

const pea = (c: Canvas, x: number, y: number): void =>
  ball(c, x, y, 2.3, 2.3, 'grama', { base: 1, range: 2, glint: ['algodao', 3], shadow: 2 })

function sopaDeInhame(): Canvas {
  const c = canvas()
  vessel(c, {
    at: [16, 15],
    rx: 14,
    ry: 6.2,
    depth: 13,
    family: 'uva',
    base: 1,
    foot: 6,
    fill: (x, y, u, v) => put(c, x, y, 'algodao', still(u, v)),
  })
  // the taro is white, flecked with purple
  for (const [x, y] of [
    [5, 14],
    [21, 12],
    [17, 17],
  ] as const)
    setOff(
      c,
      (layer) =>
        box(layer, x, y, 5, 3, 2, 'algodao', {
          base: 2,
          texture: (face, px, py) => (face === 'front' && speck(px, py, 3, 4) ? -4 : 0),
        }),
      ['uva', 2],
    )
  // round leaves of watercress on their stalk
  setOff(c, (layer) => {
    line([12, 18], [15, 9], (x, y) => put(layer, x, y, 'folha', 0))
    for (const [x, y, r] of [
      [15, 7, 3],
      [11.5, 11.5, 2.6],
      [18, 11, 2.6],
      [10.5, 16, 2.4],
    ] as const)
      ball(layer, x, y, r, r * 0.85, 'folha', { base: 1, range: 2, shadow: 2 })
  })
  return c
}

function missoshiru(): Canvas {
  const c = canvas()
  vessel(c, {
    at: [16, 14],
    rx: 14,
    ry: 6.8,
    depth: 14,
    family: 'fruta',
    base: -1,
    foot: 6,
    fill: (x, y, u, v) => {
      put(c, x, y, 'laranja', still(u, v))
      if (speck(x >> 1, y, 4, 4)) nudge(c, x, y, 1)
    },
  })
  // the lacquer's shine
  line([5, 19], [8, 23], (x, y) => put(c, x, y, 'fruta', 2))
  // seaweed, dark and curled
  for (const [a, b, w] of [
    [[6, 15], [15, 12], 5],
    [[17, 10], [26, 13], 5],
    [[15, 18.6], [24, 17], 4.4],
  ] as const)
    setOff(c, (layer) => leaf(layer, a, b, w, 'pinho', { base: -1, rib: 'folha' }), ['madeira', -1])
  for (const [x, y] of [
    [10, 9],
    [17, 14],
    [8, 17],
    [21, 9],
  ] as const)
    setOff(c, (layer) => box(layer, x, y, 3, 2, 1, 'algodao', { base: 1 }), ['madeira', -1])
  // rings of spring onion
  for (const [x, y] of [
    [15, 9],
    [25, 15],
    [13, 15],
    [13, 18],
  ] as const) {
    put(c, x, y, 'grama', 3)
    put(c, x + 1, y, 'grama', 1)
    put(c, x, y + 1, 'grama', 1)
    put(c, x + 1, y + 1, 'folha', 0)
  }
  return c
}

function caldoDeMandioca(isAlone = false): Canvas {
  const c = canvas()
  for (const x of [1, 2, 3, 24, 25, 26]) put(c, x, 14, 'ferro', 2)
  for (const x of [1, 26]) for (const y of [15, 16, 17]) put(c, x, y, 'ferro', -1)
  vessel(c, {
    at: [14, 13],
    rx: 12,
    ry: 5.6,
    depth: 13,
    family: 'ferro',
    base: 0,
    foot: 6,
    fill: (x, y, u, v) => put(c, x, y, 'milho', 1 + still(u, v)),
  })
  for (const [x, y] of [
    [5, 11],
    [13, 9],
    [16, 13],
  ] as const)
    setOff(c, (layer) => box(layer, x, y, 4, 3, 2, 'algodao', { base: 1 }), ['laranja', -1])
  for (const [x, y] of [
    [11, 14],
    [21, 11],
    [8, 15],
    [12, 10],
  ] as const) {
    put(c, x, y, 'folha', 1)
    put(c, x + 1, y, 'folha', -1)
    put(c, x, y - 1, 'grama', 2)
  }
  if (isAlone) return moved(c, 2)
  // a piece of the root it is made of: brown bark, white inside
  setOff(c, (layer) => {
    tube(layer, [26.5, 20], [18, 26], 3.6, 3.6, 'madeira-escura', { base: 1, range: 2, round: true }, (x, y) => {
      if (speck(x, y, 3, 6)) nudge(layer, x, y, -1)
    })
    tiltedBall(layer, 18, 25.6, 3, 4, 0.6, 'palha', { base: 1, range: 1 })
    tiltedBall(layer, 17.6, 25.8, 2.2, 3.2, 0.6, 'algodao', { base: 2, range: 1 })
  })
  return c
}

function cremeDeAbobora(): Canvas {
  const c = canvas()
  // the lid of the pumpkin leans behind
  tiltedBall(c, 24.5, 8.5, 6, 3.6, 0.6, 'laranja', { base: 0, range: 2 })
  tube(c, [25.5, 6], [28, 1.5], 1.7, 1.1, 'folha', { base: 1, range: 2 })
  setOff(c, (layer) => {
    ball(layer, 14.5, 18.5, 13.5, 10.5, 'laranja', { base: 0, range: 2, cut: (_, y) => y < 13 })
    for (const at of [-0.74, -0.38, 0.02, 0.42, 0.78])
      for (let y = 14; y <= 28; y++) {
        const v = (y + 0.5 - 18.5) / 10.5
        const x = 14.5 + at * 13.5 * Math.sqrt(Math.max(0, 1 - v * v))
        nudge(layer, Math.floor(x), y, -2)
        nudge(layer, Math.floor(x) + 1, y, 1)
      }
    // the cut, pale, and the cream in it
    ball(layer, 14.5, 14, 12.6, 5.4, 'milho', { base: 3, range: 0 })
    ball(layer, 14.5, 14.6, 10.8, 4.2, 'laranja', { base: 1, range: 0 })
    ball(layer, 14.5, 13.4, 9, 2.2, 'laranja', { base: 2, range: 0 })
  })
  // a turn of cream of milk and a leaf
  stamp(
    c,
    {
      rows: ['..wwwww....', '.ww...www..', 'ww..www.ww.', '.ww...w..w.', '..wwwww.ww.', '......www..'],
      legend: { w: ['algodao', 2] },
    },
    6,
    12,
  )
  setOff(c, (layer) => leaf(layer, [17, 17], [22, 11], 4.4, 'folha', { base: 1, rib: 'grama' }))
  return c
}

function sopaDeCevadinha(): Canvas {
  const c = canvas()
  vessel(c, {
    at: [15, 17],
    rx: 14,
    ry: 7,
    depth: 11,
    family: 'algodao',
    base: 0,
    band: { family: 'fruta', from: 0.62, to: 0.74, tone: 0 },
    foot: 6,
    fill: (x, y, u, v) => {
      const pearl = speck(x >> 1, y >> 1, 6, 3)
      const [family, tone] = pearl ? bead(x, y + 1, 1, 'algodao') : (['palha', 1 + still(u, v)] as const)
      put(c, x, y, family, tone)
    },
  })
  tube(c, [21, 17], [29, 6], 1, 1.5, 'agua-brilho', { base: 1, range: 2, round: true })
  strew(c, CARROT, [
    [5, 14],
    [14, 18],
    [12, 11],
  ])
  for (const [a, b] of [
    [
      [9, 20],
      [14, 15],
    ],
    [
      [17, 15],
      [22, 12],
    ],
  ] as const)
    setOff(c, (layer) => leaf(layer, a, b, 5, 'folha-clara', { base: 2, rib: 'grama' }))
  return c
}

/** Chickpeas, big and round, piled over the rim of a shallow bowl. */
function graoDeBico(): Canvas {
  const c = canvas()
  vessel(c, {
    at: [16, 18],
    rx: 14,
    ry: 5.8,
    depth: 10,
    family: 'agua',
    base: 0,
    foot: 6,
    fill: (x, y) => put(c, x, y, 'fruta', -2),
  })
  for (const [a, b] of [
    [
      [8, 16],
      [3, 8],
    ],
    [
      [23, 15],
      [29, 8],
    ],
  ] as const)
    leaf(c, a, b, 7, 'pinho', { base: 1, rib: 'grama' })
  for (const [x, y] of [
    [16, 9],
    [11, 11],
    [21, 11],
    [16, 13],
    [7, 15],
    [25, 15],
    [11.5, 16],
    [20.5, 16],
    [7, 19.5],
    [25, 19.5],
    [16, 18.5],
    [11.5, 20.5],
    [20.5, 20.5],
  ] as const)
    setOff(
      c,
      (layer) => {
        ball(layer, x, y, 2.9, 2.7, 'palha', { base: 1, range: 2, glint: ['algodao', 2] })
        // the beak a chickpea has
        put(layer, x + 1, y + 0.6, 'madeira', 1)
      },
      ['madeira', -2],
    )
  strew(c, TOMATO, [
    [13, 10],
    [22, 17],
    [8, 17],
  ])
  setOff(c, (layer) => leaf(layer, [13, 19], [20, 12], 6, 'folha', { base: 1, rib: 'grama' }))
  return c
}

function tabuleDeSorgo(): Canvas {
  const c = canvas()
  vessel(c, {
    at: [16, 19],
    rx: 14,
    ry: 5,
    depth: 10.6,
    family: 'agua-brilho',
    base: 0,
    foot: 6,
    fill: (x, y) => put(c, x, y, 'folha', -2),
  })
  // parsley and fine grain chopped through each other, no two px in step
  setOff(c, (layer) =>
    heap(layer, {
      at: [16, 19],
      rx: 12.8,
      up: 11,
      down: 4,
      range: 1,
      paint: (x, y, tone) => {
        if (speck(x >> 1, y, 21, 3)) return ['folha', tone + (speck(x, y, 4, 2) ? 2 : 0)]
        return ['palha', tone + (speck(x, y, 9, 3) ? 3 : speck(x, y, 17, 4) ? -1 : 1)]
      },
    }),
  )
  // cucumber in quarters
  for (const [x, y] of [
    [9, 14],
    [20.6, 11],
    [23.4, 18],
    [14, 20],
  ] as const)
    setOff(c, (layer) => {
      ball(layer, x, y, 3.6, 3.4, 'pinho', { base: 1, range: 1, cut: (px, py) => px + py > x + y + 1 })
      ball(layer, x + 0.4, y + 0.4, 2.8, 2.6, 'grama', { base: 3, range: 0, cut: (px, py) => px + py > x + y + 1 })
    })
  setOff(c, (layer) => {
    leaf(layer, [15, 10], [9, 4], 5.6, 'folha', { base: 1, rib: 'grama' })
    leaf(layer, [15, 10], [20, 2], 5.6, 'folha', { base: 2, rib: 'grama' })
  })
  return c
}

function quinoaComLegumes(): Canvas {
  const c = canvas()
  vessel(c, {
    at: [16, 18],
    rx: 14,
    ry: 5.6,
    depth: 11,
    family: 'couve',
    base: 1,
    foot: 6,
    fill: (x, y) => put(c, x, y, 'palha', -1),
  })
  heap(c, {
    at: [16, 18],
    rx: 12.6,
    up: 9.5,
    down: 4.4,
    range: 1,
    paint: (x, y, tone) => bead(x, y, tone, speck((x + (y >> 1)) >> 1, y >> 1, 7, 4) ? 'telhado' : 'algodao'),
  })
  strew(c, CARROT, [
    [6, 14],
    [15, 9],
    [21, 15],
    [12, 18],
  ])
  for (const [a, b] of [
    [
      [10, 13],
      [14, 11],
    ],
    [
      [17, 15],
      [21, 12],
    ],
    [
      [18, 20],
      [22, 19],
    ],
  ] as const)
    setOff(c, (layer) => tube(layer, a, b, 1.1, 1.1, 'grama', { base: 1, range: 2, round: true }))
  return c
}

function baiaoDeDois(): Canvas {
  const c = canvas()
  for (const x of [1, 30]) for (const y of [18, 19, 20]) put(c, x, y, 'terra', y === 18 ? 1 : -2)
  vessel(c, {
    at: [16, 18],
    rx: 14,
    ry: 5.8,
    depth: 10,
    family: 'terra',
    base: -1,
    fill: (x, y) => put(c, x, y, 'madeira', -1),
  })
  heap(c, { at: [16, 18], rx: 12.6, up: 8.5, down: 4.6, paint: (x, y, tone) => rice(x, y, tone, 'palha') })
  // the beans and cubes of toasted cheese
  for (const [x, y] of [
    [8, 15],
    [12, 11],
    [18.5, 11.5],
    [24, 15.5],
    [15, 16],
    [19, 19],
    [9, 19.8],
    [25.5, 19],
  ] as const)
    setOff(c, (layer) => {
      tiltedBall(layer, x, y, 2, 1.6, 0.4, 'telhado', { base: 0, range: 2 })
      put(layer, x - 0.8, y - 0.8, 'telhado', 3)
    })
  for (const [x, y] of [
    [11, 14],
    [20, 15],
    [15, 9],
  ] as const)
    setOff(c, (layer) => box(layer, x, y, 3, 3, 2, 'milho', { base: 2 }))
  for (const [x, y] of [
    [17, 14],
    [8, 18],
    [23, 13],
    [15, 20],
  ] as const) {
    put(c, x, y, 'folha', 1)
    put(c, x + 1, y, 'folha', -1)
    put(c, x + 1, y - 1, 'grama', 1)
  }
  return c
}

function granola(): Canvas {
  const c = canvas()
  vessel(c, {
    at: [15, 18],
    rx: 14,
    ry: 5.8,
    depth: 11,
    family: 'algodao',
    base: 0,
    band: { family: 'agua', from: 0.6, to: 0.74 },
    foot: 6,
    fill: (x, y) => put(c, x, y, 'madeira', -1),
  })
  spoon(c, [20, 14], [29, 4])
  heap(c, {
    at: [15, 18],
    rx: 12.4,
    up: 8,
    down: 4.4,
    paint: (x, y, tone) =>
      speck(x, y, 1, 4) ? ['palha', tone + 2] : ['madeira', tone + ((x * 3 + y) % 4 === 0 ? 1 : 0)],
  })
  // clusters, and the seeds puffed in the heat
  for (const [x, y, family] of [
    [8, 14, 'palha'],
    [14, 11, 'madeira'],
    [20, 14, 'palha'],
    [12, 17, 'laranja'],
    [18, 18, 'madeira'],
    [6, 18, 'madeira'],
    [24, 18, 'palha'],
  ] as const)
    ball(c, x, y, 2.4, 1.9, family, { base: 1, range: 2, shadow: 2, glint: ['algodao', 2] })
  for (const [x, y] of [
    [11, 13],
    [17, 15],
    [9, 19],
    [21, 17],
    [15, 20],
    [16, 13],
  ] as const)
    put(c, x, y, 'algodao', 3)
  return c
}

/** Rice pudding in a footed glass, white and thick, a stick of cinnamon in it. */
function arrozDoce(): Canvas {
  const c = canvas()
  ball(c, 16, 28.5, 7, 1.9, 'agua-brilho', { base: 0, range: 2 })
  box(c, 15, 23, 2, 5, 1, 'agua-brilho', { base: 0 })
  // through the glass the pudding is as white as on top, its grains a little shaded
  vessel(c, {
    at: [16, 12],
    rx: 12,
    ry: 4.8,
    depth: 13,
    family: 'agua-brilho',
    base: 1,
    band: { family: 'algodao', from: 0.14, to: 1, tone: 0 },
    fill: (x, y) => {
      const [family, tone] = rice(x, y, 0)
      put(c, x, y, family, tone)
    },
  })
  for (const [x, y] of [
    [8, 17],
    [13, 18],
    [18, 17],
    [22, 19],
    [10, 21],
    [16, 21],
    [20, 22],
    [14, 23],
  ] as const) {
    put(c, x, y, 'algodao', 3)
    put(c, x + 1, y, 'algodao', 3)
    put(c, x + 1, y + 1, 'algodao', -3)
  }
  for (let y = 9; y < 15; y++)
    for (let x = 7; x < 20; x++)
      if (Math.hypot((x - 13) / 6, (y - 11.5) / 2.6) < 1 && speck(x, y, 5, 2)) put(c, x, y, 'madeira', 1)
  setOff(c, (layer) => {
    tube(layer, [18, 13], [27, 3], 1.7, 1.7, 'madeira-escura', { base: 1, range: 2 })
    line([19, 13], [27, 4], (x, y) => put(layer, x, y, 'madeira-escura', -3))
  })
  return c
}

function mojicaDePeixe(): Canvas {
  const c = canvas()
  for (const x of [1, 2, 29, 30]) for (const y of [19, 20]) put(c, x, y, 'tijolo', y === 19 ? 1 : -2)
  vessel(c, {
    at: [16, 18],
    rx: 13,
    ry: 6.4,
    depth: 11,
    family: 'tijolo',
    base: 0,
    fill: (x, y, u, v) => put(c, x, y, 'laranja', still(u, v)),
  })
  // the fish's head leans on the rim: a blunt snout, a round eye, the gill and the fin of its back
  setOff(c, (layer) => {
    leaf(layer, [19, 7], [28, 3], 7, 'ardosia', { base: 1, veins: 3 })
    const { rows, at } = polygonRows([
      [5, 10],
      [6.6, 7],
      [11, 4],
      [17, 3.4],
      [23, 6],
      [27, 12],
      [28, 19],
      [11, 19],
      [7, 15.4],
    ])
    rows.forEach((row, j) =>
      [...row].forEach((ch, i) => {
        if (ch === '.') return
        const [x, y] = [at[0] + i, at[1] + j]
        const down = y - 3 - Math.abs(x - 14) * 0.35
        if (down > 9.4) put(layer, x, y, 'algodao', 1)
        else put(layer, x, y, 'agua-brilho', down < 2 ? 2 : down < 5 ? 1 : down < 8 ? 0 : -1)
      }),
    )
    line([5, 12], [10, 13], (x, y) => put(layer, x, y, 'ardosia', -3))
    ball(layer, 11.5, 8.5, 2.5, 2.5, 'algodao', { base: 3, range: 0 })
    ball(layer, 11.5, 8.5, 1.5, 1.5, 'contorno', { base: 0, range: 0 })
    put(layer, 11, 7, 'algodao', 3)
    for (const [x, y] of [
      [17, 5],
      [18, 6],
      [19, 7],
      [19, 8],
      [19, 9],
      [19, 10],
      [19, 11],
      [18, 12],
      [17, 13],
      [16, 14],
    ] as const)
      put(layer, x, y, 'ardosia', -1)
    // scales behind the gill
    for (const [x, y] of [
      [22, 8],
      [24, 10],
      [22, 11],
      [25, 13],
      [22, 14],
    ] as const) {
      put(layer, x, y, 'ardosia', 1)
      put(layer, x + 1, y + 1, 'ardosia', 1)
    }
  })
  for (const [x, y] of [
    [4, 17],
    [24, 18],
    [9, 20],
  ] as const)
    setOff(c, (layer) => box(layer, x, y, 4, 3, 2, 'algodao', { base: 1 }), ['laranja', -3])
  strew(c, TOMATO, [[18, 20]])
  for (const [x, y] of [
    [8, 18],
    [22, 22],
    [27, 17],
  ] as const) {
    put(c, x, y, 'folha', 1)
    put(c, x + 1, y, 'folha', -1)
  }
  return c
}

/** The farm's big pot, corn, pumpkin and yam showing over its rim. */
function cozidoDaFazenda(): Canvas {
  const c = canvas()
  for (const x of [3.4, 28.6]) {
    ball(c, x, 19, 2.4, 2.6, 'ferro', { base: 0, range: 2 })
    ball(c, x, 19, 1, 1.2, 'ferro', { base: -4, range: 0 })
  }
  vessel(c, {
    at: [16, 16],
    rx: 13,
    ry: 5.2,
    depth: 14,
    family: 'ferro',
    base: 0,
    fill: (x, y, u, v) => {
      put(c, x, y, 'laranja', -1 + still(u, v))
      if (speck(x, y, 3, 7)) put(c, x, y, 'grama', 1)
    },
  })
  // each stands out of the broth, cut off where it goes under
  const under = (y: number): boolean => y > 17
  setOff(c, (layer) =>
    tiltedBall(layer, 22, 12, 6.5, 6, 0.4, 'laranja', { base: 1, range: 2, cut: (_, y) => under(y) }),
  )
  setOff(c, (layer) => tiltedBall(layer, 23.6, 8.4, 6, 2.4, 0.4, 'pinho', { base: 1, range: 1 }))
  setOff(c, (layer) =>
    tube(
      layer,
      [9, 18],
      [12, 5],
      3.6,
      2.6,
      'milho',
      { base: 1, range: 2, round: true, cut: (_, y) => under(y) },
      (x, y) => {
        if (y % 2 === 0) nudge(layer, x, y, -1)
        if ((x + (y >> 1)) % 3 === 0) nudge(layer, x, y, -1)
      },
    ),
  )
  setOff(c, (layer) => {
    ball(layer, 16, 15.5, 4.4, 4, 'terra', { base: 0, range: 2, cut: (_, y) => y > 18 })
    ball(layer, 16, 16, 3.6, 2.8, 'algodao', { base: 2, range: 1, cut: (_, y) => y > 18 })
  })
  return c
}

/** A cube of boiled potato and a smaller one of carrot, seen from a corner, the dressing on top of them. */
const POTATO: Stamp = {
  rows: ['..www..', '.wwwwww', 'yywwwdd', 'yyyyddd', 'yyyyddd', '.yyydd.'],
  legend: { w: ['milho', 1], y: ['milho', 0], d: ['milho', -1] },
}
const CARROT_CUBE: Stamp = {
  rows: ['.ll.', 'llll', 'oodd', 'oodd'],
  legend: { l: ['laranja', 1], o: ['laranja', 0], d: ['laranja', -2] },
}

function saladaDeMaionese(): Canvas {
  const c = canvas()
  vessel(c, {
    at: [16, 17],
    rx: 14,
    ry: 5,
    depth: 11,
    family: 'algodao',
    base: 0,
    band: { family: 'agua', from: 0.3, to: 0.46, tone: 1 },
    foot: 6,
    fill: (x, y) => put(c, x, y, 'milho', 1),
  })
  // the cream that holds it together, lit as one lump
  heap(c, {
    at: [16, 17],
    rx: 11.6,
    up: 11,
    down: 3.4,
    range: 1,
    paint: (_x, _y, tone) => ['milho', tone > 0 ? 3 : tone < 0 ? 1 : 2],
  })
  const soft = ['palha', -1] as const
  for (const [x, y] of [
    [13, 7],
    [6, 12],
    [20, 12],
  ] as const)
    setOff(c, (layer) => stamp(layer, POTATO, x, y), soft)
  for (const [x, y] of [
    [9, 8],
    [21, 8],
    [15, 14],
  ] as const)
    setOff(c, (layer) => stamp(layer, CARROT_CUBE, x, y), soft)
  for (const [x, y] of [
    [14, 12],
    [20, 17],
    [12, 18],
    [17, 5],
    [25, 11],
  ] as const) {
    put(c, x, y, 'couve', 2)
    put(c, x + 1, y, 'grama', 0)
  }
  return c
}

export const ICONS: readonly Icon[] = [
  ['refogado-da-horta', 'Refogado da horta', refogadoDaHorta],
  ['mingau-de-painco', 'Mingau de painço', mingauDePainco],
  ['doce-de-melancia', 'Doce de melancia', doceDeMelancia],
  ['caruru', 'Caruru', caruru],
  ['maxixada', 'Maxixada', maxixada],
  ['caldo-verde', 'Caldo verde', caldoVerde],
  ['sopa-de-ervilha', 'Sopa de ervilha', sopaDeErvilha],
  ['sopa-de-inhame', 'Sopa de inhame', sopaDeInhame],
  ['missoshiru', 'Missoshiru', missoshiru],
  ['caldo-de-mandioca', 'Caldo de mandioca', () => caldoDeMandioca()],
  ['caldo-de-mandioca-na-mao', 'Caldo de mandioca na mão', () => caldoDeMandioca(true)],
  ['creme-de-abobora', 'Creme de abóbora', cremeDeAbobora],
  ['sopa-de-cevadinha', 'Sopa de cevadinha', sopaDeCevadinha],
  ['grao-de-bico-refogado', 'Grão-de-bico refogado', graoDeBico],
  ['tabule-de-sorgo', 'Tabule de sorgo', tabuleDeSorgo],
  ['quinoa-com-legumes', 'Quinoa com legumes', quinoaComLegumes],
  ['baiao-de-dois', 'Baião de dois', baiaoDeDois],
  ['granola-da-roca', 'Granola da roça', granola],
  ['arroz-doce', 'Arroz-doce', arrozDoce],
  ['salada-de-maionese', 'Salada de maionese', saladaDeMaionese],
  ['mojica-de-peixe', 'Mojica de peixe', mojicaDePeixe],
  ['cozido-da-fazenda', 'Cozido da fazenda', cozidoDaFazenda],
]
