import type { MoonPhase } from '@ff2/shared'
import { WEATHER_ICON } from '../../constants/hud'
import type { WeatherKind } from '../../constants/weather'
import { isDaytime } from './hudMath'

/** The hour a sky is shown at: the Brasília minute and the moon of its night (WorldLighting's hour). */
export interface SkyHour {
  readonly minute: number
  readonly moonPhase: MoonPhase
}

/** The icon of a sky: with the sun by day, with the moon in its phase by night. */
export function skyIcon(kind: WeatherKind, { minute, moonPhase }: SkyHour): string {
  const icons = WEATHER_ICON[kind]
  return isDaytime(minute) ? icons.day : icons.night(moonPhase)
}
