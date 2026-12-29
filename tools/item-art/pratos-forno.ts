/** What comes out of the wood oven (Lucas 2026-12-29): breads, cakes and biscuits, stuffed vegetables and roasts. */
import { type Stamp, setOff, stamp } from './fases-kit'
import type { Icon } from './icons-build'
import {
  CELL,
  type Pt,
  ball,
  box,
  canvas,
  leaf,
  line,
  nudge,
  polygonRows,
  put,
  speck,
  tiltedBall,
  toneOf,
  tube,
} from './icon-kit'
import { fishTail, heap, moved, plate, rice, sweetJar, tin, vessel } from './louca'
import type { Canvas } from './painter'

const SEEDS: Stamp = { rows: ['ab', '.c'], legend: { a: ['algodao', 2], b: ['palha', 2], c: ['madeira-escura', -3] } }

/** Takes away what is painted at (x, y). */
const clear = (c: Canvas, x: number, y: number): void => {
  if (c.contains(x, y)) c.px[y]![x] = undefined
}

interface Cake {
  at: Pt
  rx: number
  ry: number
  h: number
  /** the px of a side at `v` (0 top to 1 foot) and of the top, for the light's tone there */
  side: (x: number, y: number, tone: number, v: number) => readonly [string, number]
  top: (x: number, y: number, u: number, v: number) => readonly [string, number] | undefined
}

/** A round cake or pie: its wall under its top, seen from a little above. */
function cake(c: Canvas, { at: [cx, top], rx, ry, h, side, top: onTop }: Cake): void {
  for (let y = Math.floor(top - ry); y <= Math.ceil(top + h + ry); y++)
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const u = (x + 0.5 - cx) / rx
      const v = (y + 0.5 - top) / ry
      const foot = (y + 0.5 - top - h) / ry
      if (u * u + v * v <= 1) {
        const p = onTop(x, y, u, v)
        if (p) put(c, x, y, p[0], p[1])
      } else if (y + 0.5 >= top && Math.abs(u) <= 1 && (y + 0.5 <= top + h || u * u + foot * foot <= 1)) {
        const drop = (y + 0.5 - top - ry * Math.sqrt(1 - u * u)) / h
        const p = side(x, y, toneOf([u, 0, 0.8], x, y, { range: 2 }), drop)
        put(c, x, y, p[0], p[1])
      }
    }
}

/** Beetroot, carrot and courgette browned in an iron tin. */
function legumesAssados(): Canvas {
  const c = canvas()
  tin(c, 1, 22, 20, 6, 9, 'ferro', (x, y) => put(c, x, y, 'ferro', -3))
  const courgette = (x: number, y: number): void =>
    setOff(c, (layer) => {
      ball(layer, x, y + 1.2, 4.8, 3.6, 'pinho', { base: 1, range: 2 })
      ball(layer, x, y, 4.6, 3.3, 'grama', { base: 3, range: 0 })
      for (const [dx, dy] of [
        [-2, -1],
        [1, -1],
        [-1, 1],
        [2, 0],
      ] as const)
        put(layer, x + dx, y + dy, 'laranja', 1)
    })
  const beet = (x: number, y: number): void =>
    setOff(c, (layer) => {
      ball(layer, x, y, 4.6, 4.2, 'rabanete', { base: -1, range: 2, glint: ['algodao', 1] })
      line([x + 2, y + 3], [x + 3, y + 5], (px, py) => put(layer, px, py, 'rabanete', -2))
    })
  // a carrot whole from its green top to its point
  const carrot = (a: Pt, b: Pt): void =>
    setOff(c, (layer) => {
      leaf(layer, a, [a[0] - 3, a[1] - 4], 3, 'folha', { base: 2 })
      leaf(layer, a, [a[0] + 1, a[1] - 5], 3, 'folha', { base: 1 })
      tube(layer, a, b, 3, 0.7, 'laranja', { base: 0, range: 2, round: true })
      for (const t of [0.2, 0.45, 0.65])
        put(layer, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 1, 'madeira', -1)
    })
  beet(12.4, 9.6)
  courgette(21, 9)
  beet(26, 13.4)
  courgette(7, 15)
  carrot([14, 13], [25, 19])
  courgette(17.4, 20)
  carrot([6, 18], [14, 24])
  return c
}

/** A tin loaf, two slices cut off its end. */
function paoCaseiro(): Canvas {
  const c = canvas()
  const loaf = (layer: Canvas, x0: number, x1: number, y: number): void => {
    // the crust, domed, running back to the right
    for (let k = x0; k <= x1; k++) {
      const py = y - (k - x0) * 0.42
      for (let j = -9; j <= 6; j++) {
        const u = j / 9
        const over = j < 0 ? Math.sqrt(1 - u * u) : 1
        if (over <= 0) continue
        put(layer, k, py + j, 'laranja', j < -6 ? 2 : j < -2 ? 1 : j < 3 ? -1 : -2)
      }
    }
  }
  const slice = (layer: Canvas, x: number, y: number): void => {
    for (let j = -10; j <= 7; j++)
      for (let i = -6; i <= 6; i++) {
        const round = j < -3 ? ((j + 3) / 7) ** 2 : 0
        const half = j < -3 ? 6.4 * Math.sqrt(Math.max(0, 1 - round)) : j > -2 && j < 0 ? 5.2 : 5.8
        if (Math.abs(i + 0.0) > half) continue
        const rim = Math.abs(i) > half - 1.1 || j > 6 || j < -8.6
        const hole = speck(x + i, y + j, 4, 9)
        put(
          layer,
          x + i,
          y + j + Math.round(-i * 0.25),
          rim ? 'laranja' : 'palha',
          rim ? (i < 0 || j < -8 ? 1 : -1) : hole ? 1 : 3,
        )
      }
  }
  loaf(c, 12, 29, 21)
  for (const k of [18, 23])
    line([k, 12 - (k - 12) * 0.42 + 1], [k + 3, 12 - (k - 12) * 0.42 + 5], (x, y) => put(c, x, y, 'palha', 2))
  setOff(c, (layer) => slice(layer, 13, 20))
  setOff(c, (layer) => slice(layer, 7, 22))
  return c
}

