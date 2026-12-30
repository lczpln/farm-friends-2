/**
 * The animated stickers of the reactions a player sends over their farmer's head: one sheet, one cycle a reaction,
 * drawn frame by frame (atelier's "poses"), so nothing is resampled and the light never turns with the drawing.
 * Usage: pnpm exec tsx tools/item-art/reacoes.ts (their icons: tools/item-art/icons-build.ts reacoes)
 */
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { isMain } from '../lib/cli'
import { ART_DIR, JSON_INDENT } from '../lib/paths'
import { type JsonValue, pyJson } from '../lib/pyJson'
import { ball, canvas, castShadow, type Pt, put, toneOf, tube } from './icon-kit'
import type { Icon } from './icons-build'
import { type Canvas } from './painter'

const SHEET_ID = 'reacoes'
/** A frame, in art px: the sticker and the room its loose bits fly in. */
const FRAME = { width: 60, height: 66 } as const
/** The middle of the sticker at rest. */
const MIDDLE = { x: 30, y: 42 } as const
/** Round every drawing: an ink line, then the paper left by the scissors. */
const EDGE = { ink: 1, paper: 3 } as const
const INK = ['contorno', 0] as const
const PAPER = ['algodao', 2] as const
const PAPER_SHADE = ['algodao', 0] as const

const RADIANS = Math.PI / 180
const EMPTY = '.'
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!$%&*+/:;<=>?@^~'

interface Reaction {
  id: string
  /** How long each frame shows (ms), one a drawing. */
  durations: readonly number[]
  loop: boolean
  draw: (frame: number) => Canvas
}

const blank = (): Canvas => canvas(FRAME.width, FRAME.height)

/** Whether something is painted within `reach` px. */
function isNear(c: Canvas, x: number, y: number, reach: number): boolean {
  for (let dy = -reach; dy <= reach; dy++) {
    for (let dx = -reach; dx <= reach; dx++) {
      if (dx * dx + dy * dy > reach * reach + 1) continue
      if (c.contains(x + dx, y + dy) && c.px[y + dy]![x + dx]) return true
    }
  }
  return false
}

/** The drawing cut out as a sticker, with `loose` bits flying over it. */
function sticker(drawing: Canvas, loose?: Canvas): Canvas {
  const out = blank()
  for (let y = 0; y < FRAME.height; y++) {
    for (let x = 0; x < FRAME.width; x++) {
      const painted = loose?.px[y]![x] ?? drawing.px[y]![x]
      // Off the paper the engine draws the line round a loose bit; over it, this does.
      const isPaper = isNear(drawing, x, y, EDGE.paper)
      if (painted) out.px[y]![x] = painted
      else if (isPaper && loose && isNear(loose, x, y, EDGE.ink)) put(out, x, y, ...INK)
      else if (isNear(drawing, x, y, EDGE.ink)) put(out, x, y, ...INK)
      else if (isPaper) {
        const isLowerRight = !isNear(drawing, x + 1, y + 1, EDGE.paper)
        const [family, tone] = isLowerRight ? PAPER_SHADE : PAPER
        put(out, x, y, family, tone)
      }
    }
  }
  return out
}

/** How a drawing leaves its function: cut out as a sticker, or as it is (its icon). */
type Cut = typeof sticker
const uncut: Cut = (drawing) => drawing

/** A point given from a pivot, turned clockwise about it. */
function turned(pivot: Pt, [x, y]: Pt, degrees: number): Pt {
  const cos = Math.cos(degrees * RADIANS)
  const sin = Math.sin(degrees * RADIANS)
  return [pivot[0] + x * cos - y * sin, pivot[1] + x * sin + y * cos]
}

/* Oi: an open hand that waves from the wrist. */

