import type { SkyReading } from '@ff2/shared'
import { WEATHER_ICONS, WEATHER_WORDS } from '../constants/trail'
import { weatherKindOf } from '../world/weatherLook'

/** The biome sign's second line: the sky over that stretch now, as its icon and in words with the temperature. */
export interface WeatherLine {
  icon: string
  text: string
}

/** "Chuva · 21°" with the rain's icon, by day or night (`day`: the hour the world's light shows). */
export function weatherLine(sky: SkyReading, day: boolean): WeatherLine {
  const kind = weatherKindOf(sky)
  const icons = WEATHER_ICONS[kind]
  return { icon: day ? icons.day : icons.night, text: `${WEATHER_WORDS[kind]} · ${Math.round(sky.temperature)}°` }
}
