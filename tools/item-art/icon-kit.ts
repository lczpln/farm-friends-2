/**
 * Shapes for icons drawn by hand at the project's density (one canvas px = one art px): masks (ellipse, polygon,
 * tapered tube) and the project's light on them (upper left), so every redrawn icon is lit the same way.
 * The light is a direction; a shape's surface normal picks its tone step from the palette family's ramp.
 */
import { ART_PIXELS, Canvas, type Pixel } from './painter'

/** The redrawn icons' cell, in art px (32 = 16 px designed at density 1, drawn at density 2). */
export const CELL = 32
/** A point on the canvas, in art px. */
export type Pt = readonly [x: number, y: number]

const MIN_TONE = -4
const MAX_TONE = 3
/** The project's light: from the upper left and toward the viewer (normalised below). */
const LIGHT_RAW = [-0.55, -0.65, 0.52] as const
const LIGHT_LEN = Math.hypot(...LIGHT_RAW)
const LIGHT = LIGHT_RAW.map((v) => v / LIGHT_LEN) as unknown as readonly [number, number, number]
/** Lighting of a face turned straight at the viewer: the tone of a shape's middle. */
const FLAT_LIGHT = LIGHT[2]
/** How far the band edges wobble on a checker, so two tones blend where they meet (the project's dither). */
const DITHER = 0.07
/** A glint sits this share of the radius up and left of a lit lump's middle. */
const GLINT_AT = 0.42

export const clampTone = (t: number): number => Math.max(MIN_TONE, Math.min(MAX_TONE, t))

/** A canvas in art px: an icon's cell by default, or w x h for a piece's drawing. */
export function canvas(w = CELL, h = CELL): Canvas {
  return new Canvas(w, h, ART_PIXELS)
}

/** Lit tones on a surface whose normal is n: `base` facing the viewer, up to `range` steps either way. */
export interface Lit {
  base?: number
  /** steps from the middle tone to the lit and the shaded edge */
  range?: number
  /** blend band edges on a checker */
  dither?: boolean
}

/** Tone step for a normal (nx, ny, nz) at pixel (x, y). */
export function toneOf(n: readonly [number, number, number], x: number, y: number, lit: Lit = {}): number {
  const { base = 0, range = 2, dither = true } = lit
  const i = n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]
  const wobble = dither ? ((x + y) % 2 ? DITHER : -DITHER) : 0
  const step = Math.floor((i - FLAT_LIGHT) * range * 1.6 + 0.5 + wobble)
  return clampTone(base + Math.max(-range, Math.min(range, step)))
}

/** Paints one art px. */
export function put(c: Canvas, px: number, py: number, family: string, tone: number): void {
  const [x, y] = [Math.round(px), Math.round(py)]
  if (c.contains(x, y)) c.px[y]![x] = [family, clampTone(tone)]
}

/** Repaints one art px where there is something and to(p) gives a new pixel. */
export function repaint(c: Canvas, x: number, y: number, to: (p: Pixel) => Pixel | undefined): void {
  const p = c.contains(x, y) ? c.px[y]![x] : undefined
  if (!p) return
  const q = to(p)
  if (q) c.px[y]![x] = [q[0], clampTone(q[1])]
}

/** Darkens (negative) or lightens what is painted at (x, y), keeping its family. */
export function nudge(c: Canvas, x: number, y: number, steps: number): void {
  repaint(c, x, y, (p) => [p[0], p[1] + steps])
}

/** Rows of a filled ellipse w x h ('#'); cut(i, j) -> true leaves a cell empty. */
export function ellipse(w: number, h: number, cut?: (i: number, j: number) => boolean): string[] {
  const rows: string[] = []
  for (let i = 0; i < h; i++) {
    let r = ''
    for (let j = 0; j < w; j++) {
      const u = (j + 0.5 - w / 2) / (w / 2)
      const v = (i + 0.5 - h / 2) / (h / 2)
      r += u * u + v * v <= 1 && !(cut && cut(i, j)) ? '#' : '.'
    }
    rows.push(r)
  }
  return rows
}

