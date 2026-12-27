/**
 * Dish icons redrawn by hand at density 2: the same bowls, pans and plates under every dish, so the recipes read
 * as one set, and the food in each drawn on top.
 */
import type { Icon } from './icons-build'
import { type Pt, ball, box, canvas, leaf, line, nudge, polygonRows, put, tiltedBall, toneOf, speck } from './icon-kit'
import type { Canvas } from './painter'

/** Paints the food inside a vessel's rim: (x, y) the px, (u, v) its place in the opening (-1..1). */
type Fill = (x: number, y: number, u: number, v: number) => void

interface Vessel {
  /** middle of the rim and its half width, the rim's half height (the opening seen from above) and the depth */
  at: Pt
  rx: number
  ry: number
  depth: number
  family: string
  base?: number
  fill: Fill
}

/** A bowl or a pot seen from a little above: a rounded body, a lit rim and the food inside. */
function vessel(c: Canvas, v: Vessel): void {
  const {
    at: [cx, cy],
    rx,
    ry,
    depth,
    family,
    base = 0,
  } = v
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + depth); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const u = (x + 0.5 - cx) / rx
      const below = (y + 0.5 - cy) / depth
      const across = (y + 0.5 - cy) / ry
      const inRim = u * u + across * across <= 1
      const inBody = y + 0.5 >= cy && u * u + below * below <= 1
      if (!inRim && !inBody) continue
      const inner = (u * rx) ** 2 / (rx - 1.8) ** 2 + (across * ry) ** 2 / Math.max(0.5, ry - 1.2) ** 2 <= 1
      if (inRim && inner) v.fill(x, y, u, across)
      else if (inRim) put(c, x, y, family, base + (across < 0 ? 2 : u > 0.4 ? 0 : 1))
      else put(c, x, y, family, toneOf([u, Math.min(1, below), 0.6], x, y, { base, range: 2 }))
    }
  }
}

/** A flat plate under a dish. */
function plate(c: Canvas, cx: number, cy: number, rx: number, ry: number): void {
  ball(c, cx, cy, rx, ry, 'algodao', { base: 0, range: 1, dome: 0.25 })
  ball(c, cx, cy - 0.5, rx * 0.72, ry * 0.62, 'algodao', { base: -1, range: 1, dome: 0.1 })
}

/** Two wisps of steam rising from (x, y). */
function steam(c: Canvas, x: number, y: number): void {
  for (const [dx, h] of [
    [0, 7],
    [5, 5],
  ] as const) {
    for (let k = 0; k < h; k++) {
      const sx = x + dx + Math.round(Math.sin(k * 0.9) * 1.2)
      put(c, sx, y - k, 'algodao', k % 2 ? 1 : 2)
    }
  }
}

function boloFuba(): Canvas {
  const c = canvas()
  plate(c, 16, 25, 15, 4.5)
  // a ring cake: a cylinder with a hole, the crust browner on top, cracks
  const [cx, top, rx, ry, h] = [16, 13, 12, 4.5, 8]
  for (let y = Math.floor(top - ry); y <= top + h + ry; y++) {
    for (let x = cx - rx; x <= cx + rx; x++) {
      const u = (x + 0.5 - cx) / rx
      const vt = (y + 0.5 - top) / ry
      const vb = (y + 0.5 - top - h) / ry
      const onTop = u * u + vt * vt <= 1
      const onSide = y + 0.5 >= top && (y + 0.5 <= top + h || u * u + vb * vb <= 1)
      if (onTop) {
        const hole = (u * rx) ** 2 / 12 + (vt * ry) ** 2 / 3 <= 1
        put(
          c,
          x,
          y,
          hole ? 'madeira-escura' : speck(x, y, 1, 5) ? 'laranja' : 'palha',
          hole ? (vt < 0 ? -3 : -1) : vt < 0 ? 0 : -1,
        )
      } else if (onSide)
        put(c, x, y, 'milho', toneOf([u, 0, 0.8], x, y, { base: -1, range: 2 }) + (speck(x, y, 2, 7) ? -1 : 0))
    }
  }
  line([10, 12], [13, 14], (x, y) => nudge(c, x, y, -1))
  line([20, 11], [22, 13], (x, y) => nudge(c, x, y, -1))
  return c
}

