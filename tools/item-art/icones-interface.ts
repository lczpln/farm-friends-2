/**
 * Interface and action icons (bubbles, menus, biomes) redrawn by hand at density 2. Tool actions reuse the tool icons,
 * the seed action the seed packet.
 */
import type { Icon } from './icons-build'
import {
  type Pt,
  ball,
  box,
  canvas,
  emboss,
  inPolygon,
  leaf,
  line,
  nudge,
  polygonRows,
  put,
  tiltedBall,
  toneOf,
  tube,
} from './icon-kit'
import type { Canvas } from './painter'
import { enxada, machado, regador } from './icones-extra'
import { packet } from './icones-semente'

/** Fills a polygon with one family, lit on its upper-left rim and shaded on the lower right. */
function shape(c: Canvas, pts: readonly Pt[], family: string, base = 0): void {
  const { rows, at } = polygonRows(pts)
  c.stamp(rows, at[0], at[1], family, { base, light: 1, dark: 2, shadow: 1 })
}

/** A person seen from the chest up: shoulders in a shirt, a head, hair on top. */
function bust(c: Canvas, cx: number, top: number, skin: string, shirt: string): void {
  ball(c, cx, top + 21, 9, 8, shirt, { base: 0, range: 2, cut: (_x, y) => y > 29, shadow: 1 })
  ball(c, cx, top + 7, 5.5, 6, skin, { base: 0, range: 2, shadow: 1 })
  ball(c, cx, top + 3.5, 5.8, 3.5, 'cabelo', { base: 0, range: 2, cut: (_x, y) => y > top + 4 })
  put(c, cx - 2, top + 7, 'contorno', 0)
  put(c, cx + 2, top + 7, 'contorno', 0)
}

function amigos(): Canvas {
  const c = canvas()
  bust(c, 20, 2, 'pele-morena', 'grama')
  bust(c, 11, 5, 'pele', 'agua')
  return c
}

/** A small farmhouse seen from the front: whitewashed walls, a tiled roof, a wooden door (#168 Voltar). */
function casa(): Canvas {
  const c = canvas()
  shape(
    c,
    [
      [7, 15],
      [25, 15],
      [25, 28],
      [7, 28],
    ],
    'algodao',
    -1,
  )
  shape(
    c,
    [
      [16, 3],
      [29, 16],
      [3, 16],
    ],
    'telhado',
  )
  const rect = (x: number, y: number, w: number, h: number): Pt[] => [
    [x, y],
    [x + w, y],
    [x + w, y + h],
    [x, y + h],
  ]
  shape(c, rect(13, 20, 6, 8), 'madeira', -1)
  shape(c, rect(20, 18, 3, 3), 'agua', 1)
  put(c, 17, 24, 'ferro', 2)
  return c
}

/** A boot print pressed into the ground: a sole with tread lines and a heel apart from it. */
function print(c: Canvas, x: number, y: number): void {
  const sole: Pt[] = [
    [x + 1, y],
    [x + 6, y],
    [x + 7, y + 3],
    [x + 6, y + 9],
    [x + 1, y + 9],
    [x, y + 3],
  ]
  const heel: Pt[] = [
    [x + 1, y + 11],
    [x + 6, y + 11],
    [x + 6, y + 15],
    [x + 1, y + 15],
  ]
  for (const part of [sole, heel]) {
    const { rows, at } = polygonRows(part)
    rows.forEach((r, i) =>
      [...r].forEach((ch, j) => {
        if (ch !== '#') return
        // a hollow: dark at its upper-left rim (in shadow), lit at the lower right
        const edgeTop = i === 0 || j === 0
        const edgeLow = i === rows.length - 1 || j === r.lastIndexOf('#')
        const tread = part === sole && i % 3 === 2 && !edgeTop && !edgeLow
        put(c, at[0] + j, at[1] + i, 'terra-arada', edgeTop ? -2 : edgeLow ? 1 : tread ? -1 : 0)
      }),
    )
  }
}

function andar(): Canvas {
  const c = canvas()
  print(c, 6, 13)
  print(c, 18, 3)
  return c
}