export interface BallOptions extends Lit {
  /** leave a pixel empty */
  cut?: (x: number, y: number) => boolean
  /** a glint family and tone near the lit top left (none when undefined) */
  glint?: readonly [family: string, tone: number]
  /** how domed the lump is: 1 a ball, toward 0 a flat disc lit only at its rim */
  dome?: number
  /** steps of the contact shadow it casts on what was painted before, below and right of it */
  shadow?: number
}

/** A lit lump: an ellipse centred at (cx, cy) with radii rx, ry, shaded as a dome. */
export function ball(c: Canvas, cx: number, cy: number, rx: number, ry: number, family: string, o: BallOptions = {}) {
  const { dome = 1, shadow = 0 } = o
  const mine = new Set<string>()
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const u = (x + 0.5 - cx) / rx
      const v = (y + 0.5 - cy) / ry
      const d = u * u + v * v
      if (d > 1 || o.cut?.(x, y)) continue
      const k = Math.pow(d, 1 / Math.max(dome, 0.05)) // a flatter dome keeps the middle facing the viewer
      const s = Math.sqrt(d) || 1
      const nx = (u / s) * Math.sqrt(k)
      const ny = (v / s) * Math.sqrt(k)
      put(c, x, y, family, toneOf([nx, ny, Math.sqrt(Math.max(0, 1 - k))], x, y, o))
      mine.add(`${x},${y}`)
    }
  }
  if (shadow) castShadow(c, mine, shadow)
  if (o.glint) {
    const gx = Math.round(cx - rx * GLINT_AT)
    const gy = Math.round(cy - ry * GLINT_AT)
    put(c, gx, gy, o.glint[0], o.glint[1])
    put(c, gx + 1, gy, o.glint[0], o.glint[1] - 1)
  }
}

/** Is (x, y) inside the polygon (even-odd)? */
export function inPolygon(pts: readonly Pt[], x: number, y: number): boolean {
  let inside = false
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i]!
    const [xj, yj] = pts[j]!
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

/** Rows of a polygon's mask (pixel centres inside), with its top-left corner. */
export function polygonRows(pts: readonly Pt[]): { rows: string[]; at: Pt } {
  const xs = pts.map((p) => p[0])
  const ys = pts.map((p) => p[1])
  const x0 = Math.floor(Math.min(...xs))
  const y0 = Math.floor(Math.min(...ys))
  const rows: string[] = []
  for (let y = y0; y < Math.ceil(Math.max(...ys)); y++) {
    let r = ''
    for (let x = x0; x < Math.ceil(Math.max(...xs)); x++) r += inPolygon(pts, x + 0.5, y + 0.5) ? '#' : '.'
    rows.push(r)
  }
  return { rows, at: [x0, y0] }
}

export interface TubeOptions extends Lit {
  /** leave a pixel empty */
  cut?: (x: number, y: number) => boolean
  /** round the ends (a capsule) instead of cutting them square */
  round?: boolean
}

/**
 * A tapered tube from a (radius ra) to b (radius rb), shaded as a cylinder: a root, a carrot, a handle, a fish's
 * body seen from the side. Calls each painted px back with its place along (t 0..1) and across (s -1..1).
 */
export function tube(
  c: Canvas,
  a: Pt,
  b: Pt,
  ra: number,
  rb: number,
  family: string,
  o: TubeOptions = {},
  each?: (x: number, y: number, t: number, s: number) => void,
): void {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const len2 = dx * dx + dy * dy
  const len = Math.sqrt(len2)
  const r = Math.max(ra, rb)
  for (let y = Math.floor(Math.min(a[1], b[1]) - r); y <= Math.ceil(Math.max(a[1], b[1]) + r); y++) {
    for (let x = Math.floor(Math.min(a[0], b[0]) - r); x <= Math.ceil(Math.max(a[0], b[0]) + r); x++) {
      const px = x + 0.5 - a[0]
      const py = y + 0.5 - a[1]
      const raw = (px * dx + py * dy) / len2
      if (!o.round && (raw < 0 || raw > 1)) continue
      const t = Math.max(0, Math.min(1, raw))
      const rad = ra + (rb - ra) * t
      const qx = px - dx * t
      const qy = py - dy * t
      const dist = Math.hypot(qx, qy)
      if (dist > rad || rad <= 0 || o.cut?.(x, y)) continue
      // across: signed distance on the perpendicular (dy, -dx)
      const s = (qx * -dy + qy * dx) / len / rad
      const nz = Math.sqrt(Math.max(0, 1 - s * s))
      const nx = (-dy / len) * s
      const ny = (dx / len) * s
      put(c, x, y, family, toneOf([nx, ny, nz], x, y, o))
      each?.(x, y, t, s)
    }
  }
}