/** Pumpkin kibbehs, dark and grainy, drawn out to a point at both ends, one broken open. */
function quibeDeAbobora(): Canvas {
  const c = canvas()
  plate(c, 16, 22, 15, 7.5)
  setOff(c, (layer) => quibe(layer, [3, 14], [22, 5]))
  setOff(c, (layer) => quibe(layer, [10, 20], [28, 11]))
  // broken: the wheat outside, the pumpkin in it
  setOff(c, (layer) => {
    quibe(layer, [2, 26], [23, 18])
    for (let y = 0; y < CELL; y++) for (let x = 14 + Math.round((23 - y) * 0.4); x < CELL; x++) clear(layer, x, y)
    tiltedBall(layer, 13.4, 22, 3, 5, -0.38, 'madeira', { base: 2, range: 0 })
    tiltedBall(layer, 13.6, 21.9, 2.1, 3.7, -0.38, 'laranja', { base: 1, range: 1 })
    put(layer, 13, 21, 'folha', 1)
    put(layer, 14, 23, 'folha', 0)
  })
  setOff(c, (layer) => {
    leaf(layer, [21, 25], [28, 21], 5, 'folha', { base: 2, rib: 'grama' })
    leaf(layer, [21, 25], [27, 28], 5, 'folha', { base: 1, rib: 'grama' })
  })
  return c
}

/** One kibbeh from tip to tip: round in the middle, drawn out to a point at each end, its crust grainy. */
function quibe(c: Canvas, a: Pt, b: Pt): void {
  const steps = 60
  for (let k = 0; k <= steps; k++) {
    const t = k / steps
    // a fat middle, thin tips
    const r = 0.7 + 4.3 * Math.sin(Math.PI * t) ** 1.7
    const at: Pt = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
    for (let y = Math.floor(at[1] - r); y <= at[1] + r; y++)
      for (let x = Math.floor(at[0] - 1); x <= at[0] + 1; x++) {
        const v = (y + 0.5 - at[1]) / r
        if (Math.abs(v) > 1) continue
        const tone = v < -0.66 ? 2 : v < -0.1 ? 1 : v < 0.45 ? 0 : v < 0.8 ? -1 : -2
        put(c, x, y, 'madeira', tone - 1 - (speck(x, y, 6, 4) ? 2 : 0) + (speck(x, y, 3, 6) ? 1 : 0))
      }
  }
}

/** A round cake under white icing, slices of orange on it. */
function boloDeLaranja(): Canvas {
  const c = canvas()
  plate(c, 16, 25, 15, 5)
  const drip = (x: number): number => [0.32, 0.5, 0.62, 0.36, 0.24, 0.46, 0.7, 0.5, 0.28][Math.abs(x) % 9]!
  setOff(c, (layer) =>
    cake(layer, {
      at: [16, 14],
      rx: 12.5,
      ry: 5,
      h: 10,
      side: (x, y, tone, v) => (v < drip(x) ? ['algodao', tone + 1] : ['milho', tone - (speck(x, y, 2, 6) ? 1 : 0)]),
      top: () => ['algodao', 2],
    }),
  )
  for (const [x, y] of [
    [10, 11],
    [21, 11],
    [15.5, 14.5],
  ] as const)
    setOff(
      c,
      (layer) => {
        ball(layer, x, y, 5, 3.6, 'laranja', { base: 0, range: 1 })
        ball(layer, x, y, 4, 2.7, 'milho', { base: 3, range: 0 })
        ball(layer, x, y, 3.3, 2.1, 'laranja', { base: 1, range: 0 })
        for (const [dx, dy] of [
          [-3, 0],
          [2, 0],
          [0, -2],
          [0, 1.4],
          [-1, 0],
          [0, 0],
        ] as const)
          put(layer, x + dx, y + dy, 'milho', 3)
      },
      ['laranja', -2],
    )
  return c
}

/** A slab of cake under crumbs, grapes sunk in it. */
function cucaDeUva(): Canvas {
  const c = canvas()
  box(c, 1, 19, 20, 9, 9, 'milho', { base: 0, top: 'palha', side: 'milho' })
  for (let i = 1; i < 21; i++) {
    put(c, i, 28, 'madeira', -1)
    put(c, i, 27, 'madeira', 0)
  }
  // crumbs all over the top, a few run down the front
  for (let k = 0; k < 9; k++)
    for (let i = 0; i < 20; i++) {
      const [x, y] = [2 + i + k, 18 - k]
      put(c, x, y, speck(x, y, 3, 3) ? 'madeira' : 'palha', speck(x, y, 7, 2) ? 2 : 0)
    }
  for (let x = 1; x < 21; x++) if (speck(x, 19, 4, 2)) put(c, x, 19, 'palha', 2)
  for (const [x, y] of [
    [8, 16],
    [15, 17],
    [21, 15],
    [12, 12.5],
    [19, 11],
    [25.5, 11.5],
  ] as const)
    setOff(c, (layer) => ball(layer, x, y, 2.6, 2.2, 'uva', { base: 0, range: 2, glint: ['algodao', 2] }), [
      'madeira',
      -2,
    ])
  // juice of the grapes in the cut
  for (const [x, y] of [
    [6, 23],
    [12, 24],
    [17, 22],
  ] as const)
    ball(c, x, y, 1.6, 1.2, 'uva', { base: 0, range: 1 })
  return c
}

