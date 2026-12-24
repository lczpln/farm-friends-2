import { describe, expect, it } from 'vitest'
import { WEATHER_AUDIO } from '../constants/weather'
import { mixWeatherInto, quietWeather, shareUnderThunder, thunderAfterFlash, type WeatherHearing } from './weatherMix'

const dry: WeatherHearing = { rainMm: 0, windKmh: 0, night: false, sinceRainMs: undefined, roofTiles: undefined }
const mix = (hearing: Partial<WeatherHearing>) => mixWeatherInto(quietWeather(), { ...dry, ...hearing })

describe('weather sound mix (#309)', () => {
  it('is silent under a calm dry sky and leaves the ambience alone', () => {
    const levels = mix({})
    expect(Object.values(levels.loops).every((level) => level === 0)).toBe(true)
    expect(levels.ambience).toBe(1)
  })

  it('crossfades light rain into heavy rain and ducks the ambience under it', () => {
    const light = mix({ rainMm: 1 })
    expect(light.loops.chuva_fraca_loop).toBe(1)
    expect(light.loops.chuva_forte_loop).toBe(0)
    const heavy = mix({ rainMm: WEATHER_AUDIO.heavyFullMm })
    expect(heavy.loops.chuva_forte_loop).toBe(1)
    expect(heavy.loops.chuva_fraca_loop).toBeCloseTo(WEATHER_AUDIO.lightUnderHeavy)
    expect(heavy.ambience).toBeCloseTo(WEATHER_AUDIO.ambienceUnderHeavyRain)
  })

  it('drums on the roof only near the farmhouse', () => {
    expect(mix({ rainMm: 3, roofTiles: 2 }).loops.chuva_telhado_loop).toBeGreaterThan(0)
    expect(mix({ rainMm: 3, roofTiles: WEATHER_AUDIO.roofGoneTiles }).loops.chuva_telhado_loop).toBe(0)
    expect(mix({ rainMm: 3 }).loops.chuva_telhado_loop).toBe(0)
    expect(mix({ roofTiles: 1 }).loops.chuva_telhado_loop).toBe(0)
  })

  it('hands light wind over to strong wind as it rises', () => {
    expect(mix({ windKmh: WEATHER_AUDIO.lightWindFromKmh }).loops.vento_fraco_loop).toBe(0)
    expect(mix({ windKmh: WEATHER_AUDIO.lightWindFullKmh }).loops.vento_fraco_loop).toBe(1)
    const gale = mix({ windKmh: WEATHER_AUDIO.strongWindFullKmh })
    expect(gale.loops.vento_forte_loop).toBe(1)
    expect(gale.loops.vento_fraco_loop).toBe(0)
  })

  it('wakes the frogs at night while it rains and until 2 h after, never by day', () => {
    expect(mix({ night: true, sinceRainMs: 0 }).loops.sapos_loop).toBe(1)
    expect(mix({ night: true, sinceRainMs: WEATHER_AUDIO.frogsAfterRainMs - 1 }).loops.sapos_loop).toBe(1)
    expect(mix({ night: true, sinceRainMs: WEATHER_AUDIO.frogsAfterRainMs }).loops.sapos_loop).toBe(0)
    expect(mix({ night: true }).loops.sapos_loop).toBe(0)
    expect(mix({ night: false, sinceRainMs: 0 }).loops.sapos_loop).toBe(0)
  })
})

describe('thunder after a flash (#309)', () => {
  it('comes later and softer the farther the flash', () => {
    const near = thunderAfterFlash(0)
    expect(near).toEqual({
      near: true,
      delayMs: WEATHER_AUDIO.thunderDelayMs.min,
      gain: WEATHER_AUDIO.nearThunderGain,
    })
    const far = thunderAfterFlash(1)
    expect(far.near).toBe(false)
    expect(far.delayMs).toBe(WEATHER_AUDIO.thunderDelayMs.max)
    expect(far.gain).toBeCloseTo(WEATHER_AUDIO.farthestThunderGain)
  })

  it('makes the rain and wind give way, then lets them back', () => {
    expect(shareUnderThunder(0)).toBe(1)
    expect(shareUnderThunder(WEATHER_AUDIO.thunderDropMs)).toBeCloseTo(WEATHER_AUDIO.underThunder)
    expect(shareUnderThunder(WEATHER_AUDIO.thunderCoverMs)).toBe(1)
    expect(shareUnderThunder(Infinity)).toBe(1)
  })
})
