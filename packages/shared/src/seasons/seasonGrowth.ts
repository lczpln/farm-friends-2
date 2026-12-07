import type { Biome } from '../account/biomes'
import type { GrowthSpeed } from '../farming/growth'
import { brazilMonth, nextBrazilMonthStart } from '../time/brazilTime'
import { seasonSpeed } from './climate'

/** Growth speed of a farm in this biome: the season of the current Brazil calendar month. */
function makeSeasonGrowth(biome: Biome): GrowthSpeed {
  return {
    speedAt: (sheet, at) => seasonSpeed(sheet.climate, biome, brazilMonth(at)),
    nextChangeAfter: nextBrazilMonthStart,
  }
}

const BY_BIOME = new Map<Biome, GrowthSpeed>()

/** The (shared, stateless) season growth of a biome. */
export function seasonGrowth(biome: Biome): GrowthSpeed {
  let growth = BY_BIOME.get(biome)
  if (!growth) BY_BIOME.set(biome, (growth = makeSeasonGrowth(biome)))
  return growth
}
