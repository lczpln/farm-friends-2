import { WEATHER_AUDIO, WEATHER_KIND, WEATHER_SOUND, type WeatherLoopId } from '../constants/weather'

/** What the weather's sound is mixed from this frame. */
export interface WeatherHearing {
  rainMm: number
  windKmh: number
  night: boolean
  /** Since the last rain was heard (ms); undefined: none heard. 0 while it rains. */
  sinceRainMs: number | undefined
  /** How far the farmer stands from the farmhouse (tiles); undefined: no house here (the village). */
  roofTiles: number | undefined
}

/** Each weather loop's level (0..1 of its bus volume), and the place's ambience share under the rain. */
export interface WeatherLevels {
  loops: Record<WeatherLoopId, number>
  ambience: number
}

/** 0 at `from`, 1 at `to`, clamped. */
function ramp(value: number, from: number, to: number): number {
  if (to <= from) return value >= to ? 1 : 0
  return Math.min(1, Math.max(0, (value - from) / (to - from)))
}

/** A fresh levels object, all quiet (reused frame after frame by `mixWeatherInto`). */
export function quietWeather(): WeatherLevels {
  return {
    loops: {
      chuva_fraca_loop: 0,
      chuva_forte_loop: 0,
      chuva_telhado_loop: 0,
      vento_fraco_loop: 0,
      vento_forte_loop: 0,
      sapos_loop: 0,
    },
    ambience: 1,
  }
}

/** The levels the weather's sound eases towards (#309); writes into `out` so a frame allocates nothing. */
export function mixWeatherInto(out: WeatherLevels, hearing: WeatherHearing): WeatherLevels {
  const a = WEATHER_AUDIO
  const raining = hearing.rainMm >= WEATHER_KIND.rainFromMm
  const heavy = ramp(hearing.rainMm, a.heavyFromMm, a.heavyFullMm)
  const light = raining ? ramp(hearing.rainMm, 0, a.lightFullMm) * (1 - heavy * (1 - a.lightUnderHeavy)) : 0
  out.loops.chuva_fraca_loop = light
  out.loops.chuva_forte_loop = raining ? heavy : 0
  const nearRoof =
    hearing.roofTiles === undefined ? 0 : 1 - ramp(hearing.roofTiles, a.roofFullTiles, a.roofGoneTiles)
  out.loops.chuva_telhado_loop = raining ? nearRoof * Math.max(light, heavy) : 0
  const strong = ramp(hearing.windKmh, a.strongWindFromKmh, a.strongWindFullKmh)
  out.loops.vento_fraco_loop = ramp(hearing.windKmh, a.lightWindFromKmh, a.lightWindFullKmh) * (1 - strong)
  out.loops.vento_forte_loop = strong
  const afterRain = hearing.sinceRainMs !== undefined && hearing.sinceRainMs < a.frogsAfterRainMs
  out.loops.sapos_loop = hearing.night && afterRain ? 1 : 0
  out.ambience = 1 - (raining ? heavy : 0) * (1 - a.ambienceUnderHeavyRain)
  return out
}

/** The thunder after a flash: `dice` 0..1 picks the delay; near when it comes soon, far and softer the later it comes. */
export function thunderAfterFlash(dice: number): { id: string; delayMs: number; gain: number } {
  const { min, max } = WEATHER_AUDIO.thunderDelayMs
  const delayMs = min + dice * (max - min)
  if (delayMs < WEATHER_AUDIO.nearUnderMs) return { id: WEATHER_SOUND.thunderNear, delayMs, gain: 1 }
  const far = ramp(delayMs, WEATHER_AUDIO.nearUnderMs, max)
  return { id: WEATHER_SOUND.thunderFar, delayMs, gain: 1 - far * (1 - WEATHER_AUDIO.farthestThunderGain) }
}