/** A tart in its fluted crust, strawberries under a glaze. */
function tortaDeMorango(): Canvas {
  const c = canvas()
  cake(c, {
    at: [16, 17],
    rx: 14.5,
    ry: 7,
    h: 4,
    side: (x, y, tone) => ['laranja', tone + (x % 3 === 0 ? -1 : 1)],
    top: (_, __, u, v) => {
      const rim = u * u + v * v > 0.74
      return rim ? ['palha', v < -0.4 || u < -0.5 ? 3 : 1] : ['algodao', 1]
    },
  })
  for (const [x, y] of [
    [16, 9.5],
    [10.5, 11],
    [21.5, 11],
    [7, 15],
    [13.4, 14.6],
    [19.4, 14.6],
    [25, 15],
    [10, 18.6],
    [16.2, 19],
    [22.2, 18.6],
  ] as const)
    setOff(
      c,
      (layer) => {
        // point up, seeds and a shine
        for (let j = 0; j < 6; j++) {
          const half = [0.6, 1.6, 2.3, 2.7, 2.6, 1.6][j]!
          for (let i = -3; i <= 3; i++)
            if (Math.abs(i) <= half)
              put(layer, x + i, y - 3 + j, 'fruta', (i < 0 ? 1 : i === 0 ? 0 : -1) + (j < 2 ? 1 : 0))
        }
        put(layer, x - 1, y - 1, 'algodao', 2)
        put(layer, x + 1, y, 'milho', 2)
        put(layer, x - 1, y + 1, 'milho', 1)
      },
      ['telhado', -2],
    )
  return c
}

/** A red pepper full of rice, its cap lifted. */
function pimentaoRecheado(): Canvas {
  const c = canvas()
  plate(c, 16, 26, 14, 4.5)
  setOff(c, (layer) => {
    for (const [x, rx, base] of [
      [9.5, 6, 0],
      [22.5, 6, -1],
      [16, 6.4, 0],
    ] as const)
      ball(layer, x, 20, rx, 9.4, 'fruta', { base, range: 2, shadow: 2, cut: (_, y) => y < 14 })
    line([8, 16], [7, 22], (x, y) => put(layer, x, y, 'fruta', 3))
    line([15, 17], [14, 21], (x, y) => put(layer, x, y, 'fruta', 2))
  })
  setOff(c, (layer) => {
    ball(layer, 16, 14, 12, 4.2, 'fruta', { base: 2, range: 0 })
    heap(layer, { at: [16, 14], rx: 10.6, up: 6, down: 3.2, paint: (x, y, tone) => rice(x, y, tone) })
    for (const [x, y] of [
      [10, 12],
      [17, 11],
      [21, 14],
      [13, 15],
    ] as const)
      stamp(layer, { rows: ['lr', 'rd'], legend: { l: ['fruta', 3], r: ['fruta', 1], d: ['fruta', -1] } }, x, y)
    for (const [x, y] of [
      [13, 10],
      [19, 13],
      [9, 15],
      [23, 12],
    ] as const)
      put(layer, x, y, 'folha', 1)
  })
  // the cap leans on the rice
  setOff(c, (layer) => {
    tiltedBall(layer, 21, 7, 7, 3.8, 0.35, 'fruta', { base: 0, range: 2, glint: ['algodao', 2] })
    tube(layer, [21, 5], [23, 1], 1.8, 1.2, 'folha', { base: 1, range: 2 })
  })
  return c
}

/** A baguette cut through, garlic butter and parsley in every cut, a head of garlic beside it. */
function paoDeAlho(isAlone = false): Canvas {
  const c = canvas()
  tube(c, [6.5, 21], [25, 8.6], 5.4, 5, 'laranja', { base: 0, range: 2, round: true })
  for (let k = 0; k < 5; k++) {
    const [x, y] = [7.5 + k * 4.2, 20 - k * 2.75]
    // each cut opens on white crumb, butter running down
    line([x - 3, y - 4.4], [x + 2.4, y + 3.4], (px, py) => {
      put(c, px, py, 'palha', 3)
      put(c, px + 1, py, 'milho', 2)
      put(c, px + 2, py, 'madeira', -1)
    })
    for (const [dx, dy] of [
      [-1.5, -2],
      [0.5, 1],
    ] as const) {
      put(c, x + dx, y + dy, 'folha', 0)
      put(c, x + dx + 1, y + dy, 'folha', 1)
    }
  }
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 32; x++) if (c.px[y]?.[x]?.[0] === 'laranja' && speck(x, y, 9, 9)) nudge(c, x, y, 1)
  if (isAlone) return c
  setOff(c, (layer) => {
    for (const [x, rx, base] of [
      [21.4, 3, 0],
      [26.6, 3, -1],
      [24, 3.2, 1],
    ] as const)
      ball(layer, x, 24.5, rx, 4.4, 'algodao', { base, range: 2, shadow: 2 })
    tube(layer, [24.2, 21.5], [24.8, 17], 1.7, 0.9, 'algodao', { base: 1, range: 2 })
    put(layer, 24, 28, 'palha', -1)
    line([22, 22], [22, 27], (x, y) => put(layer, x, y, 'algodao', -1))
    line([26, 22], [26, 27], (x, y) => put(layer, x, y, 'algodao', -2))
  })
  return c
}

/** A low milk pudding, wobbling to one side, caramel shining on it and pooled on the plate. */
function pudimDeLeite(): Canvas {
  const c = canvas()
  plate(c, 16, 23, 15, 7.5)
  ball(c, 16, 23.4, 14, 6, 'madeira', { base: -1, range: 1 })
  line([5, 26], [10, 28], (x, y) => put(c, x, y, 'madeira', 3))
  const TOP = 12
  const HEIGHT = 9
  // each row stands a little further to the right than the one below
  const lean = (y: number): number => (TOP + HEIGHT - y) * 0.2
  const wall = canvas()
  const run = (x: number): number => [0.6, 0.4, 0.25, 0.45, 0.85, 0.7, 0.35, 0.25, 0.5, 0.75, 0.4][x % 11]!
  cake(wall, {
    at: [15, TOP],
    rx: 11.5,
    ry: 5,
    h: HEIGHT,
    side: (x, y, tone, v) =>
      v < run(x) ? ['madeira', tone + (v > run(x) - 0.14 ? 1 : 0)] : ['palha', tone + 2 - (speck(x, y, 5, 12) ? 2 : 0)],
    top: (_, __, u, v) => {
      if ((u / 0.28) ** 2 + (v / 0.42) ** 2 <= 1) return ['madeira-escura', v < 0 ? -3 : -1]
      return ['madeira', v < -0.6 ? 0 : u > 0.6 ? 0 : 1]
    },
  })
  setOff(c, (layer) => {
    for (let y = 0; y < CELL; y++)
      for (let x = 0; x < CELL; x++) if (wall.px[y]?.[x]) put(layer, x + Math.round(lean(y)), y, ...wall.px[y]![x]!)
    // the shine: a bow along the left of the crown
    for (const [x, y] of [
      [7, 12],
      [7, 11],
      [8, 10],
      [9, 9],
      [10, 9],
      [11, 8],
      [12, 8],
    ] as const) {
      put(layer, x, y, 'algodao', 3)
      put(layer, x + 1, y, 'madeira', 3)
    }
    for (const y of [16, 17, 18]) put(layer, 6, y, 'algodao', 3)
  })
  return c
}