/** A line of art px from a to b (Bresenham), each painted by paint(x, y, k, n) for its step k of n. */
export function line(a: Pt, b: Pt, paint: (x: number, y: number, k: number, n: number) => void): void {
  let [x, y] = [Math.round(a[0]), Math.round(a[1])]
  const [x1, y1] = [Math.round(b[0]), Math.round(b[1])]
  const dx = Math.abs(x1 - x)
  const dy = -Math.abs(y1 - y)
  const sx = x < x1 ? 1 : -1
  const sy = y < y1 ? 1 : -1
  const n = Math.max(dx, -dy)
  let err = dx + dy
  for (let k = 0; ; k++) {
    paint(x, y, k, n)
    if (x === x1 && y === y1) break
    const e2 = 2 * err
    if (e2 >= dy) {
      err += dy
      x += sx
    }
    if (e2 <= dx) {
      err += dx
      y += sy
    }
  }
}

/**
 * A wooden handle on the diagonal from the lower left (a) up to the right (b): three art px thick, lit on its upper
 * edge, with grain marks. Shared by every tool.
 */
export function handle(c: Canvas, a: Pt, b: Pt, family = 'madeira'): void {
  line(a, b, (x, y, k) => {
    put(c, x, y, family, 2)
    put(c, x + 1, y, family, k % 6 ? 0 : -2)
    put(c, x + 1, y + 1, family, -1)
    put(c, x + 2, y + 1, family, -3)
  })
}

/** A raised mark (a coin's emblem, a stamp): the set's px at `base`, lit on its upper-left edge, shaded below right. */
export function emboss(c: Canvas, pts: readonly Pt[], family: string, base = 0, step = 2): void {
  const set = new Set(pts.map(([x, y]) => `${x},${y}`))
  const has = (x: number, y: number): boolean => set.has(`${x},${y}`)
  for (const [x, y] of pts) {
    const lit = !has(x - 1, y) || !has(x, y - 1)
    const dark = !has(x + 1, y) || !has(x, y + 1)
    put(c, x, y, family, base + (lit && !dark ? step : dark && !lit ? -step : 0))
    if (!has(x + 1, y + 1)) nudge(c, x + 1, y + 1, -1) // its shadow on the face below
  }
}

/** Darkens what lies just below and right of a shape (the px in `mine`, as "x,y"): its contact shadow. */
export function castShadow(c: Canvas, mine: ReadonlySet<string>, steps: number): void {
  const done = new Set<string>()
  for (const key of mine) {
    const [x, y] = key.split(',').map(Number) as [number, number]
    for (const [dx, dy] of [
      [1, 0],
      [0, 1],
      [1, 1],
    ] as const) {
      const k = `${x + dx},${y + dy}`
      if (mine.has(k) || done.has(k)) continue
      done.add(k)
      nudge(c, x + dx, y + dy, -steps)
    }
  }
}

export interface LeafOptions {
  /** tone of the blade */
  base?: number
  /** a midrib down the middle, in this family (none when undefined) */
  rib?: string
  /** art px between the side veins (none when 0) */
  veins?: number
  /** how the blade's width runs from stalk to tip: higher is fuller near the tip */
  fullness?: number
  /** steps of the contact shadow it casts on what was painted before */
  shadow?: number
}

/**
 * A leaf (or a petal, a husk, a fin) from its stalk end `a` to its tip `b`, `width` art px at its widest: folded at
 * the midrib, so the half that faces the light is a step lighter, its rims lit and shaded like any lump.
 */
