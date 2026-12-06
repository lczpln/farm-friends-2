/**
 * A tiny pixel painter for small plants and items: stamps (hand-drawn shapes) laid back to front, each shaded as its
 * own lump by the project's light (upper left), with a contact shadow where a front stamp overlaps a back one.
 * Output: rows + legend for a drawn part ("pixels") of asset-atelier, toned by hand (shade small or false).
 *
 * A stamp is rows of characters: '.' empty, '#' body, '|' a line drawn one tone darker (a rib, a crease), '+' a
 * forced highlight, '-' a forced shadow, '=' body that keeps the base tone (no light), digits 0-7 an absolute tone
 * step (-4..+3 as 0..7) for hand-toned spots.
 */
import { ART_DENSITY } from '../lib/paths'
import { pyRound } from '../lib/pyFormat'

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!$%&*+/:;<=>?@^_~'
const EMPTY = '.'
const MIN_TONE = -4
const MAX_TONE = 3
const DIGIT_TONE_OFFSET = 4 // '0' is tone -4
const LINE_STEP = 1 // '|'
const FORCED_STEP = 2 // '+' and '-'
/**
 * Art pixels per drawing pixel: the generators place stamps on a grid of drawing pixels, and each is laid
 * SCALE x SCALE art px, lit on the finer grid (the lit rim, the dark rim and the contact shadow one art px wide).
 */
const SCALE = ART_DENSITY
/** A canvas drawn directly in art pixels (a drawing made by hand at the project's density): one art px a pixel. */
export const ART_PIXELS = 1
/** the glint: lit stamps of at least this many art px a side, at this share of their height and width */
const GLINT_MIN_SIZE = 6
const GLINT_AT = [0.28, 0.3] as const
/** owner of a pixel already darkened by a contact shadow (shaded once) */
const SHADED_ONCE = -2

/** A painted pixel: palette family and tone step. */
export type Pixel = readonly [family: string, tone: number]
/** Rows of a drawing and its legend (letter -> "@family+tone"), in first-use order. */
export type Drawing = [rows: string[], legend: Map<string, string>]

export interface StampOptions {
  /** tone of the body (-4..3) */
  base?: number
  /** steps on the lit edge */
  light?: number
  /** steps on the shaded edge */
  dark?: number
  /** mirror the stamp left to right */
  flip?: boolean
  /** contact shadow it casts on what is behind */
  shadow?: number
  /** steps from top (+) to bottom (-) over its height */
  grad?: number
  /** tone step for the lit rim only (default light) */
  rim?: number
}

const clampTone = (t: number): number => Math.max(MIN_TONE, Math.min(MAX_TONE, t))
const isDigit = (c: string): boolean => c >= '0' && c <= '9'

/** Rows of a drawing blown up s x s (a drawing typed by hand, laid on the finer grid). */
export const blow = (rows: readonly string[], s = SCALE): string[] =>
  rows.flatMap((r) => new Array<string>(s).fill([...r].map((c) => c.repeat(s)).join('')))

export class Canvas {
  /** the art pixels (W x H) */
  px: (Pixel | undefined)[][]
  readonly owner: number[][]
  n = 0
  /** art pixels: the drawing pixels (w x h, what the generators place things by) times SCALE */
  readonly W: number
  readonly H: number

  /**
   * Above one art px a drawing px, the finer pixels are also spent on light: a soft second ring inside the lit and
   * shaded rims (whole tones on strongly lit stamps, a checker on the others) and a glint on round lit lumps.
   */
  readonly detail: boolean

  constructor(
    readonly w: number,
    readonly h: number,
    /** art px per drawing px: the project's density, or ART_PIXELS for a canvas drawn in art px */
    readonly scale: number = SCALE,
  ) {
    this.W = w * scale
    this.H = h * scale
    this.detail = scale > 1
    this.px = Array.from({ length: this.H }, () => new Array<Pixel | undefined>(this.W).fill(undefined))
    this.owner = Array.from({ length: this.H }, () => new Array<number>(this.W).fill(-1))
  }