function cafeRapadura(): Canvas {
  const c = canvas()
  // the rapadura block behind and right
  box(c, 18, 18, 11, 7, 4, 'madeira', {
    base: 0,
    texture: (face, x, y) => (face === 'top' ? (speck(x, y, 3, 5) ? 1 : 0) : speck(x, y, 5, 6) ? -1 : 0),
  })
  // an enamel mug: a cylinder, a handle, the coffee's dark top, steam
  const [cx, top, rx, h] = [11, 12, 7, 13]
  for (let a = -1.2; a <= 1.4; a += 0.08) {
    const x = Math.round(cx + rx + 1 + Math.cos(a) * 3.2)
    const y = Math.round(top + 6 + Math.sin(a) * 3.8)
    put(c, x, y, 'agua', a < 0 ? 0 : -2)
  }
  for (let y = top; y <= top + h; y++) {
    for (let x = cx - rx; x <= cx + rx; x++) {
      const u = (x + 0.5 - cx) / rx
      const rimV = (y + 0.5 - top) / 2.2
      const botV = (y + 0.5 - top - h + 2.2) / 2.2
      if (Math.abs(u) > 1 || (y + 0.5 > top + h - 2.2 && u * u + botV * botV > 1)) continue
      if (u * u + rimV * rimV <= 1) {
        const inner = u * u * (rx / (rx - 1.2)) ** 2 + rimV * rimV * 2 <= 1
        put(c, x, y, inner ? 'madeira-escura' : 'algodao', inner ? -3 : 1)
      } else put(c, x, y, 'agua', toneOf([u, 0, 0.8], x, y, { base: 0, range: 2 }))
    }
  }
  for (let x = cx - rx; x <= cx + rx; x++) if (c.px[top + h]?.[x]) put(c, x, top + h, 'algodao', -1)
  steam(c, cx - 2, top - 2)
  return c
}

function caldoMandioca(): Canvas {
  const c = canvas()
  vessel(c, {
    at: [16, 15],
    rx: 14,
    ry: 5,
    depth: 12,
    family: 'terra',
    base: 0,
    fill: (x, y, u, v) => {
      put(c, x, y, 'milho', -1 + (v < -0.3 ? 1 : 0) + (u > 0.5 ? -1 : 0))
      if (speck(x, y, 0, 11)) put(c, x, y, 'grama', 0)
      if (speck(x, y, 4, 17)) put(c, x, y, 'fruta', 0)
    },
  })
  steam(c, 13, 9)
  return c
}

function canjica(): Canvas {
  const c = canvas()
  vessel(c, {
    at: [16, 15],
    rx: 14,
    ry: 5,
    depth: 11,
    family: 'agua',
    base: 0,
    fill: (x, y) => {
      // creamy white kernels, each lit at its top-left, a sprinkle of cinnamon
      const kernel = (x + (y % 2) * 1) % 3
      put(c, x, y, 'algodao', kernel === 0 ? 2 : kernel === 1 ? 1 : -1)
      if (speck(x, y, 2, 9)) put(c, x, y, 'madeira', 0)
    },
  })
  return c
}

function cuscuz(): Canvas {
  const c = canvas()
  plate(c, 16, 25, 15, 4.5)
  // a moulded dome of maize, grainy, its top flattened, a pat of butter melting
  ball(c, 16, 19, 11, 11, 'milho', {
    base: 0,
    range: 2,
    cut: (x, y) => y > 22 || y < 9,
  })
  for (let y = 9; y <= 22; y++)
    for (let x = 5; x <= 27; x++)
      if (speck(x, y, 0, 3) && c.px[y]?.[x]?.[0] === 'milho') nudge(c, x, y, (x + y) % 2 ? 1 : -1)
  for (let x = 7; x <= 25; x++) if (c.px[22]?.[x]) put(c, x, 22, 'milho', -2)
  box(c, 14, 8, 4, 2, 2, 'milho', { base: 2 })
  return c
}

