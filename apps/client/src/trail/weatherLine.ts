import type { SkyReading } from '@ff2/shared'
import { WEATHER_WORDS } from '../constants/trail'
import { skyIcon, type SkyHour } from '../ui/hud/skyIcon'
import { weatherKindOf } from '../world/weatherLook'

/** The biome sign's second line: the sky over that stretch now, as its icon and in words with the temperature. */
export interface WeatherLine {
  icon: string
  text: string
}

/** "Chuva · 21°" with the rain's icon, by day or night (`hour`: the one the world's light shows). */
export function weatherLine(sky: SkyReading, hour: SkyHour): WeatherLine {
  const kind = weatherKindOf(sky)
  return { icon: skyIcon(kind, hour), text: `${WEATHER_WORDS[kind]} · ${Math.round(sky.temperature)}°` }
}
