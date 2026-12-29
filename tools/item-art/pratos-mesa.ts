/** Dishes of the stove served on a plate, on a board or in the hand (Lucas 2026-12-29). */
import { type Stamp, setOff, stamp } from './fases-kit'
import type { Icon } from './icons-build'
import { type Pt, ball, box, canvas, leaf, line, nudge, put, speck, tiltedBall, tube } from './icon-kit'
import { fishTail, heap, plate, rice, vessel } from './louca'
import type { Canvas } from './painter'

/** A slice of radish: pink round, white inside. */
const RADISH: Stamp = {
  rows: ['.ppp.', 'pwwwp', 'pwwsp', 'dwssd', '.ddd.'],
  legend: { p: ['rabanete', 1], d: ['rabanete', -1], w: ['algodao', 3], s: ['algodao', 1] },
}

/** Boiled rice that fell as it liked: grains two or three px long every way, some of them past the heap's edge. */
function looseRice(c: Canvas, at: Pt, rx: number, up: number, down: number): void {
  heap(c, { at, rx, up, down, range: 1, paint: (_, __, tone) => ['algodao', tone - 1] })
  for (let y = Math.floor(at[1] - up - 1); y <= at[1] + down; y++)
    for (let x = Math.floor(at[0] - rx - 1); x <= at[0] + rx; x++) {
      const d = Math.hypot((x + 0.5 - at[0]) / rx, (y + 0.5 - at[1]) / (y < at[1] ? up : down))
      if (d > 1.06 || !speck(x, y, 13, 4)) continue
      const slope = speck(x, y, 5, 3) ? 1 : speck(x, y, 7, 2) ? -1 : 0
      const lit = x - at[0] + (y - at[1]) > rx * 0.7 ? 1 : 3
      put(c, x, y, 'algodao', lit)
      put(c, x + 1, y + (slope > 0 ? 1 : 0), 'algodao', lit)
      if (slope < 0) put(c, x + 2, y - 1, 'algodao', lit)
    }
}

/** The everyday plate: white rice, brown beans with their broth and kale cut fine, each on its side. */
function arrozFeijaoECouve(): Canvas {
  const c = canvas()
  plate(c, 16, 20, 15, 9)
  // the kale at the back
  heap(c, { at: [22, 15], rx: 8, up: 6, down: 5, paint: (x, y, tone) => ['pinho', tone + 1] })
  for (const [a, b] of [
    [
      [16, 13],
      [21, 10],
    ],
    [
      [17, 16],
      [23, 12],
    ],
    [
      [22, 10],
      [27, 14],
    ],
    [
      [21, 16],
      [27, 16],
    ],
    [
      [24, 12],
      [28, 16],
    ],
  ] as const)
    line(a, b, (x, y) => {
      put(c, x, y, 'folha', 2)
      put(c, x, y + 1, 'pinho', -1)
    })
  setOff(c, (layer) => looseRice(layer, [10, 15], 7.4, 7, 5.6))
  setOff(c, (layer) => {
    heap(layer, { at: [19, 21.5], rx: 9, up: 4, down: 4.6, paint: () => ['madeira-escura', -2] })
    for (const [x, y] of [
      [14, 20],
      [18, 19],
      [22.5, 19.5],
      [12.5, 22.5],
      [16.5, 22.5],
      [20.5, 22.5],
      [25, 22],
      [18.5, 25],
      [23, 24.6],
    ] as const) {
      tiltedBall(layer, x, y, 1.9, 1.5, 0.3, 'telhado', { base: 1, range: 2, shadow: 1 })
      put(layer, x - 0.8, y - 0.8, 'telhado', 3)
    }
  })
  return c
}