/** A wooden bucket with iron hoops, a wire handle, and what it holds at the top. */
function bucket(c: Canvas, contents: string, tone: number): void {
  const [cx, top, bottom] = [16, 11, 29]
  for (let a = Math.PI; a <= Math.PI * 2; a += 0.04)
    put(
      c,
      Math.round(cx + Math.cos(a) * 11),
      Math.round(top + 1 + Math.sin(a) * 9),
      'ferro',
      a < Math.PI * 1.5 ? 1 : -1,
    )
  for (let y = top; y <= bottom; y++) {
    const w = 11 - ((y - top) / (bottom - top)) * 2.5
    for (let x = Math.round(cx - w); x <= Math.round(cx + w); x++) {
      const u = (x + 0.5 - cx) / w
      const hoop = y === top + 3 || y === bottom - 3
      put(
        c,
        x,
        y,
        hoop ? 'ferro' : 'madeira',
        toneOf([u, 0, 0.8], x, y, { base: hoop ? 1 : 0, range: 2 }) + (!hoop && (x - cx + 20) % 4 === 0 ? -1 : 0),
      )
    }
  }
  ball(c, cx, top, 11, 3, 'madeira', { base: 1, range: 1, dome: 0.2 })
  ball(c, cx, top, 9.5, 2.2, contents, { base: tone, range: 1, dome: 0.1 })
  put(c, cx - 4, top - 1, 'algodao', 3)
}

function baldeAgua(): Canvas {
  const c = canvas()
  bucket(c, 'agua', 1)
  return c
}

function baldeLeite(): Canvas {
  const c = canvas()
  bucket(c, 'algodao', 2)
  return c
}

function biomaCampo(): Canvas {
  const c = canvas()
  line([16, 30], [16, 4], (x, y) => {
    put(c, x, y, 'grama', 1)
    put(c, x + 1, y, 'grama', -1)
  })
  leaf(c, [16, 22], [3, 15], 5, 'grama', { base: 0, rib: 'grama' })
  leaf(c, [17, 18], [29, 10], 5, 'grama', { base: -1, rib: 'grama' })
  leaf(c, [16, 27], [26, 25], 4, 'grama', { base: -1 })
  tube(
    c,
    [19, 15],
    [21, 5],
    2.6,
    2,
    'milho',
    { base: 0, range: 2, round: true },
    (x, y) => (x + y) % 2 === 0 && nudge(c, x, y, -1),
  )
  leaf(c, [18, 17], [20, 6], 4, 'grama', { base: 0 })
  for (const [x, y] of [
    [16, 2],
    [17, 3],
    [15, 3],
  ] as const)
    put(c, x, y, 'palha', 1)
  return c
}

function biomaMata(): Canvas {
  const c = canvas()
  tube(c, [16, 30], [16, 16], 2.8, 2, 'madeira', { base: 0, range: 2 })
  for (const [x, y, r, t] of [
    [10, 14, 7, 0],
    [22, 13, 7, -1],
    [16, 8, 8, 1],
    [16, 17, 7, 0],
  ] as const)
    ball(c, x, y, r, r * 0.9, 'folha', { base: t, range: 2, shadow: 1 })
  return c
}

function biomaRio(): Canvas {
  const c = canvas()
  // a fish leaping over the water
  shape(
    c,
    [
      [21, 14],
      [29, 7],
      [27, 14],
      [30, 19],
    ],
    'agua',
    -1,
  )
  tiltedBall(c, 15, 15, 9.5, 4.5, -0.25, 'agua', { base: 0, range: 2 })
  for (let x = 8; x < 23; x++)
    for (let y = 15; y < 21; y++)
      if (c.px[y]?.[x]?.[0] === 'agua' && y > 15 + (x - 8) * -0.25 + 1) put(c, x, y, 'algodao', 0)
  put(c, 8, 13, 'contorno', 0)
  put(c, 7, 13, 'algodao', 2)
  // the river: a wavy surface with lit crests, deeper water below
  for (let x = 1; x <= 30; x++) {
    const top = 23 + Math.round(Math.sin(x * 0.7) * 1.2)
    for (let y = top; y <= 29; y++) put(c, x, y, 'agua', y === top ? 2 : y === top + 1 ? 1 : y > 26 ? -1 : 0)
  }
  return c
}

