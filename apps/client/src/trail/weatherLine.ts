import type { SkyReading } from '@ff2/shared'
import { WEATHER_WORDS } from '../constants/trail'
import { weatherKindOf } from '../world/weatherLook'

/** The biome sign's second line: the sky over that stretch right now, in words, and its temperature ("Chuva · 21°"). */
export function weatherLine(sky: SkyReading): string {
  return `${WEATHER_WORDS[weatherKindOf(sky)]} · ${Math.round(sky.temperature)}°`
}
