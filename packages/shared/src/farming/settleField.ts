import type { SoilWeather } from './soilWater'
import { settleSoilWater } from './soilWater'
import { bicaHour, bicaMorning, waterBica, type BicaFarm, type BicaRun } from './bica'
import type { EpochMs } from '../player/PlayerDoc'
import { farmGrowth } from '../seasons/farmGrowth'

/** Brings the plots up to now: the weather's hours in order (`soil`), and the spout's mornings among them. */
export function settleField(farm: BicaFarm, now: EpochMs, soil?: SoilWeather): BicaRun | undefined {
  let bica: BicaRun | undefined
  if (soil) {
    settleSoilWater(farm.doc, soil, now, (at) => {
      if (bicaHour(at)) bica = waterBica(farm, at) ?? bica
    })
  }
  // Weather can lag the clock or be unavailable. Always use the scheduled instant.
  return waterBica({ ...farm, growth: farmGrowth(farm.doc) }, bicaMorning(now)) ?? bica
}