/** Aubergine, tomato sauce and melted cheese in a stack, basil on top. */
function berinjelaAParmegiana(): Canvas {
  const c = canvas()
  plate(c, 16, 25, 15, 5.5)
  ball(c, 16, 25.5, 13, 3.8, 'fruta', { base: 0, range: 1 })
  const slab = (y: number, rx: number): void => {
    // a thick round of aubergine, its skin dark and shiny
    setOff(c, (layer) =>
      cake(layer, {
        at: [16, y],
        rx,
        ry: 4,
        h: 4,
        side: (_, __, tone) => ['uva', tone - 1],
        top: () => ['fruta', 1],
      }),
    )
    // the cheese over it hangs in tongues
    const hang = (x: number): number => [2, 3, 3, 1, 0, 1, 3, 4, 3, 1, 1, 2, 3, 2, 0][(x + y) % 15]!
    setOff(
      c,
      (layer) => {
        ball(layer, 16, y - 0.6, rx - 1, 3.6, 'milho', { base: 2, range: 1 })
        for (let x = Math.ceil(16 - rx + 1.5); x < 16 + rx - 1.5; x++) {
          const u = (x + 0.5 - 16) / (rx - 1)
          const edge = y - 0.6 + 3.6 * Math.sqrt(Math.max(0, 1 - u * u))
          for (let k = 0; k < hang(x); k++) put(layer, x, edge + k, 'milho', u > 0.5 ? 0 : 1)
        }
      },
      ['telhado', -1],
    )
  }
  slab(19, 12)
  slab(12, 10.5)
  for (const [x, y] of [
    [10, 11],
    [21, 10],
    [14, 14],
    [19, 13],
  ] as const) {
    put(c, x, y, 'laranja', 0)
    put(c, x + 1, y, 'laranja', 1)
  }
  setOff(c, (layer) => {
    leaf(layer, [16, 11], [9, 6], 5.8, 'folha-clara', { base: 1, rib: 'grama' })
    leaf(layer, [16, 11], [22, 4], 5.8, 'folha-clara', { base: 2, rib: 'grama' })
  })
  return c
}

/** A pizza with rocket on it, one slice drawn out of it. */
function pizzaDeRucula(): Canvas {
  const c = canvas()
  // the slice, as an angle from the middle
  const inSlice = (x: number, y: number): boolean => {
    const a = Math.atan2((y + 0.5 - 14) * 1.45, x + 0.5 - 14)
    return a > 0.12 && a < 1.05
  }
  const part = (dx: number, dy: number, keep: (x: number, y: number) => boolean): void =>
    setOff(c, (layer) => {
      cake(layer, {
        at: [14 + dx, 14 + dy],
        rx: 13,
        ry: 9.4,
        h: 2.4,
        side: (_, __, tone) => ['madeira', tone],
        top: (x, y, u, v) => {
          const d = Math.hypot(u, v)
          if (d > 0.84) return ['laranja', v < 0 || u < -0.4 ? 2 : 0]
          if (d > 0.76) return ['fruta', 0]
          return ['milho', speck(x >> 1, y >> 1, 4, 4) ? 0 : 2]
        },
      })
      for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) if (!keep(x - dx, y - dy)) clear(layer, x, y)
    })
  part(0, 0, (x, y) => !inSlice(x, y))
  part(3, 3, inSlice)
  for (const [x, y] of [
    [8, 9],
    [19, 9],
    [12, 19],
    [23, 19.4],
  ] as const) {
    ball(c, x, y, 2.4, 1.9, 'fruta', { base: 1, range: 2, shadow: 1 })
    put(c, x - 1, y - 1, 'algodao', 1)
  }
  // leaves of rocket let fall here and there
  strewRocket(c, [
    [
      [3, 15],
      [9, 11],
    ],
    [
      [17, 11],
      [11, 6],
    ],
    [
      [14, 16],
      [20, 11],
    ],
    [
      [5, 19],
      [11, 18],
    ],
  ])
  return c
}

/** Leaves of rocket, long and notched, let fall every way. */
function strewRocket(c: Canvas, leaves: readonly (readonly [Pt, Pt])[]): void {
  for (const [from, to] of leaves)
    setOff(
      c,
      (layer) => {
        leaf(layer, from, to, 5, 'folha', { base: 1, rib: 'grama' })
        // a bite out of each side
        const [mx, my] = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]
        const [nx, ny] = [-(to[1] - from[1]), to[0] - from[0]]
        const n = Math.hypot(nx, ny)
        for (const side of [-1, 1])
          clear(layer, Math.floor(mx + (side * 2.4 * nx) / n), Math.floor(my + (side * 2.4 * ny) / n))
      },
      ['madeira', 0],
    )
}

/** Four arrowroot biscuits, flat, pale and pressed with a fork, leaning on each other. */
function biscoitoDeAraruta(): Canvas {
  const c = canvas()
  plate(c, 16, 23, 15, 6.5)
  for (const [x, y] of [
    [16, 9.6],
    [8.6, 15.8],
    [23.4, 15.8],
    [16, 22],
  ] as const)
    setOff(
      c,
      (layer) => {
        ball(layer, x, y + 2, 7.4, 4.8, 'laranja', { base: 0, range: 1 })
        ball(layer, x, y, 7.4, 4.8, 'palha', { base: 2, range: 0 })
        ball(layer, x, y, 6.4, 3.9, 'palha', { base: 3, range: 0 })
        // the fork's four lines
        for (const k of [-3, -1, 1, 3])
          line([x + k - 1, y + 1.6], [x + k + 1, y - 1.8], (px, py) => put(layer, px, py, 'palha', -1))
      },
      ['madeira', -2],
    )
  return c
}