/** Cuscuz with a fried egg slipping down the top of the dome. */
function cuscuzComOvo(): Canvas {
  const c = cuscuz()
  tiltedBall(c, 15, 9.5, 9, 4.2, 0.12, 'algodao', { base: 1, range: 2, shadow: 2 })
  ball(c, 9, 13, 3, 2.6, 'algodao', { base: 0, range: 1, shadow: 1 })
  ball(c, 21.5, 13.5, 2.6, 3, 'algodao', { base: 0, range: 1, shadow: 1 })
  ball(c, 15.5, 8, 4, 3, 'laranja', { base: 1, range: 2, glint: ['algodao', 2] })
  return c
}

/** One slice of raw fish leaning back: o flesh, l its lit top, w a line of fat, s the shaded side. */
const FISH_SLICE = [
  '...lllll.',
  '..loowooo',
  '..lowooos',
  '.loowoows',
  '.lowooows',
  '.loooowos',
  'loowoowos',
  'lowooowos',
  'lowoowos.',
  'loooowos.',
  '.ssssss..',
] as const
const FISH_TONES: Readonly<Record<string, readonly [family: string, tone: number]>> = {
  o: ['laranja', 1],
  l: ['laranja', 3],
  w: ['algodao', 1],
  s: ['laranja', -2],
}

/** Slices of raw fish leaning on each other on a leaf, a little dish of sauce beside them. */
function sashimi(): Canvas {
  const c = canvas()
  plate(c, 16, 22, 15, 6.5)
  leaf(c, [1, 23], [25, 7], 11, 'grama', { base: 0, veins: 4 })
  for (const x of [14, 9, 4]) {
    FISH_SLICE.forEach((row, i) =>
      [...row].forEach((ch, j) => {
        const tone = FISH_TONES[ch]
        if (tone) put(c, x + j, 11 + i, tone[0], tone[1])
      }),
    )
  }
  ball(c, 25.5, 22, 5, 3.4, 'agua', { base: 0, range: 2, shadow: 1 })
  ball(c, 25.5, 21.4, 3.6, 2, 'madeira-escura', { base: -2, range: 1 })
  put(c, 24, 21, 'algodao', 0)
  return c
}

/** An omelette folded in two in its iron pan, corn, carrot and chive showing where it opens. */
function omeleteCaipira(): Canvas {
  const c = canvas()
  line([22, 11], [28, 5], (x, y) => {
    put(c, x - 1, y - 1, 'madeira', 2)
    put(c, x, y - 1, 'madeira', 1)
    put(c, x, y, 'madeira', 0)
    put(c, x + 1, y, 'madeira', -2)
  })
  ball(c, 14, 18.5, 13.5, 10.5, 'ferro', { base: 0, range: 2, dome: 0.4 })
  ball(c, 14, 18, 11.5, 8.6, 'ferro', { base: -3, range: 1, dome: 0.2 })
  // the fold runs across the pan, a little askew, and the open edge is the round one in front
  const fold = (x: number): number => 15.5 - (x - 14) * 0.18
  const half = (dy: number, base: number): void =>
    ball(c, 14, 16.5 + dy, 10.5, 8.2, 'milho', {
      base,
      range: 1,
      dome: 0.4,
      shadow: 1,
      cut: (x, y) => y < fold(x) + dy,
    })
  half(2, -2)
  for (let x = 4; x <= 24; x++) {
    const u = (x + 0.5 - 14) / 10.5
    const y = Math.round(17 + Math.sqrt(Math.max(0, 1 - u * u)) * 8.2)
    const carrot = speck(x, y, 3, 3)
    const chive = speck(x, y, 5, 4)
    put(c, x, y, carrot ? 'laranja' : chive ? 'grama' : 'algodao', carrot || chive ? 1 : 0)
  }
  half(0, 1)
  // toasted where it touched the iron
  for (const [x, y, rx, ry] of [
    [9.5, 18.5, 2.6, 1.4],
    [16, 17, 3, 1.4],
    [14, 21.5, 2.6, 1.2],
  ] as const)
    ball(c, x, y, rx, ry, 'laranja', { base: 0, range: 1, dome: 0.3 })
  for (const [x, y] of [
    [12, 17],
    [19, 19],
    [8, 21],
  ] as const) {
    put(c, x, y, 'grama', -1)
    put(c, x + 1, y, 'grama', 1)
  }
  return c
}