function biomaSerra(): Canvas {
  const c = canvas()
  const peak = (pts: readonly Pt[], top: Pt, base: number) => {
    const { rows, at } = polygonRows(pts)
    rows.forEach((r, i) =>
      [...r].forEach((ch, j) => {
        if (ch !== '#') return
        const x = at[0] + j
        const y = at[1] + i
        put(c, x, y, 'pedra', base + (x < top[0] ? 1 : -1) + (y > 22 ? -1 : 0))
      }),
    )
  }
  peak(
    [
      [14, 29],
      [23, 9],
      [31, 29],
    ],
    [23, 9],
    -1,
  )
  peak(
    [
      [1, 29],
      [12, 4],
      [24, 29],
    ],
    [12, 4],
    0,
  )
  // grass at the foot
  for (let x = 1; x <= 30; x++)
    for (let y = 26; y <= 29; y++) if (c.px[y]?.[x]) put(c, x, y, 'grama', y === 26 ? 0 : -1)
  return c
}

function bolsa(): Canvas {
  const c = canvas()
  for (let a = Math.PI; a <= Math.PI * 2; a += 0.05)
    put(c, Math.round(16 + Math.cos(a) * 7), Math.round(11 + Math.sin(a) * 6), 'madeira-escura', -1)
  box(c, 4, 11, 23, 17, 0, 'madeira', { base: 0 })
  ball(c, 15.5, 11, 12, 2, 'madeira', { base: 1, range: 1, cut: (_x, y) => y > 11 })
  box(c, 4, 11, 23, 8, 0, 'madeira-escura', { base: 1 })
  box(c, 14, 17, 4, 4, 0, 'milho', { base: 1 })
  put(c, 15, 18, 'milho', -2)
  for (let x = 5; x < 26; x += 2) put(c, x, 27, 'madeira', -2)
  return c
}

function broto(): Canvas {
  const c = canvas()
  line([16, 22], [16, 12], (x, y) => {
    put(c, x, y, 'grama', 1)
    put(c, x + 1, y, 'grama', -1)
  })
  leaf(c, [16, 13], [5, 6], 7, 'grama', { base: 1, rib: 'grama' })
  leaf(c, [17, 13], [28, 5], 7, 'grama', { base: 0, rib: 'grama' })
  ball(c, 16, 26, 14, 5, 'terra-arada', { base: 0, range: 2, cut: (_x, y) => y > 28 })
  for (let x = 4; x < 29; x++) for (let y = 21; y < 29; y++) if ((x * 5 + y * 3) % 7 === 0) nudge(c, x, y, 1)
  return c
}

function carta(): Canvas {
  const c = canvas()
  box(c, 3, 8, 26, 17, 0, 'algodao', { base: 0 })
  line([3, 8], [16, 18], (x, y) => put(c, x, y, 'algodao', -2))
  line([28, 8], [16, 18], (x, y) => put(c, x, y, 'algodao', -2))
  line([4, 24], [12, 17], (x, y) => put(c, x, y, 'algodao', -1))
  line([27, 24], [20, 17], (x, y) => put(c, x, y, 'algodao', -1))
  ball(c, 16, 18, 3.2, 3.2, 'fruta', { base: 0, range: 2, glint: ['fruta', 3] })
  return c
}

function cesta(): Canvas {
  const c = canvas()
  // produce heaped in the basket
  ball(c, 11, 14, 5, 4.5, 'fruta', { base: 0, range: 2, glint: ['algodao', 1] })
  ball(c, 21, 13, 5, 4.5, 'laranja', { base: 0, range: 2, shadow: 1 })
  leaf(c, [16, 15], [17, 4], 5, 'grama', { base: 0, rib: 'grama' })
  // the wicker: a bowl woven in bands, a rim and a handle hole
  for (let y = 15; y <= 28; y++) {
    const w = 14 - ((y - 15) / 13) * 4
    for (let x = Math.round(16 - w); x <= Math.round(16 + w); x++) {
      const u = (x + 0.5 - 16) / w
      const weave = ((Math.floor(x / 2) + Math.floor(y / 2)) % 2) * -1
      put(c, x, y, 'palha', toneOf([u, 0, 0.8], x, y, { base: 0, range: 2 }) + weave)
    }
  }
  for (let x = 2; x <= 30; x++) {
    put(c, x, 15, 'palha', 1)
    put(c, x, 16, 'palha', -1)
  }
  return c
}