/** Half a courgette, hollowed and heaped with tomato and melted goat cheese. */
function abobrinhaRecheada(): Canvas {
  const c = canvas()
  plate(c, 16, 22.5, 15, 7)
  const tilt = -0.32
  setOff(c, (layer) => {
    tube(layer, [27, 10], [30, 8], 2, 1.6, 'folha-clara', { base: 0, range: 2 })
    tiltedBall(layer, 15.4, 17.6, 14, 7.6, tilt, 'pinho', { base: 0, range: 2 })
    // paler freckles on the rind
    for (let y = 16; y < 28; y++)
      for (let x = 2; x < 28; x++) if (layer.px[y]?.[x] && (x * 2 + y * 3) % 9 === 0) nudge(layer, x, y, 2)
    // the cut: a wide edge of pale flesh round the hollow
    tiltedBall(layer, 15.2, 15.6, 13.2, 5.9, tilt, 'grama', { base: 3, range: 0 })
    tiltedBall(layer, 15.2, 15.4, 10.4, 3.9, tilt, 'folha', { base: 0, range: 0 })
  })
  // the filling stands above the edge, no two lumps alike
  for (const [x, y, rx, ry, family, base] of [
    [22.6, 10.6, 3, 2.3, 'fruta', 1],
    [18.6, 9.6, 3.4, 2.8, 'algodao', 1],
    [13.6, 12, 3.2, 2.8, 'fruta', 1],
    [9, 14.4, 3, 2.4, 'algodao', 1],
    [22, 13, 2.8, 2, 'milho', 1],
    [17.4, 13.6, 3.6, 2.6, 'milho', 1],
    [12.4, 16, 3.2, 2.2, 'milho', 1],
    [7.4, 17.6, 2.6, 1.8, 'fruta', 1],
  ] as const)
    setOff(c, (layer) => tiltedBall(layer, x, y, rx, ry, tilt, family, { base, range: 2 }), ['tijolo', -2])
  for (const [x, y] of [
    [20, 8],
    [15, 11],
    [10, 13],
    [19, 14],
    [14, 16],
  ] as const) {
    put(c, x, y, 'folha', 1)
    put(c, x + 1, y, 'folha', -1)
  }
  return c
}

/** One whole head of cauliflower on its stalk, a leaf at each side, a patch of cheese melting off the top. */
function couveFlorGratinada(): Canvas {
  const c = canvas()
  plate(c, 16, 26, 14, 4.5)
  setOff(c, (layer) => tube(layer, [16, 16], [16, 27], 5.4, 4, 'grama', { base: 3, range: 2 }))
  for (const [a, b, w] of [
    [[13, 26], [2, 12], 8],
    [[19, 26], [30, 12], 8],
  ] as const)
    setOff(c, (layer) => leaf(layer, a, b, w, 'folha', { base: 2, rib: 'grama', veins: 3 }))
  setOff(c, (layer) => {
    // florets side by side: six knobs along the crown, each with its own shade under it
    for (const [x, y, r] of [
      [5.4, 14.6, 2.6],
      [26.6, 14.6, 2.6],
      [6.6, 10.4, 2.7],
      [25.4, 10.4, 2.7],
      [10.2, 6, 2.8],
      [21.8, 6, 2.8],
      [16, 4.6, 3],
      [11, 11.4, 4.4],
      [21, 11.4, 4.4],
      [16, 9, 4.2],
      [9.4, 16.4, 3.8],
      [22.6, 16.4, 3.8],
      [16, 15.8, 4.8],
    ] as const)
      ball(layer, x, y, r, r * 0.95, 'algodao', { base: 1, range: 2, shadow: 3 })
    // and the curved joints between them
    for (const [at, r, from, to] of [
      [[11, 11.4], 4.8, 0.2, 1.9],
      [[21, 11.4], 4.8, 1.2, 2.9],
      [[16, 15.8], 5.2, -2.6, -0.6],
    ] as const)
      for (let t = from; t <= to; t += 0.12)
        put(layer, at[0] + r * Math.cos(t), at[1] + r * 0.95 * Math.sin(t), 'algodao', -3)
    // cheese over the crown in the shape of the curds under it, running down in three tongues
    const foot = [7, 9, 11, 10, 8, 9, 13, 15, 14, 10, 8, 9, 12, 11, 8]
    for (const [k, to] of foot.entries())
      for (let y = 0; y <= to; y++) {
        const under = layer.px[y]?.[k + 9]
        if (under) put(layer, k + 9, y, 'milho', y === to ? -2 : Math.min(1, under[1] - 1))
      }
    for (const [x, y] of [
      [13, 5],
      [18, 4],
      [15, 8],
      [20, 7],
    ] as const) {
      put(layer, x, y, 'laranja', 1)
      put(layer, x + 1, y, 'laranja', -1)
    }
  })
  return c
}

/** A soufflé risen straight out of its white dish, its crown cracked. */
function sufleDeChuchu(): Canvas {
  const c = canvas()
  cake(c, {
    at: [16, 19],
    rx: 12.5,
    ry: 4.2,
    h: 7,
    side: (x, _, tone, v) => ['algodao', v < 0.16 ? tone + 2 : tone + (x % 3 === 0 ? -2 : x % 3 === 1 ? 1 : 0)],
    top: () => ['algodao', 2],
  })
  setOff(c, (layer) => {
    // the wall goes up as it left the dish, darker towards the crown
    cake(layer, {
      at: [16, 9],
      rx: 11,
      ry: 4,
      h: 10,
      side: (x, y, tone, v) =>
        v > 0.45 + (speck(x, 1, 2, 2) ? 0.12 : 0) ? ['milho', tone] : ['laranja', tone - (speck(x, y, 4, 7) ? 1 : 0)],
      top: () => ['laranja', 0],
    })
    // the crown swells unevenly, never past the wall
    for (const [x, y, rx, ry] of [
      [11, 7.6, 5.8, 4.2],
      [21.4, 8, 5.4, 4],
      [16, 6.6, 7, 4.4],
    ] as const)
      ball(layer, x, y, rx, ry, 'laranja', { base: 0, range: 2 })
    for (const [a, b] of [
      [
        [9, 8],
        [14, 6],
      ],
      [
        [14, 6],
        [17, 8],
      ],
      [
        [17, 8],
        [23, 7],
      ],
    ] as const)
      line(a, b, (x, y) => {
        put(layer, x, y, 'madeira', -1)
        put(layer, x, y + 1, 'milho', 1)
      })
  })
  for (const [x, y] of [
    [11, 5],
    [20, 5],
    [15, 10],
    [24, 9],
  ] as const) {
    put(c, x, y, 'folha', 0)
    put(c, x + 1, y, 'folha', 1)
  }
  return c
}