/** Slices of jiló in a gold crust, a raw one beside them. */
function jiloFrito(): Canvas {
  const c = canvas()
  plate(c, 16, 23, 15, 6.5)
  for (const [x, y] of [
    [9.5, 12],
    [20, 10.5],
    [6.5, 19],
    [16, 17],
    [12, 23.6],
  ] as const)
    setOff(c, (layer) => {
      // a thick crumbed edge, the green flesh and its ring of seeds
      ball(layer, x, y + 1.4, 5.6, 4.4, 'madeira', { base: 0, range: 1 })
      ball(layer, x, y, 5.6, 4.4, 'milho', { base: 0, range: 1, dome: 0.4 })
      for (let py = Math.floor(y - 5); py < y + 6; py++)
        for (let px = Math.floor(x - 6); px < x + 6; px++)
          if (layer.px[py]?.[px] && speck(px, py, 4, 3)) put(layer, px, py, 'laranja', speck(px, py, 7, 2) ? 1 : -1)
      ball(layer, x, y, 3.9, 2.9, 'grama', { base: 2, range: 0 })
      for (const [dx, dy] of [
        [-2.4, 0],
        [1.6, 0],
        [-1, -1.8],
        [0.8, -1.8],
        [-1, 1.4],
        [0.8, 1.4],
      ] as const)
        put(layer, x + dx, y + dy, 'madeira', 0)
    })
  setOff(c, (layer) => {
    tiltedBall(layer, 24.5, 20.5, 4.6, 6.4, 0.25, 'folha-clara', { base: 1, range: 2, glint: ['algodao', 2] })
    for (const [dx, dy] of [
      [-3, 1],
      [0, 1.6],
      [2.6, 1.4],
    ] as const)
      leaf(layer, [26, 14.6], [26 + dx, 16 + dy], 2.4, 'folha', { base: 0 })
    line([26, 14], [27, 11], (x, y) => put(layer, x, y, 'folha', 1))
  })
  return c
}

/** A whole grilled fish, tail and all, before lettuce and radish. */
function peixeComSalada(): Canvas {
  const c = canvas()
  plate(c, 16, 21.5, 15, 8)
  // lettuce, curly, at the back
  for (const [a, b, w] of [
    [[14, 16], [19, 4], 9],
    [[16, 18], [28, 7], 9],
    [[12, 16], [9, 6], 8],
  ] as const)
    setOff(c, (layer) => leaf(layer, a, b, w, 'folha-clara', { base: 2, rib: 'algodao', veins: 3 }), ['folha', -2])
  strewRadish(c, [
    [20, 12],
    [14, 12],
    [8, 13],
  ])
  setOff(c, (layer) => {
    stamp(layer, fishTail('madeira'), 23, 13)
    leaf(layer, [10, 17], [18, 13], 5, 'madeira', { base: 1, veins: 2 })
    tiltedBall(layer, 13.4, 20.4, 11.8, 5.2, -0.04, 'palha', { base: 1, range: 2 })
    // the back browned by the grill, in patches
    for (let y = 14; y < 26; y++)
      for (let x = 7; x < 26; x++)
        if (layer.px[y]?.[x]?.[0] === 'palha' && (y < 18 || (y < 22 && speck(x >> 1, y >> 1, 3, 3))))
          put(layer, x, y, 'laranja', y < 17 ? 1 : 0)
    line([8, 17], [8, 24], (x, y) => put(layer, x, y, 'madeira', -1))
    put(layer, 4, 19, 'algodao', 3)
    put(layer, 5, 19, 'contorno', 0)
    line([2, 22], [5, 22], (x, y) => put(layer, x, y, 'madeira-escura', -1))
  })
  setOff(c, (layer) => {
    // a wedge of lime
    ball(layer, 23, 26, 4, 2.8, 'folha', { base: 1, range: 2, cut: (_, y) => y < 25 })
    ball(layer, 23, 25, 4, 1.6, 'grama', { base: 3, range: 0 })
  })
  return c
}

function strewRadish(c: Canvas, places: readonly Pt[]): void {
  for (const [x, y] of places) setOff(c, (layer) => stamp(layer, RADISH, x, y))
}