export function leaf(c: Canvas, a: Pt, b: Pt, width: number, family: string, o: LeafOptions = {}): void {
  const { base = 0, rib, veins = 0, fullness = 0.7, shadow = 0 } = o
  const mine = new Set<string>()
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const len = Math.hypot(dx, dy)
  const [ux, uy] = [dx / len, dy / len]
  const [px, py] = [-uy, ux] // across
  const litSide = px * LIGHT[0] + py * LIGHT[1] > 0 ? 1 : -1
  const half = width / 2
  for (let y = Math.floor(Math.min(a[1], b[1]) - half); y <= Math.ceil(Math.max(a[1], b[1]) + half); y++) {
    for (let x = Math.floor(Math.min(a[0], b[0]) - half); x <= Math.ceil(Math.max(a[0], b[0]) + half); x++) {
      const qx = x + 0.5 - a[0]
      const qy = y + 0.5 - a[1]
      const along = qx * ux + qy * uy
      const s = qx * px + qy * py
      const t = along / len
      if (t < 0 || t > 1) continue
      const w = half * Math.sin(Math.PI * Math.pow(t, fullness))
      if (Math.abs(s) > w) continue
      const lit = Math.sign(s) === litSide
      const rim = Math.abs(s) > w - 1
      let tone = base + (lit ? 1 : -1) + (rim ? (lit ? 1 : -1) : 0)
      if (veins && !rim && Math.abs(s) > 1 && (along - Math.abs(s) * 0.9) % veins < 1) tone += lit ? -1 : 1
      put(c, x, y, family, tone)
      if (rib && Math.abs(s) < 0.6 && t < 0.92) put(c, x, y, rib, base + 1)
      mine.add(`${x},${y}`)
    }
  }
  if (shadow) castShadow(c, mine, shadow)
}

/** A lump turned by `angle` (radians): a mango, a bean, a kernel. Same options as ball. */
export function tiltedBall(
  c: Canvas,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  angle: number,
  family: string,
  o: BallOptions = {},
): void {
  const { shadow = 0 } = o
  const [co, si] = [Math.cos(angle), Math.sin(angle)]
  const r = Math.max(rx, ry)
  const mine = new Set<string>()
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      const qx = x + 0.5 - cx
      const qy = y + 0.5 - cy
      const u = (qx * co + qy * si) / rx
      const v = (-qx * si + qy * co) / ry
      const d = u * u + v * v
      if (d > 1 || o.cut?.(x, y)) continue
      // the normal back in screen space
      const nz = Math.sqrt(1 - d)
      const nx = u * co - v * si
      const ny = u * si + v * co
      put(c, x, y, family, toneOf([nx, ny, nz], x, y, o))
      mine.add(`${x},${y}`)
    }
  }
  if (o.glint) {
    put(c, Math.round(cx - r * GLINT_AT * 0.8), Math.round(cy - r * GLINT_AT * 0.8), o.glint[0], o.glint[1])
  }
  if (shadow) castShadow(c, mine, shadow)
}

/**
 * A drawing at half size, one art px per 2x2 block: the block's most used colour (ties to the darker), or empty when
 * fewer than two of its px are painted. For a small picture of an item inside another icon (a seed packet's label).
 */
export function half(src: Canvas): Canvas {
  const out = canvas()
  for (let y = 0; y < CELL / 2; y++) {
    for (let x = 0; x < CELL / 2; x++) {
      const block = [
        src.px[2 * y]?.[2 * x],
        src.px[2 * y]?.[2 * x + 1],
        src.px[2 * y + 1]?.[2 * x],
        src.px[2 * y + 1]?.[2 * x + 1],
      ]
      const painted = block.filter((p): p is Pixel => !!p)
      if (painted.length < 2) continue
      const count = new Map<string, [Pixel, number]>()
      for (const p of painted) {
        const k = `${p[0]}${p[1]}`
        count.set(k, [p, (count.get(k)?.[1] ?? 0) + 1])
      }
      const best = [...count.values()].sort((a, b) => b[1] - a[1] || a[0][1] - b[0][1])[0]![0]
      out.px[y]![x] = best
    }
  }
  return out
}

/** Copies src's painted px onto c, moved by (dx, dy). */
export function paste(c: Canvas, src: Canvas, dx: number, dy: number): void {
  src.px.forEach((row, y) => row.forEach((p, x) => p && put(c, x + dx, y + dy, p[0], p[1])))
}