/** A cast-iron pan seen from above a little, with a handle to the right. */
function pan(c: Canvas, fill: Fill): void {
  line([27, 16], [31, 14], (x, y) => {
    put(c, x, y, 'ferro', 0)
    put(c, x, y + 1, 'ferro', -2)
  })
  vessel(c, { at: [15, 16], rx: 13, ry: 6, depth: 9, family: 'ferro', base: 0, fill })
}

function feijaoTropeiro(): Canvas {
  const c = canvas()
  pan(c, (x, y, u, v) => {
    // beans, farofa, crackling and green onion
    const beans = speck(x, y, 7, 3)
    put(c, x, y, beans ? 'terra' : 'palha', beans ? -2 : v < 0 ? 0 : -1)
    if (speck(x, y, 1, 10)) put(c, x, y, 'grama', 0)
    if (speck(x, y, 6, 13)) put(c, x, y, 'fruta', -1)
    if (u > 0.6) nudge(c, x, y, -1)
  })
  return c
}

function galinhada(): Canvas {
  const c = canvas()
  pan(c, (x, y, u) => {
    put(c, x, y, 'milho', (x + y) % 2 ? 0 : 1)
    if (speck(x, y, 3, 9)) put(c, x, y, 'grama', 0)
    if (u > 0.6) nudge(c, x, y, -1)
  })
  // pieces of chicken, browned
  for (const [x, y] of [
    [10, 14],
    [17, 13],
    [14, 18],
    [21, 17],
  ] as const)
    tiltedBall(c, x, y, 3, 2.2, 0.4, 'laranja', { base: -1, range: 2, shadow: 1 })
  return c
}

function moqueca(): Canvas {
  const c = canvas()
  // the clay pot's ear handles
  for (const x of [1, 2, 29, 30]) for (const y of [15, 16]) put(c, x, y, 'madeira-escura', y === 15 ? 0 : -2)
  vessel(c, {
    at: [16, 15],
    rx: 13,
    ry: 5.5,
    depth: 11,
    family: 'madeira-escura',
    base: 0,
    fill: (x, y, u, v) => {
      put(c, x, y, 'laranja', (v < -0.3 ? 1 : 0) + (u > 0.5 ? -1 : 0))
      if (speck(x, y, 5, 12)) put(c, x, y, 'grama', 0)
    },
  })
  // fish pieces and tomato rings in the stew
  for (const [x, y] of [
    [11, 14],
    [19, 13],
  ] as const)
    box(c, x - 2, y, 5, 2, 2, 'algodao', { base: 0 })
  ball(c, 16, 17, 2.5, 1.8, 'fruta', { base: 1, range: 1 })
  put(c, 16, 17, 'fruta', -1)
  return c
}

function ovoCozido(): Canvas {
  const c = canvas()
  // a plate in the shade of the eggs, or their white and its white run together
  ball(c, 16, 23, 15, 5.5, 'algodao', { base: -1, range: 1, dome: 0.25 })
  ball(c, 16, 22.5, 10.8, 3.4, 'algodao', { base: -2, range: 1, dome: 0.1 })
  // one whole, standing behind, and one cut in half: the round yolk is what says egg
  ball(c, 22, 15.5, 6, 6.5, 'algodao', { base: 1, range: 2, shadow: 1 })
  ball(c, 22, 12, 4.8, 6, 'algodao', { base: 1, range: 2 })
  tiltedBall(c, 11, 18.5, 9, 6.6, -0.12, 'algodao', { base: 0, range: 2, shadow: 1 })
  tiltedBall(c, 11, 17.6, 8, 5.4, -0.12, 'algodao', { base: 2, range: 0 })
  ball(c, 11, 17.6, 4.2, 3.5, 'laranja', { base: 1, range: 1, dome: 0.3 })
  ball(c, 11, 17.4, 3.2, 2.6, 'milho', { base: 1, range: 1, dome: 0.4, glint: ['algodao', 2] })
  return c
}

