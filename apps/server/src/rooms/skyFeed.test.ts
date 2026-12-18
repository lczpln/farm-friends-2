import { FARM_MSG, TRAIL_MSG, trailSkyPoint, type SkyReading, type WorldPoint } from '@ff2/shared'
import { describe, expect, it } from 'vitest'
import { SkyFeed, TrailSkyFeed } from './skyFeed'

const READING: SkyReading = {
  rainMm: 1,
  cloud: 0.5,
  temperature: 20,
  humidity: 0.7,
  windU: 0,
  windV: 0,
  fog: 0,
  storm: 0,
  dew: 0,
  frost: 0,
}

describe('SkyFeed', () => {
  it('tells a joining player the sky at the room point and everyone only when the game hour changes', () => {
    const source = { hour: 10, skyAt: () => READING, rainChanceAt: () => undefined }
    const feed = new SkyFeed(source, { x: 1, y: 2 })
    const sent: unknown[] = []
    feed.join({ send: ((type: string, message?: unknown) => sent.push([type, message])) as never })
    expect(sent).toEqual([[FARM_MSG.sky, { hour: 10, sky: READING }]])

    const broadcasts: string[] = []
    feed.tick((type) => broadcasts.push(type))
    expect(broadcasts).toEqual([])
    source.hour = 11
    feed.tick((type) => broadcasts.push(type))
    feed.tick((type) => broadcasts.push(type))
    expect(broadcasts).toEqual([FARM_MSG.sky])
  })

  it('tells nothing without a weather source', () => {
    const feed = new SkyFeed(undefined, { x: 0, y: 0 })
    const sent: unknown[] = []
    feed.join({ send: (() => sent.push(1)) as never })
    feed.tick(() => sent.push(2))
    expect(sent).toEqual([])
  })

  it('tells a trail walker the sky over each biome stretch, read at the corridor point of that biome (#337)', () => {
    const read: WorldPoint[] = []
    const source = {
      hour: 3,
      skyAt: (point: WorldPoint) => {
        read.push(point)
        return { ...READING, temperature: point.y }
      },
      rainChanceAt: () => undefined,
    }
    const feed = new TrailSkyFeed(source, ['serra', 'mata'])
    const sent: unknown[] = []
    feed.join({ send: ((type: string, message?: unknown) => sent.push([type, message])) as never })
    expect(sent).toEqual([
      [
        TRAIL_MSG.skies,
        {
          hour: 3,
          skies: {
            serra: { ...READING, temperature: trailSkyPoint('serra').y },
            mata: { ...READING, temperature: trailSkyPoint('mata').y },
          },
        },
      ],
    ])
    expect(read).toEqual([trailSkyPoint('serra'), trailSkyPoint('mata')])
  })
})
