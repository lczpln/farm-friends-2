import {
  FARM_PIECE,
  TOUR_STEP,
  gardenBounds,
  isTileWet,
  farmGrowth,
  tileKey,
  type EpochMs,
  type FieldOrigin,
  type PlayerDoc,
  type TourStep,
} from '@ff2/shared'

/** What Tio Cedinho's hand points at: a farm cell, or a piece of the map by its name (the well, the box). */
export type TourTarget = { kind: 'cell'; u: number; v: number } | { kind: 'piece'; piece: string }

/**
 * Where the hand points for a step of the tour (#137), or null when it points at nothing: a tilled cell of the garden
 * to sow (`isTilled` reads the ground, which the map tills), the planted cell to water (the well while the can is empty), the shipping box.
 * Cells are picked nearest the garden's middle, so the hand stays in the same spot while a step lasts.
 */
export function tourTarget(
  step: TourStep,
  doc: PlayerDoc,
  origin: FieldOrigin,
  now: EpochMs,
  isTilled: (u: number, v: number) => boolean,
): TourTarget | null {
  switch (step) {
    case TOUR_STEP.plant:
      return gardenCell(doc, origin, (key, u, v) => isTilled(u, v) && !hasCrop(doc, key))
    case TOUR_STEP.water: {
      if (doc.tools.canCharges < 1) return { kind: 'piece', piece: FARM_PIECE.well }
      const dry = gardenCell(
        doc,
        origin,
        (key) => hasCrop(doc, key) && !isTileWet(doc.tiles[key]!, now, farmGrowth(doc)),
      )
      return dry ?? gardenCell(doc, origin, (key) => hasCrop(doc, key))
    }
    case TOUR_STEP.ship:
      return { kind: 'piece', piece: FARM_PIECE.shippingBox }
    default:
      return null
  }
}

function hasCrop(doc: PlayerDoc, key: string): boolean {
  return (doc.tiles[key]?.crop ?? null) !== null
}

/** The garden cell nearest its middle that passes `wanted`, or null. */
function gardenCell(
  doc: PlayerDoc,
  origin: FieldOrigin,
  wanted: (key: string, u: number, v: number) => boolean,
): TourTarget | null {
  const { u0, v0, u1, v1 } = gardenBounds(origin, doc.garden)
  const midU = (u0 + u1 - 1) / 2
  const midV = (v0 + v1 - 1) / 2
  let best: TourTarget | null = null
  let bestDistance = Number.POSITIVE_INFINITY
  for (let v = v0; v < v1; v++) {
    for (let u = u0; u < u1; u++) {
      if (!wanted(tileKey(u, v), u, v)) continue
      const distance = Math.hypot(u - midU, v - midV)
      if (distance < bestDistance) {
        bestDistance = distance
        best = { kind: 'cell', u, v }
      }
    }
  }
  return best
}
