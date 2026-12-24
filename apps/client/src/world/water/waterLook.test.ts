import { describe, expect, it } from 'vitest'
import { LOW_SUN, WATER_KINDS, WATER_SPARK, WATER_TONES } from '../../constants/water'
import { CLEAR_WATER_SKY, lowSunAt, waterLookAt, type WaterSky } from './waterLook'

const NOON = 12 * 60
const noon: WaterSky = { minute: NOON, lights: 0, ...CLEAR_WATER_SKY }

describe('waterLookAt', () => {
  it('shows the painted tones under a clear midday sky', () => {
    expect(waterLookAt(noon).tones).toEqual([...WATER_TONES.day])
    expect(waterLookAt(noon).spark).toBe(WATER_SPARK.sun)
  })

  it('has the low sun in the morning and in the evening only', () => {
    expect(lowSunAt(LOW_SUN.morning)).toBe(1)
    expect(lowSunAt(LOW_SUN.evening)).toBe(1)
    expect(lowSunAt(NOON)).toBe(0)
    expect(lowSunAt(0)).toBe(0)
  })

  it('glitters most in the low sun, less at night and never in the rain', () => {
    const glitter = (sky: Partial<WaterSky>) => waterLookAt({ ...noon, ...sky }).glitter
    expect(glitter({ minute: LOW_SUN.evening })).toBeGreaterThan(glitter({}))
    expect(glitter({ minute: 0, lights: 1 })).toBeLessThan(glitter({}))
    expect(glitter({ rain: 0.1 })).toBe(0)
  })

  it('keeps the bowl of the fountain bluer than a stream at dusk, and just like it by day', () => {
    const evening = { ...noon, minute: LOW_SUN.evening }
    const blue = (sky: WaterSky, kind: (typeof WATER_KINDS)[keyof typeof WATER_KINDS]) =>
      waterLookAt(sky, kind).tones.map((tone) => (tone & 0xff) - (tone >> 16))
    const [bowl, stream] = [blue(evening, WATER_KINDS.bowl), blue(evening, WATER_KINDS.stream)]
    bowl.forEach((value, i) => expect(value).toBeGreaterThan(stream[i]!))
    expect(waterLookAt(noon, WATER_KINDS.bowl)).toEqual(waterLookAt(noon, WATER_KINDS.stream))
  })

  it('greys under clouds, and an overcast evening has no pink in it', () => {
    const evening = { ...noon, minute: LOW_SUN.evening }
    expect(waterLookAt({ ...noon, cloud: 1 }).tones).not.toEqual([...WATER_TONES.day])
    expect(waterLookAt({ ...evening, cloud: 1 }).tones).toEqual(waterLookAt({ ...noon, cloud: 1 }).tones)
  })
})