const WAVE_DEGREES = [0, -15, -24, -15, 0, 14, 22, 14] as const
/** Fingers from the wrist (art px): knuckle, tip and how thick. */
const FINGERS: readonly (readonly [knuckle: Pt, tip: Pt, radius: number])[] = [
  [[-6, -13], [-9.5, -21.5], 2.3],
  [[-2, -15], [-3.4, -25.5], 2.5],
  [[2.4, -15], [3.2, -25.5], 2.5],
  [[6.2, -13], [9.2, -21.5], 2.3],
]
const THUMB = [[5, -6], [13, -12], 2.6] as const satisfies readonly [Pt, Pt, number]

function hand(frame: number, cut: Cut = sticker): Canvas {
  const c = blank()
  const wrist: Pt = [MIDDLE.x - 1, MIDDLE.y + 14]
  const degrees = WAVE_DEGREES[frame]!
  const at = (p: Pt): Pt => turned(wrist, p, degrees)
  const finger = (a: Pt, b: Pt, radius: number): void => {
    tube(c, at(a), at(b), radius, radius, 'palha', { round: true, base: 1, range: 1, dither: false })
  }
  for (const [knuckle, tip, radius] of FINGERS) finger(knuckle, tip, radius)
  const palm = at([0, -8.5])
  ball(c, palm[0], palm[1], 8.6, 8.2, 'palha', { base: 1, range: 1, dome: 0.5, dither: false })
  finger(...THUMB)
  // The dark gaps that keep the four fingers apart, and the crease of the palm.
  for (let i = 1; i < FINGERS.length; i++) {
    const [left, right] = [FINGERS[i - 1]!, FINGERS[i]!]
    const gap = (k: 0 | 1): Pt => [(left[k][0] + right[k][0]) / 2, Math.max(left[k][1], right[k][1])]
    const [low, high] = [at(gap(0)), at(gap(1))]
    for (let t = 0; t <= 1; t += 0.1)
      put(c, low[0] + (high[0] - low[0]) * t - 0.5, low[1] + (high[1] - low[1]) * t - 0.5, 'palha', -3)
  }
  for (let x = -4; x <= 3; x++) {
    const [cx, cy] = at([x, -8 + Math.abs(x + 1) * 0.35])
    put(c, cx, cy, 'palha', -1)
  }
  return cut(c)
}

/* Valeu: a heart that beats twice, and little ones that rise from it. */

const HEART_SIZES = [1, 1.16, 1.02, 1.24, 1.12, 1.04, 1, 1, 1, 1] as const
const HEART_RADIUS = 12
const SMALL_HEARTS: readonly { x: number; from: number }[] = [
  { x: -18, from: 2 },
  { x: 17, from: 4 },
]
const SMALL_HEART = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'] as const
const TINY_HEART = ['.#.#.', '#####', '.###.', '..#..'] as const
const HEART_RISE = { step: 3, lasts: 6 } as const

function heartShape(c: Canvas, cx: number, cy: number, radius: number): void {
  // The curve x² + (y - √|x|)² = 1, lit as a dome.
  const inside = (x: number, y: number): boolean => {
    const u = (x + 0.5 - cx) / radius
    const v = -(y + 0.5 - cy) / radius
    return u * u + (v * 1.2 + 0.18 - 0.8 * Math.sqrt(Math.abs(u))) ** 2 <= 1
  }
  for (let y = Math.floor(cy - radius * 1.3); y <= cy + radius * 1.3; y++) {
    for (let x = Math.floor(cx - radius * 1.3); x <= cx + radius * 1.3; x++) {
      if (!inside(x, y)) continue
      const u = (x + 0.5 - cx) / radius
      const v = (y + 0.5 - cy) / radius
      put(
        c,
        x,
        y,
        'fruta',
        toneOf([u, v, Math.sqrt(Math.max(0, 1 - u * u - v * v))], x, y, { range: 2, dither: false }),
      )
    }
  }
}

