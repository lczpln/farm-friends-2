import {
  FARM_PIECE,
  TOUR_STEP,
  gardenBounds,
  tileKey,
  type EpochMs,
  type FieldOrigin,
  type PlayerDoc,
  type TourStep,
} from '@ff2/shared'

/** What Tio Cedinho's hand points at: a farm cell, or a piece of the map by its name (the well, the box). */
export type TourTarget = { kind: 'cell'; u: number; v: number } | { kind: 'piece'; piece: string }

/**
 * Where the hand points for a step of the tour (#137), or null when it points at nothing: a grass cell in the garden
 * to till, a tilled cell to sow, the planted cell to water (the well while the can is empty), the shipping box.
 * Cells are picked nearest the garden's middle, so the hand stays in the same spot while a step lasts.
 */
export function tourTarget(step: TourStep, doc: PlayerDoc, origin: FieldOrigin, now: EpochMs): TourTarget | null {
  switch (step) {
    case TOUR_STEP.till:
      return gardenCell(doc, origin, (key) => !doc.tiles[key]?.tilled)
    case TOUR_STEP.plant:
      return gardenCell(doc, origin, (key) => isTilledEmpty(doc, key))
    case TOUR_STEP.water: {
      if (doc.tools.canCharges < 1) return { kind: 'piece', piece: FARM_PIECE.well }
      const dry = gardenCell(doc, origin, (key) => hasCrop(doc, key) && (doc.tiles[key]?.wetUntil ?? 0) <= now)
      return dry ?? gardenCell(doc, origin, (key) => hasCrop(doc, key))
    }
    case TOUR_STEP.ship:
      return { kind: 'piece', piece: FARM_PIECE.shippingBox }
    default:
      return null
  }
}

function isTilledEmpty(doc: PlayerDoc, key: string): boolean {
  const tile = doc.tiles[key]
  return tile !== undefined && tile.tilled && tile.crop === null
}

function hasCrop(doc: PlayerDoc, key: string): boolean {
  return (doc.tiles[key]?.crop ?? null) !== null
}

/** The garden cell nearest its middle that passes `wanted`, or null. */
function gardenCell(doc: PlayerDoc, origin: FieldOrigin, wanted: (key: string) => boolean): TourTarget | null {
  const { u0, v0, u1, v1 } = gardenBounds(origin, doc.garden)
  const midU = (u0 + u1 - 1) / 2
  const midV = (v0 + v1 - 1) / 2
  let best: TourTarget | null = null
  let bestDistance = Number.POSITIVE_INFINITY
  for (let v = v0; v < v1; v++) {
    for (let u = u0; u < u1; u++) {
      if (!wanted(tileKey(u, v))) continue
      const distance = Math.hypot(u - midU, v - midV)
      if (distance < bestDistance) {
        bestDistance = distance
        best = { kind: 'cell', u, v }
      }
    }
  }
  return best
}
