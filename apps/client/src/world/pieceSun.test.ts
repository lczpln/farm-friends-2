import { describe, expect, it } from 'vitest'
import { GOLDEN_SUN, LAMP_GAIN_CAP, PAINTED_LIGHT } from '../constants/pieceLighting'
import { DARK_NIGHT } from '../constants/lighting'
import { lampThroughTint, pieceSunAt, sunLowness } from './pieceSun'

const NOON = 12 * 60
const GOLDEN_MORNING = 6 * 60 + 30
const MIDNIGHT = 0

describe('the sun over the lit pieces', () => {
  it('is the painted light at noon, so a piece shows its painted picture', () => {
    const sun = pieceSunAt(NOON, 0)
    const painted = PAINTED_LIGHT.direction
    const length = Math.hypot(painted.x, painted.y, painted.z)
    expect(sun.direction.x).toBeCloseTo(painted.x / length, 5)
    expect(sun.direction.y).toBeCloseTo(painted.y / length, 5)
    expect(sun.direction.z).toBeCloseTo(painted.z / length, 5)
    expect(sun.light).toEqual([PAINTED_LIGHT.sun, PAINTED_LIGHT.sun, PAINTED_LIGHT.sun])
  })

  it('sinks, warms and grows at the golden hours', () => {
    const noon = pieceSunAt(NOON, 0)
    const golden = pieceSunAt(GOLDEN_MORNING, 0)
    expect(sunLowness(GOLDEN_MORNING, 0)).toBe(1)
    expect(golden.direction.z).toBeLessThan(noon.direction.z)
    expect(golden.direction.x).toBeLessThan(noon.direction.x)
    const [r, g, b] = golden.light
    expect(r).toBeCloseTo(PAINTED_LIGHT.sun * (1 + GOLDEN_SUN.gain), 5)
    expect(b).toBeLessThan(g)
    expect(g).toBeLessThan(r)
  })

  it('keeps the painted sun at night (the light map darkens the world)', () => {
    expect(sunLowness(GOLDEN_MORNING, 1)).toBe(0)
    expect(pieceSunAt(MIDNIGHT, 1)).toEqual(pieceSunAt(NOON, 0))
  })
})

describe('a lamp under the night tint', () => {
  it('is left as it is under a neutral sky', () => {
    expect(lampThroughTint(0xffb060, 0xffffff)).toEqual({ colour: 0xffb060, gain: 1 })
  })

  it('takes out part of the blue night, so it stays warm, and is made brighter within the cap', () => {
    const { colour, gain } = lampThroughTint(0xffb060, DARK_NIGHT.colour)
    const red = (colour >> 16) & 0xff
    const blue = colour & 0xff
    expect(red).toBeGreaterThan(blue)
    expect(gain).toBeGreaterThan(1)
    expect(gain).toBeLessThanOrEqual(LAMP_GAIN_CAP)
  })
})