/** Three squares of dense cassava cake piled on a leaf, brown on top. */
function boloDeMandioca(): Canvas {
  const c = canvas()
  leaf(c, [1, 28], [31, 22], 10, 'folha', { base: 1, rib: 'grama', veins: 4 })
  for (const [x, y] of [
    [1, 19],
    [15, 20],
    [8, 9],
  ] as const)
    setOff(c, (layer) => {
      box(layer, x, y, 10, 8, 4, 'palha', {
        base: 2,
        top: 'madeira',
        side: 'palha',
        // threads of coconut in the crumb
        texture: (face, px, py) =>
          face === 'top' ? (speck(px, py, 3, 5) ? 1 : 0) : speck(px, py, 5, 5) ? -1 : speck(px, py, 2, 6) ? 1 : 0,
      })
      for (let i = 0; i < 10; i++) put(layer, x + i, y, 'madeira', 0)
      for (let k = 0; k < 4; k++) put(layer, x + 10 + k, y - k, 'madeira', -2)
    })
  return c
}

/** A dark round loaf rolled in seeds, cut in a cross. */
function paoDeGraos(): Canvas {
  const c = canvas()
  ball(c, 16, 18.5, 14, 11, 'madeira', { base: -1, range: 2, cut: (_, y) => y > 27 })
  for (let x = 4; x < 29; x++) for (let y = 25; y < 28; y++) if (c.px[y]?.[x]) nudge(c, x, y, -1)
  // the cuts burst open on a paler crumb
  for (const [a, b] of [
    [
      [7, 19],
      [25, 12],
    ],
    [
      [10, 10],
      [22, 21],
    ],
  ] as const)
    line(a, b, (x, y, k, n) => {
      const wide = Math.round(3 * Math.sin((Math.PI * (k + 0.5)) / (n + 1)))
      for (let d = 0; d < wide; d++) put(c, x, y + d, 'palha', d === 0 ? 1 : 3)
      put(c, x, y + wide, 'madeira-escura', -1)
    })
  for (const [x, y] of [
    [5, 16],
    [8, 13],
    [14, 9],
    [19, 9],
    [23, 10],
    [27, 16],
    [5, 21],
    [10, 22],
    [12, 15],
    [18, 12],
    [25, 19],
    [21, 24],
    [15, 23],
    [10, 25],
    [19, 19],
    [16, 8],
  ] as const)
    stamp(c, SEEDS, x, y)
  return c
}

/** A spotted catfish roasted whole in a clay tile, potato and onion beside it. */
function pintadoNaTelha(): Canvas {
  const c = canvas()
  vessel(c, {
    at: [16, 19],
    rx: 15,
    ry: 5,
    depth: 10,
    family: 'tijolo',
    base: 0,
    fill: (x, y) => put(c, x, y, 'tijolo', -3),
  })
  // the tile's ridges
  for (let x = 1; x < 31; x++) for (let y = 22; y < 29; y++) if (c.px[y]?.[x] && x % 6 === 2) nudge(c, x, y, -1)
  for (const [x, y] of [
    [25, 18.4],
    [20.4, 20.4],
  ] as const)
    setOff(c, (layer) => ball(layer, x, y, 3.4, 2.8, 'milho', { base: 1, range: 2, glint: ['algodao', 2] }))
  setOff(c, (layer) => {
    stamp(layer, fishTail('ardosia'), 22, 4)
    leaf(layer, [11, 10], [16, 4], 5, 'ardosia', { base: 1, veins: 2 })
    // long and flat, a pale belly, black spots all over
    tube(layer, [8, 15], [23, 10], 5.4, 2.2, 'agua-brilho', { base: 0, range: 2, round: true }, (x, y, _, s) => {
      if (s > 0.4) put(layer, x, y, 'algodao', 1)
    })
    for (const [x, y] of [
      [9, 11],
      [12, 9],
      [12, 13],
      [15, 11],
      [18, 9],
      [17, 13],
      [20, 11],
      [7, 14],
      [22, 9],
    ] as const) {
      put(layer, x, y, 'contorno', 1)
      put(layer, x + 1, y, 'contorno', 1)
      put(layer, x, y + 1, 'contorno', 2)
    }
    put(layer, 5, 13, 'algodao', 3)
    put(layer, 6, 13, 'contorno', 0)
    line([3, 17], [7, 17], (x, y) => put(layer, x, y, 'ardosia', -2))
  })
  // its whiskers hang over the edge
  for (const [a, b] of [
    [
      [4, 19],
      [2, 24],
    ],
    [
      [8, 20],
      [8, 26],
    ],
  ] as const)
    line(a, b, (x, y) => put(c, x, y, 'contorno', 1))
  setOff(c, (layer) => {
    ball(layer, 14.4, 21, 3.2, 2.3, 'uva', { base: 2, range: 1 })
    ball(layer, 14.4, 21, 2.1, 1.3, 'algodao', { base: 2, range: 0 })
  })
  return c
}