function coracao(): Canvas {
  const c = canvas()
  const heart = (x: number, y: number): boolean => {
    const u = (x + 0.5 - 16) / 16
    const v = -(y + 0.5 - 14) / 16
    return (u * u + v * v - 0.3) ** 3 - u * u * v * v * v <= 0
  }
  const rows: string[] = []
  for (let y = 2; y < 30; y++) {
    let r = ''
    for (let x = 2; x < 30; x++) r += heart(x, y) ? '#' : '.'
    rows.push(r)
  }
  c.stamp(rows, 2, 2, 'fruta', { base: 0, light: 2, dark: 2, shadow: 0 })
  put(c, 8, 8, 'algodao', 2)
  put(c, 9, 8, 'algodao', 1)
  put(c, 8, 9, 'algodao', 1)
  return c
}

function feno(): Canvas {
  const c = canvas()
  box(c, 3, 12, 21, 15, 6, 'palha', {
    base: 0,
    texture: (face, x, y) =>
      face === 'front' ? (x % 3 === 0 ? -1 : 0) : face === 'top' ? ((x + y) % 3 === 0 ? 1 : 0) : y % 2 ? -1 : 0,
  })
  for (const x of [9, 17]) {
    for (let y = 12; y < 27; y++) put(c, x, y, 'madeira-escura', 0)
    for (let k = 0; k < 6; k++) put(c, x + k + 1, 11 - k, 'madeira-escura', 1)
  }
  return c
}

function fruta(): Canvas {
  const c = canvas()
  ball(c, 16, 18, 11, 10.5, 'fruta', { base: 0, range: 2, glint: ['algodao', 1] })
  for (const x of [14, 15, 16, 17, 18]) nudge(c, x, 8, -1)
  line([16, 9], [18, 3], (x, y) => put(c, x, y, 'madeira-escura', 0))
  leaf(c, [18, 5], [27, 4], 6, 'folha', { base: 0, rib: 'grama' })
  return c
}

function lagarta(): Canvas {
  const c = canvas()
  const segs: readonly Pt[] = [
    [5, 21],
    [9, 19],
    [13, 21],
    [17, 19],
    [21, 17],
  ]
  for (const [x, y] of segs) {
    put(c, x - 1, y + 5, 'pinho', 0)
    put(c, x + 1, y + 5, 'pinho', 0)
    ball(c, x, y, 3.8, 3.8, 'grama', { base: 0, range: 2, shadow: 1 })
  }
  ball(c, 25, 13, 4.6, 4.6, 'grama', { base: 1, range: 2, shadow: 1 })
  line([24, 9], [22, 4], (x, y) => put(c, x, y, 'pinho', 0))
  line([27, 9], [29, 4], (x, y) => put(c, x, y, 'pinho', 0))
  put(c, 27, 12, 'contorno', 0)
  put(c, 28, 12, 'algodao', 2)
  return c
}

function lupa(): Canvas {
  const c = canvas()
  line([19, 19], [28, 28], (x, y) => {
    put(c, x, y, 'madeira', 1)
    put(c, x + 1, y, 'madeira', -1)
    put(c, x + 1, y + 1, 'madeira', -2)
  })
  ball(c, 13, 13, 11, 11, 'ferro', { base: 0, range: 2 })
  ball(c, 13, 13, 8, 8, 'agua', { base: 1, range: 1, dome: 0.3 })
  for (const [x, y] of [
    [9, 8],
    [8, 9],
    [10, 8],
    [8, 10],
    [11, 10],
  ] as const)
    put(c, x, y, 'algodao', 2)
  return c
}

function mapa(): Canvas {
  const c = canvas()
  // a map folded in three panels, a dashed path to an X
  for (let p = 0; p < 3; p++) {
    const pts: Pt[] = [
      [3 + p * 9, 5 + (p % 2) * 2],
      [12 + p * 9, 5 + ((p + 1) % 2) * 2],
      [12 + p * 9, 27 + ((p + 1) % 2) * 2],
      [3 + p * 9, 27 + (p % 2) * 2],
    ]
    shape(c, pts, 'algodao', p % 2 ? -1 : 0)
  }
  for (let k = 0; k < 12; k++) if (k % 2 === 0) put(c, 7 + k * 1.3, 22 - k * 0.9, 'fruta', 0)
  line([20, 9], [24, 13], (x, y) => put(c, x, y, 'fruta', -1))
  line([24, 9], [20, 13], (x, y) => put(c, x, y, 'fruta', -1))
  return c
}