/** A mould of golden angu under a heap of dark leaves, one flower on top. */
function anguComOraProNobis(): Canvas {
  const c = canvas()
  plate(c, 16, 24, 15, 5.5)
  setOff(c, (layer) => {
    for (let y = 12; y <= 27; y++)
      for (let x = 3; x <= 29; x++) {
        const half = 10 + ((y - 12) / 15) * 3
        const u = (x + 0.5 - 16) / half
        const foot = (y + 0.5 - 23) / 4
        if (Math.abs(u) > 1 || (y > 23 && u * u + foot * foot > 1)) continue
        put(layer, x, y, 'milho', (u < -0.62 ? 1 : u < 0.3 ? 0 : u < 0.74 ? -1 : -2) + (speck(x, y, 4, 7) ? 1 : 0))
      }
    ball(layer, 16, 12.5, 10, 3.6, 'milho', { base: 1, range: 1, dome: 0.3 })
  })
  // the leaves run down one side
  for (const [a, b, w, base] of [
    [[16, 14], [5, 13], 6, 0],
    [[17, 14], [28, 13], 6, 0],
    [[13, 13], [9, 20], 6, 1],
    [[20, 13], [23, 21], 6, 0],
    [[16, 13], [16, 21], 6, 1],
    [[16, 13], [10, 7], 6, 2],
    [[17, 13], [23, 7], 6, 1],
  ] as const)
    setOff(c, (layer) => leaf(layer, a, b, w, 'pinho', { base: base + 1, rib: 'folha-clara' }))
  setOff(c, (layer) => {
    for (const [dx, dy] of [
      [-2, 0],
      [2, 0],
      [0, -2],
      [0, 2],
      [-1.4, -1.4],
      [1.4, 1.4],
      [1.4, -1.4],
      [-1.4, 1.4],
    ] as const)
      ball(layer, 16.5 + dx, 10.5 + dy, 1.5, 1.5, 'algodao', { base: 2, range: 1 })
    ball(layer, 16.5, 10.5, 1.2, 1.2, 'laranja', { base: 1, range: 1 })
  })
  return c
}

/** Noodles with broccoli and snow peas in a black bowl, two chopsticks in it. */
function yakisoba(): Canvas {
  const c = canvas()
  for (const [a, b] of [
    [
      [16, 14],
      [24, 1],
    ],
    [
      [20, 15],
      [30, 5],
    ],
  ] as const)
    tube(c, a, b, 1, 1, 'fruta', { base: 0, range: 2 })
  vessel(c, {
    at: [15, 18],
    rx: 14,
    ry: 5.8,
    depth: 11,
    family: 'rocha',
    base: -1,
    foot: 6,
    band: { family: 'fruta', from: 0.5, to: 0.64 },
    fill: (x, y) => put(c, x, y, 'madeira', -2),
  })
  setOff(c, (layer) =>
    heap(layer, {
      at: [15, 18],
      rx: 12.4,
      up: 7.5,
      down: 4.6,
      range: 1,
      // strands lying in long waves
      paint: (x, y, tone) => {
        const strand = (((y * 2 + Math.round(Math.sin((x + (y >> 2) * 3) * 0.55) * 1.8)) % 4) + 4) % 4
        return ['laranja', tone + (strand === 0 ? 3 : strand === 1 ? 1 : strand === 2 ? 0 : -2)]
      },
    }),
  )
  for (const [x, y] of [
    [7, 12],
    [18, 16],
  ] as const)
    setOff(c, (layer) => {
      tube(layer, [x + 1.5, y + 2], [x + 1, y + 5], 1.4, 1.6, 'folha-clara', { base: 1 })
      for (const [dx, dy, r] of [
        [-1.5, 0.5, 2.2],
        [4, 0.5, 2.2],
        [1.2, -1.2, 2.6],
        [1.4, 1.2, 2.2],
      ] as const)
        ball(layer, x + dx, y + dy, r, r * 0.9, 'folha', { base: 1, range: 2, shadow: 2 })
    })
  for (const [a, b] of [
    [
      [12, 14],
      [18, 11],
    ],
    [
      [7, 20],
      [13, 19],
    ],
  ] as const)
    setOff(c, (layer) => {
      leaf(layer, a, b, 4, 'grama', { base: 2 })
      line([a[0] + 1, a[1]], [b[0] - 1, b[1]], (x, y) => put(layer, x, y, 'grama', 0))
    })
  return c
}

