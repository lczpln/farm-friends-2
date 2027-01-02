/** What the weather does to the garden and the instruments that read it. */
import {
  CROPS,
  DEW_BONUS_MS,
  INSTRUMENT_NIVEL,
  SEASON_SLOWEST,
  WEATHER_INSTRUMENT,
  WEATHER_INSTRUMENTS,
} from '@ff2/shared'
import { FIRST_LEVEL } from '../constants'

const names = (crops: readonly { name: string }[]): string[] => crops.map((crop) => crop.name.toLowerCase())

export const weatherFacts = {
  slowest: SEASON_SLOWEST,
  dewMs: DEW_BONUS_MS,
  hatesRain: names(CROPS.filter((crop) => crop.climate.hatesRain)),
} as const

export const instrumentRows = () =>
  WEATHER_INSTRUMENTS.map((id) => ({
    id,
    level: id === WEATHER_INSTRUMENT.thermometer ? FIRST_LEVEL : INSTRUMENT_NIVEL[id],
  }))