function saco(): Canvas {
  const c = canvas()
  // a tied sack of fertiliser with a leaf printed on it
  for (let y = 8; y <= 29; y++) {
    const v = (y - 8) / 21
    const w = 9 + Math.sin(Math.min(1, v * 1.4) * Math.PI * 0.5) * 3 - (v > 0.9 ? (v - 0.9) * 20 : 0)
    for (let x = Math.round(16 - w); x <= Math.round(16 + w); x++) {
      const u = (x + 0.5 - 16) / w
      put(
        c,
        x,
        y,
        'capacho',
        toneOf([u, v > 0.85 ? 0.6 : 0, 0.8], x, y, { base: 0, range: 2 }) + ((x + y) % 2 ? 0 : -1),
      )
    }
  }
  for (const [dx, dy] of [
    [-3, 0],
    [3, 0],
    [-2, -2],
    [2, -2],
    [0, -3],
  ] as const)
    leaf(c, [16, 6], [16 + dx, 6 + dy - 2], 3, 'capacho', { base: 1 })
  line([12, 8], [20, 8], (x, y) => put(c, x, y, 'madeira', 0))
  const mark: Pt[] = []
  for (let y = 14; y <= 25; y++)
    for (let x = 10; x <= 22; x++) if (Math.abs(x - 16) + Math.abs(y - 19.5) * 1.2 <= 6) mark.push([x, y])
  emboss(c, mark, 'grama', 0, 1)
  line([13, 22], [19, 16], (x, y) => put(c, x, y, 'grama', -2))
  return c
}

function semente(): Canvas {
  const c = packet('grama')
  for (const [x, y, a] of [
    [13, 13, 0.5],
    [18, 12, -0.4],
    [15, 18, 0.2],
    [19, 19, -0.6],
  ] as const)
    tiltedBall(c, x, y, 2.4, 1.6, a, 'palha', { base: 0, range: 2, shadow: 1 })
  return c
}

function arrow(flip: boolean): Canvas {
  const c = canvas()
  const pts: Pt[] = [
    [3, 12],
    [17, 12],
    [17, 5],
    [29, 16],
    [17, 27],
    [17, 20],
    [3, 20],
  ].map(([x, y]) => [flip ? 32 - x! : x!, y!] as Pt)
  shape(c, pts, 'algodao', 0)
  return c
}

function solNuvem(): Canvas {
  const c = canvas()
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2
    line([12 + Math.cos(a) * 9, 11 + Math.sin(a) * 9], [12 + Math.cos(a) * 11.5, 11 + Math.sin(a) * 11.5], (x, y) =>
      put(c, x, y, 'milho', 1),
    )
  }
  ball(c, 12, 11, 7.5, 7.5, 'milho', { base: 1, range: 2, glint: ['algodao', 2] })
  for (const [x, y, r] of [
    [14, 24, 4.5],
    [20, 20, 6],
    [26, 24, 4.5],
    [20, 25, 4.5],
  ] as const)
    ball(c, x, y, r, r * 0.9, 'algodao', { base: 1, range: 2, shadow: 1 })
  return c
}

function energia(): Canvas {
  const c = canvas()
  const bolt: Pt[] = [
    [19, 1],
    [7, 18],
    [15, 18],
    [10, 31],
    [26, 12],
    [17, 12],
    [23, 1],
  ]
  const { rows, at } = polygonRows(bolt)
  c.stamp(rows, at[0], at[1], 'milho', { base: 0, light: 2, dark: 2, shadow: 0 })
  line([19, 4], [12, 15], (x, y) => put(c, x, y, 'algodao', 2))
  line([17, 16], [14, 24], (x, y) => put(c, x, y, 'milho', 3))
  return c
}

