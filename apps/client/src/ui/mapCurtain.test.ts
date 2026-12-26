import { describe, expect, it } from 'vitest'
import { DARK_NIGHT, DAYLIGHT_NEUTRAL } from '../constants/lighting'
import { MAP_LOADING } from '../constants/ui'
import { mixColour } from '../world/daylight'
import { mapCurtainColours } from './mapCurtain'

const channels = (colour: number) => [(colour >> 16) & 0xff, (colour >> 8) & 0xff, colour & 0xff] as const

describe('the map loading curtain', () => {
  it('is warm by day, never a neutral grey', () => {
    const [r, g, b] = channels(mapCurtainColours({ colour: DAYLIGHT_NEUTRAL, lights: 0, glow: 0 }).seen)
    expect(r).toBeGreaterThan(b + 16)
    expect(g).toBeGreaterThan(b)
  })

  it("is the night's own colour, dimmed, at night", () => {
    const { solid } = mapCurtainColours({ colour: DARK_NIGHT.colour, lights: 1, glow: 0 })
    expect(solid).toBe(mixColour(0, DARK_NIGHT.colour, MAP_LOADING.unbuiltNightShade))
  })
})