function pamonha(): Canvas {
  const c = canvas()
  // the steamed dough, smooth and round where the husk opens: grains would read as an ear of corn
  tiltedBall(c, 20.5, 14.5, 9, 6.6, -0.4, 'milho', { base: 1, range: 1, dome: 0.8 })
  line([21, 10], [25, 9], (x, y) => put(c, x, y, 'algodao', 1))
  put(c, 26, 10, 'algodao', 1)
  // the parcel of husk, folded, and two strips peeled back from its mouth
  leaf(c, [15, 11], [26, 3], 6, 'grama', { base: 0, veins: 3, shadow: 1 })
  leaf(c, [17, 22], [30, 21], 6, 'grama', { base: -1, veins: 3, shadow: 1 })
  tiltedBall(c, 11, 18.5, 10, 6.6, -0.4, 'grama', { base: 0, range: 2, cut: (x, y) => x - y * 0.4 > 11, shadow: 1 })
  for (const k of [-4, 0, 4]) line([4, 20 + k * 0.9], [16, 15 + k], (x, y) => nudge(c, x, y, -1))
  leaf(c, [5, 21], [1, 27], 4, 'grama', { base: -1 })
  // tied with a strip of straw
  line([10, 12], [14, 25], (x, y) => {
    put(c, x, y, 'palha', 1)
    put(c, x + 1, y, 'palha', -1)
  })
  return c
}

function paoDeQueijo(): Canvas {
  const c = canvas()
  plate(c, 16, 24, 15, 5.5)
  for (const [cx, cy] of [
    [16, 12],
    [10, 15],
    [22, 15],
    [16, 18],
    [10, 21],
    [22, 21],
  ] as const) {
    ball(c, cx, cy, 5.5, 5, 'palha', { base: 0, range: 2, glint: ['algodao', 1], shadow: 2 })
    for (const [dx, dy] of [
      [-2, -2],
      [1, -3],
      [2, 0],
      [-1, 1],
    ] as const)
      put(c, cx + dx, cy + dy, 'laranja', -1)
  }
  return c
}

function peixeFrito(): Canvas {
  const c = canvas()
  plate(c, 16, 21, 15, 6.5)
  // a fried fish, golden and crisp, a wedge of lime
  const tail = polygonRows([
    [21, 17],
    [29, 11],
    [27, 17],
    [29, 23],
  ])
  tail.rows.forEach((r, i) =>
    [...r].forEach((ch, j) => ch === '#' && put(c, tail.at[0] + j, tail.at[1] + i, 'laranja', -1 - (j % 2))),
  )
  tiltedBall(c, 14, 17, 10, 4.5, -0.05, 'laranja', { base: 0, range: 2 })
  for (let y = 13; y < 22; y++)
    for (let x = 5; x < 24; x++) if (speck(x, y, 8, 4) && c.px[y]?.[x]?.[0] === 'laranja') put(c, x, y, 'milho', 0)
  put(c, 7, 15, 'contorno', 0)
  put(c, 7, 14, 'algodao', 2)
  tiltedBall(c, 8, 24, 3.5, 2.5, 0.3, 'grama', { base: 1, range: 2, shadow: 1 })
  return c
}