export interface BoxOptions {
  /** tone of the front face; the top is lit a step above it, the side a step or two below */
  base?: number
  top?: string
  side?: string
  /** paint a px of a face: `face` is 'top' | 'front' | 'side', (i, j) its place on that face */
  texture?: (face: 'top' | 'front' | 'side', x: number, y: number) => number
}

/**
 * A block seen from the front and a little above and right: the front face w x h with its top-left at (x, y), the top
 * face going back `depth` px up and right, the right side face the same. Bricks, bars, boards, cheese, rapadura.
 */
export function box(
  c: Canvas,
  x: number,
  y: number,
  w: number,
  h: number,
  depth: number,
  family: string,
  o: BoxOptions = {},
) {
  const { base = 0, texture } = o
  const tex = (face: 'top' | 'front' | 'side', px: number, py: number) => (texture ? texture(face, px, py) : 0)
  for (let k = 0; k < depth; k++) {
    // the top face: rows shifted right as they go back; the side face: columns shifted up
    for (let i = 0; i < w; i++)
      put(
        c,
        x + i + k + 1,
        y - k - 1,
        o.top ?? family,
        base + 1 + (k === depth - 1 ? 1 : 0) + tex('top', x + i + k + 1, y - k - 1),
      )
    for (let j = 0; j < h; j++)
      put(c, x + w + k, y + j - k, o.side ?? family, base - 2 + tex('side', x + w + k, y + j - k))
  }
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++)
      put(c, x + i, y + j, family, base + (i === 0 ? 1 : 0) + (j === h - 1 ? -1 : 0) + tex('front', x + i, y + j))
}

/** Whether px (x, y) gets a speck, about one in `every`, scattered without lining up (a hashed pick). */
export function speck(x: number, y: number, seed: number, every: number): boolean {
  let h = Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(seed + 1, 83492791)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) % every === 0
}

/** A winged seed: the nut's size as a share of the nut-to-tip length; where the straight leading edge runs, as a share
 * of the wing's width off its middle (the wing is cut there, so it is all on one side, like a real samara). */
const SAMARA = { nutLength: 0.26, nutWidth: 0.2, edge: 0.18 } as const
/** Art px between the wing's veins, which run from the nut toward the trailing edge. */
const SAMARA_VEINS = 3

/**
 * A winged seed (a samara, like an ipê's or a maple's): a hard brown nut at `nut` and a thin papery wing toward `tip`,
 * `width` art px at its widest, cut straight along a dark leading edge on its shaded side, with fine veins. The tree
 * seed of the farm.
 */
export function samara(c: Canvas, nut: Pt, tip: Pt, width: number): void {
  const [dx, dy] = [tip[0] - nut[0], tip[1] - nut[1]]
  const len = Math.hypot(dx, dy)
  const [px, py] = [-dy / len, dx / len] // across the wing
  // the shaded side faces away from the light: the leading edge runs there
  const side = px * LIGHT[0] + py * LIGHT[1] > 0 ? -1 : 1
  const offset = side * width * SAMARA.edge
  const before = new Set<string>()
  c.px.forEach((row, y) => row.forEach((p, x) => p && before.add(`${x},${y}`)))
  leaf(c, nut, tip, width * 1.4, 'palha', { base: 0, veins: SAMARA_VEINS, fullness: 0.5 })
  // cut the wing past its leading edge, and draw that edge dark and straight
  for (let y = 0; y < c.H; y++) {
    for (let x = 0; x < c.W; x++) {
      if (before.has(`${x},${y}`) || !c.px[y]![x]) continue
      const s = (x + 0.5 - nut[0]) * px + (y + 0.5 - nut[1]) * py
      if (side * (s - offset) > 0) c.px[y]![x] = undefined
    }
  }
  const shift: Pt = [px * offset, py * offset]
  line([nut[0] + shift[0], nut[1] + shift[1]], [tip[0] + shift[0] * 0.3, tip[1] + shift[1] * 0.3], (x, y) =>
    put(c, x, y, 'madeira', -1),
  )
  tiltedBall(c, nut[0], nut[1], len * SAMARA.nutLength, len * SAMARA.nutWidth, Math.atan2(dy, dx), 'madeira', {
    base: -1,
    shadow: 1,
    glint: ['palha', 1],
  })
}