/** Spaghetti under tomato sauce, basil on top. */
function macarronada(): Canvas {
  const c = canvas()
  plate(c, 16, 22, 15, 7.5)
  setOff(c, (layer) =>
    heap(layer, {
      at: [16, 20],
      rx: 12.5,
      up: 11,
      down: 6,
      range: 1,
      // each turn of the strands goes round the heap
      paint: (x, y, tone) => {
        const turn = Math.hypot((x - 16) / 1.7, y - 13 - Math.sin(x * 0.5) * 0.6)
        const strand = Math.floor(turn * 1.35) % 3
        return ['milho', tone + (strand === 0 ? 2 : strand === 1 ? 1 : -2)]
      },
    }),
  )
  setOff(c, (layer) => {
    for (const [x, y, rx, ry] of [
      [16, 12, 8, 4],
      [10, 15, 3, 3.6],
      [21.5, 15.5, 3.4, 4],
      [16, 16, 4, 3.4],
    ] as const)
      ball(layer, x, y, rx, ry, 'fruta', { base: 1, range: 1, dome: 0.6 })
    for (const [x, y] of [
      [11, 11],
      [18, 10],
      [21, 15],
      [15, 15],
      [9, 15],
    ] as const) {
      put(layer, x, y, 'fruta', 3)
      put(layer, x + 1, y, 'fruta', 3)
    }
    for (const [x, y] of [
      [13, 13],
      [19, 13],
      [16, 17],
      [22, 18],
    ] as const)
      put(layer, x, y, 'fruta', -2)
  })
  setOff(c, (layer) => {
    leaf(layer, [16, 11], [9, 6], 6.4, 'folha-clara', { base: 1, rib: 'grama' })
    leaf(layer, [16, 11], [22, 4], 6.4, 'folha-clara', { base: 2, rib: 'grama' })
  })
  return c
}

/** Pale green pancakes rolled flat, tomato sauce poured across them. */
function panquecaDeEspinafre(): Canvas {
  const c = canvas()
  plate(c, 16, 21, 15, 8)
  for (const [k, y] of [9.6, 16, 22.4].entries())
    setOff(c, (layer) => {
      const [a, b] = [
        [5 + (k === 1 ? 0 : 1), y + 1.4],
        [27 - (k === 1 ? 0 : 1), y - 0.8],
      ] as const
      tube(layer, a, b, 3.5, 3.5, 'folha-clara', { base: 2, range: 1, round: true }, (x, yy) => {
        if (speck(x, yy, 5, 9)) put(layer, x, yy, 'folha', 1)
      })
      // the open end: the pancake's turns round the dark filling
      ball(layer, a[0] - 1, a[1], 2.6, 3.4, 'folha', { base: 1, range: 0 })
      ball(layer, a[0] - 1, a[1], 1.8, 2.5, 'grama', { base: 3, range: 0 })
      ball(layer, a[0] - 1, a[1], 1, 1.6, 'pinho', { base: 0, range: 0 })
    })
  // a spoon of sauce on each roll, its lower edge uneven
  for (const [k, y] of [8, 14.4, 20.8].entries())
    setOff(
      c,
      (layer) => {
        const x = [17.6, 15.6, 18][k]!
        ball(layer, x, y, 7.4, 2.4, 'fruta', { base: 1, range: 1 })
        for (const [dx, h] of [
          [-5, 2],
          [-4, 3],
          [-1, 2],
          [0, 3],
          [3, 1],
          [4, 3],
          [5, 2],
        ] as const)
          for (let n = 0; n < h; n++) put(layer, x + dx, y + 1 + n, 'fruta', n === h - 1 ? -1 : 0)
      },
      ['fruta', -3],
    )
  for (const [x, y] of [
    [13, 7],
    [17, 8],
    [21, 7],
    [11, 14],
    [16, 13],
    [19, 14],
    [14, 20],
    [18, 21],
    [22, 20],
  ] as const) {
    put(c, x, y, 'algodao', 3)
    put(c, x + 1, y, 'algodao', 1)
  }
  return c
}