function moeda(): Canvas {
  const c = canvas()
  const [cx, cy, rx, ry] = [15, 16, 10, 12.5]
  ball(c, cx + 2, cy, rx, ry, 'milho', { base: -2, range: 1, dome: 0.2 })
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const u = (x + 0.5 - cx) / rx
      const v = (y + 0.5 - cy) / ry
      const d = Math.hypot(u, v)
      if (d > 1) continue
      // a raised rim: outward on its outer half, inward on its inner half; the face flat inside
      const n: [number, number, number] = d > 0.9 ? [u / d, v / d, 0.5] : d > 0.78 ? [-u / d, -v / d, 0.5] : [0, 0, 1]
      put(c, x, y, 'milho', toneOf(n, x, y, { range: 2 }))
    }
  }
  // the face's stamp: an inner raised ring and a diamond
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const u = (x + 0.5 - cx) / rx
      const v = (y + 0.5 - cy) / ry
      const d = Math.hypot(u, v)
      if (d > 0.52 && d <= 0.62) put(c, x, y, 'milho', toneOf([-u / d, -v / d, 0.6], x, y, { range: 2 }))
    }
  }
  const diamond: Pt[] = []
  for (let y = cy - 5; y < cy + 5; y++)
    for (let x = cx - 4; x < cx + 4; x++)
      if (Math.abs(x + 0.5 - cx) / 3.5 + Math.abs(y + 0.5 - cy) / 4.5 <= 1) diamond.push([x, y])
  emboss(c, diamond, 'milho', 0, 2)
  put(c, 10, 8, 'algodao', 2)
  put(c, 9, 9, 'algodao', 1)
  return c
}

/**
 * A five-pointed star cut like a gem: ten facets from the middle to the points and the notches, each lit by the
 * way it faces (upper left light), with a gold rim. `r` is the points' radius; the notches sit at STAR_NOTCH of it.
 */
const STAR_NOTCH = 0.5
const STAR_TILT = 1.1
/** The lit facets stop at this tone: brighter reads white, not gold. */
const STAR_BRIGHTEST = 1
function star(r: number): Canvas {
  const c = canvas()
  const [cx, cy] = [15.5, 16]
  const corner = (k: number): Pt => {
    const a = -Math.PI / 2 + (k * Math.PI) / 5
    const d = k % 2 ? r * STAR_NOTCH : r
    return [cx + Math.cos(a) * d, cy + Math.sin(a) * d]
  }
  const outline: Pt[] = Array.from({ length: 10 }, (_, k) => corner(k))
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      if (!inPolygon(outline, x + 0.5, y + 0.5)) continue
      // the facet: the angle of the pixel from the middle, between a point and a notch
      const a = Math.atan2(y + 0.5 - cy, x + 0.5 - cx) + Math.PI / 2
      const k = Math.floor((((a / (Math.PI / 5)) % 10) + 10) % 10)
      const [ax, ay] = corner(k)
      const [bx, by] = corner(k + 1)
      // the facet rises from its outer edge to the middle: its normal leans out across the edge
      const [ex, ey] = [by - ay, -(bx - ax)]
      const len = Math.hypot(ex, ey) || 1
      const side = ex * (ax - cx) + ey * (ay - cy) > 0 ? 1 : -1
      put(
        c,
        x,
        y,
        'milho',
        Math.min(
          STAR_BRIGHTEST,
          toneOf([((side * ex) / len) * STAR_TILT, ((side * ey) / len) * STAR_TILT, 1], x, y, {
            range: 2,
            dither: false,
          }),
        ),
      )
    }
  }
  return c
}

/** How a lucky clover's heart leaf is made, in shares of its reach: two lobes and the blade down to the middle. */
const CLOVER = { out: 0.66, apart: 0.24, lobe: 0.255, bladeOut: 0.5, bladeHalf: 0.32 } as const

/** Four heart leaves on the diagonals round a middle, `r` art px to where they reach (#359). */
function clover(c: Canvas, cx: number, cy: number, r: number, family: string, base = 0): void {
  const diagonal = Math.SQRT1_2
  for (const [sx, sy] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const) {
    const at = (out: number, across: number): Pt => [
      cx + (sx * out + sy * across) * diagonal * r,
      cy + (sy * out - sx * across) * diagonal * r,
    ]
    const { out, apart, lobe, bladeOut, bladeHalf } = CLOVER
    const tone = base + (sx + sy < 0 ? 1 : sx + sy > 0 ? -1 : 0)
    const blade = polygonRows([at(0.04, 0), at(bladeOut, bladeHalf), at(out, 0), at(bladeOut, -bladeHalf)])
    blade.rows.forEach((row, y) =>
      [...row].forEach((ch, x) => ch === '#' && put(c, blade.at[0] + x, blade.at[1] + y, family, tone)),
    )
    for (const side of [1, -1]) {
      const [x, y] = at(out, apart * side)
      ball(c, x, y, lobe * r, lobe * r, family, { base: tone, range: 1, dither: false })
    }
    line(at(0.1, 0), at(out - 0.05, 0), (x, y) => nudge(c, x, y, 1))
  }
}