/** The gingerbread man. */
function biscoitoDeGengibre(): Canvas {
  const c = canvas()
  const dough = (cx: number, cy: number, rx: number, ry: number): void =>
    ball(c, cx, cy, rx, ry, 'madeira', { base: 1, range: 1, dome: 0.3 })
  tube(c, [16, 17], [5.5, 14], 3.4, 3.4, 'madeira', { base: 1, range: 1, round: true })
  tube(c, [16, 17], [26.5, 14], 3.4, 3.4, 'madeira', { base: 1, range: 1, round: true })
  tube(c, [15, 20], [10, 27], 3.8, 3.6, 'madeira', { base: 1, range: 1, round: true })
  tube(c, [17, 20], [22, 27], 3.8, 3.6, 'madeira', { base: 1, range: 1, round: true })
  dough(16, 18.5, 6, 6)
  dough(16, 8, 6.8, 6.6)
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 32; x++)
      if (c.px[y]?.[x])
        put(
          c,
          x,
          y,
          'madeira',
          c.px[y - 1]?.[x] && c.px[y]?.[x - 1] ? (c.px[y + 1]?.[x] && c.px[y]?.[x + 1] ? 1 : -1) : 2,
        )
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if (c.px[y]?.[x] && speck(x, y, 2, 13)) nudge(c, x, y, -1)
  // icing
  const ice = (pts: readonly Pt[]): void => pts.forEach(([x, y]) => put(c, x, y, 'algodao', 3))
  ice([
    [13, 7],
    [13, 8],
    [19, 7],
    [19, 8],
  ])
  ice([
    [12, 10],
    [13, 11],
    [14, 12],
    [15, 12],
    [16, 12],
    [17, 12],
    [18, 11],
    [19, 10],
  ])
  ice([
    [5, 12],
    [6, 13],
    [5, 14],
    [6, 15],
    [5, 16],
    [27, 12],
    [26, 13],
    [27, 14],
    [26, 15],
    [27, 16],
  ])
  ice([
    [7, 25],
    [8, 26],
    [9, 25],
    [10, 26],
    [11, 27],
    [12, 27],
    [24, 25],
    [23, 26],
    [22, 25],
    [21, 26],
    [20, 27],
    [19, 27],
  ])
  for (const y of [16, 20])
    stamp(c, { rows: ['lr', 'rd'], legend: { l: ['fruta', 3], r: ['fruta', 1], d: ['fruta', -2] } }, 15, y)
  return c
}

/** Toasted cheese over a whole dish, three rounds of air potato showing at the front, a raw one beside it. */
function caraDoArGratinado(isAlone = false): Canvas {
  const c = canvas()
  vessel(c, {
    at: [14, 13.6],
    rx: 13,
    ry: 8,
    depth: 12,
    family: 'agua',
    base: 0,
    fill: (x, y, u, v) => {
      const d = u * u + v * v
      put(c, x, y, 'milho', d > 0.72 ? -1 : speck(x >> 1, y >> 1, 3, 4) ? 1 : 0)
    },
  })
  // where the fire caught it
  for (const [x, y, rx, ry] of [
    [8, 9, 2.6, 1.4],
    [15.6, 8, 3, 1.3],
    [21.4, 10.6, 2.2, 1.4],
    [12, 12.4, 2.4, 1.2],
  ] as const) {
    ball(c, x, y, rx, ry, 'laranja', { base: 1, range: 1 })
    ball(c, x, y, rx - 1.2, ry - 0.6, 'madeira', { base: 0, range: 0 })
  }
  for (const [x, y] of [
    [7, 16],
    [13, 17.6],
    [19, 16.8],
  ] as const) {
    ball(c, x, y, 4, 3.1, 'madeira-escura', { base: 0, range: 0 })
    ball(c, x, y, 3.1, 2.3, 'palha', { base: 3, range: 0 })
    line([x - 1, y + 1], [x + 1, y + 1], (px, py) => put(c, px, py, 'palha', 1))
  }
  if (isAlone) return moved(c, 2)
  // the air potato as it hangs: brown, dull, all flat faces and warts
  setOff(c, (layer) => {
    const { rows, at } = polygonRows([
      [19, 25],
      [21, 19.4],
      [26, 17],
      [30, 19.6],
      [30.6, 25],
      [27.6, 29],
      [22, 29.4],
    ])
    rows.forEach((row, j) =>
      [...row].forEach((ch, i) => {
        if (ch === '.') return
        const [x, y] = [at[0] + i, at[1] + j]
        const face = x + y < 45 ? 2 : x - y * 0.3 > 21 ? -1 : 0
        put(layer, x, y, 'madeira-escura', face)
      }),
    )
    for (const [x, y] of [
      [23, 21],
      [27, 20],
      [25, 24],
      [22, 26],
      [28, 25],
      [25, 27],
    ] as const) {
      put(layer, x, y, 'madeira', 1)
      put(layer, x + 1, y + 1, 'madeira-escura', -2)
    }
  })
  return c
}

/** A whole river fish roasted gold on an iron platter, onion beside it. */
function matrinxaAssada(): Canvas {
  const c = canvas()
  ball(c, 16, 21, 15, 8, 'ferro', { base: 1, range: 1, dome: 0.25 })
  ball(c, 16, 20.6, 13, 6.4, 'ferro', { base: -2, range: 1, dome: 0.1 })
  setOff(c, (layer) => {
    stamp(layer, fishTail('fruta'), 23, 9)
    leaf(layer, [9, 12], [19, 5], 7, 'fruta', { base: 0, veins: 2 })
    tiltedBall(layer, 13.4, 16, 11.6, 6.4, -0.06, 'milho', { base: 0, range: 2 })
    // the back browned, three cuts across it
    for (let y = 9; y < 15; y++)
      for (let x = 3; x < 26; x++)
        if (layer.px[y]?.[x]?.[0] === 'milho' && y < 12 + (speck(x, y, 3, 2) ? 1 : 0))
          put(layer, x, y, 'laranja', y < 11 ? 1 : 0)
    for (const x of [13, 17, 21])
      line([x, 12], [x - 2, 18], (px, py) => {
        put(layer, px, py, 'madeira-escura', 0)
        put(layer, px + 1, py, 'palha', 3)
      })
    line([9, 11], [9, 20], (x, y) => put(layer, x, y, 'laranja', -2))
    put(layer, 5, 14, 'algodao', 3)
    put(layer, 6, 14, 'contorno', 0)
    line([2, 18], [5, 18], (x, y) => put(layer, x, y, 'madeira-escura', -1))
  })
  for (const [x, y] of [
    [11, 24.6],
    [19.4, 24.8],
  ] as const)
    setOff(c, (layer) => {
      ball(layer, x, y, 4.2, 2.6, 'uva', { base: 2, range: 1 })
      ball(layer, x, y, 3.1, 1.7, 'algodao', { base: 2, range: 0 })
      ball(layer, x, y, 1.7, 0.8, 'uva', { base: 3, range: 0 })
    })
  return c
}

