import { ZONE_KIND } from '../constants/reach'
import type { GameMap } from '../maps/GameMap'
import type { GardenSize, PlayerDoc } from '../player/PlayerDoc'

/** Starting fenced garden dimensions (decided 2026-12-15): 4x4 = 16 cells. */
export const GARDEN_START: Readonly<GardenSize> = { cols: 4, rows: 4 }

/** One grass cell of margin all round inside the 8x8 field zone (6x6 + margin fills 8x8). */
export const GARDEN_MARGIN_CELLS = 1

export interface GardenStep {
  level: number
  cols: number
  rows: number
  /** Total plots of the garden once this step is paid. */
  plots: number
  /** Price in réis, paid once. */
  price: number
}

/**
 * The fence steps (decided 2026-12-15, owner's choice after the economy sim): each unlocks at its Nível and
 * opens only once paid (#139). Steps 1 and 2 cost the old plot ladder's sum; steps 3 and 4 cost 3 DAY
 * (one casual day's income at that Nível, docs/design/economy-balance.md).
 */
export const GARDEN_STEPS: readonly GardenStep[] = [
  { level: 5, cols: 5, rows: 4, plots: 20, price: 213 },
  { level: 10, cols: 5, rows: 5, plots: 25, price: 1380 },
  { level: 15, cols: 6, rows: 5, plots: 30, price: 51000 },
  { level: 20, cols: 6, rows: 6, plots: 36, price: 129000 },
]

/** Back-left corner cell of the field zone on a farm map. */
export interface FieldOrigin {
  u: number
  v: number
}

/** Half-open cell bounds `[u0, u1) x [v0, v1)` of the fenced garden inside the field zone. */
export interface GardenBounds {
  u0: number
  v0: number
  u1: number
  v1: number
}

/** Back-left cell corner of the map's `plot` (field) zone, or undefined if the map has none. */
export function fieldZoneOrigin(map: GameMap): FieldOrigin | undefined {
  const zone = map.zones.find((z) => z.kind === ZONE_KIND.plot)
  if (!zone || zone.area.length === 0) return undefined
  let minU = Number.POSITIVE_INFINITY
  let minV = Number.POSITIVE_INFINITY
  for (const p of zone.area) {
    if (p.x < minU) minU = p.x
    if (p.y < minV) minV = p.y
  }
  return { u: Math.floor(minU), v: Math.floor(minV) }
}

/**
 * Cell bounds of the fenced garden: anchored at the field zone's back-left corner with a 1-cell grass margin
 * all round; columns grow to the right (u+), rows to the front (v+).
 */
export function gardenBounds(fieldOrigin: FieldOrigin, garden?: GardenSize): GardenBounds {
  const { cols, rows } = garden ?? GARDEN_START
  const u0 = fieldOrigin.u + GARDEN_MARGIN_CELLS
  const v0 = fieldOrigin.v + GARDEN_MARGIN_CELLS
  return { u0, v0, u1: u0 + cols, v1: v0 + rows }
}

/** Whether cell `(u, v)` lies inside the player's current fenced garden (excludes the 1-cell margin). */
export function isCellInGarden(u: number, v: number, fieldOrigin: FieldOrigin, garden?: GardenSize): boolean {
  const { u0, v0, u1, v1 } = gardenBounds(fieldOrigin, garden ?? GARDEN_START)
  return u >= u0 && u < u1 && v >= v0 && v < v1
}

/** The next expansion step beyond `garden`, or undefined once the garden is at its maximum size (6x6). */
export function nextGardenStep(garden?: GardenSize): GardenStep | undefined {
  const { cols, rows } = garden ?? GARDEN_START
  return GARDEN_STEPS.find((step) => step.cols > cols || step.rows > rows)
}

/** The next expansion step if the player's Nível has unlocked it (still requires payment to apply), else undefined. */
export function unlockedGardenStep(level: number, garden?: GardenSize): GardenStep | undefined {
  const next = nextGardenStep(garden ?? GARDEN_START)
  return next && level >= next.level ? next : undefined
}

/** Applies the next unlocked garden expansion (called only after payment). Returns the applied step or null. */
export function expandGarden(doc: PlayerDoc): GardenStep | null {
  const step = unlockedGardenStep(doc.progress.level, doc.garden ?? GARDEN_START)
  if (!step) return null
  doc.garden = { cols: step.cols, rows: step.rows }
  return step
}
