import type { GrowthSpeed } from '../farming/growth'
import type { PlayerDoc } from '../player/PlayerDoc'
import { seasonGrowth } from './seasonGrowth'
import { growthOfHour } from './weatherGrowth'

/**
 * The growth speed of a farm's plots now: the last weather its crops were told of, held until the next hour's comes
 * (Lucas 2026-12-28: what has grown stays, only the pace changes from there on); the biome's table while the sky has
 * told nothing. Whoever draws, predicts or judges a crop asks here, so they all see the same plant.
 */
export function farmGrowth(doc: PlayerDoc): GrowthSpeed {
  return doc.growthHour ? growthOfHour(doc.growthHour) : seasonGrowth(doc.farm.biome)
}