/** White fish under cubes of mango and coriander. */
function peixeComManga(): Canvas {
  const c = canvas()
  plate(c, 16, 21, 15, 8.5)
  setOff(c, (layer) => {
    // a whole fish seen from the side, silver, its tail to the right
    tiltedBall(layer, 13, 19, 11, 5.6, 0, 'agua-brilho', { base: 0, range: 2 })
    for (const [a, b] of [
      [
        [23, 18],
        [30, 12],
      ],
      [
        [23, 20],
        [30, 25],
      ],
    ] as const)
      leaf(layer, a, b, 5, 'agua-brilho', { base: 0, fullness: 1.4 })
    line([7, 15], [8, 23], (x, y) => put(layer, x, y, 'ardosia', 0))
    put(layer, 5, 18, 'contorno', 0)
    put(layer, 4, 17, 'algodao', 3)
    line([2, 21], [5, 21], (x, y) => put(layer, x, y, 'ardosia', -1))
    for (let y = 16; y < 25; y += 2)
      for (let x = 11 + (y % 4 ? 1 : 0); x < 23; x += 3) if (layer.px[y]?.[x]) put(layer, x, y, 'ardosia', 1)
  })
  for (const [x, y] of [
    [10, 13],
    [16, 12],
    [13, 17],
    [19, 16],
    [13, 9],
  ] as const)
    setOff(c, (layer) => box(layer, x, y, 4, 3, 2, 'milho', { base: 1, side: 'laranja' }))
  setOff(c, (layer) => {
    leaf(layer, [18, 12], [23, 6], 4.6, 'folha', { base: 1, rib: 'grama' })
    leaf(layer, [18, 12], [17, 5], 4, 'folha', { base: 2, rib: 'grama' })
  })
  return c
}

/** A paper bag in red and white stripes, popcorn spilling over it. */
function pipoca(): Canvas {
  const c = canvas()
  const [top, foot] = [14, 29]
  for (let y = top; y <= foot; y++) {
    const half = 10.5 - ((y - top) / (foot - top)) * 3
    for (let x = 0; x < 32; x++) {
      const u = (x + 0.5 - 16) / half
      if (Math.abs(u) > 1) continue
      const red = Math.floor((u + 1) * 3.5) % 2 === 0
      const lit = u < -0.6 ? 1 : u < 0.35 ? 0 : -1
      put(c, x, y, red ? 'fruta' : 'algodao', lit + (red ? 0 : 1))
    }
  }
  for (const [x, y] of [
    [11, 7],
    [17, 5],
    [22, 8],
    [7, 12],
    [13, 11],
    [19, 11],
    [25, 13],
    [9, 15.5],
    [16, 15.5],
    [22, 15.5],
  ] as const)
    setOff(
      c,
      (layer) => {
        // each kernel burst in three lobes round its hull
        for (const [dx, dy, r] of [
          [-1.6, 0.6, 2.2],
          [1.6, 0.4, 2.2],
          [0, -1.4, 2.2],
        ] as const)
          ball(layer, x + dx, y + dy, r, r, 'algodao', { base: 2, range: 2, shadow: 1 })
        put(layer, x, y + 0.4, 'milho', 1)
        put(layer, x + 1, y + 0.4, 'milho', 0)
      },
      ['madeira', 0],
    )
  return c
}

