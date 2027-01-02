import {
  FARM_MSG,
  TRAIL_MSG,
  tileToWorld,
  vec2,
  type SkyReading,
  type TrailSkiesMessage,
  type TrailStretch,
  type WeatherGauges,
} from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { TRAIL_SKY } from '../constants/trail'
import type { ListenableRoom } from '../net/onRoomMessage'
import { TrailRain } from './TrailRain'
import { TrailSkies } from './TrailSkies'
import { TrailSky } from './TrailSky'

const CLEAR: SkyReading = {
  rainMm: 0,
  cloud: 0,
  temperature: 25,
  humidity: 0.5,
  windU: 0,
  windV: 0,
  fog: 0,
  storm: 0,
  dew: 0,
  frost: 0,
}
const STORM: SkyReading = { ...CLEAR, rainMm: 9, cloud: 1, storm: 1 }
const BORDER = 60
const LENGTH = 120
const STRETCHES: TrailStretch[] = [
  { biome: 'campo', from: 0, to: BORDER },
  { biome: 'rio', from: BORDER, to: LENGTH },
]

/** The skies of a trail's room, and the word the server gives on them. */
function trailSkies(debugSky?: string) {
  const hear = new Map<string, (message: unknown) => void>()
  const room = { onMessage: (type: string, heard: (message: unknown) => void) => hear.set(type, heard) }
  const skies = new TrailSkies(room as unknown as ListenableRoom, debugSky)
  return {
    skies,
    tell: (told: TrailSkiesMessage['skies']) => hear.get(TRAIL_MSG.skies)?.({ hour: 1, skies: told }),
    tellGauges: (gauges: WeatherGauges) => hear.get(FARM_MSG.gauges)?.({ gauges }),
  }
}

describe('TrailSky', () => {
  it('changes with the way walked, and is the same object while the farmer stands or the sky does not change', () => {
    const { skies, tell } = trailSkies()
    const sky = new TrailSky(skies, STRETCHES)
    sky.follow(BORDER)
    expect([sky.reading, sky.stormAway]).toEqual([undefined, undefined])

    tell({ campo: CLEAR, rio: STORM })
    sky.follow(BORDER)
    const onBorder = sky.reading!
    expect(onBorder.cloud).toBeCloseTo(0.5)
    sky.follow(BORDER + 0.1)
    expect(sky.reading).toBe(onBorder)
    sky.follow(BORDER + 3)
    expect(sky.reading!.rainMm).toBeGreaterThan(onBorder.rainMm)
    sky.follow(LENGTH - 1)
    expect([sky.reading, sky.stormAway]).toEqual([STORM, 0])

    tell({ campo: CLEAR, rio: CLEAR })
    sky.follow(LENGTH - 1)
    expect([sky.reading, sky.stormAway]).toEqual([CLEAR, undefined])
  })

  it("keeps the readings of the player's own farm, which the panel shows here too", () => {
    const { skies, tellGauges } = trailSkies()
    const sky = new TrailSky(skies, STRETCHES)
    tellGauges({ rainChance: 0.3 })
    expect(sky.gauges).toEqual({ rainChance: 0.3 })
  })

  it('shows a debug sky over every stretch', () => {
    const { skies, tell } = trailSkies('chuva')
    tell({ campo: CLEAR, rio: CLEAR })
    const sky = new TrailSky(skies, STRETCHES)
    for (const u of [1, BORDER, LENGTH - 1]) {
      sky.follow(u)
      expect(sky.reading!.rainMm).toBeGreaterThan(0)
    }
  })
})

describe('TrailRain', () => {
  it('falls on the wet stretch only, wherever the farmer stands', () => {
    const { skies, tell } = trailSkies()
    const rain = new TrailRain(skies, STRETCHES, LENGTH)
    const at = vec2()
    const mmAt = (u: number) => {
      tileToWorld(u, 15, at)
      return rain.mmAt(at.x, at.y)
    }
    expect([rain.heaviestMm, mmAt(LENGTH - 5)]).toEqual([0, 0])
    tell({ campo: CLEAR, rio: STORM })
    const half = TRAIL_SKY.crossingTiles / 2
    expect([rain.heaviestMm, mmAt(BORDER - half - 1), mmAt(BORDER + half + 1), mmAt(LENGTH + 9)]).toEqual([9, 0, 9, 9])
  })
})
