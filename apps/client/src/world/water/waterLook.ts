import {
  LOW_SUN,
  LOW_SUN_BLUE,
  WATER_GLITTER,
  WATER_KINDS,
  WATER_LITTER,
  WATER_SPARK,
  WATER_TONES,
  type WaterKind,
} from '../../constants/water'
import { mixColour } from '../daylight'

/** What the hour and the sky do to the water. */
export interface WaterSky {
  /** The Brasília minute the world shows. */
  minute: number
  /** How strongly the night lights shine, 0..1. */
  lights: number
  /** How strongly lamps shine, by night or in a dark storm, 0..1. */
  lamps: number
  /** How much of a full moon's light reaches the water, 0..1. */
  moonlight: number
  /** How hard it rains and how overcast it is, 0..1. */
  rain: number
  cloud: number
}

/** Under a clear sky, for the places whose weather is not drawn. */
export const CLEAR_WATER_SKY = { rain: 0, cloud: 0 } as const

export interface WaterLook {
  /** Colours, dark to light. */
  tones: number[]
  spark: number
  /** How many dashes of light play on it, 0 = none. */
  glitter: number
  lowSun: number
  /** How many tones a ring's crest lies over the water. */
  ringTones: number
}

/** 1 with the sun at its lowest, morning or evening, 0 by day and at night. */
export function lowSunAt(minute: number): number {
  const away = Math.min(Math.abs(minute - LOW_SUN.morning), Math.abs(minute - LOW_SUN.evening))
  return Math.max(0, 1 - away / LOW_SUN.fadeMinutes)
}

export function waterLookAt(sky: WaterSky, kind: WaterKind = WATER_KINDS.stream): WaterLook {
  const { minute, lights, cloud } = sky
  const lowSun = lowSunAt(minute)
  const { lowSunShare, cloud: grey, cloudShare } = WATER_TONES
  const { day, lowSun: low } = kind.tones
  const tones = day.map((colour, i) => {
    const lightness = i / (day.length - 1)
    const sunlit = mixColour(colour, low[i]!, lowSun * lowSunShare * (1 - cloud))
    const blued = mixColour(sunlit, LOW_SUN_BLUE, lowSun * kind.lowSunBlueShare)
    return mixColour(blued, grey, cloud * cloudShare * lightness)
  })
  return {
    tones,
    spark: mixColour(mixColour(WATER_SPARK.sun, WATER_SPARK.lowSun, lowSun), WATER_SPARK.moon, lights),
    glitter: glitterAt(lowSun, sky) * kind.glitterShare,
    lowSun,
    ringTones: kind.ringTones + (kind.lowSunRingTones - kind.ringTones) * lowSun,
  }
}

/** How far litter lies under its place now (whole px); `beat` 0..1 sets one piece apart from the next. */
export function litterBob(seconds: number, beat: number): number {
  return Math.sin((seconds / WATER_LITTER.bobSeconds + beat) * Math.PI * 2) > 0 ? WATER_LITTER.bobPx : 0
}

/** Rain breaks the glitter up; clouds thin it, and the night, more or less by its moon. */
function glitterAt(lowSun: number, { lights, moonlight, rain, cloud }: WaterSky): number {
  if (rain > 0) return 0
  const { midday, lowSunMore, cloudLess, darkNight, moonlit } = WATER_GLITTER
  const nightShare = darkNight + (moonlit - darkNight) * moonlight
  return (midday + lowSun * lowSunMore) * (1 - cloud * cloudLess) * (1 - lights * (1 - nightShare))
}