  /** Lays a stamp with its top-left at (x, y). */
  stamp(stampRows: readonly string[], x0: number, y0: number, family: string, options: StampOptions = {}): this {
    const { base = 0, light = 1, dark = 1, flip = false, shadow = 1, grad = 0, rim } = options
    const flipped = blow(flip ? stampRows.map((r) => [...r].reverse().join('')) : stampRows, this.scale)
    const x = x0 * this.scale
    const y = y0 * this.scale
    const h = flipped.length
    const w = Math.max(...flipped.map((r) => r.length))
    const rows = flipped.map((r) => r.padEnd(w, EMPTY))
    const inside = (i: number, j: number): boolean => i >= 0 && i < h && j >= 0 && j < w && rows[i]![j] !== EMPTY
    const sid = this.n++
    for (let i = 0; i < h; i++) {
      for (let j = 0; j < w; j++) {
        const c = rows[i]![j]!
        if (c === EMPTY) continue
        const X = x + j
        const Y = y + i
        if (!this.contains(X, Y)) continue
        let t: number
        if (isDigit(c)) t = Number(c) - DIGIT_TONE_OFFSET
        else {
          t = base
          if (c !== '=') {
            const lit = !inside(i - 1, j) || !inside(i, j - 1)
            const shade = !inside(i + 1, j) || !inside(i, j + 1)
            if (lit && !shade) t += rim ?? light
            else if (shade && !lit) t -= dark
            else if (this.detail && c === '#') t += innerRing(inside, i, j, X + Y, light, dark)
            if (grad && h > 1) t += pyRound(grad * (0.5 - i / (h - 1)))
          }
          if (c === '|') t -= LINE_STEP
          if (c === '+') t += FORCED_STEP
          if (c === '-') t -= FORCED_STEP
        }
        this.px[Y]![X] = [family, clampTone(t)]
        this.owner[Y]![X] = sid
      }
    }
    if (this.detail && light >= 2 && h >= GLINT_MIN_SIZE && w >= GLINT_MIN_SIZE) this.glint(rows, x, y, inside)
    // contact shadow on what was there before, just below and right of this stamp
    if (shadow) {
      for (let i = 0; i < h; i++) {
        for (let j = 0; j < w; j++) {
          if (rows[i]![j] === EMPTY) continue
          for (const [di, dj] of [
            [1, 0],
            [0, 1],
            [1, 1],
          ] as const) {
            if (inside(i + di, j + dj)) continue
            const Y = y + i + di
            const X = x + j + dj
            const under = this.contains(X, Y) ? this.px[Y]![X] : undefined
            if (under && this.owner[Y]![X]! < sid) {
              this.px[Y]![X] = [under[0], Math.max(MIN_TONE, under[1] - shadow)]
              this.owner[Y]![X] = SHADED_ONCE
            }
          }
        }
      }
    }
    return this
  }

  /** One drawing pixel: scale x scale art px of one tone. */
  dot(x: number, y: number, family: string, tone: number): this {
    for (let Y = y * this.scale; Y < (y + 1) * this.scale; Y++) {
      for (let X = x * this.scale; X < (x + 1) * this.scale; X++) {
        if (!this.contains(X, Y)) continue
        this.px[Y]![X] = [family, tone]
        this.owner[Y]![X] = this.n
      }
    }
    this.n++
    return this
  }

  /** What lies at a drawing pixel (its top-left art px), as the generators read the canvas. */
  at(x: number, y: number): Pixel | undefined {
    const X = x * this.scale
    const Y = y * this.scale
    return this.contains(X, Y) ? this.px[Y]![X] : undefined
  }

  /** A glint on a round lit lump (fruit, bead, bottle): two body pixels near its top left a tone lighter. */
  private glint(rows: readonly string[], x: number, y: number, inside: (i: number, j: number) => boolean): void {
    const gi = pyRound(rows.length * GLINT_AT[0])
    const gj = pyRound(Math.max(...rows.map((r) => r.length)) * GLINT_AT[1])
    for (const dj of [0, 1]) {
      const p = this.contains(x + gj + dj, y + gi) ? this.px[y + gi]![x + gj + dj] : undefined
      if (inside(gi, gj + dj) && rows[gi]![gj + dj] === '#' && p)
        this.px[y + gi]![x + gj + dj] = [p[0], clampTone(p[1] + 1)]
    }
  }