function heart(frame: number, cut: Cut = sticker): Canvas {
  const c = blank()
  const radius = HEART_RADIUS * HEART_SIZES[frame]!
  heartShape(c, MIDDLE.x, MIDDLE.y, radius)
  const [gx, gy] = [Math.round(MIDDLE.x - radius * 0.52), Math.round(MIDDLE.y - radius * 0.5)]
  for (const [dx, dy] of [
    [0, 0],
    [1, 0],
    [0, 1],
    [2, -1],
    [1, -1],
  ] as const)
    put(c, gx + dx, gy + dy, 'algodao', 3)
  const loose = blank()
  for (const small of SMALL_HEARTS) {
    const age = frame - small.from
    if (age < 0 || age >= HEART_RISE.lasts) continue
    const rows = age === 0 || age === HEART_RISE.lasts - 1 ? TINY_HEART : SMALL_HEART
    const left = MIDDLE.x + small.x + (age % 4 < 2 ? 0 : 1) - Math.floor(rows[0]!.length / 2)
    loose.stamp(rows, left, MIDDLE.y - 4 - age * HEART_RISE.step, 'fruta', { base: 1, light: 1, dark: 1, shadow: 0 })
  }
  return cut(c, loose)
}

/* Kkk: a sunflower that laughs until it cries. */

const LAUGH: readonly { lift: number; mouth: number; tilt: number }[] = [
  { lift: 0, mouth: 5, tilt: -8 },
  { lift: 2, mouth: 7, tilt: -8 },
  { lift: 0, mouth: 5, tilt: 0 },
  { lift: 0, mouth: 5, tilt: 8 },
  { lift: 2, mouth: 7, tilt: 8 },
  { lift: 0, mouth: 5, tilt: 0 },
]
const PETALS = 12
const TEETH = ['algodao', 3] as const
const TONGUE = ['fruta', 1] as const
/** From the middle to where a petal's round tip begins (art px). */
const PETAL_REACH = 14.5

function sunflower(frame: number, cut: Cut = sticker, petal = PETAL_REACH): Canvas {
  const { lift, mouth, tilt } = LAUGH[frame]!
  const c = blank()
  const middle: Pt = [MIDDLE.x, MIDDLE.y - lift]
  for (let i = 0; i < PETALS; i++) {
    const angle = (360 / PETALS) * i + tilt
    const a = turned(middle, [0, -8], angle)
    const b = turned(middle, [0, -petal], angle)
    tube(c, a, b, 4, 2.2, 'laranja', { round: true, base: i % 2 ? 1 : 0, range: 1, dither: false })
  }
  const face = new Set<string>()
  ball(c, middle[0], middle[1], 11, 11, 'milho', { base: 1, range: 1, dome: 0.25, dither: false })
  for (let y = -11; y < 11; y++)
    for (let x = -11; x < 11; x++)
      if ((x + 0.5) ** 2 + (y + 0.5) ** 2 <= 121) face.add(`${middle[0] + x},${middle[1] + y}`)
  castShadow(c, face, 2)
  const at = (x: number, y: number): Pt => turned(middle, [x, y], tilt / 2)
  const ink = (x: number, y: number): void => put(c, ...at(x, y), 'contorno', 0)
  // Eyes shut by the laugh.
  for (const side of [-5.5, 4.5])
    for (const [x, y] of [
      [-2, 0],
      [-2, -1],
      [-1, -2],
      [0, -2],
      [1, -2],
      [2, -1],
      [2, 0],
    ] as const)
      ink(side + x, y - 2)
  for (let y = 0; y < mouth; y++) {
    const half = Math.round(6 * Math.sqrt(1 - (y / mouth) ** 2))
    for (let x = -half; x < half; x++) {
      const isTeeth = y === 0 && Math.abs(x + 0.5) < half - 1
      const isTongue = y >= mouth - 3 && Math.abs(x + 0.5) < half - 1
      const [family, tone] = isTeeth ? TEETH : isTongue ? TONGUE : INK
      put(c, ...at(x, y + 1), family, tone)
    }
  }
  const loose = blank()
  const fall = frame % 3
  for (const side of [-1, 1]) {
    const x = middle[0] + side * (12 + fall * 2.5)
    const y = middle[1] - 1 + fall * fall * 2
    ball(loose, x, y, 2.2, 2.8, 'agua-brilho', { base: 0, range: 1, dither: false })
    ball(loose, x, y + 0.6, 1.6, 2, 'diamante', { base: 1, range: 1, dither: false })
  }
  return cut(c, loose)
}

