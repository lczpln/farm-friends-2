import { MAP_LOADING } from '../constants/ui'
import { mixColour, multiplyColour, type Daylight } from '../world/daylight'

const BLACK = 0x000000

/** The map loading curtain's colours at an hour's light: its solid layer, and the colour seen through the dim. */
export interface MapCurtainColours {
  solid: number
  seen: number
}

/**
 * The colour standing in for a map before it is built, in the hour's light: the map's warm mid tone by day, the hour's
 * colour dimmed by night, blended by how night it is (`lights`).
 */
export function mapCurtainColours(daylight: Daylight): MapCurtainColours {
  const day = multiplyColour(daylight.colour, MAP_LOADING.unbuiltDayTone)
  const night = mixColour(BLACK, daylight.colour, MAP_LOADING.unbuiltNightShade)
  const solid = mixColour(day, night, daylight.lights)
  return { solid, seen: mixColour(solid, BLACK, MAP_LOADING.dimAlpha) }
}