/** A speck of the powder: a dot, or a four-pointed glint. */
function glint(c: Canvas, x: number, y: number, isBig = false): void {
  put(c, x, y, 'milho', 3)
  if (!isBig) return
  for (const [dx, dy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const)
    put(c, x + dx, y + dy, 'milho', 1)
}

/** The clover sewn on the pouch, too small for the leaves above. */
const CLOVER_MARK = [
  '..##...##..',
  '.####.####.',
  '#####.#####',
  '#####.#####',
  '.####.####.',
  '.....#.....',
  '.####.####.',
  '#####.#####',
  '#####.#####',
  '.####.####.',
  '..##...##..',
]

/** The good luck powder (#359): an open pouch with a gold clover, heaped with gold dust that glitters over it. */
function pozinhoSorte(): Canvas {
  const c = canvas()
  const cloth = 'rabanete'
  ball(c, 15.5, 21.5, 11.8, 8.8, cloth, { base: 0, range: 2 })
  tube(c, [15.5, 17], [15.5, 11], 9, 8, cloth, { base: 0, range: 2 })
  // the open mouth, its far lip, the heap and the dust running over the near one
  ball(c, 15.5, 11, 9, 3, cloth, { base: -2, range: 1 })
  ball(c, 15.5, 9.5, 7.5, 4.5, 'milho', { base: 1, range: 2 })
  for (const [x, foot] of [
    [9, 13],
    [10, 15],
    [11, 14],
    [17, 13],
    [18, 14],
  ] as const)
    line([x, 11], [x, foot], (px, py) => put(c, px, py, 'milho', py === foot ? 0 : 1))
  c.stamp(CLOVER_MARK, 10, 17, 'milho', { base: 1, light: 1, dark: 2, shadow: 2 })
  glint(c, 5, 6, true)
  glint(c, 25, 4, true)
  glint(c, 12, 2)
  glint(c, 20, 2)
  glint(c, 28, 10)
  return c
}

/** The same luck in small, for the disc under the energy bar. */
function trevoSorte(): Canvas {
  const c = canvas()
  line([16, 15], [20, 28], (x, y) => {
    put(c, x, y, 'grama', -1)
    put(c, x + 1, y, 'grama', -3)
  })
  clover(c, 16, 15, 12, 'grama', 0)
  return c
}

export const ICONS: readonly Icon[] = [
  ['amigos', 'Amigos', amigos],
  ['andar', 'Andar', andar],
  ['balde-agua', 'Tirar água', baldeAgua],
  ['balde-leite', 'Ordenhar', baldeLeite],
  ['bioma-campo', 'Campo', biomaCampo],
  ['bioma-mata', 'Mata', biomaMata],
  ['bioma-rio', 'Beira do rio', biomaRio],
  ['bioma-serra', 'Serra', biomaSerra],
  ['bolsa', 'Bolsa', bolsa],
  ['broto', 'Plantar', broto],
  ['carta', 'Cartas', carta],
  ['casa', 'Voltar para casa', casa],
  ['cesta', 'Colher', cesta],
  ['coracao', 'Carinho', coracao],
  ['energia', 'Energia', energia],
  ['estrela', 'Estrela', () => star(13)],
  ['estrela-selo', 'Estrela (selo de qualidade)', () => star(6.5)],
  ['enxada', 'Enxada', enxada],
  ['feno', 'Dar feno', feno],
  ['fruta', 'Frutas', fruta],
  ['lagarta', 'Catar', lagarta],
  ['lupa', 'Ver', lupa],
  ['machado', 'Cortar', machado],
  ['mapa', 'Mapa', mapa],
  ['moeda', 'Réis', moeda],
  ['pozinho-sorte', 'Pozinho de boa sorte', pozinhoSorte],
  ['regador', 'Regar', regador],
  ['saco', 'Adubar', saco],
  ['semente', 'Sementes', semente],
  ['seta-direita', 'Próximo', () => arrow(false)],
  ['seta-esquerda', 'Anterior', () => arrow(true)],
  ['sol-nuvem', 'Tempo', solNuvem],
  ['trevo-sorte', 'Trevo da sorte', trevoSorte],
]