/* Eita: a start that bursts open, shakes and jolts once more. */

const START: readonly { size: number; shake: number; mark: number }[] = [
  { size: 0.55, shake: 0, mark: 0.5 },
  { size: 1.12, shake: 0, mark: 1.2 },
  { size: 0.94, shake: 0, mark: 0.95 },
  { size: 1.04, shake: -2, mark: 1.05 },
  { size: 1, shake: 2, mark: 1 },
  { size: 1, shake: 0, mark: 1 },
  { size: 0.92, shake: 0, mark: 0.9 },
  { size: 1.08, shake: 0, mark: 1.12 },
  { size: 1.02, shake: -1, mark: 1.05 },
  { size: 1, shake: 1, mark: 1 },
  { size: 1, shake: 0, mark: 1 },
]
const SPIKES = 10

function start(frame: number, cut: Cut = sticker, scale = 1): Canvas {
  const { shake, ...at } = START[frame]!
  const [size, mark] = [at.size * scale, at.mark * scale]
  const c = blank()
  const middle: Pt = [MIDDLE.x + shake, MIDDLE.y]
  const burst = (outer: number, inner: number, family: string, tone: number): void => {
    for (let y = 0; y < FRAME.height; y++) {
      for (let x = 0; x < FRAME.width; x++) {
        const [dx, dy] = [x + 0.5 - middle[0], y + 0.5 - middle[1]]
        const turn = ((Math.atan2(dx, -dy) / (2 * Math.PI)) * SPIKES + SPIKES) % 1
        const toSpike = Math.abs(turn - 0.5) * 2
        if (Math.hypot(dx, dy) <= inner + (outer - inner) * toSpike ** 1.4) put(c, x, y, family, tone)
      }
    }
  }
  burst(17.5 * size, 11 * size, 'laranja', -1)
  burst(14.5 * size, 9.5 * size, 'milho', 0)
  burst(11.5 * size, 7.5 * size, 'milho', 1)
  const height = 13 * mark
  const top = middle[1] - 10 * mark
  tube(c, [middle[0], top], [middle[0], top + height], 3.6 * mark, 2 * mark, 'fruta', {
    base: -1,
    range: 1,
    dither: false,
  })
  ball(c, middle[0], top + height + 4.4 * mark, 2.8 * mark, 2.8 * mark, 'fruta', { base: -1, range: 1, dither: false })
  return cut(c)
}

/* Festa: a party popper that holds its breath and goes off. */

const POP_FRAME = 3
const SECOND_POP_FRAME = 9
const RIM = ['fruta', 2] as const
const HOLLOW = ['telhado', -3] as const
/** How far the popper gives along its own line, frame by frame: drawn in, then kicked back. */
const KICK = [0, -1, -2, 3, 2, 1, 0, 0, -1, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0] as const
const CONFETTI_COLOURS = ['milho', 'diamante', 'grama', 'fruta', 'uva', 'laranja'] as const
/** Each bit's speed as it leaves the mouth (art px a frame) and what pulls it down. */
const CONFETTI: readonly Pt[] = [
  [-1.2, -8.2],
  [2, -8],
  [4.2, -6],
  [5, -3],
  [-4.2, -7.4],
  [1, -5.6],
  [3.2, -3.8],
  [-6.4, -8],
  [-2.6, -5],
  [-8.4, -6.2],
  [0.2, -9.4],
  [-6, -5],
]
const CONFETTI_PULL = { drag: 0.66, fall: 0.62 } as const

