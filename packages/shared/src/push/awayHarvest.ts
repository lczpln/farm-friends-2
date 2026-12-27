import { settleAnimals } from '../animals/animals'
import { MINUTE_MS } from '../constants/time'
import { grownMsAt, isRipe, NORMAL_GROWTH, type GrowthSpeed } from '../farming/growth'
import type { FieldOrigin } from '../farming/garden'
import { settleField } from '../farming/settleField'
import type { SoilWeather } from '../farming/soilWater'
import { MILK_ITEM_OF } from '../items/barn'
import { cropById } from '../items/catalogue'
import { COOP_ITEM_ID } from '../items/coop'
import { cloneDoc, type EpochMs, type FarmTile, type PlayerDoc } from '../player/PlayerDoc'
import { seasonGrowth } from '../seasons/seasonGrowth'

/** When a player who is away is told that something is ready (Lucas 2026-12-27: it is there to stop thefts). */
export const HARVEST_ALERT = {
  /** Nothing is told this soon after they leave; what got ready meanwhile is told at its end. */
  afterLeavingMs: 5 * MINUTE_MS,
  /** What will be ready this soon goes in the same notification. */
  togetherMs: 10 * MINUTE_MS,
  /** Between two notifications. */
  betweenMs: 30 * MINUTE_MS,
  /** After this many with the game not opened, no more until they come back. */
  unanswered: 3,
} as const

/** One thing a friend could take from the farm, ready or on its way. */
export interface AwayHarvest {
  /** The same as long as it is the same crop, or the same nest or stall holds something. */
  id: string
  itemId: string
  isReadyAt(at: EpochMs): boolean
}

/**
 * All that is growing, laid or milked on a farm at `now`. A farm with nobody on it stands still, so this settles a copy
 * by the tick's own rules and leaves the doc to the farm. Asking it about later says what the weather of now would do.
 */
export function awayHarvests(
  doc: PlayerDoc,
  now: EpochMs,
  fieldOrigin?: FieldOrigin,
  soil?: SoilWeather,
): AwayHarvest[] {
  const copy = cloneDoc(doc)
  const growth = seasonGrowth(doc.farm.biome)
  settleField({ doc: copy, growth, fieldOrigin }, now, soil)
  settleAnimals(copy, now)
  return [
    ...cropsOf('horta', copy.tiles, growth),
    ...cropsOf('estufa', copy.estufa ?? {}, NORMAL_GROWTH),
    ...copy.coop.hens.flatMap(({ id, nest }) => (nest === null ? [] : waiting(`ninho ${id}`, COOP_ITEM_ID.ovo))),
    ...copy.barn.animals.flatMap(({ id, kind, milk }) =>
      milk === null ? [] : waiting(`baia ${id}`, MILK_ITEM_OF[kind]),
    ),
  ]
}

function cropsOf(place: string, tiles: Record<string, FarmTile>, growth: GrowthSpeed): AwayHarvest[] {
  return Object.entries(tiles).flatMap(([key, tile]) => {
    const { crop } = tile
    const sheet = crop && cropById(crop.cropId)
    if (!crop || !sheet) return []
    const isReadyAt = (at: EpochMs) => isRipe(grownMsAt(crop, tile, sheet, at, growth), sheet)
    return [{ id: `${place} ${key} ${crop.plantedAt}`, itemId: sheet.id, isReadyAt }]
  })
}

const waiting = (id: string, itemId: string): AwayHarvest[] => [{ id, itemId, isReadyAt: () => true }]