/** Soft rolls dusted with flour, the one in front torn open on its white crumb. */
function paoDeCara(): Canvas {
  const c = canvas()
  for (const [x, y] of [
    [11, 9],
    [21.6, 9.6],
    [24.6, 18.4],
  ] as const)
    roll(c, x, y)
  // the torn face: a rim of crust round a wide white crumb full of holes
  setOff(c, (layer) => {
    ball(layer, 11, 20.6, 9, 7, 'laranja', { base: 0, range: 2 })
    ball(layer, 11.6, 21.4, 7.4, 5.3, 'algodao', { base: 2, range: 0 })
    for (const [x, y] of [
      [7, 20],
      [10, 18],
      [14, 19],
      [16, 21],
      [9, 23],
      [13, 22],
      [15, 24],
      [6, 22],
      [11, 25],
      [11, 20],
    ] as const) {
      put(layer, x, y, 'palha', 1)
      put(layer, x + 1, y, 'palha', 2)
    }
  })
  return c
}

function roll(c: Canvas, x: number, y: number): void {
  setOff(c, (layer) => {
    ball(layer, x, y, 6, 5.2, 'laranja', { base: 0, range: 2 })
    // flour, thick on the crown and thin down the sides
    for (let py = Math.floor(y - 5); py < y + 1; py++)
      for (let px = Math.floor(x - 5); px < x + 4; px++) {
        const d = Math.hypot((px + 0.5 - x + 0.8) / 4.4, (py + 0.5 - y + 1.8) / 2.8)
        if (d < 0.62 || (d < 1 && speck(px, py, 5, 3))) put(layer, px, py, 'palha', d < 0.45 ? 3 : 2)
      }
  })
}

/** A small pumpkin's lobes: a crease every few px, curving with the round, lit at its left. */
function lobes(c: Canvas, cx: number, cy: number, rx: number, ry: number, at: readonly number[]): void {
  for (const k of at)
    for (let y = Math.ceil(cy - ry) + 1; y < cy + ry - 1; y++) {
      const x = Math.round(cx + rx * k * Math.sqrt(Math.max(0, 1 - ((y + 0.5 - cy) / ry) ** 2)))
      nudge(c, x, y, -2)
      nudge(c, x - 1, y, 1)
    }
}

/** A jar of pumpkin sweet under a cloth, a small pumpkin beside it. */
function doceDeAbobora(isAlone = false): Canvas {
  const c = canvas()
  sweetJar(c, {
    sweet: 'laranja',
    cloth: 'hera',
    mark: (over) => {
      ball(over, 13.4, 21, 3, 2.2, 'laranja', { base: -1, range: 1 })
      put(over, 13, 18, 'folha', -1)
      put(over, 13, 21, 'laranja', -3)
    },
  })
  if (isAlone) return moved(c, 3)
  setOff(c, (layer) => {
    ball(layer, 24.4, 23.6, 6.4, 5.4, 'laranja', { base: 0, range: 2 })
    lobes(layer, 24.4, 23.6, 6.4, 5.4, [-0.5, 0.05, 0.6])
    tube(layer, [24.4, 19], [26, 15.6], 1.4, 1.1, 'folha', { base: 0, range: 1 })
  })
  return c
}

export const ICONS: readonly Icon[] = [
  ['doce-de-abobora', 'Doce de abóbora', () => doceDeAbobora()],
  ['doce-de-abobora-na-mao', 'Doce de abóbora na mão', () => doceDeAbobora(true)],
  ['legumes-assados', 'Legumes assados', legumesAssados],
  ['pao-caseiro', 'Pão caseiro', paoCaseiro],
  ['quibe-de-abobora', 'Quibe de abóbora', quibeDeAbobora],
  ['bolo-de-laranja', 'Bolo de laranja', boloDeLaranja],
  ['cuca-de-uva', 'Cuca de uva', cucaDeUva],
  ['torta-de-morango', 'Torta de morango', tortaDeMorango],
  ['pimentao-recheado', 'Pimentão recheado', pimentaoRecheado],
  ['pao-de-alho', 'Pão de alho', () => paoDeAlho()],
  ['pao-de-alho-na-mao', 'Pão de alho na mão', () => paoDeAlho(true)],
  ['pudim-de-leite', 'Pudim de leite', pudimDeLeite],
  ['berinjela-a-parmegiana', 'Berinjela à parmegiana', berinjelaAParmegiana],
  ['pizza-de-rucula', 'Pizza de rúcula', pizzaDeRucula],
  ['biscoito-de-araruta', 'Biscoito de araruta', biscoitoDeAraruta],
  ['abobrinha-recheada', 'Abobrinha recheada', abobrinhaRecheada],
  ['couve-flor-gratinada', 'Couve-flor gratinada', couveFlorGratinada],
  ['sufle-de-chuchu', 'Suflê de chuchu', sufleDeChuchu],
  ['bolo-de-mandioca', 'Bolo de mandioca', boloDeMandioca],
  ['pao-de-graos', 'Pão de grãos', paoDeGraos],
  ['pintado-na-telha', 'Pintado na telha', pintadoNaTelha],
  ['biscoito-de-gengibre', 'Biscoito de gengibre', biscoitoDeGengibre],
  ['cara-do-ar-gratinado', 'Cará-do-ar gratinado', () => caraDoArGratinado()],
  ['cara-do-ar-gratinado-na-mao', 'Cará-do-ar gratinado na mão', () => caraDoArGratinado(true)],
  ['matrinxa-assada', 'Matrinxã assada', matrinxaAssada],
  ['pao-de-cara', 'Pão de cará', paoDeCara],
]