interface Burst {
  bits: readonly Pt[]
  /** The first bit goes out at this age (frames), the last one so many later. */
  goes: { from: number; over: number }
}
const FIRST_BURST: Burst = { bits: CONFETTI, goes: { from: 6, over: 5 } }
/** A smaller one follows, so the popper never stands there empty (critic). */
const SECOND_BURST: Burst = {
  bits: CONFETTI.slice(0, 7).map(([vx, vy]) => [vx * 0.8, vy * 0.85]),
  goes: { from: 5, over: 5 },
}

/** One burst of confetti: it flies out of the mouth, opens, falls and goes out bit by bit. */
function confetti(c: Canvas, mouth: Pt, age: number, { bits, goes }: Burst): void {
  if (age < 0) return
  const { drag, fall } = CONFETTI_PULL
  const travelled = ((1 - drag ** (age + 1)) / (1 - drag)) * 0.9
  bits.forEach(([vx, vy], i) => {
    const x = Math.round(mouth[0] + vx * travelled)
    const y = Math.round(mouth[1] + vy * travelled + fall * age * age * 0.5)
    const left = goes.from + ((i * 5) % bits.length) * (goes.over / bits.length) - age
    if (left <= 0) return
    const family = CONFETTI_COLOURS[i % CONFETTI_COLOURS.length]!
    // It shrinks to a speck before it goes.
    const isSpeck = left <= 1
    const isEdgeOn = isSpeck || (age + i) % 3 === 0
    for (let dy = 0; dy < (isEdgeOn ? 1 : 3); dy++)
      for (let dx = 0; dx < (isSpeck ? 2 : 3); dx++)
        if (x + dx > 0 && x + dx < FRAME.width - 1 && y + dy > 0 && y + dy < FRAME.height - 1)
          put(c, x + dx, y + dy, family, dy === 0 && !isSpeck ? 2 : 1)
  })
}

function popper(frame: number, cut: Cut = sticker): Canvas {
  const c = blank()
  const kick = KICK[frame]!
  // Its line runs up and to the right; the foot stays at the lower left.
  const foot: Pt = [MIDDLE.x - 13 - Math.max(0, kick), MIDDLE.y + 13 + Math.max(0, kick)]
  const reach = 17 + Math.min(0, kick) * 1.5
  const mouth: Pt = [foot[0] + reach, foot[1] - reach]
  tube(c, foot, mouth, 1.2, 8, 'fruta', { base: 0, range: 2, dither: false }, (x, y, t) => {
    if (t % 0.36 > 0.22)
      put(
        c,
        x,
        y,
        'milho',
        toneOf(
          [x - (foot[0] + t * reach), y - (foot[1] - t * reach), 6].map((v) => v / 10) as [number, number, number],
          x,
          y,
          { base: 1, range: 1, dither: false },
        ),
      )
  })
  // The open mouth: a dark oval across the line, with its lit rim.
  for (let y = -9; y <= 9; y++) {
    for (let x = -9; x <= 9; x++) {
      const along = (x - y) / Math.SQRT2
      const across = (x + y) / Math.SQRT2
      const d = (along / 3.4) ** 2 + (across / 8.4) ** 2
      if (d > 1) continue
      const [family, tone] = d > 0.55 ? RIM : HOLLOW
      put(c, mouth[0] + x, mouth[1] + y, family, tone)
    }
  }
  const loose = blank()
  confetti(loose, mouth, frame - POP_FRAME, FIRST_BURST)
  confetti(loose, mouth, frame - SECOND_POP_FRAME, SECOND_BURST)
  return cut(c, loose)
}

export const REACTIONS: readonly Reaction[] = [
  { id: 'oi', durations: WAVE_DEGREES.map(() => 75), loop: true, draw: (frame) => hand(frame) },
  { id: 'valeu', durations: [160, 90, 80, 120, 80, 80, 100, 100, 100, 100], loop: true, draw: (frame) => heart(frame) },
  { id: 'kkk', durations: LAUGH.map(() => 90), loop: true, draw: (frame) => sunflower(frame) },
  { id: 'eita', durations: [50, 80, 70, 60, 60, 380, 70, 90, 60, 60, 400], loop: false, draw: (frame) => start(frame) },
  {
    id: 'festa',
    durations: [160, 90, 140, 60, 70, 80, 80, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 90, 240],
    loop: false,
    draw: (frame) => popper(frame),
  },
]