function queijoDoceLaranja(): Canvas {
  const c = canvas()
  plate(c, 16, 24, 15, 5)
  // a slab of white cheese, small holes, and candied orange on top
  box(c, 5, 15, 17, 8, 5, 'algodao', {
    base: 0,
    top: 'algodao',
    side: 'palha',
    texture: (face, x, y) => (face === 'front' && speck(x, y, 0, 23) ? -2 : 0),
  })
  for (const [x, y] of [
    [12, 10],
    [18, 9],
  ] as const)
    tiltedBall(c, x, y, 4.5, 2.5, -0.2, 'laranja', { base: 1, range: 2, glint: ['algodao', 2], shadow: 1 })
  return c
}

function tutu(): Canvas {
  const c = canvas()
  vessel(c, {
    at: [16, 15],
    rx: 14,
    ry: 5,
    depth: 11,
    family: 'terra',
    base: 1,
    fill: (x, y, u, v) => {
      put(c, x, y, 'terra', -2 + (v < -0.3 ? 1 : 0) + (u > 0.5 ? -1 : 0))
      if (speck(x, y, 2, 10)) put(c, x, y, 'grama', 0)
    },
  })
  // a slice of boiled egg and a sprig of parsley
  ball(c, 12, 14, 3, 2, 'algodao', { base: 1, range: 1 })
  put(c, 12, 14, 'milho', 1)
  put(c, 13, 14, 'milho', 0)
  leaf(c, [18, 15], [22, 12], 3, 'grama', { base: 0 })
  return c
}

function mesaFarta(): Canvas {
  const c = canvas()
  // a checked tablecloth seen from above at an angle, a pot, a plate of bread, a cup
  for (let y = 12; y < 31; y++) {
    for (let x = 0; x < 32; x++) {
      const u = x - 16
      const v = (y - 21) * 1.7
      if (Math.abs(u) + Math.abs(v) > 14.5) continue
      const check = (Math.floor((x + y) / 3) + Math.floor((x - y + 40) / 3)) % 2
      put(c, x, y, check ? 'fruta' : 'algodao', (check ? 0 : -1) + (u + v > 6 ? -1 : 0))
    }
  }
  vessel(c, {
    at: [10, 13],
    rx: 7,
    ry: 2.5,
    depth: 7,
    family: 'madeira-escura',
    base: 0,
    fill: (x, y) => put(c, x, y, 'terra', -1 + (speck(x, y, 0, 5) ? 1 : 0)),
  })
  steam(c, 8, 9)
  plate(c, 21, 22, 7, 2.5)
  for (const [x, y] of [
    [19, 20],
    [23, 20],
    [21, 18],
  ] as const)
    ball(c, x, y, 2.6, 2.4, 'palha', { base: 0, range: 2, shadow: 1 })
  return c
}

export const ICONS: readonly Icon[] = [
  // the wood stove's dishes (#803): the icon's id is the item's
  ['sashimi', 'Sashimi', sashimi],
  ['pamonha', 'Pamonha', pamonha],
  ['peixe-frito', 'Peixe frito', peixeFrito],
  ['moqueca', 'Moqueca', moqueca],
  ['ovo-cozido', 'Ovo cozido', ovoCozido],
  ['cuscuz-com-ovo', 'Cuscuz com ovo', cuscuzComOvo],
  ['omelete-caipira', 'Omelete caipira', omeleteCaipira],
  ['bolo-de-fuba', 'Bolo de fubá', boloFuba],
  // dishes no recipe uses yet
  ['prato-caldo-de-mandioca', 'Caldo de mandioca', caldoMandioca],
  ['prato-tutu-de-feijao', 'Tutu de feijão', tutu],
  ['prato-canjica', 'Canjica', canjica],
  ['prato-pao-de-queijo', 'Pão de queijo', paoDeQueijo],
  ['prato-feijao-tropeiro', 'Feijão tropeiro', feijaoTropeiro],
  ['prato-galinhada', 'Galinhada', galinhada],
  ['prato-cafe-com-rapadura', 'Café com rapadura', cafeRapadura],
  ['prato-queijo-com-doce-de-laranja', 'Queijo com doce de laranja', queijoDoceLaranja],
  ['prato-mesa-farta', 'Mesa farta', mesaFarta],
]
