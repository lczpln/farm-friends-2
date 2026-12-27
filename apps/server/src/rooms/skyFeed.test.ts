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
  it('uses the blended rain over the walker, not a nearby storm across the trail border', () => {
    const source = {
      hour: 3,
      skyAt: (point: WorldPoint) => ({
        ...READING,
        storm: point.y === trailSkyPoint('mata').y ? 1 : 0,
      }),
      rainChanceAt: () => undefined,
    }
    const feed = new TrailSkyFeed(
      source,
      ['serra', 'mata'],
      [
        { biome: 'serra', from: 0, to: 30 },
        { biome: 'mata', from: 30, to: 60 },
      ],
    )
    expect(feed.readingAt(31)!.storm).toBeLessThan(0.5)
    expect(feed.readingAt(45)!.storm).toBe(1)
  })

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

  it.each([
    [0.19, 0, false],
    [0.2, 0, true],
    [0.2, 1, true],
  ] as const)('matches the HUD at %s mm/h, storm %s', (rainMm, storm, expected) => {
    const source = { hour: 10, skyAt: () => ({ ...READING, rainMm, storm }), rainChanceAt: () => undefined }
    const feed = new SkyFeed(source, { x: 0, y: 0 })
    expect(feed.rainForCast(() => {})).toBe(expected)
    expect(feed.isRaining()).toBe(false)
  })

  it('broadcasts the new hourly sky before a cast between checks, exactly once', () => {
    const source = {
      hour: 10,
      skyAt: () => ({ ...READING, rainMm: source.hour === 11 ? 1 : 0 }),
      rainChanceAt: () => undefined,
    }
    const feed = new SkyFeed(source, { x: 0, y: 0 })
    const events: unknown[] = []
    const show = (_type: string, message: unknown) => events.push(message)
    expect(feed.rainForCast(show)).toBe(false)
    source.hour++
    events.push(feed.rainForCast(show))
    expect(feed.rainForCast(show)).toBe(true)
    feed.tick(show)
    expect(events).toEqual([{ hour: 11, sky: READING }, true])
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