/** A whole bean fritter slit along the top, yellow vatapá, onion and pepper coming out of it, in a twist of paper. */
function acaraje(): Canvas {
  const c = canvas()
  for (let y = 17; y < 31; y++)
    for (let x = 2; x < 30; x++) {
      const half = 13 - Math.max(0, y - 22) * 1.1
      const u = (x + 0.5 - 16) / half
      if (Math.abs(u) <= 1) put(c, x, y, 'algodao', (u < -0.4 ? 2 : u < 0.3 ? 1 : 0) - ((x + y) % 7 === 0 ? 1 : 0))
    }
  setOff(c, (layer) => {
    ball(layer, 16, 17.4, 13.4, 9.6, 'laranja', { base: -1, range: 2 })
    for (let y = 7; y < 28; y++)
      for (let x = 2; x < 30; x++) if (layer.px[y]?.[x] && speck(x, y, 2, 6)) nudge(layer, x, y, -1)
    // the lips of the slit
    tiltedBall(layer, 16, 12.4, 10.6, 4, -0.1, 'palha', { base: 1, range: 0 })
    tiltedBall(layer, 16, 12.4, 9.2, 3, -0.1, 'madeira-escura', { base: -1, range: 0 })
  })
  // vatapá: one smooth mass standing out of the slit and lapping over its edge
  setOff(c, (layer) => {
    for (const [x, y, rx, ry] of [
      [9.6, 12.4, 3.6, 3.4],
      [22, 11.4, 4.2, 3.6],
      [15.8, 11, 6, 4.8],
      [12, 15, 3, 2.6],
      [19.6, 14, 2.6, 2],
    ] as const)
      ball(layer, x, y, rx, ry, 'milho', { base: 1, range: 2, shadow: 1 })
  })
  // a ring of raw onion and a whole pepper laid on it
  setOff(c, (layer) => {
    ball(layer, 10, 8.4, 4, 3, 'uva', { base: 2, range: 1 })
    ball(layer, 10, 8.4, 2.8, 1.9, 'algodao', { base: 2, range: 0 })
  })
  setOff(c, (layer) => {
    tube(layer, [22, 7.4], [12, 11], 2.2, 0.8, 'fruta', { base: 1, range: 2, round: true })
    line([24, 6], [26, 4], (x, y) => {
      put(layer, x, y, 'folha', 2)
      put(layer, x, y + 1, 'folha', 0)
    })
  })
  for (const [x, y] of [
    [17, 13],
    [21, 11],
    [11, 14],
    [7, 12],
  ] as const) {
    put(c, x, y, 'folha', 1)
    put(c, x + 1, y, 'folha', -1)
  }
  return c
}

/** Rice and brown lentils turned out of a bowl, a tangle of fried onion on top. */
function arrozComLentilha(): Canvas {
  const c = canvas()
  plate(c, 16, 23, 15, 6.5)
  setOff(c, (layer) => {
    heap(layer, { at: [16, 21], rx: 12.4, up: 12, down: 5.5, paint: (x, y, tone) => rice(x, y, tone) })
    for (const [x, y] of [
      [9, 16],
      [14, 17.6],
      [20, 16.4],
      [24.4, 18.4],
      [7, 20.6],
      [12, 21.6],
      [17.4, 20.8],
      [22, 22],
      [26, 22],
      [9, 24],
      [15, 24.8],
      [20, 25],
    ] as const) {
      ball(layer, x, y, 2, 1.5, 'madeira-escura', { base: 0, range: 2, shadow: 1 })
      put(layer, x - 0.8, y - 0.7, 'madeira-escura', 3)
    }
  })
  setOff(c, (layer) => {
    heap(layer, { at: [16, 12], rx: 8.6, up: 6, down: 3, range: 1, paint: (_, __, tone) => ['madeira', tone - 1] })
    // strands lying over each other every way
    for (const [a, b, lift] of [
      [[7, 13], [15, 8], 1],
      [[9, 10], [20, 13], 0],
      [[12, 7], [24, 10], 1],
      [[10, 14], [22, 9], 1],
      [[15, 5], [10, 11], 0],
      [[17, 6], [24, 13], 0],
      [[13, 13], [21, 14], 1],
    ] as const)
      line(a, b, (x, y) => {
        put(layer, x, y, 'laranja', lift + 1)
        put(layer, x, y + 1, 'laranja', lift - 2)
      })
  })
  return c
}