  /** Trimmed rows and legend: empty rows on top and the same number of empty columns on both sides go. */
  rows(): Drawing {
    const [full, legend] = grid(this)
    const out = [...full]
    // trim empty columns/rows (keep the bottom row: the foot)
    while (out.length && /^\.*$/.test(out[0]!)) out.shift()
    const cols: number[] = []
    for (let j = 0; j < this.W; j++) if (out.some((r) => r[j] !== EMPTY)) cols.push(j)
    if (cols.length) {
      const cut = Math.min(cols[0]!, this.W - 1 - cols[cols.length - 1]!) // the middle column stays the foot
      return [out.map((r) => r.slice(cut, this.W - cut)), legend]
    }
    return [out, legend]
  }

  contains(x: number, y: number): boolean {
    return x >= 0 && x < this.W && y >= 0 && y < this.H
  }
}

/**
 * The soft second ring of a body pixel (DETAIL): a step lighter two px inside the lit edge, darker inside the shaded
 * one; on a stamp lit or shaded by one step only, every other pixel (a checker), so the ring reads as a soft blend.
 */
function innerRing(
  inside: (i: number, j: number) => boolean,
  i: number,
  j: number,
  parity: number,
  light: number,
  dark: number,
): number {
  const lit2 = !inside(i - 2, j) || !inside(i, j - 2)
  const shade2 = !inside(i + 2, j) || !inside(i, j + 2)
  const soft = parity % 2 === 0
  if (lit2 && !shade2 && light && (light >= 2 || soft)) return 1
  if (shade2 && !lit2 && dark && (dark >= 2 || soft)) return -1
  return 0
}

function pixelKey([family, tone]: Pixel): string {
  return `@${family}${tone ? (tone > 0 ? `+${tone}` : String(tone)) : ''}`
}

/** Full rows (no trimming) and a legend: for icons, whose cell is fixed. */
export function grid(cv: Canvas): Drawing {
  const legend = new Map<string, string>()
  const letterOf = new Map<string, string>()
  const out = cv.px.map((row) =>
    row
      .map((p) => {
        if (!p) return EMPTY
        const key = pixelKey(p)
        let letter = letterOf.get(key)
        if (letter === undefined) {
          letter = LETTERS[letterOf.size]
          if (letter === undefined) throw new Error('painter: more tones than legend letters')
          letterOf.set(key, letter)
          legend.set(letter, key)
        }
        return letter
      })
      .join(''),
  )
  return [out, legend]
}

/** Moves the drawing to the middle of the canvas. */
export function center(cv: Canvas): Canvas {
  const ys: number[] = []
  for (let y = 0; y < cv.H; y++) if (cv.px[y]!.some(Boolean)) ys.push(y)
  const xs: number[] = []
  for (let x = 0; x < cv.W; x++) if (cv.px.some((row) => row[x])) xs.push(x)
  if (!xs.length) return cv
  const w = xs[xs.length - 1]! - xs[0]! + 1
  const h = ys[ys.length - 1]! - ys[0]! + 1
  const dx = Math.floor((cv.W - w) / 2) - xs[0]!
  const dy = Math.floor((cv.H - h) / 2) - ys[0]!
  const px: (Pixel | undefined)[][] = Array.from({ length: cv.H }, () =>
    new Array<Pixel | undefined>(cv.W).fill(undefined),
  )
  for (const y of ys) {
    for (const x of xs) {
      const p = cv.px[y]![x]
      if (p && cv.contains(x + dx, y + dy)) px[y + dy]![x + dx] = p
    }
  }
  cv.px = px
  return cv
}

/** Where a stamp goes on a canvas: its top-left corner. */
export type Spot = readonly [x: number, y: number]
/** A palette family and a tone step for a stamp's body. */
export type Tone = readonly [family: string, base: number]
