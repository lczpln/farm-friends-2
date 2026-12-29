import { WARE, type Ware } from '../constants/meals'

/** Channels of a pixel (RGBA). */
const RGBA = 4
const OPAQUE = 128

/** The rows of the drawing that hold food, as shares of its height. */
const FOOD_ROWS: Readonly<Record<Ware, readonly [from: number, to: number]>> = {
  [WARE.hand]: [0, 1],
  [WARE.served]: [0, 0.5],
  [WARE.jar]: [0.45, 0.9],
}
/** The outline and the deep shades are no food's colour (the sum of the channels). */
const DARKEST = 220
/** The strongest colours stand for the food: a bowl's china and a jar's glass are the pale ones. */
const STRONGEST_SHARE = 0.5

/** Where a small picture is drawn: its first and last row with a pixel. */
export function drawnRows(pixels: Uint8ClampedArray, side: number): { top: number; bottom: number } {
  const rows = Array.from({ length: side }, (_, y) => y).filter((y) => {
    for (let x = 0; x < side; x++) if (pixels[(y * side + x) * RGBA + 3]! >= OPAQUE) return true
    return false
  })
  return { top: rows[0] ?? 0, bottom: rows[rows.length - 1] ?? side - 1 }
}

/** The colours (0xRRGGBB) of the food in a dish's small picture, each as often as it is seen. */
export function foodColours(pixels: Uint8ClampedArray, side: number, ware: Ware): number[] {
  const { top, bottom } = drawnRows(pixels, side)
  const height = bottom - top + 1
  const [from, to] = FOOD_ROWS[ware].map((share) => top + Math.round(share * height)) as [number, number]
  const found: { colour: number; strength: number }[] = []
  for (let at = from * side * RGBA; at < to * side * RGBA; at += RGBA) {
    const [r, g, b, a] = [pixels[at]!, pixels[at + 1]!, pixels[at + 2]!, pixels[at + 3]!]
    if (a < OPAQUE || r + g + b < DARKEST) continue
    found.push({ colour: (r << 16) | (g << 8) | b, strength: Math.max(r, g, b) - Math.min(r, g, b) })
  }
  found.sort((one, other) => other.strength - one.strength)
  return found.slice(0, Math.ceil(found.length * STRONGEST_SHARE)).map(({ colour }) => colour)
}

/**
 * The bite: a round out of the upper right corner (px), far enough in to leave a gap one sees through, with the marks
 * of the teeth as a dark edge along it (critic: in the crust's own colours it could not be seen).
 */
const BITE = { radius: 2.7, inFromCorner: 2.6, edge: 1, horn: 3 }
/** How much of each channel is left on that edge: a warm brown, whatever was there. */
const EDGE_SHADE = [0.5, 0.34, 0.27] as const

/** The small picture with a bite out of its upper right corner. */
export function withBite(pixels: Uint8ClampedArray, side: number): Uint8ClampedArray {
  const isDrawn = (x: number, y: number) => pixels[(y * side + x) * RGBA + 3]! >= OPAQUE
  const cells = Array.from({ length: side * side }, (_, i) => ({ x: i % side, y: Math.floor(i / side) }))
  // The corner is where the drawing reaches furthest up and to the right, whatever its shape.
  const reach = ({ x, y }: { x: number; y: number }) => x - y
  const corner = cells
    .filter(({ x, y }) => isDrawn(x, y))
    .reduce((far, cell) => (reach(cell) > reach(far) ? cell : far))
  const [centreX, centreY] = [corner.x - BITE.inFromCorner / 2, corner.y + BITE.inFromCorner / 2]
  /** How far a pixel is from the mouth's way in, which comes from the upper right and ends at the bite's middle. */
  const fromBite = (x: number, y: number) => {
    const [right, up] = [x - centreX, centreY - y]
    return right + up > 0 ? Math.abs(right - up) / Math.SQRT2 : Math.hypot(right, up)
  }
  const out = new Uint8ClampedArray(pixels)
  for (const { x, y } of cells) {
    const far = fromBite(x, y)
    const at = (y * side + x) * RGBA
    if (far <= BITE.radius) out[at + 3] = 0
    else if (far <= BITE.radius + BITE.edge) EDGE_SHADE.forEach((left, c) => (out[at + c] = pixels[at + c]! * left))
  }
  // Of a thin rim only a horn would be left standing by the bite: it goes too.
  const isLeft = (x: number, y: number) => x >= 0 && x < side && out[(y * side + x) * RGBA + 3]! >= OPAQUE
  for (let pass = 0; pass < BITE.horn; pass++)
    for (const { x, y } of cells) {
      const beside = [isLeft(x - 1, y), isLeft(x + 1, y), isLeft(x, y - 1), isLeft(x, y + 1)].filter(Boolean).length
      if (beside < 2 && fromBite(x, y) <= BITE.radius + BITE.horn) out[(y * side + x) * RGBA + 3] = 0
    }
  return out
}