/** A jar of dark jelly under a cloth, three jabuticabas beside it. */
function geleiaDeJabuticaba(): Canvas {
  const c = canvas()
  const [left, right] = [4, 21]
  for (let y = 9; y <= 28; y++)
    for (let x = left; x <= right; x++) {
      const u = ((x - left) / (right - left)) * 2 - 1
      if ((y === 28 || y === 9) && Math.abs(u) > 0.86) continue
      const glass = y < 12 || y > 27
      if (glass) put(c, x, y, 'agua-brilho', u < -0.4 ? 2 : u < 0.4 ? 1 : 0)
      else put(c, x, y, 'uva', (u < -0.5 ? 1 : u < 0.45 ? 0 : -2) + (y < 13 ? 1 : 0))
    }
  line([left + 2, 13], [left + 2, 24], (x, y) => put(c, x, y, 'uva', y === 21 ? 0 : 3))
  // its label
  for (let y = 17; y < 24; y++)
    for (let x = 9; x < 18; x++) put(c, x, y, 'palha', y === 17 || x === 9 ? 3 : y === 23 || x === 17 ? 1 : 2)
  ball(c, 13.4, 20.4, 2.4, 2.4, 'uva', { base: -1, range: 2, glint: ['algodao', 1] })
  // the cloth and its string
  setOff(c, (layer) => {
    for (let y = 3; y < 10; y++)
      for (let x = left - 2; x <= right + 2; x++) {
        const edge = y < 4 ? 3 : y < 7 ? 1 : y === 9 ? ((x >> 1) % 2 ? 9 : 0) : 0
        if (x < left - 2 + edge || x > right + 2 - edge) continue
        const check = ((x >> 1) + (y >> 1)) % 2
        put(layer, x, y, check ? 'uva' : 'algodao', (check ? 2 : 2) + (y > 7 ? -1 : 0) + (x > 17 ? -1 : 0))
      }
    for (let x = left - 1; x <= right + 1; x++) put(layer, x, 7, 'palha', x < 12 ? 1 : -1)
  })
  for (const [x, y] of [
    [26.5, 20],
    [21.5, 25.5],
    [27, 26.5],
  ] as const)
    setOff(c, (layer) => ball(layer, x, y, 3.6, 3.6, 'uva', { base: -2, range: 2, glint: ['algodao', 2] }), ['uva', -4])
  return c
}

export const ICONS: readonly Icon[] = [
  ['arroz-feijao-e-couve', 'Arroz, feijão e couve', arrozFeijaoECouve],
  ['jilo-frito', 'Jiló frito', jiloFrito],
  ['peixe-com-salada', 'Peixe com salada', peixeComSalada],
  ['geleia-de-jabuticaba', 'Geleia de jabuticaba', geleiaDeJabuticaba],
  ['angu-com-ora-pro-nobis', 'Angu com ora-pro-nóbis', anguComOraProNobis],
  ['yakisoba', 'Yakisoba', yakisoba],
  ['macarronada', 'Macarronada', macarronada],
  ['panqueca-de-espinafre', 'Panqueca de espinafre', panquecaDeEspinafre],
  ['peixe-com-manga', 'Peixe com manga', peixeComManga],
  ['pipoca', 'Pipoca', pipoca],
  ['acaraje', 'Acarajé', acaraje],
  ['arroz-com-lentilha', 'Arroz com lentilha', arrozComLentilha],
]
