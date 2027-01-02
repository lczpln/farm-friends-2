import type { GrowthSpeed } from '../farming/growth'
import type { CropClimate } from '../items/types'
import { VISIBLE_RAIN_MM, type SkyReading } from '../weather/weatherAt'
import { climateSpeed } from './climate'

/**
 * Crops grow by the sky over the farm now (#303; Lucas 2027-01-02: "deveria crescer com a temperatura atual"): what the
 * thermometer and the clock show is what counts, hour by hour. Another temperature never takes back what has grown, it
 * only changes the pace. A frost needs no rule of its own: it is too cold for every crop, so all grow at the slowest.
 */
export interface GrowthHour {
  /** The temperature (°C) of the hour. The saved farms know it by this name, from when it was the mean of a week. */
  meanC: number
  /** It is raining. */
  wet: boolean
}

export function growthHourOf({ temperature, rainMm }: Pick<SkyReading, 'temperature' | 'rainMm'>): GrowthHour {
  return { meanC: temperature, wet: rainMm >= VISIBLE_RAIN_MM }
}

/** The speed of a crop in this weather. */
export function weatherSpeed(climate: CropClimate, hour: GrowthHour): number {
  return climateSpeed(climate, hour.meanC, hour.wet)
}

/** A growth speed that holds one game hour's weather for as long as it is asked (a piece never crosses a settle). */
export function growthOfHour(hour: GrowthHour): GrowthSpeed {
  return { speedAt: (sheet) => weatherSpeed(sheet.climate, hour), nextChangeAfter: () => Number.POSITIVE_INFINITY }
}