/** The same drawing in the 32 px of an icon, with no paper round it. */
function onIcon(drawing: Canvas): Canvas {
  const icon = canvas()
  const painted = drawing.px.flatMap((row, y) => row.flatMap((p, x) => (p ? [{ x, y, p }] : [])))
  const from = (axis: 'x' | 'y', cell: number): number => {
    const places = painted.map((each) => each[axis])
    return Math.floor((Math.min(...places) + Math.max(...places) + 1 - cell) / 2)
  }
  const [left, top] = [from('x', icon.W), from('y', icon.H)]
  for (const { x, y, p } of painted) if (icon.contains(x - left, y - top)) icon.px[y - top]![x - left] = p
  return icon
}

const ICON_PETAL_REACH = 12.4
const ICON_START_SCALE = 0.84

/** The bubble that opens the reactions: a balloon that says a heart. */
function balloon(): Canvas {
  const c = canvas()
  ball(c, 16, 13, 13.5, 10.5, 'algodao', { base: 1, range: 1, dome: 0.4, dither: false })
  const tail = ['######', '#####.', '####..', '###...', '#.....'] as const
  c.stamp(tail, 8, 21, 'algodao', { base: 0, light: 0, dark: 1, shadow: 0 })
  heartShape(c, 16, 13.5, 6.8)
  return c
}

export const ICONS: readonly Icon[] = [
  ['reagir', 'Reagir', balloon],
  ['reacao-oi', 'Oi', () => onIcon(hand(0, uncut))],
  ['reacao-valeu', 'Valeu', () => onIcon(heart(0, uncut))],
  ['reacao-kkk', 'Kkk', () => onIcon(sunflower(2, uncut, ICON_PETAL_REACH))],
  ['reacao-eita', 'Eita', () => onIcon(start(START.length - 1, uncut, ICON_START_SCALE))],
  ['reacao-festa', 'Festa', () => onIcon(popper(0, uncut))],
]

/** The rows of every frame, with one legend for the sheet. */
function sheet(): JsonValue {
  const letters = new Map<string, string>()
  const letterOf = (family: string, tone: number): string => {
    const colour = `@${family}${tone ? (tone > 0 ? `+${tone}` : String(tone)) : ''}`
    if (!letters.has(colour)) letters.set(colour, LETTERS[letters.size] ?? tooManyTones())
    return letters.get(colour)!
  }
  const poses = new Map<string, JsonValue>()
  const cycles = new Map<string, JsonValue>()
  for (const { id, durations, loop, draw } of REACTIONS) {
    const names = durations.map((_, frame) => `${id}-${frame + 1}`)
    names.forEach((name, frame) => {
      const rows = draw(frame).px.map((row) => row.map((p) => (p ? letterOf(p[0], p[1]) : EMPTY)).join(''))
      poses.set(name, { pixels: { rows }, pivot: [MIDDLE.x, FRAME.height - 1] })
    })
    cycles.set(id, { durations: [...durations], loop, down: names })
  }
  return new Map<string, JsonValue>([
    ['id', SHEET_ID],
    ['label', 'Reações'],
    ['note', 'Animated stickers shown over a farmer. Written by tools/item-art/reacoes.ts: redraw there.'],
    ['legend', new Map([...letters].map(([colour, letter]) => [letter, colour]))],
    ['shade', false],
    ['outline', { place: 'outside' }],
    ['poses', poses],
    ['cycles', cycles],
  ])
}

function tooManyTones(): never {
  throw new Error('reacoes: more tones than legend letters')
}

if (isMain(import.meta.url)) {
  writeFileSync(join(ART_DIR, 'characters', `${SHEET_ID}.json`), pyJson(sheet(), JSON_INDENT) + '\n')
  console.log(SHEET_ID, REACTIONS.length, 'cycles')
}
